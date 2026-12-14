import { test, expect } from '@playwright/test';

test('the localized demo keeps its player visible and links to the localized uploader', async ({ page, baseURL }) => {
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  for (const locale of ['en', 'de', 'fr', 'pt', 'es', 'ru', 'ja', 'ko']) {
    const home = locale === 'en' ? '/' : '/' + locale + '/';
    await page.goto(home + 'demo/');
    const player = page.locator('main iframe');
    await expect(player).toHaveAttribute('src', /youtube\.com\/embed\/Jp9s63e7xqU/);
    await expect(page.locator('main .actions a').last()).toHaveAttribute('href', home + '#try-transcription');
    for (const width of [320, 390, 412, 768, 900, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const box = await player.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(Math.min(width - 32, 540));
      expect(box.height).toBeCloseTo(box.width * 9 / 16, 0);
      if (width <= 900) {
        expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
      } else {
        const steps = await page.locator('#steps').boundingBox();
        expect(box.x + box.width).toBeLessThan(steps.x);
      }
      expect(box.y).toBeLessThan(420);
      expect(await page.locator('main').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  }
});
