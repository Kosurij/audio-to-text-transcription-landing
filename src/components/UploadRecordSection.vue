<template>
  <slot name="banner" :mpegExtensionOption="mpegExtensionOption" />
  <section ref="section" id="try-transcription" class="preview-section" :class="{ 'preview-section--embedded': mode !== 'all' }" :aria-labelledby="titleId">
    <div class="preview-container">
      <div v-if="mode === 'all'" class="section-heading">
        <h2 id="preview-title">{{ t.title }}</h2>
        <p>{{ t.intro }}</p>
      </div>

      <div class="preview-panel ym-hide-content">
        <div class="preview-content" :class="{ 'has-source-switch': !!$slots.source }">
        <noscript>{{ t.js }}</noscript>
        <slot name="source" :state="state" :busy="busy" />
        <slot v-if="mode === 'microphone'" name="recorder" :state="state" :select="select" :submit="submit" />
        <form v-else @submit.prevent="submit" :aria-busy="busy">
          <input ref="fileInput" class="sr-only ym-disable-keys" tabindex="-1" type="file" :accept="accept" aria-hidden="true" @change="choose" @cancel="fromHero = false" />
          <div class="file-area" :class="{'has-file': state.file, 'is-dragging': dragging}" @dragover.prevent @drop.prevent>
            <div class="file-track">
              <button ref="dropArea" type="button" class="file-pane drop-pane" :inert="!!state.file" :aria-hidden="state.file ? 'true' : undefined" :aria-label="filePickerLabel" aria-describedby="preview-file-limits" @click="openFileDialog" @dragover.prevent="dragging = canChoose && !state.file" @dragleave.prevent="dragging = false" @drop.prevent.stop="drop">
                <svg class="upload-icon" aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></svg>
                <span class="drop-heading">{{ dropHeading }}</span>
                <span class="primary-link choose-file">{{ filePickerLabel }}</span>
                <span v-if="mode === 'video' && extensions.length" id="preview-file-limits" class="size-badge video-limits">
                  <span v-if="videoFormats">{{ videoFormats }} {{ t.upTo }} {{ videoMaxSize }} {{ t.unit }}</span>
                  <span v-if="extensions.includes('mpeg')" class="mpeg-limit" :class="{ 'mpeg-limit--active': mpegExtensionOption }">
                    MPEG {{ t.upTo }} {{ mpegMaxSize }} {{ t.unit }}
                  </span>
                </span>
                <span v-else id="preview-file-limits" class="size-badge">
                  <template v-if="mode === 'audio' && commonFormats">{{ commonFormats }} · </template>{{ t.max }} {{ maxSize }} {{ t.unit }}
                </span>
              </button>
              <div ref="selectedPane" tabindex="-1" class="file-pane selected-pane" :inert="!state.file" :aria-hidden="state.file ? undefined : 'true'">
                <button class="remove-file" type="button" :disabled="busy" :aria-label="t.remove" @click="remove">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path stroke-linecap="round" d="m6 6 12 12M6 18 18 6" /></svg>
                </button>
                <div class="file-summary">
                  <div class="file-icon" aria-hidden="true">
                    <svg viewBox="0 0 40 48" fill="none"><path d="M8 2h17l12 12v28a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z" stroke="currentColor" stroke-width="1.8"/><path d="M25 2v9a4 4 0 0 0 4 4h8" stroke="currentColor" stroke-width="1.8"/></svg>
                    <span>{{ fileExtension }}</span>
                  </div>
                  <div class="file-info">
                    <p class="file-name" :title="displayFile?.name">{{ displayFile?.name }}</p>
                    <p class="file-size">{{ displayFile ? formatSize(displayFile.size) : '' }}<template v-if="!readingDuration"> · {{ shownDuration }}</template></p>
                  </div>
                </div>
                <div class="file-actions">
                  <span class="sr-only" role="status">{{ processingMessage }}</span>
                  <span v-if="state.status === 'uploading'" class="sr-only" role="progressbar" :aria-label="t.progress" :aria-valuenow="state.progress"></span>
                  <div v-if="state.errorCode === 'DAILY_PREVIEW_LIMIT'" class="demo-limit" role="status">
                    <p class="limit-heading">{{ t.limit }}</p>
                    <p class="limit-description">{{ t.limitText }}</p>
                    <a v-bind="limitStoreLink" target="_blank" rel="noopener noreferrer" class="extension-cta limit-cta" @click="track('preview_limit_extension_click')"><span class="cta-label">{{ t.add }}</span></a>
                  </div>
                  <template v-else-if="state.error && state.file">
                    <p class="error-message" role="alert"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 7v6m0 3v1"/></svg><span>{{ localizedError(locale, state.error, state.errorCode) }}</span></p>
                    <button v-if="state.errorCode === 'PREVIEW_TOOLS_LOAD_FAILED'" class="retry-button" type="button" @click="reloadPage">{{ t.reload }}</button>
                    <button v-else-if="needsNewFile(state.errorCode)" class="retry-button" type="button" @click="fileInput.click()">{{ filePickerLabel }}</button>
                    <button v-else class="retry-button" type="submit">{{ t.retry }}</button>
                  </template>
                  <span v-else-if="state.result" class="success-status" role="status">✓ {{ t.ready }}</span>
                  <TranscribeButton v-else class="primary-link transcribe-button" type="submit"
                    :busy="busy || readingDuration" :label="processingMessage"
                    :progress="state.status === 'uploading' ? state.progress : undefined" />
                </div>
              </div>
            </div>
          </div>
          <p v-if="mpegExtensionOption && $slots.banner" class="mpeg-alternative">
            {{ t.mpeg }}
          </p>
          <p v-else-if="state.error && !state.file" class="error-message validation-error" role="alert">{{ localizedError(locale, state.error, state.errorCode) }}</p>
        </form>

        <p v-if="allowance && !state.result && !state.error" class="demo-allowance">{{ allowance }}</p>

        <div v-if="state.result" class="result" role="region" :aria-label="t.transcript">
          <div class="result-heading">
            <div class="result-actions"><button type="button" @click="copy"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>{{ actionStatus ? t.copied : t.copy }}</button></div>
          </div>
          <slot name="transcript" :text="state.result.text" :file="state.file" :copyQuote="copyQuote">
            <div class="transcript-scroll" tabindex="0" role="region" :aria-label="t.text"><p class="transcript-text">{{ state.result.text }}</p></div>
          </slot>
          <Teleport to="body"><div class="copy-notification" :class="{'is-visible': actionStatus}" role="status" aria-live="polite" aria-atomic="true"><span v-if="actionStatus"><span aria-hidden="true">✓</span> {{ actionStatus }}</span></div></Teleport>
          <p v-if="copyError" class="small-note" role="alert">{{ t.manual }}</p>
          <ToolResultOffer v-if="page !== 'home'" :page="page" :source="source"
            :label="mode === 'video' ? messages[locale].tool.video : undefined"
            @install="track('preview_extension_click')" />
          <div v-else class="complete-note">
            <div class="extension-copy">
              <p class="extension-title">{{ t.more }}</p>
              <ul class="extension-benefits">
                <li>{{ t.edit }}</li>
                <li>{{ t.background }}</li>
                <li>{{ t.download }}</li>
                <li>{{ t.summary }}</li>
                <li>{{ t.history }}</li>
                <li>{{ t.times }}</li>
              </ul>
            </div>
            <a v-bind="resultStoreLink" target="_blank" rel="noopener noreferrer" class="extension-cta" @click="track('preview_extension_click')"><span class="cta-label">{{ t.add }}</span></a>
          </div>
        </div>
        </div>
      </div>

    </div>
  </section>
