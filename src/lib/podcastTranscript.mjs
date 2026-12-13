import { timedLines } from './timedTranscript.mjs';

export function publicLink(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) ||
        /\.(localhost|internal|local|lan|home)$/i.test(url.hostname)) return '';
    url.hash = '';
    return url.href;
  } catch { return ''; }
}

export function podcastSource(input) {
  const valid = publicLink(input);
  if (!valid) return null;
  const { hostname, pathname } = new URL(valid);
  if (['www.buzzsprout.com','buzzsprout.com','weekly.podnews.net'].includes(hostname)) {
    const match = pathname.match(/^\/(\d+)\/(?:episodes\/)?(\d+)(?:-|\/|$)/);
    if (match) return { feed: 'https://rss.buzzsprout.com/' + match[1] + '.rss', guid: 'Buzzsprout-' + match[2] };
  }
  if (['podcasts.apple.com', 'open.spotify.com'].includes(hostname)) return null;
  return { feed:valid, guid:'' };
}

// Only send numeric Buzzsprout identifiers to the API. Other hosts stay in the browser.
export function buzzsproutId(feed, guid) {
  const show = feed.match(/^https:\/\/rss\.buzzsprout\.com\/(\d{1,18})\.rss$/)?.[1];
  const episode = guid?.match(/^Buzzsprout-(\d{1,18})$/)?.[1];
  return show && episode ? show + '/' + episode : '';
}

// Read only the public feed or published text, never the episode audio.
export async function readPublicText(url, signal) {
  const link = publicLink(url);
  if (!link) throw new Error('Invalid URL');
  const response = await fetch(link,
    {signal, credentials:'omit', referrerPolicy:'no-referrer'});
  if (!response.ok || !response.body) throw new Error('Unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > 8 * 1024 * 1024) {
      await reader.cancel();
      throw new Error('File too large');
    }
    text += decoder.decode(value, {stream:true});
  }
}

export function episodesFromRSS(xml) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Invalid feed');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Invalid feed');
  return Array.from(doc.querySelectorAll('rss > channel > item'), item => {
    const links = Array.from(item.children)
      .filter(el => el.localName === 'transcript' && (el.prefix === 'podcast' || el.namespaceURI?.includes('podcastindex.org/namespace/')))
      .map(el => ({url:publicLink(el.getAttribute('url')),type:el.getAttribute('type')?.split(';')[0].trim().toLowerCase()}))
      .filter(link => link.url);
    const sources = ['text/vtt', 'application/x-subrip', 'text/plain']
      .map(type => links.find(link => link.type === type)).filter(Boolean);
    return {
      title: item.querySelector('title')?.textContent?.trim() || 'Untitled episode',
      guid: item.querySelector('guid')?.textContent?.trim(),
      original: links.find(link => link.type === 'text/html')?.url || links[0]?.url,
      sources
    };
  });
}

export function podcastLines(text, type) {
  const raw = text.trim();
  if (!raw || /^\s*<(?:!doctype|html)\b/i.test(raw)) return [];
  if (type === 'text/plain') {
    return raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
      .map(text => ({text, seconds:null}));
  }
  // SRT uses the same cue blocks with comma-separated milliseconds.
  if (type === 'application/x-subrip') return timedLines('WEBVTT\n\n' + raw);
  return /^WEBVTT\b/.test(raw) ? timedLines(raw) : [];
}
