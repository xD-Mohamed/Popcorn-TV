'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sources } = require('../lib/movies');

const meta = () => Response.json({ meta: { moviedb_id: 297621 } });
const html = () => new Response('<html>Player shell</html>', { headers: { 'content-type': 'text/html' } });
const series = { type: 'series', id: 'tt39676651', s: 1, e: 1 };

test('hosted sources use brief, scoped HTTP evidence without claiming playback or changing redirects', async t => {
  const original = global.fetch, calls = [];
  global.fetch = async (u, o) => {
    calls.push(u);
    const url = new URL(u);
    if (url.hostname.endsWith('.strem.io')) return meta();
    assert.equal(o.redirect, 'manual');
    if (url.hostname === 'cinesrc.st') return url.searchParams.get('e') === '1' ? new Response(null, { status: 410 }) : html();
    if (url.hostname === 'vidfast.vc') return new Response(null, { status: 302, headers: { location: 'https://cdn.example/frame' } });
    if (url.hostname === 'cdn.example') return html();
    if (url.hostname === 'vidcore.io') return new Response(null, { status: 403 });
    throw new Error('extra probe');
  };
  t.after(() => { global.fetch = original; });
  const first = await sources(series);
  const by = Object.fromEntries(first.embeds.map(c => [c.key, c]));
  assert.equal(by.cinesrc.health?.state, 'dead');
  assert.equal(by.cinesrc.health.reason, 'http-410');
  assert.equal(by.vidfast.health.state, 'reachable');
  assert.match(by.vidfast.url, /^https:\/\/vidfast\.vc\/tv\/tt39676651\/1\/1\?/);
  assert.equal(by.vidcore.health.state, 'unknown');
  assert.equal(by.vidcore.health.reason, 'http-403');
  assert.equal(by.videasy.health.state, 'unknown');
  assert.equal(by.videasy.health.reason, 'unprobed');
  assert.equal(first.embeds.at(-1).key, 'cinesrc');
  assert.equal(calls.filter(u => !u.includes('strem.io')).length, 4);
  calls.length = 0;
  const picked = await sources({ ...series, via: 'cinesrc', t: 71 });
  assert.equal(picked.embeds[0].key, 'cinesrc');
  assert.equal(picked.embeds[0].health.state, 'dead');
  assert.match(picked.embeds[0].url, /&t=71&/);
  assert.equal(calls.filter(u => !u.includes('strem.io')).length, 0, 'completed evidence was cached across resume points');
  const second = await sources({ ...series, e: 2 });
  assert.equal(second.embeds.find(c => c.key === 'cinesrc').health.state, 'reachable', 'episode 1 cannot poison episode 2');
});

test('a stalled iframe probe is aborted and is not a dead player', async t => {
  const original = global.fetch, pending = [];
  global.fetch = (u, o) => {
    if (u.includes('strem.io')) return Promise.resolve(meta());
    if (u.includes('cinesrc.st')) { pending.push(o.signal); return new Promise(() => {}); }
    return Promise.resolve(html());
  };
  t.after(() => { global.fetch = original; });
  const result = await sources({ ...series, e: 9 });
  const slow = result.embeds.find(c => c.key === 'cinesrc');
  assert.equal(slow.health?.state, 'unknown');
  assert.equal(slow.health.reason, 'timeout');
  assert.equal(pending.length, 1);
  assert.ok(pending[0].aborted);
});

test('the verified episode ID is unchanged across embed routes', async t => {
  const original = global.fetch;
  global.fetch = async u => u.includes('strem.io') ? meta() : html();
  t.after(() => { global.fetch = original; });
  const result = await sources(series);
  assert.ok(result.embeds.some(c => c.key === 'bingeapi' && /\/tv\/297621\/1\/1(?:\?|$)/.test(c.url)));
  assert.ok(result.embeds.every(c => !c.url.includes('watchit.com')));
});

test('a hung manifest, best-ranked stream and subtitle fetch do not hold a readable fallback', async t => {
  const original = global.fetch, hanging = [];
  const hang = signal => new Promise(resolve => {
    const timer = setTimeout(() => resolve(Response.json({})), 3000);
    hanging.push(signal);
    if (signal) signal.addEventListener('abort', () => { clearTimeout(timer); resolve(Response.json({})); }, { once: true });
  });
  global.fetch = async (u, o) => {
    if (u.includes('strem.io')) return meta();
    if (u.includes('slow-addon.example') || u.includes('/subtitles/')) return hang(o.signal);
    return Response.json({ streams: [
      { name: '1080p', url: 'https://cdn.example/hung.mp4' }, { name: '720p', url: 'https://cdn.example/ready.mp4' },
    ] });
  };
  t.after(() => { global.fetch = original; });
  const start = Date.now();
  const result = await sources({ id: 'tt10000007', addons: JSON.stringify(['https://fast-addon.example', 'https://slow-addon.example']) }, {
    verify: (r, { signal }) => r.url.includes('hung') ? hang(signal).then(() => { throw new Error('never readable'); }) : Promise.resolve(r),
  });
  assert.equal(result.direct.url, 'https://cdn.example/ready.mp4');
  assert.ok(Date.now() - start < 1500, 'returned the readable fallback without waiting for every request');
  assert.equal(hanging.length, 4);
  assert.ok(hanging.every(signal => signal.aborted));
});

test('late catalogue and archive requests leave IMDb embeds available within the request deadline', async t => {
  const original = global.fetch, signals = [];
  global.fetch = (u, { signal }) => {
    if (!u.includes('strem.io') && !u.includes('archive.org')) return Promise.resolve(html());
    signals.push(signal);
    return new Promise(resolve => setTimeout(() => resolve(meta()), 500));
  };
  t.after(() => { global.fetch = original; });
  const result = await sources({ id: 'tt10000008', title: 'Old film', year: '1949' }, { deadline: Date.now() + 100 });
  assert.equal(result.tmdb, null);
  assert.ok(result.embeds.some(c => c.key === 'vidfast'));
  assert.equal(signals.length, 2);
  assert.ok(signals.every(signal => signal.aborted));
});
