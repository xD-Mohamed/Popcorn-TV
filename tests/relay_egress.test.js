'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

function pin(rows, options) {
  const { publicLookup } = require('../lib/relay-egress');
  let resolutions = 0;
  const lookup = publicLookup((host, opts, callback) => {
    assert.equal(host, 'media.example'); assert.equal(opts.all, true);
    resolutions++;
    callback(null, rows);
  });
  return new Promise((resolve, reject) => lookup('media.example', options, (error, address, family) => {
    assert.equal(resolutions, 1);
    if (error) reject(error); else resolve([address, family]);
  }));
}

test('Node relay lookup selects only the address it validated, without a second resolution', async () => {
  const public4 = { address: '8.8.4.4', family: 4 }, public6 = { address: '2606:4700:4700::1111', family: 6 };
  const rows = [{ address: '127.0.0.1', family: 4 }, public4, { address: 'fd00::1', family: 6 }, public6];
  assert.deepEqual(await pin(rows, { family: 4 }), ['8.8.4.4', 4]);
  assert.deepEqual((await pin(rows, { all: true }))[0], [public4, public6]);
});

test('Node relay lookup refuses destinations with no public address', async () => {
  await assert.rejects(pin([{ address: '10.0.0.8', family: 4 }, { address: '::ffff:127.0.0.1', family: 6 },
    { address: 'fe80::1', family: 6 }, { address: '100.100.0.1', family: 4 }], { all: true }), /public address/);
});
