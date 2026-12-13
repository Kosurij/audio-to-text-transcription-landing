// Accept the time labels copied from YouTube and the start time of WebVTT cues.
const label = /^(?:(\d{1,4}):)?(\d{1,2}):([0-5]\d)(?:[.,]\d{3})?(?:\s+|$)/;
export function timedLines(raw) {
  const cues = [];
  let seconds = null;
  let pieces = [];
  const vtt = /^WEBVTT\b/.test(raw.trimStart());
  function flush() {
    if (pieces.length) cues.push({ seconds, text: pieces.join(' ') });
    pieces = [];
  }
  for (const block of raw.trim().split(vtt ? /\r?\n\s*\r?\n/ : /\r?\n/)) {
    let line = block.trim();
    if (vtt) {
      const rows = line.split(/\r?\n/);
      const n = rows.findIndex(row => row.includes('-->'));
      if (n < 0 || n > 1) continue;
      line = rows[n].split('-->')[0].trim() + ' ' + rows.slice(n + 1).join(' ').replace(/<[^>]*>/g, '')
        .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
    }
    const parts = line.match(label);
    if (parts) {
      flush();
      seconds = Number(parts[1] || 0) * 3600 + Number(parts[2]) * 60 + Number(parts[3]);
      line = line.slice(parts[0].length).trim();
    }
    if (line) pieces.push(line);
  }
  flush();
  return cues;
}

export function timeLabel(seconds) {
  const minutes = Math.floor(seconds / 60);
  const hh = Math.floor(minutes / 60);
  const pad = n => String(n).padStart(2, '0');
  return (hh ? hh + ':' + pad(minutes % 60) : minutes) + ':' + pad(seconds % 60);
}

// Find phrases even when consecutive captions split the words across two lines.
export function cueMatches(cues, term) {
  const needle = term.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!needle) return [];
  let full = '';
  const offsets = [];
  for (const cue of cues) {
    offsets.push(full.length);
    full += cue.text.toLowerCase().replace(/\s+/g, ' ') + ' ';
  }
  const matches = [];
  let first = 0;
  let last = 0;
  for (let pos = full.indexOf(needle); pos >= 0; pos = full.indexOf(needle, pos + needle.length)) {
    while (offsets[first + 1] <= pos) first++;
    last = Math.max(last, first);
    while (offsets[last + 1] < pos + needle.length) last++;
    if (matches.at(-1)?.first !== first) matches.push({ first, last });
  }
  return matches;
}

// Anchor a timestamped link to the first caption at or after its start.
export function cueAtStart(cues, start) {
  if (!start) return 0;
  const next = cues.findIndex(cue => cue.seconds >= start);
  return next < 0 ? Math.max(0, cues.length - 1) : next;
}
