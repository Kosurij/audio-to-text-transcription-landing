<template>
  <div class="link-box">
    <label for="clip-url">{{ ui.videoLink.replace('{platform}', platform) }}</label>
    <div class="address">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" />
      </svg>
      <input class="ym-disable-keys" id="clip-url" type="url" v-model="input" autocomplete="off" maxlength="2048" :placeholder="platform === 'Instagram' ? t.reel : ui.pasteLink.replace('{platform}', platform)" :disabled="locked" @keydown.enter.prevent="lookup" />
    </div>
    <p v-if="input.trim() && !url" role="alert">{{ ui.fullLink.replace('{platform}', platform) }}</p>
    <div v-if="!opened" class="action-row">
      <p class="hint" role="status">
        <span :class="{hidden:loading}">{{ youtube ? linkHint || t.find : t.rights }}</span>
        <span v-if="loading">{{ youtube ? t.loading : t.wait }}</span>
      </p>
      <TranscribeButton class="transcribe" type="button" :disabled="!url || locked" :busy="loading" @click="lookup" />
    </div>
    <div v-if="result" class="link-result">
      <p class="result-label" role="status"><a :href="url" target="_blank" rel="noopener noreferrer">{{ result.title || ui.openVideo.replace('{platform}', platform) }}</a></p>
      <CaptionFinder @copied="analytics.track('preview_copy', $event)" :lines="result.cues" :original="result.text"
                     :youtube="youtube ? url : undefined" :start-at="result.start" prose />
      <ToolResultOffer :page="page" source="tab" :label="platform" @install="analytics.track('preview_extension_click')" />
    </div>
    <template v-if="message">
      <p role="alert">{{ message }}</p>
      <details v-if="youtube">
        <summary>{{ t.paste }}</summary>
        <p>{{ t.how }}</p>
        <textarea class="ym-disable-keys" v-model="captions" rows="4" maxlength="500000" :placeholder="t.times" :aria-label="t.times" />
        <CaptionFinder v-if="captions.trim()" @copied="manual.track('preview_copy', $event)" :text="captions" :youtube="url" />
      </details>
      <p v-else-if="offerRecording"><a :href="url" target="_blank" rel="noopener noreferrer" @click="opened = true">{{ ui.open.replace('{platform}', platform) }} ↗</a> {{ ui.anotherTab }}</p>
    </template>
  </div>
  <slot v-if="!input.trim() && !result && !message" name="fileOption" />
  <slot v-if="!youtube && opened" />
</template>

<script setup>
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import ToolResultOffer from './ToolResultOffer.vue'
import { previewAnalytics } from '../lib/previewAnalytics'
import { getYoutubeTranscript } from '../lib/youtubeTranscript.mjs'
import { requestTranscript } from '../lib/linkTranscript.mjs'
import TranscribeButton from './TranscribeButton.vue'
import { ref, shallowRef, computed, watch, defineAsyncComponent, onBeforeUnmount } from 'vue'
import { socialVideoId, videoLink } from '../lib/videoTranscript.mjs'

const locale = useLocale();
const { ui } = messages[locale];
const t = messages[locale].tool;
const CaptionFinder = defineAsyncComponent(() => import('./CaptionFinder.vue'))
const props = defineProps({ page: {type:String, required:true}, platform: {type:String, required:true}, linkHint:String, locked:Boolean })
const analytics = previewAnalytics(props.page, locale, props.platform.toLowerCase())
const manual = previewAnalytics(props.page, locale, 'manual')
const input = ref('')
const captions = ref('')
const opened = ref(false)
const url = computed(() => videoLink(input.value, props.platform))
const youtube = computed(() => props.platform === 'YouTube')
const loading = ref(false)
const message = ref('')
const offerRecording = ref(false)
const result = shallowRef(null)
let current
watch(url, () => {
  current?.abort()
  loading.value = false
  opened.value = false
  captions.value = ''
  result.value = null
  message.value = ''
}, { flush: 'sync' })
onBeforeUnmount(() => current?.abort())

