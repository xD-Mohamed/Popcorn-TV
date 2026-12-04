const test = require('node:test');
const assert = require('node:assert/strict');
const { PopcornAnimeSeries: series } = require('../public/anime-series.js');

function anime(id, title, format = 'TV') { return { id, title, kind: 'anime', format }; }
function media(id, title, format = 'TV') { return { id, title: { english: title, romaji: title }, type: 'ANIME', format }; }
function relation(a, kind, b) { return { ...a, relations: { edges: [{ relationType: kind, node: b }] } }; }

test('Black Clover groups the directly related releases, keeps original playback IDs and preserves other works', () => {
  const base = anime(97940, 'Black Clover');
  const sequel = anime(195604, 'Black Clover Season 2');
  const film = anime(131680, 'Black Clover: Sword of the Wizard King', 'MOVIE');
  const ova = anime(87528, 'Black Clover: Jump Festa 2016 Special', 'SPECIAL');
  const remake = anime(887766, 'Black Clover');
  const imdb = { id: 'tt7441658', title: 'Black Clover', kind: 'tv' };
  const other = { id: 'tt1111111', title: 'Black Clover', kind: 'tv' };
  const out = series.collapse([imdb, sequel, film, base, ova, remake, other]);
  assert.deepEqual(out.map(x => x.id), [97940, 131680, 87528, 887766, 'tt1111111']);
  assert.deepEqual(out[0].seriesParts.map(x => x.id), [97940, 195604]);
  assert.equal(series.collapse([imdb])[0], imdb);
  assert.deepEqual(series.parts(imdb), []);
  assert.deepEqual(series.collapse([out[0], sequel])[0].seriesParts.map(x => x.id), [97940, 195604]);
  assert.doesNotThrow(() => JSON.stringify(out));
});

test('numeric titles alone never merge; direct TV chronology must corroborate them', () => {
  const first = media(810001, 'A Series');
  const second = media(810002, 'A Series 2nd Season');
  assert.equal(series.collapse([anime(first.id,'A Series'),anime(second.id,'A Series Season 2')]).length, 2);
  assert.equal(series.register([relation(first,'SIDE_STORY',second)]), false);
  assert.equal(series.register([relation(first,'SEQUEL',media(810004,'A Different Series Season 2'))]), false);
  assert.equal(series.register([relation(first,'SEQUEL',media(810005,'A Series Season 2','OVA'))]), false);
  assert.equal(series.register([relation(first,'SEQUEL',second)]), true);
  const pair = series.parts(anime(second.id, 'A Series 2nd Season'));
  assert.deepEqual(pair.map(x => x.id), [first.id, second.id]);
  assert.equal(series.key(anime(810006,'A Series')), '');
});
