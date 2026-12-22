import {computed, onMounted, onUnmounted, ref} from 'vue';
import {plans} from '../data/pricing';
import type {PaywallBootstrap} from '@monetize.software/sdk';

export const billingApi = (import.meta.env.PUBLIC_BILLING_API_URL || 'https://api.audio-to-text-transcription.com').replace(/\/$/, '');
export const provider = {
  paywallId: import.meta.env.PUBLIC_MONETIZE_PAYWALL_ID || '860',
  apiOrigin: import.meta.env.PUBLIC_MONETIZE_API_ORIGIN || 'https://platform.audio-to-text-transcription.com',
};

export interface Promotion {
  offerId: string;
  theme: 'new-year' | 'sale';
  percent: number;
  startsAt: string;
  endsAt: string;
}

export function currentPromotion(value: unknown, now = Date.now()): Promotion | undefined {
  if (!value || typeof value !== 'object') return;
  const {offerId, theme, percent, startsAt, endsAt} = value as Partial<Promotion>;
  if (typeof offerId !== 'string' || !/^[1-9]\d*$/.test(offerId) ||
      (theme !== 'new-year' && theme !== 'sale') ||
      typeof percent !== 'number' || !Number.isInteger(percent) || percent < 1 || percent > 99 ||
      typeof startsAt !== 'string' || typeof endsAt !== 'string' ||
      !(Date.parse(startsAt) <= now && now < Date.parse(endsAt))) return;
  return {offerId, theme, percent, startsAt, endsAt};
}

export function salePrice(amount: number, promotion?: Promotion) {
  if (!promotion) return amount;
  const cents = Math.round(amount * 100);
  return Math.round(cents * (100 - promotion.percent) / 100) / 100;
}

export function saleClock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const parts = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  return {days: Math.floor(seconds / 86400), time: parts.map(n => String(n).padStart(2, '0')).join(':')};
}

// Only advertise fixed-expiry, paywall-wide offers verified for this visitor.
export function acceptsSale(data: PaywallBootstrap, promotion: Promotion) {
  const offer = data.offers?.length === 1 ? data.offers[0] : null;
  return !!currentPromotion(promotion) && offer?.id === promotion.offerId &&
    offer.price_id === null && offer.discount_percent === promotion.percent &&
    Date.parse(offer.expires_at ?? '') === Date.parse(promotion.endsAt) &&
    data.settings.visibility?.visible === true &&
    plans.filter(plan => plan.monthlyPrice).every(plan =>
      (['month', 'year'] as const).every(period => data.prices.some(price =>
        price.interval === period && (price.interval_count ?? 1) === 1 &&
        !price.local && price.currency.toUpperCase() === 'USD' &&
        price.amount === (period === 'year' ? plan.annualPrice : plan.monthlyPrice))));
}

const campaign = ref<Promotion>();
const remaining = ref(0);
let request: AbortController | undefined;
let users = 0;
let timer: ReturnType<typeof setInterval> | undefined;

export function hideSale() {
  clearInterval(timer);
  timer = undefined;
  campaign.value = undefined;
  remaining.value = 0;
}

async function loadSale(lifetime: AbortSignal) {
  try {
    const signal = AbortSignal.any([lifetime, AbortSignal.timeout(8000)]);
    const response = await fetch(billingApi + '/transcribe/promotion', {
      signal, cache: 'no-store', credentials: 'omit',
    });
    if (!response.ok) return;
    const promotion = currentPromotion((await response.json()).promotion);
    if (!promotion) return;
    const {BillingClient} = await import('@monetize.software/sdk/core');
    signal.throwIfAborted();
    const billing = new BillingClient(provider);
    const data = await billing.bootstrap({force:true, signal});
    if (signal.aborted || !acceptsSale(data, promotion)) return;
    const end = Date.parse(promotion.endsAt);
    campaign.value = promotion;
    function tick() {
      remaining.value = Math.max(0, end - Date.now());
      if (!remaining.value) hideSale();
    }
    timer = setInterval(tick, 1000);
    tick();
  } catch {
    // Missing metadata, offline and older backends keep the regular storefront.
  }
}

// Hero and pricing hydrate independently but share one request and clock.
export function useSeasonalSale() {
  const mounted = ref(false);
  onMounted(() => {
    mounted.value = true;
    users++;
    if (!request && import.meta.env.PUBLIC_WEB_BILLING_ENABLED !== 'false') {
      request = new AbortController();
      void loadSale(request.signal);
    }
  });
  onUnmounted(() => {
    if (--users) return;
    request?.abort();
    request = undefined;
    hideSale();
  });
  return {
    active: computed(() => mounted.value ? campaign.value : undefined),
    clock: computed(() => saleClock(remaining.value)),
  };
}
