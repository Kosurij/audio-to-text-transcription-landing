import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const page = path => readFile(new URL('../dist/' + path + 'index.html', import.meta.url), 'utf8');

test('offscreen media does not compete with the first mobile screen', async () => {
  for (const path of ['', 'ru/']) {
    const html = await page(path);
    const videos = html.match(/<video\b[^>]*>/g) ?? [];
    assert.equal(videos.filter(tag => tag.includes('/videos/feature-')).length, 5);
    for (const tag of videos) {
      assert.doesNotMatch(tag, /\s(?:src=|poster=|autoplay\b)/);
      assert.match(tag, /preload="none"/);
    }
    assert.match(html, /<audio\b[^>]*preload="none"[^>]*slides-review\.mp3/);
    for (const tag of html.match(/<link\b[^>]*as="image"[^>]*>/g) ?? []) {
      if (tag.includes('/hero_')) assert.match(tag, /min-width: 769px/);
    }
  }
});

test('landing and tool pages preload a local font and reserve logo dimensions', async () => {
  for (const path of ['', 'ru/', 'tools/video-to-text/', 'de/tools/youtube-video-transcript/']) {
    const html = await page(path);
    assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com/);
    assert.match(html, /<link[^>]+rel="preload"[^>]+as="font"[^>]+href="\/_astro\/[^"]+\.woff2"[^>]+crossorigin/);
    const logos = html.match(/<img\b[^>]*class="logo-image"[^>]*>/g) ?? [];
    assert.ok(logos.length);
    for (const tag of logos) assert.match(tag, /width="\d+" height="\d+"/);
  }
});
