'use strict';
const { UA, withDeadline, followGet, cancelBody } = require('./http');
const { publicUrl } = require('./verify');

const PROBE_MS = 350, MAX_CHECKS = 5;
const UNKNOWN = { state: 'unknown', reason: 'unprobed' };
const memo = new Map(); // Only completed observations; no cross-request I/O or viewer URLs.
// Hosts that are the same known player after a canonical redirect. Other
// providers cannot nominate new origins, and viewer URLs never enter this probe.
const PLAYER_ALIASES = new Map([['https://multiembed.mov', 'https://streamingnow.mov']]);

function cacheKey(embed) {
  const u = new URL(embed.url);
  for (const k of ['t', 'startAt', 'progress', 'continueprompt']) u.searchParams.delete(k);
  return u.href;
}

function refusal(headers) {
  if (headers.get('cf-mitigated')?.trim().toLowerCase() === 'challenge') return 'verification-required';
  const csp = headers.get('content-security-policy') || '';
  if (/(?:^|[;,])\s*frame-ancestors\s+(?:'none'|'self')\s*(?:[;,]|$)/i.test(csp)) return 'frame-denied';
  // A present frame-ancestors policy overrides X-Frame-Options in modern browsers.
  if (!/(?:^|[;,])\s*frame-ancestors(?:\s|[;,]|$)/i.test(csp) && /^(?:deny|sameorigin)$/i.test((headers.get('x-frame-options') || '').trim())) return 'frame-denied';
  return null;
}

async function probe(url, opts) {
  try {
    const origin = new URL(url).origin;
    return await withDeadline(async signal => {
      const { response: r, redirected } = await followGet(url, {
        signal, redirects: 2,
        allowUrl: u => {
          const dest = new URL(u).origin;
          if (dest !== origin && dest !== PLAYER_ALIASES.get(origin)) {
            throw Object.assign(new Error('unexpected player redirect'), { code: 'PLAYER_REDIRECT' });
          }
          return publicUrl(u, false);
        },
        headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      });
      cancelBody(r); // Only response headers; never run provider code or download video.
      const blocked = refusal(r.headers);
      if (blocked) return { state: 'dead', reason: blocked };
      if (!redirected && (r.status === 404 || r.status === 410)) return { state: 'dead', reason: 'http-' + r.status };
      if (r.ok && /^(text\/html|application\/xhtml\+xml)\b/i.test(r.headers.get('content-type') || '')) {
        return { state: 'reachable', reason: 'html-response' };
      }
      return { state: 'unknown', reason: r.ok ? 'not-html' : 'http-' + r.status };
    }, opts, 'iframe probe');
  } catch (e) {
    if (e?.code === 'PLAYER_REDIRECT') return { state: 'dead', reason: 'unexpected-redirect' };
    return { state: 'unknown', reason: e && e.code === 'TIMEOUT' ? 'timeout' : 'probe-failed' };
  }
}

// Called only on the built-in embed list. Observations expire and are scoped to playback IDs.
async function annotate(embeds, { via, check, deadline = Infinity, signal }) {
  const until = Math.min(deadline, Date.now() + PROBE_MS);
  const count = !check ? 0 : via === 'auto' ? MAX_CHECKS : 1;
  return Promise.all(embeds.map(async (embed, i) => {
    const key = cacheKey(embed), entry = memo.get(key);
    if (entry && entry.expiresAt > Date.now()) return { ...embed, health: { ...entry } };
    if (entry) memo.delete(key);
    if (i >= count || until <= Date.now() || (signal && signal.aborted)) return { ...embed, health: { ...UNKNOWN } };
    const result = await probe(embed.url, { deadline: until, signal });
    const checkedAt = Date.now();
    const health = { ...result, checkedAt, expiresAt: checkedAt + (result.state === 'unknown' ? 20000 : 120000) };
    if (!signal || !signal.aborted) {
      memo.set(key, health);
      if (memo.size > 512) memo.delete(memo.keys().next().value);
    }
    return { ...embed, health: { ...health } };
  }));
}

module.exports = { annotate };
