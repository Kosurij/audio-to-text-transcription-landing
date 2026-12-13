<template>
  <div class="recorder">
    <p class="recorder-title" role="status">
      <span v-if="phase === 'recording'" class="live-dot" aria-hidden="true"></span>
      {{ title }}
    </p>
    <template v-if="phase !== 'review'">
      <div class="signal">
        <div class="wave" aria-hidden="true">
          <span v-for="(value,i) in bars" :key="i" :style="{height: value+'%'}"></span>
        </div>
        <span class="time" role="timer">{{ time }}</span>
        <div class="wave mirrored" aria-hidden="true">
          <span v-for="(value,i) in bars" :key="i" :style="{height: value+'%'}"></span>
        </div>
      </div>
      <button v-if="phase === 'idle'" type="button" class="primary" :disabled="!supported" @click="start">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
          <rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6"/>
        </svg>
        {{ tabAudio ? 'Record tab audio' : 'Start recording' }}
      </button>
      <button v-else-if="phase === 'requesting'" type="button" class="secondary" @click="cancel">Cancel</button>
      <button v-else type="button" class="primary stop" :disabled="phase === 'stopping'" @click="stop">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>
        Stop recording
      </button>
      <p v-if="!error" class="note">{{ hint }}</p>
    </template>
    <template v-else>
      <audio ref="player" aria-label="Listen to your recording" :src="url" controls preload="metadata" @loadedmetadata="checkDuration"></audio>
      <div class="actions">
        <button type="button" class="secondary" :disabled="busy" @click="start">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
            <path d="M3 5v6h6M3 11a9 9 0 1 1 2.2 7"/>
          </svg>
          Record again
        </button>
        <TranscribeButton v-if="canTranscribe" type="button" class="primary" :busy="busy"
          :progress="state.status === 'uploading' ? state.progress : undefined" label="Transcribing…" @click="transcribe" />
        <a v-if="!canTranscribe || state.error" class="secondary" :download="recording.name" :href="url">Save audio</a>
      </div>
      <p v-if="info" class="note">{{ info }}</p>
      <p v-if="state.error" role="alert" class="note">{{ state.error }}</p>
    </template>
    <p v-if="error" class="note" role="alert">{{ error }}</p>
  </div>
</template>

<script setup>
import TranscribeButton from './TranscribeButton.vue'
import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { createMicrophoneRecorder, recordingFormat } from '../lib/microphoneRecorder.mjs'

const props = defineProps({ state: { type: Object, required: true }, tabAudio: Boolean })
const emit = defineEmits(['recorded', 'transcribe', 'capturing'])
const player = ref(null)
const phase = ref('idle')
watch(phase, value => emit('capturing', !['idle','review'].includes(value)))
const supported = ref(false)
const recording = shallowRef(null)
const url = ref('')
const error = ref('')
const info = ref('')
const seconds = ref(0)
const idleBars = [6, 10, 8, 15, 32, 18, 12, 24, 48, 73, 55, 33, 17, 25, 50, 84, 100, 62, 32, 50, 28, 12, 8, 6]
const bars = ref(idleBars)
const busy = computed(() => ['uploading', 'processing'].includes(props.state.status))
const canTranscribe = computed(() => props.state.file && !props.state.result && props.state.errorCode !== 'DAILY_PREVIEW_LIMIT')
const time = computed(() => {
  const count = Math.floor(seconds.value)
  return [Math.floor(count / 60), count % 60].map(n => String(n).padStart(2, '0')).join(':')
})
const title = computed(() => ({
  idle: props.tabAudio ? 'Record from a browser tab' : 'Speech to Text',
  requesting: props.tabAudio ? 'Choose the tab playing your video' : 'Waiting for microphone access',
  recording: props.tabAudio ? 'Recording tab audio' : 'Recording',
  stopping: 'Finishing recording…',
  review: busy.value ? (props.state.status === 'uploading' ? 'Uploading…' : 'Transcribing your recording…') : 'Your recording'
})[phase.value])
const hint = computed(() => {
  if (props.tabAudio) {
    if (phase.value === 'recording') return 'Play your video with sound, then stop before it repeats.'
    return 'Choose the video tab and turn on Share tab audio. Only the sound is recorded.'
  }
  if (phase.value === 'requesting') return 'Allow microphone access in your browser to start.'
  if (phase.value === 'recording') return 'Stop when you’re done to listen back.'
  return 'Your audio stays on this device until you click Transcribe.'
})

const recorder = createMicrophoneRecorder({
  tabAudio: props.tabAudio,
  onStart() {
    phase.value = 'recording'
    bars.value = idleBars.map(() => 5)
    seconds.value = 0
    info.value = ''
    if (recording.value) {
      URL.revokeObjectURL(url.value)
      recording.value = null
      url.value = ''
      emit('recorded', null)
    }
  },
  onTick(elapsed, level) {
    seconds.value = elapsed
    bars.value = [...bars.value.slice(1), Math.max(5, Math.round(level * 100))]
  },
  onFinish(file, elapsed, reason) {
    seconds.value = Math.ceil(elapsed)
    recording.value = file
    url.value = URL.createObjectURL(file)
    phase.value = 'review'
    info.value = reason || ''
    emit('recorded', file)
  },
  onError(message) {
    resetPhase()
    error.value = message
  }
})

