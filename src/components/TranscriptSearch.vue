<template>
  <div class="review">
    <video v-if="url && !failed" :src="url" controls playsinline preload="metadata"
           :aria-label="t.video" @error="failed = true"></video>
    <p v-else-if="failed" class="notice">{{ t.open }}</p>
    <div class="search-panel">
      <div class="search-row">
        <label>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>
          </svg>
          <input class="ym-disable-keys" v-model="query" type="search" :placeholder="t.search" :aria-label="t.search"
                 maxlength="150" @keydown.enter.prevent="move($event.shiftKey ? -1 : 1)" />
        </label>
        <span v-if="query.trim()" class="count" role="status">{{ matches.length ? (index + 1) + t.of + matches.length : t.none }}</span>
        <template v-if="matches.length > 1">
          <button type="button" :aria-label="t.back" @click="move(-1)">↑</button>
          <button type="button" :aria-label="t.next" @click="move(1)">↓</button>
        </template>
      </div>
      <div ref="box" class="transcript-scroll" tabindex="0" role="region" :aria-label="t.text">
        <p class="transcript-text"><span v-for="(sentence,i) in sentences" :key="i" :class="{ current: i === active }">{{ sentence }}</span></p>
      </div>
      <div v-if="active !== undefined" class="selection">
        <button type="button" @click="copySentence">{{ copied ? t.copied : t.copy }}</button>
        <span v-if="copyError" role="alert">{{ t.manual }}</span>
        <span v-else role="status">{{ copied ? t.sentence : '' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { transcriptSentences, findSentences } from '../lib/videoTranscript.mjs'

const locale = useLocale();
const t = messages[locale].search;

const emit = defineEmits(['copied'])
const props = defineProps({ text: {type:String, required:true}, video: File })
const query = ref('')
const index = ref(0)
const url = ref('')
const failed = ref(false)
const box = ref(null)
const copied = ref(false)
const copyError = ref(false)
const sentences = computed(() => transcriptSentences(props.text))
const matches = computed(() => findSentences(sentences.value, query.value))
const active = computed(() => matches.value[index.value])
let timer

watch(() => props.video, (file, _, onCleanup) => {
  failed.value = false
  url.value = file ? URL.createObjectURL(file) : ''
  if (url.value) onCleanup(() => URL.revokeObjectURL(url.value))
}, { immediate: true })
watch(query, () => { index.value = 0 })
watch([query, active], async () => {
  copied.value = copyError.value = false
  await nextTick()
  const pane = box.value
  const mark = pane?.querySelector('.current')
  if (mark) pane.scrollTop += mark.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12
})
function move(step) {
  const total = matches.value.length
  if (total) index.value = (index.value + step + total) % total
}
async function copySentence() {
  const current = active.value
  if (current === undefined) return
  try {
    await navigator.clipboard.writeText(sentences.value[current].trim())
    if (current !== active.value) return
    copyError.value = false
    copied.value = true
    emit('copied')
    clearTimeout(timer)
    timer = setTimeout(() => { copied.value = false }, 2500)
  } catch { copyError.value = true }
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.review { display:grid; gap:1rem; color:var(--color-text); }
video { width:100%; max-height:310px; display:block; border-radius:14px; background:#0b1220; }
.search-panel { min-width:0; border:1px solid var(--color-border); border-radius:14px; background:var(--color-surface); }
.search-row,label,.selection { display:flex; align-items:center; gap:8px; }
.search-row,.selection { padding:10px 14px; flex-wrap:wrap; }
.search-row { border-bottom:1px solid var(--color-border); }
label { min-width:110px; flex:1; color:var(--color-text-secondary); }
label svg { flex:none }
input { font:inherit; font-size:16px; height:36px; width:100%; min-width:0; border:none; background:none; color:var(--color-text); }
input::placeholder { color:var(--color-text-secondary); }
button { min-height:36px; min-width:36px; border-radius:8px; border:1px solid var(--color-border-strong); background:var(--color-background); color:var(--color-text); font-size:16px; cursor:pointer; }
button:hover { border-color:var(--accent-primary); }
:focus-visible { outline:2px solid var(--accent-primary); outline-offset:2px; }
.count,.notice,.selection span { color:var(--color-text-secondary); font-size:.8125rem; }
.transcript-scroll { overflow:auto; max-height:275px; padding:16px; overscroll-behavior:contain; }
.transcript-text { white-space:pre-wrap; overflow-wrap:anywhere; font-size:1rem; line-height:1.75; margin:0; }
.current { background:#ffe99c; color:#332403; border-radius:3px; }
.selection { border-top:1px solid var(--color-border); gap:12px; }
.selection button { background:#2563eb; border:none; color:white; padding:7px 14px; font-size:14px; font-weight:550; }
.selection button:hover { background:#1d4ed8; }
@media(min-width:700px) {
  .review:has(video) { grid-template-columns: minmax(0, 34fr) minmax(0, 66fr); align-items:start; }
  video { min-height:210px; }
}
@media(max-width:480px) { .selection span:not([role="alert"]) {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)} }
</style>
