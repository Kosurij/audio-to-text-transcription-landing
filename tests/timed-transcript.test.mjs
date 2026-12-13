import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timedLines, cueMatches, timeLabel } from '../src/lib/timedTranscript.mjs';

test('paste standalone or inline times, find a quote across lines, keep the first timestamp', () => {
  const cues = timedLines('0:23\nHere is one plus\r\n0:25 one thing.\n1:04:30\nOne plus one.');
  assert.deepEqual(cues.map(c => c.seconds), [23,25,3870]);
  assert.equal(timeLabel(3870), '1:04:30');
  assert.equal(timeLabel(23), '0:23');
  assert.deepEqual(cueMatches(cues, ' One   PLUS one '), [{first:0,last:1},{first:2,last:2}]);
  assert.deepEqual(cueMatches(cues, '  '), []);
  assert.deepEqual(timedLines('Plain\ntext'), [{seconds:null,text:'Plain text'}]);
});

test('WebVTT cue numbers and notes are ignored, seconds are rounded down', () => {
  const cues = timedLines('WEBVTT\n\nNOTE abc\n\n3\n00:06:10.560 --> 00:06:12.000\n<v Voice>One plus\n\n06:12.000 --> 06:14.000\none\nwill equal three.');
  assert.deepEqual(cues, [{seconds:370,text:'One plus'},{seconds:372,text:'one will equal three.'}]);
  assert.equal(timeLabel(370), '6:10');
  assert.deepEqual(cueMatches(cues, 'one plus one'), [{first:0,last:1}]);
});

import { publicLink, podcastSource, podcastLines } from '../src/lib/podcastTranscript.mjs';

test('Buzzsprout episode links match an exact GUID and public RSS feeds keep their own URL', () => {
  const match = {feed:'https://rss.buzzsprout.com/1538779.rss', guid:'Buzzsprout-20223122'};
  assert.deepEqual(podcastSource('https://weekly.podnews.net/1538779/episodes/20223122-acast-buys-libsyn'), match);
  assert.deepEqual(podcastSource('https://www.buzzsprout.com/1538779/20223122'), match);
  assert.deepEqual(podcastSource('https://example.org/feed.rss'), {feed:'https://example.org/feed.rss', guid:''});
  assert.equal(podcastSource('https://open.spotify.com/episode/test'), null);
  for (const bad of ['javascript:alert(1)', 'http://example.org/feed','https://user@example.com','https://localhost','https://10.0.0.2/','https://[::1]/']) {
    assert.equal(publicLink(bad),'');
  }
});

test('podcast transcripts preserve all SRT cues, text without timestamps and reject empty responses', () => {
  const srt = '1\n00:06:10,560 --> 00:06:12,000\nOne plus\n\n2\n00:06:12,000 --> 00:06:14,000\none will equal three.';
  assert.deepEqual(podcastLines(srt, 'application/x-subrip'), [{seconds:370,text:'One plus'},{seconds:372,text:'one will equal three.'}]);
  assert.deepEqual(podcastLines('2026 was busy.\n\nGoodbye.', 'text/plain'), [{seconds:null,text:'2026 was busy.'},{seconds:null,text:'Goodbye.'}]);
  assert.deepEqual(podcastLines('WEBVTT\n\nNOTE empty', 'text/vtt'), []);
  assert.deepEqual(podcastLines('<html>Not found</html>', 'text/plain'), []);
});
