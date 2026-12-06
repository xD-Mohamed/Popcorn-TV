const test = require('node:test');
const assert = require('node:assert/strict');
const { home, search, seriesMeta } = require('../lib/cinemeta');

const FAKHR_IMDB = 'tt39676651';
const FAKHR_TMDB = 297621;
const ELEPHANT_IMDB = 'tt3461252';
const ELEPHANT_TMDB = 289510;
const FACSIMILE_TOKEN = ['fixture', 'bearer'].join('-');
const CINEMETA = 'v3-cinemeta.strem.io';
const TMDB = 'api.themoviedb.org';
const ARAB = 'arabcinemeta.osamayousry.com';
const fakhrCinemeta = { imdb_id: FAKHR_IMDB, moviedb_id: FAKHR_TMDB, name: 'Pride of the Delta', year: 2026, poster: 'https://example.test/poster.jpg' };

function upstream(t, handle, { token } = {}) {
  const previous = process.env.TMDB_API_TOKEN;
  const env = globalThis.__ENV;
  delete globalThis.__ENV;
  if (token) process.env.TMDB_API_TOKEN = token;
  else delete process.env.TMDB_API_TOKEN;
  t.after(() => {
    if (previous === undefined) delete process.env.TMDB_API_TOKEN;
    else process.env.TMDB_API_TOKEN = previous;
    if (env === undefined) delete globalThis.__ENV;
    else globalThis.__ENV = env;
  });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input);
    calls.push({ url, init });
    const data = await handle(url, init);
    return data instanceof Response ? data : new Response(JSON.stringify(data));
  });
  return calls;
}

test('keyless search finds the same Egyptian series by official Arabic and English titles', async t => {
  const calls = upstream(t, url => url.hostname === CINEMETA ? { metas: [fakhrCinemeta, fakhrCinemeta] } : Response.error());
  for (const q of ['فخر الدلتا', 'فَخْر الـدِلتا', 'Fakhr El Delta', 'Fakhr-El-Dilta', 'Pride of the Delta']) {
    const matches = await search(q, 'series');
    assert.equal(matches.length, 1);
    assert.equal(matches[0].id, FAKHR_IMDB);
    assert.equal(matches[0].title, 'فخر الدلتا');
    assert.equal(matches[0].titleEn, 'Fakhr El Delta');
    assert.equal(matches[0].tmdb, FAKHR_TMDB);
    assert.equal(matches[0].metadataOnly, false);
  }
  assert.ok(calls.every(({ url }) => url.hostname === CINEMETA));
});

test('keyless home has separate verified Egyptian film and series shelves even when Cinemeta fails', async t => {
  const calls = upstream(t, () => new Response(null, { status: 503 }));
  const films = (await home('movie')).rows.find(row => row.title === 'Egyptian Movies');
  const shows = (await home('series')).rows.find(row => row.title === 'Egyptian TV Shows');
  assert.deepEqual(films?.items.map(item => [item.id, item.title, item.titleEn]), [[ELEPHANT_IMDB, 'الفيل الأزرق', 'The Blue Elephant'], ['tt43641011', 'خلي بالك من نفسك', 'Take Care of Yourself']]);
  assert.deepEqual(shows?.items.map(item => item.id), [FAKHR_IMDB]);
  assert.ok(calls.every(({ url }) => [CINEMETA, ARAB].includes(url.hostname)));
});

test('a thin TMDB shelf fills from the Egyptian catalogue, not other Arabic countries', async t => {
  const imdb = 'tt1173901', foreign = 'tt52843445';
  const calls = upstream(t, (url, init) => {
    if (url.hostname !== ARAB) return new Response(null, { status: 503 });
    assert.ok(!init.headers.Authorization);
    if (url.pathname === '/catalog/movie/elcinema-top-egyptian-films-21st-century.json') {
      return { metas: [{ id: imdb }, { id: imdb }, { id: foreign }, { id: '../../wrong' }] };
    }
    const id = url.pathname === `/meta/movie/${imdb}.json` ? imdb : foreign;
    return { meta: { id, type: 'movie', name: 'الجزيرة', originalTitle: 'The Island', country: id === imdb ? 'Egypt, EG' : 'Saudi Arabia',
      language: 'Arabic', releaseInfo: '2007', poster: 'https://image.tmdb.org/t/p/w500/example.jpg',
      links: [{ category: 'External ID', url: 'https://www.themoviedb.org/movie/58476' }] } };
  });
  const row = (await home('movie')).rows.find(r => r.title === 'Egyptian Movies');
  assert.deepEqual(row.items.map(x => x.id), [ELEPHANT_IMDB, 'tt43641011', imdb]);
  assert.deepEqual(row.items.slice(2).map(x => [x.titleAr, x.titleEn, x.originCountry, x.tmdb, x.catalogId]), [['الجزيرة', 'The Island', 'EG', null, null]]);
  assert.equal(calls.filter(({ url }) => url.hostname === ARAB).length, 3);
});

