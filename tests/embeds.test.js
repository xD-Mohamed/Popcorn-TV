'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const movies = require('../lib/movies');

const RETIRED = ['vidfast', 'vidcore', 'vidzee', 'vidrock', '111movies', 'cinemaos', 'embedsu', 'vidsrcto', 'vidsrcme', 'vidsrccc'];

test('only active hosted servers produce movie and TV URLs; retired picks fall back without probing them', async () => {
  const real = global.fetch;
  global.fetch = () => Promise.resolve(new Response(JSON.stringify({ meta: { moviedb_id: 550 } }), { status: 200, headers: { 'content-type': 'application/json' } }));
  try {
    const m = await movies.sources({ id: 'tt0137523', title: 'x' });
    const by = Object.fromEntries(m.embeds.map(e => [e.key, e.url]));
    assert.strictEqual(by['2embed'], 'https://www.2embed.cc/embed/550');
    assert.strictEqual(by.superembed, 'https://multiembed.mov/?video_id=tt0137523');
    assert.strictEqual(by.bingeapi, 'https://bingeapi.st/embed/movie/550');
    assert.strictEqual(by.vidsrcmov, 'https://vidsrc.mov/embed/movie/550');
    for (const gone of RETIRED) assert.ok(!(gone in by), gone + ' was removed');
    assert.strictEqual(by.nontongo, 'https://nontongo.win/embed/movie/550');
    assert.strictEqual(by.rive, 'https://www.rivestream.app/embed?type=movie&id=550');
    assert.strictEqual(by.vidsrcsu, 'https://vidsrc.su/movie/550');
    const keys = m.embeds.map(e => e.key);
    assert.strictEqual(keys[0], 'bingeapi', 'Helios leads Auto');
    assert.ok(keys.indexOf('videasy') < keys.indexOf('2embed') && keys.indexOf('2embed') < keys.indexOf('vidsrcmov') && !keys.includes('vidlink'), keys.join());
    const t = await movies.sources({ id: 'tt0944947', type: 'series', s: '2', e: '3', title: 'x' });
    const tv = Object.fromEntries(t.embeds.map(e => [e.key, e.url]));
    assert.strictEqual(tv['2embed'], 'https://www.2embed.cc/embedtv/550&s=2&e=3');
    assert.strictEqual(tv.superembed, 'https://multiembed.mov/?video_id=tt0944947&s=2&e=3');
    assert.strictEqual(tv.bingeapi, 'https://bingeapi.st/embed/tv/550/2/3');
    assert.strictEqual(t.embeds[0].key, 'bingeapi');
    assert.strictEqual(tv.vidsrcmov, 'https://vidsrc.mov/embed/tv/550/2/3');
    for (const gone of RETIRED) assert.ok(!(gone in tv), gone + ' was removed from TV');
    assert.strictEqual(tv.nontongo, 'https://nontongo.win/embed/tv/550/2/3');
    assert.strictEqual(tv.rive, 'https://www.rivestream.app/embed?type=tv&id=550&season=2&episode=3');
    assert.strictEqual(tv.vidsrcsu, 'https://vidsrc.su/tv/550/2/3');
    const pick = await movies.sources({ id: 'tt0137523', title: 'x', via: 'vidsrcmov' });
    assert.strictEqual(pick.embeds[0].key, 'vidsrcmov', 'a picked server goes first');
    const retired = await movies.sources({ id: 'tt0137523', title: 'x', via: 'cinemaos' });
    assert.deepStrictEqual(retired.embeds.map(e=>e.key), keys);
  } finally { global.fetch = real; }
});

test('hosted movie players have no popup or top-navigation permission', () => {
  const main = fs.readFileSync(path.join(__dirname, '../public/main.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const frame = html.match(/<iframe id="embedFrame"[^>]*>/)[0];
  assert.match(frame, /sandbox="allow-scripts allow-same-origin allow-presentation"/);
  assert.match(frame, /referrerpolicy="no-referrer"/);
  assert.doesNotMatch(main, /f\.removeAttribute\('sandbox'\)/);
  assert.doesNotMatch(frame, /allow-top-navigation|allow-popups/);
});

test('the iframe startup watchdog is cleared on close', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'public/main.js'), 'utf8');
  const close = main.slice(main.indexOf('  function hideEmbed('), main.indexOf('  function clearTracks('));
  assert.match(close, /clearTimeout\(state\.embedDog\)/);
});

