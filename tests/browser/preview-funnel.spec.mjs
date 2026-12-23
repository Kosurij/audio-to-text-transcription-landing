import { test, expect } from '@playwright/test';

const file = { name:'private.wav', mimeType:'audio/wav', buffer:Buffer.from('test') };
const transcript = {text:'Confidential example.', processedSeconds:3, hasMoreAudio:false};
const config = { enabled:true, dailySeconds:3600, maxFileBytes:104857600, supportedExtensions:['mp3','wav','mp4'] };
const goals = page => page.evaluate(() => window.goals);

test.beforeEach(async ({page, baseURL}) => {
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  await page.route('**/web/preview-config', route => route.fulfill({ json:config }));
  await page.addInitScript(() => {
    window.goals = [];
    window.ym = (id, method, goal, params) => {
      if (id === 105283733 && method === 'reachGoal') window.goals.push([goal, params]);
    };
  });
});

async function open(page, path = '/') {
  await page.goto(path);
  await page.locator('astro-island:not([ssr]) #try-transcription').waitFor();
}

test('invalid file, transient failure, retry and clipboard permission produce distinct outcomes', async ({page}) => {
  const replies = [
    {status:503, json:{code:'PREVIEW_BUSY', message:'Please try later.'}},
    {json:transcript},
  ];
  await page.route('**/web/transcribe-preview', route => route.fulfill(replies.shift()));
  await open(page, '/ru/');
  await expect(page.locator('#faq')).toContainText('MP3, WAV, MP4');
  await expect(page.locator('.guide-steps').first()).toContainText('MP3, WAV, MP4');
  const picker = page.locator('#try-transcription input[type=file]');
  await picker.setInputFiles({...file, name:'bad.txt'});
  await expect(page.locator('.validation-error')).toBeVisible();
  expect(await goals(page)).toEqual([]);
  await picker.setInputFiles(file);
  await page.locator('.transcribe-button').click();
  await page.locator('.retry-button').click();
  const copy = page.locator('.result-actions button');
  await page.evaluate(() => {navigator.clipboard.writeText = async () => { throw new Error('Denied'); };});
  await copy.click();
  await expect(page.locator('.result [role=alert]')).toBeVisible();
  await page.evaluate(() => {navigator.clipboard.writeText = async () => {};});
  await copy.click();
  const props = {page:'home', locale:'ru', source:'file'};
  expect(await goals(page)).toEqual([
    ['preview_file_selected', props], ['preview_started', props],
    ['preview_failed', {...props, stage:'response', reason:'PREVIEW_BUSY'}],
    ['preview_started', props], ['preview_succeeded', {...props, kind:'audio'}],
    ['preview_copy', {...props, kind:'full'}],
  ]);
});

test('bad audio offers file replacement, daily limit offers the extension without a retry', async ({page}) => {
  const replies = ['NO_AUDIO_TRACK', 'DAILY_PREVIEW_LIMIT'];
  await page.route('**/web/transcribe-preview', route => route.fulfill({ status:429, json:{code:replies.shift()} }));
  await open(page);
  await page.locator('#try-transcription input[type=file]').setInputFiles(file);
  await page.locator('.transcribe-button').click();
  const choose = page.waitForEvent('filechooser');
  await page.locator('.retry-button').click();
  await (await choose).setFiles({...file, name:'second.wav'});
  await page.locator('.transcribe-button').click();
  await expect(page.locator('.limit-cta')).toBeVisible();
  await expect(page.locator('.demo-allowance')).toHaveCount(0);
  await expect(page.locator('.retry-button')).toHaveCount(0);
  expect((await goals(page)).filter(([goal]) => goal === 'preview_failed')
    .map(([,params]) => params.reason)).toEqual(['NO_AUDIO_TRACK','DAILY_PREVIEW_LIMIT']);
});

