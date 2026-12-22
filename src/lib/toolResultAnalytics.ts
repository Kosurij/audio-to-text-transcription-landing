import { locales, type Locale } from '../i18n/locale';

const key = 'att:tool-result-click';
const attributionWindow = 24 * 60 * 60 * 1000;
const sources = ['file', 'tab', 'microphone', 'podcast'] as const;
type Source = typeof sources[number];
type Context = { page: string; locale: Locale; source: Source };

function send(goal: 'tool_result_view' | 'tool_result_install', { page, locale, source }: Context) {
  try {
    const { ym } = window as Window & {
      ym?: (id: number, method: string, goal: string, params: Context) => void;
    };
    ym?.(105283733, 'reachGoal', goal, { page, locale, source });
  } catch { /* Analytics must not interfere with the result or welcome page. */ }
}

// Count the whole offer, independently of the animation or reduced-motion settings.
export function observeToolResult(element: HTMLElement, context: Context) {
  if (!window.IntersectionObserver) return;
  let timer: number | undefined;
  let stopped = false;
  const observer = new IntersectionObserver(entries => {
    if (stopped || document.hidden) return;
    for (const entry of entries) {
      window.clearTimeout(timer);
      if (entry.intersectionRatio >= 0.5) timer = window.setTimeout(qualify, 1000);
    }
  }, { threshold: 0.5 });

  function qualify() {
    if (stopped || document.hidden || !element.isConnected) return;
    if (observer.takeRecords().some(entry => entry.intersectionRatio < 0.5)) {
      restart();
      return;
    }
    stop();
    send('tool_result_view', context);
  }

  function restart() {
    window.clearTimeout(timer);
    observer.disconnect();
    if (!document.hidden) observer.observe(element);
  }

  function stop() {
    stopped = true;
    window.clearTimeout(timer);
    observer.disconnect();
    document.removeEventListener('visibilitychange', restart);
  }

  document.addEventListener('visibilitychange', restart);
  restart();
  return stop;
}

// Last tagged store click wins. Do not retain file names, URLs or transcript content.
export function rememberStoreClick(page: string, locale: Locale, placement: string, source?: string) {
  try {
    if (placement === 'tool_result' && source) {
      localStorage.setItem(key, JSON.stringify({ page, locale, source, at: Date.now() }));
    } else {
      localStorage.removeItem(key);
    }
  } catch { /* Storage may be disabled. Keep tracking clicks and following links. */ }
}

// The production extension opens /welcome/ on install. This is a proxy, not a store receipt.
export function checkToolResultInstall() {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const { at, page, locale, source } = JSON.parse(raw);
    const age = Date.now() - at;
    if (!Number.isSafeInteger(at) || age < 0 || age > attributionWindow ||
        typeof page !== 'string' || !/^[a-z0-9_]{1,64}$/.test(page) ||
        !locales.includes(locale) || !sources.includes(source)) {
      localStorage.removeItem(key);
      return;
    }

    if (location.pathname !== '/welcome/' || document.referrer.startsWith(location.origin + '/')) return;
    const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (navigation && navigation.type !== 'navigate') return;
    localStorage.removeItem(key);
    send('tool_result_install', { page, locale, source });
  } catch {
    // Drop a malformed marker without breaking the page when storage is blocked.
    try { localStorage.removeItem(key); } catch { /* unavailable */ }
  }
}
