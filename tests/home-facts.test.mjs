import assert from 'node:assert/strict';
import { test } from 'node:test';
import { render } from './built.mjs';
import { checkedRating, parseRating } from '../src/lib/storeRating.mjs';

test('only a valid store aggregate can replace the last known rating', () => {
  const label = '<span aria-label="Average rating 4.9 out of 5 stars."></span>';
  assert.deepEqual(parseRating(label + '<a>1,023 ratings</a>'), { value:'4.9', count:'1023' });
  assert.throws(() => parseRating(label + '<a>12,3 ratings</a>'));
  assert.throws(() => parseRating('<a>83 ratings</a>'));
  assert.throws(() => checkedRating({ value:'5.1', count:'83' }));
  assert.throws(() => checkedRating({ value:'4.9', count:'0' }));
});

test('each language serves matching FAQ, demo guide and offers, with bounded theme-aware caching',
  { skip:process.env.PUBLIC_WEB_BILLING_ENABLED === 'false' }, async t => {
  const now = Date.parse('2026-12-24T05:00:00Z');
  t.mock.timers.enable({ apis:['Date'], now });
  const endsAt = new Date(now + 50_000).toISOString();
  const promotion = { offerId:'123', theme:'sale', percent:10, startsAt:new Date(now - 5000), endsAt };
  const config = { enabled:true, dailySeconds:3600, maxFileBytes:52428800, supportedExtensions:['wav','flac'] };
  t.mock.method(globalThis, 'fetch', async url => Response.json(url.endsWith('/promotion') ? {promotion} : config));
  const hint = 'Sec-CH-Prefers-Color-Scheme';
  const cdn = 'netlify-cdn-cache-control';
  for (const locale of ['en','ru','de','es','fr','pt','ja','ko']) {
    const response = await render(locale === 'en' ? '/' : '/' + locale + '/', { [hint]:'dark' });
    assert.equal(response.status, 200, locale);
    assert.equal(response.headers.get('netlify-vary'), 'header=' + hint, locale);
    assert.ok(response.headers.get('vary').includes(hint));
    assert.match(response.headers.get(cdn), /durable, max-age=30,/);
    assert.match(response.headers.get('cache-control'), /max-age=0,/);
    const html = await response.text();
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
    const offers = graph.find(node => node['@type'] === 'SoftwareApplication').offers;
    assert.equal(offers.length, 7);
    for (const offer of offers) {
      assert.equal(offer.validThrough, offer.price === '0' ? undefined : endsAt);
    }
    const answers = graph.find(node => node['@type'] === 'FAQPage').mainEntity.map(q => q.acceptedAnswer.text);
    assert.equal(html.match(/<details [^>]*name="home-faq"/g)?.length, answers.length);
    assert.ok(!html.match(/<astro-island [^>]*(?:FAQSection|AppFooter)/));
    assert.ok(!answers.some(answer => /\{\w+\}/.test(answer)));
    assert.ok(answers.some(answer => answer.includes('50') && answer.includes('WAV, FLAC')));
    assert.ok(html.split('class="guide-steps"')[1].split('</ol>')[0].includes('WAV, FLAC'));
    for (const amount of ['107.99','67.49','170.99','6.29','11.69','17.99','4.49','8.99']) {
      const price = Number(amount).toLocaleString(locale);
      assert.ok(answers.some(answer => answer.includes(price)), locale + ' ' + price);
      assert.ok(html.split('id="faq"')[1].includes(price), locale + ' ' + price);
    }
  }
  t.mock.timers.tick(40_000);
  assert.match((await render('/')).headers.get(cdn), /max-age=9,/);
  t.mock.timers.tick(10_000);
  const expired = await render('/');
  assert.equal(expired.headers.get(cdn), 'no-store');
  assert.ok(!(await expired.text()).includes('validThrough'));
  t.mock.timers.tick(10_000);
  promotion.endsAt = new Date(Date.now() + 120_000).toISOString();
  await render('/');
  t.mock.timers.tick(55_000);
  assert.match((await render('/')).headers.get(cdn), /max-age=4,/);
  config.supportedExtensions = [];
  assert.equal((await render('/')).headers.get(cdn), 'no-store');
});