test('an unavailable counter does not block a transcript', async ({page}) => {
  await page.route('**/web/transcribe-preview', route => route.fulfill({json:transcript}));
  await open(page);
  await page.evaluate(() => { window.ym = () => { throw new Error('Blocked'); }; });
  await page.locator('#try-transcription input[type=file]').setInputFiles(file);
  await page.locator('.transcribe-button').click();
  await expect(page.locator('.transcript-text')).toHaveText(transcript.text);
});

test('manual copy after a failed link never sends private input or counts pasted text as an API success', async ({page}) => {
  await page.route('**/web/youtube-transcript', route => route.fulfill({status:503, json:{error:'private.wav'}}));
  await open(page, '/tools/video-to-text/');
  await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q?t=335&si=private');
  await page.locator('.link-box .transcribe').click();
  await page.locator('.link-box summary').click();
  await page.locator('.link-box textarea').fill('0:00\nPrivate words');
  await page.evaluate(() => { navigator.clipboard.writeText = async () => {}; });
  await page.getByText('Copy all text').click();
  await expect(page.locator('[data-cws-placement=tool_result]')).toHaveCount(0);
  const context = {page:'video_to_text', locale:'en', source:'youtube'};
  expect(await goals(page)).toEqual([
    ['preview_started', context],
    ['preview_failed', {...context, stage:'lookup', reason:'unknown'}],
    ['preview_copy', {...context, source:'manual', kind:'full'}],
  ]);
});

test('switching sources cancels the link lookup without logging a failure', async ({page}) => {
  const pending = Promise.withResolvers();
  await page.route('**/web/youtube-transcript', async route => {
    await pending.promise;
    await route.fulfill({ status:503, json:{error:'login_required'} });
  });
  await open(page, '/tools/youtube-video-transcript/');
  await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q');
  const requested = page.waitForRequest('**/web/youtube-transcript');
  await page.locator('.link-box .transcribe').click();
  await requested;
  await page.locator('.source button').last().click();
  await expect(page.locator('.file-area')).toBeVisible();
  pending.resolve();
  await page.locator('#try-transcription input[type=file]').setInputFiles({...file,name:'test.mp4',mimeType:'video/mp4'});
  expect((await goals(page)).map(([goal]) => goal)).toEqual(['preview_started','preview_file_selected']);
});

test('RSS choice and fallback requests count once per episode', async ({page}) => {
  const body = '<rss xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>' +
    '<item><title>A</title><guid>1</guid><podcast:transcript type="text/vtt" url="https://example.org/a.vtt"/>' +
    '<podcast:transcript type="text/plain" url="https://example.org/a.txt"/></item>' +
    '<item><title>B</title><guid>2</guid></item></channel></rss>';
  await page.route('**/*.rss', route => route.fulfill({body, contentType:'application/rss+xml'}));
  await page.route('**/a.vtt', route => route.fulfill({status:404}));
  await page.route('**/a.txt', route => route.fulfill({body:'First line', contentType:'text/plain'}));
  await open(page, '/tools/podcast-transcript/');
  await page.locator('#podcast-source').fill('https://example.org/show.rss');
  await page.locator('.podcast .transcribe').click();
  await expect(page.locator('#episode')).toBeVisible();
  expect(await goals(page)).toEqual([]);
  await page.locator('#episode').selectOption({label:'A'});
  await expect(page.locator('.finder')).toBeVisible();
  await expect(page.locator('[data-cws-placement=tool_result]')).toBeVisible();
  await expect(page.locator('.result-offer[data-source=podcast] .offer-title')).toContainText('podcast');
  await page.locator('#episode').selectOption({label:'B'});
  await expect(page.locator('[data-cws-placement=tool_result]')).toHaveCount(0);
  const context = {page:'podcast_transcript', locale:'en', source:'podcast'};
  expect(await goals(page)).toEqual([
    ['preview_started', context], ['preview_succeeded', {...context, kind:'published'}],
    ['preview_started', context], ['preview_failed', {...context, stage:'episode', reason:'no_captions'}],
  ]);
});

