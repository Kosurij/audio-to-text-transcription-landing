import { test, expect } from '@playwright/test';

async function annualProOffer(page) {
  const script = await page.locator('script[type="application/ld+json"]').textContent();
  const app = JSON.parse(script)['@graph'].find(node => node['@type'] === 'SoftwareApplication');
  return app.offers.find(offer => offer.name === 'Pro — yearly');
}

const offers = [
  ['Basic', 'starter', 2400, 6.99, 74.99],
  ['Pro', 'pro', 7200, 12.99, 119.99],
  ['Max', 'max', 14000, 19.99, 189.99],
];
const catalog = offers.flatMap(([, name, minutes, month, year], i) =>
  ['month', 'year'].map((interval, j) => ({
    id: String(8000 + i * 2 + j), name, minutes, interval, interval_count: 1,
    amount: j ? year : month, currency: 'USD',
  })),
);
const day = 86_400_000;
const today = Math.floor(Date.now() / day) * day;
const date = days => new Date(today + days * day).toISOString();
const winter = {offerId:'358',theme:'new-year',percent:10,
  startsAt:date(-1),endsAt:date(8).slice(0,10)+'T00:00:00+03:00'};
const spring = {offerId:'701',theme:'sale',percent:20,
  startsAt:date(-1),endsAt:date(6)};
const buyer = {id:'buyer', email:'buyer@example.com', is_anonymous:false};

test('default Monetize success path leads to extension instructions without trusting the return fragment', async ({page}) => {
  await page.goto('/paywall/912/checkout/success#paywall_status=paid&paywall_price_id=1');
  await expect(page.getByRole('link', {name:'Add to Chrome'})).toBeVisible();
  await expect(page.locator('body')).toContainText('sign in to the Chrome extension');
  await expect(page.locator('body')).toContainText('Google with that same address');
  await expect(page.locator('body')).toContainText('check your inbox for a link');
  await expect(page.locator('body')).toContainText('Forgot password?');
  await expect(page.locator('body')).not.toContainText('Payment received');
  await expect(page).not.toHaveURL(/paywall_status/);
});

// Use the real PaywallUI with an isolated provider and fresh browser context.
async function fixture(page, {signed=false, active=false, visible=true, failOnce=false, plans=catalog, prices=catalog, sale=false,
  campaign=sale ? winter : null, checkoutCampaign=campaign, providerCampaign=campaign,
  metadataError=false, now=date(0.5), path='/#pricing'} = {}) {
  await page.clock.setFixedTime(new Date(now));
  const calls = [];
  const requests = [];
  const session = {access_token:'test',refresh_token:'mock',expires_at:Date.now()+3600000,user:buyer};
  if (signed) await page.addInitScript(value => {
    localStorage.setItem('pw-912-auth-v1', JSON.stringify(value));
  }, session);
  await page.context().route('https://**/*', async route => {
    const req = route.request();
    const {hostname, pathname} = new URL(req.url());
    if (hostname === 'checkout.test') return route.fulfill({ contentType:'text/html', body:'Test payment' });
    if (!['platform.test','billing.test'].includes(hostname)) return route.abort();
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4323',
      'Access-Control-Allow-Headers': req.headers()['access-control-request-headers'] || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({status:204, headers});
    if (pathname === '/transcribe/promotion') {
      requests.push(pathname);
      return route.fulfill({ status: metadataError ? 404 : 200, headers, json:{promotion:campaign} });
    }
    calls.push({path:pathname,body:req.postDataJSON(),headers:req.headers()});
    const reply = json => route.fulfill({json,headers});
    if (pathname === '/transcribe/plan-prices') {
      if (failOnce) {
        failOnce = false;
        return route.fulfill({status:503,headers,json:{}});
      }
      return reply({plans,promotion:checkoutCampaign});
    }
    const user = { ...buyer,has_active_subscription:active };
    if (pathname.endsWith('/bootstrap')) return reply({
      settings: {checkout_mode:'preauth', custom_domain:'platform.test',visibility:{visible}},
      prices, layout:null, user:null, offers:providerCampaign
        ? [{id:providerCampaign.offerId,price_id:null,discount_percent:providerCampaign.percent,expires_at:providerCampaign.endsAt}] : [],
    });
    if (pathname.endsWith('/user-state')) return reply({...user,has_active_subscription:active && req.headers()['x-user-email']===buyer.email});
    if (pathname.endsWith('/start-checkout') && active && req.postDataJSON().email === buyer.email) {
      return route.fulfill({ status:409, headers, json:{hasActivePurchase:true} });
    }
    if (pathname.endsWith('/start-checkout')) return reply({
      sessionId:'session', userId:buyer.id, checkoutUrl:'https://checkout.test/payment',
    });
    return reply({});
  });
  await page.goto(path);
  const section = page.locator('#pricing');
  await expect(section).toBeVisible();
  await page.locator('astro-island:has(#pricing):not([ssr])').waitFor({state:'attached'});
  expect(requests).toEqual(['/transcribe/promotion']);
  expect(calls).toEqual([]);
  return {
    calls,section,
    pick: async (name,email=buyer.email) => {
      await section.getByRole('button',{name:'Get '+name,exact:true}).click();
      const dialog=page.getByRole('dialog',{name:new RegExp(name)});
      await expect(dialog).toBeVisible();
      await dialog.getByLabel('Email',{exact:true}).fill(email);
      await dialog.getByRole('button',{name:'Continue to payment'}).click();
    },
    submits: () => calls.filter(c => c.path.endsWith('/start-checkout')),
  };
}

