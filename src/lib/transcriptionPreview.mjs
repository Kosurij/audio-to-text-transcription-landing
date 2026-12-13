export const previewFileDefaults = {maxFileBytes:100*1024*1024,supportedExtensions:['flac','mp3','m4a','mpeg','mpga','ogg','opus','wav','aac','wma','webm','mov','mp4','m4v']};
export const apiBase = (import.meta.env?.PUBLIC_PREVIEW_API_URL || 'https://api.audio-to-text-transcription.com').replace(/\/$/, '');
const largeVideoExtensions = ['mp4', 'mov', 'webm', 'm4v'];
const audioExtensions = ['m4a', 'mp3', 'wav', 'aac', 'flac', 'mpga', 'ogg', 'opus', 'wma'];
const microphoneExtensions = ['webm', 'm4a', 'ogg'];
const videoExtensions = [...largeVideoExtensions, 'mpeg'];
export const videoPreviewMaxBytes = 500 * 1024 * 1024;
const previewDurationLimitSeconds = 3600;

function getFileExtension(file) {
  const dot = file.name.lastIndexOf('.');
  return dot === -1 ? '' : file.name.slice(dot + 1).toLowerCase();
}

export function getMpegPreviewFileLimit(config = previewFileDefaults) {
  return Math.min(config.maxFileBytes, previewFileDefaults.maxFileBytes);
}

function isOversizeMpeg(file, config) {
  return getFileExtension(file) === 'mpeg' && file.size > getMpegPreviewFileLimit(config);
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

export function validatePreviewFile(file, config = previewFileDefaults, mode = 'all') {
  const videoOnly = mode === 'video';
  const fileKind = mode === 'all' ? 'audio or video file' : videoOnly ? 'video file' : 'audio file';
  if (!file || !file.size) return `Choose a non-empty ${fileKind}.`;
  const extension = getFileExtension(file);
  if (videoOnly && isOversizeMpeg(file, config)) {
    const maxMpegSize = Math.round(getMpegPreviewFileLimit(config) / 1024 / 1024);
    return `MPEG files can be up to ${maxMpegSize} MB here. For a larger video, export it as MP4 and try again.`;
  }
  const maxFileBytes = videoOnly && file.size > previewFileDefaults.maxFileBytes && largeVideoExtensions.includes(extension)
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
async function getConfig(signal) {
  const response = await fetch(`${apiBase}/web/preview-config`, {signal: AbortSignal.any([signal, AbortSignal.timeout(10000)])});
  if (!response.ok) throw new Error('The online preview is temporarily unavailable. Please try again later.');
  const data = await response.json();
  if (typeof data.enabled !== 'boolean' || !(data.maxFileBytes > 0) || !(data.dailySeconds > 0) || !Array.isArray(data.supportedExtensions)) throw new Error('The online preview is temporarily unavailable.');
  return data;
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
      try { data = JSON.parse(xhr.responseText); } catch { reject(new Error('The preview service returned an unexpected response. Please try again.')); return; }
      if (xhr.status < 200 || xhr.status >= 300) {
        let message = data.message || 'The preview could not be completed. Please try again.';
        if (data.retryAfterSeconds && data.code !== 'DAILY_PREVIEW_LIMIT') message += ` Try again after ${new Date(Date.now() + data.retryAfterSeconds * 1000).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}.`;
        reject(Object.assign(new Error(message), {code:typeof data.code === 'string' ? data.code : ''})); return;
      }
      if (typeof data.text !== 'string' || typeof data.hasMoreAudio !== 'boolean' || !(data.processedSeconds > 0 && data.processedSeconds <= previewDurationLimitSeconds)) {
        reject(new Error('The preview service returned an unexpected response.')); return;
      }
      resolve(data);
    };
    xhr.onerror = () => { cleanup(); reject(new Error('Could not connect. Check your connection and try again.')); };
    xhr.ontimeout = () => { cleanup(); reject(new Error('The preview timed out. Please try again.')); };
    xhr.onabort = () => { cleanup(); reject(new Error('Upload cancelled.')); };
    const body = new FormData(); body.append('audio', file); xhr.send(body);
  });
}
export function initialPreviewState() {
  return {config:null, file:null, status:'loading', error:'', errorCode:'', progress:0, result:null};
}
export function createPreviewController(options = {}) {
  const state = options.state || initialPreviewState();
  const configRequest = options.getConfig || getConfig;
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
      if (state.error) return;
      state.errorCode = '';
      current = new AbortController();
      const { signal } = current;
      state.progress = 0;
      try {
        let uploadFile = state.file;
        if (mode === 'video' && uploadFile.size > previewFileDefaults.maxFileBytes) {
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
        if (!disposed) { state.result = result; state.status = 'success'; }
      } catch (e) { if (!disposed) { state.error = e.message; state.errorCode = e.code || ''; state.status = 'error'; } }
    },
    dispose() { disposed = true; current?.abort(); configController?.abort(); },
  };
}
