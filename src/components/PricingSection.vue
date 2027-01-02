<template>
  <section id="pricing" class="pricing" aria-labelledby="pricing-title">
    <div class="pricing-container">
      <header class="section-header" :class="{ standalone }">
        <h1 v-if="standalone" id="pricing-title" class="section-title">{{ title }}</h1>
        <h2 v-else id="pricing-title" class="section-title">{{ shared.pricing }}</h2>
        <p class="section-subtitle">{{ standalone ? description : ui.billingIntro }}</p>
      </header>

      <SaleBanner />
      <p v-if="active" class="sale-terms">{{ ui.saleTerms }}</p>
      <div class="billing-control" :data-interval="billingInterval" role="group" :aria-label="ui.period">
        <button type="button" :disabled="!!pending" :aria-pressed="billingInterval === 'month'" @click="billingInterval = 'month'">{{ ui.month }}</button>
        <button type="button" :disabled="!!pending" :aria-pressed="billingInterval === 'year'" @click="billingInterval = 'year'">{{ ui.year }}</button>
      </div>

      <div class="pricing-grid" aria-live="polite" aria-atomic="false">
        <article
          v-for="plan in displayedPlans"
          :key="plan.name"
          class="pricing-card"
        >
          <Transition name="savings">
            <span v-if="plan.savings !== null" class="savings-badge">{{ ui.save }} {{ plan.savings }}%</span>
          </Transition>
          <component :is="standalone ? 'h2' : 'h3'" class="plan-name">{{ plan.name }}</component>
          <p class="plan-description">{{ plan.description }}</p>
          <div class="plan-price-slot">
            <s v-if="plan.previous" class="previous">{{ plan.previous }}</s>
            <Transition name="price-swap">
              <p :key="plan.price" class="plan-price">
                {{ plan.price }}<span v-if="plan.monthlyPrice"> / {{ ui.perMonth }}</span>
              </p>
            </Transition>
          </div>
          <p class="plan-limit">{{ plan.limit }}</p>
          <p class="plan-charge">
            <s v-if="plan.previous && billingInterval === 'year'">{{ amount(plan.annualPrice!) }}</s>
            {{ plan.charge || ui.noPayment }}
          </p>
          <AppButton
            v-if="webCheckoutEnabled && plan.monthlyPrice"
            type="button"
            class="plan-button checkout-button"
            variant="primary"
            :disabled="!!pending"
            :aria-busy="pending === plan.name"
            @click="openCheckout(plan)"
          >{{ pending === plan.name ? ui.opening : ui.getPlan.replace('{plan}', plan.name) }}</AppButton>
          <InstallButton
            v-else
            :page="standalone ? 'pricing' : 'home'"
            :placement="`pricing_${plan.name.toLowerCase()}`"
            :variant="plan.monthlyPrice ? 'primary' : 'outline'"
            :show-icon="false"
            class="plan-button"
          >
            {{ webCheckoutEnabled && !plan.monthlyPrice ? shared.install : ui.cta }}
          </InstallButton>
          <div class="plan-details">
            <p v-if="selected === plan.name && feedback" class="checkout-feedback" role="status">{{ feedback }}</p>
            <div class="plan-divider" />
            <p class="benefit-heading">{{ plan.benefitHeading }}</p>
            <ul class="benefit-list">
              <li v-for="benefit in plan.benefits" :key="benefit">
                <span aria-hidden="true">✓</span>
                <span>{{ benefit }}</span>
              </li>
            </ul>
            <p v-if="plan.guarantee" class="guarantee">
              {{ ui.guarantee }}
            </p>
          </div>
        </article>
      </div>
      <p class="live-rate">{{ home.liveRate }}</p>
    </div>
    <dialog v-if="webCheckoutEnabled" ref="checkoutDialog" class="checkout-dialog ym-hide-content"
      aria-labelledby="checkout-title" aria-describedby="checkout-hint" @close="resetCheckout">
      <form v-if="order" @submit.prevent="submitCheckout">
        <h3 id="checkout-title">{{ order.name }} · {{ billingInterval === 'year' ? ui.year : ui.month }}</h3>
        <p class="checkout-total">
          <s v-if="quotedSale" class="previous">{{ amount(total(order)) }}</s>
          {{ amount(salePrice(total(order), quotedSale)) }} USD
        </p>
        <p v-if="quotedSale">{{ ui.saleTerms }}</p>
        <p id="checkout-hint">{{ ui.checkout.hint }}</p>
        <label for="checkout-email">{{ contact.email }}</label>
        <input id="checkout-email" ref="emailField" class="ym-disable-keys" type="email" autocomplete="email"
          inputmode="email" autofocus required maxlength="254" aria-describedby="checkout-hint" />
        <AppButton type="submit" :disabled="!!pending">{{ ui.checkout.continue }}</AppButton>
        <button type="button" class="checkout-cancel" @click="checkoutDialog?.close()">{{ record.cancel }}</button>
      </form>
    </dialog>
  </section>
