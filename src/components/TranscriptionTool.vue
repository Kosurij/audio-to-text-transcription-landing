<template>
  <UploadRecordSection :locale="locale" :mode="inputMode" :title-id="titleId" :page="page"
    :allowance-template="videoForm && videoForm.allowance + ' ' + videoForm.processing">
    <template v-if="platform" #source="{ state, busy }">
      <div class="source" role="group" :aria-label="podcast ? t.podcastSource : t.videoSource">
        <button v-for="useLink in [true, false]" :key="String(useLink)" type="button"
          :aria-pressed="useLink === linkMode" :disabled="busy || capturing"
          @click="changeSource(useLink, state.file)">{{ useLink ? sourceLabel : podcast ? t.audio : t.video }}</button>
      </div>
    </template>
    <template v-if="inputMode === 'microphone'" #recorder="{ state, select, submit }">
      <PodcastFinder v-if="podcast" :page="page" />
      <VideoLink v-else-if="platform" :page="page" :platform="platform" :link-hint="videoForm?.linkHint" :locked="capturing || !!state.file || !!state.error">
        <template v-if="videoForm && state.status !== 'disabled'" #fileOption>
          <p class="file-option">{{ fileOption(state.config) }}</p>
        </template>
        <MicrophoneRecorder v-if="platform !== 'YouTube'" tab-audio :state="state" @recorded="select" @transcribe="submit" @capturing="capturing = $event" />
      </VideoLink>
      <MicrophoneRecorder v-else :state="state" @recorded="select" @transcribe="submit" />
    </template>
    <template v-if="platform || page === 'mp4_to_text'" #transcript="{ text, file, copyQuote }">
      <TranscriptSearch @copied="copyQuote" :text="text" :video="linkMode || podcast ? undefined : file ?? undefined" />
    </template>
    <template #banner="{ mpegExtensionOption }">
      <aside class="extension-banner" :class="{ 'extension-banner--mpeg': mpegExtensionOption }" :aria-label="t.extension">
        <div class="extension-banner-icon" aria-hidden="true"><Logo /></div>
        <div aria-live="polite" aria-atomic="true">
          <p class="extension-banner-title">
            {{ mpegExtensionOption ? t.mpeg : t.banner }}
          </p>
          <p class="extension-banner-description">
            {{ mpegExtensionOption ? t.large : mode === 'microphone' ? t.both : t.record }}
          </p>
        </div>
        <InstallButton
          :page="page"
          :placement="mpegExtensionOption ? 'preview_mpeg_limit' : 'tool_badge'"
          :medium="mpegExtensionOption ? 'referral' : 'cpc'"
          variant="outline"
          :show-icon="false"
        >
          {{ t.install }}
        </InstallButton>
      </aside>
    </template>
  </UploadRecordSection>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import type { VideoFormCopy } from '../data/videoPilot'
import type { Locale } from '../i18n/locale';
import { computed, defineAsyncComponent, ref } from 'vue'
import InstallButton from './InstallButton.vue'
import Logo from './Logo.vue'
import UploadRecordSection from './UploadRecordSection.vue'
import { demoAllowance, getVideoLimits } from '../lib/transcriptionPreview.mjs'
import VideoLink from './VideoLink.vue'
import PodcastFinder from './PodcastFinder.vue'
import MicrophoneRecorder from './MicrophoneRecorder.vue'

const TranscriptSearch = defineAsyncComponent(() => import('./TranscriptSearch.vue'))
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  locale: Locale
  page: string
  mode: 'audio' | 'video' | 'microphone'
  titleId: string
  videoForm?: VideoFormCopy
}>()
const locale = useLocale(props.locale);
const { ui, upload, tool: t } = messages[locale]
function fileOption(config: Parameters<typeof getVideoLimits>[0]) {
  const { formats, maxMB, mpegMB } = getVideoLimits(config)
  const size = (label: string, mb: number) => `${label} ${upload.upTo} ${mb} ${upload.unit}`
  const sizes = [formats && size(formats, maxMB), mpegMB && size('MPEG', mpegMB)]
    .filter(Boolean).join(' · ')
  return sizes && props.videoForm ? `${t.video} · ${sizes}. ${demoAllowance(props.videoForm.allowance, config, locale)}` : ''
}
const platforms: Record<string, string> = {
  podcast_transcript: 'Podcast',
  instagram_transcript: 'Instagram',
  tiktok_transcript: 'TikTok',
  video_to_text: 'YouTube',
  youtube_video_transcript: 'YouTube',
}
const platform = computed(() => platforms[props.page] || '')
const podcast = props.page === 'podcast_transcript'
const sourceLabel = computed(() => podcast ? ui.podcastLink : ui.platformLink.replace('{platform}', platform.value))
const linkMode = ref(Boolean(platform.value))
const capturing = ref(false)
const inputMode = computed(() => linkMode.value ? 'microphone' : props.mode)

