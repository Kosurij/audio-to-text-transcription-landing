import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

const origin = 'https://audio-to-text-transcription.com';
const dist = new URL('../dist/', import.meta.url);
const sitemap = await readFile(new URL('sitemap.xml', dist), 'utf8');
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
const tags = { en: 'en', ru: 'ru', de: 'de', fr: 'fr', es: 'es', pt: 'pt-PT', ja: 'ja', ko: 'ko' };
const localized = Object.keys(tags).filter(key => key !== 'en');
const tabGuide = '/guides/transcribe-chrome-tab-audio/';
const english = paths.filter(path => /^\/(?:$|demo\/|pricing\/|tools\/|company\/|legal\/)/.test(path));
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
  assert.equal(english.length, 19);
  const translated = Object.keys(tags).flatMap(lang => english.map(path => localPath(lang, path)));
  assert.deepEqual(paths.slice().sort(), [...translated, tabGuide].sort());
  const guide = await page(tabGuide);
  assert.ok(guide.includes(`<link rel="canonical" href="${origin}${tabGuide}">`));
  assert.doesNotMatch(guide, /hreflang=|\/(ru|de|fr|es|pt|ja|ko)\/guides\//);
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

test('only About pages include the What’s New Today badge in the initial HTML', async () => {
  const listing = 'https://whatisnew.today/p/audio-to-text-transcription?ref=badge';
  const image = 'https://whatisnew.today/badge/audio-to-text-transcription.svg';
  for (const path of paths) {
    const html = await page(path);
    const isAbout = path.endsWith('/company/about/');
    assert.equal(html.includes(`href="${listing}"`), isAbout, path);
    assert.equal(html.includes(` src="${image}?theme=light"`), isAbout, path);
    assert.equal(html.includes(`data-dark-src="${image}?theme=dark"`), isAbout, path);
  }
});

test('only homepages show the NxGn Tools footer badge in every language', async () => {
  const homes = new Set(Object.keys(tags).map(lang => localPath(lang, '/')));
  for (const path of paths) {
    const footer = (await page(path)).match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, path);
    assert.ok(footer.includes('www.producthunt.com/products/'), path);
    assert.equal(footer.includes('www.nxgntools.com/tools/'), homes.has(path), path);
    assert.equal(footer.includes('www.nxgntools.com/api/embed/'), homes.has(path), path);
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
      const isDemo = path === root + 'demo/';
      const preview = isDemo ? 'https://i.ytimg.com/vi/Jp9s63e7xqU/maxresdefault.jpg' : `${origin}/${card}`;
      assert.ok(html.includes(`<meta property="og:image" content="${preview}">`), path);
      assert.ok(html.includes(`<meta name="twitter:image" content="${preview}">`), path);
      if (!isDemo) cards.add(card);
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
        if (/\sdownload(?:\s|=|>)/.test(anchor)) {
          await access(new URL(url.pathname.slice(1), dist));
          continue;
        }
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

test('sitemap pages have distinct metadata and connect the localized entities in JSON-LD', async () => {
  const home = await page('/');
  const homeGraph = JSON.parse(home.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
  const extensionId = homeGraph.find(node => node['@type'] === 'SoftwareApplication')['@id'];
  const titles = new Set();
  const descriptions = new Set();
  for (const path of paths) {
    const html = await page(path);
    const title = html.match(/<title>(.+?)<\/title>/s)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && !titles.has(title), path + ' title');
    assert.ok(description && !descriptions.has(description), path + ' description');
    titles.add(title);
    descriptions.add(description);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
    const ids = new Set(graph.map(item => item['@id']));
    if (path.endsWith('/demo/') || path === tabGuide) {
      const entity = graph.find(item => item['@type'] === (path === tabGuide ? 'Article' : 'VideoObject'));
      assert.equal(entity.about['@id'], extensionId, path);
      // These pages link to the extension entity on the homepage.
      ids.add(extensionId);
    }
    for (const [, id] of JSON.stringify(graph).matchAll(/"@id":"([^"]+)"/g)) {
      assert.ok(ids.has(id), path + ' missing ' + id);
    }
    const current = graph.find(item => item['@id'] === origin + path + '#webpage');
    assert.equal(current.image, html.match(/<meta property="og:image" content="([^"]+)"/)[1], path);
    for (const item of graph) {
      if (item['@type'] === 'WebApplication' && current.hasPart) {
        assert.equal(current.hasPart['@id'], item['@id'], path);
        assert.equal(item.url, origin + path + '#try-transcription', path);
        assert.equal(current.mainEntity['@id'], origin + '/#software', path);
      } else if (['SoftwareApplication', 'WebApplication'].includes(item['@type'])) {
        assert.equal(current.mainEntity['@id'], item['@id'], path);
        assert.equal(item.mainEntityOfPage['@id'], current['@id'], path);
        assert.equal(item.image, current.image, path);
      }
      if (['FAQPage', 'HowTo'].includes(item['@type'])) {
        assert.equal(item.inLanguage, current.inLanguage, path);
        assert.equal(item.isPartOf['@id'], current['@id'], path);
      }
    }
  }
});

test('each language has short paths from home and links between tool guides', async () => {
  for (const lang of Object.keys(tags)) {
    const root = localPath(lang, '/');
    const pages = english.map(path => localPath(lang, path));
    if (lang === 'en') pages.push(tabGuide);
    const tools = pages.filter(path => /\/tools\/[^/]+\/$/.test(path));
    const incoming = new Set();
    const links = new Map();
    for (const path of pages) {
      const html = await page(path);
      const targets = fragment => [...fragment.matchAll(/<a\b[^>]*?\shref="([^"]+)"[^>]*>/g)]
        .filter(([anchor]) => !anchor.includes('hreflang='))
        .map(([, href]) => new URL(href, origin + path))
        .filter(url => url.origin === origin && url.pathname !== path)
        .map(url => url.pathname);
      links.set(path, targets(html).filter(target => pages.includes(target)));
      if (tools.includes(path)) {
        const article = html.match(/<article\b[^>]*>(.*?)<\/article>/s)[1];
        const related = targets(article).filter(target => tools.includes(target));
        assert.ok(related.length, path);
        for (const target of related) incoming.add(target);
      }
    }
    assert.deepEqual(incoming, new Set(tools), root);
    const direct = links.get(root);
    assert.deepEqual(new Set([root, ...direct, ...direct.flatMap(path => links.get(path))]), new Set(pages), root);
  }
});
