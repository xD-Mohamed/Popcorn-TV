'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const handle = require('../api/index');
const media = 'https://media.example/clip';

async function request(target, respond, extra = {}) {
  const saved = global.fetch;
  const calls = [], headers = new Headers();
  global.fetch = async (raw, init) => { calls.push([raw, init?.redirect]); return respond(raw); };
  const req = { method: 'GET', headers: { host: 'app.example' }, publicBase: 'https://app.example', relayFetch: global.fetch, query: { action: 'proxy', url: target, ...extra } };
  const result = { status: 200, body: null, calls, headers };
  const res = {
    set statusCode(value) { result.status = value; },
    setHeader(k, v) { headers.set(k, v); },
    status(value) { result.status = value; return this; },
    json(body) { result.body = body; },
    send(body) { result.body = body; },
    sendWebStream(s) { return new Response(s).text().then(body => { result.body = body; }); },
    end() {},
  };
  try { await handle(req, res); return result; } finally { global.fetch = saved; }
}

test('relay refuses non-public initial targets and redirects before contacting them', async () => {
  const invalid = await request('http://localhost/media', () => new Response(null));
  assert.equal(invalid.status, 400);
  assert.equal(invalid.calls.length, 0);
  const redirect = await request(media, () => new Response(null, { status: 302, headers: { Location: 'http://localhost/media' } }));
  assert.equal(redirect.status, 502);
  assert.deepEqual(redirect.calls, [[media, 'manual']]);
});

test('relay never passes document content back as playable media', async () => {
  for (const type of ['text/html', 'application/xhtml+xml', 'image/svg+xml']) {
    const result = await request(media, () => new Response('not media', { headers: { 'Content-Type': type } }));
    assert.equal(result.status, 502);
    assert.equal(result.headers.get('x-content-type-options'), 'nosniff');
    assert.match(result.headers.get('content-security-policy'), /sandbox/);
  }
});

test('relay preserves legitimate subtitle conversion and refuses failed or oversized captions', async () => {
  const valid = await request(media, () => new Response('1\n00:00:00,000 --> 00:00:02,000\nأهلاً\n'), { fmt: 'vtt' });
  assert.equal(valid.status, 200);
  assert.match(valid.body, /^WEBVTT\n\n[\s\S]*00:00:02\.000\nأهلاً/);
  const unavailable = await request(media, () => new Response(null, { status: 404 }), { fmt: 'vtt' });
  assert.equal(unavailable.status, 404);
  const excessive = await request(media, () => new Response('x'.repeat(2 * 1024 * 1024 + 1)), { fmt: 'vtt' });
  assert.equal(excessive.status, 502);
});

test('HLS relative segments are resolved against the final public playlist location', async () => {
  const final = 'https://cdn.example/tv/main.m3u8';
  const result = await request(media, u => u === media ? new Response(null, { status: 302, headers: { Location: final } }) :
    new Response('#EXTM3U\n#EXTINF:4,\npart.ts\n', { headers: { 'Content-Type': 'application/vnd.apple.mpegurl' } }));
  assert.equal(result.status, 200);
  assert.match(result.body, /url=https%3A%2F%2Fcdn\.example%2Ftv%2Fpart\.ts/);
});

test('an HLS URL retains playlist type when a CDN serves its redirect as binary', async () => {
  const playlist = media + '.m3u8', final = 'https://cdn.example/tv/signed';
  const result = await request(playlist, u => u === playlist ? new Response(null, { status: 302, headers: { Location: final } }) :
    new Response('#EXTM3U\n#EXTINF:4,\npart.ts\n', { headers: { 'Content-Type': 'application/octet-stream' } }));
  assert.equal(result.headers.get('content-type'), 'application/vnd.apple.mpegurl');
  assert.match(result.body, /url=https%3A%2F%2Fcdn\.example%2Ftv%2Fpart\.ts/);
});
