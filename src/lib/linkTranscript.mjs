import { apiBase } from './transcriptionPreview.mjs';
import { transcriptSentences } from './videoTranscript.mjs';

// Keep private URL parameters and referral information out of link lookups.
export async function requestTranscript(provider, id, options = {}) {
  const social = provider === 'instagram' || provider === 'tiktok';
  // Social links may need a full media transfer and recognition after the metadata lookup.
  const deadline = AbortSignal.timeout(social ? 380000 : 16000);
  const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline;
  const load = options.fetch ?? fetch;
  const response = await load(options.endpoint ?? apiBase + '/web/' + provider + '-transcript', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), signal
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.code || data?.error || (response.status === 429 ? 'rate_limited' : 'unavailable'));
  if (social && data?.source === 'audio') {
    if (data.id !== id || typeof data.text !== 'string' || !data.text.trim() || data.hasMoreAudio !== false) {
      throw new Error('unavailable');
    }
    const cues = transcriptSentences(data.text.trim()).map(text => ({ text: text.trim(), seconds: null }));
    return { ...data, cues };
  }
  if (data?.id !== id || !Array.isArray(data.cues) || !data.cues.length ||
    !data.cues.every(cue => Number.isSafeInteger(cue?.seconds) && cue.seconds >= 0 && typeof cue.text === 'string' && cue.text.trim())) {
    throw new Error('unavailable');
  }
  if (social) {
    const text = data.cues.map(cue => cue.text).join(' ');
    if (data.hasMoreAudio || (data.text != null && data.text !== text)) throw new Error('unavailable');
    return { ...data, text };
  }
  return data;
}
