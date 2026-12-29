<template>
  <section ref="section" class="features" id="features">
    <div class="features-container">
      <div class="section-header">
        <h2 class="section-title">{{ t.features }}</h2>
        <p class="section-subtitle">{{ t.featureIntro }}</p>
      </div>

      <div class="features-list">
        <div
          class="feature-row"
          v-for="(feature, index) in features"
          :key="feature.title"
          :class="{ 'feature-row--reversed': index % 2 === 1 }"
        >
          <!-- Text -->
          <div class="feature-text">

            <h3 class="feature-title">{{ feature.title }}</h3>
            <p class="feature-description">{{ feature.description }}</p>
            <template v-if="feature.detail">
              <h4 :id="feature.detail.id">{{ feature.detail.title }}</h4>
              <p class="feature-description">{{ feature.detail.text }}</p>
              <a v-if="feature.detail.link" :href="feature.detail.link">{{ t.cloudDetails }}</a>
            </template>
          </div>

          <!-- Media -->
          <div v-if="feature.media" class="feature-media">
            <video
              v-if="feature.mediaType === 'video'"
              :data-src="feature.media"
              :width="feature.width"
              :height="feature.height"
              class="feature-gif"
              loop
              :muted="true"
              playsinline
              preload="none"
            />
            <img v-else :src="feature.media" :alt="feature.title" class="feature-gif" loading="lazy" />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import { localPath, type Locale } from '../i18n/locale';

const props = defineProps<{ locale: Locale }>();
const locale = useLocale(props.locale);
const t = messages[locale].home;
const section = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | undefined;

onMounted(() => {
  const videos = section.value!.querySelectorAll<HTMLVideoElement>('video[data-src]');
  // Autoplay overrides preload="none". Attach each file only when its row is visible.
  observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const video = entry.target as HTMLVideoElement;
      if (!entry.isIntersecting) {
        video.pause();
        continue;
      }
      if (!video.src) video.src = video.dataset.src!;
      video.muted = true;
      video.play().catch(() => {});
    }
  });
  videos.forEach(video => observer!.observe(video));
});

onBeforeUnmount(() => observer?.disconnect());

const features = [
  {
    title: t.background,
    description: t.backgroundText,
    media: '/videos/feature-background.mp4',
    width: 492,
    height: 1080,
    mediaType: 'video',
  },
  {
    title: t.upload,
    description: t.uploadText,
    detail: { id: 'live-transcription', title: t.live, text: t.liveText },
    media: '/videos/feature-upload.mp4',
    width: 500,
    height: 1080,
    mediaType: 'video',
  },
  {
    title: t.time,
    description: t.timeText,
    media: '/videos/feature-timestamps.mp4',
    width: 500,
    height: 1080,
    mediaType: 'video',
  },
  {
    title: t.summary,
    description: t.summaryText,
    media: '/videos/feature-summary.mp4',
    width: 500,
    height: 1080,
    mediaType: 'video',
  },
  {
    title: t.history,
    description: t.historyText,
    detail: {
      id: 'cloud-sync', title: t.cloudSync, text: t.cloudText,
      link: localPath('/legal/privacy/', locale) + '#cloud-history',
    },
    media: '/videos/feature-history.mp4',
    width: 500,
    height: 1080,
    mediaType: 'video',
  },
];
</script>

<style scoped>
.features {
  padding: var(--section-padding) 0;
  background: var(--color-background);
}

.features-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

.section-header {
  text-align: center;
  margin-bottom: var(--section-heading-gap);
}

.section-title {
  font-size: clamp(1.75rem, 4vw, 2.75rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--color-text);
  margin-bottom: 12px;
}

.section-subtitle {
  font-size: 1.125rem;
  color: var(--color-text-secondary);
  max-width: 520px;
  margin: 0 auto;
  line-height: 1.6;
}

.features-list {
  display: flex;
  flex-direction: column;
  gap: var(--section-gap);
}

.feature-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 64px;
  align-items: center;
}

.feature-row--reversed {
  direction: rtl;
}

.feature-row--reversed > * {
  direction: ltr;
}

/* Dark mode: handled via CSS variables in Layout.astro — no additional rules needed */

.feature-text {
  display: flex;
  flex-direction: column;
  gap: 16px;
  text-align: left; /* explicit — protection against RTL inheritance */
}

.feature-title {
  font-size: clamp(2rem, 3.5vw, 2.75rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--color-text);
  margin: 0;
  text-align: left; /* explicit — protection against RTL inheritance */
}

.feature-text h4 {
  margin: 8px 0 -8px;
  scroll-margin-top: 100px;
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--color-text);
}

.feature-text a {
  align-self: flex-start;
  color: var(--accent-primary-hover);
  text-underline-offset: 4px;
}

.feature-description {
  font-size: 1.125rem;
  line-height: 1.75;
  color: var(--color-text-secondary);
  margin: 0;
  text-align: left; /* explicit — protection against RTL inheritance */
}

.feature-media {
  overflow: hidden;
  border-radius: 16px;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.15);
  max-width: clamp(220px, 25vw, 320px);
  margin: 0 auto;
}

html[data-theme='dark'] .feature-media {
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.5);
}

.feature-gif {
  width: 100%;
  height: auto;
  display: block;
}

/* Mobile */
@media (max-width: 768px) {
  .features {
    padding: var(--section-padding) 0;
  }

  .feature-row {
    grid-template-columns: 1fr;
    gap: 32px;
  }

  .feature-row--reversed {
    direction: ltr;
  }

  .features-list {
    gap: 40px;
  }

  .feature-title {
    text-align: center;
  }
}
</style>
