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

export function createMicrophoneRecorder({ onStart, onTick, onFinish, onError }) {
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
    if (!format || !navigator.mediaDevices?.getUserMedia) {
      onError('Microphone recording isn’t available here. Open this page in a browser that supports audio recording.');
      return;
    }
    const [mimeType, extension] = format;
    const maxBytes = config?.maxFileBytes ?? previewFileDefaults.maxFileBytes;
    const maxSeconds = Math.min(config?.dailySeconds ?? 3600, 3600);
    const take = { start: 0 };
    session = take;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // A permission request can resolve after Cancel or navigation.
      if (session !== take) {
        release(stream);
        return;
      }
      take.stream = stream;
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 });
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
        onError('Recording failed. Check your microphone and try again.');
      };
      recorder.onstop = () => {
        if (session !== take) return;
        session = null;
        cleanup(take);
        if (!bytes) return onError('The recording is empty. Try recording again.');
        const file = new File(chunks, 'Dictation.' + extension, {type: recorder.mimeType || mimeType});
        onFinish(file, take.seconds ?? (performance.now() - take.start) / 1000, take.reason);
      };
      for (const track of stream.getAudioTracks()) {
        track.onended = () => {
          if (session === take) stop('The microphone disconnected. Listen back before transcribing.');
        };
      }
      take.meter = monitor(stream);
      recorder.start(1000);
      take.start = performance.now();
      take.timer = setInterval(() => {
        const elapsed = (performance.now() - take.start) / 1000;
        onTick(elapsed, take.meter?.level() ?? 0);
        if (elapsed >= Math.max(0.5, maxSeconds - 1)) stop('Recording stopped at the time limit.');
      }, 65);
      onStart();
    } catch (error) {
      if (session !== take) return;
      cancel();
      onError(recordingError(error));
    }
  }

  return { start, stop, cancel };
}
