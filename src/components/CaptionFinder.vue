<template>
  <div class="finder" v-if="cues.length">
    <div class="row">
      <input class="ym-disable-keys" v-model="query" type="search" :placeholder="t.find" :aria-label="t.find"
             maxlength="150" @keydown.enter.prevent="move($event.shiftKey ? -1 : 1)" />
      <span role="status" v-if="query.trim()">{{ hit ? (index + 1) + t.of + matches.length : t.none }}</span>
      <template v-if="matches.length > 1">
        <button type="button" :aria-label="t.prevHit" @click="move(-1)">↑</button>
        <button type="button" :aria-label="t.nextHit" @click="move(1)">↓</button>
      </template>
    </div>
    <div class="transcript" ref="box" tabindex="0" role="region" :aria-label="t.full">
      <p v-for="paragraph in paragraphs" :key="paragraph.first">
        <span v-for="(cue, i) in paragraph.lines" :key="i"
              :class="{ found: hit && paragraph.first + i >= hit.first && paragraph.first + i <= hit.last }"><span
          v-if="!asProse && cue.seconds !== null" class="time">{{ timeLabel(cue.seconds) }}</span>{{ (i ? ' ' : '') + cue.text }}</span>
      </p>
    </div>
    <div class="row">
      <a v-if="youtube && matchTime != null" :href="link(matchTime)" target="_blank" rel="noopener noreferrer">{{ t.play }} {{ timeLabel(matchTime) }}</a>
      <button v-if="hit" type="button" @click="copy(selected, t.quoteCopied, 'quote')">{{ t.quote }}</button>
      <button v-if="youtube && matchTime != null" class="share" type="button"
              @click="copy(link(matchTime), t.linkCopied, 'timestamp')">{{ t.link }} {{ timeLabel(matchTime) }}</button>
      <button type="button" @click="copy(fullText, t.textCopied, 'full')">{{ t.all }}</button>
      <span role="status">{{ status }}</span>
    </div>
  </div>
</template>

<script setup>
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import { ref, computed, watch, nextTick } from 'vue'
import { cueAtStart, timedLines, cueMatches, timeLabel } from '../lib/timedTranscript.mjs'

const locale = useLocale();
const t = messages[locale].search;
const emit = defineEmits(['copied'])
const props = defineProps({ text: String, lines: Array, original: String, youtube: String, startAt: Number, prose: Boolean })
const cues = computed(() => props.lines || timedLines(props.text || ''))
const asProse = computed(() => props.prose || !!props.youtube)
const box = ref(null)
const anchor = computed(() => cueAtStart(cues.value, props.startAt))
const query = ref('')
const index = ref(0)
const status = ref('')
const matches = computed(() => cueMatches(cues.value, query.value))
const hit = computed(() => matches.value[index.value])
const matchTime = computed(() => hit.value ? cues.value[hit.value.first].seconds : null)
// Keep the original cue indices for search and links, but read video text as prose.
const paragraphs = computed(() => {
  const groups = []
  let first = 0
  let length = 0
  cues.value.forEach(({text}, i) => {
    length += text.length
    if (!asProse.value || i === cues.value.length - 1 || (length >= 300 && /[.!?。！？]["’”)]?$/u.test(text))) {
      groups.push({ first, lines: cues.value.slice(first, i + 1) })
      first = i + 1
      length = 0
    }
  })
  return groups
})
const fullText = computed(() => props.original ?? paragraphs.value.map(p => p.lines.map(c => c.text).join(' ')).join(asProse.value ? '\n\n' : ' '))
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
  } else if (asProse.value && !query.value.trim()) {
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
async function copy(value, message, kind) {
  try {
    await navigator.clipboard.writeText(value)
    status.value = message
    emit('copied', kind)
  } catch { status.value = t.select }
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
.transcript { max-height:clamp(16rem, 45vh, 30rem); overflow:auto; background:var(--color-background); border-radius:10px; padding:14px 16px; border:1px solid var(--color-border) }
.transcript p { margin:0; font-size:1rem; line-height:1.6; overflow-wrap:anywhere }
.transcript p + p { margin-top:.85em }
.found { background:#ffe99c; color:#332403 }
a { color:var(--accent-primary); text-underline-offset:3px }
a,.time { display:inline-block; font-weight:600; font-variant-numeric:tabular-nums; margin-right:6px }
</style>
