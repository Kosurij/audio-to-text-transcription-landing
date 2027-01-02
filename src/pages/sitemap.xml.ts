import type { APIRoute } from 'astro';
import original from '../data/sitemap.xml?raw';
import { locales, localPath, localeFromPath, tabGuidePath, type Locale } from '../i18n/locale';
import { messages } from '../i18n/messages';
import { getArticle, articlePath, type ToolSlug } from '../i18n/pages';
import { contentDates } from '../lib/contentDates.mjs';
import { demoVideo } from '../data/demoVideo';

function videoEntry(locale: Locale) {
  const [title, description] = messages[locale].sections['/demo/'];
  const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `
    <video:video>
      <video:thumbnail_loc>${demoVideo.thumbnail}</video:thumbnail_loc>
      <video:title>${escape(title)}</video:title>
      <video:description>${escape(description)}</video:description>
      <video:player_loc>${demoVideo.embedUrl}</video:player_loc>
      <video:duration>${demoVideo.seconds}</video:duration>
      <video:publication_date>${demoVideo.uploadDate}</video:publication_date>
    </video:video>`;
}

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

function contentFiles(path: string, locale: Locale) {
  const folder = 'src/i18n/' + locale + '/';
  if (path === tabGuidePath) return ['src/pages/guides/transcribe-chrome-tab-audio.astro', 'src/data/previewSample.ts', folder + 'copy.json'];
  if (path === '/') return [folder + 'copy.json', folder + 'ui.json', folder + 'articles.json', 'src/data/pricing.ts'];
  if (path === '/pricing/') return [folder + 'copy.json', folder + 'ui.json', 'src/data/pricing.ts', 'src/pages/pricing.astro', 'src/components/PricingSection.vue'];
  if (path === '/demo/') return [folder + 'copy.json', 'src/data/demoVideo.ts'];
  if (path === '/company/about/') return [articlePath('about-us', locale)];
  if (path === '/company/contact/') return ['src/components/ContactSection.vue'];
  const article = path.match(/^\/tools\/([^/]+)\/$/);
  if (article) return [articlePath(article[1], locale)];
  const legal = path.match(/^\/legal\/(privacy|terms|refund)\/$/);
  if (legal) return [folder + legal[1][0].toUpperCase() + legal[1].slice(1) + '.astro'];
  return ['src/data/siteSections.ts'];
}

export const GET: APIRoute = async ({ site }) => {
  // Shared content revisions apply to translations as well, even in shallow clones.
  const published = new Map(Array.from(
    original.matchAll(/<loc>(.*?)<\/loc>\s*<lastmod>([\d-]+)<\/lastmod>/g),
    ([, url, date]) => [new URL(url).pathname, date] as const,
  ));
  const localized = await Promise.all(locales.flatMap(locale =>
    (locale === 'en' ? ['/demo/', '/pricing/'] : ['/', ...Object.keys(messages[locale].sections)]).map(async path => {
      const url = new URL(localPath(path, locale), site);
      const images = await screenshots(path, locale);
      const translated = path === '/pricing/' ? '2027-01-02'
        : path === '/demo/' ? '2026-12-29'
        : ['/', '/company/about/'].includes(path) ? '2026-12-15' : '2026-12-13';
      const revision = published.get(path) ?? translated;
      return `  <url>
    <loc>${url.href}</loc>
    <lastmod>${revision > translated ? revision : translated}</lastmod>${path === '/demo/' ? videoEntry(locale) : ''}${images.map(src => `
    <image:image>
      <image:loc>${new URL(src, site).href}</image:loc>
    </image:image>`).join('')}
  </url>`;
    })
  ));
  const dates = contentDates();
  const sitemap = original.replace('</urlset>', localized.join('\n') + '\n</urlset>');
  const xml = sitemap.replace(/<loc>(.*?)<\/loc>\s*<lastmod>([\d-]+)<\/lastmod>/g, (entry, url, baseline) => {
    const path = new URL(url).pathname;
    const files = contentFiles(localPath(path, 'en'), localeFromPath(path));
    const lastmod = files.reduce((date, file) => {
      const changed = dates.get(file);
      return changed && changed > date ? changed : date;
    }, baseline);
    return entry.replace(baseline, lastmod);
  });
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
