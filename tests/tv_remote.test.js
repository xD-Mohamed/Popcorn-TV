'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '..', 'public', name), 'utf8');

function remote() {
  const main = source('main.js');
  const video = { paused: false, currentTime: 40, duration: 120,
    play() { this.paused = false; }, pause() { this.paused = true; } };
  const state = { hudIdx: -1 }, selections = [];
  const ctx = vm.createContext({ video, state, hud() {}, toast() {}, isBackKey: k => k === 10009,
    menuKey: k => selections.push(k), backMenu() { state.menuOpen = false; } });
  vm.runInContext(main.match(/var KEY = \{[^}]+\}/)[0], ctx);
  for (const name of ['seekToTime', 'seek', 'transportKey', 'handlePlaybackKey']) {
    const start = main.indexOf('  function ' + name + '(');
    const end = main.indexOf('\n  }', start);
    vm.runInContext(main.slice(start, end + 4), ctx);
  }
  const press = (keyCode, repeat = false) => ctx.handlePlaybackKey({ keyCode, repeat, preventDefault() {} });
  return { press, video, state, selections, key: ctx.KEY };
}

test('TV arrows seek ten seconds and clamp at both ends. Held OK toggles only once.', () => {
  const { press, video, key } = remote();
  press(key.RIGHT); assert.equal(video.currentTime, 50);
  press(key.LEFT); press(key.LEFT, true); assert.equal(video.currentTime, 30);
  video.currentTime = 5; press(key.LEFT); assert.equal(video.currentTime, 0);
  video.currentTime = 117; press(key.RIGHT); assert.equal(video.currentTime, 120);
  press(key.ENTER); assert.equal(video.paused, true);
  press(key.ENTER, true); assert.equal(video.paused, true);
  press(key.ENTER); assert.equal(video.paused, false);
});

test('HUD has one centered transport, only Settings and Next in the upper right, and a progress-only footer', () => {
  const html = source('index.html'), css = source('tv-controls.css');
  const hud = html.slice(html.indexOf('id="phud"'), html.indexOf('</section>', html.indexOf('id="phud"')));
  assert.deepEqual(Array.from(hud.matchAll(/data-act="([^"]+)"/g), x => x[1]), ['back','menu','next','toggle']);
  const corner = hud.match(/id="pTopActions">([\s\S]*?)<\/div>/)[1];
  assert.deepEqual(Array.from(corner.matchAll(/data-act="([^"]+)"/g), x => x[1]), ['menu','next']);
  assert.match(hud, /id="pMainToggle"[^>]+data-act="toggle"/);
  assert.match(css, /#phud #pMainToggle\s*\{\s*position:\s*absolute;\s*top:\s*50%;\s*left:\s*50%/);
  const bottom = hud.split('class="pbottom"')[1];
  assert.doesNotMatch(bottom, /<button/); assert.match(bottom, /id="seek"/); assert.match(bottom, /id="pTime"/);
});

test('Next is offered only for a published successor, including across TV season boundaries', () => {
  const main = source('main.js'), next = vm.runInNewContext('(' + main.match(/function nextPlayableEpisode\([^)]*\) \{[\s\S]*?\r?\n  \}/)[0] + ')', {
    isTv: a => a.kind === 'tv', tvSeasons: a => a.seasons
  });
  assert.equal(next({ kind: 'movie', episodes: 3 }, 1), 0);
  assert.equal(next({ format: 'MOVIE', episodes: 3 }, 1), 0);
  assert.equal(next({ episodes: 4 }, 3), 4);
  assert.equal(next({ episodes: 4 }, 4), 0);
  const airing = { status: 'RELEASING', episodes: 12, next: { ep: 3, at: Date.now() / 1000 + 86400 } };
  assert.equal(next(airing, 1), 2); assert.equal(next(airing, 2), 0);
  assert.equal(next({ kind: 'tv' }, 1001), 0, 'unknown metadata cannot fabricate another episode');
  const show = { kind: 'tv', seasons: [{ s: 1, eps: [{e: 1}, {e: 3}] }, { s: 2, eps: [{e: 1}, {e: 2, aired: '2999-01-01'}] }] };
  assert.equal(next(show, 1001), 1003); assert.equal(next(show, 1003), 2001);
  assert.equal(next(show, 2001), 0); assert.equal(next(show, 9999), 0);
});

test('a completed anime season advances only to its verified, already-aired direct sequel', () => {
  const main = source('main.js'), a = {kind:'anime',format:'TV',id:12,episodes:10,status:'FINISHED'};
  let sequel = {id:13,kind:'anime',format:'TV',status:'RELEASING',airedEpisodes:1};
  const series = {nextPart:()=>sequel}, ctx = {window:{PopcornAnimeSeries:series},PopcornAnimeSeries:series,
    nextPlayableEpisode:()=>0, scheduledCount:()=>0};
  const target = vm.runInNewContext('(' + main.match(/function nextEpisodeTarget\([^)]*\) \{[\s\S]*?\r?\n  \}/)[0] + ')',ctx);
  assert.equal(target(a,10).title.id,13); assert.equal(target(a,10).ep,1);
  assert.equal(target(a,9),null);
  sequel.airedEpisodes = 0; assert.equal(target(a,10),null);
  sequel.status = 'NOT_YET_RELEASED'; assert.equal(target(a,10),null);
  sequel = null; assert.equal(target(a,10),null);
});

test('left and right still seek on the centered control; Up then Right reaches Next', () => {
  const controls = ['back', 'menu', 'next', 'toggle'].map(action => ({ getAttribute: () => action }));
  const state = { hudIdx: 3, view: 'player' }, actions = [];
  const key = { UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39, ENTER: 13 };
  const handle = vm.runInNewContext('(' + source('main.js').match(/function hudFocusKey\([^)]*\) \{[\s\S]*?\r?\n  \}/)[0] + ')', {
    hudBtns: () => controls, KEY: key, state, isBackKey: () => false, hudPaint() {}, hud() {},
    seek: delta => actions.push(delta), playerAct: action => actions.push(action)
  });
  handle(key.LEFT); handle(key.RIGHT); handle(key.ENTER);
  handle(key.UP); handle(key.RIGHT); handle(key.ENTER);
  assert.deepEqual(actions, [-10, 10, 'toggle', 'next']);
});

