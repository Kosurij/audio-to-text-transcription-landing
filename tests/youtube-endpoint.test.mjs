import test from 'node:test';
import assert from 'node:assert/strict';
import { transcriptResponse } from '../src/lib/youtubeEndpoint.mjs';
import handler from '../netlify/functions/youtube-transcript.mjs';

const endpoint = 'https://example.com/api/youtube-transcript';
const id = 'P26AE7NLx4Q';
const request = (data = { id }) => new Request(endpoint, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
});

test('only accepts a single YouTube video ID, never a URL, cookie or client-provided path', async () => {
  assert.equal((await handler(new Request(endpoint))).status, 405);
  assert.equal((await handler(new Request(endpoint, {method: 'POST', body: 'bad'}))).status, 415);
  for (const data of [{}, null, { id: [id] }, { id: 'https://example.com' }, { id, t: 335 }, { id: '123/4567890' }]) {
    assert.equal((await handler(request(data))).status, 400);
  }
});

test('returns only public caption text and times with the matching title, without caching', async () => {
  const response = await transcriptResponse(request(), async (videoId, signal) => {
    assert.equal(videoId, id);
    assert.equal(signal.aborted, false);
    return {
      videoDetails: {videoId, title: 'Lesson', description: 'omit'},
      segments: [
        {offset: 337.039, lang: 'en', text: 'I&#39;m taking\na break'},
        {offset: -1, text: 'invalid'}, {offset: 345, text: '  '}
      ]
    };
  });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    id, title: 'Lesson', language: 'en', generated: false, cues: [{seconds: 337, text: "I'm taking a break"}]
  });
});

test('distinguishes empty captions, mismatched video, service failure and rate limits', async () => {
  for (const [status, load] of [
    [404, () => null],
    [502, () => ({segments: []})],
    [503, () => { throw new Error('login_required') }],
    [503, () => { throw new Error('not_listed') }],
    [502, () => ({videoDetails:{videoId:'another'},segments:[{}]})],
    [502, () => { throw new Error('private upstream details') }],
    [429, () => { throw new Error('rate_limited') }]
  ]) {
    const response = await transcriptResponse(request(), load);
    assert.equal(response.status, status);
    assert.doesNotMatch(await response.text(), /private/);
  }
});
