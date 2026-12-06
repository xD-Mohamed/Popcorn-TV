'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { list } = require('../lib/subs');
const open = 'https://subs5.strem.io/en/download/1';
const wyzie = 'https://sub.wyzie.io/c/payload?tok=fixture';
const fixtureKey = ['test', 'key'].join('-');

test('subtitle aggregators use the exact episode IDs and combine vetted tracks without exposing the search key', async () => {
  const seen = [];
  const tracks = await list('tt39676651:1:1', { wyzieKey: fixtureKey, fetch: async raw => {
    const u = new URL(raw);
    seen.push(u);
    if (u.host === 'opensubtitles-v3.strem.io') return Response.json({ subtitles: [{ id: 'a', lang: 'ara', url: open }] });
    if (u.host === 'sub.wyzie.io') return Response.json([
      { id: 'b', language: 'ar-EG', format: 'srt', url: wyzie, release: 'WEB-DL', source: 'oscar' },
      { id: 'dup', language: 'ar', format: 'srt', url: wyzie, source: 'quebec' },
      { id: 'bad', language: 'ar', format: 'srt', url: 'https://outside.test/c/file' },
      { id: 'ai', language: 'ar', format: 'srt', url: wyzie + '2', machine: true },
    ]);
    throw new Error('unexpected source');
  } });
  assert.match(seen[0].pathname, /\/series\/tt39676651%3A1%3A1\.json$/);
  const p = seen.find(u => u.host === 'sub.wyzie.io').searchParams;
  assert.equal(p.get('id'), 'tt39676651');
  assert.equal(p.get('season'), '1'); assert.equal(p.get('episode'), '1');
  assert.equal(p.get('key'), fixtureKey);
  assert.deepEqual(tracks.map(x => [x.lang, x.url]), [['ar', open], ['ar', wyzie]]);
  assert.ok(!JSON.stringify(tracks).includes(fixtureKey));
});

test('optional source outage cannot discard existing captions and invalid exact IDs send no requests', async () => {
  let requests = 0;
  const options = { wyzieKey: fixtureKey, fetch: async raw => {
    requests++;
    return new URL(raw).hostname === 'opensubtitles-v3.strem.io' ? Response.json({ subtitles: [{ lang: 'eng', url: open }] }) : new Response(null, { status: 503 });
  } };
  assert.deepEqual(await list('tt39676651:1:wrong', options), []);
  assert.equal(requests, 0);
  assert.deepEqual((await list('tt39676651', options)).map(x => x.lang), ['en']);
  assert.equal(requests, 4);
});
