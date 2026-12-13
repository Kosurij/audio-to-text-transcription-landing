import { messages } from './messages';
import type { Locale } from './locale';

// Service responses have codes. Browser-side validation and recorder events
// may only have their original English message.
export function localizedError(locale: Locale, message: string, code = '') {
  if (!message) return '';
  const { errors, ui } = messages[locale];
  if (!errors) return message;
  const time = message.match(/Try again after (.+)\.$/)?.[1];
  if (Object.hasOwn(errors, code)) return errors[code] + (time ? ' ' + ui.after.replace('{time}', time) : '');
  if (Object.hasOwn(errors, message)) return errors[message];
  if (message.startsWith('Choose a non-empty')) return errors.EMPTY_FILE;
  if (message.startsWith('This file format')) return errors.UNSUPPORTED_FORMAT;
  if (message.startsWith('This browser')) return ui.browser;
  if (message.startsWith('The audio exceeds')) return errors.AUDIO_TOO_LONG;
  const size = message.match(/(\d+) MB/)?.[1];
  if (size && message.startsWith('MPEG files')) return ui.mpeg.replace('{size}', size);
  if (size && message.startsWith('This file is too large')) return ui.size.replace('{size}', size);
  return ui.failed;
}
