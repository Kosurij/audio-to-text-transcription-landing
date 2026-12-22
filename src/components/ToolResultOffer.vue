<template>
  <aside ref="offer" class="result-offer" :aria-label="tool.extension" :data-source="source">
    <div class="offer-copy">
      <p class="offer-title">{{ copy.title }}</p>
      <p class="offer-details">{{ copy.details }}</p>
      <InstallButton :page="page" placement="tool_result" :data-cws-source="source" medium="referral"
        @click="emit('install')" @auxclick.middle="emit('install')">
        {{ tool.install }}
      </InstallButton>
    </div>

    <div ref="scene" class="scene" :class="phase" aria-hidden="true">
      <div class="browser">
        <div class="bar"><i></i><i></i><i></i><span>{{ label || copy.label }}</span></div>
        <div class="player">
          <svg v-if="source === 'tab'" class="landscape" viewBox="0 0 200 90">
            <circle cx="132" cy="50" r="20" fill="#ffecb9"/>
            <path fill="#744089" d="M0 50L43 32 68 45 90 40 158 58 200 32V90H0"/>
            <path fill="#343066" d="M0 70L56 52 95 64 144 54 168 57 200 45V90H0"/>
            <path fill="#1b2253" d="M0 58L50 71 116 75 174 60 200 57V90H0"/>
          </svg>
          <svg v-else class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path v-if="source === 'podcast'" d="M3 15v-3a9 9 0 0 1 18 0v3M3 14h4v7H5a2 2 0 0 1-2-2zM21 14h-4v7h2a2 2 0 0 0 2-2z"/>
            <path v-else-if="source === 'microphone'" d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6"/>
            <path v-else d="M5 4q0-2 2-2h7l5 5v13q0 2-2 2H7q-2 0-2-2zM14 2v5h5m-7 11v-8m-3 3 3-3 3 3"/>
          </svg>
          <span v-if="source !== 'file'" class="recording">{{ record.recording }}</span>
          <span class="progress"></span>
        </div>
      </div>
      <div class="panel">
        <div class="ready">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
            <path d="M6 3H14L19 8V19Q19 21 17 21H6Q4 21 4 19V5Q4 3 6 3ZM14 3V8H19M8 12H15M8 16H13"/>
          </svg>
          {{ upload.ready }}
        </div>
        <div class="action">
          <svg v-if="source === 'file'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2"/>
          </svg>
          <svg v-else width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
            <path d="M8 2 Q9 10 16 11Q9 12 8 19Q7 12 0 11Q7 10 8 2M16 0 Q16 4 20 4Q16 5 16 9Q15 5 12 4Q15 4 16 0"/>
          </svg>
          {{ source === 'file' ? tool.offer.history : sample.summary }}
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { messages } from '../i18n/messages'
import { useLocale } from '../i18n/useLocale'
import { observeToolResult } from '../lib/toolResultAnalytics'
import InstallButton from './InstallButton.vue'

const props = defineProps<{
  page: string
  source: 'tab' | 'file' | 'microphone' | 'podcast'
  label?: string
}>()
const emit = defineEmits<{ install: [] }>()
const locale = useLocale()
const { tool, upload, sample, record } = messages[locale]
const copy = computed(() => tool.offer[props.source])

const offer = ref<HTMLElement>()
let stopTracking: (() => void) | undefined
onMounted(() => {
  if (offer.value) stopTracking = observeToolResult(offer.value, { page: props.page, locale, source: props.source })
})
onBeforeUnmount(() => stopTracking?.())

