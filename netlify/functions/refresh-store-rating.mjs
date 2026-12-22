import { getStore } from '@netlify/blobs';
import { listing, parseRating, ratingKey, ratingStore } from '../../src/lib/storeRating.mjs';

export const config = { schedule: '15 4 * * *' };

export default async function refreshRating() {
  const response = await fetch(listing, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Chrome Web Store returned ' + response.status);
  // Never overwrite the previous snapshot on a failed or incomplete scrape.
  const snapshot = parseRating(await response.text());
  await getStore(ratingStore).setJSON(ratingKey, snapshot);
}
