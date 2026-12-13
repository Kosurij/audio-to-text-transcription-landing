import type { APIRoute } from 'astro';
import original from '../data/llms.txt?raw';
import { languages, locales, localPath } from '../i18n/locale';
import { messages } from '../i18n/messages';

export const GET: APIRoute = ({ site }) => {
  const localized = locales.filter(locale => locale !== 'en').map(locale => {
    const { home, sections } = messages[locale];
    const link = (name: string, path: string, description: string) =>
      `- [${name}](${new URL(localPath(path, locale), site)}) — ${description}`;
    return [
      '## ' + languages[locale].label,
      link([home.title, home.titleEnd].join(locale === 'ja' ? '' : ' '), '/', home.intro),
      ...Object.entries(sections).map(([path, [name, description]]) => link(name, path, description)),
    ].join('\n');
  });
  return new Response([original.trimEnd(), ...localized].join('\n\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