test('link captions, successful quote copy and guide install have separate attribution', async ({page}) => {
  await page.route('**/web/youtube-transcript', route => route.fulfill({ json:{
    id:'P26AE7NLx4Q', cues:[{seconds:5, text:'Find the private quote.'}],
  }}));
  await open(page, '/tools/video-to-text/');
  await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q');
  await page.locator('.link-box .transcribe').click();
  await page.locator('.finder input').fill('private');
  await page.evaluate(() => {navigator.clipboard.writeText = async () => {};});
  await page.locator('.finder button').first().click();
  const link = page.locator('[data-cws-placement=guide]');
  await link.evaluate(a => a.addEventListener('click', e => e.preventDefault(), { once:true }));
  await link.click();
  const context = {page:'video_to_text', locale:'en', source:'youtube'};
  expect(await goals(page)).toEqual([
    ['preview_started', context],
    ['preview_succeeded', {...context, kind:'captions'}],
    ['preview_copy', {...context, kind:'quote'}],
    ['cws_install_click', {page:'video_to_text', placement:'guide', locale:'en'}],
  ]);
});

test('tool result offers Chrome once, preserves the transcript and attributes the install click', async ({page}) => {
  await page.route('**/web/youtube-transcript', route => route.fulfill({ json:{
    id:'P26AE7NLx4Q', cues:[{seconds:0, text:'Private words'}],
  }}));
  await open(page, '/fr/tools/youtube-video-transcript/');
  const offer = page.locator('[data-cws-placement=tool_result]');
  await expect(offer).toHaveCount(0);
  await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q');
  await page.locator('.link-box .transcribe').click();
  await expect(offer).toHaveText('Ajouter à Chrome');
  await expect(page.locator('.result-offer .bar')).toHaveText('YouTube');
  await expect(page.locator('.result-offer .offer-title')).toContainText('onglet');
  const scene = page.locator('.result-offer .scene');
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveClass(/play/);
  await expect(scene.locator('.action')).toHaveText('Résumé');
  const animation = await scene.evaluate(el => el.getAnimations({subtree:true}).map(a => a.effect.getTiming().iterations));
  expect(animation.length).toBeGreaterThan(0);
  expect(animation.every(n => n === 1)).toBe(true);
  await expect(offer).toHaveAttribute('target', '_blank');
  const url = new URL(await offer.getAttribute('href'));
  expect(url.hostname).toBe('chromewebstore.google.com');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    hl:'fr', utm_source:'site', utm_medium:'referral',
    utm_campaign:'install_youtube_video_transcript', utm_content:'tool_result',
  });
  await offer.evaluate(a => a.addEventListener('click', e => e.preventDefault(), { once:true }));
  const context = {page:'youtube_video_transcript', locale:'fr', source:'tab'};
  await expect.poll(() => goals(page)).toContainEqual(['tool_result_view', context]);
  await offer.press('Enter');
  const props = {page:'youtube_video_transcript', locale:'fr', source:'youtube'};
  expect(await goals(page)).toEqual([
    ['preview_started', props], ['preview_succeeded', {...props, kind:'captions'}],
    ['tool_result_view', context],
    ['cws_install_click', {...context, placement:'tool_result'}],
    ['preview_extension_click', props],
  ]);
  const marker = await page.evaluate(() => JSON.parse(localStorage.getItem('att:tool-result-click')));
  expect(marker).toEqual({...context, at:expect.any(Number)});
  const welcome = await page.context().newPage();
  await welcome.route('**/*', route => new URL(route.request().url()).origin === new URL(page.url()).origin
    ? route.continue() : route.abort());
  await welcome.addInitScript(() => {
    window.goals = [];
    window.ym = (id, method, goal, params) => {
      if (id === 105283733 && method === 'reachGoal') window.goals.push([goal, params]);
    };
  });
  await welcome.goto('/welcome/');
  expect(await goals(welcome)).toEqual([['tool_result_install', context]]);
  await welcome.reload();
  expect(await goals(welcome)).toEqual([]);
  await welcome.close();
  expect(await page.evaluate(() => localStorage.getItem('att:tool-result-click'))).toBeNull();
  await expect(page.locator('.finder .transcript')).toContainText('Private words');
  await page.locator('#clip-url').clear();
  await expect(offer).toHaveCount(0);
});

