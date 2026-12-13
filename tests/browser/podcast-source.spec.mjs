import { test, expect } from '@playwright/test';

const feed = `<rss xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>
  <item><title>Another episode</title><guid>other</guid></item>
  <item><title>Interview</title><guid>Buzzsprout-20223122</guid>
    <podcast:transcript type="text/vtt" url="https://example.org/t.vtt"/>
    <podcast:transcript type="text/plain" url="https://example.org/t.txt"/>
  </item></channel></rss>`;

test.beforeEach(async ({page, baseURL}) => {
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  await page.route('**/web/preview-config', route => route.fulfill({ json: {
    enabled:true, dailySeconds:3600, maxFileBytes:104857600, supportedExtensions:['m4a','mp3','wav']
  }}));
  await page.route('**/*.rss', route => route.fulfill({body:feed,contentType:'application/rss+xml'}));
  await page.goto('/tools/podcast-transcript/');
  await page.waitForFunction(() => !document.querySelector('.source')?.closest('astro-island')?.hasAttribute('ssr') && document.querySelector('#podcast-source'));
});

test('one link submission shows and copies every line even during search', async ({page}) => {
  const panel = page.locator('.preview-content');
  await expect(panel.locator('input[type=file]')).toHaveCount(0);
  const words = ['Welcome','First topic','One plus','one will equal three.','Goodbye'];
  const body = 'WEBVTT\n\n' + words.map((word,i) => `00:0${i}.000 --> 00:0${i+1}.000\n${word}`).join('\n\n');
  await page.route('https://example.org/t.vtt', route => route.fulfill({body,contentType:'text/vtt'}));
  await page.evaluate(() => {navigator.clipboard.writeText = async text => {window.copied = text}});
  await expect(panel.getByRole('button',{name:/Try a|Paste/})).toHaveCount(0);
  await panel.locator('#podcast-source').fill('https://weekly.podnews.net/1538779/episodes/20223122');
  await panel.getByRole('button',{name:'Transcribe',exact:true}).click();
  const result = panel.getByRole('region',{name:'Full transcript'});
  await expect(result.locator('p')).toHaveCount(words.length);
  const search = panel.getByPlaceholder('Find a phrase');
  await search.fill('one plus one');
  await expect(result.locator('.found')).toHaveCount(2);
  await expect(result.locator('p')).toHaveCount(words.length);
  await panel.getByText('Copy all text').click();
  await expect.poll(() => page.evaluate(() => window.copied)).toBe(words.join(' '));
  await search.fill('no such phrase');
  await expect(result).toContainText('Goodbye');
  await expect(panel.getByText(/Search captions|Show context|Find transcript|Open original transcript/)).toHaveCount(0);
});

test('RSS selection loads the next available format and clears stale results', async ({page}) => {
  await page.route('https://example.org/t.vtt', route => route.fulfill({status:404}));
  await page.route('https://example.org/t.txt', route => route.fulfill({body:'First line\nLast line',contentType:'text/plain'}));
  await page.locator('#podcast-source').fill('https://example.org/show.rss');
  await page.getByRole('button',{name:'Transcribe',exact:true}).click();
  await page.locator('#episode').selectOption({label:'Interview'});
  await expect(page.getByRole('region',{name:'Full transcript'})).toContainText('Last line');
  await page.locator('#episode').selectOption({label:'Another episode'});
  await expect(page.getByText(/no published transcript/)).toBeVisible();
  await expect(page.locator('.finder')).toHaveCount(0);
});

test('audio replaces the link and only uploads on Transcribe', async ({page}) => {
  let calls = 0;
  const {promise,resolve} = Promise.withResolvers();
  await page.route('**/web/transcribe-preview', async route => {
    calls++;
    await promise;
    return route.fulfill({json:{text:'A complete recording.',processedSeconds:3,hasMoreAudio:false}});
  });
  const panel = page.locator('.preview-content');
  await panel.getByRole('button',{name:'Audio file'}).click();
  await expect(panel.locator('#podcast-source')).toHaveCount(0);
  await expect(panel.getByRole('button',{name:'Choose a recording'})).toBeVisible();
  await panel.locator('input[type=file]').setInputFiles({name:'episode.mp3',mimeType:'audio/mpeg',buffer:Buffer.from('test')});
  const submit = panel.getByRole('button',{name:'Transcribe',exact:true});
  await expect(submit).toBeVisible();
  expect(calls).toBe(0);
  await expect(submit).toBeEnabled();
  await panel.locator('.file-track').evaluate(track => Promise.all(track.getAnimations().map(a => a.finished)));
  const before = await submit.boundingBox();
  try {
    await submit.click();
    const action = panel.locator('.transcribe-button');
    await expect(action).toBeDisabled();
    await expect(action.locator('.spinner')).toBeVisible();
    expect(await action.boundingBox()).toEqual(before);
  } finally { resolve(); }
  await expect(panel.getByRole('region',{name:'Transcript text'})).toHaveText('A complete recording.');
  expect(calls).toBe(1);
  await expect(panel.locator('video')).toHaveCount(0);
});

test('Buzzsprout uses the episode API even if the RSS feed is unavailable', async ({page}) => {
  const calls = [];
  await page.route('**/*.rss', route => route.abort());
  await page.route('**/web/podcast-transcript', route => {
    const data = route.request().postDataJSON();
    calls.push(data);
    return route.fulfill({json:{id:data.id,cues:[{seconds:0,text:'Intro.'},{seconds:370,text:'Last topic.'}]}});
  });
  await page.locator('#podcast-source').fill('https://weekly.podnews.net/1538779/episodes/20223122?tracking=ignored');
  await page.getByRole('button',{name:'Transcribe',exact:true}).click();
  await expect(page.getByRole('region',{name:'Full transcript'})).toContainText('Last topic.');
  expect(calls).toEqual([{id:'1538779/20223122'}]);
});
