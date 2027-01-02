<template>
  <div class="hero-offer"><SaleBanner hero /></div>
  <section class="hero">
    <div class="hero-container">

      <!-- Left column -->
      <div class="hero-left">
        <div class="hero-badge">
          ✦ {{ t.badge }}
        </div>

        <h1 class="hero-title">
          {{ t.title }}{{ locale === 'ja' ? '' : ' ' }}<br />
          <span class="gradient-text">{{ t.titleEnd }}</span>
        </h1>

        <p class="hero-subtitle">
          {{ t.intro }}
        </p>

        <div class="hero-cta">
          <InstallButton placement="hero" class="hero-install-btn">
            + {{ t.install }}
          </InstallButton>
          <component
            :is="canPick ? 'button' : 'a'"
            :href="canPick ? undefined : '#try-transcription'"
            :type="canPick ? 'button' : undefined"
            class="hero-preview-btn"
            aria-describedby="hero-file-info"
            @click="trackPreview"
          >
            <svg v-if="!uploader?.hasFile" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
            </svg>
            {{ uploader?.hasFile ? t.demo : upload.pick }}
          </component>
          <p id="hero-file-info">
            {{ uploader?.available === false ? unavailable : t.online }}
            <span>{{ upload.max }} {{ uploader?.maxSize ?? defaultSize }} {{ upload.unit }}</span>
          </p>
        </div>

        <div class="hero-stats">
          <div class="stat">
            <span class="stat-value weekly-users">{{ weeklyUserFloor.toLocaleString(languages[locale].tag) }}+</span>
            <span class="stat-label">{{ t.weeklyUsers }}</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat">
            <span class="stat-value"><span class="stat-star">★</span>{{ Number(storeRating.value).toLocaleString(locale) }}</span>
            <span class="stat-label">Chrome Store · {{ storeRating.count }} {{ ui.ratings }}</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat">
            <span class="stat-value">90+</span>
            <span class="stat-label">{{ t.languages }}</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat">
            <span class="stat-value">{{ uploader?.formatCount ?? previewFileDefaults.supportedExtensions.length }}</span>
            <span class="stat-label">{{ t.formats }}</span>
          </div>
        </div>
      </div>

      <!-- Right column: floating panel -->
      <div class="hero-right">
        <div class="hero-panel">
          <picture>
            <source media="(prefers-color-scheme: dark)" srcset="/scaled/720/hero_dark.webp 720w, /scaled/1080/hero_dark.webp 1080w, /hero_dark.webp 1536w" :sizes="heroSizes" />
            <img src="/hero_light.webp" srcset="/scaled/720/hero_light.webp 720w, /scaled/1080/hero_light.webp 1080w, /hero_light.webp 1536w"
              :sizes="heroSizes" :alt="t.screenshot" class="hero-screenshot" width="1536" height="1024" loading="lazy" decoding="async" />
          </picture>
          <TranscriptIllustration v-if="locale !== 'en'" />
        </div>
      </div>

    </div>
  </section>
  <UploadRecordSection ref="uploader" :locale="locale" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import UploadRecordSection from './UploadRecordSection.vue';
import { previewFileDefaults } from '../lib/transcriptionPreview.mjs';
import { localizedError } from '../i18n/errors';
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import { languages, type Locale } from '../i18n/locale';
import { useSeasonalSale } from '../lib/seasonalSale';
import SaleBanner from './SaleBanner.vue';
import InstallButton from './InstallButton.vue';
import TranscriptIllustration from './TranscriptIllustration.vue';
import { previewAnalytics } from '../lib/previewAnalytics';
import { weeklyUserFloor, type storeRating } from '../data/landingContent';

const props = defineProps<{
  locale: Locale;
  storeRating: typeof storeRating;
}>();
const locale = useLocale(props.locale);
const { ui, upload } = messages[locale];
const t = messages[locale].home;
const unavailable = localizedError(locale, 'The online preview is temporarily unavailable. Please try again later.', 'PREVIEW_UNAVAILABLE');

// Match the desktop preload and the mobile panel's 24px gutters and 600px cap.
const heroSizes = '(max-width: 768px) min(600px, 100vw - 48px), 1536px';
const analytics = previewAnalytics('home', locale, 'file');
const uploader = ref<InstanceType<typeof UploadRecordSection> | null>(null);
const defaultSize = Math.round(previewFileDefaults.maxFileBytes / 1024 / 1024);
const canPick = computed(() => !!uploader.value && !uploader.value.hasFile);

const { active } = useSeasonalSale();
const config = computed(() => uploader.value?.config ?? undefined);
watch([active, config], async () => {
  const { updateHomeFacts } = await import('../lib/updateHomeFacts');
  updateHomeFacts(locale, { preview: config.value, promotion: active.value });
});

