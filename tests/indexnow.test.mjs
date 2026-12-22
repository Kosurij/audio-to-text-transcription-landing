import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fingerprint } from '../scripts/indexnow-build.mjs';
import { notify, origin, key } from '../src/lib/indexnow.mjs';

const built = path => readFile(new URL('../dist/' + path, import.meta.url), 'utf8');

test('Bing verification and the IndexNow key ship in the static build', async () => {
  const head = (await built('index.html')).split('</head>')[0];
  assert.match(head, /<meta name="msvalidate\.01" content="097D15091E5F84BE59B56F74AC6DEB70"/);
  assert.match(key, /^[a-zA-Z0-9-]{8,128}$/);
  assert.equal(await built(key + '.txt'), key);
  const { pages } = JSON.parse(await built('indexnow.json'));
  const urls = Array.from((await built('sitemap.xml')).matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);
  assert.deepEqual(Object.keys(pages).sort(), urls.sort());
  for (const hash of Object.values(pages)) assert.match(hash, /^[a-f0-9]{64}$/);
});

test('same-day edits to metadata and content count, asset rebuilds do not', () => {
  const html = '<title>Title</title><meta name="description" content="Desc"><main class="v1">Text<script>v1</script><style>v1</style></main>';
  assert.equal(fingerprint(html), fingerprint(html.replaceAll('v1', 'v2')));
  for (const field of ['Text', 'Title', 'Desc']) {
    assert.notEqual(fingerprint(html), fingerprint(html.replace(field, 'Edited')));
  }
});

const deploy = { context: 'production', id: 'release' };
const home = origin + '/';
const tool = origin + '/tools/mp4-to-text/';
const previous = origin + '/old/';
const pages = { [home]: 'a', [tool]: 'b' };

function fixture(status = 200) {
  const sent = [];
  let snapshot = null;
  const store = {
    getWithMetadata: async () => snapshot,
    async setJSON(name, data) {
      snapshot = { data, etag: 'etag' };
      return { modified: true };
    },
  };
  const manifest = { deployId: deploy.id, pages };
  async function request(url, options) {
    if (url === origin + '/indexnow.json') return Response.json(manifest);
    assert.equal(url, 'https://api.indexnow.org/indexnow');
    assert.equal(options.method, 'POST');
    const body = JSON.parse(options.body);
    assert.equal(body.host, new URL(origin).host);
    assert.equal(body.key, key);
    sent.push(body.urlList);
    return new Response(null, { status });
  }
  return { sent, manifest, run: () => notify(deploy, store, request), snapshot: () => snapshot };
}

for (const status of [200, 202]) {
  test('IndexNow ' + status + ' saves the initial batch and sends only changes after that', async () => {
    const f = fixture(status);
    await f.run();
    await f.run();
    f.manifest.pages = { [home]: 'new', [previous]: 'c' };
    await f.run();
    assert.deepEqual(f.sent, [[home, tool], [home, previous, tool]]);
  });
}

test('rejection does not mark the batch as submitted', async () => {
  const f = fixture(429);
  await assert.rejects(f.run, /429/);
  assert.equal(f.snapshot(), null);
});

test('a stale release or an invalid manifest cannot send or erase the snapshot', async () => {
  const f = fixture();
  f.manifest.deployId = 'other';
  await f.run();
  f.manifest.deployId = deploy.id;
  for (const invalid of [{}, { ...pages, 'https://another.example/': 'c' }]) {
    f.manifest.pages = invalid;
    await assert.rejects(f.run);
  }
  assert.deepEqual(f.sent, []);
  assert.equal(f.snapshot(), null);
});

test('preview and branch deploys do not access production storage or the network', async () => {
  const { default: handler } = await import('../netlify/functions/deploy-succeeded.mjs');
  for (const context of ['deploy-preview', 'branch-deploy', undefined]) {
    await handler({ json: async () => ({ payload: { ...deploy, context } }) });
  }
});
