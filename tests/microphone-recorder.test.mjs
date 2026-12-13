import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMicrophoneRecorder, recordingFormat } from '../src/lib/microphoneRecorder.mjs';
import { createPreviewController, validatePreviewFile } from '../src/lib/transcriptionPreview.mjs';

const config = { enabled: true, supportedExtensions: ['webm', 'm4a', 'ogg'], maxFileBytes: 1024, dailySeconds: 3600 };

test('choose a microphone format both the browser and the server support', () => {
  const webm = { isTypeSupported: mime => mime.startsWith('audio/webm') };
  assert.deepEqual(recordingFormat(config, webm), ['audio/webm;codecs=opus', 'webm']);
  assert.deepEqual(recordingFormat(config, { isTypeSupported: mime => mime === 'audio/mp4' }), ['audio/mp4', 'm4a']);
  assert.deepEqual(recordingFormat({supportedExtensions:['ogg']}, {isTypeSupported: () => true}), ['audio/ogg;codecs=opus', 'ogg']);
  assert.equal(recordingFormat({supportedExtensions:['m4a']}, webm), undefined);
  assert.equal(recordingFormat(config, undefined), undefined);
});

test('recorded WebM goes to the preview only after submit, still excluded from Voice Memos', async () => {
  const file = new File(['recording'], 'Dictation.webm', {type:'audio/webm;codecs=opus'});
  assert.equal(validatePreviewFile(file, config, 'microphone'), '');
  assert.match(validatePreviewFile(file, config, 'audio'), /homepage/);
  assert.match(validatePreviewFile(new File(['video'], 'clip.webm', {type:'video/webm'}), config, 'microphone'), /format/);
  assert.match(validatePreviewFile(file, {...config, maxFileBytes:1}, 'microphone'), /large/);
  const calls = [];
  const c = createPreviewController({
    mode:'microphone',
    getConfig:async () => config,
    transcribe:async f => { calls.push(f); return {text:'Hello'}; }
  });
  await c.init();
  c.select(file);
  assert.equal(calls.length, 0);
  await c.submit();
  assert.deepEqual(calls, [file]);
  assert.equal(c.state.result.text, 'Hello');
  c.select(null);
  assert.equal(c.state.result, null);
  c.dispose();
});

function fixture(t, onFinish) {
  const track = { stopped: false, stop() { this.stopped = true; } };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const mediaDevices = { getUserMedia: async () => stream };
  const events = [];
  let active;
  class Recorder {
    static isTypeSupported = () => true;
    constructor(stream, options) { active = this; this.mimeType = options.mimeType; }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      queueMicrotask(() => {
        this.ondataavailable({ data: new Blob(['end']) });
        this.onstop();
      });
    }
  }
  const recorder = createMicrophoneRecorder({
    onStart: () => events.push('started'),
    onError: message => events.push(message),
    onFinish: onFinish ?? (file => events.push(file)),
    onTick: () => {}
  });
  Object.defineProperty(navigator, 'mediaDevices', {value:mediaDevices, configurable:true});
  globalThis.MediaRecorder = Recorder;
  t.after(() => {
    recorder.cancel();
    delete navigator.mediaDevices;
    delete globalThis.MediaRecorder;
  });
  return { recorder, events, mediaDevices, stream, track, current: () => active };
}

test('stop closes the mic immediately but keeps the last audio chunk', async t => {
  const { recorder, events, track, current } = fixture(t);
  await recorder.start(config);
  current().ondataavailable({data:new Blob(['begin'])});
  recorder.stop();
  assert.ok(track.stopped);
  await Promise.resolve();
  assert.equal(events.length, 2);
  assert.equal(events[1].name, 'Dictation.webm');
  assert.equal(await events[1].text(), 'beginend');
});

test('leaving during the permission prompt releases a late microphone stream', async t => {
  const { recorder, events, stream, mediaDevices, track } = fixture(t);
  let resolve;
  mediaDevices.getUserMedia = () => new Promise(done => { resolve = done; });
  const pending = recorder.start(config);
  recorder.cancel();
  resolve(stream);
  await pending;
  assert.ok(track.stopped);
  assert.deepEqual(events, []);
});

test('permission denial is recoverable and disposal drops queued data', async t => {
  const { recorder, events, stream, mediaDevices, track } = fixture(t);
  mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  await recorder.start(config);
  assert.match(events[0], /blocked/);
  mediaDevices.getUserMedia = async () => stream;
  await recorder.start(config);
  recorder.cancel();
  await Promise.resolve();
  assert.ok(track.stopped);
  assert.equal(events[1], 'started');
  assert.equal(events.length, 2);
});

test('a microphone disconnect stops the recording and preserves the clip', async t => {
  const { recorder, events, track } = fixture(t);
  await recorder.start(config);
  track.onended();
  await Promise.resolve();
  assert.ok(track.stopped);
  assert.equal(events[1].type, 'audio/webm;codecs=opus');
});

test('after a temporary upload failure the same recording can be submitted again', async () => {
  const file = new File(['recording'], 'Dictation.webm', { type: 'audio/webm' });
  const calls = [];
  const preview = createPreviewController({
    mode: 'microphone',
    getConfig: async () => config,
    transcribe: async audio => {
      calls.push(audio);
      if (calls.length === 1) throw new Error('Try again.');
      return { text: 'Hi Maya' };
    }
  });
  await preview.init();
  preview.select(file);
  await preview.submit();
  assert.equal(preview.state.error, 'Try again.');
  assert.equal(preview.state.file, file);
  await preview.submit();
  assert.deepEqual(calls, [file, file]);
  assert.equal(preview.state.error, '');
  assert.equal(preview.state.result.text, 'Hi Maya');
  preview.dispose();
});

test('tab recording rejects windows and silent tabs without ever requesting a microphone', async t => {
  const { mediaDevices } = fixture(t);
  let mic = false;
  mediaDevices.getUserMedia = async () => { mic = true; };
  let report = '';
  const tab = createMicrophoneRecorder({tabAudio:true, onError: message => {report=message;}});
  for (const displaySurface of ['window','browser']) {
    const video = { getSettings: () => ({displaySurface}), stop() { this.stopped = true; } };
    mediaDevices.getDisplayMedia = async options => {
      assert.equal(options.systemAudio, 'exclude');
      return { getVideoTracks:()=>[video], getAudioTracks:()=>[], getTracks:()=>[video] };
    };
    await tab.start(config);
    assert.match(report, /Share tab audio/);
    assert.ok(video.stopped);
  }
  assert.equal(mic,false);
});

test('only warn about silence after enough samples from a running analyser', async t => {
  const notices = [];
  const { recorder } = fixture(t, (_file, _duration, message) => notices.push(message));
  let state = 'running';
  let amplitude = 0;
  globalThis.AudioContext = class {
    get state() { return state; }
    createMediaStreamSource() { return { connect() {} }; }
    createAnalyser() { return { getFloatTimeDomainData: data => data.fill(amplitude) }; }
    async resume() {}
    async close() {}
  };
  t.after(() => { delete globalThis.AudioContext; });
  t.mock.timers.enable({ apis: ['setInterval'] });
  async function record(ms) {
    await recorder.start(config);
    t.mock.timers.tick(ms);
    recorder.stop();
    await Promise.resolve();
  }
  await record(1000);
  assert.match(notices[0], /No sound detected/);
  await record(200);
  state = 'suspended';
  await record(1000);
  state = 'running';
  amplitude = 0.1;
  await record(1000);
  assert.deepEqual(notices.slice(1), ['', '', '']);
});