test('Servers: codenames with the real source in small text on the right; removed and added players', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'public/main.js'), 'utf8');
  const list = /var SERVERS = \[([\s\S]*?)\];\r?\n  var MOVIE_SOURCES/.exec(main)[1], rows = [...list.matchAll(/\['([^']+)', '([^']+)', '([^']+)'\]/g)].map(m => [m[1], m[2], m[3]]);
  const keys = rows.map(r => r[0]), names = rows.map(r => r[1]);
  assert.deepStrictEqual(rows.slice(0, 3).map(r => r.slice(0, 2)), [['bingeapi', 'Helios'], ['cinesrc', 'Nebula'], ['videasy', 'Quasar']]);
  assert.strictEqual(new Set(names).size, names.length, 'every server has its own codename'); assert.ok(names.every(n => /^[A-Z][a-z]+$/.test(n)));
  assert.ok(rows.every(r => r[2].length > 2), 'the real source is the small text on the right'); assert.ok(!rows.some(r => /nebula|pulsar/i.test(r[2])));
  for (const k of ['vidsrcmov', 'vidsrcsu']) assert.ok(keys.includes(k), k); for (const k of RETIRED) assert.ok(!keys.includes(k), k + ' removed');
  assert.ok(!/vidsrc\.(to|me|cc|sh)/.test(main.replace(/\/\/.*$/gm, '')), 'no old VidSrc domain is referenced');
  assert.match(main, /label: 'Server', opts: MOVIE_SOURCES/); assert.match(main, /label: movie \? 'Server' : 'Source'/); assert.match(main, /srvName\(state\.embedName\) \+ ' did not play/);
  assert.match(main, /MOVIE_SOURCES\.some\(function \(row\) \{ return row\[0\] === savedMovieSource;/, 'restore saved choices from the active menu only');
});

test('Player upgrade: cross-browser fullscreen, Safari native HLS, mute / speed / picture-in-picture / AirPlay, wheel volume, seek tooltip, D-pad control of the buttons', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'public/main.js'), 'utf8'), html = fs.readFileSync(path.join(__dirname, '..', 'public/index.html'), 'utf8'), css = fs.readFileSync(path.join(__dirname, '..', 'public/styles.css'), 'utf8');
  for (const need of ['webkitRequestFullscreen', 'webkitExitFullscreen', 'webkitFullscreenElement', 'webkitEnterFullscreen', 'webkitSetPresentationMode', 'webkitShowPlaybackTargetPicker', "application/vnd.apple.mpegurl", 'IS_SAFARI']) assert.ok(main.includes(need), need);
  for (const act of ['mute', 'speed', 'pip', 'airplay']) assert.ok(!html.includes('data-act="' + act + '"') && main.includes(act + ':'), act + ' remains outside the transport overlay');
  assert.match(main, /addEventListener\('wheel'/); assert.match(html, /id="seekTip"/); assert.match(main, /if \(state\.hudIdx >= 0 && hudFocusKey\(k\)\) return;/); assert.match(main, /else if \(k === KEY\.DOWN\) hudFocusEnter\(\);/);
  assert.match(css, /\.pbtn\.hf\{/); assert.match(main, /if \(paused\) return;[\s\S]{0,210}hud\(false\)/, 'ordinary controls fade during playback and stay visible on pause');
  for (const k of ['k === 74', 'k === 76', 'k === 188', 'k === 190', 'k === 84']) assert.ok(main.includes(k), k);
});

test('Subtitle layers (beta): the front layer (AniUltimatium\'s) can be removed in hosted players; saved; off by default', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'public/main.js'), 'utf8');
  assert.match(main, /label: 'Subtitle layers \(beta\)'/); assert.match(main, /store\.get\('ea_ovl_off', false\) === true/); assert.match(main, /store\.set\('ea_ovl_off', state\.hideOv\)/);
  assert.match(main, /\|\| hideOverlay\(\)\) \{ if \(box\.textContent\) box\.textContent = ''; return; \}/, 'the overlay is cleared and not drawn while removed');
  assert.match(main, /function menuRows\(\) \{[\s\S]{0,120}var rows = menuRows0\(\);[\s\S]{0,260}rows\.splice\(at, 0, layerRow\(\)\)/, 'the row is in the hosted-player menu, after Subtitles');
});
