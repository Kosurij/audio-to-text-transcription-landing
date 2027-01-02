import { planOffers, plans } from '../data/pricing';
import { languages, type Locale } from '../i18n/locale';
import { messages } from '../i18n/messages';
import { demoAllowance, previewFileDefaults } from './transcriptionPreview.mjs';
import { salePrice, type Promotion } from './seasonalSale';

type Preview = typeof previewFileDefaults;

export function demoText(template: string, preview: Preview = previewFileDefaults) {
  return template.replace('{demoMB}', String(Math.round(preview.maxFileBytes / 1024 / 1024)))
    .replace('{demoFormats}', preview.supportedExtensions.join(', ').toUpperCase());
}

interface FactOptions {
  preview?: Preview;
  promotion?: Promotion;
  page?: 'home' | 'pricing';
}

export function homeFacts(locale: Locale, { preview, promotion, page = 'home' }: FactOptions = {}) {
  const { faqs: questions, home, ui, upload } = messages[locale];
  const faqs = page === 'pricing' ? questions.filter(item => item.billing) : questions;
  const allowance = demoAllowance(upload.allowance, preview, locale);
  const format = new Intl.NumberFormat(languages[locale].tag, {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const price = (amount: number) => format.format(salePrice(amount, promotion));
  const values: Record<string, string> = { pack500: price(4.99), pack1500: price(9.99) };
  for (const plan of plans) {
    if (plan.name === 'Free') values.freeMinutes = ui.freeMinutes.replace('{count}', plan.minutes);
    if (!plan.annualPrice) continue;
    values[plan.name + 'Year'] = price(plan.annualPrice);
    values[plan.name + 'Month'] = price(plan.monthlyPrice);
  }
  return {
    demoDescription: [
      upload.intro,
      demoText(`${upload.max} {demoMB} ${upload.unit}.`, preview),
      allowance,
    ].filter(Boolean).join(' '),
    faqs: faqs.map(({ question, answer }) => ({
      question,
      answer: demoText(answer, preview).replace('{demoAllowance}', allowance).replace('{liveRate}', home.liveRate)
        .trim().replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token),
    })),
    offers: planOffers.map(offer => {
      const name = locale === 'en' ? offer.name : offer.name.replace('monthly', ui.month).replace('yearly', ui.year);
      if (!offer.priceSpecification) return { ...offer, name };
      const paidOffer = { ...offer, name, description: `${home.liveRate} ${home.cloudText}` };
      if (!promotion) return paidOffer;
      const amount = salePrice(Number(offer.price), promotion).toFixed(2);
      return {
        ...paidOffer, price: amount, validThrough: promotion.endsAt,
        priceSpecification: { ...offer.priceSpecification, price: amount },
      };
    }),
  };
}
