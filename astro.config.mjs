import { defineConfig } from 'astro/config';
import netlify from '@astrojs/netlify';
import vue from '@astrojs/vue';
import { globSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

// Public images are served by the CDN and are absent from the SSR function.
const screenshots = globSync('demo-guide/**/*.webp', { cwd: 'public' });
const guideSizes = Object.fromEntries(await Promise.all(screenshots.map(async file => {
  const { width, height } = await sharp('public/' + file).metadata();
  return ['/' + file, { width, height }];
})));

const netlifyRules = readFileSync(new URL('./public/_redirects', import.meta.url), 'utf8');
const redirects = Object.fromEntries(
  Array.from(netlifyRules.matchAll(/^(\/\S*)[ \t]+(\/\S*)[ \t]+301[ \t]*$/gm),
    ([, from, destination]) => [from, { destination, status: 301 }])
);

// https://astro.build/config
export default defineConfig({
  integrations: [vue()],
  output: 'static',
  // The public home page needs no per-visitor server storage.
  session: false,
  adapter: netlify({ devFeatures: false, imageCDN: false }),
  site: 'https://audio-to-text-transcription.com',
  // Netlify already publishes public/_redirects. Only emulate them in dev.
  redirects: process.env.NODE_ENV === 'development' ? redirects : {},
  build: { redirects: false, inlineStylesheets: 'always' },
  vite: {
    define: { __DEMO_GUIDE_SIZES__: JSON.stringify(guideSizes) },
    optimizeDeps: { include: ['mediabunny'] },
    resolve: {
      alias: {
        '@': new URL('./src', import.meta.url).pathname,
      },
    },
  },
});

