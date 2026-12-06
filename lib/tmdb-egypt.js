// Official TMDB v3, server-side only. One deadline covers the whole TMDB operation.
const { isImdbId, tmdbId, image, egyptianCard, seedCards, normalizeTitle, titleRank } = require('./egypt');
const AR = 'ar-EG', EN = 'en-US';
const DETAIL_APPEND = 'translations,alternative_titles,external_ids,credits';
const HOME_LIMIT = 12, SEARCH_LIMIT = 8, SEASON_LIMIT = 8, BATCH_SIZE = 4, DEADLINE_MS = 4000;
const list = value => Array.isArray(value) ? value : [];
const text = value => typeof value === 'string' ? value.trim() : '';
const hasArabic = value => /\p{Script=Arabic}/u.test(value);
const isLatin = value => /\p{Script=Latin}/u.test(value) && !hasArabic(value);

/** @param {(get: (path: string, params?: Record<string, string>) => Promise<any>, signal: AbortSignal) => any} run @param {{signal?: AbortSignal, deadline?: number}} [options] */
async function withTmdb(run, { signal, deadline = Date.now() + DEADLINE_MS } = {}) {
  const env = globalThis.__ENV || (typeof process !== 'undefined' ? process.env : {});
  const token = text(env.TMDB_API_TOKEN);
  if (!token || token.length > 4096 || !/^[\x21-\x7e]+$/.test(token) || signal?.aborted || deadline <= Date.now()) return null;
  const controller = new AbortController();
  const stopped = new Promise(resolve => controller.signal.addEventListener('abort', () => resolve(null), { once: true }));
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, Math.min(DEADLINE_MS, deadline - Date.now()));
  const get = async (path, params = {}) => {
    if (controller.signal.aborted) return null;
    const url = new URL(`https://api.themoviedb.org/3/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const read = async () => {
      try {
        const response = await fetch(url.href, { signal: controller.signal, redirect: 'error', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
        if (response.ok) return await response.json();
        if ([401, 403, 429].includes(response.status)) controller.abort();
        if (response.body) void response.body.cancel().catch(() => {});
      } catch (_) { /* keep the keyless catalogue available */ }
      return null;
    };
    return Promise.race([read(), stopped]);
  };
  try { return await run(get, controller.signal); } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

function couldBeEgyptian(entry) {
  const origins = list(entry.origin_country);
  return entry.adult !== true && (!entry.original_language || entry.original_language === 'ar') && origins.every(c => c === 'EG');
}

function egyptianDetail(entry, id) {
  if (!entry || tmdbId(entry.id) !== id || entry.original_language !== 'ar' || !couldBeEgyptian(entry)) return false;
  const origins = list(entry.origin_country);
  const countries = origins.length ? origins : list(entry.production_countries).map(x => x?.iso_3166_1);
  return countries.length > 0 && countries.every(c => c === 'EG');
}

function translations(detail, field, language, country) {
  const matches = list(detail.translations?.translations).filter(row => row?.iso_639_1 === language);
  return [...matches.filter(row => row.iso_3166_1 === country), ...matches.filter(row => row.iso_3166_1 !== country)]
    .map(row => text(row.data?.[field])).filter(Boolean);
}

function cardFromDetail(kind, detail, variants, seeds) {
  const { id } = variants;
  const field = kind === 'tv' ? 'name' : 'title';
  const original = text(detail[`original_${field}`]);
  const arabic = translations(detail, field, 'ar', 'EG');
  const english = translations(detail, field, 'en', 'US');
  const alternatives = list(detail.alternative_titles?.titles || detail.alternative_titles?.results);
  const seed = seeds.find(card => card.tmdb === id);
  const ids = [detail.external_ids?.imdb_id, detail.imdb_id].filter(isImdbId);
  // A contradictory upstream crosswalk must not override a publicly verified crosswalk.
  if (ids.some(imdb => seeds.some(card => card.imdbId === imdb && card.tmdb !== id)) ||
    (seed && ids.some(imdb => imdb !== seed.imdbId))) return null;
  const imdbId = seed?.imdbId || (ids.every(imdb => imdb === ids[0]) ? ids[0] : null);
  const titleAr = [seed?.titleAr, ...arabic, text(detail[field]), original, text(variants.ar?.[field])].find(value => value && hasArabic(value)) || null;
  const titleEn = [seed?.titleEn, ...english, text(variants.en?.[field]),
    ...alternatives.filter(row => ['US', 'GB'].includes(row?.iso_3166_1)).map(row => text(row.title))].find(value => value && isLatin(value)) || null;
  if (!titleAr && !titleEn && !original && !text(detail[field])) return null;
  const seen = new Set([titleAr, titleEn].filter(Boolean).map(normalizeTitle));
  const synonyms = [...(seed?.synonyms || []), original, ...arabic, ...english, text(detail[field]), text(variants.ar?.[field]),
    text(variants.en?.[field]), ...alternatives.map(row => text(row?.title))].filter(value => {
    const key = normalizeTitle(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 64);
  const aired = text(detail.release_date || detail.first_air_date);
  const year = /^\d{4}-/.test(aired || '') ? +aired.slice(0, 4) : seed?.year || null;
  const runtime = kind === 'movie' ? detail.runtime : list(detail.episode_run_time)[0];
  return egyptianCard(kind, {
    id: imdbId, tmdb: id, titleAr, titleEn, titleOriginal: original || text(detail[field]), synonyms, year,
    cover: image(detail.poster_path, 'w500') || seed?.cover || null,
    banner: image(detail.backdrop_path, 'w780') || seed?.banner || null,
    description: text(detail.overview) || translations(detail, 'overview', 'en', 'US')[0] || '',
    status: text(detail.status) || null,
    score: typeof detail.vote_average === 'number' && detail.vote_average > 0 ? detail.vote_average : null,
    genres: list(detail.genres).map(genre => text(genre?.name)).filter(Boolean),
    runtime: Number.isInteger(runtime) && runtime > 0 ? `${runtime} min` : null,
    cast: list(detail.credits?.cast).slice(0, 6).map(person => text(person?.name)).filter(Boolean),
  });
}

function candidates(localizedResults) {
  const entries = new Map();
  for (let index = 0; index < 20; index++) {
    for (const [locale, data] of localizedResults) {
      const row = list(data?.results)[index];
      const id = tmdbId(row?.id);
      if (!id || !couldBeEgyptian(row)) continue;
      if (!entries.has(id)) entries.set(id, { id });
      const candidate = entries.get(id);
      if (!candidate[locale]) candidate[locale] = row;
    }
  }
  return [...entries.values()];
}

async function hydrate(kind, entries, get, signal) {
  const seeds = seedCards(kind);
  const hydrated = [];
  for (let i = 0; i < entries.length && !signal.aborted; i += BATCH_SIZE) {
    const group = await Promise.all(entries.slice(i, i + BATCH_SIZE).map(async entry => {
      const detail = await get(`${kind}/${entry.id}`, { language: AR, append_to_response: DETAIL_APPEND });
      return egyptianDetail(detail, entry.id) ? cardFromDetail(kind, detail, entry, seeds) : null;
    }));
    hydrated.push(...group.filter(Boolean));
  }
  return hydrated;
}

async function discoverEgypt(kind) {
  return await withTmdb(async (get, signal) => {
    const data = await get(`discover/${kind}`, { language: AR, with_origin_country: 'EG', with_original_language: 'ar', include_adult: 'false', sort_by: 'popularity.desc', page: '1' });
    return hydrate(kind, candidates([['ar', data]]).slice(0, HOME_LIMIT), get, signal);
  }) || [];
}

async function searchEgypt(kind, query, normalizedQuery) {
  return await withTmdb(async (get, signal) => {
    const params = { query, include_adult: 'false', page: '1' };
    // A localized response is not an original-language filter. Check country and
    // original language on the same TMDB ID before using its localized titles.
    const [ar, en] = await Promise.all([
      get(`search/${kind}`, { ...params, language: AR }),
      get(`search/${kind}`, { ...params, query: hasArabic(query) ? normalizedQuery : query, language: EN }),
    ]);
    const matches = candidates([['ar', ar], ['en', en]]).slice(0, SEARCH_LIMIT);
    return (await hydrate(kind, matches, get, signal)).filter(card => titleRank(card, normalizedQuery));
  }) || [];
}

async function seriesEgypt(tmdb, imdbId) {
  return withTmdb(async (get, signal) => {
    const detail = await get(`tv/${tmdb}`, { language: AR, append_to_response: DETAIL_APPEND });
    if (!egyptianDetail(detail, tmdb)) return null;
    const card = cardFromDetail('tv', detail, { id: tmdb }, seedCards('tv'));
    if (!card || (imdbId && card.imdbId !== imdbId)) return null;

    const seasonByNumber = new Map();
    for (const season of list(detail.seasons)) {
      const number = season?.season_number;
      if (Number.isInteger(number) && number > 0 && number <= 999) seasonByNumber.set(number, tmdbId(season.id));
    }
    const wanted = [...seasonByNumber.keys()].sort((a, b) => a - b);
    const seasons = [];
    for (let i = 0; i < Math.min(wanted.length, SEASON_LIMIT) && !signal.aborted; i += BATCH_SIZE) {
      const group = await Promise.all(wanted.slice(i, Math.min(i + BATCH_SIZE, SEASON_LIMIT)).map(async s => {
        const data = await get(`tv/${tmdb}/season/${s}`, { language: AR });
        const expected = seasonByNumber.get(s);
        if (!data || data.season_number !== s || (expected && tmdbId(data.id) !== expected) || !Array.isArray(data.episodes)) return null;
        const byEpisode = new Map();
        for (const row of data.episodes) {
          const e = row?.episode_number;
          if (!Number.isInteger(e) || e < 1 || e > 999 || row.season_number !== s || byEpisode.has(e)) continue;
          const aired = /^\d{4}-\d{2}-\d{2}$/.test(text(row.air_date)) ? text(row.air_date) : null;
          byEpisode.set(e, { e, name: text(row.name), aired });
        }
        return { s, eps: [...byEpisode.values()].sort((a, b) => a.e - b.e) };
      }));
      seasons.push(...group.filter(Boolean));
    }
    return { card, seasons, partial: seasons.length < wanted.length || seasons.length < detail.number_of_seasons };
  });
}

// A client hint is not an identity. Confirm it via TMDB's exact IMDb lookup.
async function verifiedId(kind, imdb, hint, opts) {
  if (!isImdbId(imdb) || !hint) return null;
  return withTmdb(async get => {
    const payload = await get(`find/${imdb}`, { external_source: 'imdb_id' });
    const ids = new Set(list(payload?.[`${kind}_results`]).map(r => tmdbId(r?.id)).filter(Boolean));
    return ids.size === 1 && ids.has(hint) ? hint : null;
  }, opts);
}

module.exports = { discoverEgypt, searchEgypt, seriesEgypt, verifiedId };
