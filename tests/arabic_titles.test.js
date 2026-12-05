const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const pub = path.resolve(__dirname, '../public');

// A small Wikidata: works by item ID. eg = Egyptian (country of origin Egypt or original language Egyptian Arabic).
const WORKS = {
  Q1: { ar: 'عسل إسود', en: 'Bittersweet', tts: ['tt2210441'], eg: true, kind: 'movie', date: '2010-06-02T00:00:00Z' },
  Q2: { ar: 'بداية باتمان', en: 'Batman Begins', tts: ['tt0372784'], eg: false, kind: 'movie', date: '2005-06-15T00:00:00Z' },
  Q3: { ar: 'فخر الدلتا', en: 'Fakhr El Delta', als: ['Pride of the Delta'], tts: [], eg: true, kind: 'tv', date: '2026-02-18T00:00:00Z' },   // not linked to IMDb
  Q6: { ar: 'فخر الدلتا (مسلسل 1995)', en: 'Fakhr El Delta', tts: [], eg: true, kind: 'tv', date: '1995-01-01T00:00:00Z' },               // same name, another year
  Q7: { ar: 'الكيت كات', en: 'Kit Kat', tts: ['tt0102223'], eg: true, kind: 'movie', date: '1991-01-01T00:00:00Z' },
};
const SEARCH = [[/haswbstatement:P345=/, ids => Object.keys(WORKS).filter(q => WORKS[q].eg && WORKS[q].tts.some(tt => ids.indexOf(tt) >= 0))],
  [/عسل|Bittersweet/, () => ['Q1', 'Q2', 'Q9']], [/فخر|fakhr/i, () => ['Q3', 'Q6']]];
const META = {
  'movie/tt2210441': { imdb_id: 'tt2210441', name: 'Bittersweet', releaseInfo: '2010', poster: 'https://images.metahub.space/poster/small/tt2210441/img', country: 'Egypt' },
  'movie/tt0372784': { imdb_id: 'tt0372784', name: 'Batman Begins', releaseInfo: '2005', country: 'USA, UK' },
  'series/tt39676651': { imdb_id: 'tt39676651', name: 'Fakhr El Dilta', releaseInfo: '2026-', country: 'Egypt' },
  'series/tt0903747': { imdb_id: 'tt0903747', name: 'Breaking Bad', releaseInfo: '2008-2013', country: 'United States' },
};
const CATALOG = [{ id: 'tt39676651', imdb_id: 'tt39676651', name: 'Fakhr El Dilta', releaseInfo: '2026' }, { id: 'tt1111111', name: 'Fakhr', releaseInfo: '1999' }];

