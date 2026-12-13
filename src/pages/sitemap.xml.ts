import type { APIRoute } from 'astro';
import original from '../data/sitemap.xml?raw';
import { locales, localPath, type Locale } from '../i18n/locale';
import { messages } from '../i18n/messages';
import { getArticle, type ToolSlug } from '../i18n/pages';

async function screenshots(path: string, locale: Locale) {
  if (path === '/') {
    return ['choose-file', 'click-transcribe', 'copy-transcript'].map(name => `/demo-guide/${locale}/${name}.webp`);
  }
  const tool = path.match(/^\/tools\/([^/]+)\/$/);
  if (!tool) return [];
  const article = await getArticle(tool[1] as ToolSlug, locale);
  return Array.from(article.rawContent().matchAll(/data-light-src="([^"]+)"/g), match => match[1])
    .filter(src => !src.endsWith('.mobile.webp'));
}

export const GET: APIRoute = async ({ site }) => {
  const localized = await Promise.all(locales.filter(locale => locale !== 'en').flatMap(locale =>
    ['/', ...Object.keys(messages[locale].sections)].map(async path => {
      const url = new URL(localPath(path, locale), site);
      const images = await screenshots(path, locale);
      return `  <url>
    <loc>${url.href}</loc>
    <lastmod>2026-12-13</lastmod>${images.map(src => `
    <image:image>
      <image:loc>${new URL(src, site).href}</image:loc>
    </image:image>`).join('')}
  </url>`;
    })
  ));
  return new Response(original.replace('</urlset>', localized.join('\n') + '\n</urlset>'), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