function resetPhase() {
  phase.value = recording.value ? 'review' : 'idle'
  if (!recording.value) seconds.value = 0
  bars.value = idleBars
}
function start() {
  if (busy.value) return
  player.value?.pause()
  error.value = ''
  phase.value = 'requesting'
  recorder.start(props.state.config)
}
function stop() {
  phase.value = 'stopping'
  recorder.stop()
}
function cancel() {
  recorder.cancel()
  resetPhase()
}
function transcribe() {
  player.value?.pause()
  emit('transcribe')
}

// Chrome can treat a finished WebM blob as an infinite live stream until it seeks.
function checkDuration({ target }) {
  if (target.duration !== Infinity || !target.paused) return
  target.addEventListener('seeked', () => {
    if (target.paused) target.currentTime = 0
  }, { once: true })
  target.currentTime = seconds.value + 2
}

onMounted(() => {
  const devices = navigator.mediaDevices
  supported.value = !!((props.tabAudio ? devices?.getDisplayMedia : devices?.getUserMedia) && recordingFormat(null, window.MediaRecorder))
  if (!supported.value && props.tabAudio) error.value = 'Use Chrome on a computer to share tab audio, or choose Video file.'
  else if (!supported.value) error.value = window.isSecureContext
    ? 'This browser can’t record audio here. Try a different browser or upload an audio file on the home page.'
    : 'Open this page over HTTPS to use your microphone.'
  window.addEventListener('pagehide', cancel)
})
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', cancel)
  recorder.cancel()
  if (url.value) URL.revokeObjectURL(url.value)
})
</script>

<style scoped>
.recorder {
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  min-height:254px;
  padding:1.75rem 1rem;
  gap:1.05rem;
  text-align:center;
  border:1px solid var(--color-border);
  border-radius:1rem;
  background:var(--color-surface);
  color:var(--color-text);
}
.recorder-title {
  display:flex;align-items:center;gap:.5rem;
  font-size:1.25rem;font-weight:650;line-height:1.3;letter-spacing:-.02em;margin:0;
}
.live-dot { width:.625rem;height:.625rem;border-radius:50%;background:#e53947; }
.signal {
  width:min(100%, 30rem);
  display:flex;
  align-items:center;
  gap:clamp(.75rem, 3vw, 1.65rem);
}
.time {
  font-variant-numeric:tabular-nums;
  font-weight:550;
  font-size:clamp(2.125rem, 6vw, 2.875rem);
  letter-spacing:-.04em;
  line-height:1.2;
}
.wave {
  display:flex;
  flex:1;
  height:3rem;
  gap:clamp(1px, .34vw, 3px);
  align-items:center;
  mask-image:linear-gradient(to right, #0003, #000 68%);
}
.mirrored { transform:scaleX(-1); }
.wave span { flex:1; border-radius:5px; background:var(--accent-primary); }
@media (prefers-reduced-motion:no-preference) {
  .wave span {transition:height 80ms linear}
}
.actions { display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;justify-content:center; }
.recorder button, .recorder a {
  display:inline-flex;align-items:center;justify-content:center;gap:.5rem;
  padding:.75rem 1.25rem;min-height:46px;
  border:1px solid transparent;
  border-radius:12px;
  font:inherit;font-weight:550;font-size:.9375rem;
  line-height:1.3;
  cursor:pointer;text-decoration:none;
}
.recorder svg { width:20px; height:20px; flex:none; }
.recorder .primary { color:white;background:#2563eb;min-width:11.5rem; }
.recorder .primary:hover { background:#1d4ed8; }
.recorder .stop { background:#cf2940; }
.recorder .stop:hover { background:#b51b30; }
.recorder .secondary {
  color:var(--color-text);background:var(--color-surface-elevated);border-color:var(--color-border-strong);
}
.recorder .secondary:hover {border-color:var(--accent-primary)}
.recorder :focus-visible {outline:3px solid var(--accent-primary);outline-offset:3px}
.recorder button:disabled {opacity:.65;cursor:default}
.recorder audio {width:min(100%, 29rem);height:54px}
:global(html[data-theme='dark']) .recorder audio {color-scheme:dark}
.note {font-size:.875rem;line-height:1.45;margin:0;color:var(--color-text-secondary);max-width:52ch}
.note[role="alert"] {color:var(--color-error)}
@media (max-width:480px) {
  .recorder {padding:1.25rem .875rem;min-height:235px;gap:1rem}
  .wave span:nth-child(-n+8) {display:none}
  .recorder .actions {width:100%;gap:.5rem;}
  .recorder .actions > * {flex:1;min-width:0;padding:.625rem .3rem;font-size:.875rem}
  .actions svg {display:none}
  .actions .primary[aria-busy=true] {font-size:.75rem}
}
</style>
