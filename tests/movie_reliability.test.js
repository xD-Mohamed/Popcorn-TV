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
    if (url.hostname === 'player.videasy.to') return url.pathname === '/frame' ? html() : new Response(null, { status: 302, headers: { location: '/frame' } });
    if (url.hostname === 'www.2embed.cc') return new Response(null, { status: 403 });
    throw new Error('extra probe');
  };
  t.after(() => { global.fetch = original; });
  const first = await sources(series);
  const by = Object.fromEntries(first.embeds.map(c => [c.key, c]));
  assert.equal(by.cinesrc, undefined, 'a known missing embed is removed from the actual plan');
  assert.equal(by.videasy.health.state, 'reachable');
  assert.match(by.videasy.url, /^https:\/\/player\.videasy\.to\/tv\/297621\/1\/1\?/);
  assert.equal(by['2embed'].health.state, 'unknown');
  assert.equal(by['2embed'].health.reason, 'http-403');
  assert.equal(by.vidsrcmov.health.state, 'unknown');
  assert.equal(by.vidsrcmov.health.reason, 'unprobed');

  assert.equal(calls.filter(u => !u.includes('strem.io')).length, 6);
  calls.length = 0;
  await assert.rejects(sources({ ...series, via: 'cinesrc', t: 71 }), { status: 422 });
  assert.equal(calls.filter(u => !u.includes('strem.io')).length, 0, 'completed evidence was cached across resume points');
  const second = await sources({ ...series, e: 2 });
  assert.equal(second.embeds.find(c => c.key === 'cinesrc').health.state, 'reachable', 'episode 1 cannot poison episode 2');
});

test('embed refusals and verification pages are filtered, unlike a plain 403', async t => {
  const { annotate } = require('../lib/movie-health');
  const h = [
    { 'X-Frame-Options': 'SAMEORIGIN' },
    { 'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'" },
    { 'CF-Mitigated': 'challenge' },
  ];
  t.mock.method(globalThis, 'fetch', async u => {
    const index = Number(new URL(u).pathname.slice(1));
    if (index === 3) return new Response(null, { status: 403 });
    return new Response('<html>No player</html>', { headers: { 'Content-Type': 'text/html', ...h[index] }, status: index === 2 ? 403 : 200 });
  });
  const list = i => [{ key: 'fixture', url: `https://frame-health.test/${i}` }];
  for (const i of h.keys()) {
    const [{ health }] = await annotate(list(i), { via: 'fixture', check: true, signal: null });
    assert.deepEqual([health.state, health.reason], ['dead', i === 2 ? 'verification-required' : 'frame-denied']);
  }
  const [{ health }] = await annotate(list(3), { via: 'fixture', check: true, signal: null });
  assert.deepEqual([health.state, health.reason], ['unknown', 'http-403']);
});

test('public redirects outside the registered player are skipped before opening or contacting them', async t => {
  const seen = [];
  t.mock.method(globalThis, 'fetch', async u => {
    const url = new URL(u); seen.push(url.origin);
    if (url.hostname.endsWith('.strem.io')) return meta();
    if (url.hostname === 'multiembed.mov') return new Response(null, { status: 302, headers: { location: 'https://streamingnow.mov/player' } });
    if (url.hostname === 'player.videasy.to') return new Response(null, { status: 302, headers: { location: 'https://unrelated.example/verification' } });
    return html();
  });
  const data = await sources({ ...series, e: 11 });
  assert.ok(!data.embeds.some(e => e.key === 'videasy'));
  assert.ok(!seen.includes('https://unrelated.example'));
  assert.ok(seen.includes('https://streamingnow.mov'));
  assert.equal(data.embeds.find(e => e.key === 'superembed')?.health.state, 'reachable');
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
  assert.ok(result.embeds.some(c => c.key === 'vidsrcmov' && /\/tv\/297621\/1\/1(?:\?|$)/.test(c.url)));
  assert.ok(result.embeds.every(c => !c.url.includes('watchit.com')));
});

test('the Egyptian embed is preferred only for the exact verified episode in Auto', async t => {
  t.mock.method(globalThis, 'fetch', async u => u.includes('strem.io') ? meta() : html());
  const result = await sources(series);
  assert.equal(result.embeds[0].key, 'akwam');
  assert.equal(new URL(result.embeds[0].url).hostname, 'akwam.ss');
  assert.equal(decodeURI(result.embeds[0].url), 'https://akwam.ss/watch/171750/93906/فخر-الدلتا/الحلقة-1');
  assert.equal(result.embeds[0].clickToPlay, true);
  for (const input of [{ ...series, e: 2 }, { ...series, s: 2 }, { ...series, id: 'tt3461252', type: 'movie' }, { ...series, s: '1other' }]) {
    assert.ok(!(await sources(input)).embeds.some(e => e.key === 'akwam'));
  }
  const explicit = await sources({ ...series, via: 'videasy' });
  assert.equal(explicit.embeds[0].key, 'videasy');
  const film = await sources({ id: 'tt43641011' });
  assert.equal(film.tmdb, 1582058);
  assert.equal(decodeURI(film.embeds[0].url), 'https://akwam.ss/watch/184145/11634/خلي-بالك-من-نفسك');
  assert.equal(film.embeds[0].clickToPlay, true);
});

test('a selected TMDB-driven player uses only a corroborated typed hint', async t => {
  const before = globalThis.__ENV;
  globalThis.__ENV = { TMDB_API_TOKEN: 'fixture-token' };
  t.after(() => { if (before === undefined) delete globalThis.__ENV; else globalThis.__ENV = before; });
  const id = 'tt39289917', tmdb = 299701;
  t.mock.method(globalThis, 'fetch', async source => {
    const url = new URL(source);
    if (url.hostname.endsWith('.strem.io')) return Response.json({ meta: { id } });
    if (url.hostname === 'api.themoviedb.org') {
      assert.equal(url.pathname, '/3/find/' + id);
      assert.equal(url.searchParams.get('external_source'), 'imdb_id');
      return Response.json({ tv_results: [{ id: tmdb }], movie_results: [] });
    }
    return html();
  });
  const pref = { type: 'series', id, s: 1, e: 1, via: 'videasy' };
  const good = await sources({ ...pref, tmdb });
  assert.equal(good.embeds[0].url, 'https://player.videasy.to/tv/299701/1/1?color=ff3d7f');
  await assert.rejects(sources({ ...pref, tmdb: 1 }), { status: 422 });
  const auto = await sources({ ...pref, via: 'auto', tmdb: 1 });
  assert.equal(auto.tmdb, null);
  assert.ok(auto.embeds.some(e => e.key === 'superembed'));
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
  assert.ok(result.embeds.some(c => c.key === 'superembed'));
  assert.equal(signals.length, 2);
  assert.ok(signals.every(signal => signal.aborted));
});
