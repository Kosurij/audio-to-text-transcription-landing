export const previewFileDefaults = {maxFileBytes:100*1024*1024,supportedExtensions:['flac','mp3','m4a','mpeg','mpga','ogg','opus','wav','aac','wma','webm','mov','mp4','m4v']};
export const apiBase = (import.meta.env?.PUBLIC_PREVIEW_API_URL || 'https://api.audio-to-text-transcription.com').replace(/\/$/, '');
const largeVideoExtensions = ['mp4', 'mov', 'webm', 'm4v'];
const audioExtensions = ['m4a', 'mp3', 'wav', 'aac', 'flac', 'mpga', 'ogg', 'opus', 'wma'];
const microphoneExtensions = ['webm', 'm4a', 'ogg'];
const videoExtensions = [...largeVideoExtensions, 'mpeg'];
export const videoPreviewMaxBytes = 500 * 1024 * 1024;
const previewDurationLimitSeconds = 3600;
const previewWindowSeconds = 24 * 3600;

// The public config reports a shared allowance, not an individual balance.
export function demoAllowance(template, config, locale) {
  if (config?.enabled === false) return '';
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return template
    .replace('{minutes}', format.format((config?.dailySeconds ?? previewDurationLimitSeconds) / 60))
    .replace('{hours}', format.format((config?.windowSeconds ?? previewWindowSeconds) / 3600));
}

function getFileExtension(file) {
  const dot = file.name.lastIndexOf('.');
  return dot === -1 ? '' : file.name.slice(dot + 1).toLowerCase();
}

function directVideoLimit(config) {
  return Math.min(config?.maxFileBytes ?? previewFileDefaults.maxFileBytes, previewFileDefaults.maxFileBytes);
}

function isOversizeMpeg(file, config) {
  return getFileExtension(file) === 'mpeg' && file.size > directVideoLimit(config);
}

async function prepareLargeVideo(file, signal, config) {
  const { extractPreviewAudio } = await import('./extractPreviewAudio.mjs').catch(cause => {
    throw Object.assign(new Error('The audio tools could not load. Reload the page and try again.', { cause }), {
      code: 'PREVIEW_TOOLS_LOAD_FAILED',
    });
  });
  return extractPreviewAudio(file, signal, {
    supportedExtensions: config.supportedExtensions,
    maxDuration: Math.min(config.dailySeconds ?? previewDurationLimitSeconds, previewDurationLimitSeconds),
  });
}

export function getPreviewExtensions(config, mode = 'all') {
  const supported = (config ?? previewFileDefaults).supportedExtensions;
  if (mode === 'all') return supported;
  if (mode === 'microphone') return microphoneExtensions.filter(extension => supported.includes(extension));
  const allowed = mode === 'video' ? videoExtensions : audioExtensions;
  return allowed.filter(extension => supported.includes(extension));
}

export function getVideoLimits(config) {
  const extensions = getPreviewExtensions(config, 'video');
  const directMB = Math.round(directVideoLimit(config) / 1024 / 1024);
  return {
    directMB,
    formats: extensions.filter(ext => ext !== 'mpeg')
      .map(ext => ext === 'webm' ? 'WebM' : ext.toUpperCase()).join(', '),
    maxMB: videoPreviewMaxBytes / 1024 / 1024,
    mpegMB: extensions.includes('mpeg') ? directMB : null,
  };
}

