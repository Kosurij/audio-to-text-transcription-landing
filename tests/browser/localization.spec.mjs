import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
});

test('Russian menus link to the same tool in English and back', async ({ page }) => {
  await page.goto('/ru/');
  const nav = page.getByRole('navigation', { name: 'Основное меню' });
  await expect(page.locator('astro-island:not([ssr])').filter({ has: nav })).toBeVisible();
  for (const width of [993, 1024, 1153, 1249, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const items = await nav.locator('.branding, .tools-button, .page-links a, .language summary, .navbar-cta')
      .evaluateAll(links => links.map(link => link.getBoundingClientRect()));
    for (let i = 1; i < items.length; i++) {
      expect.soft(items[i - 1].right, `item ${i} at ${width}px`).toBeLessThan(items[i].left);
    }
  }
  await nav.getByRole('button', { name: 'Инструменты' }).click();
  await nav.getByRole('link', { name: 'MP4 в текст' }).click();
  await expect(page).toHaveURL(/\/ru\/tools\/mp4-to-text\/$/);
  await nav.locator('summary').click();
  await nav.getByRole('link', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/(?<!\/ru)\/tools\/mp4-to-text\/$/);
  await page.locator('.language summary').click();
  await page.getByRole('link', { name: 'Русский' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Как перевести MP4 в текст');
});

test('Russian demo validation and billing controls stay translated after hydration', async ({ page }) => {
  await page.goto('/ru/');
  const demo = page.locator('astro-island:not([ssr]) #try-transcription');
  await demo.locator('input[type=file]').setInputFiles({
    name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from('text'),
  });
  await expect(demo.getByRole('alert')).toContainText('формат');
  const pricing = page.locator('#pricing');
  await pricing.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:not([ssr]) #pricing')).toBeVisible();
  await pricing.getByRole('button', { name: 'Месяц' }).click();
  await expect(pricing.getByText('Ежемесячная оплата')).toHaveCount(3);
  await pricing.getByRole('button', { name: 'Год' }).click();
  await expect(pricing.getByText('при оплате за год')).toHaveCount(3);
});

test('localized pricing keeps the cards readable and the right language on small phones', async ({page}) => {
  await page.setViewportSize({width:320, height:640});
  for (const locale of ['en', 'ru', 'de', 'es', 'fr', 'pt', 'ja', 'ko']) {
    const prefix = locale === 'en' ? '' : '/' + locale;
    await page.goto(prefix + '/pricing/');
    await expect(page.locator('astro-island:not([ssr]) #pricing')).toBeVisible();
    await expect(page.locator('.navbar .page-links [aria-current]')).toHaveAttribute('href', prefix + '/pricing/');
    await expect(page.locator('#pricing .pricing-card')).toHaveCount(4);
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.locator('h1, .pricing-card, .billing-control, .faq-question').evaluateAll(elements =>
      elements.filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1)
        .map(el => el.textContent.slice(0, 50)));
    expect.soft(overflow, locale).toEqual([]);
    await page.locator('#pricing .billing-control button').first().click();
    await expect(page.locator('#pricing .billing-control')).toHaveAttribute('data-interval', 'month');
  }
});

test('Russian titles and navigation fit on small phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/ru/');
  const nav = page.getByRole('navigation', { name: 'Основное меню' });
  await expect(page.locator('astro-island:not([ssr])').filter({ has: nav })).toBeVisible();
  const checkWidth = async () => {
    await page.evaluate(() => document.fonts.ready);
    const widths = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      ...Array.from(document.querySelectorAll('h1'), h => h.scrollWidth + h.getBoundingClientRect().left),
    ]);
    expect.soft(Math.max(...widths), page.url()).toBeLessThanOrEqual(321);
  };
  await checkWidth();
  await nav.getByRole('button', { name: /закрыть меню/ }).click();
  await nav.getByRole('button', { name: 'Инструменты' }).click();
  await nav.getByRole('link', { name: 'Все инструменты' }).click();
  await expect(page).toHaveURL(/\/ru\/tools\/$/);
  await checkWidth();
  const tools = await page.locator('main .directory a').evaluateAll(links => links.map(link => link.pathname));
  expect(tools).toHaveLength(8);
  for (const path of [...tools, '/ru/legal/privacy/', '/ru/company/contact/']) {
    await page.goto(path);
    await checkWidth();
  }
});

test('all translations fit the desktop bar and switch the current tool with the keyboard', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => {
    if (/hydration.*mismatch/i.test(msg.text())) pageErrors.push(msg.text());
  });
  await page.goto('/tools/video-to-text/');
  for (const locale of ['de', 'fr', 'es', 'pt', 'ja', 'ko', 'ru', 'en']) {
    await page.setViewportSize({ width: 1920, height: 900 });
    const picker = page.locator('astro-island:not([ssr]) .language summary');
    await expect(picker).toBeVisible();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
    await picker.press('Enter');
    await expect(page.locator('.language-list')).toBeVisible();
    const tag = locale === 'pt' ? 'pt-PT' : locale;
    await page.locator(`.language-list a[lang="${tag}"]`).press('Enter');
    const prefix = locale === 'en' ? '' : '/' + locale;
    await expect(page).toHaveURL(new URL(prefix + '/tools/video-to-text/', page.url()).href);
    await expect(page.locator('html')).toHaveAttribute('lang', tag);
    await expect(picker).toHaveText(locale.toUpperCase());
    await expect(page.locator('astro-island:not([ssr]) #clip-url')).toBeVisible();
    for (const width of [1920, 1440, 1280, 1249, 1153, 1024, 993]) {
      await page.setViewportSize({ width, height: 900 });
      const items = await page.locator('.navbar .branding, .tools-button, .page-links a, .language summary, .navbar-cta')
        .evaluateAll(links => links.map(link => link.getBoundingClientRect()));
      const gaps = items.slice(1).map((item, index) => item.left - items[index].right);
      expect.soft(Math.min(...gaps), `${locale} at ${width}px`).toBeGreaterThan(0);
    }
    await page.setViewportSize({ width: 320, height: 640 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect.soft(overflow, locale).toBeLessThanOrEqual(1);
  }
  expect(pageErrors).toEqual([]);
});

test('legacy checkout and payment return use localized labels with the provider mocked', async ({ page }) => {
  await page.route('https://cdn.paddle.com/**', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'window.Paddle = {Initialize() {}, Checkout: {open(options) { document.body.textContent = options.settings.locale; }}}',
  }));
  await page.goto('/checkout.html?lang=de&_r=1');
  await expect(page).toHaveTitle('Zahlung');
  await expect(page.locator('body')).toHaveText('de');
  await page.goto('/payment-success.html?lang=ru');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.getByRole('link', { name: 'Добавить в Chrome' })).toHaveAttribute('href', /hl=ru/);
});
