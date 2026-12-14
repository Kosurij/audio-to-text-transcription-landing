import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2, colorScheme: 'dark' });

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
});

test('feature videos load on demand and pause outside the viewport', async ({ page }) => {
  const media = [];
  page.on('request', request => {
    if (/\/videos\/|slides-review\.mp3/.test(request.url())) media.push(request.url());
  });
  await page.goto('/ru/');
  await expect(page.locator('button.hero-preview-btn')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(media).toEqual([]);

  const videos = page.locator('#features video');
  const first = videos.first();
  const show = video => video.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await show(first);
  await expect(first).toHaveAttribute('src', '/videos/feature-background.mp4');
  await expect.poll(() => first.evaluate(el => el.currentTime)).toBeGreaterThan(0);
  await expect(videos.nth(4)).not.toHaveAttribute('src', /.+/);
  await show(videos.nth(4));
  await expect(videos.nth(4)).toHaveAttribute('src', '/videos/feature-history.mp4');
  await expect(first).toHaveJSProperty('paused', true);
  await show(first);
  await expect(first).toHaveJSProperty('paused', false);
});

test('tool illustrations follow the theme and the reduced motion CTA uses only its poster', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tools/video-to-text/');
  const image = page.locator('img.video-guide-mobile').first();
  await expect(image).toHaveAttribute('src', /\.mobile\.dark\.webp$/);
  const dark = page.locator('.cta-video--dark');
  await dark.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(dark).toHaveAttribute('poster', /dark\.webp$/);
  await expect(dark).not.toHaveAttribute('src', /.+/);
  await expect(page.locator('.cta-video--light')).not.toHaveAttribute('poster', /.+/);
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await expect(image).toHaveAttribute('src', /\.mobile\.webp$/);
  await expect(page.locator('.cta-video--light')).toHaveAttribute('src', /light-compact\.mp4$/);
});
