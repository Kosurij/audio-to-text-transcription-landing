import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

const origin = 'https://audio-to-text-transcription.com';
const dist = new URL('../dist/', import.meta.url);
const sitemap = await readFile(new URL('sitemap.xml', dist), 'utf8');
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
const tags = { en: 'en', ru: 'ru', de: 'de', fr: 'fr', es: 'es', pt: 'pt-PT', ja: 'ja', ko: 'ko' };
const localized = Object.keys(tags).filter(key => key !== 'en');
const english = paths.filter(path => /^\/(?:$|tools\/|company\/|legal\/)/.test(path));
const localPath = (lang, path) => lang === 'en' ? path : '/' + lang + path;
const settings = async (lang, name) => JSON.parse(await readFile(new URL(`../src/i18n/${lang}/${name}.json`, import.meta.url), 'utf8'));
const page = path => readFile(new URL(path.slice(1) + 'index.html', dist), 'utf8');

test('all translations preserve fields, list lengths and interpolation tokens', async () => {
  function verify(source, translation, path) {
    if (typeof source === 'string') {
      assert.ok(typeof translation === 'string' && translation.trim(), path);
      const placeholders = value => (value.match(/\{\w+\}/g) ?? []).sort();
      assert.deepEqual(placeholders(translation), placeholders(source), path);
      return;
    }
    assert.deepEqual(Object.keys(translation).sort(), Object.keys(source).sort(), path);
    for (const [key, value] of Object.entries(source)) {
      verify(value, translation[key], path + '.' + key);
    }
  }
  for (const file of ['copy', 'ui', 'articles', 'meta']) {
    const source = await settings('en', file);
    // English validation messages are emitted directly by the preview controller.
    if (file === 'copy') source.errors = (await settings('ru', file)).errors;
    for (const lang of localized) verify(source, await settings(lang, file), lang + '/' + file);
  }
});

test('all sitemap pages have self-canonicals and reciprocal language links', async () => {
  assert.equal(english.length, 17);
  assert.deepEqual(paths.slice().sort(), Object.keys(tags).flatMap(lang => english.map(path => localPath(lang, path))).sort());
  for (const path of english) {
    const urls = Object.fromEntries(Object.entries(tags).map(([key, tag]) => [tag, origin + localPath(key, path)]));
    for (const [lang, url] of Object.entries(urls)) {
      const html = await page(new URL(url).pathname);
      assert.ok(html.includes(`<html lang="${lang}"`), url);
      assert.ok(html.includes(`<link rel="canonical" href="${url}">`), url);
      for (const [key, href] of Object.entries({ ...urls, 'x-default': urls.en })) {
        assert.ok(html.includes(`<link rel="alternate" hreflang="${key}" href="${href}">`), url);
      }
    }
  }
});

for (const lang of localized) {
  const localPages = english.map(path => localPath(lang, path));
  const root = '/' + lang + '/';
  const tag = tags[lang];

  test(`${tag} uses its own guide screenshots, social cards and extension illustrations`, async () => {
    const copy = await settings(lang, 'copy');
    const home = await page(root);
    for (const text of Object.values(copy.sample)) {
      assert.ok(home.includes(text.replaceAll('&', '&amp;')), text);
    }
    const welcome = await page(root + 'welcome/');
    assert.ok(welcome.includes(copy.welcome.pinButton));
    assert.ok(!welcome.includes('how_to_pin.gif'));
    const images = new Set();
    const cards = new Set();
    for (const path of localPages) {
      const html = await page(path);
      const slug = path.match(/\/tools\/([^/]+)\/$/)?.[1];
      const card = `social/${lang}/og-${slug ?? 'image-neutral'}.jpg`;
      assert.ok(html.includes(`<meta property="og:image" content="${origin}/${card}">`), path);
      assert.ok(html.includes(`<meta name="twitter:image" content="${origin}/${card}">`), path);
      cards.add(card);
      const entry = sitemap.split(`<loc>${origin}${path}</loc>`)[1].split('</url>')[0];
      for (const [img] of html.matchAll(/<img [^>]+data-light-src="\/[^"]+-guide\/[^"]+"[^>]*>/g)) {
        const src = img.match(/ data-light-src="([^"]+)"/)[1];
        if (src.startsWith('/transcription-guide/')) continue;
        assert.ok(src.includes(`-guide/${lang}/`), src);
        assert.ok(img.includes(` src="${src}"`), src);
        const dark = src.replace(/\.webp$/, '.dark.webp');
        assert.ok(img.includes(`data-dark-src="${dark}"`), src);
        images.add(src).add(dark);
        if (!src.includes('.mobile.')) assert.ok(entry.includes(`<image:loc>${origin}${src}</image:loc>`), src);
      }
    }
    assert.equal(images.size, 114);
    assert.equal(cards.size, 9);
    for (const file of cards) await access(new URL(file, dist));
  });

  test(`${tag} headings and structured data describe the localized page`, async () => {
    const ui = await settings(lang, 'ui');
    for (const path of localPages) {
      const html = await page(path);
      const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
      const node = type => graph.find(item => item['@type'] === type);
      const current = node('WebPage') ?? node('ContactPage');
      assert.equal(current.url, origin + path);
      assert.equal(current.inLanguage, tag);
      assert.ok(current.name && current.description, path);
      const heading = html.match(/<h1\b[^>]*>(.+?)<\/h1>/s)[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      assert.ok(heading, path);
      if (path === root) {
        if (lang === 'ru') {
          assert.equal(current.name, 'Расшифровка аудио в текст онлайн');
          assert.equal(heading, 'Транскрибация аудио в текст');
        }
        const copy = await settings(lang, 'copy');
        assert.equal(node('FAQPage').mainEntity.length, copy.faqs.length);
        for (const question of node('FAQPage').mainEntity) {
          assert.ok(question.name && question.acceptedAnswer.text, path);
        }
      } else {
        const crumbs = node('BreadcrumbList').itemListElement;
        assert.equal(crumbs[0].name, ui.home);
        assert.equal(crumbs.at(-1).item, current.url);
        assert.ok(crumbs.every(crumb => crumb.item.startsWith(origin + root)), path);
      }
      if (path.startsWith(root + 'tools/') && path !== root + 'tools/') {
        assert.equal(node('WebApplication').inLanguage, tag);
        assert.equal(node('WebApplication').url, current.url);
        assert.ok(html.includes('<article'), path);
      }
    }
  });

  test(`${tag} links, article anchors, screenshots and install buttons resolve`, async () => {
    const pages = new Map();
    for (const path of [...localPages, root + 'welcome/', root + 'uninstall/']) {
      const html = await page(path);
      pages.set(path, html);
      assert.equal(html.includes('content="noindex, nofollow"'), !localPages.includes(path), path);
    }
    for (const [path, html] of pages) {
      for (const [anchor, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"[^>]*>/g)) {
        const url = new URL(href.replaceAll('&amp;', '&'), origin + path);
        if (anchor.includes('data-cws-placement=')) assert.equal(url.searchParams.get('hl'), tag, path);
        if (url.origin !== origin || anchor.includes('hreflang=')) continue;
        const target = pages.get(url.pathname);
        assert.ok(target, `${path} → ${href}`);
        if (url.hash) assert.ok(target.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `${path} → ${href}`);
      }
      for (const [, file] of html.matchAll(/\s(?:src|data-(?:dark|light)-src)="\/([^"/][^"]*)"/g)) {
        await access(new URL(file, dist));
      }
    }
  });
}