const english = title => ({ iso_639_1: 'en', iso_3166_1: 'US', data: { title, name: title } });

test('Egyptian fallback finds a bilingual show but does not serve uncorroborated episodes', async t => {
  const id = 'tt27449273';
  upstream(t, url => {
    if (url.hostname === CINEMETA && url.pathname === `/meta/series/${id}.json`) return { meta: { id, videos: [{ season: 1, number: 1, firstAired: '2023-03-23' }] } };
    if (url.hostname !== ARAB) return Response.error();
    if (url.pathname.startsWith('/catalog/series/elcinema-search-series/')) return { metas: [{ id }] };
    if (url.pathname !== `/meta/series/${id}.json`) return Response.error();
    return { meta: { id, type: 'series', name: 'جعفر العمدة', originalTitle: 'Gaafar El Omda', country: 'Egypt, EG',
      language: 'Arabic', links: [{ category: 'External ID', url: 'https://www.themoviedb.org/tv/218739' }],
      videos: [{ id: `${id}:1:1`, season: 1, episode: 1, title: 'الحلقة 1', released: '2023-03-23T00:00:00Z' },
        { id: `${FAKHR_IMDB}:1:2`, season: 1, episode: 2, title: 'Wrong work' }] } };
  });
  for (const term of ['جعفر العمدة', 'Gaafar El Omda']) {
    const matches = await search(term, 'series');
    assert.deepEqual(matches.map(x => [x.id, x.titleAr, x.titleEn]), [[id, 'جعفر العمدة', 'Gaafar El Omda']]);
  }
  const result = await seriesMeta(id, { tmdb: 218739 });
  assert.deepEqual(result.seasons, [{ s: 1, eps: [{ e: 1, name: '', aired: '2023-03-23' }] }]);
  assert.equal(result.tmdb, null, 'do not inherit a TV mapping from uncorroborated episode metadata');
  assert.deepEqual((await seriesMeta(id, { tmdb: FAKHR_TMDB })).seasons, result.seasons);
});

test('home discovers only Arabic Egyptian films with a bounded number of verified lookups', async t => {
  // These two IDs are different films with the same English title. The fixture omits
  // the Egyptian film's external ID to exercise the browse-only path.
  const sequel = { id: 599672, original_language: 'ar', production_countries: [{ iso_3166_1: 'EG' }], release_date: '2019-07-25', original_title: 'الفيل الأزرق 2',
    translations: { translations: [english('The Blue Elephant 2')] }, poster_path: 'https://untrusted.test/poster.jpg' };
  const calls = upstream(t, (url, init) => {
    if (url.hostname === CINEMETA) {
      assert.equal(init.headers.Authorization, undefined);
      return { metas: [{ id: ELEPHANT_IMDB, name: 'The Blue Elephant', poster: 'https://example.test/poster.jpg' }] };
    }
    assert.equal(url.hostname, TMDB);
    assert.equal(init.headers.Authorization, `Bearer ${FACSIMILE_TOKEN}`);
    assert.equal(init.redirect, 'error');
    assert.equal(url.searchParams.has('api_key'), false);
    if (url.pathname === '/3/discover/movie') {
      assert.equal(url.searchParams.get('with_origin_country'), 'EG');
      assert.equal(url.searchParams.get('with_original_language'), 'ar');
      assert.equal(url.searchParams.get('language'), 'ar-EG');
      return { results: [599672, 599672, 112956, 632725, 632726, ...Array.from({ length: 30 }, (_, i) => i + 1)].map(id => ({ id })) };
    }
    if (url.pathname === '/3/movie/599672') return sequel;
    if (url.pathname === '/3/movie/112956') return { ...sequel, id: 112956, original_language: 'th', origin_country: ['TH'] };
    if (url.pathname === '/3/movie/632725') return { ...sequel, id: 632725, origin_country: ['LB'] };
    if (url.pathname === '/3/movie/632726') return { ...sequel, id: 632726, origin_country: ['EG', 'SA'] };
    return { ...sequel, id: 599672 }; // malformed upstream reply: returned ID differs from requested ID
  }, { token: FACSIMILE_TOKEN });
  const data = await home('movie');
  assert.equal(data.rows[0].title, 'Popular This Week');
  const films = data.rows.find(row => row.title === 'Egyptian Movies').items;
  assert.deepEqual(films.map(film => film.id), ['tmdb:movie:599672', ELEPHANT_IMDB, 'tt43641011']);
  assert.equal(films[0].title, 'الفيل الأزرق 2');
  assert.equal(films[0].titleEn, 'The Blue Elephant 2');
  assert.equal(films[0].imdbId, null);
  assert.equal(films[0].metadataOnly, true);
  assert.equal(films[0].cover, null);
  const tmdbCalls = calls.filter(({ url }) => url.hostname === TMDB);
  assert.equal(tmdbCalls[1].url.pathname, '/3/movie/599672');
  assert.equal(tmdbCalls.filter(({ url }) => url.pathname === '/3/movie/599672').length, 1);
  assert.ok(tmdbCalls.length <= 13);
});

