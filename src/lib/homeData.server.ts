import { getPreviewConfig } from './transcriptionPreview.mjs';
import { getStoreRating } from './storeRating.server';
import { getHomeSale } from './homeSale.server';

export const hint = 'Sec-CH-Prefers-Color-Scheme';

// Await this in the route itself, before Astro starts streaming child components.
export async function getHomeData(headers: Headers, origin: string) {
  // Keep the same response headers as the static pages in public/_headers.
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  headers.set('Accept-CH', hint);
  headers.append('Vary', hint);

  // The public demo API expects the configured site origin. Never forward visitor headers.
  const [campaign, previewConfig, storeRating] = await Promise.all([
    getHomeSale(),
    getPreviewConfig(AbortSignal.timeout(1200), origin).catch(() => undefined),
    getStoreRating(),
  ]);
  const { sale } = campaign;
  // Leave time for transport. A cached page must never extend the metadata TTL.
  const ttl = previewConfig ? Math.min(30, Math.floor((campaign.freshUntil - Date.now()) / 1000) - 1) : 0;
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  headers.set('Netlify-Vary', 'header=' + hint);
  headers.set('Netlify-CDN-Cache-Control', ttl > 0
    ? `public, durable, max-age=${ttl}, must-revalidate` : 'no-store');
  return { sale, previewConfig, storeRating };
}
