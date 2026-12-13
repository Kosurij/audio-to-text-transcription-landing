import type { APIRoute } from 'astro';
import original from '../data/sitemap.xml?raw';
import { locales, localPath } from '../i18n/locale';
import { messages } from '../i18n/messages';

export const GET: APIRoute = ({ site }) => {
  const localized = locales.filter(locale => locale !== 'en').flatMap(locale =>
    ['/', ...Object.keys(messages[locale].sections)].map(path => {
      const url = new URL(localPath(path, locale), site);
      return `  <url>
    <loc>${url.href}</loc>
    <lastmod>2026-12-13</lastmod>
  </url>`;
    })
  );
  return new Response(original.replace('</urlset>', localized.join('\n') + '\n</urlset>'), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
