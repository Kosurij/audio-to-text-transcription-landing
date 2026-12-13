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
    <div v-if="podcastPreview" class="excerpt">
      <p v-for="({ text, seconds }, i) in previewLines" :key="i"
         :class="{ found: hit && i + previewStart >= hit.first && i + previewStart <= hit.last }">
        <span v-if="seconds !== null" class="time">{{ timeLabel(seconds) }}</span>
        {{ text }}
      </p>
    </div>
    <div v-else class="transcript" ref="box" tabindex="0" role="region" aria-label="Full transcript">
      <p v-for="paragraph in paragraphs" :key="paragraph.first">
        <span v-for="(cue, i) in paragraph.lines" :key="i"
              :class="{ found: hit && paragraph.first + i >= hit.first && paragraph.first + i <= hit.last }"><span
          v-if="!youtube && cue.seconds !== null" class="time">{{ timeLabel(cue.seconds) }}</span>{{ (i ? ' ' : '') + cue.text }}</span>
      </p>
    </div>
    <div class="row">
      <a v-if="youtube && matchTime != null" :href="link(matchTime)" target="_blank" rel="noopener noreferrer">Play at {{ timeLabel(matchTime) }}</a>
      <button v-if="hit" type="button" @click="copy(selected, 'Quote copied')">Copy quote</button>
      <button v-if="hit && podcastPreview" type="button" @click="context = !context">{{ context ? 'Hide context' : 'Show context' }}</button>
      <button v-if="youtube && matchTime != null" class="share" type="button"
              @click="copy(link(matchTime), 'Link copied')">Copy link to {{ timeLabel(matchTime) }}</button>
      <button type="button" @click="copy(fullText, 'Text copied')">Copy all text</button>
      <span role="status">{{ status }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { timedLines, cueMatches, timeLabel } from '../lib/timedTranscript.mjs'
import { cueAtStart } from '../lib/youtubeTranscript.mjs'
const props = defineProps({ text: String, lines: Array, youtube: String, startAt: Number })
const cues = computed(() => props.lines || timedLines(props.text || ''))
const box = ref(null)
const anchor = computed(() => cueAtStart(cues.value, props.startAt))
const query = ref('')
const index = ref(0)
const status = ref('')
const matches = computed(() => cueMatches(cues.value, query.value))
const hit = computed(() => matches.value[index.value])
// Pasted podcast transcripts retain the compact quote and context controls.
const podcastPreview = computed(() => !props.youtube && !props.lines)
const context = ref(false)
const previewStart = computed(() => Math.max(0, (hit.value?.first ?? 0) - Number(context.value)))
const previewLines = computed(() => {
  if (!hit.value) return query.value.trim() ? [] : cues.value.slice(0, 3)
  return cues.value.slice(previewStart.value, hit.value.last + 1 + Number(context.value))
})
const matchTime = computed(() => hit.value ? cues.value[hit.value.first].seconds : null)
// Keep the original cue indices for search and links, but read YouTube text as prose.
const paragraphs = computed(() => {
  const groups = []
  let first = 0
  let length = 0
  cues.value.forEach(({text}, i) => {
    length += text.length
    if (!props.youtube || i === cues.value.length - 1 || (length >= 300 && /[.!?。！？]["’”)]?$/u.test(text))) {
      groups.push({ first, lines: cues.value.slice(first, i + 1) })
      first = i + 1
      length = 0
    }
  })
  return groups
})
const fullText = computed(() => paragraphs.value.map(p => p.lines.map(c => c.text).join(' ')).join(props.youtube ? '\n\n' : ' '))
const selected = computed(() => hit.value ? cues.value.slice(hit.value.first, hit.value.last + 1).map(c => c.text).join(' ') : '')
watch([query, cues], () => {
  const first = matches.value.findIndex(match => match.first >= anchor.value)
  index.value = first < 0 ? 0 : first
})
watch([hit, cues], async () => {
  await nextTick()
  const pane = box.value
  if (!pane) return
  const mark = pane.querySelector('.found')
  if (mark) {
    pane.scrollTop += mark.getBoundingClientRect().top - pane.getBoundingClientRect().top - (pane.clientHeight - mark.offsetHeight) / 2
  } else if (props.youtube && !query.value.trim()) {
    pane.scrollTop = 0
  }
})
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
.excerpt p { margin:0; font-size:1rem; line-height:1.55; padding:7px 10px; border-radius:6px; overflow-wrap:anywhere }
.transcript { max-height:clamp(16rem, 45vh, 30rem); overflow:auto; background:var(--color-background); border-radius:10px; padding:14px 16px; border:1px solid var(--color-border) }
.transcript p { margin:0; font-size:1rem; line-height:1.6; overflow-wrap:anywhere }
.transcript p + p { margin-top:.85em }
.found { background:#ffe99c; color:#332403 }
a { color:var(--accent-primary); text-underline-offset:3px }
a,.time { display:inline-block; font-weight:600; font-variant-numeric:tabular-nums; margin-right:6px }
</style>
