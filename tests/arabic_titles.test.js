const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const pub = path.resolve(__dirname, '../public');

// Wikidata rows as the SPARQL endpoint returns them
const row = (imdb, ar, codes, countries) => ({ imdb: { value: imdb }, ar: ar ? { value: ar } : undefined, codes: { value: codes || '' }, countries: { value: countries || '' } });
const ROWS = [row('tt2210441', 'عسل إسود', 'ara', 'EG'), row('tt0372784', 'بداية باتمان', 'eng', 'US GB'), row('tt0102223', 'الكيت كات', '', 'EG')];
const META = {
  'movie/tt2210441': { imdb_id: 'tt2210441', name: 'Bittersweet', releaseInfo: '2010', poster: 'https://images.metahub.space/poster/small/tt2210441/img' },
  'movie/tt0372784': { imdb_id: 'tt0372784', name: 'Batman Begins', releaseInfo: '2005', poster: 'https://images.metahub.space/poster/small/tt0372784/img' },
};

function load(answer) {
  const reads = [], store = {};
  const win = {
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    fetch: async url => { reads.push(url); return answer(url); },
  };
  const ctx = { window: win, setTimeout, clearTimeout, Promise, JSON, Date };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(pub, 'arabic-titles.js'), 'utf8'), ctx);
  return { at: win.PopcornArabicTitles, reads, store };
}
const ok = body => ({ ok: true, json: async () => body });
function wikidataAndCinemeta(url) {
  if (url.indexOf('query.wikidata.org') >= 0) return ok({ results: { bindings: ROWS } });
  const m = /meta\/(movie|series)\/(tt\d+)\.json/.exec(url);
  return ok({ meta: m ? META[m[1] + '/' + m[2]] || null : null });
}

test('a work in Arabic shows its Arabic name; a foreign one keeps its English name', async () => {
  const { at, reads, store } = load(wikidataAndCinemeta);
  const list = [{ id: 'tt2210441', kind: 'movie', title: 'Bittersweet', titleRomaji: 'Bittersweet', synonyms: [] },
    { id: 'tt0372784', kind: 'movie', title: 'Batman Begins', synonyms: [] }, { id: 'tt0102223', kind: 'movie', title: 'Kit Kat' }, { id: 21, kind: 'anime', title: 'Frieren' }];
  await at.localize(list);
  assert.equal(list[0].title, 'عسل إسود');
  assert.equal(list[0].titleRomaji, 'عسل إسود');
  assert.deepEqual(Array.from(list[0].synonyms), ['Bittersweet']);
  assert.equal(list[1].title, 'Batman Begins');
  assert.equal(list[2].title, 'الكيت كات', 'no original language on Wikidata: an Egyptian work counts as Arabic');
  assert.equal(list[3].title, 'Frieren');
  assert.equal(reads.length, 1);
  assert.match(decodeURIComponent(reads[0]), /"tt2210441" "tt0372784" "tt0102223"/);
  assert.ok(JSON.parse(store.popcorn_ar_titles).tt2210441.t, 'remembered on the device');

  const again = [{ id: 'tt2210441', kind: 'movie', title: 'Bittersweet' }];
  await at.localize(again);
  assert.equal(again[0].title, 'عسل إسود');
  assert.equal(reads.length, 1, 'a known title needs no request');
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
  const { at } = load(url => url.indexOf('wikidata') >= 0 ? new Promise(r => { release = () => r(ok({ results: { bindings: ROWS } })); }) : wikidataAndCinemeta(url));
  const list = [{ id: 'tt2210441', kind: 'movie', title: 'Bittersweet' }];
  const late = new Promise(resolve => at.localize(list, resolve).then(() => { assert.equal(list[0].title, 'Bittersweet'); release(); }));
  const changed = await late;
  assert.equal(changed.length, 1);
  assert.equal(list[0].title, 'عسل إسود');
});

test('a search typed in Arabic finds titles by their Arabic names', async () => {
  const { at, reads } = load(wikidataAndCinemeta);
  assert.deepEqual(Array.from(await at.search('Bittersweet', 'movie')), []);
  assert.equal(reads.length, 0, 'Latin letters stay with the usual catalogue search');
  const found = await at.search('عسل "اسود', 'movie');
  const query = decodeURIComponent(reads[0]);
  assert.match(query, /mwapi:srsearch "عسل اسود haswbstatement:P345"/, 'a quote cannot end the query string');
  assert.match(query, /wd:Q11424/);
  assert.deepEqual(Array.from(found, a => [a.id, a.kind, a.title]), [['tt2210441', 'movie', 'عسل إسود'], ['tt0372784', 'movie', 'Batman Begins']],
    'Arabic work: Arabic name; foreign work: English name; a title Cinemeta does not know is left out');
  assert.ok(found[1].synonyms.indexOf('بداية باتمان') >= 0, 'the Arabic name still ranks the foreign work');
  assert.equal(found[0].cover, META['movie/tt2210441'].poster);
  await at.search('الاختيار', 'tv');
  assert.match(decodeURIComponent(reads[reads.length - 4]), /wd:Q5398426/);
});

test('search ranking ignores alef forms, diacritics and ta marbuta', () => {
  const main = fs.readFileSync(path.join(pub, 'main.js'), 'utf8');
  const start = main.indexOf('  function searchText(s) {'), source = main.slice(start, main.indexOf('\n  }\n', start) + 4);
  const searchText = vm.runInNewContext('(function(){' + source + 'return searchText;})()');
  assert.equal(searchText('عسل إسود'), searchText('عسل اسود'));
  assert.equal(searchText('مَدْرَسَة'), searchText('مدرسه'));
  assert.equal(searchText('The Blue Elephant: 2'), 'the blue elephant 2');
});
