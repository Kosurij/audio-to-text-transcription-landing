import assert from 'node:assert/strict';
import { test } from 'node:test';
import { render } from './built.mjs';

test('the deployed function renders themed home pages without the public directory', async t => {
  const cwd = process.cwd();
  t.after(() => process.chdir(cwd));
  process.chdir('.netlify/v1/functions/ssr');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ promotion: null }));
  const hint = 'Sec-CH-Prefers-Color-Scheme';
  for (const [path, value, theme] of [
    ['/', '"dark"', 'dark'], ['/ru/', 'light', 'light'],
    ['/de/', 'dark', 'dark'], ['/', undefined], ['/', 'unexpected'],
  ]) {
    const response = await render(path, value ? { [hint]: value } : {});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('accept-ch'), hint);
    assert.ok(response.headers.get('vary').includes(hint));
    const html = await response.text();
    const root = html.match(/<html\b[^>]*>/)[0];
    assert.equal(root.match(/data-theme="([^"]+)"/)?.[1], theme);
    const images = html.match(/<img\b[^>]*data-dark-src="[^"]+"[^>]*>/g);
    assert.equal(images.length, 5);
    for (const image of images) {
      const expected = image.match(new RegExp('data-' + (theme ?? 'light') + '-src="([^"]+)"'))[1];
      assert.equal(image.match(/\ssrc="([^"]+)"/)[1], expected);
    }
  }
});