test('file results on Tools replace the old offer and fit narrow screens', async ({page}) => {
  await page.route('**/web/transcribe-preview', route => route.fulfill({json:transcript}));
  await open(page, '/ru/tools/voice-memos-to-text/');
  await page.locator('#try-transcription input[type=file]').setInputFiles(file);
  await page.locator('.transcribe-button').click();
  const offer = page.locator('.result a[data-cws-placement]');
  await expect(offer).toHaveAttribute('data-cws-placement','tool_result');
  await expect(page.locator('.result')).toContainText('500 МБ');
  await expect(page.locator('.result-offer .action')).toHaveText('В истории');
  await expect(page.locator('.result-offer .bar')).toHaveText('Аудиофайл');
  for (const width of [320, 768, 1366]) {
    await page.setViewportSize({width, height:800});
    const box = await offer.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }
  await offer.evaluate(a => a.addEventListener('auxclick', e => e.preventDefault(), { once:true }));
  await offer.click({button:'middle'});
  expect((await goals(page)).slice(-2)).toEqual([
    ['cws_install_click', {page:'voice_memos_to_text', locale:'ru', placement:'tool_result', source:'file'}],
    ['preview_extension_click', {page:'voice_memos_to_text', locale:'ru', source:'file'}],
  ]);
  await page.locator('.remove-file').click();
  await expect(offer).toHaveCount(0);
});

test('switching from a link to a file changes the demo and respects reduced motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce', colorScheme:'light'});
  await page.route('**/web/youtube-transcript', route => route.fulfill({json:{
    id:'P26AE7NLx4Q', cues:[{seconds:0, text:'Private words'}],
  }}));
  await page.route('**/web/transcribe-preview', route => route.fulfill({json:transcript}));
  await open(page, '/tools/youtube-video-transcript/');
  await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q');
  await page.locator('.link-box .transcribe').click();
  const offer = page.locator('.result-offer');
  await expect(offer).toHaveAttribute('data-source','tab');
  await expect(page.locator('.demo-allowance')).toHaveCount(0);
  await page.locator('.source button').last().click();
  await expect(page.locator('.demo-allowance')).toContainText('60 minutes every 24 hours');
  await expect(offer).toHaveCount(0);
  await page.locator('#try-transcription input[type=file]').setInputFiles({...file,name:'test.mp4',mimeType:'video/mp4'});
  await page.locator('.transcribe-button').click();
  await expect(offer).toHaveAttribute('data-source','file');
  await expect(page.locator('.demo-allowance')).toHaveCount(0);
  await expect(offer.locator('.bar')).toHaveText('Video file');
  await offer.scrollIntoViewIfNeeded();
  const panel = offer.locator('.panel');
  await expect(panel).toHaveCSS('opacity','1');
  await expect(panel).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.emulateMedia({reducedMotion:'reduce', colorScheme:'dark'});
  await expect(panel).toHaveCSS('background-color', 'rgb(15, 23, 42)');
  await expect(panel).toHaveCSS('color', 'rgb(241, 245, 249)');
  await expect(offer.locator('.install-button')).toHaveCSS('background-color','rgb(255, 255, 255)');
  expect(await offer.evaluate(el => el.getAnimations({subtree:true}).length)).toBe(0);
});

