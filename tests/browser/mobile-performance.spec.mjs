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

test('mobile images use the selected theme and the guarantee remains readable', async ({ page }) => {
  for (const [path, theme] of [['/', 'light'], ['/ru/', 'dark']]) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(path);
    for (const selector of ['.hero-screenshot', '.demo-guide img', '.draft-picture']) {
      const image = page.locator(selector).first();
      await image.evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
      await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth > 0 && el.currentSrc))
        .toContain('/scaled/720/');
      const src = await image.evaluate(el => el.currentSrc);
      expect(src.includes('dark')).toBe(theme === 'dark');
      if (selector === '.demo-guide img') expect(src).toContain('/demo-guide' + path + 'choose-file');
    }
    const ratios = await page.locator('.pricing-card .guarantee').evaluateAll(labels => {
      function luminance(rgb) {
        const [r, g, b] = rgb.match(/\d+/g).map(Number).map(n => n / 255)
          .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      return labels.map(label => {
        const fg = luminance(getComputedStyle(label).color);
        const bg = luminance(getComputedStyle(label.closest('.pricing-card')).backgroundColor);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      });
    });
    expect(ratios).toHaveLength(3);
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  }
});

test('tool screenshots use small variants and follow live color scheme changes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/tools/speech-to-text/');
  const img = page.locator('img.video-guide-mobile').first();
  await img.evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  for (const theme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme: theme });
    const suffix = theme === 'dark' ? '.dark.webp' : '.webp';
    await expect.poll(() => img.evaluate(el => el.complete && el.naturalWidth > 0 && el.currentSrc))
      .toContain('/scaled/600/speech-to-text-guide/start.mobile' + suffix);
  }
});
