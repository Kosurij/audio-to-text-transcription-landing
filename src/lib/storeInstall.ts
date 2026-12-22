import { languages, localeFromPath, type Locale } from '../i18n/locale';
import { rememberStoreClick } from './toolResultAnalytics';

const listing = 'https://chromewebstore.google.com/detail/audio-to-text-transcription/pkfoaaglghblmjjjpbniicjcpehfbmgd?hl=en';

export function storeInstallLink(placement: string, page = 'home', medium = 'cpc', locale: Locale = 'en') {
  const url = new URL(listing);
  url.searchParams.set('hl', languages[locale].tag);
  url.searchParams.set('utm_source', 'site');
  url.searchParams.set('utm_medium', medium);
  url.searchParams.set('utm_campaign', `install_${page}`);
  url.searchParams.set('utm_content', placement);
  return {
    href: url.href,
    'data-cws-page': page,
    'data-cws-placement': placement,
  };
}

export function trackStoreInstall(event: MouseEvent) {
  if (event.type === 'auxclick' && event.button !== 1) return;
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[data-cws-page][data-cws-placement]');
  if (!link) return;

  const locale = localeFromPath(window.location.pathname);
  const page = link.dataset.cwsPage!;
  const placement = link.dataset.cwsPlacement!;
  const source = link.dataset.cwsSource;
  rememberStoreClick(page, locale, placement, source);

  const metrika = (window as Window & {
    ym?: (counter: number, method: string, goal: string, params: Record<string, string>) => void;
  }).ym;
  try {
    metrika?.(105283733, 'reachGoal', 'cws_install_click', {
      locale, page, placement, ...(source ? { source } : {}),
    });
  } catch {
    // Analytics cannot interrupt navigation to the store.
  }
}
