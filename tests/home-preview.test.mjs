import assert from 'node:assert/strict';
import { test } from 'node:test';
import { render } from './built.mjs';

test('SSR exposes only public demo settings and respects changes between visitors', async t => {
  let config = { enabled: true, dailySeconds: 3600, maxFileBytes: 52428800,
    supportedExtensions: ['wav', 'flac'], unexpected: 'do-not-serialize' };
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/transcribe/promotion')) return Response.json({ promotion: null });
    requests.push({url, options});
    return Response.json(config);
  });
  const html = await (await render('/', { cookie: 'visitor=example' })).text();
  assert.equal(requests.length, 1);
  assert.ok(requests[0].url.endsWith('/web/preview-config'));
  assert.deepEqual(requests[0].options.headers, { Origin: 'https://audio-to-text-transcription.com' });
  assert.equal(requests[0].options.credentials, 'omit');
  assert.ok(!html.includes('do-not-serialize'));
  assert.equal(html.match(/Max 50 MB/g)?.length, 2);
  assert.ok(html.includes('accept=".wav,.flac"'));
  config.enabled = false;
  const disabled = await (await render('/ru/')).text();
  assert.ok(disabled.includes('Сервис временно недоступен'));
  config.supportedExtensions = [null];
  const fallback = await (await render('/')).text();
  assert.ok(fallback.includes('Max 100 MB'));
  assert.ok(!fallback.includes('temporarily unavailable. Please try again later.'));
});
