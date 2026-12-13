// Normalize links locally. Caption lookup sends only the video ID, never the whole link.
export function videoLink(input, platform) {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    const host = url.hostname.replace(/^(www|m)\./, '');
    const { pathname } = url;
    if (platform === 'YouTube') {
      let id;
      if (host === 'youtu.be') id = pathname.match(/^\/([\w-]{11})\/?$/)?.[1];
      if (host === 'youtube.com') {
        id = pathname === '/watch' ? url.searchParams.get('v')
          : pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/)?.[1];
      }
      if (!id || !/^[\w-]{11}$/.test(id)) return '';
      const start = url.searchParams.get('t') || url.searchParams.get('start') || new URLSearchParams(url.hash.slice(1)).get('t') || '';
      const parts = start.match(/^(?:(\d{1,4})h)?(?:(\d{1,5})m)?(?:(\d{1,7})s?)?$/);
      const seconds = parts ? Number(parts[1] || 0) * 3600 + Number(parts[2] || 0) * 60 + Number(parts[3] || 0) : 0;
      return 'https://www.youtube.com/watch?v=' + id + (seconds ? '&t=' + seconds + 's' : '');
    }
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

export function socialVideoId(input, platform) {
  const normalized = videoLink(input, platform);
  if (!normalized || !['Instagram','TikTok'].includes(platform)) return '';
  const url = new URL(normalized);
  const path = url.pathname.slice(1).replace(/\/$/, '');
  if (platform === 'Instagram') return path.replace(/^reels\//, 'reel/');
  const short = url.hostname.match(/^(vm|vt)\.tiktok\.com$/);
  return short ? short[1] + '/' + path : path;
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
