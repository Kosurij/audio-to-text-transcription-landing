<template>
  <div class="podcast">
    <form @submit.prevent="transcribe" :aria-busy="busy">
      <label for="podcast-source">{{ t.podcast }}</label>
      <div class="address">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" />
        </svg>
        <input class="ym-disable-keys" id="podcast-source" type="url" required v-model.trim="input" autocomplete="off" maxlength="2048"
               :placeholder="t.podcastPlaceholder" />
      </div>
      <div class="actions">
        <p class="hint" role="status">
          <span :class="{hidden:busy}">{{ t.search }}</span>
          <span v-if="busy">{{ episode ? ui.transcript : ui.episodes }}</span>
        </p>
        <TranscribeButton class="transcribe" type="submit" :disabled="!input" :busy="busy" />
      </div>
    </form>
    <div v-if="episodes.length > 1" class="picker">
      <label for="episode">{{ t.choose }}</label>
      <select id="episode" v-model="index" @change="loadEpisode">
        <option :value="-1" disabled>{{ t.select }}</option>
        <option v-for="(item,i) in episodes" :key="i" :value="i">{{ item.title }}</option>
      </select>
    </div>
    <div v-if="episode" class="episode">
      <h3>{{ episode.title }}</h3>
      <template v-if="lines.length">
        <CaptionFinder @copied="analytics.track('preview_copy', $event)" :lines="lines" />
        <ToolResultOffer :page="page" source="podcast" @install="analytics.track('preview_extension_click')" />
      </template>
      <p v-else-if="!busy" role="status">
        <template v-if="episode.original">
          {{ t.display }}
          <a target="_blank" rel="noopener noreferrer" :href="episode.original">{{ t.publisher }}</a>
          {{ ui.orChoose }}
        </template>
        <template v-else-if="episode.id">{{ t.error }}</template>
        <template v-else>{{ t.noEpisode }}</template>
      </p>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup>
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import TranscribeButton from './TranscribeButton.vue'
import { ref, shallowRef, computed, watch, onBeforeUnmount, defineAsyncComponent } from 'vue'
import ToolResultOffer from './ToolResultOffer.vue'
import { previewAnalytics } from '../lib/previewAnalytics'
import { requestTranscript } from '../lib/linkTranscript.mjs'
import { buzzsproutId, podcastSource, readPublicText, episodesFromRSS, podcastLines } from '../lib/podcastTranscript.mjs'

const locale = useLocale();
const { ui } = messages[locale];
const t = messages[locale].tool;

const CaptionFinder = defineAsyncComponent(() => import('./CaptionFinder.vue'))
const props = defineProps({ page: {type:String, required:true} })
const analytics = previewAnalytics(props.page, locale, 'podcast')
const input = ref('')
const error = ref('')
const busy = ref(false)
const episodes = shallowRef([])
const index = ref(-1)
const episode = computed(() => episodes.value[index.value])
const lines = shallowRef([])
let request

function reset() {
  request?.abort()
  request = null
  lines.value = []
  busy.value = false
  error.value = ''
}
watch(input, () => {
  reset()
  episodes.value = []
  index.value = -1
}, { flush: 'sync' })
onBeforeUnmount(reset)

async function transcribe() {
  if (busy.value) return
  if (episode.value) return loadEpisode()
  const source = podcastSource(input.value)
  if (!source) {
    error.value = t.rss
    return
  }
  reset()
  const task = request = new AbortController()
  busy.value = true
  try {
    const directId = buzzsproutId(source.feed, source.guid)
    let items = []
    try {
      const xml = await readPublicText(source.feed, AbortSignal.any([task.signal, AbortSignal.timeout(directId ? 4000 : 20000)]))
      items = episodesFromRSS(xml)
    } catch (e) {
      if (!directId) throw e
    }
    if (task.signal.aborted) return
    const matches = source.guid ? items.filter(item => item.guid === source.guid) : items
    // A valid episode can be older than the publisher’s current RSS window.
    if (!matches.length && directId) matches.push({title:t.episode, guid:source.guid, sources:[]})
    if (!matches.length) {
      error.value = t.missing
      return
    }
    episodes.value = matches.map(item => ({...item, id:buzzsproutId(source.feed, item.guid)}))
    if (matches.length === 1) {
      index.value = 0
      return loadEpisode()
    }
  } catch {
    if (!task.signal.aborted) error.value = t.blocked
  } finally {
    if (request === task) busy.value = false
  }
}

async function loadEpisode() {
  reset()
  const task = request = new AbortController()
  busy.value = true
  // The feed can have many episodes and each episode can have fallback formats.
  // Count one attempt per chosen episode, regardless of how many requests it needs.
  analytics.track('preview_started')
  let failure = 'no_captions'
  const signal = AbortSignal.any([task.signal, AbortSignal.timeout(20000)])
  try {
    const {id, sources} = episode.value
    if (id) {
      try {
        const result = await requestTranscript('podcast', id, {signal})
        if (!signal.aborted) lines.value = result.cues
        return
      } catch (cause) {
        failure = cause
        if (signal.aborted) return
        // Try the publisher’s alternative text formats below.
      }
    }
    for (const { url, type } of sources) {
      try {
        const text = await readPublicText(url, signal)
        if (signal.aborted) return
        lines.value = podcastLines(text, type)
        if (lines.value.length) return
      } catch (cause) {
        failure = cause
        if (signal.aborted) return
        // A feed can offer another readable format for this episode.
      }
    }
  } finally {
    if (request === task && !task.signal.aborted) {
      busy.value = false
      if (lines.value.length) analytics.track('preview_succeeded', 'published')
      else analytics.failed('episode', signal.reason ?? failure)
    }
  }
}
</script>

<style scoped>
.podcast { color:var(--color-text); overflow-wrap:anywhere; text-align:left }
form { display:flex; flex-direction:column; justify-content:center; box-sizing:border-box; min-height:var(--source-panel-height); padding:clamp(16px,4vw,32px); border:1px solid var(--color-border); background:var(--color-surface); border-radius:16px }
label,h3 { display:block; font-size:1.125rem; font-weight:600; line-height:1.38; margin:0 }
p { color:var(--color-text-secondary); margin:0; line-height:1.5; font-size:.9375rem }
.address,.actions { display:flex; align-items:center; gap:10px }
.address,select { background:var(--color-background); border-radius:12px; border:1px solid var(--color-border-strong); padding:7px 14px; margin:14px 0 }
.address:focus-within { outline:2px solid var(--accent-primary) }
svg { flex-shrink:0; color:var(--color-text-secondary) }
input,select { color:inherit; font:inherit; font-size:16px; min-width:0; width:100%; box-sizing:border-box }
input { flex:1; height:40px; outline:none; background:none; border:0 }
select { min-height:44px }
button { font:inherit; font-weight:550; color:white; background:#2563eb; border:none; border-radius:8px; padding:10px 16px; cursor:pointer }
button:disabled { opacity:.65; cursor:default }
.actions { justify-content:space-between }
.hint { display:grid }
.hint span { grid-area:1 / 1; align-self:center }
.hint .hidden { visibility:hidden }
.transcribe { padding:13px 24px; border-radius:10px }
.episode,.picker,[role=alert] { margin-top:1rem }
.episode p { margin-top:.5rem }
[role=alert] { color:var(--color-error) }
@media (max-width:600px) {
  .actions { flex-direction:column; align-items:stretch; gap:12px }
}
@media (max-width:420px) { svg {display:none} }
</style>
