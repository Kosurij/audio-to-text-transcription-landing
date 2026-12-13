import { apiBase } from './transcriptionPreview.mjs';

// Keep private URL parameters and referral information out of link lookups.
export async function requestTranscript(provider, id, options = {}) {
  const signal = options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(16000)]) : AbortSignal.timeout(16000);
  const load = options.fetch ?? fetch;
  const response = await load(options.endpoint ?? apiBase + '/web/' + provider + '-transcript', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), signal
  });
  if (response.status === 429) throw new Error('rate_limited');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'unavailable');
  if (data?.id !== id || !Array.isArray(data.cues) || !data.cues.length ||
    !data.cues.every(cue => Number.isSafeInteger(cue?.seconds) && cue.seconds >= 0 && typeof cue.text === 'string' && cue.text.trim())) {
    throw new Error('unavailable');
  }
  return data;
}
