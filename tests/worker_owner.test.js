'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const root = join(__dirname, '..');
const read = p => readFileSync(join(root, p), 'utf8');
const host = 'https://popcorn.test';
const key = randomBytes(12).toString('hex');
const prefix = '/s/' + key;
const env = { POPCORN_STAGE: '1', POPCORN_STAGE_KEY: key, POPCORN_LIMIT: { limit: async () => ({ success: true }) } };
async function privateFetch(path, settings = env, next = () => new Response('ok')) {
  assert.ok(existsSync(join(root, 'worker/access.mjs')), 'Worker private access is not implemented');
  const { privateFetch } = await import('../worker/access.mjs');
  return privateFetch(new Request(host + path), settings, next);
}

test('private backend rejects the bare relay and assets before dispatch', async () => {
  for (const path of ['/api?action=proxy', '/main.js', '/s/wrong/api', prefix + 'x/api']) {
    assert.equal((await privateFetch(path, env, () => assert.fail('unauthorized request dispatched'))).status, 404);
  }
});

test('private route fails closed without its secret or rate-limit binding', async () => {
  assert.equal((await privateFetch(prefix + '/api', { ...env, POPCORN_STAGE_KEY: '' })).status, 404);
  assert.equal((await privateFetch(prefix + '/api', { ...env, POPCORN_LIMIT: null })).status, 503);
});

test('scoped dispatch preserves the query and original base for HLS and pairing URLs', async () => {
  const res = await privateFetch(prefix + '/api?action=proxy', env, (request, base) => {
    assert.equal(request.url, host + '/api?action=proxy');
    assert.equal(base, host + prefix);
    return new Response('segment', { headers: { 'Cache-Control': 'public, max-age=60', 'Content-Type': 'video/mp2t' } });
  });
  assert.equal(await res.text(), 'segment');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.match(res.headers.get('content-security-policy'), /sandbox/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});

test('the admitted trial is rate limited before media is fetched', async () => {
  const denied = await privateFetch(prefix + '/api?action=proxy', { ...env, POPCORN_LIMIT: { limit: async () => ({ success: false }) } }, () => assert.fail('over-limit request dispatched'));
  assert.equal(denied.status, 429);
});

test('the app and Worker ship without the upstream owner’s endpoints, OAuth app or ad scope', () => {
  const upstream = /advaithavinash|55560|nautical-hand\.com|nap5k\.com|uplcm\.com/i;
  for (const file of ['wrangler.jsonc', 'public/main.js', 'public/sponsor.js', 'public/vastrelay.html', 'public/adframe.html', 'tools/bench_sources.js']) {
    assert.doesNotMatch(read(file), upstream, file);
  }
  assert.equal(JSON.parse(read('public/sponsor.json')).enabled, false);
  assert.match(read('wrangler.jsonc'), /"name": "popcorn-tv"/);
});