export function validatePreviewFile(file, config = previewFileDefaults, mode = 'all') {
  const videoOnly = mode === 'video';
  const fileKind = mode === 'all' ? 'audio or video file' : videoOnly ? 'video file' : 'audio file';
  if (!file || !file.size) return `Choose a non-empty ${fileKind}.`;
  const extension = getFileExtension(file);
  if (videoOnly && isOversizeMpeg(file, config)) {
    const maxMpegSize = Math.round(directVideoLimit(config) / 1024 / 1024);
    return `MPEG files can be up to ${maxMpegSize} MB here. For a larger video, export it as MP4 and try again.`;
  }
  const maxFileBytes = videoOnly && largeVideoExtensions.includes(extension)
    ? videoPreviewMaxBytes
    : config.maxFileBytes;
  if (file.size > maxFileBytes) return `This file is too large. The preview limit is ${Math.round(maxFileBytes / 1024 / 1024)} MB.`;
  // Browsers can label audio-only WebM as video/webm. The mixed uploader accepts either.
  if (mode === 'audio' && extension === 'webm') {
    return 'For WebM recordings, use the audio and video uploader on the homepage.';
  }
  const wrongMediaType = (videoOnly && file.type?.startsWith('audio/'))
    || (mode === 'audio' && file.type?.startsWith('video/'))
    || (mode === 'microphone' && !file.type?.startsWith('audio/'));
  if (!getPreviewExtensions(config, mode).includes(extension) || wrongMediaType) {
    const article = videoOnly ? 'a' : 'an';
    return `This file format is not supported. Choose ${article} ${fileKind}.`;
  }
  return '';
}
async function getPreviewConfig(signal) {
  const pending = globalThis.window?.__landingRequests?.preview;
  const data = await (pending ?? fetch(`${apiBase}/web/preview-config`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    credentials: 'omit',
  }).then(response => response.ok ? response.json() : null));
  signal.throwIfAborted();
  const { enabled, maxFileBytes, dailySeconds, supportedExtensions } = data ?? {};
  if (typeof enabled !== 'boolean' || !Number.isSafeInteger(maxFileBytes) || maxFileBytes <= 0 ||
      !Number.isSafeInteger(dailySeconds) || dailySeconds <= 0 ||
      !Array.isArray(supportedExtensions) || !supportedExtensions.length ||
      !supportedExtensions.every(ext => typeof ext === 'string' && /^[a-z0-9]+$/i.test(ext))) {
    throw new Error('The online preview is temporarily unavailable.');
  }
  const windowSeconds = Number.isSafeInteger(data.windowSeconds) && data.windowSeconds > 0
    ? data.windowSeconds : previewWindowSeconds;
  return { enabled, maxFileBytes, dailySeconds, windowSeconds, supportedExtensions };
}
export function uploadPreview(file, signal, onProgress, onUploaded) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const cleanup = () => signal.removeEventListener('abort', abort);
    if (signal.aborted) { reject(new Error('Upload cancelled.')); return; }
    signal.addEventListener('abort', abort, {once: true});
    xhr.open('POST', `${apiBase}/web/transcribe-preview`);
    xhr.timeout = 365000;
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
    xhr.upload.onload = onUploaded;
    xhr.onload = () => {
      cleanup();
      let data;
      try { data = JSON.parse(xhr.responseText); } catch { /* Proxies can return HTML error pages. */ }
      if (xhr.status < 200 || xhr.status >= 300) {
        const fallback = xhr.status === 413 ? 'FILE_TOO_LARGE' : xhr.status === 429 ? 'REQUEST_RATE_LIMIT' : 'PREVIEW_UNAVAILABLE';
        const code = typeof data?.code === 'string' && data.code ? data.code : fallback;
        let message = typeof data?.message === 'string' && data.message.trim()
          ? data.message : 'The preview could not be completed. Please try again.';
        if (Number.isFinite(data?.retryAfterSeconds) && data.retryAfterSeconds > 0 && code !== 'DAILY_PREVIEW_LIMIT') {
          const time = new Date(Date.now() + data.retryAfterSeconds * 1000);
          message += ' Try again after ' + time.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) + '.';
        }
        reject(Object.assign(new Error(message), {code, stage:'response'}));
        return;
      }
      if (typeof data?.text !== 'string' || !data.text.trim() || typeof data.hasMoreAudio !== 'boolean'
        || !Number.isFinite(data.processedSeconds) || data.processedSeconds <= 0 || data.processedSeconds > previewDurationLimitSeconds) {
        reject(Object.assign(new Error('The preview service returned an unexpected response. Please try again.'), {code:'INVALID_RESPONSE', stage:'response'}));
        return;
      }
      resolve(data);
    };
    xhr.onerror = () => { cleanup(); reject(Object.assign(new Error('Could not connect. Check your connection and try again.'), {code:'NETWORK_ERROR'})); };
    xhr.ontimeout = () => { cleanup(); reject(Object.assign(new Error('The preview timed out. Please try again.'), {code:'PREVIEW_TIMEOUT'})); };
    xhr.onabort = () => { cleanup(); reject(new Error('Upload cancelled.')); };
    const body = new FormData(); body.append('audio', file); xhr.send(body);
  });
}
export function needsNewFile(code) {
  return ['EMPTY_FILE', 'FILE_TOO_LARGE', 'INVALID_AUDIO', 'AUDIO_TOO_LONG', 'UNSUPPORTED_FORMAT',
    'NO_AUDIO_TRACK', 'NO_SPEECH_DETECTED', 'INVALID_FILE'].includes(code);
}