for (const [label,name] of offers) {
  for (const interval of ['month','year']) {
    test(label+' '+interval+' opens hosted payment with email only', async ({page}) => {
      const {section,pick,submits,calls} = await fixture(page);
      expect(calls).toEqual([]);
      await section.getByRole('button',{name:interval === 'month' ? 'Monthly' : 'Yearly'}).click();
      const popup = page.waitForEvent('popup',{timeout:8500});
      await pick(label);
      await expect(await popup).toHaveURL('https://checkout.test/payment');
      await expect(page).toHaveURL(/\/#pricing$/);
      expect(submits()).toHaveLength(1);
      const price = catalog.find(p => p.name === name && p.interval === interval);
      expect(submits()[0].body.priceId).toBe(Number(price.id));
      expect(submits()[0].body.email).toBe(buyer.email);
      expect(submits()[0].headers.authorization).toBeUndefined();
      expect(calls.some(c=>c.path.includes('/auth/'))).toBe(false);
      expect(submits()[0].body.ignoreActivePurchase).not.toBe(true);
      expect(submits()[0].headers['x-api-key']).toBeUndefined();
      expect(calls[0].headers['x-extension-version']).toBeUndefined();
    });
  }
}

test('dedicated pricing page applies one offer to the catalog, FAQ and hosted checkout', async ({page}) => {
  const {section, pick, submits} = await fixture(page, {path:'/pricing/', sale:true});
  await expect(page.getByRole('heading', {level:1})).toHaveText('Pricing');
  await expect(section.locator('.plan-charge')).toContainText(['No payment', '$67.49', '$107.99', '$170.99']);
  await expect(page.locator('#faq')).toContainText('$107.99');
  await expect.poll(async () => {
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    const catalog = data['@graph'].find(item => item['@type'] === 'OfferCatalog');
    return catalog.itemListElement.find(offer => offer.name === 'Pro — yearly');
  }).toMatchObject({price:'107.99', validThrough:winter.endsAt, priceSpecification:{price:'107.99'}});
  await section.getByRole('button', {name:'Monthly'}).click();
  await expect(section.locator('.plan-price')).toContainText(['$0','$6.29','$11.69','$17.99']);
  const popup = page.waitForEvent('popup');
  await pick('Pro');
  await expect(await popup).toHaveURL('https://checkout.test/payment');
  expect(submits()[0].body).toMatchObject({offerId:winter.offerId, priceId:8002});
});

test('pricing cards have equal borders and shadows, with aligned buttons and only Free outlined', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  const {section} = await fixture(page);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1512, 1101, 768, 390]) {
    await page.setViewportSize({width, height:900});
    for (const name of ['Monthly', 'Yearly']) {
      await section.getByRole('button', {name}).click();
      await expect(section.locator('.plan-limit').first()).toHaveText('60 minutes per week');
      await expect(section.locator('.pricing-card .benefit-list li:first-child')).toHaveText([
        /Balanced and High Accuracy/, /Live transcription/, /Live transcription/, /Live transcription/,
      ]);
      await expect(section.locator('.pricing-card').filter({ hasText: 'Cloud sync' }).locator('.plan-name'))
        .toHaveText(['Basic', 'Pro', 'Max']);
      const cards = await section.locator('.pricing-card').evaluateAll(items => items.map(card => {
        const button = card.querySelector('.plan-button');
        const style = getComputedStyle(card);
        const {top, height} = button.getBoundingClientRect();
        return {
          border: style.borderTop, shadow: style.boxShadow,
          row: card.getBoundingClientRect().top, top, height,
          divider: card.querySelector('.plan-divider').getBoundingClientRect().top,
          background: getComputedStyle(button).backgroundImage,
        };
      }));
      expect(cards).toHaveLength(4);
      for (const card of cards) {
        expect(card.border).toBe(cards[0].border);
        expect(card.shadow).toBe(cards[0].shadow);
        const first = cards.find(other => other.row === card.row);
        expect([card.top, card.height, card.divider]).toEqual([first.top, first.height, first.divider]);
      }
      expect(cards[0].background).toBe('none');
      expect(cards[2].background).toContain('linear-gradient');
      expect(cards.slice(1).every(card => card.background === cards[2].background)).toBe(true);
    }
  }
});