test('dictation offers a summary in the current locale without reading the real microphone', async ({page}) => {
  await page.route('**/web/preview-config', route => route.fulfill({json:{...config,supportedExtensions:['webm']}}));
  await page.route('**/web/transcribe-preview', route => route.fulfill({json:transcript}));
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => new MediaStream();
    window.MediaRecorder = class {
      static isTypeSupported() { return true; }
      mimeType = 'audio/webm';
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable({data:new Blob(['mock'])});
        this.onstop();
      }
    };
  });
  await open(page, '/de/tools/speech-to-text/');
  await page.locator('.recorder .primary').click();
  await page.locator('.recorder .stop').click();
  await page.locator('.recorder .transcribe-action').click();
  const offer = page.locator('.result-offer[data-source=microphone]');
  await expect(offer.locator('.bar')).toHaveText('Mikrofon');
  await expect(offer.locator('.action')).toHaveText('Zusammenfassung');
  await expect(offer.locator('.install-button')).toHaveText('Zu Chrome hinzufügen');
});

test('the full offer needs one continuous visible second even without motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:650});
  await page.route('**/web/transcribe-preview', route => route.fulfill({json:transcript}));
  await open(page, '/tools/voice-memos-to-text/');
  await page.locator('#try-transcription input[type=file]').setInputFiles(file);
  await page.locator('.transcribe-button').click();
  const offer = page.locator('.result-offer');
  await offer.waitFor();
  const views = async () => (await goals(page)).filter(([goal]) => goal === 'tool_result_view');
  const position = fraction => offer.evaluate((el, fraction) => {
    const rect = el.getBoundingClientRect();
    window.scrollBy({top:rect.top - innerHeight + rect.height * fraction, behavior:'instant'});
  }, fraction);
  await position(.65);
  await page.waitForTimeout(550);
  await position(.35);
  await page.waitForTimeout(650);
  expect(await views()).toEqual([]);
  await position(.75);
  await expect.poll(views).toHaveLength(1);
  await position(.1);
  await position(1);
  await page.waitForTimeout(1100);
  expect(await views()).toHaveLength(1);
});

test('welcome ignores absent, expired, malformed and superseded result clicks', async ({page}) => {
  const marker = {page:'speech_to_text',source:'microphone',locale:'de',at:Date.now()};
  const key = 'att:tool-result-click';
  await page.goto('/welcome/');
  expect(await goals(page)).toEqual([]);
  for (const raw of ['bad JSON', JSON.stringify({...marker, at:Date.now()-86400001})]) {
    await page.evaluate(([k,v]) => localStorage.setItem(k,v), [key, raw]);
    await page.goto('/welcome/');
    expect(await goals(page)).toEqual([]);
    expect(await page.evaluate(k => localStorage.getItem(k),key)).toBeNull();
  }
  await open(page, '/tools/speech-to-text/');
  await page.evaluate(([k,v]) => localStorage.setItem(k,v), [key, JSON.stringify(marker)]);
  const other = page.locator('[data-cws-placement=tool_badge]');
  await other.evaluate(a => a.addEventListener('click', e => e.preventDefault(), { once:true }));
  await other.click();
  expect(await page.evaluate(k => localStorage.getItem(k),key)).toBeNull();
  await page.goto('/welcome/');
  expect(await goals(page)).toEqual([]);
});

test('mobile hero centers the install button above the file picker and its hint', async ({page}) => {
  await open(page);
  for (const width of [320, 407, 768]) {
    await page.setViewportSize({width, height:844});
    const install = await page.locator('.hero-install-btn').boundingBox();
    const picker = await page.locator('.hero-preview-btn').boundingBox();
    const hint = await page.locator('#hero-file-info').boundingBox();
    for (const box of [install, picker, hint]) {
      expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
    }
    expect(install.width).toBe(picker.width);
    expect(install.y + install.height).toBeLessThan(picker.y);
    expect(picker.y + picker.height).toBeLessThan(hint.y);
  }
});

