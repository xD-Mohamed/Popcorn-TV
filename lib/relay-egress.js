'use strict';
// Node-only media egress. The DNS answer is checked in the socket's lookup callback,
// so no unchecked second resolution can change the address used by TCP/TLS.
const { lookup } = require('node:dns');
const { BlockList, isIP } = require('node:net');
const http = require('node:http');
const https = require('node:https');
const { Readable } = require('node:stream');
const zlib = require('node:zlib');

const nonPublic = new BlockList();
/** @type {Array<[string, number]>} */
const ipv4 = [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]];
/** @type {Array<[string, number]>} */
const ipv6 = [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]];
for (const [subnet, prefix] of ipv4) nonPublic.addSubnet(subnet, prefix);
for (const [subnet, prefix] of ipv6) nonPublic.addSubnet(subnet, prefix, 'ipv6');

function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !nonPublic.check(address);
  // Only global-unicast IPv6. This also excludes mapped IPv4, local and multicast.
  return family === 6 && /^[23][0-9a-f]{3}:/i.test(address) && !nonPublic.check(address, 'ipv6');
}

function publicLookup(resolve = lookup) {
  return (host, options, done) => {
    const family = typeof options === 'number' ? options : options.family || 0;
    resolve(host, { all: true, family, hints: options.hints || 0, verbatim: true }, (error, rows) => {
      if (error) return done(error);
      const admitted = rows.filter(r => (!family || r.family === family) && isPublicAddress(r.address));
      if (!admitted.length) return done(new Error('media relay requires a public address'));
      if (options.all) return done(null, admitted);
      done(null, admitted[0].address, admitted[0].family);
    });
  };
}

const guard = publicLookup();
const agents = { 'http:': new http.Agent({ keepAlive: true, lookup: guard }), 'https:': new https.Agent({ keepAlive: true, lookup: guard }) };
/** @param {string} target @param {{signal?: AbortSignal, headers?: Record<string, string>}} [options] @returns {Promise<Response>} */
function pinnedFetch(target, { signal, headers } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(target), bare = url.hostname.replace(/^\[|\]$/g, '');
    if (!agents[url.protocol] || url.username || url.password || (isIP(bare) && !isPublicAddress(bare))) throw new Error('media relay requires a public address');
    const client = url.protocol === 'https:' ? https : http;
    const request = client.request(url, { agent: agents[url.protocol], method: 'GET', signal, headers: { ...headers, 'Accept-Encoding': 'identity' } }, incoming => {
      try {
        const out = new Headers(), status = incoming.statusCode;
        for (const [key, value] of Object.entries(incoming.headers)) {
          if (Array.isArray(value)) for (const v of value) out.append(key, v);
          else if (typeof value === 'string') out.set(key, value);
        }
        if (status < 200) throw new Error('invalid upstream status');
        if (status === 204 || status === 205 || status === 304) { incoming.resume(); resolve(new Response(null, { status, headers: out })); return; }
        const encoding = String(out.get('content-encoding') || '').toLowerCase();
        const decoder = encoding === 'gzip' ? zlib.createGunzip() : encoding === 'br' ? zlib.createBrotliDecompress() : encoding === 'deflate' ? zlib.createInflate() : null;
        if (encoding && encoding !== 'identity' && !decoder) throw new Error('unsupported upstream content encoding');
        if (decoder) {
          out.delete('content-length'); out.delete('content-encoding');
          incoming.once('error', e => decoder.destroy(e));
          decoder.once('close', () => incoming.destroy());
          incoming.pipe(decoder);
        }
        // Node and the DOM declare the same Web Streams API separately.
        const body = /** @type {ReadableStream<Uint8Array>} */ (/** @type {unknown} */ (Readable.toWeb(decoder || incoming)));
        resolve(new Response(body, { status, headers: out }));
      } catch (e) { incoming.destroy(); reject(e); }
    });
    request.setTimeout(20000, () => request.destroy(new Error('media relay timed out')));
    request.once('error', reject);
    request.end();
  });
}

module.exports = { publicLookup, pinnedFetch };
