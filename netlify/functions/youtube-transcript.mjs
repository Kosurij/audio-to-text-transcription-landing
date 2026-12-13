import { fetchTranscript, YoutubeTranscriptTooManyRequestError } from 'youtube-transcript-plus';
import { transcriptResponse } from '../../src/lib/youtubeEndpoint.mjs';

export const config = {
  path: '/api/youtube-transcript',
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};

export default async function handler(request) {
  return transcriptResponse(request, async (id, signal) => {
    let stage = 'watch';
    let generated = false;
    const read = async ({ url, method, headers, body, userAgent }) => {
      const target = new URL(url);
      if (target.origin !== 'https://www.youtube.com' || target.username || target.password ||
          !['/watch', '/youtubei/v1/player', '/api/timedtext'].includes(target.pathname)) {
        throw new Error('unavailable');
      }
      const response = await fetch(target, {
        method, headers: { ...headers, 'User-Agent': userAgent }, body, signal, redirect: 'error'
      });
      if (response.status === 429) throw new YoutubeTranscriptTooManyRequestError();
      return response;
    };
    try {
      const result = await fetchTranscript(id, {
        videoDetails: true, signal, retries: 0,
        videoFetch: read,
        async playerFetch(params) {
          stage = 'player';
          const response = await read(params);
          if (!response.ok) return response;
          const player = await response.clone().json();
          const state = player.playabilityStatus?.status;
          if (state === 'LOGIN_REQUIRED') throw new Error('login_required');
          if (state === 'OK') {
            const tracks = player.captions?.playerCaptionsTracklistRenderer?.captionTracks;
            if (Array.isArray(tracks) && !tracks.length) throw new Error('no_captions');
            if (!tracks?.length) throw new Error('not_listed');
            generated = tracks[0].kind === 'asr';
          }
          return response;
        },
        transcriptFetch(params) {
          stage = 'track';
          return read(params);
        }
      });
      return { ...result, generated };
    } catch (error) {
      if (error.message === 'no_captions') return null;
      if (['not_listed', 'login_required'].includes(error.message)) throw error;
      if (error instanceof YoutubeTranscriptTooManyRequestError) throw new Error('rate_limited');
      throw new Error(stage + '_unavailable');
    }
  });
}
