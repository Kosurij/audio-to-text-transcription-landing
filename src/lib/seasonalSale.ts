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

// Before charging, verify the global campaign against this visitor’s paywall.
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

export interface HomeSale {
  promotion: Promotion;
  remainingMs: number;
}

// Only mounted browser islands share mutable state. SSR and hydration both
// start with the request's snapshot, even if pricing hydrates much later.
const remaining = ref(0);
let users = 0;
let timer: ReturnType<typeof setInterval> | undefined;

export function hideSale() {
  clearInterval(timer);
  timer = undefined;
  remaining.value = 0;
}

export function useSeasonalSale(sale?: HomeSale) {
  const mounted = ref(false);
  if (sale) {
    onMounted(() => {
      mounted.value = true;
      if (++users > 1) return;
      const end = Date.parse(sale.promotion.endsAt);
      function tick() {
        remaining.value = Math.max(0, end - Date.now());
        if (!remaining.value) hideSale();
      }
      timer = setInterval(tick, 1000);
      tick();
    });
    onUnmounted(() => {
      if (!--users) hideSale();
    });
  }
  const ms = computed(() => mounted.value ? remaining.value : sale?.remainingMs ?? 0);
  return {
    active: computed(() => ms.value > 0 ? sale?.promotion : undefined),
    clock: computed(() => saleClock(ms.value)),
  };
}
