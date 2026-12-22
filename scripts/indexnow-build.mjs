import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { key, origin } from '../src/lib/indexnow.mjs';

// Compare search content, not Astro's changing asset names or hydration attributes.
export function fingerprint(html) {
  const title = html.match(/<title>.*?<\/title>/s)?.[0];
  const description = html.match(/<meta name="description"[^>]+>/)?.[0];
  const main = html.match(/<main\b[^>]*>(.*?)<\/main>/s)?.[1];
  if (!title || !description || !main) throw new Error('Missing searchable content');
  const text = main.replace(/<(script|style)\b[^>]*>.*?<\/\1>/gs, '')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return createHash('sha256').update([title, description, text].join('\n')).digest('hex');
}

export async function buildIndexNow({ dir }) {
  const sitemap = await readFile(new URL('sitemap.xml', dir), 'utf8');
  const pages = {};
  for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    if (!url.startsWith(origin + '/') || !url.endsWith('/')) throw new Error('Unexpected URL ' + url);
    const path = new URL(url).pathname.slice(1) + 'index.html';
    const html = await readFile(new URL(path, dir), 'utf8');
    if (!html.includes('<link rel="canonical" href="' + url + '">') ||
        !html.includes('<meta name="robots" content="index, follow">')) {
      throw new Error('Non-canonical or non-indexable sitemap entry ' + url);
    }
    pages[url] = fingerprint(html);
  }
  if (!pages[origin + '/']) throw new Error('Missing homepage in sitemap');
  const deployId = process.env.DEPLOY_ID ?? null;
  await writeFile(new URL(key + '.txt', dir), key);
  await writeFile(new URL('indexnow.json', dir), JSON.stringify({ deployId, pages }));
}