function trackPreview() {
  analytics.track('preview_hero_click');
  if (canPick.value) uploader.value?.pickFromHero();
}
</script>

<style scoped>
/* Use the space above the headline so an arriving offer does not shift it. */
.hero-offer {
  min-height: 52px;
  background: var(--color-background);
}

.hero {
  background: var(--color-background);
  overflow: hidden;
}

.hero-container {
  max-width: 80rem;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
  gap: 64px;
}

/* Left column — несёт вертикальные отступы секции */
.hero-left {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 60px 0;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, #7C3AED 0%, #EC4899 100%);
  border: none;
  border-radius: 100px;
  padding: 5px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  width: fit-content;
}

html[data-theme='dark'] .hero-badge {
  background: linear-gradient(135deg, #8B5CF6 0%, #F472B6 100%);
}

.hero-title {
  font-size: clamp(2.5rem, 5vw, 4rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.04em;
  color: var(--color-text);
  margin: 0;
}

.gradient-text {
  background: var(--gradient-primary);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.hero-subtitle {
  font-size: 1.125rem;
  color: var(--color-text-secondary);
  line-height: 1.7;
  max-width: 480px;
  margin: 0;
}

.hero-cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.hero-cta .hero-install-btn,
.hero-preview-btn {
  box-sizing: border-box;
  min-height: 48px;
  height: auto;
  border-radius: 8px;
  padding: 12px 20px;
  font-size: 16px;
  font-weight: 700;
}

.hero-preview-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px solid var(--color-border-strong);
  background: var(--color-surface);
  color: var(--color-text);
  text-decoration: none;
  cursor: pointer;
}
.hero-preview-btn svg { flex: none; color: var(--accent-primary); }
.hero-preview-btn:hover { border-color: var(--accent-primary); }
.hero-preview-btn:focus-visible { outline: 3px solid var(--accent-primary); outline-offset: 4px; }

#hero-file-info {
  flex-basis: 100%;
  margin: 0;
  color: var(--color-text-secondary);
  font-size: .875rem;
  line-height: 1.5;
}
#hero-file-info span { white-space: nowrap; font-weight: 600; }

.hero-stats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 20px;
  border-top: 1px solid var(--color-border);
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-value {
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.weekly-users { white-space: nowrap; }

.stat-label {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.stat-star {
  color: #F59E0B;
}

.stat-divider {
  width: 1px;
  height: 32px;
  background: var(--color-border);
}

/* Right column */
.hero-right {
  flex: 1.3;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.hero-panel {
  position: relative;
  aspect-ratio: 3 / 2;
  width: 100%;
  mask-image: radial-gradient(ellipse 90% 90% at 50% 50%, black 55%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 90% 90% at 50% 50%, black 55%, transparent 100%);
}

html[data-theme='dark'] .hero-screenshot {
  mask-image: radial-gradient(ellipse 70% 70% at 55% 50%, black 30%, transparent 75%);
  -webkit-mask-image: radial-gradient(ellipse 70% 70% at 55% 50%, black 30%, transparent 75%);
}

.hero-screenshot {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 16px;
}


/* Mobile */
@media (max-width: 768px) {
  .hero-offer { min-height: 76px; }

  .hero-container {
    flex-direction: column;
    gap: 40px;
  }

  .hero-left {
    padding: 16px 0 0;
    gap: 20px;
  }

  .hero-right {
    align-self: auto;
  }

  .hero-title {
    font-size: 2.25rem;
  }

  .hero-title:not(:lang(en)) {
    font-size: clamp(1.75rem, 10vw, 2.25rem);
    overflow-wrap: anywhere;
  }

  .stat-value.weekly-users,
  .stat-value:not(:lang(en)) {
    font-size: 1.4rem;
    width: auto;
  }

  .hero-left, .hero-cta { width: 100%; }
  .hero-cta {
    flex-direction: column;
    align-self: center;
    align-items: stretch;
    max-width: 340px;
  }
  #hero-file-info { flex-basis: auto; text-align: center; }

  .hero-stats {
    display: flex;
    flex-direction: column;
    gap: 10px;
    border-top: none;
    padding-top: 0;
    margin-top: 4px;
  }

  .stat-divider {
    display: none;
  }

  .stat {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 20px;
    padding: 16px 20px;
    background: var(--color-surface);
    border-radius: 12px;
    width: 100%;
  }

  .stat-value {
    font-size: 2rem;
    font-weight: 800;
    flex-shrink: 0;
    width: 80px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .stat-label {
    font-size: 14px;
    color: var(--color-text-secondary);
    text-align: left;
  }

  .hero-right {
    width: 100%;
  }

  .hero-screenshot {
    max-height: 400px;
    object-fit: contain;
  }

  .hero-panel {
    max-width: 600px;
  }
}
</style>
