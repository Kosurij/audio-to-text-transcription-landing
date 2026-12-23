import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewController,validatePreviewFile,getVideoLimits} from '../src/lib/transcriptionPreview.mjs';
const config={enabled:true,maxFileBytes:1024,previewSeconds:60,dailyAttempts:3,supportedExtensions:['wav','mp3']};
const result={text:'<b>Actual transcript</b>',processedSeconds:60,hasMoreAudio:true};
const file={name:'voice.wav',size:100};
test('rejects unsupported, empty and oversize files before sending',()=>{
  assert.match(validatePreviewFile({...file,size:1025},config),/25|limit|large/i);
  assert.match(validatePreviewFile({...file,size:0},config),/empty/i);
  assert.match(validatePreviewFile({...file,name:'file.exe'},config),/format/i);
  assert.equal(validatePreviewFile(file,config),'');
});
test('returns real text and preserves it after a later failed request',async()=>{
  let calls=0;
  const c=createPreviewController({getConfig:async()=>config,transcribe:async()=>{if(++calls===2)throw new Error('Offline');return result;}});
  await c.init();c.select(file);await c.submit();
  assert.equal(c.state.result.text,result.text); assert.equal(c.state.status,'success');
  await c.submit();assert.equal(c.state.result.text,result.text);assert.equal(c.state.error,'Offline');assert.equal(calls,2);
});
test('does not submit while unavailable or already running',async()=>{
  let finish;let calls=0;
  const c=createPreviewController({getConfig:async()=>config,transcribe:()=>{calls++;return new Promise(r=>finish=r);}});
  await c.submit(); assert.equal(calls,0);
  await c.init();c.select(file);const first=c.submit();await c.submit();assert.equal(calls,1);finish(result);await first;
});
test('disabled config does not prevent trying the endpoint; its error is shown',async()=>{
  let calls=0;
  const c=createPreviewController({getConfig:async()=>({...config,enabled:false}),transcribe:async()=>{calls++;throw Error('Service unavailable');}});
  await c.init();c.select(file);await c.submit();assert.equal(calls,1);assert.equal(c.state.status,'error');assert.equal(c.state.error,'Service unavailable');
});
test('late responses after dispose do not change the page',async()=>{
  let finish;const c=createPreviewController({getConfig:async()=>config,transcribe:()=>new Promise(r=>finish=r)});
  await c.init();c.select(file);const p=c.submit();c.dispose();finish(result);await p;assert.equal(c.state.result,null);
});
test('file selection works before config arrives or when the API is offline', async()=>{
  let calls=0;
  const c=createPreviewController({getConfig:async()=>{throw Error('Offline')},transcribe:async()=>{calls++;throw Error('Service unavailable')}});
  c.select(file);assert.equal(c.state.file,file);
  await c.init();c.select({...file,name:'second.wav'});assert.equal(c.state.file.name,'second.wav');
  await c.submit();assert.equal(calls,1);assert.match(c.state.error,/unavailable/i);
});
test('offline selection still rejects files above 100 MiB and unsupported formats',()=>{
  const c=createPreviewController();
  c.select({...file,size:100*1024*1024});assert.ok(c.state.file);
  c.select({...file,size:100*1024*1024+1});assert.equal(c.state.file,null);
  c.select({...file,name:'bad.exe'});assert.equal(c.state.file,null);
});

test('removing or replacing the selected file clears its transcript even with unavailable config',async()=>{
  for(const nextFile of [null,{name:'next.mp3',size:100},{name:'invalid.exe',size:100}]){
    const c=createPreviewController({getConfig:async()=>({...config,enabled:false}),transcribe:async()=>result});
    await c.init();c.select(file);await c.submit();assert.equal(c.state.result,result);
    c.state.progress=100;c.select(nextFile);
    assert.equal(c.state.result,null);assert.equal(c.state.progress,0);assert.equal(c.state.status,'idle');
  }
});
test('a late config response cannot replace the active upload abort controller',async()=>{
  let resolveConfig, resolveUpload, uploadSignal;
  const c=createPreviewController({getConfig:()=>new Promise(r=>resolveConfig=r),transcribe:(_f,signal)=>{uploadSignal=signal;return new Promise(r=>resolveUpload=r)}});
  c.select(file);const uploading=c.submit();const loading=c.init();
  c.dispose();assert.equal(uploadSignal.aborted,true);
  resolveConfig(config);resolveUpload(result);await Promise.all([loading,uploading]);
  assert.equal(c.state.result,null);
});

