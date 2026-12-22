<template>
  <div v-if="active && !hidden" class="sale" :class="{ compact: !hero }">
    <component :is="hero ? 'a' : 'div'" :href="hero ? '#pricing' : undefined" class="content">
      <strong><span aria-hidden="true">✦</span> {{ active.theme === 'new-year' ? ui.saleTitle : ui.specialOffer }} <b>−{{ active.percent }}%</b></strong>
      <span class="time">{{ ui.saleEnds }} <time role="timer" dir="ltr">{{ dayLabel.format(clock.days) }} {{ clock.time }}</time></span>
      <span v-if="hero" class="jump">{{ shared.pricing }} ↓</span>
    </component>
    <button v-if="hero" type="button" :aria-label="ui.saleClose" @click="hidden = true">×</button>
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue';
import {useLocale} from '../i18n/useLocale';
import {messages} from '../i18n/messages';
import {languages} from '../i18n/locale';
import {useSeasonalSale, type HomeSale} from '../lib/seasonalSale';

const props = defineProps<{hero?: boolean; sale?: HomeSale}>();
const locale = useLocale();
const {ui, shared} = messages[locale];
const {active, clock} = useSeasonalSale(props.sale);
const hidden = ref(false);
const dayLabel = new Intl.NumberFormat(languages[locale].tag, {style:'unit', unit:'day', unitDisplay:'short'});
</script>

<style scoped>
.sale {
  position: relative;
  color: white;
  background: linear-gradient(110deg, #3730a3, #632bc4 55%, #9d2166);
}
.content {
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
.jump { text-decoration: underline; text-underline-offset: 3px; font-size: .9rem; font-weight: 600; }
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
@media (max-width: 640px) {
  .content { padding: 9px 36px 9px 12px; gap: 4px 12px; }
  strong { width: 100%; font-size: 1rem; }
  .time, .jump { font-size: .8rem; }
}
</style>
