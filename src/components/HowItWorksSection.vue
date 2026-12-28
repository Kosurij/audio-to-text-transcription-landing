<template>
  <section class="how-it-works" id="how-it-works">
    <div class="how-it-works-container">
      <div class="section-header">
        <h2>{{ t.how }}</h2>
        <p>{{ t.howText }}</p>
      </div>
      <ol class="steps">
        <li class="step" v-for="(step, index) in steps" :key="step.title">
          <span class="step-number" aria-hidden="true">{{ index + 1 }}.</span>
          <h3>{{ step.title }}</h3>
          <p>{{ step.description }}</p>
        </li>
      </ol>
      <a v-if="locale === 'en'" class="tab-guide" href="/guides/transcribe-chrome-tab-audio/">
        How to record a Chrome tab with or without your microphone <span aria-hidden="true">→</span>
      </a>
    </div>
  </section>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import type { Locale } from '../i18n/locale';

const props = defineProps<{ locale: Locale }>();
const locale = useLocale(props.locale);
const t = messages[locale].home;
const steps = messages[locale].steps;
</script>

<style scoped>
.how-it-works { padding: var(--section-padding) 0; background: var(--color-surface); scroll-margin-top: 100px; }
.how-it-works-container { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
.section-header { text-align: center; margin-bottom: var(--section-heading-gap); }
.tab-guide { display: block; margin-top: 24px; text-align: center; color: var(--accent-primary-hover); text-underline-offset: 4px; line-height: 1.5; }
h2 { font-size: clamp(1.75rem, 4vw, 2.75rem); font-weight: 800; letter-spacing: -.03em; color: var(--color-text); margin: 0 0 12px; }
.section-header p, .step p { color: var(--color-text-secondary); line-height: 1.7; margin: 0; }
.steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; list-style: none; padding: 0; margin: 0; }
.step { padding: 20px; border: 1px solid var(--color-border); background: var(--color-surface-elevated); border-radius: 12px; }
.step-number { font-size: 1.75rem; font-weight: 800; color: var(--accent-primary); }
h3 { font-size: 1.15rem; color: var(--color-text); margin: 10px 0 8px; }
@media (max-width: 768px) {
  .how-it-works { padding: var(--section-padding) 0; }
  .how-it-works-container { padding: 0 16px; }
  .steps { grid-template-columns: 1fr; gap: 16px; }
  .step { padding: 18px; }
}
</style>
