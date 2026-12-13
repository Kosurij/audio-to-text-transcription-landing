import { inject, provide, type InjectionKey } from 'vue';
import type { Locale } from './locale';

const language: InjectionKey<Locale> = Symbol('language');

// Astro passes the page language to each Vue island. Its children inherit it.
export function useLocale(locale?: Locale) {
  if (locale) provide(language, locale);
  return locale ?? inject(language, 'en');
}
