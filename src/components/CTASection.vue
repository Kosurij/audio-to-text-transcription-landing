<template>
  <section ref="section" :id="props.sectionId" class="cta" :aria-labelledby="props.sectionId + '-title'">
    <video
      v-for="theme in themes"
      :key="theme"
      :class="['cta-video', 'cta-video--' + theme]"
      :data-cta-theme="theme"
      :data-video-src="'/videos/cta-ribbons-' + theme + '.mp4'"
      :data-compact-src="'/videos/cta-ribbons-' + theme + '-compact.mp4'"
      :data-high-src="'/videos/cta-ribbons-' + theme + '-high.mp4'"
      :data-poster="'/videos/cta-ribbons-' + theme + '.webp'"
      aria-hidden="true"
      tabindex="-1"
      muted
      loop
      playsinline
      preload="none"
    />
    <div class="cta-content">
      <h2 :id="props.sectionId + '-title'" class="cta-title">{{ t.cta }}</h2>
      <p class="cta-description">{{ t.ctaText }}</p>
      <InstallButton :page="props.page" placement="bottom" class="cta-button">{{ t.install }}</InstallButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import type { Locale } from '../i18n/locale';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import InstallButton from './InstallButton.vue';

const props = withDefaults(defineProps<{ locale: Locale;
  page?: string;
  sectionId?: string;
}>(), {
  page: 'home',
  sectionId: 'home-cta',
});

const locale = useLocale(props.locale);
const t = messages[locale].shared;
const themes = ['light', 'dark'] as const;
const section = ref<HTMLElement | null>(null);
let disposePlayback: (() => void) | undefined;

onMounted(() => {
  const block = section.value;
  if (!block) return;

  const videos = block.querySelectorAll<HTMLVideoElement>('.cta-video');
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;

  for (const video of videos) {
    video.defaultPlaybackRate = 0.8;
    video.playbackRate = video.defaultPlaybackRate;
  }

  const updatePlayback = () => {
    const theme = root.dataset.theme === 'dark' ? 'dark' : 'light';
    // Cap density at 2x to keep the download proportional on small, high-density screens.
    const pixelWidth = block.clientWidth * Math.min(window.devicePixelRatio, 2);
    let sourceKey = 'videoSrc';
    if (pixelWidth <= 900) sourceKey = 'compactSrc';
    else if (pixelWidth > 1850) sourceKey = 'highSrc';

    for (const video of videos) {
      if (!visible || video.dataset.ctaTheme !== theme) {
        video.pause();
        continue;
      }
      if (!video.poster && video.dataset.poster) video.poster = video.dataset.poster;
      if (reducedMotion.matches) {
        video.pause();
        continue;
      }

      const source = video.dataset[sourceKey];
      if (!source) continue;
      const needsSource = video.getAttribute('src') !== source;
      if (!needsSource && !video.paused) continue;
      if (needsSource) video.src = source;
      video.play().catch(() => {});
    }
  };

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }, { threshold: 0.15 });
  visibility.observe(block);

  const themeObserver = new MutationObserver(updatePlayback);
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  reducedMotion.addEventListener('change', updatePlayback);
  window.addEventListener('resize', updatePlayback);

  disposePlayback = () => {
    visibility.disconnect();
    themeObserver.disconnect();
    reducedMotion.removeEventListener('change', updatePlayback);
    window.removeEventListener('resize', updatePlayback);
    for (const video of videos) video.pause();
  };
});

onBeforeUnmount(() => disposePlayback?.());
</script>

<style scoped>
.cta {
  --cta-surface: #eef5ff;
  --cta-heading: #14213a;
  --cta-description: #40536e;
  --cta-scrim: 246 250 255;
  --cta-video-opacity: .96;
  --cta-video-saturation: 1;
  --cta-scrim-center: .48;
  --cta-scrim-mid: .21;
  --cta-scrim-base: .08;
  --cta-scrim-mobile: .42;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: clamp(2.5rem, 6vw, 5rem) 1rem;
  scroll-margin-top: 104px;
  background: var(--cta-surface);
}

html[data-theme='dark'] .cta {
  --cta-surface: #0d172c;
  --cta-heading: #fff;
  --cta-description: #d8e4f7;
  --cta-scrim: 8 15 31;
  --cta-video-opacity: .74;
  --cta-video-saturation: .86;
  --cta-scrim-center: .76;
  --cta-scrim-mid: .38;
  --cta-scrim-base: .14;
  --cta-scrim-mobile: .61;
}

.cta-content {
  display: grid;
  justify-items: center;
  gap: .85rem;
  max-width: 740px;
  margin: 0 auto;
  text-align: center;
}

.cta-video {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: var(--cta-video-opacity);
  filter: saturate(var(--cta-video-saturation));
  pointer-events: none;
}

.cta-video--dark,
html[data-theme='dark'] .cta-video--light {
  display: none;
}

html[data-theme='dark'] .cta-video--dark {
  display: block;
}

.cta::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(ellipse at center, rgb(var(--cta-scrim) / var(--cta-scrim-center)), rgb(var(--cta-scrim) / var(--cta-scrim-mid)) 68%, transparent),
    rgb(var(--cta-scrim) / var(--cta-scrim-base));
  pointer-events: none;
  content: '';
}

.cta .cta-title {
  margin: 0;
  color: var(--cta-heading);
  font-size: clamp(1.5rem, 4vw, 2rem);
  font-weight: 750;
  line-height: 1.2;
}

.cta .cta-description {
  max-width: 32rem;
  margin: 0;
  color: var(--cta-description);
}

.cta .cta-button {
  height: auto;
  min-height: 48px;
  margin-top: .3rem;
  padding: .7rem 1.35rem;
  border-radius: 8px;
  background: #fff;
  color: #1d4ed8;
  font-weight: 700;
  text-decoration: none;
  box-shadow: none;
  animation: none;
}

.cta .cta-button:hover {
  background: #eaf2ff;
  box-shadow: none;
}

.cta .cta-button:focus-visible {
  outline: 2px solid var(--cta-heading);
  outline-offset: 4px;
}

@media (max-width: 480px) {
  .cta::before {
    background: rgb(var(--cta-scrim) / var(--cta-scrim-mobile));
  }
}
</style>
