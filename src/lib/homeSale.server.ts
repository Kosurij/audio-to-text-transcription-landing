import { billingApi, currentPromotion, type HomeSale } from './seasonalSale';

// Cache only public metadata, never a visitor's eligibility or rendered countdown.
let cached: { expires: number; value: Promise<unknown> } | undefined;

async function fetchPromotion() {
  const response = await fetch(billingApi + '/transcribe/promotion', {
    signal: AbortSignal.timeout(1200), cache: 'no-store', credentials: 'omit',
  });
  if (!response.ok) throw new Error('Promotion unavailable');
  return (await response.json()).promotion;
}

export async function getHomeSale(): Promise<HomeSale | undefined> {
  if (import.meta.env.PUBLIC_WEB_BILLING_ENABLED === 'false') return;
  if (!cached || cached.expires <= Date.now()) {
    cached = {
      expires: Date.now() + (import.meta.env.DEV ? 0 : 60_000),
      value: fetchPromotion().catch(() => {
        cached = undefined;
        return undefined;
      }),
    };
  }
  const value = await cached.value;
  const now = Date.now();
  const promotion = currentPromotion(value, now);
  if (promotion) return { promotion, remainingMs: Date.parse(promotion.endsAt) - now };
}