test('only an IP demo quota error offers the extension, without reset messaging',async()=>{
  for(const code of ['DAILY_PREVIEW_LIMIT','PREVIEW_CAPACITY_REACHED','REQUEST_RATE_LIMIT']){
    const c=createPreviewController({getConfig:async()=>config,transcribe:async()=>{throw Object.assign(new Error('Limit'),{code})}});
    await c.init();c.select(file);await c.submit();
    assert.equal(c.state.errorCode,code);
    assert.equal(c.state.status,'error');
    c.select(null);assert.equal(c.state.errorCode,'');
  }
});

test('API error codes survive upload and the demo limit has no reset-time suffix',async()=>{
  const {uploadPreview}=await import('../src/lib/transcriptionPreview.mjs');
  const original=globalThis.XMLHttpRequest;
  try {
    for(const code of ['DAILY_PREVIEW_LIMIT','PREVIEW_CAPACITY_REACHED','REQUEST_RATE_LIMIT']){
      globalThis.XMLHttpRequest=class {upload={};status=429;responseText=JSON.stringify({code,message:'Limit',retryAfterSeconds:60});open(){}send(){queueMicrotask(()=>this.onload())}abort(){this.onabort()}};
      await assert.rejects(uploadPreview(new Blob(['audio']),new AbortController().signal,()=>{},()=>{}),e=>{
        assert.equal(e.code,code);
        assert.equal(e.message.includes('Try again after'),code!=='DAILY_PREVIEW_LIMIT');return true;
      });
    }
  } finally {globalThis.XMLHttpRequest=original;}
});

test('video preview only selects supported video formats and rechecks after config loads', async () => {
  const video = { name: 'clip.MP4', size: 100, type: 'video/mp4' };
  const c = createPreviewController({
    mode: 'video',
    getConfig: async () => ({ ...config, supportedExtensions: ['mov', 'wav'] }),
    transcribe: async () => assert.fail('An unsupported file must not be uploaded'),
  });

  c.select(file);
  assert.equal(c.state.file, null);
  assert.match(c.state.error, /choose a video file/i);
  c.select({ ...video, name: 'mp4' });
  assert.equal(c.state.file, null);
  c.select({ ...video, type: 'audio/mp4' });
  assert.equal(c.state.file, null);
  c.select(video);
  assert.equal(c.state.file, video);
  await c.init();
  await c.submit();
  assert.match(c.state.error, /format/i);
  c.select({ ...video, name: 'clip.mov', type: '' });
  assert.equal(c.state.file.name, 'clip.mov');
  c.select(file);
  assert.equal(c.state.file, null);
});

