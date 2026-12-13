<template>
  <div class="finder" v-if="cues.length">
    <div class="row">
      <input v-model="query" type="search" placeholder="Find a phrase" aria-label="Find a phrase"
             maxlength="150" @keydown.enter.prevent="move($event.shiftKey ? -1 : 1)" />
      <span role="status" v-if="query.trim()">{{ hit ? (index + 1) + ' of ' + matches.length : 'No matches' }}</span>
      <template v-if="matches.length > 1">
        <button type="button" aria-label="Previous match" @click="move(-1)">↑</button>
        <button type="button" aria-label="Next match" @click="move(1)">↓</button>
      </template>
    </div>
    <div class="excerpt" v-if="range">
      <p v-for="({ text, seconds }, i) in excerpt" :key="i" :class="{ found: hit && i + start >= hit.first && i + start <= hit.last }">
        <a v-if="youtube && seconds !== null" :href="link(seconds)" target="_blank" rel="noopener noreferrer">{{ timeLabel(seconds) }}</a>
        <span v-else-if="seconds !== null" class="time">{{ timeLabel(seconds) }}</span>
        {{ text }}
      </p>
    </div>
    <div class="row">
      <button v-if="hit" type="button" @click="copy(selected, 'Quote copied')">Copy quote</button>
      <button v-if="hit && !youtube" type="button" @click="context = !context">{{ context ? 'Hide context' : 'Show context' }}</button>
      <button v-if="hit && youtube && cues[hit.first].seconds !== null" class="share" type="button"
              @click="copy(link(cues[hit.first].seconds), 'Link copied')">Copy link to {{ timeLabel(cues[hit.first].seconds) }}</button>
      <button type="button" @click="copy(cues.map(c => c.text).join(' '), 'Text copied')">Copy all text</button>
      <span role="status">{{ status }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { timedLines, cueMatches, timeLabel } from '../lib/timedTranscript.mjs'
const props = defineProps({ text: {type:String, required:true}, youtube:String })
const cues = computed(() => timedLines(props.text))
const query = ref('')
const context = ref(false)
const index = ref(0)
const status = ref('')
const matches = computed(() => cueMatches(cues.value, query.value))
const hit = computed(() => matches.value[index.value])
const range = computed(() => hit.value || (!query.value.trim() ? {first:0,last:1} : null))
const extra = computed(() => props.youtube || context.value || !hit.value ? 1 : 0)
const start = computed(() => Math.max(0, (range.value?.first ?? 0) - extra.value))
const excerpt = computed(() => range.value ? cues.value.slice(start.value, range.value.last + 1 + extra.value) : [])
const selected = computed(() => hit.value ? cues.value.slice(hit.value.first, hit.value.last + 1).map(c => c.text).join(' ') : '')
watch([query, cues], () => { index.value = 0 })
watch([query, cues, index], () => { status.value = '' })
function move(step) {
  const size = matches.value.length
  if (size) index.value = (index.value + step + size) % size
}
function link(seconds) {
  const url = new URL(props.youtube)
  url.searchParams.set('t', seconds + 's')
  return url.href
}
async function copy(value, message) {
  try {
    await navigator.clipboard.writeText(value)
    status.value = message
  } catch { status.value = 'Select the text or link to copy it manually.' }
}
</script>

<style scoped>
.finder { display:grid; gap:14px; color:var(--color-text); margin-top:1rem; text-align:left }
.row { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; font-size:.875rem; color:var(--color-text-secondary) }
input,button { border:1px solid var(--color-border-strong); border-radius:10px; padding:9px 12px; color:var(--color-text); background:var(--color-background); font:inherit }
input { font-size:1rem; flex:1; min-width:min(100%,150px) }
button { font-weight:550; cursor:pointer; min-width:38px }
button:hover { border-color:var(--accent-primary) }
.share { background:#2563eb; border-color:#2563eb; color:white }
.excerpt { max-height:16rem; overflow:auto }
.excerpt p { margin:0; font-size:1rem; line-height:1.55; padding:7px 10px; border-radius:6px; overflow-wrap:anywhere }
.found { background:#ffe99c; color:#332403 }
a,.time { display:inline-block; color:inherit; font-weight:600; font-variant-numeric:tabular-nums; margin-right:6px }
</style>
