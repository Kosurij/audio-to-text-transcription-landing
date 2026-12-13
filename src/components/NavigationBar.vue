<template>
  <nav class="navbar" :class="{ expanded: menuOpen }" aria-label="Main" @keydown.esc="dismiss">
    <div class="navbar-inner">
      <a href="/" class="branding" aria-label="Audio To Text Transcription">
        <Logo />
        <span class="product-name">Audio To Text Transcription</span>
      </a>

      <div ref="sections" class="sections">
        <button
          ref="menuButton"
          type="button"
          class="menu-button"
          aria-label="Toggle navigation"
          aria-controls="section-links"
          :aria-expanded="menuOpen"
          @click="toggleMenu"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path :d="menuOpen ? 'M5 5l14 14M19 5 5 19' : 'M3 5h18M3 12h18M3 19h18'" />
          </svg>
        </button>
        <div id="section-links" class="section-links" :class="{ open: menuOpen }">
          <div ref="tools" class="tools">
            <button
              ref="toolsButton"
              type="button"
              class="nav-link tools-button"
              :class="{ current: currentHref }"
              aria-controls="tool-links"
              :aria-expanded="toolsOpen"
              @click="toggleTools"
            >
              <svg class="tools-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M14 6.5 17.5 10l4.2-4.2a6.5 6.5 0 0 1-8.6 8.3l-7 7a2.3 2.3 0 0 1-3.2-3.2l7-7a6.5 6.5 0 0 1 8.3-8.6z" />
              </svg>
              {{ siteSections.tools.name }}
              <svg class="chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <div v-show="toolsOpen" id="tool-links" class="tools-panel">
              <ToolLinks :current-href="currentHref" @select="close" />
            </div>
          </div>
          <div class="page-links">
            <a v-for="link in links" :key="link.href" :href="link.href" class="nav-link" @click="close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path :d="link.icon" />
              </svg>
              {{ link.label }}
            </a>
          </div>
          <InstallButton :page="page" placement="header" class="navbar-cta" @click="close">Add to Chrome</InstallButton>
        </div>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { siteSections } from '../data/siteSections';
import Logo from './Logo.vue';
import InstallButton from './InstallButton.vue';
import ToolLinks from './ToolLinks.vue';

