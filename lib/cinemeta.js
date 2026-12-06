// Movie and TV metadata from Cinemeta and the Egyptian catalogue. No streams.
const { jget } = require('./http');
const { isImdbId, tmdbId, catalogId, seedCards, normalizeTitle, titleRank, uniqueCards } = require('./egypt');
const tmdbEgypt = require('./tmdb-egypt');
const arab = require('./arabcinemeta');
const CINEMETA = 'https://v3-cinemeta.strem.io';

function mapMeta(m, type) {
  const year = parseInt(m.year || m.releaseInfo, 10) || null, tv = type === 'series';
  const id = isImdbId(m.imdb_id) ? m.imdb_id : isImdbId(m.id) ? m.id : null;
  const tmdb = tmdbId(m.moviedb_id), kind = tv ? 'tv' : 'movie';
  return {
    id, imdbId: id, kind, title: m.name, titleRomaji: m.name, synonyms: [],
    ...(tmdb ? { tmdb, catalogId: catalogId(kind, tmdb) } : {}),
    cover: m.poster, banner: m.background || null,
    description: m.description || '', year, format: tv ? 'TV Show' : 'Movie', status: null,
    score: m.imdbRating || null, genres: m.genres || [], runtime: m.runtime || null,
    cast: (m.cast || []).slice(0, 6), episodes: null,
  };
}
async function catalog(path, type) {
  type = type || 'movie';
  const d = await jget(`${CINEMETA}/catalog/${type}/${path}.json`);
  return (Array.isArray(d?.metas) ? d.metas : []).filter(m => m?.poster && typeof m.name === 'string').map(m => mapMeta(m, type)).filter(m => m.id);
}

function enrichEgyptian(egyptian, regular) {
  const byId = new Map(regular.map(card => [card.id, card]));
  const byCatalog = new Map();
  for (const card of regular) {
    if (!card.catalogId) continue;
    if (!byCatalog.has(card.catalogId)) byCatalog.set(card.catalogId, card);
    else if (byCatalog.get(card.catalogId)?.id !== card.id) byCatalog.set(card.catalogId, null);
  }
  return egyptian.map(card => {
    // Never infer a crosswalk from title/year. A Cinemeta record must explicitly
    // supply the matching TMDB ID or the exact IMDb ID already on this card.
    const match = card.imdbId ? byId.get(card.imdbId) : byCatalog.get(card.catalogId);
    if (!match) return card;
    return { ...card, id: match.id, imdbId: match.id, metadataOnly: false, cover: card.cover || match.cover,
      banner: card.banner || match.banner, description: card.description || match.description };
  });
}
// "Popular This Week" = Cinemeta's current popularity list; "New Releases" = this year's titles (last year's early in January)
async function home(type) {
  type = type === 'series' ? 'series' : 'movie';
  const yr = new Date().getUTCFullYear(), tv = type === 'series';
  const kind = tv ? 'tv' : 'movie';
  const shelves = [['Popular This Week', 'top'], ['New Releases', `year/genre=${yr}`], ['Top Rated', 'imdbRating'], ['Action', 'top/genre=Action'], ['Comedy', 'top/genre=Comedy'],
    tv ? ['Crime', 'top/genre=Crime'] : ['Sci-Fi', 'top/genre=Sci-Fi'], tv ? ['Mystery', 'top/genre=Mystery'] : ['Thriller', 'top/genre=Thriller'],
    tv ? ['Animation', 'top/genre=Animation'] : ['Horror', 'top/genre=Horror'], ['Drama', 'top/genre=Drama']];
  const localizedHome = tmdbEgypt.discoverEgypt(kind).then(async local => {
    const primary = uniqueCards([...local, ...seedCards(kind)]);
    const backup = primary.filter(x => x.cover && x.titleAr).length < 8 ? await arab.home(type, primary.map(x => x.id)) : [];
    return uniqueCards([...primary, ...backup]).slice(0, 24);
  });
  const [res, local] = await Promise.all([Promise.allSettled(shelves.map(([, p]) => catalog(p, type))), localizedHome]);
  const egyptian = uniqueCards(enrichEgyptian(local, res.flatMap(r => r.status === 'fulfilled' ? r.value : [])));
  const localized = new Map(egyptian.map(card => [card.id, card]));
  const shelfItems = items => uniqueCards(items.map(card => localized.get(card.id) || card)).slice(0, 24);
  const rows = res.map((r, i) => ({ title: shelves[i][0], items: r.status === 'fulfilled' ? shelfItems(r.value) : [] }));
  if (!rows[1].items.length) { try { rows[1].items = shelfItems(await catalog(`year/genre=${yr - 1}`, type)); } catch (e) { /* keep empty */ } }
  rows.splice(1, 0, { title: tv ? 'Egyptian TV Shows' : 'Egyptian Movies', items: egyptian });
  return { rows: rows.filter(r => r.items.length) };
}
async function search(q, type) {
  type = type === 'series' ? 'series' : 'movie';
  q = typeof q === 'string' ? [...q.trim().slice(0, 240)].slice(0, 120).join('').replace(/[\uD800-\uDFFF]/gu, '') : '';
  const key = normalizeTitle(q);
  if (!key) return [];
  const kind = type === 'series' ? 'tv' : 'movie';
  const seeded = seedCards(kind).filter(card => titleRank(card, key));
  const [local, global] = await Promise.allSettled([tmdbEgypt.searchEgypt(kind, q, key), catalog(`top/search=${encodeURIComponent(q)}`, type)]);
  const regular = global.status === 'fulfilled' ? global.value : [];
  const egyptian = [...(local.status === 'fulfilled' ? local.value : []), ...seeded];
  if (!egyptian.some(card => titleRank(card, key) === 3)) egyptian.push(...await arab.search(type, q, regular));
  if (global.status === 'rejected' && !egyptian.length) throw global.reason;
  return uniqueCards([...enrichEgyptian(egyptian, regular), ...regular]).sort((a, b) => titleRank(b, key) - titleRank(a, key));
}

