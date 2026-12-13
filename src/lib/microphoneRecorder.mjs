import { getPreviewExtensions, previewFileDefaults } from './transcriptionPreview.mjs';

const formats = [
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/mp4', 'm4a'],
  ['audio/ogg;codecs=opus', 'ogg'],
  ['audio/webm', 'webm'],
];

export function recordingFormat(config, Recorder) {
  const supported = getPreviewExtensions(config, 'microphone');
  return formats.find(([mime, ext]) => supported.includes(ext) && Recorder?.isTypeSupported?.(mime));
}

export function recordingError(error) {
  switch (error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Microphone access is blocked. Allow it in your browser’s site settings and try again.';
    case 'NotFoundError':
      return 'No microphone found. Connect a microphone and try again.';
    case 'NotReadableError':
    case 'AbortError':
      return 'Couldn’t open the microphone. Check whether another app is using it and try again.';
    default:
      return 'Couldn’t record audio. Check your microphone or try a different browser.';
  }
}

// The analyser is optional. Recording must still work without Web Audio.
function monitor(stream) {
  let context;
  try {
    context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    context.resume().catch(() => {});
    const samples = new Float32Array(analyser.fftSize);
    return {
      level() {
        if (context.state !== 'running') return null;
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const rms = Math.sqrt(sum / samples.length);
        return Math.min(1, Math.sqrt(Math.max(0, rms - 0.002) * 2.4));
      },
      close() { context.close().catch(() => {}); }
    };
  } catch {
    context?.close().catch(() => {});
    return null;
  }
}

function release(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

export function createMicrophoneRecorder({ onStart, onTick, onFinish, onError, tabAudio = false }) {
  let session;

  function cleanup(take) {
    clearInterval(take.timer);
    take.meter?.close();
    take.meter = null;
    release(take.stream);
    take.stream = null;
  }

  function cancel() {
    const take = session;
    session = null;
    if (!take) return;
    if (take.recorder?.state === 'recording') take.recorder.stop();
    cleanup(take);
  }

  function stop(reason = '') {
    const take = session;
    if (take?.recorder?.state !== 'recording') return;
    take.reason = reason;
    take.seconds = (performance.now() - take.start) / 1000;
    take.recorder.stop();
    cleanup(take);
  }

  async function start(config) {
    if (session) return;
    const format = recordingFormat(config, globalThis.MediaRecorder);
    const devices = navigator.mediaDevices;
    if (!format || !(tabAudio ? devices?.getDisplayMedia : devices?.getUserMedia)) {
      onError(tabAudio ? 'Try sharing tab audio in Chrome on a computer or choose a saved video.'
        : 'Microphone recording isn’t available here. Open this page in a browser that supports audio recording.');
      return;
    }
    const [mimeType, extension] = format;
    const maxBytes = config?.maxFileBytes ?? previewFileDefaults.maxFileBytes;
    const maxSeconds = Math.min(config?.dailySeconds ?? 3600, 3600);
    const take = { start: 0, samples: 0, heardAudio: false };
    session = take;
    try {
      const stream = tabAudio
        ? await devices.getDisplayMedia({
            video: { displaySurface: 'browser' }, audio: true, systemAudio: 'exclude',
            selfBrowserSurface: 'exclude', surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude'
          })
        : await devices.getUserMedia({ audio: true });
      // A permission request can resolve after Cancel or navigation.
      if (session !== take) {
        release(stream);
        return;
      }
      take.stream = stream;
      let audio = stream;
      if (tabAudio) {
        // The browser chooser requires video. Never pass a video track to the recorder.
        const [screen] = stream.getVideoTracks();
        if (screen?.getSettings().displaySurface !== 'browser' || !stream.getAudioTracks().length) {
          cancel();
          onError('Select a browser tab and turn on Share tab audio. You can also use a saved video.');
          return;
        }
        audio = new MediaStream(stream.getAudioTracks());
        screen.onended = () => { if (session === take) stop(); };
      }
      const recorder = new MediaRecorder(audio, { mimeType, audioBitsPerSecond: 64000 });
      take.recorder = recorder;
      const chunks = [];
      let bytes = 0;
      recorder.ondataavailable = ({ data }) => {
        if (session !== take || !data.size) return;
        chunks.push(data);
        bytes += data.size;
        // Reserve room for the last chunk and container metadata.
        if (bytes + 2 * data.size >= maxBytes) stop('Recording stopped at the file size limit.');
      };
      recorder.onerror = () => {
        if (session !== take) return;
        cancel();
        onError(tabAudio ? 'Recording failed. Try sharing the tab again.' : 'Recording failed. Check your microphone and try again.');
      };
      recorder.onstop = () => {
        if (session !== take) return;
        session = null;
        cleanup(take);
        if (!bytes) return onError('The recording is empty. Try recording again.');
        const file = new File(chunks, (tabAudio ? 'Tab audio.' : 'Dictation.') + extension, {type: recorder.mimeType || mimeType});
        const silence = take.samples >= 12 && !take.heardAudio;
        const hint = tabAudio
          ? 'No sound detected. Check the video volume and Share tab audio before recording again.'
          : 'No sound detected. Listen back and check your microphone before transcribing.';
        onFinish(file, take.seconds ?? (performance.now() - take.start) / 1000, take.reason || (silence ? hint : ''));
      };
      for (const track of stream.getAudioTracks()) {
        track.onended = () => {
          if (session === take) stop(tabAudio ? 'Tab sharing stopped.' : 'The microphone disconnected. Listen back before transcribing.');
        };
      }
      take.meter = monitor(audio);
      recorder.start(1000);
      take.start = performance.now();
      take.timer = setInterval(() => {
        const elapsed = (performance.now() - take.start) / 1000;
        const level = take.meter?.level();
        if (level != null) {
          take.samples++;
          if (level > 0) take.heardAudio = true;
        }
        onTick(elapsed, level ?? 0);
        if (elapsed >= Math.max(0.5, maxSeconds - 1)) stop('Recording stopped at the time limit.');
      }, 65);
      onStart();
    } catch (error) {
      if (session !== take) return;
      cancel();
      onError(tabAudio ? 'Tab sharing didn’t start. Choose a tab with sound or use a saved video.' : recordingError(error));
    }
  }

  return { start, stop, cancel };
}
