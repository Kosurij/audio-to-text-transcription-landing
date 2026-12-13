import type { Locale } from '../i18n/locale';

type Source = 'file' | 'microphone' | 'tab' | 'youtube' | 'instagram' | 'tiktok' | 'podcast' | 'manual';
type Goal = 'preview_hero_click' | 'preview_file_selected' | 'preview_started' | 'preview_succeeded'
  | 'preview_copy' | 'preview_extension_click' | 'preview_limit_extension_click';
type Kind = 'audio' | 'captions' | 'published' | 'full' | 'quote' | 'timestamp';
type Stage = 'preparing' | 'uploading' | 'processing' | 'response' | 'lookup' | 'episode';

const reasons = new Set([
  'EMPTY_FILE', 'FILE_TOO_LARGE', 'INVALID_AUDIO', 'AUDIO_TOO_LONG', 'UNSUPPORTED_FORMAT',
  'NO_AUDIO_TRACK', 'NO_SPEECH_DETECTED', 'INVALID_FILE', 'DAILY_PREVIEW_LIMIT',
  'PREVIEW_CAPACITY_REACHED', 'REQUEST_RATE_LIMIT', 'PREVIEW_BUSY', 'PREVIEW_TIMEOUT',
  'PREVIEW_DISABLED', 'PREVIEW_UNAVAILABLE', 'PREVIEW_TOOLS_LOAD_FAILED', 'INVALID_RESPONSE',
  'NETWORK_ERROR', 'INVALID_REQUEST', 'ORIGIN_NOT_ALLOWED', 'VIDEO_UNAVAILABLE',
  'no_captions', 'login_required', 'not_listed', 'rate_limited', 'busy', 'unavailable',
]);

// Link services can return arbitrary error text. Never send it or the submitted content.
function reasonFor(error: unknown) {
  if (error instanceof DOMException && error.name === 'TimeoutError') return 'PREVIEW_TIMEOUT';
  if (error instanceof TypeError) return 'NETWORK_ERROR';
  const code = error instanceof Error ? error.message : error;
  return typeof code === 'string' && reasons.has(code) ? code : 'unknown';
}

export function previewAnalytics(page: string, locale: Locale, source: Source) {
  function send(goal: Goal | 'preview_failed', detail: Record<string, string>) {
    try {
      const { ym } = window as Window & {
        ym?: (id: number, method: string, name: string, params: Record<string, string>) => void;
      };
      ym?.(105283733, 'reachGoal', goal, { page, locale, source, ...detail });
    } catch { /* A blocked counter must never interrupt the preview. */ }
  }
  return {
    track(goal: Goal, kind?: Kind) {
      send(goal, kind ? { kind } : {});
    },
    failed(stage: Stage, error: unknown) {
      send('preview_failed', { stage, reason: reasonFor(error) });
    },
  };
}