test('Free keeps installation attribution and a stale login cannot replace the entered email', async ({page}) => {
  const {section,pick,submits,calls} = await fixture(page,{signed:true});
  await expect(section.getByRole('link',{name:'Add to Chrome'})).toHaveAttribute('href',/chromewebstore.*pricing_free/);
  const popup = page.waitForEvent('popup',{timeout:8500});
  await pick('Pro','other@example.com');
  await expect(await popup).toHaveURL('https://checkout.test/payment');
  expect(submits()[0].body.email).toBe('other@example.com');
  expect(submits()[0].body.userMeta).toBeUndefined();
  expect(calls.some(c=>c.headers.authorization || c.path.includes('/auth/'))).toBe(false);
});

test('email dialog validates locally, shows full price and closes on Escape without a checkout request', async ({page}) => {
  await page.setViewportSize({width:390,height:720});
  const {section,calls} = await fixture(page);
  await section.getByRole('button',{name:'Get Pro'}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toContainText('$119.99');
  await expect(dialog.locator('input')).toHaveCount(1);
  const email=dialog.getByLabel('Email',{exact:true});
  await expect(email).toBeFocused();
  await email.fill('bad');
  await email.press('Enter');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(el=>el.scrollWidth <= el.clientWidth && el.clientWidth <= innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await section.getByRole('button',{name:'Monthly'}).click();
  await section.getByRole('button',{name:'Get Basic'}).click();
  await expect(dialog).toContainText('$6.99');
  await expect(email).toHaveValue('');
  await dialog.getByRole('button',{name:'Cancel'}).click();
  expect(calls).toEqual([]);
});

test('existing subscription is restored without a payment popup and another email can buy', async ({page}) => {
  const {section,pick,submits,calls} = await fixture(page,{active:true});
  await pick('Pro');
  await expect(section.getByRole('status')).toContainText('already have a subscription');
  expect(page.context().pages()).toHaveLength(1);
  expect(submits()).toHaveLength(1);
  expect(submits()[0].body.ignoreActivePurchase).not.toBe(true);
  expect(calls.some(c=>c.path.includes('/auth/'))).toBe(false);
  const popup=page.waitForEvent('popup',{timeout:8500});
  await pick('Basic','another@example.com');
  await expect(await popup).toHaveURL('https://checkout.test/payment');
  expect(submits().at(-1).body.email).toBe('another@example.com');
});

test('temporary catalog error lets the customer retry without a duplicate checkout', async ({page}) => {
  const {pick,submits,section} = await fixture(page,{failOnce:true});
  await pick('Pro');
  await expect(section.getByRole('status')).toContainText('try again');
  expect(submits()).toHaveLength(0);
  await pick('Pro');
  await expect.poll(()=>submits().length).toBe(1);
});

for (const [scenario,options,notice] of [
  ['Monetize targeting',{visible:false},'unavailable in your region'],
  ['no annual price',{plans:catalog.filter(p=>p.interval==='month')},'offer is unavailable'],
  ['conflicting price IDs',{plans:[...catalog,catalog[3]]},'offer is unavailable'],
  ['changed provider amount',{prices:catalog.map(p=>({...p,amount:42}))},'offer has changed'],
]) {
  test(scenario+' prevents a new payment', async ({page}) => {
    const {pick,submits,section} = await fixture(page,options);
    await pick('Pro');
    await expect(section.getByRole('status')).toContainText(notice);
    expect(submits()).toHaveLength(0);
    await expect(section.getByRole('button',{name:'Get Pro'})).toBeEnabled();
  });
}

test('sale shows a timer, actual annual charge, monthly comparison and offer in checkout', async ({page}) => {
  const mismatches = [];
  page.on('console', message => {
    if (/hydration.*mismatch/i.test(message.text())) mismatches.push(message.text());
  });
  const {section, submits} = await fixture(page, {sale:true});
  const banner = page.locator('a[href="#pricing"]').filter({hasText:'New Year Sale'});
  await expect(banner).toContainText('−10%');
  await expect(page.locator('#faq')).toContainText('$107.99');
  await expect.poll(() => annualProOffer(page)).toMatchObject({
    price:'107.99', validThrough:winter.endsAt, description:expect.stringMatching(/live transcription.*cloud sync/i),
  });
  await expect(banner.getByRole('timer')).toContainText('09:00:00');
  expect(mismatches).toEqual([]);
  await expect(section.locator('s.previous')).toHaveText(['$6.25','$10.00','$15.83']);
  await expect(section.locator('.plan-charge')).toContainText(['No payment', '$67.49', '$107.99', '$170.99']);
  await expect(section.locator('.plan-price')).toContainText(['$0','$5.62','$9.00','$14.25']);
  await section.getByRole('button',{name:'Monthly'}).click();
  await expect(section.locator('s.previous')).toHaveText(['$6.99','$12.99','$19.99']);
  await expect(section.locator('.plan-price')).toContainText(['$0','$6.29','$11.69','$17.99']);
  await section.getByRole('button',{name:'Get Pro'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('$11.69');
  await expect(dialog).toContainText('renewal');
  await dialog.getByLabel('Email',{exact:true}).fill(buyer.email);
  await dialog.getByRole('button',{name:'Continue to payment'}).click();
  await expect.poll(()=>submits()[0]?.body.offerId).toBe('358');
});

test('removed promotion stops checkout and reverts prices', async ({page}) => {
  const {section,pick,submits} = await fixture(page,{sale:true,providerCampaign:null});
  await expect(section.locator('s.previous')).toHaveCount(3);
  await pick('Pro');
  await expect(section.getByRole('status')).toContainText('offer has changed');
  await expect(section.locator('s.previous')).toHaveCount(0);
  await expect(page.locator('#faq')).toContainText('$119.99', { useInnerText:false });
  await expect.poll(() => annualProOffer(page)).toMatchObject({ price:'119.99' });
  expect(await annualProOffer(page)).not.toHaveProperty('validThrough');
  expect(submits()).toHaveLength(0);
});

test('the sale ends at midnight in Moscow even with a payment dialog open', async ({page}) => {
  const {section,submits} = await fixture(page,{sale:true});
  await expect(section.locator('s.previous')).toHaveCount(3);
  await section.getByRole('button',{name:'Get Pro'}).click();
  await expect(page.getByRole('dialog')).toContainText('$107.99');
  const faq = page.locator('#faq details').filter({ hasText:'Basic costs' });
  await expect(faq).toContainText('$107.99');
  await page.clock.setFixedTime(new Date(winter.endsAt));
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(section.locator('s.previous')).toHaveCount(0);
  await expect(section.locator('.plan-charge').nth(2)).toContainText('$119.99');
  await faq.locator('summary').click();
  await expect(faq.locator('p')).toBeVisible();
  await expect(faq).toContainText('$119.99');
  await expect.poll(() => annualProOffer(page)).toMatchObject({ price:'119.99' });
  expect(await annualProOffer(page)).not.toHaveProperty('validThrough');
  expect(submits()).toHaveLength(0);
});

for (const [url, reducedMotion, target] of [
  ['/', 'no-preference', 'hero'],
  ['/#pricing', 'no-preference', 'pricing'],
  ['/#faq', 'no-preference', null],
  ['/', 'reduce', null],
]) {
  test(`sale flash on ${url} with motion ${reducedMotion} runs only at the entry banner`, async ({page}) => {
    await page.emulateMedia({reducedMotion});
    await page.route('https://**/*', route => route.request().url().endsWith('/transcribe/promotion')
      ? route.fulfill({ json:{promotion:winter} }) : route.abort());
    await page.addInitScript(() => {
      window.flashes = [];
      new MutationObserver(records => {
        for (const {addedNodes} of records) for (const node of addedNodes) {
          if (!node.matches?.('.sale canvas')) continue;
          const banner = node.closest('.sale');
          const rect = banner.getBoundingClientRect();
          window.flashes.push(rect.bottom <= innerHeight && rect.top >= 0
            ? (banner.closest('#pricing') ? 'pricing' : 'hero') : 'offscreen');
        }
      }).observe(document, {childList:true, subtree:true});
    });
    await page.goto(url);
    await expect(page.locator('.sale time')).toHaveCount(2);
    const flashes = () => page.evaluate(() => window.flashes);
    if (target) await expect.poll(flashes).toEqual([target]);
    await expect(page.locator('.sale canvas')).toHaveCount(0);
    if (url === '/') await page.locator('.hero-offer a').click();
    for (const selector of ['#pricing', '.hero-offer', '#pricing']) {
      await page.locator(selector).evaluate(el => el.scrollIntoView({behavior:'instant', block:'center'}));
      await expect(page.locator(selector + ' .sale strong')).toHaveCSS('opacity', '1');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    expect(await flashes()).toEqual(target ? [target] : []);
  });
}

for (const width of [1366, 390]) {
  test('scrolling to pricing keeps the billing controls and cards in place at ' + width, async ({page}) => {
    await page.setViewportSize({width, height:844});
    await page.route('https://**/*', route => route.request().url().endsWith('/transcribe/promotion')
      ? route.fulfill({ json:{promotion:winter} }) : route.abort());
    await page.goto('/');
    await expect(page.locator('.hero-offer [role=timer]')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const pricing = page.locator('#pricing');
    await expect(pricing).not.toBeInViewport();
    const offsets = () => pricing.evaluate(section => {
      const top = section.getBoundingClientRect().top;
      return ['.billing-control', '.pricing-grid'].map(selector =>
        Math.round(section.querySelector(selector).getBoundingClientRect().top - top));
    });
    const before = await offsets();
    await pricing.evaluate(section => section.scrollIntoView({behavior:'instant'}));
    await expect(pricing.getByRole('timer')).toBeInViewport();
    expect(await offsets()).toEqual(before);
  });
}

test('first screen links to sale pricing on mobile and dismisses independently', async ({page}) => {
  await page.setViewportSize({width:320,height:740});
  const {section} = await fixture(page,{sale:true});
  const banner = page.locator('a[href="#pricing"]').filter({hasText:'New Year Sale'});
  await expect(banner).toBeVisible();
  await expect(banner).not.toContainText(/Pricing|↓/);
  await banner.click();
  await expect(section).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('button',{name:'Close offer'}).click();
  await expect(banner).toBeHidden();
  await expect(section.getByRole('timer')).toBeVisible();
});

test('the same build renders a new generic promotion and checks out with its new ID', async ({page}) => {
  const {section,pick,submits,calls} = await fixture(page,{campaign:spring});
  const banner = page.locator('a[href="#pricing"]').filter({hasText:'Special offer'});
  await expect(banner).toContainText('−20%');
  await expect(banner.getByRole('timer')).toContainText('12:00:00');
  await expect(section.locator('.plan-charge').nth(2)).toContainText('$95.99');
  expect(calls).toEqual([]);
  await pick('Pro');
  await expect.poll(()=>submits()[0]?.body.offerId).toBe('701');
});

for (const [label,options] of [
  ['disabled', {campaign:null,providerCampaign:winter}],
  ['old backend', {metadataError:true}],
  ['invalid', {campaign:{...winter,percent:101}}],
  ['future', {campaign:{...spring,startsAt:date(1)}}],
  ['expired', {campaign:{...winter,endsAt:date(0)}}],
]) {
  test(label+' promotion keeps ordinary prices without loading the payment SDK', async ({page}) => {
    const {section,calls} = await fixture(page,{sale:true,...options});
    await expect(section.locator('.plan-charge').nth(2)).toContainText('$119.99');
    await expect(page.getByRole('timer')).toHaveCount(0);
    expect(calls).toEqual([]);
  });
}

test('mismatched provider discount blocks payment and removes the public campaign', async ({page}) => {
  const {section,pick,submits} = await fixture(page,{sale:true,providerCampaign:{...winter,percent:15}});
  await expect(section.locator('s.previous')).toHaveCount(3);
  await pick('Pro');
  await expect(section.getByRole('status')).toContainText('offer has changed');
  expect(submits()).toHaveLength(0);
  await expect(section.locator('s.previous')).toHaveCount(0);
  await expect(page.getByRole('timer')).toHaveCount(0);
});

for (const checkoutCampaign of [null, {...winter,percent:25}, {...winter,offerId:'804'}]) {
  test('backend change blocks a stale payment '+JSON.stringify(checkoutCampaign), async ({page}) => {
    const {section,pick,submits} = await fixture(page,{sale:true,checkoutCampaign});
    await expect(section.locator('s.previous')).toHaveCount(3);
    await pick('Pro');
    await expect(section.getByRole('status')).toContainText('offer has changed');
    await expect(page.getByRole('timer')).toHaveCount(0);
    expect(submits()).toHaveLength(0);
  });
}
