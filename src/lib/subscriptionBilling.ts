import { onUnmounted, ref } from 'vue';
import type { PaywallUI, PaywallPrice } from '@monetize.software/sdk';
import type { Plan } from '../data/pricing';

type Interval = 'month' | 'year';
type CatalogPrice = Pick<PaywallPrice, 'id' | 'amount' | 'currency' | 'interval'> & {
  name: string;
  minutes: number;
};

const api = (import.meta.env.PUBLIC_BILLING_API_URL || 'https://api.audio-to-text-transcription.com').replace(/\/$/, '');
const paywallId = import.meta.env.PUBLIC_MONETIZE_PAYWALL_ID || '860';
const apiOrigin = import.meta.env.PUBLIC_MONETIZE_API_ORIGIN || 'https://platform.audio-to-text-transcription.com';
const retry = 'We couldn’t open checkout. Please try again.';

// Prices may be recreated in Monetize. Never select by position or amount alone.
async function findPrice(plan: Plan, interval: Interval, signal: AbortSignal) {
  const response = await fetch(api + '/transcribe/plan-prices', {
    signal, cache: 'no-store', credentials: 'omit',
  });
  if (!response.ok) throw new Error('Catalog unavailable');
  const { plans }: { plans: CatalogPrice[] } = await response.json();
  const product = plan.name === 'Basic' ? 'starter' : plan.name.toLowerCase();
  const matches = plans.filter(p => p.name === product && p.interval === interval);
  const price = matches[0];
  const amount = interval === 'year' ? plan.annualPrice : plan.monthlyPrice;
  if (matches.length !== 1 || typeof price.id !== 'string' || !/^\d+$/.test(price.id) ||
      price.currency.toUpperCase() !== 'USD' || price.amount !== amount ||
      price.minutes !== Number(plan.minutes.replaceAll(',', ''))) return null;
  return price;
}

export function usePlanCheckout() {
  const pending = ref('');
  const feedback = ref('');
  const selected = ref('');
  const lifetime = new AbortController();
  let ui: PaywallUI | undefined;

  function finish(message = '') {
    pending.value = '';
    feedback.value = message;
  }

  async function getPaywall() {
    if (ui) return ui;
    const { PaywallUI } = await import('@monetize.software/sdk');
    lifetime.signal.throwIfAborted();
    const host = document.createElement('div');
    host.className = 'ym-hide-content';
    ui = new PaywallUI({
      paywallId, apiOrigin, host, auth: true, autoDetectReturn: false,
      shadowMode: import.meta.env.DEV ? 'open' : 'closed',
    });
    ui.on('close', () => { pending.value = ''; });
    ui.on('error', () => finish(retry));
    ui.on('visibility_blocked', () => finish('This subscription is unavailable in your region.'));
    ui.on('trial_blocked', () => finish('Your trial is still active. You can subscribe when it ends.'));
    ui.on('purchase_failed', () => finish('Payment was not completed. You can try again.'));
    ui.on('purchase_completed', ({ restored }) => finish(restored
      ? 'You already have a subscription. Sign in to the Chrome extension to manage it.'
      : 'Open the Chrome extension and sign in with the same account to check your minutes.'));
    return ui;
  }

  async function buy(plan: Plan, interval: Interval) {
    if (!plan.monthlyPrice || pending.value || ui?.getState().open || ui?.getState().processing) return;
    selected.value = pending.value = plan.name;
    feedback.value = '';
    try {
      const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(15000)]);
      const [price, paywall] = await Promise.all([findPrice(plan, interval, signal), getPaywall()]);
      if (!price) return finish('This offer is unavailable. Refresh the page to check current prices.');
      await paywall.auth?.ready();
      const { prices } = await paywall.billing.bootstrap({ force: true, signal });
      signal.throwIfAborted();
      const offer = prices.find(p => p.id === price.id);
      if (!offer || offer.interval !== interval || (offer.interval_count ?? 1) !== 1 ||
          offer.amount !== price.amount || offer.currency.toUpperCase() !== 'USD') {
        return finish('This offer has changed. Refresh the page to check current prices.');
      }
      // Managed sign-in resumes this specific price. Keep the SDK's targeting,
      // existing-subscription check and popup-blocked recovery intact.
      paywall.checkout(price.id);
    } catch {
      if (!lifetime.signal.aborted) finish(retry);
    }
  }

  onUnmounted(() => {
    lifetime.abort();
    ui?.destroy();
  });
  return { buy, pending, feedback, selected };
}