</template>

<script setup lang="ts">
import { useLocale } from '../i18n/useLocale';
import type { Locale } from '../i18n/locale';
import SaleBanner from './SaleBanner.vue';
import { salePrice, useSeasonalSale, type Promotion } from '../lib/seasonalSale';
import AppButton from './AppButton.vue';
import { computed, nextTick, ref, watch } from 'vue';
import InstallButton from './InstallButton.vue';
import { plans, type Plan } from '../data/pricing';
import { usePlanCheckout } from '../lib/subscriptionBilling';
import { messages } from '../i18n/messages';
import { languages } from '../i18n/locale';

const props = defineProps<{ locale: Locale; standalone?: boolean }>();
const locale = useLocale(props.locale);

const { ui, home, shared, contact, record } = messages[locale];
const [title, description] = messages[locale].sections['/pricing/'];
const { buy, pending, feedback, selected } = usePlanCheckout(locale);
const numberLocale = languages[locale].tag;
function amount(price: number) {
  return new Intl.NumberFormat(numberLocale, {
    style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
    ...(price === 0 && { minimumFractionDigits: 0 }),
  }).format(price);
}

const webCheckoutEnabled = import.meta.env.PUBLIC_WEB_BILLING_ENABLED !== 'false';

const billingInterval = ref<'month' | 'year'>('year');
const checkoutDialog = ref<HTMLDialogElement>();
const emailField = ref<HTMLInputElement>();
const order = ref<Plan>();
const { active } = useSeasonalSale();
// On the homepage the hero also supplies the demo configuration.
if (props.standalone) {
  watch(active, async () => {
    const { updateHomeFacts } = await import('../lib/updateHomeFacts');
    updateHomeFacts(locale, { page: 'pricing', promotion: active.value });
  });
}
const quotedSale = ref<Promotion>();
const total = (plan: Plan) => billingInterval.value === 'year' ? plan.annualPrice ?? 0 : plan.monthlyPrice;
const charge = (price: number) => salePrice(price, active.value);
const monthly = (price: number) => amount(billingInterval.value === 'year' ? price / 12 : price);

watch(active, () => {
  if (!checkoutDialog.value?.open) return;
  checkoutDialog.value.close();
  selected.value = order.value?.name ?? '';
  feedback.value = ui.checkout.changed;
});

async function openCheckout(plan: Plan) {
  if (pending.value || checkoutDialog.value?.open) return;
  feedback.value = '';
  quotedSale.value = active.value;
  order.value = plan;
  await nextTick();
  checkoutDialog.value?.showModal();
}

function resetCheckout() {
  order.value = undefined;
}

function submitCheckout() {
  const email = emailField.value?.value.trim();
  if (!order.value || !email || pending.value) return;
  checkoutDialog.value?.close();
  void buy(order.value, billingInterval.value, email, quotedSale.value);
}

watch(billingInterval, () => { feedback.value = ''; });
const displayedPlans = computed(() => plans.map(plan => ({
  ...plan,
  limit: plan.monthlyPrice
    ? ui.minutes.replace('{count}', Number(plan.minutes.replaceAll(',', '')).toLocaleString(numberLocale)) + ' / ' + ui.paidPeriod
    : ui.freeMinutes.replace('{count}', plan.minutes),
  description: ui[plan.name],
  benefitHeading: plan.monthlyPrice ? ui.paidHeading : ui.freeHeading,
  benefits: !plan.monthlyPrice ? ui.freeBenefits : [
    home.live,
    home.cloudSync,
    ...ui.paidBenefits,
    ...(plan.name === 'Pro' || plan.name === 'Max' ? [ui.highAccuracyBenefit] : []),
  ],
  previous: active.value && plan.monthlyPrice ? monthly(total(plan)) : null,
  price: monthly(charge(total(plan))),
  charge: plan.annualPrice === undefined ? '' : billingInterval.value === 'year'
    ? ui.annual.replace('{price}', amount(charge(plan.annualPrice)))
    : ui.monthly,
  // Compare the two options available today, including the sale on both.
  savings: billingInterval.value === 'year' && plan.annualPrice !== undefined
    ? Math.round((1 - charge(plan.annualPrice) / (charge(plan.monthlyPrice) * 12)) * 100) : null,
})));
</script>

