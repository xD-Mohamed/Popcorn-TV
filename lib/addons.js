// Stremio / Nuvio add-ons the viewer adds, and their debrid account: streams, subtitles, ranking. No built-in sources.
const verify = require('./verify');
const { jget, withDeadline, briefly, prefer } = require('./http');
const { providerNotice } = require('../public/stream-health');

function addonBase(raw) {
  const u = String(raw || '').trim().replace(/^stremio:\/\//i, 'https://').replace(/\/manifest\.json.*$/i, '').replace(/\/+$/, '');
  return verify.publicUrl(u) ? u : null;
}
function rankStream(s, want) {
  const t = ((s.name || '') + ' ' + (s.title || '') + ' ' + (s.description || '')).toLowerCase(), url = String(s.url || '');
  const res = /2160|4k|uhd/.test(t) ? 2160 : /1440/.test(t) ? 1440 : /1080/.test(t) ? 1080 : /720/.test(t) ? 720 : /480/.test(t) ? 480 : 0;
  let sc = 0;
  if (want) sc -= Math.abs((res || 720) - want) / 10; else sc += res === 1080 ? 30 : res === 720 ? 24 : res === 2160 ? 12 : res ? 6 : 10;   // old TVs: 1080p is the safe default
  if (/\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url)) sc += 20;
  if (/\.mkv(\?|$)/i.test(url) || /\bmkv\b/.test(t)) sc -= 15;
  if (/hdr|dolby.?vision|\bdv\b|remux|\bcam\b|\bts\b|hdcam/.test(t)) sc -= 25;
  if (/hevc|x265|h\.?265/.test(t)) sc -= 8;
  return { sc, res };
}
// One Stremio-protocol add-on (Stremio and Nuvio use the same one): its streams for this title
async function addonStreams(raw, q, tv, opts) {
  const base = addonBase(raw);
  if (!base) throw new Error('The add-on address is not valid (use the https:// address of its manifest.json)');
  const id = tv ? `${q.id}:${Math.max(1, parseInt(q.s, 10) || 1)}:${Math.max(1, parseInt(q.e, 10) || 1)}` : q.id;
  const d = await jget(`${base}/stream/${tv ? 'series' : 'movie'}/${encodeURIComponent(id).replace(/%3A/g, ':')}.json`, { timeout: 15000, ...opts, allowUrl: verify.publicUrl });
  return (Array.isArray(d && d.streams) ? d.streams : []).filter(s => s && typeof s === 'object' && !providerNotice(s));
}
function directOf(top, res, label) {
  const hdr = top.behaviorHints && top.behaviorHints.proxyHeaders && top.behaviorHints.proxyHeaders.request || {};
  const subs = (top.subtitles || []).filter(x => x && /^https?:\/\//.test(x.url || '')).slice(0, 8).map(x => ({ lang: x.lang || 'Subtitles', url: x.url }));
  return { url: top.url, headers: hdr, subtitles: subs, mp4: !/m3u8/i.test(top.url), quality: res ? res + 'p' : label, matched: 'add-on: ' + label, provider: 'addon' };
}
// An eligible lower-quality stream wins over a higher-ranked source that can't answer promptly.
async function firstReadable(cands, vf, opts) {
  try {
    return await withDeadline(signal => prefer(cands.map(async c => {
      const ready = await vf(c, { timeout: 1450, ...opts, signal, requireEvidence: true });
      if (!ready) throw new Error('no media evidence');
      return ready;
    })), { timeout: 1450, ...opts }, 'stream check');
  } catch (e) {
    const why = e instanceof AggregateError ? e.errors.find(x => x && x.message) : e;
    throw new Error('The stream could not be read (' + (why && why.message || 'unreadable') + ')');
  }
}
const webReady = s => /^https?:\/\//i.test(s.url || '') && !(s.behaviorHints && s.behaviorHints.notWebReady);

// Start checking direct streams without waiting for slow add-ons. If the first batch fails,
// use any remaining probe slots for later replies (within the same collection deadline).
async function viaAddons(list, q, tv, quality, auth, vf, p2p, opts) {
  const urls = [...new Set(list.filter(Boolean))].slice(0, 8);
  const discovery = { ...opts, deadline: Math.min(opts.deadline, Date.now() + 1100) };
  const streams = [], errs = [], seen = new Set();
  let slot = 0, first;
  const hasDirect = new Promise(resolve => { first = resolve; });
  const all = Promise.all(Array.from({ length: Math.min(4, urls.length) }, async () => {
    while (slot < urls.length && !opts.signal.aborted && Date.now() < discovery.deadline) {
      const i = slot++;
      try { streams[i] = await addonStreams(urls[i], q, tv, discovery); if (streams[i].some(webReady)) first(); }
      catch (e) { errs[i] = e.message; }
    }
  }));
  const rank = arr => arr.map(s => ({ s, r: rankStream(s, quality) })).sort((a, b) => b.r.sc - a.r.sc);
  const batch = () => rank(streams.flat().filter(webReady)).filter(t => {
    if (seen.size >= 3 || seen.has(t.s.url)) return false;
    seen.add(t.s.url);
    return true;
  }).map(t => directOf(t.s, t.r.res, String(t.s.name || 'add-on').replace(/\s+/g, ' ').trim()));
  await Promise.race([all, hasDirect.then(() => briefly(all, 120))]);
  let failure;
  const early = batch();
  if (early.length) { try { return await firstReadable(early, vf, opts); } catch (e) { failure = e; } }
  await all;
  const late = batch();
  if (late.length) { try { return await firstReadable(late, vf, opts); } catch (e) { failure = e; } }
  const torrents = streams.flat().filter(s => s.infoHash && !/^https?:\/\//i.test(s.url || ''));
  if (torrents.length && auth) {
    const debrid = require('./debrid'), ep = tv ? { s: Math.max(1, parseInt(q.s, 10) || 1), e: Math.max(1, parseInt(q.e, 10) || 1) } : null;
    const top = rank(torrents).slice(0, 3);
    const tried = await Promise.allSettled(top.map(t => debrid.resolve(auth, t.s, ep).then(x => x && { x, t })));
    const hit = tried.map(r => r.status === 'fulfilled' && r.value).filter(Boolean)[0];
    const first = tried.find(r => r.status === 'rejected');
    if (hit) return firstReadable([Object.assign(directOf({ url: hit.x.url }, hit.t.r.res, debrid.NAMES[auth.p]), { matched: debrid.NAMES[auth.p] + ': ' + (hit.x.name || 'cached file'), provider: 'debrid', mp4: !/m3u8/i.test(hit.x.url), quality: hit.t.r.res ? hit.t.r.res + 'p' : 'cached' })], vf, opts);
    if (first) throw new Error(first.reason.message);
    throw new Error('Your debrid service does not have this title cached');
  }
  if (torrents.length && p2p) {
    const choices = rank(torrents).slice(0, 4).map(t => ({ infoHash: String(t.s.infoHash).toLowerCase(), fileIdx: typeof t.s.fileIdx === 'number' ? t.s.fileIdx : -1, name: String(t.s.name || '').replace(/\s+/g, ' ').trim().slice(0, 40), q: t.r.res || '' }));
    throw Object.assign(new Error('p2p'), { torrents: choices });
  }
  if (failure) throw failure;
  if (torrents.length) throw new Error('The add-ons only have torrents for this title — add a debrid service in Settings to play them');
  throw new Error(errs.find(Boolean) || 'The add-ons have no ready-to-play stream for this title');
}
// Subtitles from subtitle add-ons (OpenSubtitles v3, SubMaker, …): every add-on is asked; ones without subtitles simply fail fast
async function addonSubs(list, q, tv, opts) {
  const id = tv ? `${q.id}:${Math.max(1, parseInt(q.s, 10) || 1)}:${Math.max(1, parseInt(q.e, 10) || 1)}` : q.id;
  const got = await Promise.allSettled(list.slice(0, 12).map(u => { const b = addonBase(u); return b ? jget(`${b}/subtitles/${tv ? 'series' : 'movie'}/${encodeURIComponent(id).replace(/%3A/g, ':')}.json`, { timeout: 6000, ...opts, allowUrl: verify.publicUrl }) : Promise.reject(new Error('bad')); }));
  const out = [], seen = {};
  got.forEach(r => { if (r.status !== 'fulfilled' || !r.value) return; (r.value.subtitles || []).forEach(x => { if (x && /^https?:\/\//.test(x.url || '') && !seen[x.url]) { seen[x.url] = 1; out.push({ lang: String(x.lang || 'Subtitles'), url: x.url }); } }); });
  const en = out.filter(x => /^(en|eng)/i.test(x.lang)), rest = out.filter(x => !/^(en|eng)/i.test(x.lang));
  return en.slice(0, 6).concat(rest.slice(0, 6));
}
// Check an add-on address (the app calls this when the viewer adds one): its name and whether it has streams
async function addonInfo(raw) {
  const base = addonBase(raw);
  if (!base) throw new Error('That address is not valid (use the https:// address of the add-on, ending in manifest.json)');
  const m = await jget(base + '/manifest.json', { allowUrl: verify.publicUrl });
  const res = (m.resources || []).map(r => typeof r === 'string' ? r : r && r.name);
  return { name: String(m.name || 'Add-on').slice(0, 60), version: m.version || '', streams: res.includes('stream'), config: !!(m.behaviorHints && m.behaviorHints.configurationRequired) };
}

module.exports = { addonBase, rankStream, addonStreams, directOf, firstReadable, viaAddons, addonSubs, addonInfo, verify };
