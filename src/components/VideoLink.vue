<template>
  <div class="link-box">
    <label for="clip-url">{{ platform }} video link</label>
    <div class="address">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" />
      </svg>
      <input id="clip-url" type="url" v-model="input" autocomplete="off" maxlength="2048" :placeholder="platform === 'Instagram' ? 'Paste a Reel or post link' : 'Paste a ' + platform + ' video link'" :disabled="locked" @input="pasteError = false" @keydown.enter.prevent="youtube && lookup()" />
      <button type="button" :disabled="locked" @click="paste">Paste</button>
    </div>
    <p v-if="pasteError" role="alert">Paste the link into the field using your keyboard or the Paste menu.</p>
    <p v-else-if="input.trim() && !url" role="alert">Use the full https link to a video on {{ platform }}.</p>
    <template v-if="youtube">
      <div class="action-row">
        <p v-if="loading" role="status">Looking for the text of this video…</p>
        <p v-else-if="!url" class="examples">Try <button type="button" @click="example">an English lesson at 5:35</button></p>
        <p v-else>Find a phrase and share a link to it.</p>
        <button class="transcribe" type="button" :disabled="!url || locked || loading" @click="lookup">Transcribe</button>
      </div>
      <div v-if="result" class="youtube-result">
        <p class="result-label" role="status"><a :href="url" target="_blank" rel="noopener noreferrer">{{ result.title || 'Open video on YouTube' }}</a></p>
        <CaptionFinder :lines="result.cues" :youtube="url" :start-at="result.start" />
      </div>
      <template v-if="message">
        <p role="alert">{{ message }}</p>
        <details>
          <summary>Use an existing YouTube transcript</summary>
          <p>Open the video description, choose Show transcript and paste the lines with their times here.</p>
          <textarea v-model="captions" rows="4" maxlength="500000" placeholder="Paste transcript with timestamps" aria-label="Paste transcript with timestamps" />
          <CaptionFinder v-if="captions.trim()" :text="captions" :youtube="url" />
        </details>
      </template>
    </template>
    <p v-else-if="url"><a :href="url" target="_blank" rel="noopener noreferrer" @click="opened = true">Open {{ platform }} ↗</a> in another tab. Pause where you want to start, then come back here.</p>
    <p v-else>On a computer, open the link and record the sound from its tab as the video plays. Use videos you have permission to transcribe.</p>
  </div>
  <slot v-if="!youtube && opened" />
</template>

<script setup>
import { ref, shallowRef, computed, watch, defineAsyncComponent, onBeforeUnmount } from 'vue'
import { videoLink } from '../lib/videoTranscript.mjs'
const CaptionFinder = defineAsyncComponent(() => import('./CaptionFinder.vue'))
const props = defineProps({ platform: {type:String, required:true}, locked:Boolean })
const input = ref('')
const captions = ref('')
const opened = ref(false)
const pasteError = ref(false)
const url = computed(() => videoLink(input.value, props.platform))
const youtube = computed(() => props.platform === 'YouTube')
const loading = ref(false)
const message = ref('')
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

function example() {
  input.value = 'https://www.youtube.com/watch?v=P26AE7NLx4Q&t=335s'
  lookup()
}
async function lookup() {
  if (!url.value || loading.value || props.locked) return
  pasteError.value = false
  const task = new AbortController()
  current = task
  loading.value = true
  message.value = ''
  result.value = null
  const link = url.value
  try {
    const { getYoutubeTranscript } = await import('../lib/youtubeTranscript.mjs')
    const transcript = await getYoutubeTranscript(link, { signal: task.signal })
    if (!task.signal.aborted) result.value = transcript
  } catch (error) {
    if (task.signal.aborted) return
    const hint = {
      no_captions: 'YouTube lists no text for this video.',
      login_required: 'YouTube didn’t let us retrieve the text for this video.',
      rate_limited: 'Too many requests. Try again in a minute.'
    }[error.message] || 'We couldn’t retrieve the text for this video.'
    message.value = hint + ' You can paste a transcript below.'
  } finally {
    if (task === current) loading.value = false
  }
}
async function paste() {
  try {
    const value = await navigator.clipboard.readText()
    if (props.locked) return
    input.value = value.trim()
    pasteError.value = !input.value
  } catch { pasteError.value = true }
}
</script>

<style scoped>
.link-box { display:flex; flex-direction:column; justify-content:center; box-sizing:border-box; min-height:var(--source-panel-height); padding:clamp(16px,4vw,32px); border:1px solid var(--color-border); border-radius:16px; background:var(--color-surface); color:var(--color-text); }
.link-box:not(:last-child) { margin-bottom:12px }
.link-box > label { font-size:1.125rem; font-weight:600; }
.address { display:flex; align-items:center; gap:10px; padding:7px 8px 7px 14px; margin:14px 0; background:var(--color-background); border-radius:12px; border:1px solid var(--color-border-strong); }
.address:focus-within { outline:2px solid var(--accent-primary); }
svg { flex-shrink:0; color:var(--color-text-secondary); }
.address input { flex:1; min-width:0; height:40px; outline:none; background:none; color:inherit; border:0; font:inherit; font-size:16px; }
button { font:inherit; font-weight:550; color:white; background:#2563eb; border:none; border-radius:8px; padding:10px 16px; cursor:pointer; }
button:disabled { opacity:.65; cursor:default; }
p { font-size:.9375rem; line-height:1.5; margin:0; color:var(--color-text-secondary); }
a { color:var(--accent-primary); font-weight:600; }
.youtube-result, .action-row + [role="alert"] { margin-top:1rem }
.examples button { color:var(--accent-primary); background:transparent; padding:0; text-decoration:underline; text-underline-offset:3px; font-weight:500; }
.action-row { display:flex; align-items:center; gap:12px; min-height:46px }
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
@media(max-width:420px) {svg {display:none} button {padding:8px 10px} }
</style>