const ok = body => ({ ok: true, json: async () => body });
const refused = () => ({ ok: false, status: 429, json: async () => ({}) });
function searchHits(text) {
  const rule = SEARCH.find(([re]) => re.test(text));
  if (!rule) return [];
  const ids = (text.match(/tt[0-9]+/g) || []);
  let qs = rule[1](ids);
  if (/P495=Q79/.test(text)) qs = qs.filter(q => WORKS[q] && WORKS[q].eg);
  return qs;
}
function world({ sparqlDown = false, apiDown = false } = {}) {
  return async url => {
    const u = decodeURIComponent(url);
    if (u.indexOf('query.wikidata.org') >= 0) {
      if (sparqlDown) throw new Error('timeout');
      let m;
      if ((m = /mwapi:srsearch "([^"]*)"/.exec(u))) return ok({ results: { bindings: searchHits(m[1]).map(q => ({ item: { value: 'http://www.wikidata.org/entity/' + q } })) } });
      if ((m = /VALUES \?imdb \{ ([^}]*) \}/.exec(u))) {
        const ids = m[1].match(/tt[0-9]+/g);
        return ok({ results: { bindings: Object.keys(WORKS).filter(q => WORKS[q].eg && WORKS[q].tts.some(tt => ids.indexOf(tt) >= 0))
          .map(q => ({ imdb: { value: WORKS[q].tts[0] }, ar: { value: WORKS[q].ar } })) } });
      }
      if ((m = /VALUES \?item \{ ([^}]*) \}/.exec(u))) {
        const qs = m[1].match(/Q[0-9]+/g).filter(q => WORKS[q]);
        return ok({ results: { bindings: qs.map(q => {
          const w = WORKS[q];
          return { item: { value: 'http://www.wikidata.org/entity/' + q }, eg: { value: String(w.eg) }, tv: { value: String(w.kind === 'tv') }, mv: { value: String(w.kind === 'movie') },
            ar: { value: w.ar }, en: { value: w.en }, als: { value: (w.als || []).join('|') }, tts: { value: w.tts.join('|') }, date: { value: w.date } };
        }) } });
      }
      throw new Error('unexpected query ' + u);
    }
    if (u.indexOf('www.wikidata.org/w/api.php') >= 0) {
      if (apiDown) return refused();
      let m;
      if ((m = /srsearch=([^&]*)/.exec(u))) return ok({ query: { search: searchHits(m[1]).map(q => ({ title: q })) } });
      if ((m = /wbgetentities.*ids=([^&]*)/.exec(u))) {
        const entities = {};
        m[1].split('|').filter(q => WORKS[q]).forEach(q => {
          const w = WORKS[q], item = id => [{ mainsnak: { datavalue: { value: { id } } } }];
          entities[q] = { labels: { ar: { value: w.ar }, en: { value: w.en } }, aliases: { en: (w.als || []).map(value => ({ value })) },
            claims: { P345: w.tts.map(tt => ({ mainsnak: { datavalue: { value: tt } } })), P495: w.eg ? item('Q79') : item('Q30'),
              P31: item(w.kind === 'tv' ? 'Q5398426' : 'Q11424'), P577: [{ mainsnak: { datavalue: { value: { time: '+' + w.date } } } }] } };
        });
        return ok({ entities });
      }
      throw new Error('unexpected API call ' + u);
    }
    let m;
    if ((m = /meta\/(movie|series)\/(tt[0-9]+)\.json/.exec(u))) return ok({ meta: META[m[1] + '/' + m[2]] || null });
    if (/catalog\/series\/top\/search=Fakhr El Delta/.test(u)) return ok({ metas: CATALOG });
    if (/catalog\//.test(u)) return ok({ metas: [] });
    throw new Error('unexpected request ' + u);
  };
}
function load(answer, store = {}) {
  const reads = [];
  const win = {
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    fetch: async url => { reads.push(decodeURIComponent(url)); return answer(url); },
  };
  const ctx = { window: win, setTimeout, clearTimeout, Promise, JSON, Date };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(pub, 'arabic-titles.js'), 'utf8'), ctx);
  return { at: win.PopcornArabicTitles, reads, store };
}
const wikidata = reads => reads.filter(u => /wikidata\.org/.test(u));

test('an Egyptian work shows its Arabic name; every other work keeps its English name', async () => {
  const { at, reads, store } = load(world(), { popcorn_ar_titles: '{"tt2258858":{"t":"وجدة","x":9e15}}' });
  assert.equal(store.popcorn_ar_titles, undefined, 'the first version\'s names (all Arab works) are dropped');
  const list = [{ id: 'tt2210441', kind: 'movie', title: 'Bittersweet', titleRomaji: 'Bittersweet', synonyms: [] },
    { id: 'tt0372784', kind: 'movie', title: 'Batman Begins', synonyms: [] }, { id: 'tt0102223', kind: 'movie', title: 'Kit Kat' },
    { id: 'tt2258858', kind: 'movie', title: 'Wadjda' }, { id: 21, kind: 'anime', title: 'Frieren' }];
  await at.localize(list);
  assert.deepEqual(list.map(a => a.title), ['عسل إسود', 'Batman Begins', 'الكيت كات', 'Wadjda', 'Frieren'], 'Wadjda is Saudi: English name');
  assert.equal(list[0].titleRomaji, 'عسل إسود');
  assert.equal(list[0].titleEn, 'Bittersweet', 'the English name is kept for the players\' searches');
  assert.deepEqual(Array.from(list[0].synonyms), ['Bittersweet']);
  assert.equal(reads.length, 1, 'one request for the whole list');
  assert.match(reads[0], /query\.wikidata\.org/);
  assert.match(reads[0], /"tt2210441" "tt0372784" "tt0102223" "tt2258858"/);
  assert.ok(JSON.parse(store.popcorn_ar_titles2).tt2210441.t, 'remembered on the device');

  const again = [{ id: 'tt2210441', kind: 'movie', title: 'Bittersweet' }, { id: 'tt0372784', kind: 'movie', title: 'Batman Begins' }];
  await at.localize(again);
  assert.equal(again[0].title, 'عسل إسود');
  assert.equal(reads.length, 1, 'known titles need no request');
});

