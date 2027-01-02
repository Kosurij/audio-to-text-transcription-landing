import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const origin = 'https://audio-to-text-transcription.com';
const locales = ['ru', 'de', 'fr', 'es', 'pt', 'ja', 'ko'];
const built = path => readFile(new URL('../dist/' + path, import.meta.url), 'utf8');
const sitemap = await built('sitemap.xml');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
const llms = await built('llms.txt');

test('robots.txt allows crawlers to read noindex on every onboarding and payment page', async () => {
  const robots = await built('robots.txt');
  assert.match(robots, /^User-agent:\s*\*\s*$/im);
  assert.match(robots, /^Allow:\s*\/\s*$/im);
  assert.doesNotMatch(robots, /^\s*Disallow:[ \t]*[^\s#]/im);
  assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml'));

  const paths = ['checkout.html', 'payment-success.html'];
  for (const prefix of ['', ...locales.map(lang => lang + '/')]) {
    paths.push(prefix + 'welcome/', prefix + 'uninstall/');
  }
  for (const path of paths) {
    const html = await built(path.endsWith('/') ? path + 'index.html' : path);
    assert.match(html, /<meta name="robots" content="[^"]*\bnoindex\b/i, path);
    assert.doesNotMatch(html, /<script type="application\/ld\+json"|<link rel="alternate" hreflang=/i, path);
    assert.ok(!urls.includes(origin + '/' + path), path);
  }
});

test('llms.txt lists each canonical sitemap URL exactly once and every listed page points back', async () => {
  assert.equal(new Set(urls).size, 153);
  assert.equal(urls.length, 153);
  const internal = [...llms.matchAll(/\]\(([^)]+)\)/g)]
    .map(([, link]) => link)
    .filter(link => new URL(link, origin).origin === origin);
  assert.deepEqual(internal.sort(), [...urls].sort());
  assert.equal(llms.split(origin + '/').length - 1, urls.length, 'Unexpected bare internal URL');
  for (const url of urls) {
    const html = await built(new URL(url).pathname.slice(1) + 'index.html');
    assert.ok(html.includes('<meta name="robots" content="index, follow">'), url);
    assert.ok(html.includes(`<link rel="describedby" type="text/plain" href="${origin}/llms.txt">`), url);
  }
});

test('translated llms.txt entries contain local titles and descriptions as plain text', async () => {
  assert.doesNotMatch(llms, /<[^>]+>|[{}]|\b(?:undefined|null)\b|\[object Object\]|&(?:[a-z]+|#\d+);/i);
  const lines = llms.split('\n');
  for (const lang of locales) {
    const file = new URL(`../src/i18n/${lang}/copy.json`, import.meta.url);
    const { home, sections } = JSON.parse(await readFile(file, 'utf8'));
    const title = [home.title, home.titleEnd].join(lang === 'ja' ? '' : ' ');
    const pages = { '/': [title, home.intro], ...sections };
    assert.equal(Object.keys(pages).length, 19, lang);
    for (const [path, [name, description]] of Object.entries(pages)) {
      const url = origin + '/' + lang + path;
      assert.ok(name.trim() && description.trim() && description !== name, url);
      assert.ok(lines.includes(`- [${name}](${url}) — ${description}`), url);
    }
  }
});

test('all localized watch pages expose the same playable video in HTML, JSON-LD and sitemap', async () => {
  assert.equal(sitemap.match(/<video:video>/g)?.length, 8);
  for (const locale of ['en', ...locales]) {
    const prefix = locale === 'en' ? '' : locale + '/';
    const path = prefix + 'demo/';
    const url = origin + '/' + path;
    const html = await built(path + 'index.html');
    const home = await built(prefix + 'index.html');
    const sitemapRow = sitemap.split('<loc>' + url + '</loc>')[1].split('</url>')[0];
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
    const video = graph.find(item => item['@type'] === 'VideoObject');
    const page = graph.find(item => item['@type'] === 'WebPage');
    assert.equal(video['@id'], page.mainEntity['@id']);
    assert.equal(video.mainEntityOfPage['@id'], page['@id']);
    assert.equal(video.embedUrl, 'https://www.youtube.com/embed/Jp9s63e7xqU');
    assert.equal(video.duration, 'PT44S');
    assert.equal(video.uploadDate, '2026-01-12T12:32:46-08:00');
    assert.equal(video.description, page.description);
    assert.equal(video.thumbnailUrl, page.image);
    assert.ok(sitemapRow.includes(`<video:player_loc>${video.embedUrl}</video:player_loc>`));
    assert.ok(sitemapRow.includes(`<video:thumbnail_loc>${video.thumbnailUrl}</video:thumbnail_loc>`));
    assert.ok(sitemapRow.includes(`<video:publication_date>${video.uploadDate}</video:publication_date>`));
    assert.ok(html.includes(`<iframe id="video" src="${video.embedUrl}?`));
    assert.equal(html.match(/<iframe\b/g)?.length, 1);
    assert.ok(html.includes(`href="/${prefix}#try-transcription"`));
    assert.ok(home.split('<footer')[0].includes(`href="/${path}"`));
    assert.ok(home.split('<footer')[1].includes(`href="/${path}"`));
  }
});

test('public page links and metadata avoid HTTP, www and legacy redirect chains', async () => {
  const pages = new Set(urls.map(url => new URL(url).pathname));
  for (const url of urls) {
    const html = await built(new URL(url).pathname.slice(1) + 'index.html');
    for (const [, href] of html.matchAll(/<(?:a|link)\b[^>]*?\shref="([^"]+)"/g)) {
      const destination = new URL(href, url);
      assert.notEqual(destination.hostname, 'www.audio-to-text-transcription.com', href);
      if (destination.hostname !== 'audio-to-text-transcription.com') continue;
      assert.equal(destination.protocol, 'https:', href);
      if (!/\.[a-z0-9]+$/i.test(destination.pathname)) {
        assert.ok(pages.has(destination.pathname), url + ' → ' + href);
      }
    }
  }
});
