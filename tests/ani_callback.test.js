'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { randomBytes } = require('node:crypto');
const prefix = '/s/' + randomBytes(12).toString('hex');
function callback(fragment, pending) {
  const path = join(__dirname, '..', 'public', 'ani-callback.html');
  const script = /<script>([\s\S]*?)<\/script>/.exec(readFileSync(path, 'utf8'))[1];
  const redirects = [], cleaned = [];
  runInNewContext(script, {
    URLSearchParams, location: { hash: fragment, replace: v => redirects.push(v) },
    history: { replaceState: (_a, _b, path) => cleaned.push(path) },
    sessionStorage: { getItem: () => pending ? JSON.stringify(pending) : null },
    document: { getElementById: () => ({}) },
  });
  return { redirects, cleaned };
}

test('public AniList callback transfers the fragment only to a locally initiated matching route', () => {
  assert.deepEqual(callback('#access_token=fixture&state=fixture-state', { path: prefix, state: 'fixture-state', started: Date.now() }), {
    redirects: [prefix + '/link.html#access_token=fixture&state=fixture-state'], cleaned: ['/link.html'],
  });
});

test('public AniList callback refuses stale, unrelated, and non-local requests', () => {
  const fragment = '#access_token=fixture&state=fixture-state';
  for (const payload of [null, { path: prefix, state: 'wrong', started: Date.now() },
    { path: prefix, state: 'fixture-state', started: 0 }, { path: 'https://outside.test', state: 'fixture-state', started: Date.now() }]) {
    assert.deepEqual(callback(fragment, payload), { redirects: [], cleaned: ['/link.html'] });
  }
});
