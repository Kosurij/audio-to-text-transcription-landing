import { test } from 'node:test';
import assert from 'node:assert/strict';
import { videoLink, transcriptSentences, findSentences } from '../src/lib/videoTranscript.mjs';

test('video links open only a recognized post on the selected platform and omit tracking parameters', () => {
  assert.equal(videoLink('https://instagram.com/reel/ABC-123/?igsh=abc#t', 'Instagram'), 'https://www.instagram.com/reel/ABC-123/');
  assert.equal(videoLink(' https://www.instagram.com/p/ABC_123/ ', 'Instagram'), 'https://www.instagram.com/p/ABC_123/');
  assert.equal(videoLink('https://www.tiktok.com/@demo/video/123?share=abc', 'TikTok'), 'https://www.tiktok.com/@demo/video/123');
  assert.equal(videoLink('https://vm.tiktok.com/AbC123/', 'TikTok'), 'https://vm.tiktok.com/AbC123/');
  for (const bad of ['no link', 'http://instagram.com/reel/123', 'https://www.instagram.com.example/reel/1',
    'https://instagram.com/@alice', 'https://user@instagram.com/p/123', 'https://www.tiktok.com/@x/video/123']) {
    assert.equal(videoLink(bad, 'Instagram'), '');
  }
});

test('sentence search preserves the original and separates the opening hours from the tour', () => {
  const text = 'Join us. On Saturday, May 8, we’re open from 10 a.m. to 6 p.m. The last tour starts at 5.';
  const sentences = transcriptSentences(text);
  assert.equal(sentences.join(''), text);
  assert.deepEqual(findSentences(sentences, ' SATURDAY '), [1]);
  assert.equal(sentences[1].trim(), 'On Saturday, May 8, we’re open from 10 a.m. to 6 p.m.');
  assert.deepEqual(findSentences(sentences, ' '), []);
  assert.deepEqual(findSentences(sentences, 'x*'), []);
});

test('finds repeated words across sentences and handles multilingual input', () => {
  assert.deepEqual(findSentences(transcriptSentences('Flour first. Milk. A spoon of flour.'), 'flour'), [0,2]);
  assert.deepEqual(findSentences(transcriptSentences('Встреча в субботу. Позвоните завтра.'), 'СУББОТ'), [0]);
  assert.deepEqual(findSentences(transcriptSentences('東京・大阪。東京です。'), '東京'), [0,1]);
});

test('YouTube links keep the start time but discard playlist, share and tracking parameters', () => {
  const clean = 'https://www.youtube.com/watch?v=Ab1_3-67890';
  for (const link of [
    clean + '&t=370&list=PLabc',
    'https://youtu.be/Ab1_3-67890?si=123&t=6m10s',
    'https://m.youtube.com/shorts/Ab1_3-67890#t=370s',
    'https://www.youtube.com/embed/Ab1_3-67890?start=370'
  ]) assert.equal(videoLink(link,'YouTube'), clean + '&t=370s');
  assert.equal(videoLink(clean,'YouTube'), clean);
  for (const bad of [clean + '1', 'https://youtube.com/playlist?list=PLx', 'https://youtu.be.example/Ab1_3-67890',
    'https://www.youtube.com/watch?v=short', 'https://youtube.com/redirect?q=bad']) {
    assert.equal(videoLink(bad,'YouTube'), '');
  }
});
