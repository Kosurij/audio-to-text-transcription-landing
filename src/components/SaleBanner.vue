<template>
  <div v-if="active && !hidden" ref="banner" class="sale" :class="{ compact: !hero }">
    <component :is="hero ? 'a' : 'div'" :href="hero ? '#pricing' : undefined" class="content">
      <strong><span aria-hidden="true">✦</span> {{ active.theme === 'new-year' ? ui.saleTitle : ui.specialOffer }} <b>−{{ active.percent }}%</b></strong>
      <span class="time">{{ ui.saleEnds }} <time role="timer" dir="ltr">{{ dayLabel.format(clock.days) }} {{ clock.time }}</time></span>
    </component>
    <button v-if="hero" type="button" :aria-label="ui.saleClose" @click="hidden = true">×</button>
  </div>
</template>

<script setup lang="ts">
import {ref, watch} from 'vue';
import {useLocale} from '../i18n/useLocale';
import {messages} from '../i18n/messages';
import {languages} from '../i18n/locale';
import {useSeasonalSale} from '../lib/seasonalSale';
import {revealSale} from '../lib/saleReveal';

const props = defineProps<{hero?: boolean}>();
const locale = useLocale();
const {ui} = messages[locale];
const {active, clock} = useSeasonalSale();
const hidden = ref(false);
const banner = ref<HTMLElement>();
let revealed = false;
watch(banner, (element, _, onCleanup) => {
  if (!element || revealed) return;
  const entryHash = window.__landingRequests?.entryHash ?? location.hash;
  if (entryHash !== (props.hero ? '' : '#pricing')) return;
  revealed = true;
  onCleanup(revealSale(element, !!props.hero));
}, {flush: 'post'});

const dayLabel = new Intl.NumberFormat(languages[locale].tag, {style:'unit', unit:'day', unitDisplay:'short'});
</script>

<style scoped>
.sale {
  position: relative;
  color: white;
}
.content {
  position: relative;
  border-radius: inherit;
  background: linear-gradient(110deg, #3730a3, #632bc4 55%, #9d2166);
  color: inherit;
  text-decoration: none;
  padding: 11px 42px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 5px 24px;
  line-height: 1.4;
  text-align: center;
}
strong { font-size: 1.125rem; }
strong span, b { color: #fde68a; }
b { white-space: nowrap; }
.time { font-size: .9rem; }
time {
  display: inline-block;
  padding: 2px 8px;
  background: #210f534d;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  white-space: nowrap;
}
button {
  position: absolute;
  inset: 0 0 auto auto;
  width: 42px;
  height: 42px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 24px;
  color: inherit;
}
:is(a,button):focus-visible { outline: 2px solid #fde68a; outline-offset: -4px; }
.compact { margin: 0 auto 16px; width: fit-content; border-radius: 14px; }
.compact .content { padding: 10px 20px; }
.sale[data-reveal] .content {
  clip-path: var(--shape, inset(50%));
  overflow: hidden;
}
.sale[data-reveal] :is(strong, .time, button),
:global(.sale[data-reveal] + .sale-terms) { opacity: 0; }
.sale[data-reveal="playing"] :is(strong, .time, button),
:global(.sale[data-reveal="playing"] + .sale-terms) {
  animation: arrive 240ms 875ms ease-out forwards;
}
.sale[data-reveal="playing"] strong span {
  display: inline-block;
  animation: twinkle 440ms 830ms ease-out;
}
.sale[data-reveal="playing"] .content::after {
  content: '';
  position: absolute;
  inset: -50% auto -50% 0;
  width: 35%;
  background: linear-gradient(90deg, transparent, #fff8df45 50%, transparent);
  pointer-events: none;
  animation: glint 680ms 880ms ease-out both;
}
@keyframes arrive {
  from { opacity: 0; transform: translateY(3px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes twinkle {
  50% { transform: scale(1.25) rotate(45deg); filter: drop-shadow(0 0 6px #ffdb82); }
  to { transform: rotate(90deg); }
}
@keyframes glint {
  from { transform: translateX(-150%) skewX(-20deg); }
  to { transform: translateX(330%) skewX(-20deg); }
}
@media (max-width: 640px) {
  .content { padding: 9px 36px 9px 12px; gap: 4px 12px; }
  strong { width: 100%; font-size: 1rem; }
  .time { font-size: .8rem; }
}
</style>
