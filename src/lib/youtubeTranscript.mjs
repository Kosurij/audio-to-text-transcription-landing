import { videoLink } from './videoTranscript.mjs';
import { apiBase } from './transcriptionPreview.mjs';

// Shared by the website and a future extension. Do not send the timestamp,
// playlist, referral parameters or the original URL to the caption service.
export function youtubeSource(input) {
  const url = videoLink(input, 'YouTube');
  if (!url) return null;
  const params = new URL(url).searchParams;
  return { url, id: params.get('v'), start: parseInt(params.get('t'), 10) || 0 };
}

export async function getYoutubeTranscript(input, options = {}) {
  const source = youtubeSource(input);
  if (!source) throw new Error('invalid_id');
  const signal = options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(16000)]) : AbortSignal.timeout(16000);
  const load = options.fetch ?? fetch;
  const response = await load(options.endpoint ?? apiBase + '/web/youtube-transcript', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: source.id }), signal
  });
  if (response.status === 429) throw new Error('rate_limited');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'unavailable');
  if (data.id !== source.id || !Array.isArray(data.cues) || !data.cues.length ||
    !data.cues.every(cue => Number.isSafeInteger(cue.seconds) && cue.seconds >= 0 && typeof cue.text === 'string')) {
    throw new Error('unavailable');
  }
  return { ...source, cues: data.cues, title: data.title, language: data.language, generated: data.generated };
}

// Anchor a timestamped link to the first caption at or after its start.
export function cueAtStart(cues, start) {
  if (!start) return 0;
  const next = cues.findIndex(cue => cue.seconds >= start);
  return next < 0 ? Math.max(0, cues.length - 1) : next;
}