test('TMDB TV search matches indexed aliases on the same ID in either language', async t => {
  const imdb = 'tt27449273', id = 218739;
  const calls = upstream(t, url => {
    const ar = url.searchParams.get('language') === 'ar-EG';
    if (url.hostname === CINEMETA) return { metas: [{ imdb_id: imdb, name: 'Gaafar El Omda', poster: 'https://example.test/poster.jpg' }] };
    if (url.pathname === '/3/search/tv') return { results: [{ id, name: ar ? 'جعفر العمدة' : 'Gaafar El Omda', original_name: 'جعفر العمدة', origin_country: ['EG'], original_language: 'ar' }] };
    if (url.pathname === `/3/tv/${id}`) return { id, name: 'جعفر العمدة', origin_country: ['EG'], original_language: 'ar',
      external_ids: { imdb_id: imdb }, alternative_titles: { results: [{ iso_3166_1: 'US', title: 'Gaafar Al Omda' }] } };
    return Response.error();
  }, { token: FACSIMILE_TOKEN });
  for (const q of ['جعفر العمدة', 'Gaafar El Omda', 'Gaafar Al Omda']) {
    const result = await search(q, 'series');
    assert.deepEqual(result.map(x => [x.id, x.title, x.titleEn]), [[imdb, 'جعفر العمدة', 'Gaafar El Omda']]);
    assert.equal(result[0].catalogId, `tmdb:tv:${id}`);
  }
  const requests = calls.filter(({ url }) => url.pathname === '/3/search/tv');
  assert.equal(requests.length, 6);
  assert.deepEqual([...new Set(requests.map(({ url }) => url.searchParams.get('language')))].sort(), ['ar-EG', 'en-US']);
  assert.equal(calls.filter(({ url }) => url.pathname === `/3/tv/${id}`).length, 3);
});

test('Cinemeta crosswalk can preserve a verified IMDb ID without merging other same-name works', async t => {
  const title = 'The Blue Elephant 2', imdb = 'tt10515086', thaiImdb = 'tt1519467';
  upstream(t, url => {
    if (url.hostname === CINEMETA) return { metas: [
      { imdb_id: imdb, moviedb_id: 599672, name: title, poster: 'https://example.test/egypt.jpg' },
      { imdb_id: thaiImdb, moviedb_id: 112956, name: title, poster: 'https://example.test/thai.jpg' },
    ] };
    if (url.pathname === '/3/search/movie') return { results: [{ id: 599672, title }, { id: 112956, title, original_language: 'th' }] };
    if (url.pathname === '/3/movie/599672') return { id: 599672, original_title: 'الفيل الأزرق 2', original_language: 'ar', origin_country: ['EG'], translations: { translations: [english(title)] } };
    return Response.error();
  }, { token: FACSIMILE_TOKEN });
  const results = await search(title, 'movie');
  assert.deepEqual(results.map(x => x.id), [imdb, thaiImdb]);
  assert.equal(results[0].title, 'الفيل الأزرق 2');
  assert.equal(results[0].imdbId, imdb);
  assert.equal(results[0].metadataOnly, false);
});

