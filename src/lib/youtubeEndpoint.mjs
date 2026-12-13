// Only an ID crosses the API boundary. Do not store, log or echo provider responses.
function reply(status, body) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

function captionText(value) {
  return value.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&').replace(/\s+/gu, ' ').trim();
}

export async function transcriptResponse(request, load) {
  if (request.method !== 'POST') return reply(405, { error: 'method' });
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return reply(415, { error: 'content_type' });
  }
  if (Number(request.headers.get('content-length')) > 128) return reply(413, { error: 'size' });
  const data = await request.json().catch(() => null);
  if (typeof data?.id !== 'string' || !/^[\w-]{11}$/.test(data.id) || Object.keys(data).length !== 1) {
    return reply(400, { error: 'invalid_id' });
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12000)]);
  try {
    const result = await load(data.id, signal);
    if (result === null) return reply(404, { error: 'no_captions' });
    if (!result?.segments.length) return reply(502, { error: 'track_unavailable' });
    if (result.videoDetails.videoId !== data.id) return reply(502, { error: 'unavailable' });
    const cues = [];
    let length = 0;
    for (const { offset, text } of result.segments) {
      if (!Number.isFinite(offset) || offset < 0 || typeof text !== 'string') continue;
      const clean = captionText(text);
      if (!clean) continue;
      length += clean.length;
      if (length > 500000 || cues.length >= 15000) return reply(413, { error: 'size' });
      cues.push({ seconds: Math.floor(offset), text: clean });
    }
    if (!cues.length) return reply(502, { error: 'track_unavailable' });
    return reply(200, {
      id: data.id, title: result.videoDetails.title, language: result.segments[0].lang,
      generated: Boolean(result.generated), cues
    });
  } catch (error) {
    if (signal.aborted) return reply(504, { error: 'timeout' });
    if (error?.message === 'rate_limited') return reply(429, { error: 'rate_limited' });
    if (['watch_unavailable', 'player_unavailable', 'login_required', 'not_listed', 'track_unavailable'].includes(error?.message)) {
      return reply(503, { error: error.message });
    }
    return reply(502, { error: 'unavailable' });
  }
}