function changeSource(useLink: boolean, file: File | null) {
  if (useLink === linkMode.value || capturing.value) return
  if (file && !window.confirm(t.confirm)) return
  linkMode.value = useLink
}
</script>

<style scoped>
  .file-option {
    margin: 12px auto 0;
    color: var(--color-text-secondary);
    text-align: center;
    font-size: .875rem;
    line-height: 1.5;
    text-wrap: pretty;
  }
  .source {
    display:flex;
    width:fit-content;
    margin:0 auto 1rem;
    padding:4px;
    background:var(--color-surface);
    border:1px solid var(--color-border);
    border-radius:14px;
  }
  .source button {
    border:0;
    border-radius:10px;
    background:none;
    color:var(--color-text-secondary);
    padding:.625rem clamp(.75rem, 3vw, 1.25rem);
    font:inherit;
    font-size:.9375rem;
    font-weight:550;
    cursor:pointer;
  }
  .source [aria-pressed=true] { background:#2563eb; color:#fff }
  .source button:disabled { opacity:.7; cursor:default }

  .extension-banner {
    --banner-description-color: #42577b;
    --banner-button-border: #c7d7ff;
    --banner-focus-color: #1d4ed8;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: .625rem .875rem;
    width: min(100%, 35rem);
    margin: 0 auto 1rem;
    padding: .75rem 1rem;
    border-radius: .875rem;
    background: linear-gradient(105deg, #edf5ff, #f1eeff);
    box-shadow: inset 0 0 0 1px #dce6ff;
    color: #172554;
  }

  html[data-theme='dark'] .extension-banner {
    --banner-description-color: #eef2ff;
    --banner-button-border: transparent;
    --banner-focus-color: #fff;
    background: linear-gradient(105deg, #1d4ed8, #5142d2);
    box-shadow: none;
    color: #fff;
  }

  .extension-banner-icon {
    padding: .25rem;
    border-radius: .625rem;
    background: #fff;
  }

  .extension-banner-title,
  .extension-banner-description {
    margin: 0;
  }

  .extension-banner-title {
    font-size: .9375rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .extension-banner-description {
    margin-top: .125rem;
    color: var(--banner-description-color);
    font-size: .8125rem;
    line-height: 1.4;
  }

  .extension-banner :deep(.install-button) {
    min-height: 40px;
    padding-inline: .875rem;
    border: 1px solid var(--banner-button-border);
    border-radius: .5rem;
    background: #fff;
    white-space: nowrap;
  }

  .extension-banner :deep(.install-button .text) {
    color: #1d4ed8;
    font-weight: 700;
  }

  .extension-banner :deep(.install-button:hover) {
    background: #eef2ff;
  }

  .extension-banner :deep(.install-button:focus-visible) {
    outline: 2px solid var(--banner-focus-color);
    outline-offset: 3px;
  }

  @media (max-width: 480px) {
    .extension-banner {
      grid-template-columns: auto minmax(0, 1fr);
      width: calc(100% - 1rem);
      padding-inline: .75rem;
    }

    .extension-banner :deep(.install-button) {
      grid-column: 2;
      justify-self: start;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .extension-banner--mpeg {
      outline: 2px solid var(--accent-primary);
      outline-offset: 3px;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .extension-banner--mpeg {
      animation: extension-banner-bounce 520ms ease-out 150ms;
    }
  }

  @keyframes extension-banner-bounce {
    0%, 100% { transform: none; }
    14% { transform: translateY(2px) scale(1.012, .965); }
    33% { transform: translateY(-10px) rotate(-.45deg) scale(.995, 1.025); }
    62% { transform: translateY(2px) rotate(.15deg) scale(1.004, .99); }
    79% { transform: translateY(-1px); }
  }
</style>