// Long transcripts can put the demo below the fold. Play once when it comes into view.
const scene = ref<HTMLElement>()
const phase = ref<'waiting' | 'play' | 'still'>('still')
let observer: IntersectionObserver | undefined
onMounted(() => {
  if (!scene.value || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  phase.value = 'waiting'
  observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < 0.5) return
    phase.value = 'play'
    observer?.disconnect()
  }, { threshold: 0.5 })
  observer.observe(scene.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.result-offer {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  margin-top: 1.25rem;
  padding: 1.5rem;
  border-radius: 16px;
  background: linear-gradient(112deg, #123fb4, #1c51dc 60%, #3038b9);
  color: #fff;
  text-align: left;
  overflow-wrap: anywhere;
}
html[data-theme='dark'] .result-offer {
  background: linear-gradient(112deg, #163782, #2044a6 60%, #302c86);
  box-shadow: inset 0 0 0 1px #93b4ff47;
}
.offer-copy { flex: 1; min-width: 0 }
.offer-title {
  margin: 0;
  color: #fff;
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: -.02em;
  line-height: 1.18;
  text-wrap: balance;
}
.offer-details {
  margin: .5rem 0 0;
  color: #eff6ff;
  font-size: .9375rem;
  line-height: 1.45;
  text-wrap: pretty;
}
.result-offer .install-button {
  margin-top: 1rem;
  max-width: 100%;
  height: auto;
  min-height: 46px;
  padding: .6875rem 1.125rem;
  border-radius: 11px;
  background: #fff;
  box-shadow: 0 4px 12px #11216a40;
  color: #1544be;
  font-size: 1rem;
  font-weight: 700;
  text-align: center;
  animation: none;
}
.result-offer .install-button:hover { background: #eff6ff }
.result-offer .install-button:focus-visible { outline: 3px solid white; outline-offset: 3px }

.scene {
  position: relative;
  flex: none;
  width: min(216px, 100%);
  height: 144px;
  user-select: none;
  pointer-events: none;
  font-size: 12px;
  line-height: 1.35;
  font-weight: 650;
}
.browser, .panel {
  position: absolute;
  border-radius: 12px;
  background: var(--color-background);
  box-shadow: 0 10px 24px #08166042;
}
.browser { inset: 5px 0 7px; overflow: hidden }
.bar { display: flex; align-items: center; padding: 0 10px; height: 24px; gap: 4px; background: #e8efff }
.bar i { width: 6px; height: 6px; background: #a5b7df; border-radius: 50% }
.bar span {
  align-self: stretch;
  margin: 5px 0 0 7px;
  min-width: 82px;
  padding: 3px 9px;
  border-radius: 6px 6px 0 0;
  background: var(--color-background);
  color: var(--color-text);
  font-size: 10px;
}
.player {
  position: absolute;
  inset: 32px 8px 8px;
  overflow: hidden;
  border-radius: 6px;
  background: radial-gradient(ellipse at 68% 115%, #fbca78, #fd8b76 28%, #bd5daf 52%, #483db5 90%);
}
.landscape { position: absolute; bottom: 0; width: 100% }
[data-source="file"] .player { background: linear-gradient(130deg, #085f92, #20b79b) }
[data-source="podcast"] .player { background: linear-gradient(125deg, #522483, #ce4c99) }
[data-source="microphone"] .player { background: linear-gradient(125deg, #243e93, #508efa) }
.symbol { position: absolute; left: 10px; bottom: 24px; width: 26px; height: 26px }
.recording {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  align-items: center;
  gap: 5px;
  background: #121635b3;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 10px;
  opacity: 0;
}
.recording::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #ff5862 }
.progress { position: absolute; bottom: 10px; left: 10px; right: 10px; height: 3px; background: #ffffff61 }
.progress::before { content: ''; display: block; height: 100%; background: white; transform-origin: left }
.panel {
  width: min(172px, 83%);
  right: -5px;
  bottom: -4px;
  padding: 12px;
  color: var(--color-text);
  border: 1px solid #cfddfb;
}
.ready, .action { display: flex; align-items: center; gap: 6px }
.ready svg, .action svg { flex: none; color: #255dd8 }
.action { margin-top: 10px; padding: 6px; border-radius: 6px; background: #edf2ff; font-size: 11px; color: #1742aa }

html[data-theme='dark'] .bar { background: var(--color-surface) }
html[data-theme='dark'] .panel { border-color: var(--color-border-strong) }
html[data-theme='dark'] .action { background: #203667; color: #e0edff }
html[data-theme='dark'] .panel svg { color: #93c5fd }

@media (prefers-reduced-motion: no-preference) {
  .waiting .panel { opacity: 0 }
  .waiting .progress::before { transform: scaleX(.06) }
  .play .progress::before { animation: fill 1.75s ease-in-out both }
  .play .recording { animation: record 1.75s both }
  .play .panel { animation: reveal .55s 1.8s cubic-bezier(.15,.83,.3,1.15) both }
  .play .action { animation: reveal .45s 2.45s both }
}
@keyframes fill { from { transform: scaleX(.06) } }
@keyframes record { 0%, 90% { opacity: 1 } 100% { opacity: 0 } }
@keyframes reveal { from { opacity: 0; transform: translate(22px,6px) scale(.93) } to { opacity: 1; transform: none } }
@media (max-width: 680px) {
  .result-offer { flex-direction: column-reverse; gap: 1rem; padding: 1.125rem }
  .offer-copy, .result-offer .install-button { width: 100% }
  .offer-title { font-size: 1.25rem }
}
</style>