test('Wikidata down: the English names stay and nothing breaks', async () => {
  const { at } = load(async () => { throw new Error('offline'); });
  const list = [{ id: 'tt2210441', kind: 'movie', title: 'Bittersweet' }];
  assert.equal(await at.localize(list), list);
  assert.equal(list[0].title, 'Bittersweet');
  await assert.rejects(at.search('عسل اسود', 'movie'));
});

test('a slow answer renames the titles afterwards', async () => {
  let release;
  const base = world();
  const { at } = load(url => /query\.wikidata/.test(url) ? new Promise(r => { release = () => r(base(url)); }) : base(url));
  const list = [{ id: 'tt2210441', kind: 'movie', title: 'Bittersweet' }];
  const late = new Promise(resolve => at.localize(list, resolve).then(() => { assert.equal(list[0].title, 'Bittersweet'); release(); }));
  const changed = await late;
  assert.equal(changed.length, 1);
  assert.equal(list[0].title, 'عسل إسود');
});

test('cards: titles tracked together are looked up in one request and renamed when it answers', async () => {
  const { at, reads } = load(world());
  const a = { id: 'tt2210441', kind: 'movie', title: 'Bittersweet' }, b = { id: 'tt0372784', kind: 'movie', title: 'Batman Begins' };
  const renamed = await new Promise(resolve => { at.track(a, resolve); at.track(b, resolve); at.track({ id: 5, kind: 'anime', title: 'Frieren' }, resolve); });
  assert.deepEqual(Array.from(renamed, x => x.title), ['عسل إسود']);
  assert.equal(reads.length, 1);
  const c = { id: 'tt2210441', kind: 'movie', title: 'Bittersweet' };
  at.track(c);
  assert.equal(c.title, 'عسل إسود', 'a known name is applied at once');
});

test('a search typed in Arabic finds titles by their Arabic names, with one Wikidata search for movies and series', async () => {
  const { at, reads } = load(world());
  assert.deepEqual(Array.from(await at.search('Bittersweet', 'movie')), []);
  assert.equal(reads.length, 0, 'Latin letters stay with the usual catalogue search');
  const found = await at.search('عسل "اسود', 'movie');
  assert.match(reads[0], /api\.php\?.*srsearch=عسل اسود haswbstatement:P31=Q11424\|/, 'a quote cannot reach the query');
  assert.deepEqual(Array.from(found, a => [a.id, a.kind, a.title]), [['tt2210441', 'movie', 'عسل إسود'], ['tt0372784', 'movie', 'Batman Begins']],
    'Egyptian work: Arabic name; foreign work: English name; an item that is not a film or series is left out');
  assert.ok(found[0].synonyms.indexOf('Bittersweet') >= 0);
  assert.ok(found[1].synonyms.indexOf('بداية باتمان') >= 0, 'the Arabic name still ranks the foreign work');
  assert.equal(found[0].cover, META['movie/tt2210441'].poster);
  const before = wikidata(reads).length;
  assert.deepEqual(Array.from(await at.search('عسل اسود', 'tv')), []);
  assert.equal(wikidata(reads).length, before, 'the series search reuses the movie search\'s answer');
});