test('the first screen opens the same picker, respects live limits and never auto-uploads', async ({page}) => {
  const calls = [];
  await page.route('**/web/preview-config', route => route.fulfill({ json:{...config, maxFileBytes:52428800} }));
  await page.route('**/web/transcribe-preview', route => {
    calls.push(route.request().method());
    return route.fulfill({json:transcript});
  });
  await page.emulateMedia({ reducedMotion:'reduce' });
  await open(page);
  const primary = page.locator('.hero-preview-btn');
  await expect(primary).toHaveText('Choose a file');
  await expect(page.locator('#hero-file-info')).toContainText('50 MB');
  for (const [width, height] of [[1366,768],[390,844]]) {
    await page.setViewportSize({width,height});
    await expect(primary).toBeInViewport({ratio:1});
  }
  const chooser = page.waitForEvent('filechooser');
  await primary.press('Enter');
  await (await chooser).setFiles(file);
  await expect(page.locator('.selected-pane')).toBeFocused();
  await expect(page.locator('.transcribe-button')).toBeInViewport();
  await expect(page.locator('#try-transcription input[type=file]')).toHaveCount(1);
  expect(calls).toEqual([]);
  await page.locator('.transcribe-button').click();
  await expect(page.locator('.transcript-text')).toHaveText(transcript.text);
  await expect(page.locator('.result a[data-cws-placement]')).toHaveAttribute('data-cws-placement','preview_result');
  await expect(primary).toHaveAttribute('href','#try-transcription');
  await primary.click();
  await expect(page.locator('.transcript-text')).toHaveText(transcript.text);
  expect(calls).toEqual(['POST']);
  await page.locator('.remove-file').click();
  await expect(primary).toHaveText('Choose a file');
  expect((await goals(page)).map(([goal]) => goal)).toEqual([
    'preview_hero_click','preview_file_selected','preview_started','preview_succeeded','preview_hero_click',
  ]);
});

test('the sample plays locally and copying it is separate from preview conversions', async ({page}) => {
  await open(page, '/fr/');
  await page.evaluate(() => {navigator.clipboard.writeText = async value => { window.copied = value; };});
  const player = page.locator('.audio-example audio');
  await player.evaluate(async audio => { await audio.play(); audio.pause(); });
  expect(await player.evaluate(audio => audio.duration)).toBeCloseTo(6, 0);
  await page.locator('#copy-example').click();
  await expect(page.locator('#sample-status')).not.toBeEmpty();
  expect(await page.evaluate(() => window.copied)).toEqual(await page.locator('#sample-transcript').textContent());
  expect(await goals(page)).toEqual([]);
});

test('home starts both public requests in the head and reuses them after mount', async ({page}) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.earlyRequests = [];
    window.fetch = (url, options) => {
      if (typeof url === 'string' && /\/(?:preview-config|promotion)$/.test(url)) {
        window.earlyRequests.push([new URL(url).pathname, !!document.body, options.credentials]);
      }
      return original(url, options);
    };
  });
  await page.route('**/web/preview-config', route => route.fulfill({
    json: {...config, dailySeconds:1800, windowSeconds:43200, maxFileBytes:33554432, supportedExtensions:['mp3','wav']},
  }));
  await page.route('**/transcribe/promotion', route => route.fulfill({json:{promotion:null}}));
  await open(page, '/');
  await expect(page.locator('#hero-file-info')).toContainText('32 MB');
  await expect(page.locator('.demo-allowance')).toContainText('30 minutes every 12 hours');
  await expect(page.locator('#faq')).toContainText('30 minutes every 12 hours');
  await expect(page.locator('.weekly-users')).toHaveText('5,000+');
  await expect(page.locator('#preview-file-limits')).toContainText('32 MB');
  await expect(page.locator('#try-transcription input[type=file]')).toHaveAttribute('accept', '.mp3,.wav');
  await expect(page.locator('#faq')).toContainText('32 MB');
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'];
  const faq = graph.find(node => node['@type'] === 'FAQPage');
  const demo = graph.find(node => node['@type'] === 'WebApplication');
  expect(demo.description).toContain('30 minutes every 12 hours');
  expect(demo.description).toContain('32 MB');
  expect(demo.offers.price).toBe(0);
  expect(graph.find(node => node['@type'] === 'SoftwareApplication').offers).toHaveLength(7);
  expect(faq.mainEntity.some(q => q.acceptedAnswer.text.includes('30 minutes every 12 hours'))).toBe(true);
  expect(faq.mainEntity.some(q => q.acceptedAnswer.text.includes('MP3, WAV') && q.acceptedAnswer.text.includes('32 MB'))).toBe(true);
  await page.locator('#pricing').scrollIntoViewIfNeeded();
  await page.locator('astro-island:has(#pricing):not([ssr])').waitFor({state:'attached'});
  expect(await page.evaluate(() => window.earlyRequests)).toEqual([
    ['/transcribe/promotion', false, 'omit'], ['/web/preview-config', false, 'omit'],
  ]);
});

