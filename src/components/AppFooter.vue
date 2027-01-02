<template>
  <footer class="footer">
    <div class="footer-container">
      <div class="footer-main">

        <!-- Колонка 1: Бренд -->
        <div class="footer-brand">
          <div class="footer-logo">
            <Logo loading="lazy" />
            <span class="footer-logo-text">Audio To Text Transcription</span>
          </div>
          <p class="footer-tagline">
            {{ t.tagline }}
          </p>
          <div class="footer-badges">
            <a
              class="footer-badge"
              href="https://www.producthunt.com/products/audio-to-text-transcription?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-audio-to-text-transcription"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                class="ph-badge-light"
                src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1062809&theme=light"
                :alt="t.productHunt"
                width="250"
                height="54"
                loading="lazy"
              />
              <img
                class="ph-badge-dark"
                src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1062809&theme=dark"
                :alt="t.productHunt"
                width="250"
                height="54"
                loading="lazy"
              />
            </a>
            <a
              v-if="props.showNxGnBadge"
              class="footer-badge"
              href="https://www.nxgntools.com/tools/audio-to-text-transcription?utm_source=audio-to-text-transcription"
              target="_blank"
              rel="noopener"
            >
              <img
                src="https://www.nxgntools.com/api/embed/audio-to-text-transcription?type=PLACED_3RD_ON"
                :alt="t.award"
                width="180"
                height="48"
                loading="lazy"
              />
            </a>
          </div>
        </div>

        <!-- Колонка 2: Product -->
        <div class="footer-col">
          <h3 class="footer-col-title">{{ t.product }}</h3>
          <ul class="footer-links">
            <li><a :href="home + '#try-transcription'">{{ t.demo }}</a></li>
            <li><a :href="localPath('/demo/', locale)">{{ messages[locale].videoDemo.label }}</a></li>
            <li><a :href="home + '#features'">{{ t.features }}</a></li>
            <li><a :href="home + '#how-it-works'">{{ t.how }}</a></li>
            <li><a :href="home + '#testimonials'">{{ t.reviews }}</a></li>
            <li><a :href="localPath('/pricing/', locale)">{{ t.pricing }}</a></li>
            <li><a :href="home + '#faq'">{{ t.faq }}</a></li>
          </ul>
        </div>

        <div v-for="section in siteSections" :key="section.href" class="footer-col">
          <h3 class="footer-col-title">{{ section.name }}</h3>
          <ul class="footer-links">
            <li v-for="page in section.pages" :key="page.href">
              <a :href="page.href">{{ page.name }}</a>
            </li>
          </ul>
        </div>

      </div>

      <div class="footer-bottom">
        <p class="footer-copyright">© {{ currentYear }} Audio to Text Transcription. {{ ui.allRights }}</p>
        <div class="footer-entity">
          <p class="footer-entity-line">Kobaltstack LLC</p>
          <p class="footer-entity-line">447 Broadway, 2nd Floor, 3436, New York, NY 10013, New York, US</p>
          <p class="footer-entity-line">
            <a href="mailto:info@audio-to-text-transcription.com">info@audio-to-text-transcription.com</a>
          </p>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import type { Locale } from '../i18n/locale';
import Logo from './Logo.vue';
import { localPath } from '../i18n/locale';
import { getSections } from '../data/siteSections';

const props = defineProps<{ locale: Locale; showNxGnBadge?: boolean }>();
const locale = useLocale(props.locale);
const { ui } = messages[locale];
const t = messages[locale].shared;
// <Logo /> без prop compact — размер иконки будет 32px (vs 40px в старом AppFooter с compact=true)
const siteSections = getSections(locale);
const home = localPath('/', locale);
const currentYear = new Date().getFullYear();
</script>

<style scoped>
.footer {
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  padding: var(--section-padding) 0 24px;
}

.footer-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

.footer-main {
  display: grid;
  grid-template-columns: 2fr repeat(4, 1fr);
  gap: 48px;
  margin-bottom: 48px;
}

.footer-brand {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.footer-logo {
  display: flex;
  align-items: center;
  gap: 8px;
}

.footer-logo-text {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text);
}

.footer-tagline {
  font-size: 14px;
  line-height: 1.6;
  color: var(--color-text-secondary);
  max-width: 280px;
  margin: 0;
}

.footer-col-title {
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--color-text);
  margin-bottom: 16px;
}

.footer-links {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.footer-links a {
  font-size: 14px;
  color: var(--color-text-secondary);
  text-decoration: none;
  transition: color 0.15s;
}

.footer-links a:hover {
  color: var(--accent-primary);
}

.footer-bottom {
  border-top: 1px solid var(--color-border);
  padding-top: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.footer-entity {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: right;
}

.footer-entity-line {
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-secondary);
  margin: 0;
}

.footer-entity-line a {
  color: inherit;
  text-decoration: none;
  transition: color 0.15s;
}

.footer-entity-line a:hover {
  color: var(--accent-primary);
}

.footer-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.footer-badge {
  display: inline-block;
  flex-shrink: 0;
}

.footer-badge img {
  display: block;
  height: 48px;
  width: auto;
}

.footer-badge img.ph-badge-dark {
  display: none;
}

html[data-theme='dark'] .footer-badge img.ph-badge-light {
  display: none;
}

html[data-theme='dark'] .footer-badge img.ph-badge-dark {
  display: block;
}

.footer-copyright {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin: 0;
}

@media (max-width: 1024px) {
  .footer-main {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 24px;
  }

  .footer-brand {
    grid-column: 1 / -1;
  }

  .footer-links {
    overflow-wrap: anywhere;
    hyphens: auto;
  }
}

@media (max-width: 768px) {
  .footer-main {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 32px;
  }
}

@media (max-width: 480px) {
  .footer-main {
    grid-template-columns: 1fr;
  }

  .footer-entity {
    text-align: left;
  }
}
</style>
