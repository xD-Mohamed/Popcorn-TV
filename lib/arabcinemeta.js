// Non-commercial, metadata-only fallback. ArabCinemeta / elCinema.com.
const { jget } = require('./http');
const { egyptianCard, isImdbId, normalizeTitle, titleRank } = require('./egypt');
const BASE = 'https://arabcinemeta.osamayousry.com';
const featured = { movie: 'elcinema-top-egyptian-films-21st-century', series: 'elcinema-top-egyptian-series' };
// Fixed, bounded discovery pages. Every candidate still has to pass card().
const more = {
  movie: ['elcinema-watch-it-rotana-movies', 'elcinema-shahid-egyptian-movies', 'elcinema-watch-it-rotana-movies/skip=20',
    'elcinema-watch-it-rotana-movies/skip=40', 'elcinema-shahid-egyptian-movies/skip=20', 'elcinema-top-egyptian-movies',
    'elcinema-movies-country/genre=Egypt', 'elcinema-watch-it-next-movies', 'elcinema-watch-it-next-movies/skip=20'],
  series: ['elcinema-watch-it-egyptian-series', 'elcinema-shahid-egyptian-series', 'elcinema-top-egyptian-series/skip=20',
    'elcinema-watch-it-egyptian-series/skip=20', 'elcinema-shahid-egyptian-series/skip=20', 'elcinema-watch-it-original-series',
    'elcinema-watch-it-original-series/skip=20', 'elcinema-series-country/genre=Egypt', 'elcinema-watch-it-next-series', 'elcinema-watch-it-next-series/skip=20'],
};
const list = x => Array.isArray(x) ? x : [];
const text = (x, limit = 200) => typeof x === 'string' ? x.trim().slice(0, limit) : '';
const arabic = x => /\p{Script=Arabic}/u.test(x);


function get(path, deadline) {
  return jget(BASE + path, { deadline, maxBytes: 600000, allowUrl: url => new URL(url).origin === BASE, redirects: 0 }).catch(() => null);
}
function art(src) {
  if (typeof src !== 'string' || src.length > 500) return null;
  try {
    const u = new URL(src);
    if (u.protocol === 'https:' && !u.username && !u.password && !u.port && /^(?:image\.tmdb\.org|btttr\.cc|media\d*\.elcinema\.com|d3mfc5qyv0pefp\.cloudfront\.net|shahid\.mbc\.net)$/.test(u.hostname)) return u.href;
  } catch (_) { /* skip non-artwork URLs */ }
  return null;
}
function card(type, m, id) {
  if (!m || !isImdbId(id) || m.id !== id || m.type !== type) return null;
  const country = text(m.country).toLowerCase().split(/\s*,\s*/).filter(Boolean);
  if (!country.length || country.some(x => x !== 'egypt' && x !== 'eg') || !/^(?:arabic|ar)(?:\s*,|$)/i.test(text(m.language))) return null;
  const titleAr = text(m.name), orig = text(m.originalTitle);
  const titleEn = !arabic(orig) && /\p{Script=Latin}/u.test(orig) ? orig : null;
  if (!arabic(titleAr)) return null;
  // The provider may reuse an IMDb ID for a later installment. Its TMDB links
  // are not authoritative and must never influence which title the player opens.
  const year = /^(\d{4})(?:-|$)/.exec(text(m.releaseInfo));
  return egyptianCard(type === 'series' ? 'tv' : 'movie', {
    id, tmdb: null, titleAr, titleEn, titleOriginal: titleAr, synonyms: [], year: year ? Number(year[1]) : null,
    cover: art(m.poster), banner: art(m.background), description: text(m.description, 1600),
    runtime: text(m.runtime, 32) || null, genres: list(m.genres).slice(0, 8).map(x => text(x, 50)).filter(Boolean),
  });
}
async function detail(type, id, deadline) {
  const m = (await get(`/meta/${type}/${id}.json`, deadline))?.meta;
  return { m, card: card(type, m, id) };
}
async function resolve(type, rows, limit, deadline, skip = []) {
  const ids = [...new Set(rows.map(x => x?.id).filter(isImdbId))].filter(id => !skip.includes(id)).slice(0, limit);
  const out = [];
  for (let i = 0; i < ids.length && Date.now() < deadline; i += 4) {
    const batch = await Promise.all(ids.slice(i, i + 4).map(id => detail(type, id, deadline)));
    out.push(...batch.map(x => x.card).filter(Boolean));
  }
  return out;
}
async function home(type, existing) {
  const deadline = Date.now() + 3800;
  const d = await get(`/catalog/${type}/${featured[type]}.json`, deadline);
  return (await resolve(type, list(d?.metas), 16, deadline, existing)).filter(x => x.cover);
}
async function page(type, index) {
  const paths = type === 'movie' || type === 'series' ? more[type] : [];
  if (!Number.isInteger(index) || index < 0 || index >= paths.length) return { items: [], next: null };
  const deadline = Date.now() + 3800;
  const d = await get(`/catalog/${type}/${paths[index]}.json`, deadline);
  if (!Array.isArray(d?.metas)) throw Object.assign(new Error('Egyptian catalogue temporarily unavailable'), { status: 502 });
  const items = (await resolve(type, d.metas, 20, deadline)).filter(x => x.cover);
  return { items, next: index + 1 < paths.length ? index + 1 : null };
}
async function search(type, q, regular) {
  const deadline = Date.now() + 3000, key = normalizeTitle(q);
  const path = type === 'series' ? 'elcinema-search-series' : 'elcinema-search-movies';
  const d = await get(`/catalog/${type}/${path}/search=${encodeURIComponent(q)}.json`, deadline);
  const exact = regular.filter(x => titleRank(x, key) === 3).slice(0, 2);
  return (await resolve(type, [...exact, ...list(d?.metas)], 6, deadline)).filter(x => titleRank(x, key));
}
async function seedEpisodes(seed) {
  if (!seed?.episodeFirstAir) return null;
  const imdb = seed.imdbId;
  const { m, card: item } = await detail('series', imdb, Date.now() + 2200);
  if (!item || item.year !== seed.year || normalizeTitle(item.titleAr) !== normalizeTitle(seed.titleAr)) return null;
  const groups = new Map();
  for (const v of list(m.videos).slice(0, 1000)) {
    const s = v?.season, e = v?.episode;
    if (![s, e].every(x => Number.isInteger(x) && x > 0 && x < 1000) || v.id !== `${imdb}:${s}:${e}`) continue;
    if (!groups.has(s)) groups.set(s, new Map());
    const episodes = groups.get(s);
    if (!episodes.has(e)) episodes.set(e, { e, name: text(v.title), aired: /^\d{4}-\d\d-\d\d/.test(text(v.released)) ? v.released.slice(0, 10) : null });
  }
  const seasons = [...groups.keys()].sort((a, b) => a - b).map(s => ({ s, eps: [...groups.get(s).values()].sort((a, b) => a.e - b.e) }));
  return seasons[0]?.s === 1 && seasons[0].eps[0]?.e === 1 && seasons[0].eps[0].aired === seed.episodeFirstAir ? seasons : null;
}
module.exports = { home, page, search, seedEpisodes };