test('an Egyptian series Wikidata does not link to IMDb is found on Cinemeta by its English name and year', async () => {
  const { at } = load(world());
  const found = await at.search('فخر الدلتا', 'tv');
  assert.deepEqual(Array.from(found, a => [a.id, a.title]), [['tt39676651', 'فخر الدلتا']], 'the 1995 series of the same name is not mixed up with it');
  assert.ok(found[0].synonyms.indexOf('Fakhr El Dilta') >= 0);
});

test('Wikidata\'s API refuses (too many requests): the query service runs the search', async () => {
  const { at, reads } = load(world({ apiDown: true }));
  const found = await at.search('فخر الدلتا', 'tv');
  assert.deepEqual(Array.from(found, a => a.title), ['فخر الدلتا']);
  assert.ok(reads.some(u => /mwapi:srsearch "فخر الدلتا haswbstatement:P31=/.test(u)));
  const apiCalls = reads.filter(u => /api\.php/.test(u)).length;
  await at.search('عسل اسود', 'movie');
  assert.equal(reads.filter(u => /api\.php/.test(u)).length, apiCalls, 'the API is left alone for a minute');
});

test('the query service down: Wikidata\'s API answers, for Egyptian works only', async () => {
  const { at, reads } = load(world({ sparqlDown: true }));
  const found = await at.search('عسل اسود', 'movie');
  assert.deepEqual(Array.from(found, a => a.title), ['عسل إسود']);
  assert.ok(reads.some(u => /srsearch=عسل اسود haswbstatement:P495=Q79\|P364=Q29919 haswbstatement:P31=/.test(u)));
  const list = [{ id: 'tt0102223', kind: 'movie', title: 'Kit Kat' }, { id: 'tt0372784', kind: 'movie', title: 'Batman Begins' }];
  await at.localize(list);
  assert.deepEqual(list.map(a => a.title), ['الكيت كات', 'Batman Begins']);
  assert.ok(reads.some(u => /srsearch=haswbstatement:P345=tt0102223\|P345=tt0372784 haswbstatement:P495=Q79/.test(u)));
});

test('the title page: a title Wikidata does not link is matched by name when Cinemeta says it is Egyptian', async () => {
  const { at, reads, store } = load(world());
  const list = [{ id: 'tt39676651', kind: 'tv', title: 'Fakhr El Dilta', year: 2026 }, { id: 'tt0903747', kind: 'tv', title: 'Breaking Bad' }];
  await at.localize(list, null, 2);
  assert.deepEqual(list.map(a => a.title), ['فخر الدلتا', 'Breaking Bad']);
  const searches = reads.filter(u => /srsearch=/.test(u));
  assert.equal(searches.length, 1, 'only the Egyptian title is searched for');
  assert.match(searches[0], /srsearch=fakhr OR dilta haswbstatement:P495=Q79\|P364=Q29919/);
  const n = reads.length, again = [{ id: 'tt0903747', kind: 'tv', title: 'Breaking Bad' }];
  await at.localize(again, null, 2);
  assert.equal(reads.length, n, 'a title already matched (or not Egyptian) is not looked up again');
  assert.equal(JSON.parse(store.popcorn_ar_titles2).tt39676651.t, 'فخر الدلتا');
});

test('search ranking ignores alef forms, diacritics and ta marbuta', () => {
  const main = fs.readFileSync(path.join(pub, 'main.js'), 'utf8');
  const start = main.indexOf('  function searchText(s) {'), source = main.slice(start, main.indexOf('\n  }\n', start) + 4);
  const searchText = vm.runInNewContext('(function(){' + source + 'return searchText;})()');
  assert.equal(searchText('عسل إسود'), searchText('عسل اسود'));
  assert.equal(searchText('مَدْرَسَة'), searchText('مدرسه'));
  assert.equal(searchText('The Blue Elephant: 2'), 'the blue elephant 2');
});
