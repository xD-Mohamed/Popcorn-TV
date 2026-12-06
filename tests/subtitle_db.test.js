'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { list } = require('../lib/subs');
const db = 'https://api.thesubtitledb.org';
const open = 'https://subs5.strem.io/en/download/1';
const sub = (id, lang, changes) => ({ id, language: lang, format: 'srt', bytes: 4200, download_url: db + '/get/' + id, release_name: 'WEB-DL', ...changes });
const page = (...items) => Response.json({ subtitles: { items } });

test('keyless subtitle backup supplies Arabic and English for the exact episode alongside OpenSubtitles', async () => {
  const requests = [];
  const rows = await list('tt0903747:1:2', { fetch: async raw => {
    const u = new URL(raw);
    if (u.hostname === 'opensubtitles-v3.strem.io') return Response.json({ subtitles: [{ id: 'first', lang: 'ara', url: open }] });
    requests.push(u);
    const lang = u.searchParams.get('lang');
    return page(sub(lang === 'ar' ? 42 : 51, lang));
  } });
  assert.deepEqual(requests.map(u => u.origin + u.pathname), Array(2).fill(db + '/v1/by-imdb/tt0903747/season/1/episode/2'));
  assert.deepEqual(requests.map(u => u.searchParams.get('lang')).sort(), ['ar', 'en']);
  assert.ok(requests.every(u => u.searchParams.get('format') === 'srt' && !u.searchParams.has('key')));
  assert.deepEqual(rows.map(r => [r.lang, r.source, r.url]), [
    ['ar', 'OpenSubtitles', open], ['ar', 'The Subtitle Database', db + '/get/42'], ['en', 'The Subtitle Database', db + '/get/51'],
  ]);
});

test('subtitle backup drops mismatched, oversized, AI-marked and untrusted-file results', async () => {
  const rows = await list('tt0133093', { fetch: async raw => {
    const u = new URL(raw);
    if (u.hostname === 'opensubtitles-v3.strem.io' || u.searchParams.get('lang') !== 'ar') return new Response(null, { status: 503 });
    return page(sub(8, 'ar', { download_url: 'https://elsewhere.invalid/get/8' }), sub(9, 'ar', { download_url: db + '/get/42' }),
      sub(10, 'ar', { format: 'ass' }), sub(11, 'ar', { ai: 'translation' }), sub(12, 'ar', { ai_transcribed: true }), sub(13, 'en'),
      sub(14, 'ar', { bytes: 12 * 1024 * 1024 }), sub(15, 'ar', { download_url: db + '/get/15?key=should-not-be-exposed' }), sub(42, 'ar'));
  } });
  assert.deepEqual(rows.map(r => r.url), [db + '/get/42']);
});

test('a subtitle catalogue redirect never fetches another origin', async () => {
  const seen = [];
  const rows = await list('tt0133093', { fetch: async raw => {
    const u = new URL(raw);
    seen.push(u.origin);
    if (u.hostname === 'opensubtitles-v3.strem.io') return Response.json({ subtitles: [{ lang: 'ara', url: open }] });
    return new Response(null, { status: 302, headers: { Location: 'https://other.invalid/' } });
  } });
  assert.equal(seen.filter(x => x === db).length, 2);
  assert.ok(!seen.includes('https://other.invalid'));
  assert.deepEqual(rows.map(r => r.url), [open]);
});

test('subtitle catalogues cannot buffer a response past their size budget', async () => {
  const piece = Buffer.from(' '.repeat(128 * 1024));
  let cancelled = 0;
  const tracks = await list('tt0133093', { fetch: async url => {
    if (new URL(url).origin !== db) return new Response(null, { status: 503 });
    let left = 14;
    return new Response(new ReadableStream({ pull(c) { if (left-- > 0) c.enqueue(piece); else c.close(); }, cancel() { cancelled++; } }));
  } });
  assert.deepEqual(tracks, []);
  assert.equal(cancelled, 2);
});
