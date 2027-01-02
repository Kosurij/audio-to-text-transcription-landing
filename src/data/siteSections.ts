import { localPath, localeFromPath, tabGuidePath, type Locale } from '../i18n/locale';
import { messages } from '../i18n/messages';

export function getSections(locale: Locale) {
  const { sections, ui } = messages[locale];
  const entry = (path: keyof typeof sections) => {
    const [name, description] = sections[path];
    return { name, description, href: localPath(path, locale) };
  };
  return {
    tools: {
      ...entry('/tools/'),
      pages: [
        { ...entry('/tools/video-to-text/'), group: ui.fileGroup, icon: 'video' },
        { ...entry('/tools/voice-memos-to-text/'), group: ui.fileGroup, icon: 'waveform' },
        { ...entry('/tools/speech-to-text/'), group: ui.fileGroup, icon: 'microphone' },
        { ...entry('/tools/mp4-to-text/'), group: ui.fileGroup, icon: 'file' },
        { ...entry('/tools/youtube-video-transcript/'), group: ui.platformGroup, icon: 'youtube' },
        { ...entry('/tools/instagram-transcript/'), group: ui.platformGroup, icon: 'instagram' },
        { ...entry('/tools/tiktok-transcript/'), group: ui.platformGroup, icon: 'tiktok' },
        { ...entry('/tools/podcast-transcript/'), group: ui.platformGroup, icon: 'podcast' },
      ],
    },
    company: {
      ...entry('/company/'),
      pages: [entry('/company/about/'), entry('/company/contact/')],
    },
    legal: {
      ...entry('/legal/'),
      pages: [entry('/legal/privacy/'), entry('/legal/terms/'), entry('/legal/refund/')],
    },
  };
}

export function getToolGroups(locale: Locale) {
  const { pages } = getSections(locale).tools;
  return [...new Set(pages.map(tool => tool.group))].map(name => ({
    name, pages: pages.filter(tool => tool.group === name),
  }));
}

export function getBreadcrumbs(pathname: string, fallbackName?: string) {
  const href = pathname.endsWith('/') ? pathname : pathname + '/';
  const locale = localeFromPath(href);
  const home = { name: messages[locale].ui.home, href: localPath('/', locale) };
  if (href === tabGuidePath) return [home, { name: 'Chrome tab audio', href }];
  if (href === localPath('/pricing/', locale)) {
    return [home, { name: messages[locale].shared.pricing, href }];
  }
  if (href === localPath('/demo/', locale)) {
    return [home, { name: messages[locale].videoDemo.label, href }];
  }
  for (const section of Object.values(getSections(locale))) {
    if (href === section.href) return [home, section];
    const page = section.pages.find(page => page.href === href);
    if (page) return [home, section, page];
  }
  return fallbackName ? [home, { name: fallbackName, href: pathname }] : [];
}