const { page } = defineProps<{ page: string }>();
const links = [
  { label: 'Demo', href: '/#try-transcription', icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM10 8l6 4-6 4Z' },
  { label: 'Features', href: '/#features', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
  { label: 'How it works', href: '/#how-it-works', icon: 'M3 6l1.5 1.5L7 4.5M3 12l1.5 1.5L7 10.5M3 18l1.5 1.5L7 16.5M11 6h10M11 12h10M11 18h10' },
  { label: 'Pricing', href: '/#pricing', icon: 'M3 3h9l9 9a1.5 1.5 0 0 1 0 2l-7 7a1.5 1.5 0 0 1-2 0l-9-9zM8 8h.1' },
  { label: 'FAQ', href: '/#faq', icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3h.01' },
];

const currentHref = page === 'tools'
  ? siteSections.tools.href
  : siteSections.tools.pages.find(tool => tool.href === `/tools/${page.replaceAll('_', '-')}/`)?.href;

const menuOpen = ref(false);
const toolsOpen = ref(false);
const tools = ref<HTMLElement>();
const sections = ref<HTMLElement>();
const toolsButton = ref<HTMLButtonElement>();
const menuButton = ref<HTMLButtonElement>();

function toggleMenu() {
  menuButton.value?.focus({ preventScroll: true });
  menuOpen.value = !menuOpen.value;
  toolsOpen.value = false;
}

function toggleTools() {
  toolsButton.value?.focus({ preventScroll: true });
  toolsOpen.value = !toolsOpen.value;
}

function close() {
  toolsOpen.value = false;
  menuOpen.value = false;
}

function dismiss() {
  if (toolsOpen.value) {
    toolsOpen.value = false;
    toolsButton.value?.focus();
  } else if (menuOpen.value) {
    close();
    menuButton.value?.focus();
  }
}

function closeOutside(event: Event) {
  if (!menuOpen.value && !toolsOpen.value) return;
  const container = menuOpen.value ? sections : tools;
  if (!container.value?.contains(event.target as Node)) close();
}

let compact: MediaQueryList;
onMounted(() => {
  compact = window.matchMedia('(max-width: 62rem)');
  compact.addEventListener('change', close);
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
});

onBeforeUnmount(() => {
  compact.removeEventListener('change', close);
  document.removeEventListener('pointerdown', closeOutside);
  document.removeEventListener('focusin', closeOutside);
});
</script>

<style scoped>
.navbar {
  --bar-height: 72px;
  --nav-gap: clamp(6px, 5vw - 46px, 18px);
  --nav-accent: var(--accent-primary-hover);
  position: sticky;
  top: 0;
  z-index: 100;
  background: color-mix(in srgb, var(--color-background) 94%, transparent);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--color-border);
}

.sections,
.section-links {
  display: contents;
}

.page-links {
  display: flex;
  align-items: center;
  gap: var(--nav-gap);
}

.navbar-inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto minmax(0, 1fr);
  align-items: center;
  gap: var(--nav-gap);
  max-width: 80rem;
  min-height: var(--bar-height);
  margin-inline: auto;
  padding-inline: 24px;
}

.branding {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-right: auto;
  color: var(--color-text);
  text-decoration: none;
}

.product-name {
  font-size: clamp(1.05rem, 1.6vw, 1.25rem);
  font-weight: 700;
  letter-spacing: -.025em;
  line-height: 1.12;
}

button {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  font: inherit;
  color: inherit;
}

.nav-link,
.menu-button {
  display: flex;
  align-items: center;
  min-height: 44px;
  color: var(--color-text);
  border-radius: 10px;
}

.nav-link {
  padding: 0 8px;
  font-size: .95rem;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.nav-link:hover,
.menu-button:hover,
button[aria-expanded='true'],
.tools-button.current {
  background: color-mix(in srgb, var(--accent-primary) 9%, transparent);
  color: var(--nav-accent);
}

.navbar :focus-visible {
  outline: 2px solid var(--nav-accent);
  outline-offset: 2px;
}

.tools-button {
  gap: 5px;
  padding-inline: 12px 9px;
}

.tools-button[aria-expanded='true'] .chevron {
  transform: rotate(180deg);
}

.menu-button {
  display: none;
  width: 44px;
  justify-content: center;
}

.tools-icon,
.page-links svg {
  display: none;
}

.navbar-cta.install-button {
  justify-self: end;
  height: 42px;
  border-radius: 100px;
  padding-inline: 20px;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(26, 115, 232, .2);
}

@media (width > 62rem) {
  .tools-panel {
    left: 50%;
    transform: translateX(-50%);
    width: 35rem;
  }
}

.section-links:not(.open) .tools-panel,
.section-links.open {
  position: absolute;
  top: calc(100% + 6px);
  max-height: calc(100dvh - var(--bar-height) - 16px);
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  border-radius: 18px;
  box-shadow: var(--shadow-xl);
}

@media (min-width: 62rem) and (max-width: 70rem) {
  .navbar-inner {
    padding-inline: 16px;
  }

  .nav-link {
    padding-inline: 5px;
  }
}

@media (max-width: 62rem) {
  .navbar {
    --bar-height: 62px;
    --nav-gap: 6px;
  }

  .navbar-inner {
    display: flex;
    padding-inline: 16px 10px;
  }

  .navbar.expanded::before {
    content: '';
    position: absolute;
    inset: 100% 0 auto;
    height: calc(100dvh - var(--bar-height));
    background: rgb(9 20 43 / 28%);
  }

  .page-links {
    display: contents;
  }

  .menu-button {
    display: flex;
  }

  .section-links {
    display: none;
  }

  .section-links.open {
    display: block;
    right: 8px;
    width: min(24rem, 100% - 16px);
    padding: 12px;
  }

  .tools-button {
    width: 100%;
  }

  .chevron {
    margin-left: auto;
  }

  .section-links .nav-link {
    min-height: 48px;
    padding-inline: 14px;
    font-size: 1rem;
    gap: 14px;
  }

  .tools-icon,
  .page-links svg {
    display: block;
    color: var(--nav-accent);
  }

  .navbar-cta.install-button {
    display: flex;
    justify-self: stretch;
    margin: 12px 6px 6px;
    height: 46px;
  }
}

@media (max-width: 28rem) {
  .navbar-inner {
    padding-inline: 12px 6px;
    gap: 2px;
  }

  .product-name {
    font-size: .9375rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .navbar-cta.install-button {
    animation: none;
    transition: none;
  }
}
</style>