test('weekly user counts fit alongside the other hero stats across locales', async ({page}) => {
  for (const lang of ['en','ru','de','fr','es','pt','ja','ko']) {
    await open(page, lang === 'en' ? '/' : '/' + lang + '/');
    const count = (5000).toLocaleString(lang === 'pt' ? 'pt-PT' : lang);
    await expect(page.locator('.weekly-users')).toHaveText(count + '+');
    await expect(page.locator('#hero-file-info')).toContainText('100');
    await expect(page.locator('.hero-install-btn')).toHaveAttribute('href', /chromewebstore\.google\.com/);
    await expect(page.locator('.demo-allowance')).toContainText('60');
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 769, 1024, 1440]) {
      await page.setViewportSize({width, height:844});
      const overflow = await page.locator('.hero-stats').evaluate(stats => {
        const value = stats.querySelector('.weekly-users').getBoundingClientRect();
        const label = stats.querySelector('.stat-label').getBoundingClientRect();
        return Math.max(stats.scrollWidth - stats.clientWidth,
          value.bottom > label.top + 1 ? value.right - label.left : 0);
      });
      expect.soft(overflow, lang + ' at ' + width).toBeLessThanOrEqual(1);
    }
  }
});

test('video pilots update file conditions without charging YouTube captions against the quota', async ({page}) => {
  await page.route('**/web/preview-config', route => route.fulfill({ json:{
    ...config, dailySeconds:1800, windowSeconds:43200, maxFileBytes:32 * 1024 * 1024,
    supportedExtensions:['mp4','mpeg','ogg'],
  }}));
  for (const [path, quota] of [
    ['/tools/mp4-to-text/', /30 minutes.*12 hours/],
    ['/de/tools/video-to-text/', /12 Stunden.*30 Minuten/],
  ]) {
    await open(page, path);
    if (path.startsWith('/de/')) {
      await expect(page.locator('.file-option')).toContainText(quota);
      await expect(page.locator('.file-option')).toContainText('MPEG bis 32 MB');
      await expect(page.locator('.demo-allowance')).toHaveCount(0);
      await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q');
      await expect(page.locator('.file-option')).toHaveCount(0);
      await page.getByRole('button', {name:'Videodatei',exact:true}).click();
    }
    await expect(page.locator('.demo-allowance')).toContainText(quota);
    await expect(page.locator('.demo-allowance')).toContainText('32 MB');
    await expect(page.locator('#preview-file-limits')).toContainText(/MP4.*500 MB.*MPEG.*32 MB/);
    await expect(page.locator('#preview-file-limits')).not.toContainText('MOV');
    await expect(page.locator('.extension-banner a')).toHaveAttribute('data-cws-placement','tool_badge');
    for (const width of [320, 390, 1024]) {
      await page.setViewportSize({width, height:844});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, path + ' at ' + width).toBeLessThanOrEqual(1);
    }
    const downloading = page.waitForEvent('download');
    await page.locator('.sample a[download]').click();
    expect((await downloading).suggestedFilename()).toBe('slides-review.mp4');
  }
});
