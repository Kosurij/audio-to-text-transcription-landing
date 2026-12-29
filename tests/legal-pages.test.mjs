import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const home = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const footerStart = home.indexOf('<footer');
const footerEnd = home.indexOf('</footer>') + '</footer>'.length;
const footer = home.slice(footerStart, footerEnd);

test('footer shows the Kobaltstack LLC entity, not a previous entity', () => {
  assert.match(footer, /Kobaltstack LLC/);
  assert.match(footer, /447 Broadway, 2nd Floor, 3436, New York, NY 10013, New York, US/);
  assert.doesNotMatch(footer, /PE Yuri Kosenko/);
  assert.doesNotMatch(footer, /Pavlodar/);
  assert.doesNotMatch(footer, /SHIFT LLC|Argel|Kotayk/);
});

test('footer links to Terms of Service and Refund Policy in Legal', () => {
  assert.match(footer, /<a href="\/legal\/terms\/"[^>]*>Terms of Service<\/a>/);
  assert.match(footer, /<a href="\/legal\/refund\/"[^>]*>Refund Policy<\/a>/);
});

test('footer publishes the general information email address', () => {
  assert.match(
    footer,
    /<a href="mailto:info@audio-to-text-transcription\.com"[^>]*>info@audio-to-text-transcription\.com<\/a>/,
  );
  assert.doesNotMatch(footer, /support@audio-to-text-transcription\.com/);
});

test('global Organization JSON-LD uses the Kobaltstack LLC entity and US address', () => {
  const match = home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'JSON-LD script is missing');
  const jsonLd = JSON.parse(match[1]);
  const org = jsonLd['@graph'].find((item) => item['@type'] === 'Organization');

  assert.equal(org.legalName, 'Kobaltstack LLC');
  assert.deepEqual(org.address, {
    '@type': 'PostalAddress',
    streetAddress: '447 Broadway, 2nd Floor, 3436',
    addressLocality: 'New York',
    addressRegion: 'New York',
    postalCode: '10013',
    addressCountry: 'US',
  });
  assert.equal(org.founder, undefined);
});

const privacy = await readFile(new URL('../dist/legal/privacy/index.html', import.meta.url), 'utf8');

test('privacy page names Kobaltstack LLC as the operating entity', () => {
  assert.match(
    privacy,
    /Audio To Text Transcription is operated by Kobaltstack LLC, with its address at 447 Broadway, 2nd Floor, 3436, New York, NY 10013, New York, US\./,
  );
  assert.match(privacy, /European Economic Area \(GDPR\)/);
  assert.match(privacy, /California Residents \(CCPA\)/);
  assert.match(privacy, /Cookies and Similar Technologies/);
  assert.match(privacy, /Chrome Web Store Limited Use Disclosure/);
  assert.doesNotMatch(privacy, /We do not retain recordings or completed transcripts on our servers|Completed transcripts: not stored/);
  assert.match(privacy, /extension confirms receipt/);
  assert.match(privacy, /only the audio/);
  assert.match(privacy, /not saved in our database/);
  assert.doesNotMatch(privacy, /\S<a href="mailto:support@audio-to-text-transcription\.com"/);
});

const terms = await readFile(new URL('../dist/legal/terms/index.html', import.meta.url), 'utf8');

test('terms page covers the Kobaltstack LLC entity, service description, and drops Promotions', () => {
  assert.match(terms, /<h1[^>]*>Terms of Service<\/h1>/);
  assert.match(terms, /Last Updated: <time datetime="2026-12-29">December 29, 2026<\/time>/);
  assert.match(terms, /operated under Kobaltstack LLC/);
  assert.match(terms, /Chrome extension, which convert uploaded or recorded audio and video into text/);
  assert.match(terms, /governed by the laws applicable to Kobaltstack LLC/);
  assert.match(terms, /support@audio-to-text-transcription\.com/);
  assert.doesNotMatch(terms, />Promotions</);
  assert.doesNotMatch(terms, /SHIFT LLC|Armenia|American Arbitration Association/);
  assert.match(terms, /If unresolved within 60 days/);
});

const refund = await readFile(new URL('../dist/legal/refund/index.html', import.meta.url), 'utf8');