</template>

<script setup>
import { localizedError } from '../i18n/errors'
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import TranscribeButton from './TranscribeButton.vue'
import {computed,onMounted,onBeforeUnmount,reactive,ref,watch,nextTick} from 'vue'
import ToolResultOffer from './ToolResultOffer.vue'
import { previewAnalytics } from '../lib/previewAnalytics'
import {demoAllowance,needsNewFile,createPreviewController,getMpegPreviewFileLimit,getPreviewExtensions,initialPreviewState,previewFileDefaults,videoPreviewMaxBytes} from '../lib/transcriptionPreview.mjs'
import {storeInstallLink} from '../lib/storeInstall'

const props = defineProps({
  locale: String,
  mode: { type: String, default: 'all' },
  titleId: { type: String, default: 'preview-title' },
  page: { type: String, default: 'home' },
})
const locale = useLocale(props.locale)
const { ui } = messages[locale];
const t = messages[locale].upload;
const state=reactive(initialPreviewState())
const source = computed(() => props.mode !== 'microphone' ? 'file' : props.page === 'speech_to_text' ? 'microphone' : 'tab')
const analytics = computed(() => previewAnalytics(props.page, locale, source.value))
const controller = createPreviewController({
  state,
  get mode() { return props.mode },
  onStart() { analytics.value.track('preview_started') },
})
const dropArea=ref(null)
const fileInput=ref(null), dragging=ref(false), actionStatus=ref(''),copyError=ref(false)
const duration=ref(null), readingDuration=ref(false)
const lastFile=ref(null), lastDuration=ref(t.unknown)
watch(() => props.mode, () => {
  if (state.file || state.error) controller.select(null)
  lastFile.value = null
  dragging.value = false
})
const displayFile=computed(()=>state.file || lastFile.value)
const fileExtension=computed(()=>displayFile.value?.name.split('.').pop().toUpperCase() || '')
const shownDuration=computed(()=>state.file ? durationLabel.value : lastDuration.value)
let notificationTimer
const durationLabel=computed(()=>{
  if(readingDuration.value) return t.duration
  if(duration.value===null) return t.unknown
  const seconds=Math.round(duration.value)
  return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')} ${ui.min}`
})
watch(()=>state.file,(file,previous,onCleanup)=>{
  clearTimeout(notificationTimer);actionStatus.value='';copyError.value=false
  if(props.mode === 'microphone') return
  duration.value=null
  readingDuration.value=!!file
  if(!file) return
  lastFile.value=file
  const url=URL.createObjectURL(file)
  const media=document.createElement('video')
  media.preload='metadata'
  let finished=false
  const finish=(value)=>{
    if(finished)return
    finished=true
    clearTimeout(timer)
    media.onloadedmetadata=null;media.onerror=null
    media.removeAttribute('src');media.load();URL.revokeObjectURL(url)
    duration.value=value;readingDuration.value=false
  }
  const timer=setTimeout(()=>finish(null),10000)
  media.onloadedmetadata=()=>finish(Number.isFinite(media.duration)&&media.duration>0?media.duration:null)
  media.onerror=()=>finish(null)
  onCleanup(()=>finish(null))
  media.src=url
})
const busy = computed(() => controller.busy)
const processingMessage = computed(() => {
  if (state.status === 'preparing') return t.extract
  if (state.status === 'uploading') return t.upload
  if (state.status === 'processing') return t.transcribing
  return state.file && readingDuration.value ? t.reading : ''
})
const canChoose=computed(()=>!busy.value)
// Caption and podcast lookups have separate rules. Show the quota only for audio processing.
const allowance = computed(() => {
  if (state.status === 'disabled' || (props.mode === 'microphone' && props.page !== 'speech_to_text')) return ''
  return demoAllowance(t.allowance, state.config, locale)
})
const maxSize=computed(()=>Math.round((state.config?.maxFileBytes||previewFileDefaults.maxFileBytes)/1024/1024))
const extensions = computed(() => getPreviewExtensions(state.config, props.mode))
const commonFormats = computed(() => extensions.value.slice(0, 3).join(', ').toUpperCase())
const accept = computed(() => extensions.value.map(extension => `.${extension}`).join(','))
const videoMaxSize = videoPreviewMaxBytes / 1024 / 1024
const mpegMaxSize = computed(() => Math.round(getMpegPreviewFileLimit(state.config ?? undefined) / 1024 / 1024))
const videoFormats = computed(() => extensions.value
  .filter(extension => extension !== 'mpeg')
  .map(extension => extension === 'webm' ? 'WebM' : extension.toUpperCase())
  .join(', '))
