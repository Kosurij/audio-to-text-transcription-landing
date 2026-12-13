<template>
  <UploadRecordSection :mode="mode" :title-id="titleId" :page="page">
    <template v-if="mode === 'microphone'" #recorder="{ state, select, submit }">
      <MicrophoneRecorder :state="state" @recorded="select" @transcribe="submit" />
    </template>
    <template #banner="{ mpegExtensionOption }">
      <aside class="extension-banner" :class="{ 'extension-banner--mpeg': mpegExtensionOption }" aria-label="Chrome extension">
        <div class="extension-banner-icon" aria-hidden="true"><Logo /></div>
        <div aria-live="polite" aria-atomic="true">
          <p class="extension-banner-title">
            {{ mpegExtensionOption ? 'Use the Chrome extension for this MPEG' : 'Transcribe audio and video on any site' }}
          </p>
          <p class="extension-banner-description">
            {{ mpegExtensionOption ? 'Upload MPEG files up to 500 MB in the extension.' : mode === 'microphone' ? 'Record a Chrome tab and your microphone together.' : 'Record audio from Chrome tabs or your microphone.' }}
          </p>
        </div>
        <InstallButton
          :page="page"
          :placement="mpegExtensionOption ? 'preview_mpeg_limit' : 'tool_badge'"
          :medium="mpegExtensionOption ? 'referral' : 'cpc'"
          variant="outline"
          :show-icon="false"
        >
          Add to Chrome
        </InstallButton>
      </aside>
    </template>
  </UploadRecordSection>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import InstallButton from './InstallButton.vue'
import Logo from './Logo.vue'
import UploadRecordSection from './UploadRecordSection.vue'

const MicrophoneRecorder = defineAsyncComponent(() => import('./MicrophoneRecorder.vue'))
defineOptions({ inheritAttrs: false })
defineProps<{ page: string; mode: 'audio' | 'video' | 'microphone'; titleId: string }>()
</script>

<style scoped>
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
