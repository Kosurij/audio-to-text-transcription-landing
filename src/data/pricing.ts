export interface Plan {
  name: 'Free' | 'Basic' | 'Pro' | 'Max';
  monthlyPrice: number;
  annualPrice?: number;
  minutes: string;
  popular?: boolean;
  guarantee?: boolean;
}

export const plans: Plan[] = [
  {
    name: 'Free',
    monthlyPrice: 0,
    minutes: '100',
  },
  {
    name: 'Basic',
    monthlyPrice: 6.99,
    annualPrice: 74.99,
    minutes: '2,400',
    guarantee: true,
  },
  {
    name: 'Pro',
    monthlyPrice: 12.99,
    annualPrice: 119.99,
    minutes: '7,200',
    popular: true,
    guarantee: true,
  },
  {
    name: 'Max',
    monthlyPrice: 19.99,
    annualPrice: 189.99,
    minutes: '14,000',
    guarantee: true,
  },
];

// Card amounts and structured offers share one catalog so billing information stays aligned.
export const planOffers = plans.flatMap(plan => plan.annualPrice === undefined ? [{
  '@type': 'Offer', name: String(plan.name), price: '0', priceCurrency: 'USD',
  availability: 'https://schema.org/InStock',
}] : (['month', 'year'] as const).map(interval => {
  const price = (interval === 'year' ? plan.annualPrice! : plan.monthlyPrice).toFixed(2);
  return {
    '@type': 'Offer', name: `${plan.name} — ${interval === 'year' ? 'yearly' : 'monthly'}`,
    price, priceCurrency: 'USD', availability: 'https://schema.org/InStock',
    priceSpecification: {
      '@type': 'UnitPriceSpecification', price, priceCurrency: 'USD',
      billingDuration: interval === 'year' ? 'P1Y' : 'P1M',
    },
  };
}));
