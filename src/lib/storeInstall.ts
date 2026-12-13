import { languages, localeFromPath, type Locale } from '../i18n/locale';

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

  const metrika = (window as Window & {
    ym?: (counter: number, method: string, goal: string, params: Record<string, string>) => void;
  }).ym;
  try {
    metrika?.(105283733, 'reachGoal', 'cws_install_click', {
      locale: localeFromPath(window.location.pathname),
      page: link.dataset.cwsPage!,
      placement: link.dataset.cwsPlacement!,
    });
  } catch {
    // Analytics cannot interrupt navigation to the store.
  }
}
