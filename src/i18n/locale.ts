export const languages = {
  en: { label: 'English', tag: 'en', og: 'en_US' },
  ru: { label: 'Русский', tag: 'ru', og: 'ru_RU' },
  de: { label: 'Deutsch', tag: 'de', og: 'de_DE' },
  fr: { label: 'Français', tag: 'fr', og: 'fr_FR' },
  es: { label: 'Español', tag: 'es', og: 'es_ES' },
  pt: { label: 'Português (Portugal)', tag: 'pt-PT', og: 'pt_PT' },
  ja: { label: '日本語', tag: 'ja', og: 'ja_JP' },
  ko: { label: '한국어', tag: 'ko', og: 'ko_KR' },
} as const;

export type Locale = keyof typeof languages;
export const locales = Object.keys(languages) as Locale[];

// The recording guide is an English pilot. Only advertise translations that exist.
export const tabGuidePath = '/guides/transcribe-chrome-tab-audio/';

export function hasTranslations(path: string) {
  return path !== tabGuidePath;
}

export function localeFromPath(path: string): Locale {
  return locales.find(key => key !== 'en' && (path === '/' + key || path.startsWith('/' + key + '/'))) ?? 'en';
}

export function localPath(path: string, locale: Locale) {
  const from = localeFromPath(path);
  const suffix = from === 'en' ? path : path.slice(from.length + 1) || '/';
  return locale === 'en' ? suffix : '/' + locale + suffix;
}
