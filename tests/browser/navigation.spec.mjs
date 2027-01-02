import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
});

async function openPage(page, url = '/') {
  await page.goto(url);
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(page.locator('astro-island:not([ssr])').filter({ has: nav })).toBeVisible();
  return {
    nav,
    tools: nav.getByRole('button', { name: 'Tools' }),
    menu: nav.getByRole('button', { name: 'Toggle navigation' }),
    allTools: nav.getByRole('link', { name: 'All tools' }),
    pricing: nav.getByRole('link', { name: 'Pricing' }),
  };
}

test('desktop links stay centered between the brand and install button', async ({ page }) => {
  const { nav, tools } = await openPage(page, '/tools/');
  for (const width of [993, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 800 });
    const logo = await nav.getByRole('link', { name: 'Audio To Text Transcription' }).boundingBox();
    const first = await tools.boundingBox();
    const last = await nav.getByRole('link', { name: 'FAQ' }).boundingBox();
    const install = await nav.getByRole('link', { name: 'Add to Chrome' }).boundingBox();
    if (width >= 1440) {
      expect(logo.x).toBeCloseTo(40, 0);
      expect(width - install.x - install.width).toBeCloseTo(40, 0);
    }
    expect(logo.x + logo.width).toBeLessThan(first.x);
    expect(last.x + last.width).toBeLessThan(install.x);
    expect(Math.abs((first.x + last.x + last.width) / 2 - width / 2)).toBeLessThan(1);
  }
});

test('the directory uses the same groups, links and icons as the Tools menu', async ({ page }) => {
  const { nav, tools } = await openPage(page, '/tools/');
  await tools.click();
  const groups = nav.locator('#tool-links').getByRole('group');
  const directory = page.locator('main section');
  const names = ['Files & recording', 'Platforms & podcasts'];
  await expect(directory.locator('h2')).toHaveText(names);
  await expect(groups).toHaveCount(names.length);
  const entries = group => group.locator('a').evaluateAll(links => links.map(link => ({
    href: link.pathname,
    icon: link.querySelector('svg').innerHTML,
  })));
  for (const [index, name] of names.entries()) {
    await expect(groups.nth(index)).toHaveAccessibleName(name);
    expect(await entries(directory.nth(index))).toEqual(await entries(groups.nth(index)));
  }
  const first = directory.first();
  const last = directory.last();
  expect((await first.boundingBox()).y).toBe((await last.boundingBox()).y);
  await page.setViewportSize({ width: 320, height: 640 });
  const top = await first.boundingBox();
  expect((await last.boundingBox()).y).toBeGreaterThan(top.y + top.height);
  await first.getByText('Upload a video or paste a YouTube link', { exact: false }).click();
  await expect(page).toHaveURL(/\/tools\/video-to-text\/$/);
});

test('Tools supports keyboard navigation and outside dismissal', async ({ page }) => {
  const { nav, tools, menu, allTools, pricing } = await openPage(page, '/tools/');
  await expect(menu).toBeHidden();
  await expect(pricing).toBeVisible();
  await tools.press('Enter');
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link', { name: 'Video to Text' })).toBeFocused();
  await expect(allTools).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Escape');
  await expect(tools).toBeFocused();
  await expect(allTools).toBeHidden();
  await tools.click();
  await page.locator('main h1').click({ position: { x: 10, y: 10 } });
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
});

