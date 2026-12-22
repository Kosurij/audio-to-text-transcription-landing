import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import { readFileSync } from 'node:fs';
import { buildIndexNow } from './scripts/indexnow-build.mjs';

const netlifyRules = readFileSync(new URL('./public/_redirects', import.meta.url), 'utf8');
const redirects = Object.fromEntries(
  Array.from(netlifyRules.matchAll(/^(\/\S*)[ \t]+(\/\S*)[ \t]+301[ \t]*$/gm),
    ([, from, destination]) => [from, { destination, status: 301 }])
);

// https://astro.build/config
export default defineConfig({
  integrations: [vue(), {
    name: 'indexnow',
    hooks: { 'astro:build:done': buildIndexNow },
  }],
  output: 'static',
  site: 'https://audio-to-text-transcription.com',
  redirects,
  // Netlify serves HTTP redirects from _redirects in the build output.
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

