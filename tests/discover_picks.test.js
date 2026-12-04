const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const main = fs.readFileSync(path.join(__dirname, '../public/main.js'), 'utf8');
const src = main.slice(main.indexOf('  var catalogues ='), main.indexOf('  function renderLocalPicks('));
const title = (id, kind, genres, score = 80) => ({ id, kind, title: String(id), genres, score });
const shelf = (name, items) => ({ title: name, items });
function fixture(cache, hidden = []) {
  const s = { window: {}, state: { cache }, GENRES: ['Action', 'Comedy', 'Sci-Fi'], catOn: t => !hidden.includes(t),
    keyOf: a => (a.kind === 'tv' ? 't' : a.kind === 'movie' ? 'm' : 'a') + ':' + a.id,
    isVid: a => a && (a.kind === 'movie' || a.kind === 'tv') };
  vm.createContext(s); vm.runInContext(src, s); return s;
}
test('includes later shelves, merges duplicate genres, separates kinds and respects disabled catalogues', () => {
  const same = title('x', 'anime', []), movie = title('x', 'movie', ['Science Fiction']);
  const s = fixture({ anime:{rows:[shelf('Popular',[same]),shelf('Action',[same])]}, movies:{rows:[shelf('Comedy',[movie])]},
    tv:{rows:[shelf('Drama',[title('h','tv',['Drama'])])] } }, ['tv']);
  const e = s.catalogueTitles();
  assert.deepEqual(Array.from(e, v=>v.key), ['a:x','m:x']);
  assert.deepEqual(Array.from(e[0].genres), ['action']);
  assert.deepEqual(Array.from(e[1].genres), ['sci-fi','comedy']);
});
test('saved progress, library statuses and history seed genre interests; dropped and known titles stay out', () => {
  const watched = title(1,'anime',['Action']), planned = title(2,'movie',['Drama']), prior = title(3,'tv',['Comedy']), dropped = title(4,'tv',['Horror']);
  const s = fixture({ anime:{rows:[shelf('Popular',[watched,title(5,'anime',['Action']),title(6,'anime',['Drama']),title(7,'anime',['Horror'])])]},
    movies:{rows:[shelf('Popular',[planned,title(8,'movie',['Comedy'])])]}, tv:{rows:[shelf('Some',[prior,dropped,title(9,'tv',['Action'])])] } });
  const result = s.localPicks(s.catalogueTitles(), { a:{ anime:watched,time:550,dur:600 }, d:{ anime:dropped,time:600,dur:600 } },
    [Object.assign({},planned,{st:'planning'}),Object.assign({},dropped,{st:'dropped'})], [{anime:prior},{anime:prior},{anime:dropped}]);
  assert.equal(result.title, 'Recommended for you');
  assert.deepEqual(Array.from(result.items, a=>a.id),[5,8,9,6]);
});
test('cold start mixes titles from available types, limits rendering and works when a catalogue fails', () => {
  const rows = kind => [shelf('Action',Array.from({length:60},(_,i)=>title(i+1,kind,['Action'])))];
  const s = fixture({anime:{rows:rows('anime')},movies:{rows:rows('movie')}});
  const entries = s.catalogueTitles(), picks = s.localPicks(entries,{},[],[]);
  assert.equal(picks.title, 'Popular across collections'); assert.equal(picks.items.length,14);
  assert.deepEqual(Array.from(picks.items.slice(0,4), a=>a.kind),['anime','movie','anime','movie']);
  assert.equal(s.mixedTitles(entries,48,16).length,32);
});
test('two views share an in-flight catalogue query, and a failed empty response is retryable', async () => {
  const s = fixture({}); let calls=0, finish;
  s.api = () => { calls++; return new Promise(r=>{finish=r;}); };
  const one=s.requestCatalogue(s.catalogues[0]), two=s.requestCatalogue(s.catalogues[0]);
  assert.equal(one,two); assert.equal(calls,1);
  finish({rows:[]}); await assert.rejects(one);
  const retry=s.requestCatalogue(s.catalogues[0]);
  finish({rows:[shelf('Action',[title(1,'anime',['Action'])])]}); await retry;
  assert.equal(calls,2); assert.equal((await s.requestCatalogue(s.catalogues[0])).rows.length,1); assert.equal(calls,2);
});