test('TMDB-only series have verified Arabic season metadata without a fabricated IMDb ID', async t => {
  const tmdb = 218739, id = `tmdb:tv:${tmdb}`;
  const calls = upstream(t, url => {
    assert.equal(url.hostname, TMDB);
    assert.equal(url.searchParams.get('language'), 'ar-EG');
    if (url.pathname === `/3/tv/${tmdb}`) return { id: tmdb, original_language: 'ar', origin_country: ['EG'], original_name: 'جعفر العمدة',
      translations: { translations: [english('Gaafar El Omda')] }, seasons: [{ season_number: 0 }, { season_number: 1 }] };
    if (url.pathname === `/3/tv/${tmdb}/season/1`) return { season_number: 1, episodes: [
      { season_number: 1, episode_number: 2, name: 'الحلقة 2', air_date: '2023-03-24' },
      { season_number: 1, episode_number: 1, name: 'الحلقة 1', air_date: '2023-03-23' },
      { season_number: 2, episode_number: 3, name: 'Wrong season' },
      { season_number: 1, episode_number: 1, name: 'Duplicate' },
    ] };
    return Response.error();
  }, { token: FACSIMILE_TOKEN });
  const result = await seriesMeta(id);
  assert.equal(result.id, id);
  assert.equal(result.imdbId, null);
  assert.equal(result.tmdb, tmdb);
  assert.equal(result.title, 'جعفر العمدة');
  assert.equal(result.titleEn, 'Gaafar El Omda');
  assert.deepEqual(result.seasons, [{ s: 1, eps: [
    { e: 1, name: 'الحلقة 1', aired: '2023-03-23' }, { e: 2, name: 'الحلقة 2', aired: '2023-03-24' },
  ] }]);
  assert.equal(calls.length, 2);
});

test('a mismatched TMDB hint never supplies episodes for a different IMDb series', async t => {
  const imdb = 'tt27449273';
  const calls = upstream(t, url => {
    if (url.hostname === TMDB) return { id: FAKHR_TMDB, original_language: 'ar', origin_country: ['EG'], original_name: 'فخر الدلتا',
      external_ids: { imdb_id: FAKHR_IMDB }, seasons: [{ season_number: 1 }] };
    if (url.pathname === `/meta/series/${imdb}.json`) return { meta: { imdb_id: imdb, moviedb_id: 218739, videos: [
      { season: 1, number: 1, name: 'Episode 1' }, { season: 0, number: 1, name: 'Special' },
    ] } };
    return Response.error();
  }, { token: FACSIMILE_TOKEN });
  const result = await seriesMeta(imdb, { tmdb: FAKHR_TMDB });
  assert.equal(result.id, imdb);
  assert.equal(result.tmdb, 218739);
  assert.deepEqual(result.seasons, [{ s: 1, eps: [{ e: 1, name: 'Episode 1', aired: null }] }]);
  assert.equal(calls.filter(({ url }) => url.pathname === `/3/tv/${FAKHR_TMDB}`).length, 1);
  assert.ok(!calls.some(({ url }) => url.pathname.includes('/season/')));
});

test('verified seed TV series resolves with Cinemeta when no TMDB token is configured', async t => {
  const calls = upstream(t, url => {
    if (url.pathname === `/meta/series/${FAKHR_IMDB}.json`) return { meta: { imdb_id: FAKHR_IMDB, moviedb_id: FAKHR_TMDB,
      videos: [{ season: 1, number: 1, name: 'Episode 1' }] } };
    return Response.error();
  });
  const result = await seriesMeta(FAKHR_IMDB);
  assert.equal(result.tmdb, FAKHR_TMDB);
  assert.equal(result.title, 'فخر الدلتا');
  assert.equal(result.titleEn, 'Fakhr El Delta');
  assert.deepEqual(calls.map(({ url }) => url.hostname), [CINEMETA]);
});

