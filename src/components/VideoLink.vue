<template>
  <div class="link-box">
    <label for="clip-url">{{ platform }} video link</label>
    <div class="address">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" />
      </svg>
      <input id="clip-url" type="url" v-model="input" autocomplete="off" :placeholder="platform === 'Instagram' ? 'Paste a Reel or post link' : 'Paste a ' + platform + ' video link'" :disabled="locked" @input="pasteError = false" />
      <button type="button" :disabled="locked" @click="paste">Paste</button>
    </div>
    <p v-if="pasteError" role="alert">Paste the link into the field using your keyboard or the Paste menu.</p>
    <p v-else-if="input.trim() && !url" role="alert">Use the full https link to a video on {{ platform }}.</p>
    <p v-else-if="url"><a :href="url" target="_blank" rel="noopener noreferrer" @click="opened = true">Open {{ platform }} ↗</a> in another tab. Pause where you want to start, then come back here.</p>
    <p v-else-if="platform === 'YouTube'">Find a quote in captions you paste here, or record the sound from a video you have permission to transcribe.</p>
    <p v-else>On a computer, open the link and record the sound from its tab as the video plays. Use videos you have permission to transcribe.</p>
    <details v-if="platform === 'YouTube' && url">
      <summary>Use an existing YouTube transcript</summary>
      <p>Click Show transcript in the video description. Copy the lines with their times and paste them below. The text stays in your browser.</p>
      <textarea v-model="captions" rows="4" placeholder="Paste transcript with timestamps" aria-label="Paste transcript with timestamps" />
      <CaptionFinder v-if="captions.trim()" :text="captions" :youtube="url" />
    </details>
  </div>
  <slot v-if="opened" />
</template>

<script setup>
import { ref, computed, watch, defineAsyncComponent } from 'vue'
import { videoLink } from '../lib/videoTranscript.mjs'
const CaptionFinder = defineAsyncComponent(() => import('./CaptionFinder.vue'))
const props = defineProps({ platform: {type:String, required:true}, locked:Boolean })
const input = ref('')
const captions = ref('')
const opened = ref(false)
const pasteError = ref(false)
const url = computed(() => videoLink(input.value, props.platform))
watch(url, () => { opened.value = false; captions.value = '' })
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
label { font-size:1.125rem; font-weight:600; }
.address { display:flex; align-items:center; gap:10px; padding:7px 8px 7px 14px; margin:14px 0; background:var(--color-background); border-radius:12px; border:1px solid var(--color-border-strong); }
.address:focus-within { outline:2px solid var(--accent-primary); }
svg { flex-shrink:0; color:var(--color-text-secondary); }
input { flex:1; min-width:0; height:40px; outline:none; background:none; color:inherit; border:0; font:inherit; font-size:16px; }
button { font:inherit; font-weight:550; color:white; background:#2563eb; border:none; border-radius:8px; padding:10px 16px; cursor:pointer; }
button:disabled { opacity:.65; cursor:default; }
p { font-size:.9375rem; line-height:1.5; margin:0; color:var(--color-text-secondary); }
a { color:var(--accent-primary); font-weight:600; }
[role="alert"] { color:var(--color-error); }
details { border-top:1px solid var(--color-border); margin-top:18px; padding-top:14px; text-align:left }
summary { cursor:pointer; font-weight:550; color:var(--color-text) }
details p { margin:10px 0 }
textarea { display:block; font:inherit; font-size:1rem; width:100%; box-sizing:border-box; resize:vertical; border:1px solid var(--color-border-strong); background:var(--color-background); color:var(--color-text); padding:12px; border-radius:10px }
@media(max-width:420px) {svg {display:none} button {padding:8px 10px} }
</style>
