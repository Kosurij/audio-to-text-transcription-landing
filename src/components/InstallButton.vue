<template>
  <a
    v-bind="chromeStoreLink"
    target="_blank"
    rel="noopener noreferrer"
    :class="['install-button', props.variant]"
  >
    <slot v-if="props.showIcon" name="icon">
      <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fill="currentColor" d="M0 12c0-2.156.563-4.219 1.594-6l5.156 8.953C7.781 16.781 9.703 18 12 18c.656 0 1.266-.094 1.875-.281l-3.563 6.187C4.454 23.11 0 18.094 0 12Zm17.11 3.094A5.82 5.82 0 0 0 18 12c0-1.781-.797-3.375-2.063-4.5h7.172c.563 1.406.891 2.953.891 4.5 0 6.656-5.39 12-12 12l5.11-8.906ZM22.36 6H12c-2.953 0-5.344 2.11-5.906 4.828L2.53 4.641C4.734 1.828 8.156 0 12 0c4.406 0 8.297 2.438 10.36 6ZM7.874 12A4.131 4.131 0 0 1 12 7.875c2.25 0 4.125 1.875 4.125 4.125A4.131 4.131 0 0 1 12 16.125 4.101 4.101 0 0 1 7.875 12Z"/>
      </svg>
    </slot>
    <span class="text">
      <slot>{{ messages[locale].shared.install }}</slot>
    </span>
  </a>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeInstallLink } from '../lib/storeInstall'
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale'
import type { Locale } from '../i18n/locale'

const props = withDefaults(defineProps<{
  placement: string
  locale?: Locale
  page?: string
  medium?: string
  variant?: 'primary' | 'outline'
  showIcon?: boolean
}>(), {
  variant: 'primary',
  showIcon: true,
})

const locale = useLocale(props.locale)
const chromeStoreLink = computed(() => storeInstallLink(props.placement, props.page, props.medium, locale))
</script>

<style scoped>
.install-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-decoration: none;
  font-weight: 500;
  font-size: 14px;
  padding: 8px 24px;
  border-radius: 4px;
  height: 36px;
  transition: background-color 0.2s ease, box-shadow 0.2s ease;
  position: relative;
  cursor: pointer;
  border: none;
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.icon {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
}

/* --- PRIMARY --- */
.primary {
  background: linear-gradient(135deg, #4c8dff 0%, #1a73e8 35%, #5a91ff 68%, #2d7bff 100%);
  background-size: 200% 200%;
  color: #fff;
  box-shadow: 0 8px 24px rgba(26, 115, 232, 0.35);
  transition: background-position 0.5s ease, box-shadow 0.3s ease;
  animation: gradientFlow 6s ease infinite;
}

.primary:hover {
  background-position: 100% 50%;
  box-shadow: 0 10px 30px rgba(26, 115, 232, 0.45);
}

.primary:active {
  box-shadow: 0 6px 18px rgba(26, 115, 232, 0.35);
}

.primary::after {
  content: '';
  position: absolute;
  top: -50%;
  left: -50%;
  width: 200%;
  height: 200%;
  background: radial-gradient(circle at center, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0) 60%);
  opacity: 0;
  transition: opacity 0.3s ease;
}

.primary:hover::after {
  opacity: 0.8;
}

/* --- OUTLINE --- */
.outline {
  background: transparent;
  border: 1px solid var(--color-border);
  color: var(--accent-primary);
  box-shadow: none;
}

.outline:hover {
  background: var(--color-surface);
  border-color: var(--accent-primary);
  box-shadow: var(--shadow-sm);
}

.outline .text {
  color: var(--accent-primary);
}

.outline svg {
  color: var(--accent-primary);
}

@media (max-width: 355px) {
  .icon {
    display: none;
  }
}

@keyframes gradientFlow {
  0% {
    background-position: 0% 50%;
  }
  50% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0% 50%;
  }
}
</style>
