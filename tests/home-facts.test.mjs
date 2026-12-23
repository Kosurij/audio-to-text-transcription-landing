import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { checkedRating, parseRating } from '../src/lib/storeRating.mjs';

test('only a valid store aggregate can replace the last known rating', () => {
  const label = '<span aria-label="Average rating 4.9 out of 5 stars."></span>';
  assert.deepEqual(parseRating(label + '<a>1,023 ratings</a>'), { value:'4.9', count:'1023' });
  assert.throws(() => parseRating(label + '<a>12,3 ratings</a>'));
  assert.throws(() => parseRating('<a>83 ratings</a>'));
  assert.throws(() => checkedRating({ value:'5.1', count:'83' }));
  assert.throws(() => checkedRating({ value:'4.9', count:'0' }));
});

test('localized HTML has regular offers, a native FAQ and early home-only requests', async () => {
  for (const locale of ['en','ru','de','es','fr','pt','ja','ko']) {
    const prefix = locale === 'en' ? '' : locale + '/';
    const html = await readFile(new URL('../dist/' + prefix + 'index.html', import.meta.url), 'utf8');
    const head = html.slice(0, html.indexOf('</head>'));
    assert.ok(head.includes('prefers-color-scheme: dark'));
    assert.ok(head.includes('__landingRequests'));
    assert.equal(head.includes('/transcribe/promotion'), process.env.PUBLIC_WEB_BILLING_ENABLED !== 'false');
    assert.ok(head.includes('/web/preview-config'));
    const graph = JSON.parse(head.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
    const offers = graph.find(node => node['@type'] === 'SoftwareApplication').offers;
    assert.equal(offers.length, 7);
    assert.ok(offers.every(offer => !offer.validThrough));
    const answers = graph.find(node => node['@type'] === 'FAQPage').mainEntity.map(q => q.acceptedAnswer.text);
    assert.equal(html.match(/<details [^>]*name="home-faq"/g)?.length, answers.length);
    assert.ok(!html.match(/<astro-island [^>]*(?:FAQSection|AppFooter)/));
    assert.ok(!answers.some(answer => /\{\w+\}/.test(answer)));
    assert.ok(answers.some(answer => answer.includes('100') && answer.includes('FLAC, MP3')));
    const count = (5000).toLocaleString(locale === 'pt' ? 'pt-PT' : locale);
    const weeklyUsers = html.match(/class="stat-value weekly-users"[^>]*>([^<]+)<\/span>\s*<span class="stat-label"[^>]*>([^<]+)</);
    assert.equal(weeklyUsers?.[1], count + '+', locale);
    const copy = JSON.parse(await readFile(new URL('../src/i18n/' + locale + '/copy.json', import.meta.url), 'utf8'));
    assert.equal(weeklyUsers[2], copy.home.weeklyUsers, locale);
    assert.match(html, /id="hero-file-info"[^>]*>[^<]*<span[^>]*>[^<]*100 (?:MB|МБ|Mo)/, locale);
    const quota = html.match(/<p class="demo-allowance"[^>]*>([^<]+)<\/p>/)?.[1];
    assert.ok(quota?.includes('60') && quota.includes('24'), locale);
    assert.ok(answers.some(answer => answer.includes(quota) && answer.includes('100') && answer.includes('Chrome')), locale);
    assert.ok(html.indexOf('data-cws-placement="hero"') > 0);
    assert.ok(html.indexOf('data-cws-placement="hero"') < html.indexOf('class="hero-preview-btn"'));
    for (const amount of ['119.99','74.99','189.99','6.99','12.99','19.99','4.99','9.99']) {
      const price = Number(amount).toLocaleString(locale);
      assert.ok(answers.some(answer => answer.includes(price)), locale + ' ' + price);
      assert.ok(html.split('id="faq"')[1].includes(price), locale + ' ' + price);
    }
    const inner = await readFile(new URL('../dist/' + prefix + 'tools/index.html', import.meta.url), 'utf8');
    assert.ok(!inner.includes('__landingRequests'));
  }
});
