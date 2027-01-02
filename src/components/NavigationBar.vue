<template>
  <nav class="navbar" :class="{ expanded: menuOpen }" :aria-label="ui.main" @keydown.esc="dismiss">
    <div class="navbar-inner">
      <a :href="home" class="branding" aria-label="Audio To Text Transcription">
        <Logo />
        <span class="product-name">Audio To Text Transcription</span>
      </a>

      <div ref="sections" class="sections">
        <button
          ref="menuButton"
          type="button"
          class="menu-button"
          :aria-label="ui.toggle"
          aria-controls="section-links"
          :aria-expanded="menuOpen"
          @click="toggleMenu"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path :d="menuOpen ? 'M5 5l14 14M19 5 5 19' : 'M3 5h18M3 12h18M3 19h18'" />
          </svg>
        </button>
        <div
          class="menu-popover"
          :class="{ open: menuOpen }"
          :style="{ '--main-rows': links.length + 2, '--language-rows': locales.length + 1 }"
        >
          <button type="button" class="menu-back" @click="dismiss">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 12H4m7-7-7 7 7 7" />
            </svg>
            {{ ui.main }}
          </button>
          <div id="section-links" class="section-links">
            <div ref="tools" class="tools">
              <button
                ref="toolsButton"
                type="button"
                class="nav-link tools-button"
                :class="{ current: currentHref }"
                :title="siteSections.tools.name"
                aria-controls="tool-links"
                :aria-expanded="toolsOpen"
                @click="toggleTools"
              >
                <svg class="tools-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 6.5 17.5 10l4.2-4.2a6.5 6.5 0 0 1-8.6 8.3l-7 7a2.3 2.3 0 0 1-3.2-3.2l7-7a6.5 6.5 0 0 1 8.3-8.6z" />
                </svg>
                <span>{{ siteSections.tools.name }}</span>
                <svg class="chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
              <div v-show="toolsOpen" id="tool-links" class="tools-panel">
                <ToolLinks :current-href="currentHref" @select="close" />
              </div>
            </div>
            <div class="page-links">
              <a v-for="link in links" :key="link.href" :href="link.href" :title="link.label" class="nav-link"
                 :aria-current="path === link.href ? 'page' : undefined" @click="close">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path :d="link.icon" />
                </svg>
                <span>{{ link.label }}</span>
              </a>
            </div>
            <div class="nav-actions">
              <details v-if="hasTranslations(path)" ref="language" class="language" @toggle="onLanguageToggle">
                <summary class="nav-link" :aria-label="languages[locale].label" :title="languages[locale].label">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                    <circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M2.5 12h19"/>
                  </svg>
                  <span>{{ locale.toUpperCase() }}</span>
                  <svg class="chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </summary>
                <div class="language-list">
                  <a v-for="key in locales" :key="key" class="nav-link"
                     :href="localPath(path, key)" :hreflang="languages[key].tag" :lang="languages[key].tag"
                     :aria-current="key === locale ? 'page' : undefined">{{ languages[key].label }}</a>
                </div>
              </details>
              <InstallButton :page="page" placement="header" class="navbar-cta" @click="close">{{ shared.install }}</InstallButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { useLocale } from '../i18n/useLocale';
import { messages } from '../i18n/messages';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { localPath, languages, locales, hasTranslations, type Locale } from '../i18n/locale';
import { getSections } from '../data/siteSections';
import Logo from './Logo.vue';
import InstallButton from './InstallButton.vue';
import ToolLinks from './ToolLinks.vue';

