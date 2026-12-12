import { test, expect } from '@playwright/test';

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
const buyer = {id:'buyer', email:'buyer@example.com', is_anonymous:false};

// Use the real PaywallUI and AuthClient with an isolated provider and fresh browser context.
async function fixture(page, {signed=true, active=false, visible=true, failOnce=false, plans=catalog, prices=catalog} = {}) {
  const calls = [];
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
    calls.push({path:pathname,body:req.postDataJSON(),headers:req.headers()});
    const reply = json => route.fulfill({json,headers});
    if (pathname === '/transcribe/plan-prices') {
      if (failOnce) {
        failOnce = false;
        return route.fulfill({status:503,headers,json:{}});
      }
      return reply({plans});
    }
    const user = { ...buyer,has_active_subscription:active };
    if (pathname.endsWith('/bootstrap')) return reply({
      settings: {checkout_mode:'preauth', custom_domain:'platform.test',visibility:{visible}},
      prices, layout:null, user:signed ? user : null, offers:[],
    });
    if (pathname.endsWith('/user-state')) return reply(user);
    if (pathname.endsWith('/start-checkout')) return reply({
      sessionId:'session', userId:buyer.id, checkoutUrl:'https://checkout.test/payment',
    });
    if (pathname.endsWith('/auth/otp/send')) return reply({ok:true});
    if (pathname.endsWith('/auth/otp/verify') || pathname.endsWith('/auth/email/signin')) {
      signed = true;
      return reply({...session,expires_in:3600});
    }
    return reply({});
  });
  await page.goto('/#pricing');
  const section = page.locator('#pricing');
  await section.scrollIntoViewIfNeeded();
  await page.locator('astro-island:has(#pricing):not([ssr])').waitFor({state:'attached'});
  return {
    calls,section,
    pick: name => section.getByRole('button',{name:'Get '+name,exact:true}).click(),
    submits: () => calls.filter(c => c.path.endsWith('/start-checkout')),
  };
}

for (const [label,name] of offers) {
  for (const interval of ['month','year']) {
    test(label+' '+interval+' opens hosted payment directly for a signed-in buyer', async ({page}) => {
      const {section,pick,submits,calls} = await fixture(page);
      expect(calls).toHaveLength(0);
      await section.getByRole('button',{name:interval === 'month' ? 'Monthly' : 'Yearly'}).click();
      const popup = page.waitForEvent('popup',{timeout:8500});
      await pick(label);
      await expect(await popup).toHaveURL('https://checkout.test/payment');
      await expect(page).toHaveURL(/\/#pricing$/);
      expect(submits()).toHaveLength(1);
      const price = catalog.find(p => p.name === name && p.interval === interval);
      expect(submits()[0].body.priceId).toBe(Number(price.id));
      expect(submits()[0].body.ignoreActivePurchase).not.toBe(true);
      expect(submits()[0].headers['x-api-key']).toBeUndefined();
      expect(calls[0].headers['x-extension-version']).toBeUndefined();
    });
  }
}

test('Free keeps its installation attribution. A new customer sees the SDK login on the pricing page', async ({page}) => {
  const {section,pick,submits} = await fixture(page,{signed:false});
  await expect(section.getByRole('link',{name:'Add to Chrome'})).toHaveAttribute('href',/chromewebstore.*pricing_free/);
  await pick('Pro');
  await expect(page.locator('[data-paywall-host] input[type=email]').first()).toBeVisible();
  await expect(page).toHaveURL(/\/#pricing$/);
  expect(submits()).toHaveLength(0);

  const dialog = page.locator('[data-paywall-host]');
  await dialog.locator('input[type=email]').first().fill(buyer.email);
  await dialog.getByRole('textbox',{name:'Password'}).fill('example-password');
  const popup = page.waitForEvent('popup',{timeout:8500});
  await dialog.getByRole('button',{name:'Sign In',exact:true}).click();
  await expect(await popup).toHaveURL('https://checkout.test/payment');
  expect(submits()).toHaveLength(1);
  expect(submits()[0].body.priceId).toBe(Number(catalog[3].id));
});

test('dismissing sign-in allows a different period and plan', async ({page}) => {
  const {section,pick,submits} = await fixture(page,{signed:false});
  await pick('Pro');
  const dialog = page.locator('[data-paywall-host]');
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await section.getByRole('button',{name:'Monthly'}).click();
  await pick('Basic');
  await expect(dialog.locator('input[type=email]').first()).toBeVisible();
  expect(submits()).toHaveLength(0);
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
  ['existing subscriber',{active:true},'already have a subscription'],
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