test('only the supported Video to Text formats get the 500 MB limit', () => {
  const mb = 1024 * 1024;
  const previewConfig = { ...config, maxFileBytes: 100 * mb, supportedExtensions: ['mp4', 'mov', 'webm', 'm4v', 'mpeg', 'mp3'] };

  for (const extension of ['MP4', 'mov', 'webm', 'm4v']) {
    const video = { name: `clip.${extension}`, size: 500 * mb };
    assert.equal(validatePreviewFile(video, previewConfig, 'video'), '');
    assert.match(validatePreviewFile({ ...video, size: video.size + 1 }, previewConfig, 'video'), /500 MB/);
    assert.match(validatePreviewFile(video, previewConfig), /100 MB/);
  }

  const mpeg = { name: 'clip.MPEG', size: 100 * mb, type: 'video/mpeg' };
  assert.equal(validatePreviewFile(mpeg, previewConfig, 'video'), '');
  assert.match(validatePreviewFile({ ...mpeg, size: mpeg.size + 1 }, previewConfig, 'video'), /100 MB.*MP4/);
  assert.doesNotMatch(validatePreviewFile({ ...mpeg, size: mpeg.size + 1 }, previewConfig), /MP4/);

  const tool = createPreviewController({ mode: 'video' });
  tool.select({ ...mpeg, size: 500 * mb });
  assert.equal(tool.state.file, null);
  assert.equal(tool.state.errorCode, 'MPEG_EXTENSION_OPTION');
  tool.select({ ...mpeg, size: 500 * mb + 1 });
  assert.equal(tool.state.errorCode, '');
  tool.select(mpeg);
  assert.equal(tool.state.file, mpeg);
  assert.equal(tool.state.errorCode, '');

  const audio = { name: 'clip.mp3', size: 500 * mb };
  assert.match(validatePreviewFile(audio, previewConfig, 'video'), /100 MB/);
});

test('only a video over 100 MB is prepared and its audio is uploaded instead of the video', async () => {
  const mb = 1024 * 1024;
  const video = { name: 'clip.mp4', size: 100 * mb };
  const audio = { name: 'audio.ogg', size: mb };
  const uploaded = [];
  const prepared = [];
  const c = createPreviewController({
    mode: 'video',
    prepareVideo: async (file) => {
      assert.equal(c.state.status, 'preparing');
      prepared.push(file);
      return audio;
    },
    transcribe: async (file) => {
      assert.equal(c.state.status, 'uploading');
      uploaded.push(file);
      return result;
    },
  });

  c.select(video);
  await c.submit();
  assert.deepEqual(prepared, []);
  assert.deepEqual(uploaded, [video]);

  const largeVideo = { ...video, size: video.size + 1 };
  c.select(largeVideo);
  await c.submit();
  assert.deepEqual(prepared, [largeVideo]);
  assert.deepEqual(uploaded, [video, audio]);
});

test('preparation errors and cancellation prevent uploading a large video', async () => {
  const video = { name: 'clip.mp4', size: 200 * 1024 * 1024 };
  const transcribe = async () => assert.fail('No file should be uploaded');
  const failed = createPreviewController({
    mode: 'video',
    transcribe,
    prepareVideo: async () => { throw new Error('Audio could not be extracted'); },
  });
  failed.select(video);
  await failed.submit();
  assert.equal(failed.state.error, 'Audio could not be extracted');

  let finish;
  let signal;
  const cancelled = createPreviewController({
    mode: 'video',
    transcribe,
    prepareVideo: async (_file, abortSignal) => {
      signal = abortSignal;
      return new Promise(resolve => { finish = resolve; });
    },
  });
  cancelled.select(video);
  const pending = cancelled.submit();
  cancelled.dispose();
  assert.ok(signal.aborted);
  finish({ name: 'audio.ogg', size: 1024 });
  await pending;
  assert.equal(cancelled.state.result, null);
});

test('voice memos accept supported audio, reject video and respect the API configuration', async () => {
  const memo = { name: 'Interview.M4A', type: 'audio/mp4', size: 100 * 1024 * 1024 };
  const uploads = [];
  const c = createPreviewController({
    mode: 'audio',
    getConfig: async () => ({ ...config, supportedExtensions: ['mp3', 'mp4'] }),
    transcribe: async file => { uploads.push(file); return result; },
  });
  for (const invalid of [
    { ...memo, name: 'clip.mp4', type: '' },
    { ...memo, name: 'clip.mov', type: 'video/quicktime' },
    { ...memo, type: 'video/mp4' },
    { ...memo, name: 'video.webm', type: 'video/webm' },
    { ...memo, name: 'voice.webm', type: 'audio/webm' },
    { ...memo, size: memo.size + 1 },
    { ...memo, size: 0 },
  ]) {
    c.select(invalid);
    assert.equal(c.state.file, null, invalid.name);
    assert.ok(c.state.error);
    await c.submit();
  }
  c.select(memo);
  assert.equal(c.state.file, memo);
  await c.submit();
  assert.deepEqual(uploads, [memo]);
  c.select({ ...memo, type: '', size: 128 });
  assert.ok(c.state.file);
  await c.init();
  await c.submit();
  assert.match(c.state.error, /audio file/i);
  assert.equal(uploads.length, 1);
  c.select({ name: 'memo.mp3', type: 'audio/mpeg', size: 500 });
  await c.submit();
  assert.equal(uploads.length, 2);
});