const { page, path, locale } = defineProps<{ page: string; path: string; locale: Locale }>();
useLocale(locale);
const siteSections = getSections(locale);
const home = localPath('/', locale);
const { ui, shared } = messages[locale];
const links = [
  { href: '#try-transcription', icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM10 8l6 4-6 4Z' },
  { href: '#features', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
  { href: '#how-it-works', icon: 'M3 6l1.5 1.5L7 4.5M3 12l1.5 1.5L7 10.5M3 18l1.5 1.5L7 16.5M11 6h10M11 12h10M11 18h10' },
  { href: 'pricing/', icon: 'M3 3h9l9 9a1.5 1.5 0 0 1 0 2l-7 7a1.5 1.5 0 0 1-2 0l-9-9zM8 8h.1' },
  { href: page === 'pricing' ? 'pricing/#faq' : '#faq', icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3h.01' },
].map((item, index) => ({ ...item, label: ui.nav[index], href: home + item.href }));

const currentHref = page === 'tools'
  ? siteSections.tools.href
  : siteSections.tools.pages.find(tool => tool.href === `${home}tools/${page.replaceAll('_', '-')}/`)?.href;

const language = ref<HTMLDetailsElement>();
const menuOpen = ref(false);
const toolsOpen = ref(false);
const tools = ref<HTMLElement>();
const sections = ref<HTMLElement>();
const toolsButton = ref<HTMLButtonElement>();
const menuButton = ref<HTMLButtonElement>();

function toggleMenu() {
  closeLanguage();
  menuButton.value?.focus({ preventScroll: true });
  menuOpen.value = !menuOpen.value;
  toolsOpen.value = false;
}

function onLanguageToggle() {
  if (language.value?.open) toolsOpen.value = false;
}

function closeLanguage() {
  if (language.value) language.value.open = false;
}

function toggleTools() {
  closeLanguage();
  toolsButton.value?.focus({ preventScroll: true });
  toolsOpen.value = !toolsOpen.value;
}

function close() {
  closeLanguage();
  toolsOpen.value = false;
  menuOpen.value = false;
}

function dismiss() {
  if (language.value?.open) {
    closeLanguage();
    language.value.querySelector('summary')?.focus();
  } else if (toolsOpen.value) {
    toolsOpen.value = false;
    toolsButton.value?.focus();
  } else if (menuOpen.value) {
    close();
    menuButton.value?.focus();
  }
}

function closeOutside(event: Event) {
  if (!menuOpen.value && !language.value?.contains(event.target as Node)) closeLanguage();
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
.menu-popover,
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
  min-height: var(--bar-height);
  padding-inline: clamp(24px, 50vw - 616px, 40px);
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
.page-links [aria-current='page'],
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

.menu-back,
.language .chevron,
.tools-icon,
.page-links svg {
  display: none;
}

.nav-actions {
  display: flex;
  justify-self: end;
  align-items: center;
  gap: var(--nav-gap);
}

.language { position: relative; }
.language summary { gap: 5px; font-size: .85rem; cursor: pointer; list-style: none; }
.language summary::-webkit-details-marker { display: none; }
.language-list {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 13rem;
  padding: 8px;
  max-height: calc(100dvh - var(--bar-height) - 16px);
  overflow-y: auto;
  border-radius: 16px;
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-xl);
}
.language-list [aria-current] { color: var(--nav-accent); font-weight: 700; }
.language-list [aria-current]::after { content: '✓'; margin-left: auto; }

.navbar-cta.install-button {
  justify-self: end;
  height: 42px;
  border-radius: 100px;
  padding-inline: 20px;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(26, 115, 232, .2);
}

@media (width > 78rem) {
  .navbar:not(:lang(en)) { --nav-gap: 8px; }
}

@media (width > 62rem) {
  .tools-panel {
    left: 50%;
    transform: translateX(-50%);
    width: 35rem;
  }
}

.menu-popover:not(.open) .tools-panel,
.menu-popover.open {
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

@media (min-width: 62rem) and (max-width: 78rem) {
  .navbar-inner {
    padding-inline: 16px;
  }

  .navbar { --nav-gap: 6px; }
  .navbar-cta.install-button { padding-inline: 12px; }
  .nav-link {
    padding-inline: 5px;
  }
}

@media (62rem < width <= 72rem) {
  .navbar:not(:lang(en)) .nav-link { font-size: .865rem; padding-inline: 4px; }
  .nav-actions { gap: 4px; }
  .language svg { display: none; }
  .nav-actions :deep(.install-button .icon) { display: none; }
}

@media (62rem < width <= 78rem) {
  .navbar:not(:lang(en)) .navbar-cta.install-button { padding-inline: 10px; }
  .navbar:not(:lang(en)) .navbar-cta :deep(.icon) { display: none; }
  .navbar:not(:lang(en)) .nav-actions { gap: 4px; }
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

  .nav-actions,
  .page-links {
    display: contents;
  }

  .menu-button {
    display: flex;
  }

  .menu-popover {
    display: none;
  }

  .menu-popover.open {
    --rail-width: 64px;
    --row-height: 48px;
    --menu-rows: var(--main-rows);
    /* Two 8px insets and the 1px border on each side. */
    --menu-height: calc(var(--menu-rows) * var(--row-height) + 18px);
    --slide: 300ms cubic-bezier(.22, .7, .3, 1);
    display: block;
    right: 8px;
    width: min(24rem, 100% - 16px);
    height: min(var(--menu-height), 100dvh - var(--bar-height) - 16px);
    overflow: clip;
  }

  .section-links {
    display: block;
    width: 100%;
    height: 100%;
    padding: 8px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .language {
    position: static;
  }

  .tools-button,
  .language summary,
  .menu-back {
    -webkit-tap-highlight-color: transparent;
  }

  .section-links .nav-link {
    min-height: var(--row-height);
    padding-inline: 14px;
    font-size: 1rem;
    gap: 5px;
  }

  .tools-button,
  .page-links a,
  .language summary {
    width: 100%;
  }

  .nav-link svg {
    flex: none;
  }

  .tools-icon,
  .page-links svg,
  .language summary svg:first-child {
    display: block;
    margin-right: 9px;
    color: var(--nav-accent);
  }

  .nav-link span,
  .nav-link .chevron {
    pointer-events: none;
  }

  .nav-link .chevron {
    display: block;
    transform: rotate(-90deg);
    color: var(--color-text-secondary);
  }

  .menu-popover:has(.tools-button[aria-expanded='true']) {
    --menu-height: 36rem;
  }

  .menu-popover:has(.language[open]) {
    --menu-rows: var(--language-rows);
  }

  .menu-popover:has(.tools-button[aria-expanded='true'], .language[open]) {
    background: color-mix(in srgb, var(--accent-primary) 5%, var(--color-surface-elevated));

    .tools-button,
    .page-links a,
    .language summary {
      width: var(--row-height);
    }

    .nav-link span,
    .chevron {
      opacity: 0;
    }

    .tools-button.current:not([aria-expanded='true']) {
      background: none;
    }

    .tools-button[aria-expanded='true'],
    .language[open] summary {
      background: var(--accent-primary);
      color: white;
    }

    .tools-button[aria-expanded='true'] svg,
    .language[open] summary svg {
      color: inherit;
    }

    .menu-back {
      display: flex;
    }
  }

  .menu-back {
    align-items: center;
    gap: 8px;
    position: absolute;
    inset: 0 0 auto var(--rail-width);
    height: var(--row-height);
    padding-inline: 16px;
    font-size: .9375rem;
    font-weight: 600;
    color: var(--nav-accent);
    background: var(--color-surface-elevated);
    border-bottom: 1px solid var(--color-border);
    outline-offset: -3px;
  }

  .tools-panel,
  .language-list {
    position: absolute;
    inset: var(--row-height) 0 0 var(--rail-width);
    min-width: 0;
    max-height: none;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--color-surface-elevated);
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }

  .tools-panel {
    display: flex;
    flex-direction: column;
  }

  .language-list .nav-link {
    white-space: normal;
    padding-inline: 8px;
    gap: 6px;
  }

  @media (prefers-reduced-motion: no-preference) {
    .menu-popover.open {
      transition: height var(--slide), background-color var(--slide);
    }

    .nav-link span,
    .nav-link .chevron {
      transition: opacity 140ms ease;
    }

    .menu-back,
    .tools-panel,
    .language-list {
      transition: transform var(--slide), display var(--slide) allow-discrete;
      @starting-style {
        transform: translateX(100%);
      }
    }

    .language::details-content {
      transition: content-visibility var(--slide) allow-discrete;
    }

    .menu-popover:not(:has(.tools-button[aria-expanded='true'], .language[open])) .menu-back,
    .tools-button[aria-expanded='false'] + .tools-panel,
    .language:not([open]) .language-list {
      transform: translateX(100%);
      pointer-events: none;
    }
  }

  .navbar-cta.install-button {
    display: none;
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