export function initialPreviewState() {
  return {config:null, file:null, status:'loading', error:'', errorCode:'', progress:0, result:null};
}
export function createPreviewController(options = {}) {
  const state = options.state || initialPreviewState();
  const configRequest = options.getConfig || getPreviewConfig;
  const transcribe = options.transcribe || uploadPreview;
  const prepareVideo = options.prepareVideo || prepareLargeVideo;
  let current = null; let configController = null; let disposed = false;
  const busy = () => ['preparing', 'uploading', 'processing'].includes(state.status);
  return {
    state,
    get busy() { return busy(); },
    async init() {
      if (disposed) return;
      configController?.abort();
      configController = new AbortController();
      try { const config = await configRequest(configController.signal); if (disposed) return;
        state.config = config; if (state.status === 'loading') state.status = config.enabled ? 'idle' : 'disabled';
      } catch (e) { if (!disposed && state.status === 'loading') { state.status = 'disabled'; } }
    },
    select(file) {
      if (disposed || busy()) return;
      const mode = options.mode ?? 'all';
      const config = state.config ?? previewFileDefaults;
      state.error = file ? validatePreviewFile(file, config, mode) : '';
      state.file = state.error ? null : file;
      state.errorCode = mode === 'video' && file && isOversizeMpeg(file, config) && file.size <= videoPreviewMaxBytes
        ? 'MPEG_EXTENSION_OPTION'
        : '';
      state.result = null;
      state.progress = 0;
      state.status = 'idle';
    },
    async submit() {
      if (disposed || busy() || !state.file) return;
      const mode = options.mode ?? 'all';
      const config = state.config ?? previewFileDefaults;
      state.error = validatePreviewFile(state.file, config, mode);
      if (state.error) {
        state.errorCode = 'INVALID_FILE';
        state.status = 'error';
        return;
      }
      options.onStart?.();
      state.errorCode = '';
      current = new AbortController();
      const { signal } = current;
      state.progress = 0;
      try {
        let uploadFile = state.file;
        if (mode === 'video' && uploadFile.size > directVideoLimit(config)) {
          state.status = 'preparing';
          uploadFile = await prepareVideo(uploadFile, signal, config);
          signal.throwIfAborted();
          const uploadError = validatePreviewFile(uploadFile, state.config ?? config);
          if (uploadError) throw new Error(uploadError);
        }
        state.status = 'uploading';
        const result = await transcribe(uploadFile, signal,
          value => { if (!disposed) state.progress = value; },
          () => { if (!disposed) state.status = 'processing'; });
        if (disposed) return;
        state.result = result;
        state.status = 'success';
      } catch (e) {
        if (disposed) return;
        const stage = e.stage === 'response' ? 'response' : state.status;
        state.error = e.message;
        state.errorCode = e.code || '';
        state.status = 'error';
        return { stage, error: state.errorCode };
      }
      return { stage: 'success' };
    },
    dispose() { disposed = true; current?.abort(); configController?.abort(); },
  };
}
