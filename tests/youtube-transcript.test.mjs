import test from 'node:test';
import assert from 'node:assert/strict';
import { getYoutubeTranscript, cueAtStart } from '../src/lib/youtubeTranscript.mjs';

const link = 'https://www.youtube.com/watch?v=P26AE7NLx4Q&t=335s&list=example&si=test';
const cues = [{seconds: 331, text: 'Intro'}, {seconds: 337, text: 'Example'}, {seconds: 342, text: 'Last'}];

test('keeps link time local and sends only the selected video ID', async () => {
  const endpoint = 'https://example.com/web/youtube-transcript';
  const result = await getYoutubeTranscript(link, {endpoint, fetch: async (target, options) => {
    assert.equal(target, endpoint);
    assert.equal(options.credentials, 'omit');
    assert.deepEqual(JSON.parse(options.body), {id: 'P26AE7NLx4Q'});
    return Response.json({id:'P26AE7NLx4Q', title:'English lesson', generated:true, cues});
  }});
  assert.equal(result.start, 335);
  assert.equal(result.generated, true);
  assert.equal(cueAtStart(result.cues, result.start), 1);
  assert.equal(cueAtStart(result.cues, 337), 1);
  assert.equal(cueAtStart(result.cues, 0), 0);
  assert.equal(cueAtStart(result.cues, 400), 2);
});

test('rejects invalid URLs before lookup and never treats failed requests as empty captions', async () => {
  const load = (body, status) => getYoutubeTranscript(link, {fetch: async () => Response.json(body, {status})});
  await assert.rejects(getYoutubeTranscript('https://example.com/', {fetch: () => assert.fail()}), /invalid_id/);
  await assert.rejects(load({id:'wrong', cues}, 200), /unavailable/);
  await assert.rejects(load({id:'P26AE7NLx4Q', cues:[]}, 200), /unavailable/);
  await assert.rejects(load({error:'login_required'}, 503), /login_required/);
  await assert.rejects(load({error:'no_captions'}, 404), /no_captions/);
  await assert.rejects(load({}, 429), /rate_limited/);
});

test('links are resolved by the website API with no client credentials', async () => {
  await getYoutubeTranscript(link, {fetch: async (target, options) => {
    assert.equal(target, 'https://api.audio-to-text-transcription.com/web/youtube-transcript');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), {id:'P26AE7NLx4Q'});
    return Response.json({id:'P26AE7NLx4Q', cues});
  }});
});
