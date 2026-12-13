<template>
  <div class="podcast ym-hide-content">
    <form @submit.prevent="find">
      <label for="podcast-source">Find a podcast transcript</label>
      <p>Paste a public RSS feed or a Buzzsprout episode link. We’ll look for text the publisher has shared.</p>
      <div class="row">
        <input id="podcast-source" type="url" required v-model.trim="input" placeholder="Episode or RSS link" @input="reset" />
        <button type="submit" :disabled="busy || !input">{{ busy === 'feed' ? 'Looking…' : 'Find transcript' }}</button>
      </div>
      <button class="example" type="button" :disabled="!!busy" @click="example">Try a Podnews episode</button>
    </form>
    <template v-if="episodes.length">
      <label v-if="episodes.length > 1" for="episode">Choose an episode</label>
      <select v-if="episodes.length > 1" id="episode" v-model="index" @change="clearCaptions">
        <option :value="-1" disabled>Select from the feed</option>
        <option v-for="(item,i) in episodes" :key="i" :value="i">{{ item.title }}</option>
      </select>
      <div v-if="episode" class="episode">
        <h3>{{ episode.title }}</h3>
        <div class="row" v-if="episode.original">
          <a target="_blank" rel="noopener noreferrer" :href="episode.original">Open original transcript ↗</a>
          <button v-if="episode.vtt && !captions" type="button" :disabled="!!busy" @click="loadCaptions">{{ busy ? 'Loading…' : 'Search captions' }}</button>
        </div>
        <p v-else role="status">There’s no transcript link for this episode in the feed. Try the show notes or upload your own recording below.</p>
        <CaptionFinder v-if="captions" :text="captions" />
      </div>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, shallowRef, computed, onBeforeUnmount } from 'vue'
import { podcastSource, readPublicText, episodesFromRSS } from '../lib/podcastTranscript.mjs'
import CaptionFinder from './CaptionFinder.vue'
const input = ref('')
const error = ref('')
const busy = ref('')
const episodes = shallowRef([])
const index = ref(-1)
const episode = computed(() => episodes.value[index.value])
const captions = ref('')
let request
function clearCaptions() {
  request?.abort()
  request = null
  error.value = captions.value = busy.value = ''
}
function reset() {
  clearCaptions()
  episodes.value = []
  index.value = -1
}
onBeforeUnmount(clearCaptions)
function example() {
  input.value = 'https://weekly.podnews.net/1538779/episodes/20223122-acast-buys-libsyn-for-103-million-we-speak-to-the-ceos'
  find()
}
async function load(url, kind, commit) {
  const task = new AbortController()
  request = task
  busy.value = kind
  error.value = ''
  const timeout = setTimeout(() => task.abort(), 20000)
  try {
    const data = await readPublicText(url, task.signal)
    if (request === task) commit(data)
  } catch {
    if (request === task) error.value = kind === 'feed'
      ? 'Couldn’t open this feed. Check the public RSS address. Some hosts block browser requests.'
      : 'Couldn’t load the captions here. Open the original transcript instead.'
  } finally {
    clearTimeout(timeout)
    if (request === task) busy.value = ''
  }
}
function find() {
  reset()
  const source = podcastSource(input.value)
  if (!source) {
    error.value = 'Enter a public HTTPS RSS feed or a Buzzsprout episode link. For Apple Podcasts or Spotify, try the show’s website.'
    return
  }
  load(source.feed, 'feed', text => {
    const items = episodesFromRSS(text)
    if (!items.length) throw new Error('No episodes')
    if (source.guid) {
      const match = items.find(item => item.guid === source.guid)
      if (match) {
        episodes.value = [match]
        index.value = 0
        return
      }
      error.value = 'That episode is missing from this feed. Check the show notes or select another episode.'
    }
    episodes.value = items
    if (items.length === 1 && !source.guid) index.value = 0
  })
}
function loadCaptions() {
  load(episode.value.vtt, 'captions', text => {
    if (!/^WEBVTT\b/.test(text.trimStart()) || !text.includes('-->')) throw new Error('No cues')
    captions.value = text
  })
}
</script>

<style scoped>
.podcast { max-width:740px; margin:0 auto 1.5rem; border:1px solid var(--color-border); background:var(--color-surface); border-radius:16px; padding:clamp(16px,4vw,32px); color:var(--color-text); overflow-wrap:anywhere; box-sizing:border-box }
label,h3 { display:block; font-size:1.125rem; font-weight:650; line-height:1.38; margin:0 0 .65rem }
p { color:var(--color-text-secondary); margin:0 0 1rem; line-height:1.5 }
.row { display:flex; flex-wrap:wrap; gap:.75rem; align-items:center; justify-content:space-between }
input,select,button { padding:12px; font:inherit; font-size:16px; border-radius:10px; min-height:44px; box-sizing:border-box }
input,select { color:inherit; border:1px solid var(--color-border-strong); min-width:0; width:100%; background:var(--color-background) }
input { flex:1 1 190px }
button { border:0; background:#2563eb; color:#fff; cursor:pointer; font-weight:550 }
button:disabled { opacity:.65; cursor:default }
a,.example { color:var(--accent-primary); text-decoration:underline; text-underline-offset:3px }
.example { background:none; padding:0; font-size:.9375rem }
.episode { margin-top:.5rem; padding-top:1rem; border-top:1px solid var(--color-border) }
[role=alert] { color:var(--color-error); margin:1rem 0 0 }
@media (max-width:480px) { .row button { width:100% } }
</style>