async function loadTranscript(link, signal) {
  if (youtube.value) {
    return getYoutubeTranscript(link, {signal})
  }
  return requestTranscript(props.platform.toLowerCase(), socialVideoId(link, props.platform), {signal})
}

async function lookup() {
  if (!url.value || loading.value || props.locked || opened.value) return
  const task = new AbortController()
  current = task
  loading.value = true
  message.value = ''
  result.value = null
  const link = url.value
  analytics.track('preview_started')
  try {
    const transcript = await loadTranscript(link, task.signal)
    if (task.signal.aborted) return
    result.value = transcript
    analytics.track('preview_succeeded', transcript.source === 'audio' ? 'audio' : 'captions')
  } catch (error) {
    if (task.signal.aborted) return
    analytics.failed('lookup', error)
    const serviceHint = {
      __proto__: null,
      DAILY_PREVIEW_LIMIT: t.daily,
      PREVIEW_CAPACITY_REACHED: t.capacity,
      PREVIEW_BUSY: t.previewBusy,
      busy: t.busy,
      rate_limited: t.rate,
      NO_SPEECH_DETECTED: t.speech,
      NO_AUDIO_TRACK: t.track
    }[error.message]
    offerRecording.value = !serviceHint
    const hint = serviceHint || {
      __proto__: null,
      not_listed: t.none,
      no_captions: youtube.value ? t.none : t.noVideo,
      login_required: props.platform + t.denied,
      FILE_TOO_LARGE: t.largeVideo,
      VIDEO_UNAVAILABLE: t.unavailable,
      PREVIEW_TIMEOUT: t.timeout
    }[error.message] || t.failed
    message.value = youtube.value ? hint + t.below : hint
  } finally {
    if (task === current) loading.value = false
  }
}
</script>

<style scoped>
.link-box { display:flex; flex-direction:column; justify-content:center; box-sizing:border-box; min-height:var(--source-panel-height); padding:clamp(16px,4vw,32px); border:1px solid var(--color-border); border-radius:16px; background:var(--color-surface); color:var(--color-text); }
.link-box:not(:last-child) { margin-bottom:12px }
.link-box > label { font-size:1.125rem; font-weight:600; }
.address { display:flex; align-items:center; gap:10px; padding:7px 14px; margin:14px 0; background:var(--color-background); border-radius:12px; border:1px solid var(--color-border-strong); }
.address:focus-within { outline:2px solid var(--accent-primary); }
svg { flex-shrink:0; color:var(--color-text-secondary); }
.address input { flex:1; min-width:0; height:40px; outline:none; background:none; color:inherit; border:0; font:inherit; font-size:16px; }
button { font:inherit; font-weight:550; color:white; background:#2563eb; border:none; border-radius:8px; padding:10px 16px; cursor:pointer; }
button:disabled { opacity:.65; cursor:default; }
p { font-size:.9375rem; line-height:1.5; margin:0; color:var(--color-text-secondary); }
a { color:var(--accent-primary); font-weight:600; }
.link-result, .action-row + [role="alert"] { margin-top:1rem }
.action-row { display:flex; align-items:center; gap:12px; min-height:46px }
.hint { display:grid }
.hint span { grid-area:1 / 1; align-self:center }
.hint .hidden { visibility:hidden }
.transcribe { margin-left:auto; padding:13px 24px; border-radius:10px }
.result-label { overflow-wrap:anywhere; }
@media(max-width:600px) {
  .action-row { flex-direction:column; gap:8px; align-items:stretch }
  .transcribe { margin:0 }
}
[role="alert"] { color:var(--color-error); }
details { border-top:1px solid var(--color-border); margin-top:18px; padding-top:14px; text-align:left }
summary { cursor:pointer; font-weight:550; color:var(--color-text) }
details p { margin:10px 0 }
textarea { display:block; font:inherit; font-size:1rem; width:100%; box-sizing:border-box; resize:vertical; border:1px solid var(--color-border-strong); background:var(--color-background); color:var(--color-text); padding:12px; border-radius:10px }
@media(max-width:420px) {svg {display:none} }
</style>
