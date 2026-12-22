import { getStore } from '@netlify/blobs';
import { notify } from '../../src/lib/indexnow.mjs';

export default async function handler(request) {
  const { payload } = await request.json();
  if (payload?.context !== 'production' || !payload.id) return;
  await notify(payload, getStore({ name: 'indexnow', consistency: 'strong' }));
}
