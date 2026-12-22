export const listing = 'https://chromewebstore.google.com/detail/audio-to-text-transcription/pkfoaaglghblmjjjpbniicjcpehfbmgd?hl=en';

export function checkedRating(snapshot) {
  const { value, count } = snapshot ?? {};
  if (typeof value !== 'string' || !/^[1-5](?:\.\d+)?$/.test(value) || Number(value) > 5 ||
      typeof count !== 'string' || !/^[1-9]\d*$/.test(count) || !Number.isSafeInteger(Number(count))) {
    throw new Error('Invalid Chrome Web Store rating');
  }
  return { value, count };
}

export function parseRating(html) {
  const label = /aria-label="Average rating ([1-5](?:\.\d+)?) out of 5 stars\."/.exec(html);
  const count = label && html.slice(label.index, label.index + 12000)
    .match(/>(\d{1,3}(?:,\d{3})*|\d+) ratings?<\/a>/);
  return checkedRating({ value: label?.[1], count: count?.[1].replaceAll(',', '') });
}

// Read once per Netlify build, never from a visitor's browser.
let snapshot;
export function getBuildRating(fallback) {
  if (process.env.NETLIFY !== 'true') return fallback;
  return snapshot ??= fetch(listing, { signal: AbortSignal.timeout(5000) })
    .then(async response => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return parseRating(await response.text());
    })
    .catch(error => {
      console.warn('Using bundled Chrome Web Store rating', error.message);
      return fallback;
    });
}