const fileLabels = {
  all: { dropHeading: t.all, filePickerLabel: t.pick },
  video: { dropHeading: t.video, filePickerLabel: t.pickVideo },
  audio: { dropHeading: props.page === 'podcast_transcript' ? t.podcast : t.audio, filePickerLabel: t.pickAudio },
}
const dropHeading = computed(() => fileLabels[props.mode]?.dropHeading)
const filePickerLabel = computed(() => fileLabels[props.mode]?.filePickerLabel)
const resultStoreLink = storeInstallLink('preview_result', props.page, 'referral', locale)
const limitStoreLink = storeInstallLink('preview_limit', props.page, 'referral', locale)
const mpegExtensionOption = computed(() => state.errorCode === 'MPEG_EXTENSION_OPTION')
function track(event, kind) { analytics.value.track(event, kind) }
function copyQuote() { track('preview_copy', 'quote') }
function select(file) { controller.select(file); if(state.file) track('preview_file_selected') }
const section = ref(null)
const selectedPane = ref(null)
let fromHero = false
function pickFromHero() {
  if (!fileInput.value || state.file || busy.value) return
  fromHero = true
  fileInput.value.click()
}
defineExpose({
  pickFromHero, maxSize, hasFile: computed(() => !!state.file),
  config: computed(() => state.config),
  formatCount: computed(() => extensions.value.length),
  available: computed(() => state.config?.enabled),
})

