import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

async function storeLinks(path) {
  const html = await readFile(new URL(`../dist/${path}index.html`, import.meta.url), 'utf8');
  return [...html.matchAll(/<a\s[^>]*>/g)].filter(([anchor]) =>
    /href="https:\/\/chromewebstore\.google\.com\/detail\/[^"]*pkfoaaglghblmjjjpbniicjcpehfbmgd(?:\?|")/.test(anchor));
}

test('every rendered install link identifies the page and placement', async () => {
  const pages = {
    '': ['header', 'hero', 'pricing_free',
      ...(process.env.PUBLIC_WEB_BILLING_ENABLED === 'false' ? ['pricing_basic', 'pricing_pro', 'pricing_max'] : []), 'bottom'],
    'demo/': ['header', 'video'],
    'pricing/': ['header', 'pricing_free',
      ...(process.env.PUBLIC_WEB_BILLING_ENABLED === 'false' ? ['pricing_basic', 'pricing_pro', 'pricing_max'] : [])],
    'company/': ['header', 'bottom'],
    'company/about/': ['header', 'bottom'],
    'company/contact/': ['header', 'bottom'],
    'legal/': ['header', 'bottom'],
    'legal/privacy/': ['header', 'bottom'],
    'legal/refund/': ['header', 'bottom'],
    'legal/terms/': ['header', 'bottom'],
    'tools/': ['header', 'bottom'],
    'tools/video-to-text/': ['header', 'tool_badge', 'guide', 'bottom'],
    'tools/youtube-video-transcript/': ['header', 'tool_badge', 'bottom'],
    'tools/voice-memos-to-text/': ['header', 'tool_badge', 'bottom'],
    'tools/speech-to-text/': ['header', 'tool_badge', 'bottom'],
    'tools/podcast-transcript/': ['header', 'tool_badge', 'bottom'],
    'tools/tiktok-transcript/': ['header', 'tool_badge', 'bottom'],
    'tools/mp4-to-text/': ['header', 'tool_badge', 'bottom'],
    'tools/instagram-transcript/': ['header', 'tool_badge', 'bottom'],
  };

  for (const locale of ['ru', 'de', 'fr', 'es', 'pt', 'ja', 'ko']) {
    pages[locale + '/pricing/'] = pages['pricing/'];
    pages[locale + '/tools/video-to-text/'] = pages['tools/video-to-text/'];
  }
  for (const [path, expectedPlacements] of Object.entries(pages)) {
    const page = path.split('/').at(-2)?.replaceAll('-', '_') || 'home';
    const links = await storeLinks(path);
    assert.equal(links.length, expectedPlacements.length, path || '/');
    const placements = links.map(([anchor]) => {
      const placement = anchor.match(/data-cws-placement="([^"]+)"/)?.[1];
      assert.ok(placement, `missing placement on ${path || '/'}`);
      assert.ok(anchor.includes(`data-cws-page="${page}"`));
      assert.ok(anchor.includes('target="_blank"'));
      const url = new URL(anchor.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
      const locale = path.match(/^([a-z]{2})\//)?.[1] ?? 'en';
      assert.equal(url.searchParams.get('hl'), locale === 'pt' ? 'pt-PT' : locale);
      assert.equal(url.searchParams.get('utm_source'), 'site');
      assert.equal(url.searchParams.get('utm_medium'), 'cpc');
      assert.equal(url.searchParams.get('utm_campaign'), `install_${page}`);
      assert.equal(url.searchParams.get('utm_content'), placement);
      return placement;
    });
    assert.deepEqual(placements, expectedPlacements);
  }
});
