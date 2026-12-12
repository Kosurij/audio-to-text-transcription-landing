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
  assert.match(pricing, /Free[\s\S]*\$0[\s\S]*100 minutes \/ day or week/);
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
  assert.match(pricing, /Your refill schedule depends on your region/);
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
    for (const [label, plan] of [['Basic', 'starter'], ['Pro', 'pro'], ['Max', 'max']]) {
      assert.ok(pricing.replaceAll('&amp;', '&').includes(`href="/subscribe/?plan=${plan}&interval=year"`));
      assert.ok(pricing.includes(`Get ${label}`));
    }
  }
  assert.doesNotMatch(pricing, /class="icon"/);
});

test('rendered home page exposes pricing in the approved order and navigation', () => {
  const testimonialsIndex = html.indexOf('class="testimonials"');
  const pricingIndex = html.indexOf('id="pricing"');
  const faqIndex = html.indexOf('id="faq"');

  assert.ok(testimonialsIndex >= 0 && testimonialsIndex < pricingIndex);
  assert.ok(pricingIndex < faqIndex);
  assert.equal((html.match(/href="\/#pricing"/g) ?? []).length, 1);
});

test('billing pages keep account details out of search and session replay', async () => {
  for (const page of ['subscribe', 'subscription-result']) {
    const source = await readFile(new URL('../dist/'+page+'/index.html', import.meta.url), 'utf8');
    assert.match(source, /noindex, nofollow/);
    assert.match(source, /name="referrer" content="no-referrer"/);
    assert.doesNotMatch(source, /mc\.yandex|webvisor/);
  }
  assert.match(html, /mc\.yandex/);
});
