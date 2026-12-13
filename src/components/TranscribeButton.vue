<template>
  <button class="transcribe-action" :aria-busy="busy" :disabled="busy || disabled">
    <span :class="{ reserved: busy }">{{ t.action }}</span>
    <template v-if="busy">
      <span class="waiting">
        <span class="spinner" aria-hidden="true" />
        {{ progress == null ? (label || t.loading) : t.percent + progress + '%' }}
      </span>
      <span class="track" aria-hidden="true">
        <span v-if="progress == null" class="sweep" />
        <span v-else :style="{width: progress + '%'}" />
      </span>
    </template>
  </button>
</template>

<script setup>
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';

const locale = useLocale();
const t = messages[locale].upload;
defineProps({
  busy: Boolean,
  disabled: Boolean,
  label: String,
  progress: Number
})
</script>

<style scoped>
.transcribe-action { position:relative; overflow:hidden; flex-shrink:0 }
.transcribe-action[aria-busy="true"]:disabled { opacity:1; cursor:progress }
.reserved { visibility:hidden }
.waiting { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; gap:.45em; white-space:nowrap; font-variant-numeric:tabular-nums }
.spinner { box-sizing:border-box; width:1em; height:1em; border:2px solid #ffffff60; border-top-color:currentColor; border-right-color:currentColor; border-radius:50% }
.track { position:absolute; inset:auto 0 0; height:3px; background:#ffffff35 }
.track > span { display:block; height:100%; background:currentColor }
@media (prefers-reduced-motion:no-preference) {
  .spinner { animation:spin .8s linear infinite }
  .track .sweep { width:45%; background:linear-gradient(90deg,transparent,currentColor,transparent); animation:sweep 1.6s ease-in-out infinite }
  .track > span { transition:width .2s }
}
@media (prefers-reduced-motion:reduce) {
  .track .sweep { display:none }
}
@keyframes spin { to { transform:rotate(1turn) } }
@keyframes sweep { from { transform:translateX(-100%) } to { transform:translateX(225%) } }
</style>
