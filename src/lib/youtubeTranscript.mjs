import { videoLink } from './videoTranscript.mjs';
import { requestTranscript } from './linkTranscript.mjs';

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
  const data = await requestTranscript('youtube', source.id, options);
  return { ...source, cues: data.cues, title: data.title, language: data.language, generated: data.generated };
}

export { cueAtStart } from './timedTranscript.mjs';
