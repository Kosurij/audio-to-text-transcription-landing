import { readFile } from 'node:fs/promises';
import { mock } from 'node:test';
import handler from '../.netlify/v1/functions/ssr/ssr.mjs';

export const render = (path, headers) => handler(new Request('https://audio-to-text-transcription.com' + path, { headers }), { ip: '127.0.0.1' });

// The public build contains static inner pages and a Netlify handler for home pages.
export async function built(path) {
  if (!/^(?:[a-z]{2}\/)?index\.html$/.test(path)) {
    return readFile(new URL('../dist/' + path, import.meta.url), 'utf8');
  }
  const api = mock.method(globalThis, 'fetch', async () => Response.json({ promotion: null }));
  try {
    const response = await render('/' + path.replace('index.html', ''));
    if (!response.ok) throw new Error(path + ' returned ' + response.status);
    return await response.text();
  } finally {
    api.mock.restore();
  }
}