async function choose(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  const reveal = fromHero
  fromHero = false
  if (!file) return
  select(file)
  if (reveal) {
    await nextTick()
    const target = state.file ? selectedPane.value : dropArea.value
    target?.focus({ preventScroll: true })
    section.value?.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
}
function drop(event) { dragging.value=false; if(canChoose.value && !state.file) { if(event.dataTransfer.files.length!==1) {state.errorCode='SINGLE_FILE';state.error=t.single;return} select(event.dataTransfer.files[0]) } }
function openFileDialog() { fromHero = false; if(canChoose.value && !state.file) fileInput.value?.click() }
function reloadPage() { window.location.reload() }
async function remove() { if(busy.value)return;lastDuration.value=durationLabel.value;controller.select(null);await nextTick();dropArea.value?.focus({preventScroll:true}) }
async function submit() {
  if (busy.value || readingDuration.value || !state.file || needsNewFile(state.errorCode)) return
  const outcome = await controller.submit()
  if (!outcome) return // Validation failed, or this component was disposed.
  if (outcome.stage === 'success') track('preview_succeeded', 'audio')
  else analytics.value.failed(outcome.stage, outcome.error)
}
function formatSize(bytes) {return bytes<1024*1024?`${Math.ceil(bytes/1024)} ${ui.kb}`:`${(bytes/1024/1024).toFixed(1)} ${t.unit}`}
async function copy() {const copiedResult=state.result;if(!copiedResult)return;copyError.value=false;actionStatus.value='';try {await navigator.clipboard.writeText(copiedResult.text);if(state.result!==copiedResult)return;clearTimeout(notificationTimer);actionStatus.value=t.success;notificationTimer=setTimeout(()=>{actionStatus.value=''},3000);track('preview_copy', 'full')}catch{if(state.result===copiedResult)copyError.value=true}}
onMounted(()=>controller.init())
onBeforeUnmount(()=>{controller.dispose();clearTimeout(notificationTimer)})
</script>

<style scoped>
.preview-section{padding:var(--section-padding) 0;background:var(--color-background);scroll-margin-top:100px}
.preview-container{max-width:1000px;margin:0 auto;padding:0 24px}
.section-heading{text-align:center;margin-bottom:var(--section-heading-gap)}
h2{font-size:clamp(1.75rem,4vw,2.75rem);font-weight:800;letter-spacing:-.03em;line-height:1.2;color:var(--color-text);margin:12px 0}
.section-heading p{font-size:1.125rem;line-height:1.6;color:var(--color-text-secondary);margin:0}
.demo-allowance{margin:12px auto 0;text-align:center;font-size:.875rem;line-height:1.5;color:var(--color-text-secondary)}
.preview-panel{max-width:740px;margin:0 auto}
.preview-panel button,.preview-panel input{font-family:inherit}
.has-source-switch { --source-panel-height: 15rem }
.has-source-switch .file-pane { min-height:calc(var(--source-panel-height) - 4px) }
@media (max-width: 420px) {
  .has-source-switch { --source-panel-height:16.5rem }
}
.file-area{box-sizing:border-box;overflow:hidden;border:2px dashed var(--color-border);border-radius:16px;background:var(--color-surface);transition:border-color .2s,background .2s}
.file-area.has-file{border-style:solid;background:var(--color-surface-elevated)}
.file-area:not(.has-file):hover,.file-area.is-dragging{border-color:var(--accent-primary);background:color-mix(in srgb,var(--accent-primary) 6%,var(--color-surface))}
.file-area:has(.drop-pane:focus-visible){outline:3px solid var(--accent-primary);outline-offset:4px}
.file-track{display:flex;width:200%;transform:translateX(0);transition:transform .52s cubic-bezier(.22,1,.36,1)}
.has-file .file-track{transform:translateX(-50%)}
.file-pane{box-sizing:border-box;width:50%;min-height:clamp(196px,calc(27vw - 4px),232px);padding:16px;flex-shrink:0;color:var(--color-text)}
.drop-pane {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(.875rem, 1.5vw, 1.375rem);
  border: 0;
  background: transparent;
  cursor: pointer;
  outline: none;
  text-align: center;
}
.upload-icon{flex-shrink:0;color:var(--accent-primary)}
.drop-heading{font-size:20px;font-weight:650;line-height:1.3;letter-spacing:-.2px}
.size-badge{font-size:12px;line-height:1.3;color:var(--color-text-secondary)}
.selected-pane{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center}
.file-summary{display:flex;align-items:center;gap:12px;max-width:100%;padding:0 22px}
.file-icon{position:relative;flex:none;width:42px;height:48px;color:var(--color-border-strong)}
.file-icon svg{width:40px;height:48px}
.file-icon span{position:absolute;left:-3px;bottom:7px;padding:5px 4px;min-width:30px;box-sizing:border-box;border-radius:3px;background:#2563eb;color:#fff;font-size:10px;font-weight:700;line-height:1;letter-spacing:.2px}
.file-info{min-width:0;text-align:left}
.file-name{max-width:min(420px,calc(100vw - 170px));margin:0;font-size:16px;font-weight:500;line-height:1.4;color:var(--color-text);white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.file-size{margin:4px 0 0;font-size:13px;line-height:1.4;color:var(--color-text-secondary)}
.remove-file{position:absolute;right:10px;top:10px;display:grid;place-items:center;width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:var(--color-text-secondary);cursor:pointer}
.remove-file:hover:not(:disabled){background:var(--color-border);color:var(--color-text)}
.remove-file:disabled{opacity:.4;cursor:default}
.file-actions{width:100%;max-width:520px;min-width:0;text-align:center}
.primary-link{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:200px;max-width:100%;min-height:40px;padding:10px 24px;border:0;border-radius:11px;background:#2563eb;color:#fff;font-size:14px;font-weight:500;cursor:pointer;transition:background .15s,box-shadow .15s}
.primary-link:hover{background:#1d4ed8;box-shadow:0 3px 12px #2563eb24}
.primary-link:active{box-shadow:none}
.error-message{margin:0 0 6px;font-size:13px;line-height:1.5;color:var(--color-text-secondary);text-align:center}
.file-actions .error-message{display:flex;align-items:flex-start;gap:7px;width:fit-content;max-width:min(100%,45ch);margin-inline:auto;text-align:left}
.error-message svg{width:17px;height:17px;flex:none;color:var(--color-error);margin-top:1px}
.error-message span{min-width:0;max-height:6em;overflow-y:auto;overflow-wrap:anywhere;scrollbar-width:thin}
.retry-button{min-height:24px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--accent-primary);font-size:13px;font-weight:500;cursor:pointer}
.retry-button:hover{text-decoration:underline}
.demo-limit{text-align:center}
.limit-heading{margin:0 0 3px;font-size:15px;font-weight:700;color:var(--color-text)}
.limit-description{margin:0 0 8px;font-size:12px;line-height:1.4;color:var(--color-text-secondary)}
.extension-cta.limit-cta{min-height:34px;padding:7px 20px;font-size:13px}
.validation-error{margin:12px 0 0;color:var(--color-error)}
.success-status{font-size:13px;line-height:1.5;color:#15803d}
:global(html[data-theme='dark']) .success-status{color:#86efac}
.result{margin-top:20px}
.result-heading{display:flex;align-items:center;margin-bottom:12px}
.result-actions button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--accent-primary) 35%,var(--color-border));border-radius:9px;background:color-mix(in srgb,var(--accent-primary) 8%,var(--color-surface-elevated));color:var(--color-text);font-size:13px;font-weight:500;cursor:pointer;transition:background .16s,border-color .16s,box-shadow .16s}
.result-actions button svg{width:17px;height:17px;flex-shrink:0;color:var(--accent-primary)}
.result-actions button:hover{border-color:var(--accent-primary);background:color-mix(in srgb,var(--accent-primary) 17%,var(--color-surface-elevated));box-shadow:0 3px 12px #2563eb20}
.result-actions button:active{box-shadow:none}
.transcript-scroll{box-sizing:border-box;max-height:300px;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;border:1px solid var(--color-border);border-radius:14px;background:var(--color-surface);padding:20px 24px;scrollbar-width:thin;scrollbar-color:var(--color-border-strong) transparent}
.transcript-text{margin:0;font-size:15px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--color-text);user-select:text}
.small-note{font-size:13px;line-height:1.5;color:var(--color-text-secondary)}
.complete-note{display:flex;align-items:center;gap:24px;padding:24px;margin-top:24px;border:1px solid var(--color-border);border-radius:16px;background:linear-gradient(120deg,#2563eb0d,#8b5cf612)}
.extension-copy{flex:1;min-width:0}
.extension-copy .extension-title{font-size:18px;font-weight:700;color:var(--color-text);margin:0 0 8px;line-height:1.4}
.extension-copy p{font-size:14px;line-height:1.6;color:var(--color-text-secondary);margin:0}
.extension-benefits{margin:0;padding-left:20px;color:var(--color-text-secondary);font-size:14px;line-height:1.6}
.extension-benefits li+li{margin-top:5px}
.extension-benefits li::marker{color:var(--accent-primary)}
.extension-cta{position:relative;overflow:hidden;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;padding:14px 23px;min-height:48px;box-sizing:border-box;border-radius:12px;background:linear-gradient(135deg,#4f46e5 0%,#7c3aed 55%,#db2777 100%);color:#fff;text-decoration:none;font-size:15px;font-weight:700;box-shadow:0 5px 18px #4f46e530;transition:box-shadow .2s,filter .2s}
.extension-cta:hover{filter:brightness(1.06);box-shadow:0 8px 24px #4f46e550}
.extension-cta::before{content:"";position:absolute;z-index:1;top:-50%;left:-70%;width:42%;height:200%;pointer-events:none;transform:skewX(-20deg);background:linear-gradient(90deg,transparent,#ffffff61,transparent);animation:extension-cta-shimmer 3s ease-in-out infinite}
.cta-label{position:relative;z-index:2}
@keyframes extension-cta-shimmer{0%,20%{left:-70%}60%,100%{left:130%}}
.copy-notification{position:fixed;bottom:28px;left:50%;transform:translateX(-50%);z-index:1000;max-width:calc(100vw - 32px);box-sizing:border-box;border:1px solid #86efac55;border-radius:12px;background:#14532d;color:#fff;box-shadow:0 8px 28px #0003;font-family:inherit;font-size:14px;font-weight:600;line-height:1.5;opacity:0;pointer-events:none;transition:opacity .18s}
.copy-notification.is-visible{opacity:1;padding:12px 18px}
.copy-notification span{white-space:nowrap}
button:focus-visible,a:focus-visible,.transcript-scroll:focus-visible{outline:3px solid var(--accent-primary);outline-offset:4px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media(max-width:640px){.preview-section{padding:56px 0}.preview-container{padding:0 16px}.file-summary{gap:10px}.file-icon{width:36px}.file-icon svg{width:36px}.file-name{font-size:15px}.remove-file{right:8px;top:8px}.transcript-scroll{max-height:260px;padding:16px}.transcript-text{font-size:14px}.complete-note{flex-direction:column;align-items:stretch;gap:18px;padding:20px}.extension-cta{width:100%}}
.preview-section--embedded {
  padding: 0;
  background: transparent;
}
.preview-section--embedded .preview-container {
  padding: 0;
}

.choose-file {
  width: auto;
}

.drop-pane:hover .choose-file {
  background: #1d4ed8;
}

.video-limits {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: .25rem 1.25rem;
}

.mpeg-alternative {
  margin: .75rem 0 0;
  color: var(--color-text-secondary);
  font-size: .875rem;
  text-align: center;
}

.mpeg-limit--active {
  border-radius: .25rem;
  background: color-mix(in srgb, var(--accent-primary) 14%, transparent);
  box-shadow: 0 0 0 .1875rem color-mix(in srgb, var(--accent-primary) 14%, transparent);
  color: var(--color-text);
}

@media (prefers-reduced-motion: no-preference) {
  .mpeg-limit--active {
    animation: highlight-mpeg-limit 760ms ease-out;
  }
}

@keyframes highlight-mpeg-limit {
  0%, 25% {
    background: color-mix(in srgb, var(--accent-primary) 26%, transparent);
    box-shadow: 0 0 0 .3125rem color-mix(in srgb, var(--accent-primary) 26%, transparent);
  }
}
@media (max-width: 480px) {
  .video-limits {
    flex-direction: column;
  }
}
@media(prefers-reduced-motion:reduce){.file-track,.file-area,.primary-link,.result-actions button,.copy-notification,.extension-cta{transition:none}.extension-cta::before{animation:none;display:none}}
</style>
