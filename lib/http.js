// Deadline-aware reads shared by catalogue and source lookups.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0';
/** @typedef {{timeout?: number, deadline?: number, signal?: AbortSignal}} Deadline */
/** @typedef {{fetch?: typeof fetch, signal?: AbortSignal, headers?: Record<string, string>, allowUrl: (url: string) => boolean, redirects?: number}} RedirectOptions */
/** @typedef {Deadline & {fetch?: typeof fetch, allowUrl?: RedirectOptions['allowUrl'], redirects?: number, maxBytes?: number}} JsonOptions */
/** @template T @param {(signal: AbortSignal) => T | Promise<T>} run @param {Deadline} [options] */
async function withDeadline(run, { timeout = 12000, deadline = Infinity, signal } = {}, label = 'request') {
  const ms = Math.min(timeout, deadline - Date.now());
  const expired = Object.assign(new Error(label + ' timed out'), { code: 'TIMEOUT' });
  if (signal && signal.aborted) throw signal.reason;
  if (ms <= 0) throw expired;
  const ctl = new AbortController();
  const abort = () => ctl.abort(signal.reason);
  const stopped = new Promise((_, reject) => ctl.signal.addEventListener('abort', () => reject(ctl.signal.reason), { once: true }));
  if (signal) signal.addEventListener('abort', abort, { once: true });
  const t = setTimeout(() => ctl.abort(expired), ms);
  try { return await Promise.race([Promise.resolve().then(() => run(ctl.signal)), stopped]); }
  finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', abort); ctl.abort(); }
}

// Once there is a usable answer, give any preferred in-flight answers only a short window.
async function briefly(p, ms) {
  let timer;
  try { return await Promise.race([p, new Promise(resolve => { timer = setTimeout(resolve, ms); })]); }
  finally { clearTimeout(timer); }
}

async function prefer(jobs, grace = 120) {
  const values = [], checked = jobs.map((p, i) => p.then(v => { values[i] = v; return i; }));
  const i = await Promise.any(checked);
  if (i > 0 && !values[0]) await briefly(Promise.allSettled(checked.slice(0, i)), grace);
  return values.find(Boolean);
}

function cancelBody(r) { if (r.body) void r.body.cancel().catch(() => {}); }

async function boundedText(r, limit) {
  if (!r.body) return '';
  if (Number(r.headers.get('content-length')) > limit) { cancelBody(r); throw new Error('response too large'); }
  const reader = r.body.getReader(), decoder = new TextDecoder();
  let total = 0, text = '', complete = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) { complete = true; return text + decoder.decode(); }
      total += value.byteLength;
      if (total > limit) throw new Error('response too large');
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    if (!complete) void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

// Validated GET redirects, under the caller's original deadline. Do not leak auth to a different origin.
/** @param {string} url @param {RedirectOptions} options */
async function followGet(url, { fetch: get = globalThis.fetch, signal, headers, allowUrl, redirects = 4 }) {
  for (let hop = 0; ; hop++) {
    if (signal && signal.aborted) throw signal.reason;
    if (!allowUrl(url)) throw new Error('address is not public');
    const response = await get(url, { signal, headers, redirect: 'manual' });
    if (signal && signal.aborted) { cancelBody(response); throw signal.reason; }
    const location = response.headers.get('location');
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) return { response, url, redirected: hop > 0 };
    cancelBody(response);
    if (hop >= redirects) throw new Error('too many redirects');
    const next = new URL(location, url);
    if (next.origin !== new URL(url).origin) {
      headers = Object.fromEntries(Object.entries(headers || {}).filter(([k]) => !/^(authorization|proxy-authorization|cookie)$/i.test(k)));
    }
    url = next.href;
  }
}

/** @param {string} url @param {number | JsonOptions} [options] */
async function jget(url, options = 12000) {
  const o = typeof options === 'number' ? { timeout: options } : options;
  const headers = { 'User-Agent': UA, Accept: 'application/json' };
  return withDeadline(async signal => {
    const r = o.allowUrl ? (await followGet(url, { ...o, allowUrl: o.allowUrl, signal, headers })).response
      : await (o.fetch || globalThis.fetch)(url, { signal, redirect: 'follow', headers });
    if (!r.ok) { cancelBody(r); throw new Error('HTTP ' + r.status); }
    return o.maxBytes ? JSON.parse(await boundedText(r, o.maxBytes)) : r.json();
  }, o);
}
module.exports = { jget, UA, withDeadline, briefly, prefer, followGet, cancelBody, boundedText };
