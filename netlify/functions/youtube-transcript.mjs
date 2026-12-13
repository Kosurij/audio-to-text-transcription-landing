import { fetchTranscript, YoutubeTranscriptDisabledError, YoutubeTranscriptTooManyRequestError } from 'youtube-transcript-plus';
import { transcriptResponse } from '../../src/lib/youtubeEndpoint.mjs';

export const config = {
  path: '/api/youtube-transcript',
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};

export default async function handler(request) {
  return transcriptResponse(request, async (id, signal) => {
    try {
      return await fetchTranscript(id, { videoDetails: true, signal, retries: 0 });
    } catch (error) {
      if (error instanceof YoutubeTranscriptDisabledError) return null;
      if (error instanceof YoutubeTranscriptTooManyRequestError) throw new Error('rate_limited');
      throw error;
    }
  });
}