<style scoped>
.sale-terms {
  margin: 0 auto 20px;
  max-width: 52ch;
  text-align: center;
  font-size: .95rem;
  color: var(--color-text-secondary);
}
.previous {
  display: block;
  font-size: 1.05rem;
  line-height: 1.2;
  font-weight: 500;
  color: var(--color-text-secondary);
}
s { text-decoration-thickness: 1.5px; }
.plan-charge s { margin-inline-end: 4px; }
.previous + .plan-price { color: var(--accent-primary); }

.checkout-dialog {
  box-sizing: border-box;
  width: min(420px, calc(100% - 32px));
  margin: auto;
  padding: clamp(20px, 5vw, 32px);
  border-radius: 20px;
  border: 1px solid var(--color-border);
  color: var(--color-text);
  background: var(--color-background);
  box-shadow: var(--shadow-lg);
}
.checkout-dialog::backdrop { background: rgb(12 22 40 / 48%); }
.checkout-dialog form { display: grid; gap: 12px; }
.checkout-dialog h3, .checkout-dialog p { margin: 0; }
.checkout-dialog h3 { font-size: 1.15rem; }
.checkout-total { font-size: 1.85rem; font-weight: 700; letter-spacing: -.03em; }
#checkout-hint { color: var(--color-text-secondary); line-height: 1.55; margin-bottom: 6px; }
.checkout-dialog label { font-size: .9rem; font-weight: 600; }
.checkout-dialog input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  background: var(--color-surface);
  color: inherit;
  font: inherit;
  font-size: 1rem;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  margin-bottom: 6px;
}
.checkout-cancel {
  cursor: pointer;
  padding: 10px;
  font: inherit;
  color: var(--color-text-secondary);
  border: 0;
  background: transparent;
}
.checkout-dialog :focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 3px; }
.checkout-feedback { font-size: 0.9rem; line-height: 1.5; margin: 12px 0 0; color: var(--color-text); }
.pricing {
  padding: var(--section-padding) 0;
  background: var(--color-background);
}

.pricing-container {
  width: min(1440px, calc(100% - 48px));
  margin: 0 auto;
}

.section-header {
  max-width: 720px;
  margin: 0 auto 24px;
  text-align: center;
}

.section-title {
  margin: 0 0 16px;
  color: var(--color-text);
  font-size: clamp(2.5rem, 5vw, 4rem);
  font-weight: 800;
  letter-spacing: -0.04em;
}

.section-header.standalone {
  max-width: 960px;
}

.standalone .section-title {
  font-size: clamp(2rem, 4vw, 3.25rem);
  line-height: 1.1;
  text-wrap: balance;
  overflow-wrap: anywhere;
}

.standalone .section-subtitle {
  max-width: 720px;
  margin-inline: auto;
  font-size: 1.0625rem;
  text-wrap: balance;
}

.section-subtitle {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 1.25rem;
  line-height: 1.6;
}

.billing-control {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: fit-content;
  margin: 0 auto 40px;
  padding: 4px;
  gap: 4px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface-elevated);
}

.billing-control::before {
  content: '';
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc((100% - 12px) / 2);
  border-radius: 999px;
  background: var(--color-background);
  box-shadow: var(--shadow-sm);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.billing-control[data-interval='year']::before {
  transform: translateX(calc(100% + 4px));
}

.billing-control button {
  position: relative;
  border: 0;
  border-radius: 999px;
  padding: 9px 18px;
  background: transparent;
  color: var(--color-text-secondary);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
  transition: color 160ms ease;
}

.billing-control button[aria-pressed='true'] {
  color: var(--color-text);
}

.billing-control button:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}

.pricing-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
  align-items: stretch;
}

