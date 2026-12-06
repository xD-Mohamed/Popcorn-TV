// Exact IMDb title/episode subtitle lookups. OpenSubtitles and The Subtitle Database
// need no API key. Wyzie remains an optional source.
const { jget } = require('./http');
const dbOrigin = 'https://api.thesubtitledb.org';
const maxSubBytes = 512 * 1024;

const LANG = { eng: 'en', jpn: 'ja', mal: 'ml', hin: 'hi', tam: 'ta', tel: 'te', kan: 'kn', ben: 'bn', spa: 'es', fre: 'fr', ger: 'de', ara: 'ar', pob: 'pt', por: 'pt',
  rus: 'ru', ita: 'it', kor: 'ko', zho: 'zh', zht: 'zh', zhe: 'zh', ind: 'id', tur: 'tr', vie: 'vi', may: 'ms', per: 'fa', pol: 'pl', dut: 'nl', tha: 'th' };
function language(raw) {
  const part = String(raw || '').toLowerCase().split(/[-_]/)[0];
  return LANG[part] || (/^[a-z]{2}$/.test(part) ? part : '');
}
function absolute(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url : null;
  } catch (e) { return null; }
}
function openUrl(raw) {
  const url = absolute(raw);
  return url && /^([a-z0-9-]+\.)*(strem\.io|opensubtitles\.(org|com))$/i.test(url.hostname) ? url.href : '';
}
function wyzieUrl(raw) {
  const url = absolute(raw);
  return url && url.hostname === 'sub.wyzie.io' && url.pathname.startsWith('/c/') && url.searchParams.has('tok') && !url.searchParams.has('key') ? url.href : '';
}
function track(row, access, lang, provider) {
  const url = access(row.url);
  return lang && url ? { id: row.id, lang, release: String(row.release || row.movieReleaseName || row.subtitleFileName || '').slice(0, 80), source: provider, url } : null;
}
async function openList(id, series, opts) {
  const type = series ? 'series' : 'movie';
  const d = await jget(`https://opensubtitles-v3.strem.io/subtitles/${type}/${encodeURIComponent(id)}.json`, opts);
  return (Array.isArray(d?.subtitles) ? d.subtitles : []).slice(0, 200).map(s => s && track(s, openUrl, language(s.lang), 'OpenSubtitles'));
}
async function wyzieList(parts, key, opts) {
  const p = new URLSearchParams({ id: parts[0], key, language: 'ar,en', source: 'oscar,quebec', limit: '30' });
  if (parts[1]) { p.set('season', parts[1]); p.set('episode', parts[2]); }
  const rows = await jget('https://sub.wyzie.io/search?' + p, opts);
  return (Array.isArray(rows) ? rows : []).slice(0, 40).map(s => s && !s.ai && !s.machine && /^(srt|vtt|ass|ssa)$/i.test(s.format || '') ? track(s, wyzieUrl, language(s.language), 'Wyzie') : null);
}

async function dbList(parts, lang, opts) {
  const episode = parts[1] ? `/season/${parts[1]}/episode/${parts[2]}` : '';
  const query = `${dbOrigin}/v1/by-imdb/${parts[0]}${episode}?lang=${lang}&format=srt&limit=12`;
  const d = await jget(query, { ...opts, allowUrl: url => absolute(url)?.origin === dbOrigin });
  const rows = d?.subtitles?.items;
  return (Array.isArray(rows) ? rows : []).slice(0, 12).map(s => {
    if (!s || !Number.isSafeInteger(s.id) || s.id <= 0 || s.language !== lang || s.format !== 'srt' ||
      s.ai || s.ai_transcribed || !Number.isInteger(s.bytes) || s.bytes < 1 || s.bytes > maxSubBytes) return null;
    const url = `${dbOrigin}/get/${s.id}`;
    if (s.download_url !== url) return null;
    return track({ id: `tsdb:${s.id}`, url, release: s.release_name }, u => u, lang, 'The Subtitle Database');
  });
}

async function list(id, options = {}) {
  if (typeof id !== 'string' || !/^tt\d{5,12}(?::[1-9]\d{0,2}:[1-9]\d{0,4})?$/.test(id)) return [];
  const parts = id.split(':'), opts = { timeout: 1400, maxBytes: 1024 * 1024, fetch: options.fetch, signal: options.signal };
  const jobs = [openList(id, parts.length === 3, opts), dbList(parts, 'ar', opts), dbList(parts, 'en', opts)];
  if (options.wyzieKey) jobs.push(wyzieList(parts, options.wyzieKey, opts));
  const sets = (await Promise.allSettled(jobs)).filter(r => r.status === 'fulfilled').map(r => r.value);
  const seen = new Set(), counts = {}, out = [];
  // Interleave providers so the faster/larger catalogue cannot fill an entire language quota.
  for (let i = 0; sets.some(s => i < s.length); i++) for (const set of sets) {
    const r = set[i];
    if (!r || seen.has(r.url)) continue;
    const cap = r.lang === 'ar' ? 10 : r.lang === 'en' ? 8 : 3;
    if ((counts[r.lang] || 0) >= cap) continue;
    out.push(r); seen.add(r.url); counts[r.lang] = (counts[r.lang] || 0) + 1;
  }
  const order = { ar: 0, en: 1, ja: 2 };
  return out.sort((a, b) => (order[a.lang] ?? 9) - (order[b.lang] ?? 9)).slice(0, 72);
}

module.exports = { list };
