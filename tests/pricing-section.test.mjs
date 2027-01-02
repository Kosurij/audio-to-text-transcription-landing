import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const pricingStart = html.indexOf('<section id="pricing"');
const pricingEnd = html.indexOf('<section class="faq"', pricingStart);
const pricing = pricingStart >= 0 && pricingEnd > pricingStart
  ? html.slice(pricingStart, pricingEnd)
  : '';

test('pricing section exposes every approved plan and benefit', () => {
  assert.notEqual(pricing, '', 'rendered pricing section is missing');
  assert.match(pricing, /Start free, then upgrade when your workflow grows/);
  assert.match(pricing, /Free[\s\S]*\$0[\s\S]*60 minutes per week/);
  assert.match(pricing, /Basic[\s\S]*\$6\.25[\s\S]* \/ month[\s\S]*2,400 minutes \/ 30 days[\s\S]*\$74\.99 billed annually/);
  assert.match(pricing, /Pro[\s\S]*\$10\.00[\s\S]* \/ month[\s\S]*7,200 minutes \/ 30 days[\s\S]*\$119\.99 billed annually/);
  assert.match(pricing, /Max[\s\S]*\$15\.83[\s\S]* \/ month[\s\S]*14,000 minutes \/ 30 days[\s\S]*\$189\.99 billed annually/);
  assert.match(pricing, /aria-pressed="true"[^>]*>Yearly/);
  assert.match(pricing, /aria-pressed="false"[^>]*>Monthly/);
  assert.doesNotMatch(pricing, /Most popular/);
  for (const percent of [11, 23, 21]) assert.match(pricing, new RegExp(`Save ${percent}%`));
  for (const total of ['74.99', '119.99', '189.99']) {
    assert.equal(pricing.split(`$${total} billed annually`).length - 1, 1);
  }
  assert.doesNotMatch(pricing, /Daily or weekly refills|100 minutes/);
  assert.doesNotMatch(pricing, /× the minutes|200 minutes \/ week/);
  assert.equal((pricing.match(/Full 30-day allowance upfront/g) ?? []).length, 3);
  const basicCard = pricing.slice(pricing.indexOf('Basic'), pricing.indexOf('Pro'));
  const proCard = pricing.slice(pricing.indexOf('Pro'), pricing.indexOf('Max'));
  const maxCard = pricing.slice(pricing.indexOf('Max'));

  assert.doesNotMatch(basicCard, /High Accuracy uses 33% fewer minutes/);
  assert.match(proCard, /High Accuracy uses 33% fewer minutes/);
  assert.match(maxCard, /High Accuracy uses 33% fewer minutes/);
  assert.doesNotMatch(pricing, /High Accuracy uses (?:2|3)×/);
  if (process.env.PUBLIC_WEB_BILLING_ENABLED === 'false') {
    assert.equal((pricing.match(/Get started/g) ?? []).length, 4);
    assert.doesNotMatch(pricing, /\/subscribe\//);
  } else {
    assert.equal((pricing.match(/chromewebstore\.google\.com/g) ?? []).length, 1);
    assert.match(pricing, /Add to Chrome/);
    assert.doesNotMatch(pricing, /href="\/subscribe\//);
    assert.equal((pricing.match(/<button[^>]+checkout-button/g) ?? []).length, 3);
    for (const label of ['Basic', 'Pro', 'Max']) assert.ok(pricing.includes(`Get ${label}`));
  }
  assert.doesNotMatch(pricing, /class="icon"/);
});

test('rendered home page exposes pricing in the approved order and navigation', () => {
  const testimonialsIndex = html.indexOf('class="testimonials"');
  const pricingIndex = html.indexOf('id="pricing"');
  const faqIndex = html.indexOf('id="faq"');

  assert.ok(testimonialsIndex >= 0 && testimonialsIndex < pricingIndex);
  assert.ok(pricingIndex < faqIndex);
  const nav = html.match(/<nav\b[^>]*aria-label="Main"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.equal((nav.match(/href="\/pricing\/"/g) ?? []).length, 1);
});

test('Product in the footer links to every landing page menu item and reviews', () => {
  const product = html.match(/<footer\b[\s\S]*?>Product<\/h3>\s*<ul[^>]*>([\s\S]*?)<\/ul>/)[1];
  const links = [...product.matchAll(/href="\/#([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(links, ['try-transcription', 'features', 'how-it-works', 'testimonials', 'faq']);
  assert.match(product, /href="\/pricing\/"/);
  for (const id of links) assert.ok(html.includes(`id="${id}"`), `Missing target #${id}`);
});

test('each localized pricing page shares the homepage offers and billing answers', async () => {
  const graph = source => JSON.parse(source.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
  const built = path => readFile(new URL('../dist/' + path + 'index.html', import.meta.url), 'utf8');
  for (const locale of ['en','ru','de','fr','es','pt','ja','ko']) {
    const prefix = locale === 'en' ? '' : locale + '/';
    const home = await built(prefix);
    const pricing = await built(prefix + 'pricing/');
    const url = '/' + prefix + 'pricing/';
    assert.ok(home.match(/<nav\b.*?<\/nav>/s)[0].includes(`href="${url}"`), locale);
    assert.ok(home.split('<footer')[1].includes(`href="${url}"`), locale);
    assert.equal(pricing.match(/<h1\b/g)?.length, 1);
    assert.deepEqual([...pricing.matchAll(/<h2 class="plan-name"[^>]*>(\w+)/g)].map(m => m[1]), ['Free','Basic','Pro','Max']);
    const catalog = graph(pricing).find(item => item['@type'] === 'OfferCatalog');
    assert.equal(catalog['@id'], graph(pricing).find(item => item['@type'] === 'WebPage').mainEntity['@id']);
    assert.deepEqual(catalog.itemListElement, graph(home).find(item => item['@type'] === 'SoftwareApplication').offers);
    const answers = source => [...source.matchAll(/class="faq-answer"[^>]*>\s*<p[^>]*>(.*?)<\/p>/gs)].map(m => m[1]);
    const billing = answers(pricing);
    const freeLimit = pricing.match(/class="plan-limit"[^>]*>([^<]+)</)[1].trim();
    assert.deepEqual(freeLimit.match(/\d+/g), ['60'], locale);
    assert.ok(home.includes('>' + freeLimit + '</p>'), locale);
    assert.ok(answers(home).some(answer => answer.includes(freeLimit)), locale);
    assert.ok(graph(home).find(item => item['@type'] === 'FAQPage').mainEntity
      .some(item => item.acceptedAnswer.text.includes(freeLimit)), locale);
    assert.equal(billing.length, 7, locale);
    assert.ok(billing.every(answer => answers(home).includes(answer) && !/\{\w+\}/.test(answer)), locale);
  }
});

test('the public payment return explains sign-in without claiming payment confirmation', async () => {
  const source = await readFile(new URL('../dist/payment-success.html', import.meta.url), 'utf8');
  assert.match(source, /noindex, nofollow/);
  assert.match(source, /email you used at checkout/);
  assert.match(source, /Forgot password\?/);
  assert.match(source, /chromewebstore\.google\.com/);
  assert.doesNotMatch(source, /Payment received|mc\.yandex|webvisor/);
});