test('refund page promises a 14-day guarantee and 7-business-day processing', () => {
  assert.match(refund, /<h1[^>]*>Refund Policy<\/h1>/);
  assert.match(refund, /Last Updated: October 27, 2026/);
  assert.match(refund, /14-day money-back guarantee/);
  assert.match(refund, /paid subscriptions and one-time minute-pack purchases/);
  assert.match(refund, /within 7 business days/);
  assert.doesNotMatch(refund, /20-day/);
  assert.match(refund, /within 14 days of the relevant charge/);
  assert.match(refund, /within 2 business days/);
  assert.match(refund, /statutory consumer rights/);
  assert.match(refund, /reason is optional/);
  assert.doesNotMatch(refund, /30-day|30-Day|within 30 days/);
});

const sitemap = await readFile(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
const llmsTxt = await readFile(new URL('../dist/llms.txt', import.meta.url), 'utf8');

test('sitemap lists only canonical trailing-slash URLs for indexable pages', () => {
  const origin = 'https://audio-to-text-transcription.com';
  for (const path of ['legal/privacy', 'legal/terms', 'legal/refund', 'company/contact', 'company/about']) {
    assert.ok(sitemap.includes(`<loc>${origin}/${path}/</loc>`));
    assert.ok(!sitemap.includes(`<loc>${origin}/${path}</loc>`));
    assert.ok(!sitemap.includes(`<loc>${origin}/${path.split('/').at(-1)}/</loc>`));
  }

  for (const lang of ['', 'ru/', 'de/', 'es/', 'fr/', 'pt/', 'ja/', 'ko/']) {
    for (const [page, published] of Object.entries({ privacy: '2026-12-29', refund: '2026-10-27', terms: '2026-12-29' })) {
      const url = origin + '/' + lang + 'legal/' + page + '/';
      const entry = sitemap.split('<loc>' + url + '</loc>')[1]?.split('</url>')[0];
      const date = entry?.match(/<lastmod>([0-9-]+)<\/lastmod>/)?.[1];
      assert.ok(date >= published, url + ' lastmod ' + date);
    }
  }
});

test('all translations distinguish cloud history from live, background and website transcription', async () => {
  for (const lang of ['', 'ru/', 'de/', 'es/', 'fr/', 'pt/', 'ja/', 'ko/']) {
    const page = await readFile(new URL('../dist/' + lang + 'legal/privacy/index.html', import.meta.url), 'utf8');
    assert.match(page, /<time datetime="2026-12-29">/);
    const cloud = page.split('id="cloud-history"')[1]?.split('</section>')[0];
    assert.ok(cloud, lang);
    for (const value of ['Chrome', '10', '90', '7']) assert.ok(cloud.includes(value), lang + ' ' + value);
    const conditions = await readFile(new URL('../dist/' + lang + 'legal/terms/index.html', import.meta.url), 'utf8');
    assert.match(conditions, /<time datetime="2026-12-29">/);
    assert.ok(conditions.includes(`href="/${lang}legal/privacy/#cloud-history"`), lang);
    assert.match(page, /id="live-transcription"/);
    assert.match(page, /Soniox[^<]+ElevenLabs/);
    assert.match(page, /id="background-jobs"/);
    assert.match(page, /id="web-preview"/);
  }
});

test('rendered internal links do not advertise redirecting page URLs', () => {
  for (const page of [home, refund]) {
    assert.doesNotMatch(page, /href="\/(?:about|contact|privacy|terms|refund)\/?"/);
  }
});

test('llms.txt lists Terms of Service and Refund Policy under Legal', () => {
  const legalSection = llmsTxt.slice(llmsTxt.indexOf('## Legal'), llmsTxt.indexOf('## Support'));
  assert.match(legalSection, /\[Terms of Service\]\(https:\/\/audio-to-text-transcription\.com\/legal\/terms\/\)/);
  assert.match(legalSection, /\[Refund Policy\]\(https:\/\/audio-to-text-transcription\.com\/legal\/refund\/\)/);
});

test('legacy pages have direct permanent Netlify redirects to nested destinations', async () => {
  const redirects = await readFile(new URL('../dist/_redirects', import.meta.url), 'utf8');
  assert.deepEqual(redirects.trim().split('\n').map(line => line.split(/\s+/)), [
    ['/about', '/company/about/', '301'],
    ['/contact', '/company/contact/', '301'],
    ['/privacy', '/legal/privacy/', '301'],
    ['/terms', '/legal/terms/', '301'],
    ['/refund', '/legal/refund/', '301'],
  ]);
});
