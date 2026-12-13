<template>
  <div class="welcome-page">
    <!-- Большая заметная подсказка к пазлу -->
    <div class="puzzle-hint">
      <div class="hint-content">
        <div class="hint-icon-container">
          <img :src="puzzleIcon" :alt="t.icon" class="puzzle-icon" />
        </div>
        <div class="hint-text-container">
          <div class="hint-title">{{ t.click }}</div>
          <div class="hint-subtitle">{{ t.toolbar }}</div>
        </div>
      </div>
      <div class="big-arrow">
        <svg
          width="40"
          height="80"
          viewBox="0 0 40 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style="transform: rotate(180deg);"
        >
          <path d="M20 5L20 60" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
          <path d="M8 50L20 60L32 50" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </div>
    </div>
    <header class="welcome-header">
      <h1 class="title">🎉 {{ t.title }}</h1>
      <p class="subtitle">{{ t.intro }}</p>
    </header>

    <main class="welcome-content">
      <div class="instructions-card">
        <div class="gif-container">
          <img v-if="locale === 'en'" src="/how_to_pin.gif" :alt="t.pin" class="welcome-gif" />
          <div v-else class="welcome-gif pin-demo" role="img" :aria-label="t.pin">
            <div class="toolbar">
              <span class="address"></span>
              <img class="pinned" :src="logo" alt="" />
              <img class="extensions" :src="puzzleIcon" alt="" />
              <span>⋮</span>
            </div>
            <div class="popup">
              <strong>{{ t.extensions }}</strong>
              <div class="extension-row">
                <img :src="logo" alt="" />
                <span>Audio To Text Transcription</span>
                <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none">
                  <path d="M7 3h10l-1.5 2v6l3.5 4H5l3.5-4V5ZM12 15v7"/>
                </svg>
                <span>⋮</span>
              </div>
              <span class="pin-label">{{ t.pinButton }}</span>
            </div>
          </div>
        </div>
        <div class="welcome-text">
          <p>
            {{ t.start }} <strong>Audio To Text Transcription</strong> {{ ui.welcomeTail }}
          </p>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import type { Locale } from '../i18n/locale';
import { onMounted } from 'vue'
import { useConfetti } from '../composables/useConfetti'
import puzzleIcon from '../assets/puzzle.svg?url'
import logo from '../../assets/logo.png?url'

const props = defineProps<{ locale: Locale }>();
const locale = useLocale(props.locale);
const { ui } = messages[locale];
const t = messages[locale].welcome;

const { launchConfetti } = useConfetti()

onMounted(launchConfetti)
</script>

<style scoped>
/* === Большая заметная подсказка к пазлу === */
.puzzle-hint {
  position: fixed;
  top: 100px;
  right: 20px;
  z-index: 1000;
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  color: #ffffff;
  padding: 24px 28px;
  border-radius: 20px;
  box-shadow: 0 12px 40px rgba(59, 130, 246, 0.5), 0 4px 12px rgba(0, 0, 0, 0.15);
  animation: fadeIn 0.6s ease-out, bounceUpDown 2s ease-in-out infinite 0.6s;
  border: 2px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
  min-width: 280px;
}

html[data-theme='dark'] .puzzle-hint {
  background: linear-gradient(135deg, rgba(30, 64, 175, 0.95), rgba(17, 24, 39, 0.95));
  border: 1px solid rgba(96, 165, 250, 0.3);
  box-shadow: 0 12px 40px rgba(37, 99, 235, 0.35), 0 4px 16px rgba(0, 0, 0, 0.55);
  color: #e8f1ff;
}

