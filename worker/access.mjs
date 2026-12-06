import { timingSafeEqual } from 'node:crypto';

const ACCESS_PATH = /^\/s\/([a-f0-9]{24})(?=\/|$)/;
const noCache = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
const reply = (text, status, extra) => new Response(text, { status, headers: { ...noCache, ...extra } });

export async function publicAniCallback(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== '/link.html' || (request.method !== 'GET' && request.method !== 'HEAD') || !env.ANILIST_CLIENT_ID) return null;
  url.pathname = '/ani-callback.html';
  url.search = '';
  const result = await env.ASSETS.fetch(new Request(url, request));
  const headers = new Headers(result.headers);
  headers.set('Cache-Control', 'public, max-age=300');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'");
  return new Response(result.body, { status: result.status, headers });
}

// The Samsung client can only append paths to its configured base, not send a login header for media.
// A private URL is a bearer credential: protect every path and never enable invocation logging for it.
export async function privateFetch(request, env, next) {
  const url = new URL(request.url);
  const scope = ACCESS_PATH.exec(url.pathname);
  const key = env.POPCORN_STAGE_KEY;
  if (!scope || typeof key !== 'string' || !/^[a-f0-9]{24}$/.test(key) ||
      !timingSafeEqual(Buffer.from(scope[1]), Buffer.from(key))) return reply('Not found', 404);

  const prefix = scope[0];
  if (url.pathname === prefix) {
    url.pathname += '/';
    return reply(null, 302, { Location: url.href });
  }
  url.pathname = url.pathname.slice(prefix.length);
  const isApi = url.pathname === '/api' || url.pathname === '/api/';
  if (isApi) {
    if (!env.POPCORN_LIMIT) return reply('Service unavailable', 503);
    const { success } = await env.POPCORN_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' });
    if (!success) return reply('Too many requests', 429, { 'Retry-After': '60', 'Access-Control-Allow-Origin': '*' });
  }

  const res = await next(new Request(url, request), url.origin + prefix);
  const headers = new Headers(res.headers);
  for (const [name, value] of Object.entries(noCache)) headers.set(name, value);
  headers.set('X-Content-Type-Options', 'nosniff');
  if (isApi && url.searchParams.get('action') === 'proxy') {
    // A relayed server can return HTML instead of media; never run that HTML on the app's origin.
    headers.set('Content-Security-Policy', "sandbox; default-src 'none'");
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
