import { test, expect } from '@playwright/test';

// These tests exercise local controls, independent of analytics or external API availability.
test.beforeEach(async ({page, baseURL}) => {
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue()
    : route.abort());
});

const sources = [
  ['instagram-transcript', 'Instagram'],
  ['tiktok-transcript', 'TikTok'],
  ['video-to-text', 'YouTube'],
  ['youtube-video-transcript', 'YouTube'],
];

for (const [slug, platform] of sources) {
  test(slug + ' switches sources without a blank frame or moving the article', async ({page}) => {
    await page.goto('/tools/' + slug + '/');
    const toggle = page.getByRole('group', {name:'Video source'});
    await toggle.waitFor();
    await page.waitForFunction(() => document.querySelector('.source')?.closest('astro-island')?.hasAttribute('ssr') === false);
    await expect(toggle.getByRole('button')).toHaveText([platform + ' link', 'Video file']);
    await expect(toggle.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#clip-url')).toBeVisible();
    await expect(page.locator('.link-box').getByRole('button', {name:/^Paste$|English lesson|^Try/i})).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    // All controls needed on the first click must be ready even if the network stalls.
    await page.route('**/*', route => route.abort());
    for (const width of [1440, 320, 375, 420, 430, 768, 1920]) {
      await page.setViewportSize({width,height:900});
      const before = await page.locator('article').boundingBox();
      for (const useLink of [false, true]) {
        const name = useLink ? platform + ' link' : 'Video file';
        const frame = await toggle.getByRole('button', {name,exact:true}).evaluate(async button => {
          button.focus({preventScroll:true});
          button.click();
          await new Promise(resolve => requestAnimationFrame(resolve));
          const visible = selector => !!document.querySelector(selector)?.getClientRects().length;
          return {
            input: visible('#clip-url'), file: visible('.file-area'),
            y: document.querySelector('article').getBoundingClientRect().top + scrollY,
            focused: document.activeElement?.textContent?.trim().slice(0,40)
          };
        });
        expect(frame.input).toBe(useLink);
        expect(frame.file).toBe(!useLink);
        expect(frame.focused).toBe(name);
        expect(Math.abs(frame.y - before.y), platform + ' at ' + width).toBeLessThan(1);
      }
    }
  });
}

test('file-only tools open directly on the upload form', async ({page}) => {
  for (const slug of ['mp4-to-text', 'voice-memos-to-text']) {
    await page.goto('/tools/' + slug + '/');
    await expect(page.locator('.file-area')).toBeVisible();
    await expect(page.locator('.source, #clip-url')).toHaveCount(0);
  }
});

test('YouTube keeps the link time locally and never starts tab capture', async ({page, context}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const calls = [];
  await page.route('**/web/youtube-transcript', async route => {
    calls.push(route.request().postDataJSON());
    await route.fulfill({ json: {id:'P26AE7NLx4Q', title:'English lesson', cues:[
      {seconds: 0, text:'Introduction.'},
      {seconds: 1, text:'taking a break'},
      {seconds: 337, text:'taking a break'},
      {seconds: 339, text:'from school'},
      {seconds: 349, text:'The end.'}
    ]}});
  });
  await page.addInitScript(() => {
    window.tabRequests = 0;
    navigator.mediaDevices.getDisplayMedia = async () => {
      window.tabRequests++;
      throw new DOMException('Denied', 'NotAllowedError');
    };
  });
  await page.goto('/tools/youtube-video-transcript/');
  await page.waitForFunction(() => !document.querySelector('.source').closest('astro-island').hasAttribute('ssr'));
  const button = page.getByRole('button', {name:'Transcribe', exact:true});
  await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q?t=335&si=ignore');
  await button.click();
  const search = page.getByPlaceholder('Find a phrase');
  const transcript = page.getByRole('region', {name:'Full transcript'});
  const whole = 'Introduction. taking a break taking a break from school The end.';
  await expect(transcript).toHaveText(whole);
  await search.fill('taking a break');
  await expect(page.getByText('2 of 2')).toBeVisible();
  await page.getByRole('button',{name:'Copy link to 5:37'}).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('https://www.youtube.com/watch?v=P26AE7NLx4Q&t=337s');
  await search.fill('taking a break from');
  await expect(transcript.locator('.found')).toHaveCount(2);
  await expect(transcript).toHaveText(whole);
  await expect(page.getByRole('link',{name:'Play at 5:37'})).toHaveAttribute('href', /&t=337s$/);
  await page.getByRole('button',{name:'Copy all text'}).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(whole);
  await search.fill('absent');
  await expect(page.getByText('No matches')).toBeVisible();
  await expect(transcript).toHaveText(whole);
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.locator('.recorder')).toHaveCount(0);
  expect(await page.evaluate(() => window.tabRequests)).toBe(0);
  expect(calls).toEqual([{id:'P26AE7NLx4Q'}]);
});

test('an unavailable video offers manual entry without recording', async ({page}) => {
  await page.route('**/web/youtube-transcript', route => route.fulfill({status:503, json:{error:'login_required'}}));
  await page.goto('/tools/video-to-text/');
  await page.waitForFunction(() => !document.querySelector('.source').closest('astro-island').hasAttribute('ssr'));
  await page.locator('#clip-url').fill('https://youtu.be/P26AE7NLx4Q?t=335');
  await page.getByRole('button', {name:'Transcribe',exact:true}).click();
  await expect(page.locator('.link-box [role=alert]')).toContainText('retrieve');
  await expect(page.locator('.youtube-result')).toHaveCount(0);
  await expect(page.locator('.recorder')).toHaveCount(0);
  await page.locator('.link-box summary').click();
  await page.getByPlaceholder('Paste transcript with timestamps').fill('0:00\nWelcome\n5:37\ntaking a break\n7:10\nGoodbye');
  await page.getByPlaceholder('Find a phrase').fill('break');
  await expect(page.getByRole('button',{name:'Copy link to 5:37'})).toBeVisible();
  await expect(page.getByRole('region',{name:'Full transcript'})).toHaveText('Welcome taking a break Goodbye');
  await page.locator('#clip-url').fill('https://youtu.be/HtSuA80QTyo');
  await expect(page.locator('.finder')).toHaveCount(0);
  await expect(page.locator('.link-box [role=alert]')).toHaveCount(0);
});
