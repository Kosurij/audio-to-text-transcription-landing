export const origin = 'https://audio-to-text-transcription.com';
// Public host verification file, never an account credential.
export const key = 'e07bcf3a91bc4e97b3754a34ad15922d';

export async function notify(deploy, store, request = fetch) {
  // A successful build may be locked, unpublished or superseded by another deploy.
  const response = await request(origin + '/indexnow.json', {
    redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('IndexNow manifest HTTP ' + response.status);
  const { deployId, pages } = await response.json();
  if (!deployId || deployId !== deploy.id) {
    console.log('IndexNow skipped: deploy is not live', deploy.id);
    return;
  }
  if (!pages?.[origin + '/'] || Object.keys(pages).some(url => !url.startsWith(origin + '/'))) {
    throw new Error('Invalid IndexNow manifest');
  }

  const snapshot = await store.getWithMetadata('submitted', { type: 'json' });
  const previous = snapshot?.data ?? {};
  const urls = new Set([...Object.keys(pages), ...Object.keys(previous)]);
  const urlList = [...urls].filter(url => pages[url] !== previous[url]);
  if (!urlList.length) {
    console.log('IndexNow: no changed pages');
    return;
  }

  const result = await request('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(origin).host, key, urlList }),
    redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  if (![200, 202].includes(result.status)) throw new Error('IndexNow HTTP ' + result.status);
  const condition = snapshot ? { onlyIfMatch: snapshot.etag } : { onlyIfNew: true };
  const saved = await store.setJSON('submitted', pages, condition);
  if (!saved.modified) throw new Error('IndexNow snapshot changed during submission');
  console.log('IndexNow HTTP', result.status, 'URLs:', urlList.length, 'deploy:', deployId);
}