test('WebM recordings can use the mixed uploader even if the browser reports a video type', () => {
  for (const type of ['audio/webm', 'video/webm', '']) {
    const recording = { name: 'recording.webm', type, size: 100 };
    assert.equal(validatePreviewFile(recording), '');
    assert.match(validatePreviewFile(recording, undefined, 'audio'), /homepage/i);
  }
});

test('malformed uploads always settle and never produce a blank transcript', async () => {
  const { uploadPreview } = await import('../src/lib/transcriptionPreview.mjs');
  const original = globalThis.XMLHttpRequest;
  try {
    for (const [status, responseText, code] of [
      [200, 'null', 'INVALID_RESPONSE'],
      [200, '<html>', 'INVALID_RESPONSE'],
      [200, JSON.stringify({...result, text: '  '}), 'INVALID_RESPONSE'],
      [200, JSON.stringify({...result, processedSeconds: '60'}), 'INVALID_RESPONSE'],
      [413, '<html>', 'FILE_TOO_LARGE'],
      [429, 'null', 'REQUEST_RATE_LIMIT'],
      [502, 'null', 'PREVIEW_UNAVAILABLE'],
    ]) {
      globalThis.XMLHttpRequest = class {
        upload = {};
        status = status;
        responseText = responseText;
        open() {}
        send() { queueMicrotask(() => this.onload()); }
      };
      await assert.rejects(uploadPreview(new Blob(['audio']), new AbortController().signal, () => {}, () => {}), {code});
    }
  } finally { globalThis.XMLHttpRequest = original; }
});

test('only valid attempts start and only active attempts report an outcome', async () => {
  let starts = 0;
  const controller = createPreviewController({
    onStart() { starts++; },
    getConfig: async () => ({ ...config, supportedExtensions: ['mp3'] }),
    transcribe: async (_file, _signal, _progress, uploaded) => {
      uploaded();
      throw Object.assign(new Error('Limit'), {code:'DAILY_PREVIEW_LIMIT'});
    },
  });
  controller.select(file);
  await controller.init();
  assert.equal(await controller.submit(), undefined);
  assert.equal(starts, 0);
  controller.select({...file, name:'voice.mp3'});
  assert.deepEqual(await controller.submit(), {stage:'processing', error:'DAILY_PREVIEW_LIMIT'});
  assert.equal(starts, 1);
  const pending = controller.submit();
  controller.dispose();
  assert.equal(await pending, undefined);
});

test('video upload uses the advertised audio extraction threshold when the API lowers its cap', async () => {
  const mb = 1024 * 1024;
  const settings = { ...config, maxFileBytes:32 * mb, supportedExtensions:['mp4','mpeg','ogg'] };
  const mp4 = {name:'short.mp4', size:33 * mb, type:'video/mp4'};
  const audio = {name:'track.ogg', size:mb};
  assert.deepEqual(getVideoLimits(settings), {formats:'MP4', directMB:32, maxMB:500, mpegMB:32});
  assert.match(validatePreviewFile({...mp4, name:'short.mpeg'}, settings, 'video'), /32 MB/);
  const c = createPreviewController({
    mode:'video', getConfig:async () => settings,
    prepareVideo:async video => { assert.equal(video, mp4); return audio; },
    transcribe:async file => { assert.equal(file, audio); return result; },
  });
  await c.init();
  c.select(mp4);
  await c.submit();
  assert.equal(c.state.result, result);
});