// TV show: use only an exact crosswalk. Specials (season 0) are left out.
async function seriesMeta(id, options = {}) {
  const namespaced = typeof id === 'string' && /^tmdb:tv:([1-9]\d{0,9})$/.exec(id);
  const requestedImdb = isImdbId(id) ? id : null;
  if (!namespaced && !requestedImdb) throw new Error('show not found');

  const seed = seedCards('tv').find(card => card.imdbId === id || card.catalogId === id);
  const imdb = requestedImdb || seed?.imdbId;
  const tmdb = namespaced ? tmdbId(namespaced[1]) : seed?.tmdb || tmdbId(options?.tmdb);
  const names = card => card ? { title: card.title, titleAr: card.titleAr, titleEn: card.titleEn, catalogId: card.catalogId } : {};
  const local = tmdb ? await tmdbEgypt.seriesEgypt(tmdb, imdb) : null;
  const localized = local ? { id, tmdb, imdbId: local.card.imdbId, metadataOnly: local.card.metadataOnly,
    ...names(local.card), seasons: local.seasons, partial: local.partial } : null;
  if (localized && (!localized.partial || !imdb)) return localized;
  if (!imdb) throw new Error('show not found');

  try {
    const regular = await cinemetaSeries(imdb);
    return { ...regular, id, imdbId: imdb, metadataOnly: false, ...names(local?.card || seed), tmdb: seed?.tmdb || regular.tmdb || local?.card.tmdb || null };
  } catch (error) {
    if (localized) return localized;
    const seasons = await arab.seedEpisodes(seed);
    if (seasons) return { id, imdbId: imdb, tmdb: seed.tmdb, metadataOnly: false, ...names(seed), seasons };
    throw error;
  }
}

async function cinemetaSeries(imdb) {
  const d = await jget(`${CINEMETA}/meta/series/${encodeURIComponent(imdb)}.json`);
  const m = d?.meta;
  if (!m || ![m.imdb_id, m.id].includes(imdb) || [m.imdb_id, m.id].some(x => isImdbId(x) && x !== imdb)) throw new Error('show not found');
  const eps = (Array.isArray(m.videos) ? m.videos : []).filter(v => v?.season > 0 && v.number > 0)
    .map(v => ({ s: +v.season, e: +v.number, name: v.name || v.title || '', aired: v.firstAired || v.released || null }))
    .sort((a, b) => a.s - b.s || a.e - b.e);
  const seasons = [];
  eps.forEach(v => { let x = seasons[seasons.length - 1]; if (!x || x.s !== v.s) seasons.push(x = { s: v.s, eps: [] }); x.eps.push({ e: v.e, name: v.name, aired: v.aired }); });
  if (!seasons.length) throw new Error('no verified episode records');
  return { tmdb: tmdbId(m.moviedb_id), seasons };
}

// ---- streams ----

module.exports = { home, search, seriesMeta, mapMeta };
