import type { MarkdownInstance } from 'astro';
import type { Locale } from './locale';

type Meta = typeof import('./en/meta.json');
type Articles = typeof import('./en/articles.json');
const metadata = import.meta.glob<Meta>('./*/meta.json', { eager: true, import: 'default' });
const articles = import.meta.glob<Articles>('./*/articles.json', { eager: true, import: 'default' });
const guides = import.meta.glob<MarkdownInstance<Record<string, unknown>>>(
  '../../docs/content/{about-us,how-to-transcribe-video-to-text,how-to-transcribe-voice-memos,instagram-transcript,mp4-to-text,podcast-transcript,speech-to-text,tiktok-transcript,youtube-video-transcript}*.md'
);

export type ToolSlug = { [K in keyof Meta]: Meta[K] extends { heading: string } ? K : never }[keyof Meta];

export function getMeta(locale: Locale) {
  return metadata[`./${locale}/meta.json`];
}

export function getArticles(locale: Locale) {
  return articles[`./${locale}/articles.json`];
}

export function articlePath(name: string, locale: Locale) {
  const file = name === 'video-to-text' ? 'how-to-transcribe-video-to-text'
    : name === 'voice-memos-to-text' ? 'how-to-transcribe-voice-memos' : name;
  return `docs/content/${file}${locale === 'en' ? '' : '.' + locale}.md`;
}

export function getArticle(name: ToolSlug | 'about-us', locale: Locale) {
  return guides['../../' + articlePath(name, locale)]();
}
