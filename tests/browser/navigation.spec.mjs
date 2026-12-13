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
  for (const width of [993, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const logo = await nav.getByRole('link', { name: 'Audio To Text Transcription' }).boundingBox();
    const first = await tools.boundingBox();
    const last = await nav.getByRole('link', { name: 'FAQ' }).boundingBox();
    const install = await nav.getByRole('link', { name: 'Add to Chrome' }).boundingBox();
    expect(logo.x + logo.width).toBeLessThan(first.x);
    expect(last.x + last.width).toBeLessThan(install.x);
    expect(Math.abs((first.x + last.x + last.width) / 2 - width / 2)).toBeLessThan(1);
  }
});

test('Tools matches the directory and supports keyboard navigation and outside dismissal', async ({ page }) => {
  const { nav, tools, menu, allTools, pricing } = await openPage(page, '/tools/');
  await expect(menu).toBeHidden();
  await expect(pricing).toBeVisible();
  await tools.press('Enter');
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link', { name: 'Video to Text' })).toBeFocused();
  await expect(allTools).toHaveAttribute('aria-current', 'page');
  const hrefs = links => links.evaluateAll(items => items.map(item => item.pathname).sort());
  const directory = await hrefs(page.locator('main a[href^="/tools/"]'));
  expect(await hrefs(nav.locator('a[href^="/tools/"]'))).toEqual(['/tools/', ...directory]);
  await page.keyboard.press('Escape');
  await expect(tools).toBeFocused();
  await expect(allTools).toBeHidden();
  await tools.click();
  await page.locator('main h1').click({ position: { x: 10, y: 10 } });
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
});

test.describe('compact navigation', () => {
  test.use({ viewport: { width: 320, height: 480 }, hasTouch: true, colorScheme: 'dark' });

  test('the burger contains a scrollable Tools section and marks the active tool', async ({ page }) => {
    const { nav, tools, menu, allTools, pricing } = await openPage(page, '/tools/speech-to-text/');
    await expect(nav.getByRole('button')).toHaveCount(1);
    await expect(tools).toBeHidden();
    await menu.tap();
    await expect(tools).toHaveAttribute('aria-expanded', 'false');
    await expect(pricing).toBeVisible();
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

  test('following a section link closes the menu and leaves the target visible', async ({ page }) => {
    const { menu, pricing, nav } = await openPage(page);
    await menu.tap();
    await pricing.tap();
    await expect(page).toHaveURL(/\/#pricing$/);
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(pricing).toBeHidden();
    await expect(page.locator('#pricing h2')).toBeInViewport();
    await expect.poll(async () => (await page.locator('#pricing').boundingBox()).y).toBeLessThan(100);
    expect((await page.locator('#pricing h2').boundingBox()).y).toBeGreaterThan((await nav.boundingBox()).height);
  });
});