test('collection artwork falls back to a poster and retains a resolved image across catalogue updates', () => {
  const js = main.slice(main.indexOf('  function libraryArtwork('), main.indexOf('  function closeBrowseGenre('));
  const s = { tname: a => a.title };
  vm.createContext(s); vm.runInContext(js, s);
  const image = {}, credits = [], titles = [{ a: { title: 'From the catalogue', banner: '/broken', cover: '/poster' } }];
  s.libraryArtwork(image, titles, item => credits.push(item.title));
  assert.equal(image.src, '/broken');
  image.onerror(); assert.equal(image.src, '/poster');
  image.onload(); assert.equal(image.className, 'art-ready');
  s.libraryArtwork(image, [{ a: { banner: '/late' } }]);
  assert.equal(image.src, '/poster'); assert.deepEqual(credits, ['From the catalogue']);
  const empty = {}; s.libraryArtwork(empty, titles); empty.onerror(); empty.onerror();
  assert.notEqual(empty.className, 'art-ready'); assert.equal(empty.__artLoading, false);
});

test('rotating artwork is taken from the popular shelf of the requested collection and avoids its last successfully shown title', () => {
  const js = main.slice(main.indexOf('  function popularArtworkChoices('), main.indexOf('  function libraryArtwork('));
  const titles = [
    Object.assign(title(1,'anime',[]), { banner:'a' }),
    Object.assign(title(2,'anime',[]), { cover:'b' }),
    Object.assign(title(3,'anime',[]), { banner:'c' }),
  ];
  const s = fixture({anime:{rows:[shelf('Drama',[Object.assign(title(4,'anime',[]),{banner:'genre-only'})]),shelf('Trending Now',titles)]},
    movies:{rows:[shelf('Popular This Week',[Object.assign(title(8,'movie',[]),{banner:'m'})])]}});
  const saved={};s.store={get:(k,d)=>saved[k]||d,set:(k,v)=>{saved[k]=v;}};
  vm.runInContext(js,s);s.rememberArtwork('anime',titles[0]);
  assert.deepEqual(Array.from(s.popularArtworkChoices('anime','anime'), x=>x.a.id).sort(),[2,3]);
  s.rememberArtwork('settings',titles[2]);
  assert.deepEqual(Array.from(s.popularArtworkChoices('settings'), x=>x.a.id).sort(),[1,2,8]);
  assert.deepEqual(Array.from(s.popularArtworkChoices('movie-only','movies'), x=>x.a.id),[8]);
});

test('a late native season enriches the existing Home card and keeps the feature film and unrelated series separate', () => {
  const s = fixture({});
  s.state.tab = 'discover';
  s.window.PopcornAnimeSeries = require('../public/anime-series.js').PopcornAnimeSeries;
  s.ext = Object.assign;
  s.$ = () => ({ querySelectorAll: () => [] });
  const tv = { id:'tt7441658', kind:'tv', title:'Black Clover', cover:'tv' };
  const season = { id:195604, kind:'anime', format:'TV', title:'Black Clover Season 2', cover:'season' };
  const film = { id:131680, kind:'anime', format:'MOVIE', title:'Black Clover: Sword of the Wizard King', cover:'film' };
  const unrelated = { id:'tt0000123', kind:'tv', title:'Black Clover', cover:'another' };
  const first = s.homeSeriesRow([tv],14);
  assert.equal(first[0].kind,'tv');
  const late = s.homeSeriesRow([season,film,unrelated],14);
  assert.deepEqual(Array.from(late, a=>a.id),[131680,'tt0000123']);
  assert.equal(first[0].id,97940);
  assert.deepEqual(Array.from(first[0].seriesParts,p=>p.id),[97940,195604]);
  assert.doesNotThrow(()=>JSON.stringify(first[0]));
  assert.equal(tv.kind,'tv');
});

test('ordinary ungrouped anime can render on Home with the shipped season-discovery API', async () => {
  const s = fixture({});
  s.state.tab = 'discover'; s.ext = Object.assign;
  s.window.PopcornAnimeSeries = require('../public/anime-series.js').PopcornAnimeSeries;
  let scheduled;
  s.setTimeout = fn => { scheduled = fn; return 1; };
  const a = { id:777111, kind:'anime', format:'TV', title:'Independent show', cover:'poster' };
  assert.equal(s.homeSeriesRow([a],14)[0].id, a.id);
  scheduled(); await new Promise(r => setImmediate(r));
});
