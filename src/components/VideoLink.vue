<template>
  <div class="link-box">
    <label for="clip-url">{{ platform }} video link</label>
    <div class="address">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" />
      </svg>
      <input id="clip-url" type="url" v-model="input" autocomplete="off" maxlength="2048" :placeholder="platform === 'Instagram' ? 'Paste a Reel or post link' : 'Paste a ' + platform + ' video link'" :disabled="locked" @keydown.enter.prevent="lookup" />
    </div>
    <p v-if="input.trim() && !url" role="alert">Use the full https link to a video on {{ platform }}.</p>
    <div v-if="!opened" class="action-row">
      <p class="hint" role="status">
        <span :class="{hidden:loading}">{{ youtube ? 'Find a phrase and share a link to it.' : 'Use videos you’re allowed to transcribe.' }}</span>
        <span v-if="loading">{{ youtube ? 'Looking for the transcript…' : 'Transcribing your video…' }}</span>
      </p>
      <TranscribeButton class="transcribe" type="button" :disabled="!url || locked" :busy="loading" @click="lookup" />
    </div>
    <div v-if="result" class="link-result">
      <p class="result-label" role="status"><a :href="url" target="_blank" rel="noopener noreferrer">{{ result.title || 'Open video on ' + platform }}</a></p>
      <CaptionFinder :lines="result.cues" :original="result.source === 'audio' ? result.text : undefined"
                     :youtube="youtube ? url : undefined" :start-at="result.start" prose />
    </div>
    <template v-if="message">
      <p role="alert">{{ message }}</p>
      <details v-if="youtube">
        <summary>Use an existing YouTube transcript</summary>
        <p>Open the video description, choose Show transcript and paste the lines with their times here.</p>
        <textarea v-model="captions" rows="4" maxlength="500000" placeholder="Paste transcript with timestamps" aria-label="Paste transcript with timestamps" />
        <CaptionFinder v-if="captions.trim()" :text="captions" :youtube="url" />
      </details>
      <p v-else-if="offerRecording"><a :href="url" target="_blank" rel="noopener noreferrer" @click="opened = true">Open {{ platform }} ↗</a> in another tab on your computer. Pause the video and come back here to record the tab audio, or choose Video file.</p>
    </template>
  </div>
  <slot v-if="!youtube && opened" />
</template>

<script setup>
import { getYoutubeTranscript } from '../lib/youtubeTranscript.mjs'
import { requestTranscript } from '../lib/linkTranscript.mjs'
import TranscribeButton from './TranscribeButton.vue'
import { ref, shallowRef, computed, watch, defineAsyncComponent, onBeforeUnmount } from 'vue'
import { socialVideoId, videoLink } from '../lib/videoTranscript.mjs'
const CaptionFinder = defineAsyncComponent(() => import('./CaptionFinder.vue'))
const props = defineProps({ platform: {type:String, required:true}, locked:Boolean })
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
  try {
    const transcript = await loadTranscript(link, task.signal)
    if (!task.signal.aborted) result.value = transcript
  } catch (error) {
    if (task.signal.aborted) return
    const serviceHint = {
      DAILY_PREVIEW_LIMIT: 'You’ve used your free transcription minutes for today. Try again tomorrow.',
      PREVIEW_CAPACITY_REACHED: 'We’ve reached today’s transcription limit. Please try again tomorrow.',
      PREVIEW_BUSY: 'We’re processing another recording. Try again in a moment.',
      busy: 'We’re processing other links. Try again in a moment.',
      rate_limited: 'Too many requests. Try again in a minute.',
      NO_SPEECH_DETECTED: 'We couldn’t hear any speech in this video.',
      NO_AUDIO_TRACK: 'We couldn’t find an audio track in this video.'
    }[error.message]
    offerRecording.value = !serviceHint
    const hint = serviceHint || {
      no_captions: youtube.value ? 'No public transcript was listed for this video.' : 'We couldn’t get the video or a public transcript. Try the link again.',
      login_required: props.platform + ' didn’t let us retrieve the text for this video.',
      FILE_TOO_LARGE: 'This video is too large to transcribe from a link.',
      VIDEO_UNAVAILABLE: 'We couldn’t open the video from this link.',
      PREVIEW_TIMEOUT: 'This video took too long to process. Try again.'
    }[error.message] || 'We couldn’t retrieve the text for this video.'
    message.value = youtube.value ? hint + ' You can paste a transcript below.' : hint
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