.pricing-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 620px;
  padding: 32px 28px;
  border: 1px solid var(--color-border);
  border-radius: 20px;
  background: var(--color-surface-elevated);
  box-shadow: var(--shadow-sm);
}

.plan-details {
  display: flex;
  flex-direction: column;
  flex: 1;
}

/* Share the six rows above the details even when translated labels wrap. */
@supports (grid-template-rows: subgrid) {
  @media (min-width: 641px) {
    .pricing-card {
      display: grid;
      grid-row: span 7;
      grid-template-rows: subgrid;
      row-gap: 0;
    }
  }
}

.savings-badge {
  position: absolute;
  top: -15px;
  left: 50%;
  transform: translateX(-50%);
  padding: 7px 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, #7C3AED 0%, #EC4899 100%);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 800;
  white-space: nowrap;
}

.plan-name {
  margin: 0;
  color: var(--color-text);
  font-size: 1.5rem;
  font-weight: 800;
}

.plan-description {
  min-height: 48px;
  margin: 8px 0 20px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.plan-price {
  margin: 0;
  color: var(--color-text);
  font-size: 2.5rem;
  font-weight: 800;
  letter-spacing: -0.04em;
}

.plan-price-slot {
  align-self: end;
  position: relative;
}

.price-swap-enter-active,
.price-swap-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}

.price-swap-leave-active {
  position: absolute;
  bottom: 0;
  left: 0;
}

.price-swap-enter-from {
  opacity: 0;
  transform: translateY(4px);
}

.price-swap-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.savings-enter-active,
.savings-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}

.savings-enter-from,
.savings-leave-to {
  opacity: 0;
  transform: translate(-50%, 4px);
}

@media (prefers-reduced-motion: reduce) {
  .billing-control::before,
  .billing-control button,
  .price-swap-enter-active,
  .price-swap-leave-active,
  .savings-enter-active,
  .savings-leave-active {
    transition: none;
  }
}

.plan-price span {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  font-weight: 500;
  letter-spacing: 0;
}

.plan-limit {
  margin: 6px 0 0;
  color: var(--accent-primary);
  font-size: 0.875rem;
  font-weight: 800;
  text-transform: uppercase;
}

.plan-charge {
  margin: 12px 0 10px;
  min-height: 1.5em;
  color: var(--color-text-secondary);
  font-size: 0.8125rem;
  line-height: 1.5;
}

.pricing-card .plan-button {
  align-self: stretch;
  width: 100%;
  height: auto;
  min-height: 48px;
  padding: 10px 14px;
  font-size: 1rem;
  line-height: 1.25;
  border-radius: 10px;
}

.plan-button:focus-visible {
  outline: 3px solid var(--accent-primary);
  outline-offset: 3px;
}

.plan-divider {
  height: 1px;
  margin: 24px 0 20px;
  background: var(--color-border);
}

.benefit-heading {
  margin: 0 0 16px;
  color: var(--color-text);
  font-weight: 700;
}

.benefit-list {
  display: grid;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.benefit-list li {
  display: grid;
  grid-template-columns: 18px 1fr;
  gap: 8px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.benefit-list li > span:first-child {
  color: var(--accent-primary);
  font-weight: 800;
}

.live-rate {
  margin: 20px 0 0;
  color: var(--color-text-secondary);
  font-size: .95rem;
  line-height: 1.5;
  text-align: center;
}

.guarantee {
  margin-top: auto;
  padding-top: 24px;
  color: var(--color-text-secondary);
  font-size: 0.8125rem;
  line-height: 1.5;
  text-align: center;
}

html[data-theme='dark'] .pricing-card {
  background: var(--color-surface-elevated);
}

html[data-theme='dark'] .savings-badge {
  background: linear-gradient(135deg, #8B5CF6 0%, #F472B6 100%);
}

@media (min-width: 1101px) and (max-width: 1240px) {
  .pricing-card {
    padding-inline: 16px;
  }
}

@media (max-width: 1100px) {
  .pricing-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .pricing {
    padding: var(--section-padding) 0;
  }

  .pricing-container {
    width: min(calc(100% - 32px), 520px);
  }

  .section-header {
    margin-bottom: 24px;
  }

  .section-subtitle {
    font-size: 1.0625rem;
  }

  .pricing-grid {
    grid-template-columns: 1fr;
  }

  .pricing-card {
    min-height: auto;
    padding: 28px 22px;
  }
}

</style>