test('menu arrows change options while dedicated playback keys keep their media meaning', () => {
  const { press, video, state, selections, key } = remote(); state.menuOpen = true;
  press(key.RIGHT); press(key.LEFT); assert.deepEqual(selections, [key.RIGHT, key.LEFT]);
  assert.equal(video.currentTime, 40);
  press(key.PAUSE); press(key.PAUSE); assert.equal(video.paused, true);
  press(key.PLAY); press(key.PLAY); assert.equal(video.paused, false);
  press(key.PLAYPAUSE); press(key.PLAYPAUSE, true); assert.equal(video.paused, true);
  press(key.FF); assert.equal(video.currentTime, 50);
  press(key.RW); assert.equal(video.currentTime, 40);
  press(key.BACK); assert.equal(state.menuOpen, false);
});

test('daily playback exposes audio and subtitles; quality and source changes stay under Advanced', () => {
  const main = source('main.js');
  const rows = ['audio', 'subs', 'quality', 'source'].map(key => ({ key }));
  const state = { anime: {}, menuPage: '' };
  const ctx = { state, menuRows0: () => rows.slice(), isVid: () => false, document: {}, video: {} };
  const menu = vm.runInNewContext('(' + main.match(/function menuRows\(\) \{[\s\S]*?\r?\n  \}/)[0] + ')', ctx);
  assert.deepEqual(Array.from(menu(), r => r.key), ['audio', 'subs', 'appearance', 'advanced']);
  state.menuPage = 'advanced';
  assert.deepEqual(Array.from(menu(), r => r.key), ['quality', 'source']);
});

function samsungPlayer() {
  const calls = [], events = [], seekCalls = [];
  class Media {}
  class Video extends Media {}
  const video = new Video(); video.dispatchEvent = e => events.push(e.type);
  const document = { getElementById: () => video, body: { className: '' }, documentElement: { className: '' },
    addEventListener() {}, createEvent: () => ({ initEvent(type) { this.type = type; } }) };
  let prepared, listener, time = 30000;
  const av = { open() {}, setDisplayMethod() {}, setDisplayRect() {}, setListener(l) { listener=l; }, stop() {}, close() {},
    prepareAsync(ok) { prepared = ok; }, getDuration: () => 120000, getCurrentTime: () => time, getCurrentStreamInfo: () => [],
    play() { calls.push('play'); }, pause() { calls.push('pause'); },
    seekTo(ms, ok, fail) { calls.push(ms); seekCalls.push({ ok() { time = ms; ok(); }, fail }); } };
  const ctx = { document, HTMLMediaElement: Media, HTMLVideoElement: Video, navigator: { userAgent: 'Tizen Chrome/56' },
    localStorage: { getItem: () => null }, setTimeout() {}, clearTimeout() {}, webapis: { avplay: av } };
  ctx.window = ctx;
  vm.runInNewContext(source('avp.js'), ctx);
  video.src = 'https://example.test/film.mp4';
  return { video, calls, events, seekCalls, prepare: () => prepared(), listener: () => listener };
}

test('Samsung queues repeated seeks and pause without overlapping AVPlay calls', () => {
  const { video, calls, seekCalls, prepare } = samsungPlayer();
  video.play(); prepare(); video.currentTime = 10;
  video.currentTime += 10; video.currentTime += 10;
  video.pause(); assert.deepEqual(calls, ['play', 10000]);
  seekCalls[0].ok(); assert.deepEqual(calls, ['play', 10000, 'pause', 30000]);
  seekCalls[1].ok(); assert.equal(video.currentTime, 30); assert.equal(video.paused, true);
  video.play(); video.play(); assert.deepEqual(calls, ['play', 10000, 'pause', 30000, 'play']);
});

test('Samsung can cancel pending autoplay and a rejected seek keeps the actual position', () => {
  const { video, calls, events, seekCalls, prepare } = samsungPlayer();
  video.play(); video.pause(); prepare(); assert.deepEqual(calls, []); assert.equal(video.paused, true);
  video.play(); video.currentTime = 30; seekCalls[0].ok();
  video.currentTime = 80; seekCalls[1].fail();
  assert.equal(video.currentTime, 30); assert.ok(events.includes('avseekerror'));
});

test('Samsung AVPlay completion belongs to one stream and fires once', () => {
  const {video,events,listener,prepare} = samsungPlayer(); video.play(); prepare();
  const old = listener(); old.onstreamcompleted(); old.onstreamcompleted();
  assert.equal(video.ended,true); assert.equal(events.filter(e=>e==='ended').length,1);
  video.src='https://example.test/next.mp4'; prepare(); old.onstreamcompleted();
  assert.equal(video.ended,false); assert.equal(events.filter(e=>e==='ended').length,1);
});
