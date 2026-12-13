import type { APIRoute } from 'astro';
import { locales, languages } from '../i18n/locale';
import { messages } from '../i18n/messages';

// The extension opens these two legacy .html URLs directly, without a language prefix.
export const GET: APIRoute = () => {
  const labels = Object.fromEntries(locales.map(locale => {
    const { shared, ui } = messages[locale];
    const { checkoutTitle, returnTitle, extension, signIn, installed } = ui;
    return [locale, { tag: languages[locale].tag, checkoutTitle, returnTitle, extension, signIn, installed, install: shared.install }];
  }));
  return new Response(`(() => {
    const labels = ${JSON.stringify(labels)};
    const language = new URLSearchParams(location.search).get('lang') || navigator.language;
    const key = language.toLowerCase().split('-')[0];
    const text = Object.hasOwn(labels, key) ? labels[key] : labels.en;
    document.documentElement.lang = text.tag;
    const button = document.querySelector('[data-label="install"]');
    document.title = button ? text.returnTitle : text.checkoutTitle;
    if (button) button.href += '?hl=' + text.tag;
    for (const field of document.querySelectorAll('[data-label]')) {
      field.textContent = text[field.dataset.label];
    }
  })();`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
};
