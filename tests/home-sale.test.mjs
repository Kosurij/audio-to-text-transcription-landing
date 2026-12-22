import assert from 'node:assert/strict';
import { test } from 'node:test';
import { render } from './built.mjs';

const saleRequests = api => api.mock.calls.filter(call => call.arguments[0].endsWith('/transcribe/promotion'));

test('only localized home pages have a dynamic language route', async () => {
  assert.equal((await render('/unknown/')).status, 404);
  assert.equal((await render('/en/')).status, 404);
  const redirect = await render('/ru?utm_source=test');
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get('location'), '/ru/?utm_source=test');
});

test('a failed API request falls back to regular prices without caching the failure', async t => {
  const api = t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  const response = await render('/ru/');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(!(await response.text()).includes('role="timer"'));
  const home = await (await render('/')).text();
  assert.ok(home.includes('$119.99 billed annually'));
  assert.equal(saleRequests(api).length, process.env.PUBLIC_WEB_BILLING_ENABLED === 'false' ? 0 : 2);
});

test('SSR shares public metadata but checks campaign dates on each request', async t => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  t.mock.timers.enable({ apis: ['Date'], now });
  const promotion = { offerId: '358', theme: 'new-year', percent: 10,
    startsAt: new Date(now - 1000), endsAt: new Date(now + 30_000) };
  const api = t.mock.method(globalThis, 'fetch', async () => Response.json({ promotion }));
  const home = await (await render('/')).text();
  if (process.env.PUBLIC_WEB_BILLING_ENABLED === 'false') {
    assert.equal(saleRequests(api).length, 0);
    assert.ok(!home.includes('role="timer"'));
    return;
  }
  assert.equal(saleRequests(api).length, 1);
  assert.equal(home.match(/role="timer"[^>]*>[^<]*00:00:30/g)?.length, 2);
  assert.ok(home.includes('$107.99 billed annually'));
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
  const pro = graph.find(node => node['@type'] === 'SoftwareApplication').offers.find(offer => offer.name === 'Pro — yearly');
  assert.equal(pro.price, '107.99');
  assert.equal(pro.priceSpecification.price, pro.price);
  t.mock.timers.tick(10_000);
  const ru = await (await render('/ru/')).text();
  assert.equal(ru.match(/role="timer"[^>]*>[^<]*00:00:20/g)?.length, 2);
  t.mock.timers.tick(20_000);
  const expired = await (await render('/')).text();
  assert.ok(!expired.includes('role="timer"'));
  assert.ok(expired.includes('$119.99 billed annually'));
  assert.equal(saleRequests(api).length, 1);
  t.mock.timers.tick(30_000);
  await (await render('/')).text();
  assert.equal(saleRequests(api).length, 2);
});