.hint-content {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.hint-icon-container {
  background: rgba(255, 255, 255, 0.25);
  padding: 12px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

html[data-theme='dark'] .hint-icon-container {
  background: rgba(96, 165, 250, 0.18);
}

.puzzle-icon {
  width: 28px;
  height: 28px;
  filter: brightness(0) invert(1);
  flex-shrink: 0;
}

.hint-text-container {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hint-title {
  font-size: 18px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}

.hint-subtitle {
  font-size: 14px;
  font-weight: 500;
  opacity: 0.85;
  line-height: 1.2;
  white-space: nowrap;
}

.big-arrow {
  position: absolute;
  top: -90px;
  right: 25%;
  transform: translateX(50%);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: arrowBounce 2s ease-in-out infinite 0.6s;
  color: #3b82f6;
  filter: drop-shadow(0 6px 16px rgba(59, 130, 246, 0.5));
}

html[data-theme='dark'] .big-arrow {
  color: #60a5fa;
  filter: drop-shadow(0 6px 16px rgba(96, 165, 250, 0.45));
}

.big-arrow svg {
  width: 40px;
  height: 80px;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes bounceUpDown {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

@keyframes arrowBounce {
  0%, 100% {
    transform: translateX(50%) translateY(0);
  }
  50% {
    transform: translateX(50%) translateY(-6px);
  }
}

/* Адаптивность для мобильных устройств */
@media (max-width: 768px) {
  .puzzle-hint {
    top: 80px;
    right: 15px;
    padding: 20px 24px;
    min-width: 240px;
  }
  
  .hint-content {
    gap: 12px;
  }
  
  .hint-icon-container {
    padding: 10px;
  }
  
  .puzzle-icon {
    width: 24px;
    height: 24px;
  }
  
  .hint-title {
    font-size: 16px;
  }
  
  .hint-subtitle {
    font-size: 13px;
  }
  
  .big-arrow {
    top: -70px;
    right: 50%;
    transform: translateX(50%);
  }
  
  .big-arrow svg {
    width: 36px;
    height: 70px;
  }
}

.welcome-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 56px 16px 120px 32px;
  color: var(--color-text);
  min-height: 100vh;
  background: var(--gradient-bg);
}

.welcome-header {
  text-align: center;
  margin-bottom: 48px;
}

.title {
  font-size: 48px;
  font-weight: 800;
  color: var(--color-text);
  line-height: 1.2;
  letter-spacing: -0.01em;
  word-break: break-word;
  margin-bottom: 16px;
}

.subtitle {
  font-size: 20px;
  color: var(--color-text-secondary);
  font-weight: 400;
  margin: 0;
}

@media (max-width: 768px) {
  .title {
    font-size: 28px;
  }

  .subtitle {
    font-size: 18px;
  }
}

.welcome-content {
  display: flex;
  justify-content: center;
  width: 100%;
  max-width: 1080px;
  margin-top: 32px;
}

.instructions-card {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  max-width: 960px;
  background: var(--color-surface-elevated);
  border-radius: 24px;
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-lg, var(--shadow-md));
  padding: 32px 32px 40px;
}

.gif-container {
  width: 100%;
  display: flex;
  justify-content: center;
}

.welcome-gif {
  width: min(100%, 560px);
  height: auto;
  border-radius: 12px;
  display: block;
  box-shadow: var(--shadow-sm);
}

.pin-demo {
  container-type: inline-size;
  aspect-ratio: 800 / 522;
  background: linear-gradient(150deg, #f8fbff, #cce2ff);
  color: #202124;
  text-align: left;
  overflow: hidden;
}
.toolbar, .extension-row {
  display: flex;
  align-items: center;
  gap: 2cqw;
  font: 500 3.6cqw/1.35 system-ui, sans-serif;
}
.toolbar {
  background: white;
  padding: 2.5cqw;
  border-bottom: 1px solid #d5deea;
}
.address { flex: 1; background: #edf2fb; border-radius: 6cqw; height: 7cqw; }
.pin-demo img, .pin-demo svg { width: 5cqw; height: 5cqw; flex-shrink: 0; }
.extensions, .extension-row svg {
  box-sizing: content-box;
  padding: 1.6cqw;
  border-radius: 50%;
  background: #e6effe;
}
.popup {
  background: white;
  width: 83%;
  margin: 1cqw 6cqw 0 auto;
  font-size: 4cqw;
  padding: 4cqw;
  border-radius: 3cqw;
  box-shadow: 0 1cqw 4cqw #17356330;
}
.extension-row { margin-top: 4cqw; font-size: 3.4cqw; }
.extension-row svg { margin-left: auto; color: #2164da; }
.pin-label {
  display: block;
  width: fit-content;
  margin: 1.5cqw 1cqw 0 auto;
  padding: .8cqw 2cqw;
  color: white;
  background: #2058be;
  border-radius: 1cqw;
  font-size: 3.2cqw;
}
@media (prefers-reduced-motion: no-preference) {
  .extensions { animation: point 5s 2; }
  .extension-row svg { animation: point 5s 1.7s 2; }
  .popup { animation: reveal 5s 2; }
  .pinned { animation: pin 5s 2; }
}
@keyframes point {
  10% { box-shadow: 0 0 0 1cqw #307af6; }
  22% { box-shadow: 0 0 0 2cqw transparent; }
}
@keyframes reveal {
  0%, 15% { opacity: 0; transform: translateY(-2cqw); }
  22%, 100% { opacity: 1; transform: translateY(0); }
}
@keyframes pin {
  0%, 47% { opacity: 0; transform: scale(.6); }
  56%, 100% { opacity: 1; transform: scale(1); }
}

.welcome-text {
  text-align: center;
  max-width: 700px;
}

.welcome-text p {
  font-size: 18px;
  color: var(--color-text-secondary);
  line-height: 1.7;
  margin: 0 0 20px 0;
}

.welcome-text p:last-child {
  margin-bottom: 0;
}

.welcome-text strong {
  color: var(--color-text);
  font-weight: 600;
}

@media (min-width: 768px) {
  .welcome-text {
    text-align: left;
  }

  .welcome-text p {
    font-size: 19px;
  }
}

@media (min-width: 1024px) {
  .instructions-card {
    flex-direction: row;
    align-items: center;
    gap: 48px;
  }

  .welcome-text {
    text-align: left;
  }

  .gif-container {
    flex: 0 0 520px;
  }
}

@media (min-width: 1280px) {
  .welcome-text p {
    font-size: 20px;
  }
}
</style>

