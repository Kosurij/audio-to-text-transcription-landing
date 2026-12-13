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
  assert.equal(new Set(urls).size, 136);
  assert.equal(urls.length, 136);
  const internal = [...llms.matchAll(/\]\(([^)]+)\)/g)]
    .map(([, link]) => link)
    .filter(link => new URL(link, origin).origin === origin);
  assert.deepEqual(internal.sort(), [...urls].sort());
  assert.equal(llms.split(origin + '/').length - 1, urls.length, 'Unexpected bare internal URL');
  for (const url of urls) {
    const html = await built(new URL(url).pathname.slice(1) + 'index.html');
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
    assert.equal(Object.keys(pages).length, 17, lang);
    for (const [path, [name, description]] of Object.entries(pages)) {
      const url = origin + '/' + lang + path;
      assert.ok(name.trim() && description.trim() && description !== name, url);
      assert.ok(lines.includes(`- [${name}](${url}) — ${description}`), url);
    }
  }
});
