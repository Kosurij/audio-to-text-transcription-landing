import { defineConfig } from 'astro/config';
import netlify from '@astrojs/netlify';
import vue from '@astrojs/vue';
import { readFileSync } from 'node:fs';

const netlifyRules = readFileSync(new URL('./public/_redirects', import.meta.url), 'utf8');
const redirects = Object.fromEntries(
  Array.from(netlifyRules.matchAll(/^(\/\S*)[ \t]+(\/\S*)[ \t]+301[ \t]*$/gm),
    ([, from, destination]) => [from, { destination, status: 301 }])
);

// https://astro.build/config
export default defineConfig({
  integrations: [vue()],
  output: 'static',
  adapter: netlify({ devFeatures: false, imageCDN: false }),
  site: 'https://audio-to-text-transcription.com',
  // Netlify already publishes public/_redirects. Only emulate them in dev.
  redirects: process.env.NODE_ENV === 'development' ? redirects : {},
  build: { redirects: false, inlineStylesheets: 'always' },
  vite: {
    optimizeDeps: { include: ['mediabunny'] },
    resolve: {
      alias: {
        '@': new URL('./src', import.meta.url).pathname,
      },
    },
  },
});

