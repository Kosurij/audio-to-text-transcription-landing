import {computed, onMounted, onUnmounted, ref} from 'vue';
import {plans} from '../data/pricing';
import type {PaywallBootstrap, PaywallOffer} from '@monetize.software/sdk';

export const campaign = {
  id: '358',
  percent: 10,
  start: Date.parse('2026-12-22T00:00:00+03:00'),
  end: Date.parse('2027-01-01T00:00:00+03:00'),
};

export function inSaleWindow(now = Date.now()) {
  return now >= campaign.start && now < campaign.end;
}

// Only advertise the reviewed site-wide promotion. Don't extrapolate terms
// from other campaigns or a client-side countdown.
export function activeSale(offers: PaywallOffer[] | undefined, now = Date.now()) {
  const offer = offers?.length === 1 ? offers[0] : null;
  return inSaleWindow(now) && offer?.id === campaign.id &&
    offer.price_id === null && offer.discount_percent === campaign.percent &&
    Date.parse(offer.expires_at ?? '') === campaign.end;
}

export function salePrice(amount: number) {
  const cents = Math.round(amount * 100);
  return Math.round(cents * (100 - campaign.percent) / 100) / 100;
}

export function saleClock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const parts = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  return {days: Math.floor(seconds / 86400), time: parts.map(n => String(n).padStart(2, '0')).join(':')};
}

export const provider = {
  paywallId: import.meta.env.PUBLIC_MONETIZE_PAYWALL_ID || '860',
  apiOrigin: import.meta.env.PUBLIC_MONETIZE_API_ORIGIN || 'https://platform.audio-to-text-transcription.com',
};

const eligible = ref(false);
const remaining = ref(0);
let bootstrap: Promise<void> | undefined;
let users = 0;
let timer: ReturnType<typeof setInterval> | undefined;

function tick() {
  remaining.value = Math.max(0, campaign.end - Date.now());
  if (!remaining.value) stop();
}
function stop() {
  clearInterval(timer);
  timer = undefined;
  bootstrap = undefined;
  eligible.value = false;
}

export function acceptsSale(data: PaywallBootstrap) {
  return activeSale(data.offers) && data.settings.visibility?.visible === true &&
    plans.filter(plan => plan.monthlyPrice).every(plan =>
      (['month', 'year'] as const).every(period => data.prices.some(price =>
        price.interval === period && (price.interval_count ?? 1) === 1 &&
        price.currency.toUpperCase() === 'USD' &&
        price.amount === (period === 'year' ? plan.annualPrice : plan.monthlyPrice))));
}

async function loadSale() {
  try {
    const {BillingClient} = await import('@monetize.software/sdk/core');
    const billing = new BillingClient(provider);
    const data = await billing.bootstrap({force:true, signal:AbortSignal.timeout(6000)});
    if (!users || !acceptsSale(data)) return;
    eligible.value = true;
    tick();
    timer = setInterval(tick, 1000);
  } catch {
    // An unavailable promotion must not break the regular storefront.
  }
}

export function hideSale() {
  stop();
}

// The hero and pricing are separate Astro islands. Share one anonymous SDK
// request and clock. No checkout identity or payment UI until the buyer clicks.
export function useSeasonalSale() {
  // An island may hydrate after the hero has already loaded the offer.
  // Its first render must still match the static HTML.
  const mounted = ref(false);
  onMounted(() => {
    mounted.value = true;
    users++;
    if (inSaleWindow() && import.meta.env.PUBLIC_WEB_BILLING_ENABLED !== 'false') {
      bootstrap ??= loadSale();
    }
  });
  onUnmounted(() => { if (--users === 0) stop(); });
  return {
    active: computed(() => mounted.value && eligible.value && remaining.value > 0),
    clock: computed(() => saleClock(remaining.value)),
  };
}
