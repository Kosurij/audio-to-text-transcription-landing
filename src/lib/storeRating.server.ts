import { getStore } from '@netlify/blobs';
import { storeRating } from '../data/landingContent';
import { checkedRating, ratingKey, ratingStore } from './storeRating.mjs';

let latest = storeRating;
let nextRead = 0;

export async function getStoreRating() {
  if (import.meta.env.DEV || Date.now() < nextRead) return latest;
  nextRead = Date.now() + 60_000;
  try {
    const signal = AbortSignal.timeout(200);
    const store = getStore(ratingStore, { fetch: (url, init) => fetch(url, { ...init, signal }) });
    const data = await store.get(ratingKey, { type: 'json' });
    if (data) latest = checkedRating(data);
    nextRead = Date.now() + 3600_000;
  } catch {
    // Serve the last known rating if storage is unavailable or not configured.
  }
  return latest;
}