test('a TMDB 429 cancels pending lookups and returns Cinemeta with the verified seed', { timeout: 1000 }, async t => {
  const calls = upstream(t, url => {
    if (url.hostname === CINEMETA) return { metas: [fakhrCinemeta] };
    if (url.searchParams.get('language') === 'ar-EG') return new Response(null, { status: 429 });
    // Simulate upstream I/O that does not honor AbortSignal.
    return new Promise(() => {});
  }, { token: FACSIMILE_TOKEN });
  const results = await search('Fakhr El Delta', 'series');
  assert.deepEqual(results.map(x => x.id), [FAKHR_IMDB]);
  const requests = calls.filter(({ url }) => url.hostname === TMDB);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(({ url, init }) => url.pathname === '/3/search/tv' && init.signal.aborted));
});

test('non-query input and malformed metadata identifiers do not trigger upstream requests', async t => {
  const calls = upstream(t, () => Response.error(), { token: FACSIMILE_TOKEN });
  assert.deepEqual(await search(' ـ ! ', 'series'), []);
  await assert.rejects(seriesMeta('tmdb:movie:297621'), /show not found/);
  await assert.rejects(seriesMeta('tmdb:tv:0297621'), /show not found/);
  await assert.rejects(seriesMeta('tt39676651/season/1'), /show not found/);
  assert.equal(calls.length, 0);
});

test('a token-backed lookup uses the verified Fakhr El Delta crosswalk in both locales', async t => {
  const calls = upstream(t, url => {
    if (url.hostname === CINEMETA) return { metas: [fakhrCinemeta] };
    if (url.pathname === '/3/search/tv') return { results: [{ id: FAKHR_TMDB, original_language: 'ar', origin_country: ['EG'],
      original_name: 'فخر الدلتا', name: url.searchParams.get('language') === 'ar-EG' ? 'فخر الدلتا' : 'Pride of the Delta' }] };
    if (url.pathname === `/3/tv/${FAKHR_TMDB}`) return { id: FAKHR_TMDB, original_language: 'ar', origin_country: ['EG'], original_name: 'فخر الدلتا',
      first_air_date: '2026-02-18', translations: { translations: [english('Pride of the Delta')] }, external_ids: { imdb_id: FAKHR_IMDB },
      overview: 'شاب من الدلتا يحلم بالعمل في مجال الإعلانات.' };
    return Response.error();
  }, { token: FACSIMILE_TOKEN });
  for (const q of ['فخر الدلتا', 'Fakhr El Delta', 'Pride of the Delta']) {
    const results = await search(q, 'series');
    assert.deepEqual(results.map(x => [x.id, x.tmdb, x.title, x.titleEn]), [[FAKHR_IMDB, FAKHR_TMDB, 'فخر الدلتا', 'Fakhr El Delta']]);
    assert.deepEqual(results[0].synonyms.slice(0, 3), ['Pride of the Delta', 'Fakhr El Dilta', 'Fakhr of the Delta']);
    assert.match(results[0].description, /الدلتا/);
    assert.equal(results[0].year, 2026);
  }
  assert.equal(calls.filter(({ url }) => url.pathname === `/3/tv/${FAKHR_TMDB}`).length, 3);
});

test('extra Egyptian shelves use bounded pages and recheck the exact country, language and identity', async t => {
  const { page } = require('../lib/arabcinemeta');
  const calls = upstream(t, url => {
    assert.equal(url.hostname, ARAB);
    if (url.pathname.startsWith('/catalog/movie/')) return { metas: [{ id: 'tt10001001' }, { id: 'tt10001002' }, { id: 'tt10001003' }, { id: 'tt10001001' }] };
    const id = url.pathname.split('/').at(-1).split('.')[0];
    return { meta: { id, type: 'movie', name: 'عنوان مصري', originalTitle: 'Egyptian title', country: id.endsWith('2') ? 'Kuwait' : 'Egypt, EG',
      language: id.endsWith('3') ? 'English' : 'Arabic', poster: 'https://image.tmdb.org/t/p/w500/fixture.jpg' } };
  });
  const data = await page('movie', 0);
  assert.deepEqual(data.items.map(x=>x.id), ['tt10001001']);
  assert.equal(data.next, 1);
  assert.equal(calls.length, 4);
  await page('movie', 1);
  assert.notEqual(calls[0].url.href,calls[4].url.href);
  assert.deepEqual(await page('movie', 30), { items: [], next: null });
});
