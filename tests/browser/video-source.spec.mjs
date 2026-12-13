import { test, expect } from '@playwright/test';

const sources = [
  ['instagram-transcript', 'Instagram'],
  ['tiktok-transcript', 'TikTok'],
  ['video-to-text', 'YouTube'],
];

for (const [slug, platform] of sources) {
  test(slug + ' switches sources without a blank frame or moving the article', async ({page}) => {
    await page.goto('/tools/' + slug + '/');
    const toggle = page.getByRole('group', {name:'Video source'});
    await toggle.waitFor();
    await page.waitForFunction(() => document.querySelector('.source')?.closest('astro-island')?.hasAttribute('ssr') === false);
    await page.evaluate(() => document.fonts.ready);
    // All controls needed on the first click must be ready even if the network stalls.
    await page.route('**/*', route => route.abort());
    for (const width of [1440, 320, 375, 420, 430, 768, 1920]) {
      await page.setViewportSize({width,height:900});
      const before = await page.locator('article').boundingBox();
      for (const useLink of [true, false]) {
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
