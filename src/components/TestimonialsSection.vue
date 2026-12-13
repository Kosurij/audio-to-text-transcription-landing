<template>
  <section class="testimonials" id="testimonials">
    <div class="testimonials-container">
      <div class="section-header">
        <h2 class="section-title">{{ t.reviews }}</h2>
        <p class="section-description">{{ t.reviewIntro }}</p>
      </div>

      <div class="testimonials-grid">
        <article
          v-for="(testimonial, index) in testimonials"
          :key="testimonial.text"
          class="card"
          :class="{ 'card-tall': index === 0 }"
        >
          <div class="card-stars" :aria-label="t.stars">★★★★★</div>
          <p class="card-text">“{{ testimonial.text }}”</p>
          <div class="card-author">
            <img
              v-if="testimonial.avatar"
              :src="testimonial.avatar"
              :alt="testimonial.name"
              class="author-img"
              loading="lazy"
              width="44"
              height="44"
            />
            <div v-else class="author-initials" aria-hidden="true">{{ testimonial.name[0] }}</div>
            <div class="author-name">{{ testimonial.name }}</div>
          </div>
        </article>
      </div>

      <div class="testimonials-slider">
        <div class="embla__viewport" ref="sliderViewportRef">
          <div class="embla__container">
            <div class="embla__slide" v-for="testimonial in testimonials" :key="testimonial.text">
              <article class="card">
                <div class="card-stars" :aria-label="t.stars">★★★★★</div>
                <p class="card-text">“{{ testimonial.text }}”</p>
                <div class="card-author">
                  <img
                    v-if="testimonial.avatar"
                    :src="testimonial.avatar"
                    :alt="testimonial.name"
                    class="author-img"
                    loading="lazy"
                    width="44"
                    height="44"
                  />
                  <div v-else class="author-initials" aria-hidden="true">{{ testimonial.name[0] }}</div>
                  <div class="author-name">{{ testimonial.name }}</div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>

      <a
        class="reviews-link"
        :href="`https://chromewebstore.google.com/detail/audio-to-text-transcripti/pkfoaaglghblmjjjpbniicjcpehfbmgd/reviews?hl=${languages[locale].tag}`"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ t.readReviews }}
      </a>
    </div>
  </section>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import { languages, type Locale } from '../i18n/locale';
import { ref, onMounted, onUnmounted } from 'vue'
import EmblaCarousel from 'embla-carousel'
import type { EmblaCarouselType } from 'embla-carousel'

const props = defineProps<{ locale: Locale }>();
const locale = useLocale(props.locale);
const { ui } = messages[locale];
const t = messages[locale].home;

const testimonials = [
  ['Robert Edge', 'robert-edge'],
  ['Ana Muravchik', 'ana-muravchik'],
  ['Andrii Stepura', 'andrii-stepura'],
  ['Vanessa Bianchi', 'vanessa-bianchi'],
  ['포도원', 'podowon'],
  ['Ilaiya Oliveira', 'ilaiya-oliveira'],
  ['Sergei Semenov', 'sergei-semenov'],
].map(([name, avatar], index) => ({ name, avatar: '/reviews/' + avatar + '.webp', text: ui.reviews[index] }))

const sliderViewportRef = ref<HTMLElement | null>(null)
let slider: EmblaCarouselType | null = null

onMounted(() => {
  if (!sliderViewportRef.value) return
  slider = EmblaCarousel(sliderViewportRef.value, {
    loop: true,
    align: 'center',
    containScroll: false,
  })
})

onUnmounted(() => {
  slider?.destroy()
  slider = null
})
</script>

<style scoped>
.testimonials {
  padding: var(--section-padding) 0;
  background: var(--color-surface);
}

.testimonials-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

.section-header {
  text-align: center;
  margin-bottom: var(--section-heading-gap);
}

.section-title {
  margin: 0;
  font-size: clamp(1.75rem, 4vw, 2.75rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--color-text);
}

.section-description {
  margin: 12px 0 0;
  font-size: 17px;
  color: var(--color-text-secondary);
}

.testimonials-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  align-items: stretch;
  gap: 20px;
}

.card {
  min-width: 0;
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--shadow-sm);
}

.card-tall {
  grid-row: 1 / 3;
}

.card-stars {
  color: #f59e0b;
  font-size: 16px;
  letter-spacing: 2px;
  line-height: 1;
}

.card-text {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 15px;
  line-height: 1.7;
  overflow-wrap: anywhere;
  flex: 1;
}

.card-author {
  display: flex;
  align-items: center;
  gap: 12px;
}

.author-img {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.author-initials {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--color-primary) 12%, var(--color-surface));
  border: 1px solid color-mix(in srgb, var(--color-primary) 22%, var(--color-border));
  color: var(--color-primary);
  font-size: 15px;
  font-weight: 700;
}

.author-name {
  color: var(--color-text);
  font-size: 14px;
  font-weight: 700;
}

.testimonials-slider {
  display: none;
}

.reviews-link {
  width: fit-content;
  margin: 32px auto 0;
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-primary);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
}

.reviews-link:hover {
  text-decoration: underline;
}

@media (max-width: 900px) {
  .testimonials-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto;
  }

  .card-tall {
    grid-row: auto;
  }
}

@media (max-width: 768px) {
  .testimonials {
    padding: var(--section-padding) 0;
  }

  .section-header {
    margin-bottom: var(--section-heading-gap);
  }

  .testimonials-grid {
    display: none;
  }

  .testimonials-slider {
    display: block;
  }

  .testimonials-slider .embla__viewport {
    overflow: hidden;
    touch-action: pan-y;
  }

  .testimonials-slider .embla__container {
    display: flex;
  }

  .testimonials-slider .embla__slide {
    min-width: 0;
    flex: 0 0 calc(100% - 40px);
    display: flex;
    padding: 0 8px;
  }

  .testimonials-slider .card {
    flex: 1;
    min-height: 280px;
  }
}
</style>
