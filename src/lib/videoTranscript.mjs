// Keep the link in the browser. The speech API only receives a user-selected file or recording.
export function videoLink(input, platform) {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    const host = url.hostname.replace(/^(www|m)\./, '');
    const { pathname } = url;
    if (platform === 'Instagram' && host === 'instagram.com' &&
        /^\/(?:reels?|p|tv)\/[\w-]+\/?$/.test(pathname)) {
      return 'https://www.instagram.com' + pathname;
    }
    if (platform === 'TikTok' &&
        ((host === 'tiktok.com' && /^\/(?:@[\w.-]+\/video\/\d+|t\/[\w-]+)\/?$/.test(pathname)) ||
         (/^(vm|vt)\.tiktok\.com$/.test(host) && /^\/[\w-]+\/?$/.test(pathname)))) {
      return url.origin + pathname;
    }
  } catch { /* Wait for the user to finish entering the URL. */ }
  return '';
}

export function transcriptSentences(text) {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
    return Array.from(segmenter.segment(text), item => item.segment);
  }
  return text.split(/(?<=[.!?])(?=\s+\p{Lu})|(?<=[。！？])/u);
}

export function findSentences(sentences, term) {
  const keyword = term.trim().toLowerCase();
  if (!keyword) return [];
  const matches = [];
  sentences.forEach((s, i) => {
    if (s.toLowerCase().includes(keyword)) matches.push(i);
  });
  return matches;
}