test.describe('compact navigation', () => {
  test.use({ viewport: { width: 320, height: 480 }, hasTouch: true, colorScheme: 'dark' });

  test('the active icon stays clear of the submenu from the first frame', async ({ page }) => {
    const { nav, menu, tools } = await openPage(page);
    await menu.tap();
    const fullWidth = (await tools.boundingBox()).width;
    for (const trigger of [tools, nav.locator('.language summary')]) {
      const overlap = await trigger.evaluate(async button => {
        button.click();
        await new Promise(resolve => requestAnimationFrame(resolve));
        const back = button.closest('nav').querySelector('.menu-back');
        return button.getBoundingClientRect().right - back.getBoundingClientRect().left;
      });
      expect.soft(overlap).toBeLessThanOrEqual(0);
      await nav.locator('.menu-back').tap();
      await expect.poll(async () => (await tools.boundingBox()).width).toBe(fullWidth);
    }
  });

  test('languages only scroll when the viewport limits the menu height', async ({ page }) => {
    const { nav, menu } = await openPage(page);
    await page.setViewportSize({ width: 425, height: 775 });
    await menu.tap();
    await nav.locator('.language summary').tap();
    const list = nav.locator('.language-list');
    const overflow = () => list.evaluate(el => el.scrollHeight - el.clientHeight);
    await expect.poll(overflow).toBe(0);

    await page.setViewportSize({ width: 320, height: 480 });
    await expect.poll(overflow).toBeGreaterThan(0);
    const last = list.getByRole('link').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
  });

  test('Tools and languages open beside the same column of navigation icons', async ({ page }) => {
    const { nav, menu, tools, pricing, allTools } = await openPage(page);
    const language = nav.locator('.language summary');
    const back = nav.getByRole('button', { name: 'Main', exact: true });
    await menu.tap();
    const fullWidth = (await pricing.boundingBox()).width;
    await tools.tap();
    await expect.poll(async () => (await pricing.boundingBox()).width).toBeLessThanOrEqual(48);
    const icon = await pricing.boundingBox();
    const toolLinks = nav.locator('#tool-links');
    await toolLinks.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const panel = await toolLinks.boundingBox();
    expect(panel.x).toBeGreaterThanOrEqual(icon.x + icon.width);
    expect(panel.x + panel.width).toBeLessThanOrEqual(320);
    const footer = await allTools.boundingBox();
    expect(panel.y + panel.height - footer.y - footer.height).toBeGreaterThanOrEqual(12);
    await nav.getByRole('link', { name: 'Podcast Transcript' }).scrollIntoViewIfNeeded();
    expect(await allTools.boundingBox()).toEqual(footer);
    expect(await pricing.boundingBox()).toEqual(icon);
    await language.tap();
    await expect(allTools).toBeHidden();
    await expect(nav.getByRole('link', { name: 'English' })).toBeVisible();
    await expect.poll(async () => (await nav.locator('.language-list').boundingBox()).x).toBe(panel.x);
    await back.tap();
    await expect(language).toBeFocused();
    await expect(back).toBeHidden();
    await expect.poll(async () => (await pricing.boundingBox()).width).toBe(fullWidth);
    await tools.tap();
    await expect(back).toBeVisible();
    await tools.tap();
    await expect(back).toBeHidden();
    await expect(pricing).toBeVisible();
  });

  test('the burger contains a scrollable Tools section and marks the active tool', async ({ page }) => {
    const { nav, tools, menu, allTools, pricing } = await openPage(page, '/tools/speech-to-text/');
    await expect(nav.getByRole('button')).toHaveCount(1);
    await expect(tools).toBeHidden();
    await menu.tap();
    await expect(tools).toHaveAttribute('aria-expanded', 'false');
    await expect(pricing).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Add to Chrome' })).toBeHidden();
    await tools.tap();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(nav.getByRole('link', { name: 'Speech to Text' })).toHaveAttribute('aria-current', 'page');
    await allTools.scrollIntoViewIfNeeded();
    await expect(allTools).toBeInViewport({ ratio: 1 });
    await menu.tap();
    await expect(allTools).toBeHidden();
    await expect(tools).toBeHidden();
    await menu.tap();
    await expect(allTools).toBeHidden();
    await expect(pricing).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(menu).toBeHidden();
    await expect(pricing).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(pricing).toBeHidden();
  });

  test('Escape collapses Tools before closing the burger', async ({ page }) => {
    const { menu, tools, allTools } = await openPage(page);
    await menu.press('Enter');
    await page.keyboard.press('Tab');
    await expect(tools).toBeFocused();
    await tools.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(allTools).toBeHidden();
    await expect(tools).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(tools).toBeHidden();
    await expect(menu).toBeFocused();
  });

  test('mobile pricing link opens the dedicated page and its FAQ stays below the sticky header', async ({ page }) => {
    const { menu, pricing, nav } = await openPage(page);
    await menu.tap();
    await pricing.tap();
    await expect(page).toHaveURL(/\/pricing\/$/);
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(pricing).toBeHidden();
    await expect(page.locator('#pricing h1')).toBeInViewport();
    await expect.poll(async () => (await page.locator('#pricing').boundingBox()).y).toBeLessThan(100);
    expect((await page.locator('#pricing h1').boundingBox()).y).toBeGreaterThan((await nav.boundingBox()).height);
    await page.locator('astro-island:not([ssr]) .menu-button').tap();
    await nav.getByRole('link', { name: 'FAQ' }).tap();
    await expect(page).toHaveURL(/\/pricing\/#faq$/);
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(async () => (await page.locator('#faq').boundingBox()).y).toBeLessThan(100);
    expect((await page.locator('#faq h2').boundingBox()).y).toBeGreaterThan((await nav.boundingBox()).height);
  });
});
