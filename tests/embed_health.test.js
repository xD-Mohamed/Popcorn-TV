'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { orderedEmbeds, bingeEvent, customTemplates, distinctEmbeds } = require('../public/stream-health');

test('only proven dead embeds are excluded from automatic playback', () => {
  const rows = [{ key: 'blocked', health: { state: 'unknown' } },{ key:'gone', health:{ state:'dead' } },
    { key: 'ok', health:{ state:'reachable' } },{ key: 'ok2', health:{ state:'reachable' } }];
  assert.deepEqual(orderedEmbeds(rows, false, () => false).map(r => r.key), ['ok','ok2','blocked']);
  assert.deepEqual(orderedEmbeds(rows, true, k => k.startsWith('ok')).map(r => r.key), ['blocked','ok','ok2']);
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
