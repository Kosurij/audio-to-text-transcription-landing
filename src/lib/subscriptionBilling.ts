import { acceptsSale, billingApi, currentPromotion, hideSale, provider, type Promotion } from './seasonalSale';
import { messages } from '../i18n/messages';
import { onUnmounted, ref } from 'vue';
import type { PaywallUI, PaywallPrice } from '@monetize.software/sdk';
import type { Locale } from '../i18n/locale';
import type { Plan } from '../data/pricing';

type Interval = 'month' | 'year';
type CatalogPrice = Pick<PaywallPrice, 'id' | 'amount' | 'currency' | 'interval'> & {
  name: string;
  minutes: number;
};

const { paywallId, apiOrigin } = provider;

// Prices may be recreated in Monetize. Never select by position or amount alone.
async function findPrice(plan: Plan, interval: Interval, signal: AbortSignal) {
  const response = await fetch(billingApi + '/transcribe/plan-prices', {
    signal, cache: 'no-store', credentials: 'omit',
  });
  if (!response.ok) throw new Error('Catalog unavailable');
  const { plans, promotion }: { plans: CatalogPrice[]; promotion?: unknown } = await response.json();
  const product = plan.name === 'Basic' ? 'starter' : plan.name.toLowerCase();
  const matches = plans.filter(p => p.name === product && p.interval === interval);
  const price = matches[0];
  const amount = interval === 'year' ? plan.annualPrice : plan.monthlyPrice;
  if (matches.length !== 1 || typeof price.id !== 'string' || !/^\d+$/.test(price.id) ||
      price.currency.toUpperCase() !== 'USD' || price.amount !== amount ||
      price.minutes !== Number(plan.minutes.replaceAll(',', ''))) return null;
  return {price, promotion: currentPromotion(promotion)};
}

export function usePlanCheckout(locale: Locale = 'en') {
  const { checkout } = messages[locale].ui;
  const pending = ref('');
  const feedback = ref('');
  const selected = ref('');
  const lifetime = new AbortController();
  let ui: PaywallUI | undefined;

  function finish(message = '') {
    pending.value = '';
    feedback.value = message;
  }

  async function createPaywall() {
    // A previous attempt may belong to a different email. Discard its SDK
    // user cache and payment watcher before starting another checkout.
    ui?.destroy();
    const { PaywallUI } = await import('@monetize.software/sdk');
    lifetime.signal.throwIfAborted();
    const host = document.createElement('div');
    host.className = 'ym-hide-content';
    ui = new PaywallUI({
      paywallId, apiOrigin, host, autoDetectReturn: false,
      shadowMode: import.meta.env.DEV ? 'open' : 'closed',
    });
    ui.on('close', () => { pending.value = ''; });
    ui.on('error', () => finish(checkout.retry));
    ui.on('visibility_blocked', () => finish(checkout.unavailable));
    ui.on('trial_blocked', () => finish(checkout.trial));
    ui.on('purchase_failed', () => finish(checkout.failed));
    ui.on('purchase_completed', ({ restored }) => finish(restored
      ? checkout.existing
      : checkout.completed));
    return ui;
  }

  async function buy(plan: Plan, interval: Interval, email: string, sale?: Promotion) {
    if (!plan.monthlyPrice || pending.value || ui?.getState().open || ui?.getState().processing) return;
    selected.value = pending.value = plan.name;
    feedback.value = '';
    try {
      const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(15000)]);
      const [catalog, paywall] = await Promise.all([findPrice(plan, interval, signal), createPaywall()]);
      if (!catalog) return finish(checkout.offer);
      const {price, promotion} = catalog;
      const data = await paywall.billing.bootstrap({ force: true, signal });
      signal.throwIfAborted();
      if (sale && (promotion?.offerId !== sale.offerId || promotion.percent !== sale.percent ||
          promotion.endsAt !== sale.endsAt || !acceptsSale(data, sale) ||
          paywall.getOfferForPrice(price.id)?.offer.id !== sale.offerId)) {
        hideSale();
        return finish(checkout.changed);
      }
      const offer = data.prices.find(p => p.id === price.id);
      if (!offer || offer.interval !== interval || (offer.interval_count ?? 1) !== 1 ||
          offer.amount !== price.amount || (sale && offer.local) || offer.currency.toUpperCase() !== 'USD') {
        return finish(checkout.changed);
      }
      // Email identifies the purchase. Leave managed auth off even when
      // the extension uses preauth, and let Monetize block repeat purchases.
      paywall.checkout(price.id, { identity: { email } });
    } catch {
      if (!lifetime.signal.aborted) finish(checkout.retry);
    }
  }

  onUnmounted(() => {
    lifetime.abort();
    ui?.destroy();
  });
  return { buy, pending, feedback, selected };
}
