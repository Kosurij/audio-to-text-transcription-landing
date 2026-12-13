import { locales, localeFromPath, type Locale } from './locale';

type Messages = typeof import('./en/copy.json') & { errors?: Record<string, string> };
type UI = typeof import('./en/ui.json');
const copies = import.meta.glob<Messages>('./*/copy.json', { import: 'default' });
const labels = import.meta.glob<UI>('./*/ui.json', { import: 'default' });

// Astro builds all routes. Vue islands in a browser load just the current language.
const requested = import.meta.env.SSR ? locales : [localeFromPath(location.pathname)];
const loaded = await Promise.all(requested.map(async locale => {
  const [copy, ui] = await Promise.all([
    copies[`./${locale}/copy.json`](),
    labels[`./${locale}/ui.json`](),
  ]);
  return [locale, { ...copy, ui }] as const;
}));
export const messages = Object.fromEntries(loaded) as Record<Locale, Messages & { ui: UI }>;
