'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { orderedEmbeds, bingeEvent, customTemplates, distinctEmbeds, rememberServer, preferServer, preferOrder } = require('../public/stream-health');

test('only proven dead embeds are excluded from automatic playback', () => {
  const rows = [{ key: 'blocked', health: { state: 'unknown' } },{ key:'gone', health:{ state:'dead' } },
    { key: 'ok', health:{ state:'reachable' } },{ key: 'ok2', health:{ state:'reachable' } }];
  assert.deepEqual(orderedEmbeds(rows, false, () => false).map(r => r.key), ['ok','ok2','blocked']);
  assert.deepEqual(orderedEmbeds(rows, true, k => k.startsWith('ok')).map(r => r.key), ['blocked','ok','ok2']);
});

test('the lead server is not demoted for an inconclusive probe, but an exact click-to-play title still wins', () => {
  const rows = [{ key: 'cinesrc', health: { state: 'reachable' } }, { key: 'bingeapi', health: { state: 'unknown' } },
    { key: 'akwam', clickToPlay: true, health: { state: 'unknown' } }, { key: 'gone', health: { state: 'dead' } }];
  assert.deepEqual(orderedEmbeds(rows, false, () => false, 'bingeapi').map(r => r.key), ['akwam', 'bingeapi', 'cinesrc']);
  assert.deepEqual(orderedEmbeds(rows.slice(0, 2), false, () => false).map(r => r.key), ['cinesrc', 'bingeapi']);
});

test('BingeAPI exhausts its own servers before outer fallback; events from other sites are ignored', () => {
  const from = 'https://bingeapi.st';
  const event = (event, info) => ({ source: 'bingeapi_player', event, info });
  assert.deepEqual(bingeEvent(event('error', 'a server failed'), from), { event: 'retrying' });
  assert.deepEqual(bingeEvent(event('error', 'No streaming sources available for this title yet.'), from), { event: 'exhausted' });
  assert.deepEqual(bingeEvent(event('time', 3.25), from), { event: 'time', value: 3.25 });
  assert.equal(bingeEvent(event('error', 'all servers failed'), 'https://outside.test'), null);
});

test('custom failover accepts distinct HTTPS templates only', () => {
  const x = 'https://one.example/{imdb}/{s}/{e}', y = 'https://two.example/{tmdb}/{s}/{e}';
  assert.deepEqual(customTemplates([x, x, 'http://plain.example/{id}', 'https://bad.example/title', y].join(' | ')), [x, y]);
});

test('Auto tries each embed address only once without collapsing different playback arguments', () => {
  const a = { key: 'cinesrc', url: 'https://player.example/watch?episode=1' };
  const clone = { key: 'custom', url: 'https://player.example:443/watch?episode=1' };
  const b = { key: 'custom', url: 'https://player.example/watch?episode=2' };
  assert.deepEqual(distinctEmbeds([a, clone, b, null, {}]), [a, b]);
});

test('a series keeps the server that last played it, without growing storage forever', () => {
  let saved = {};
  for (let i = 0; i < 130; i++) saved = rememberServer(saved, 't:tt' + i, i % 2 ? 'bingeapi' : 'cinesrc', i, 120);
  assert.equal(Object.keys(saved).length, 120);
  assert.ok(!('t:tt0' in saved) && saved['t:tt129'].k === 'bingeapi');
  saved = rememberServer(saved, 't:tt20', 'videasy', 500, 120);
  assert.deepEqual(saved['t:tt20'], { k: 'videasy', t: 500 });
  assert.equal(Object.keys(rememberServer({ bad: null, 'a:1': { k: 7 } }, 'a:2', 'animex', 1, 120)).join(), 'a:2');
});

test('the remembered server is tried first, then the normal order continues', () => {
  const list = [{ key: 'bingeapi' }, { key: 'cinesrc' }, { key: 'videasy' }];
  assert.deepEqual(preferServer(list, 'videasy').map(e => e.key), ['videasy', 'bingeapi', 'cinesrc']);
  assert.equal(preferServer(list, 'gone'), list);
  assert.equal(preferOrder('animex,animeyubi,anikoto', 'anikoto'), 'anikoto,animex,animeyubi');
  assert.equal(preferOrder('animex,animeyubi', 'unknown'), 'animex,animeyubi');
});
