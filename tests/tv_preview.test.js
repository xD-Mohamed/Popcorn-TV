'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '..', 'public', 'tv-preview.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
  let now = 0, sequence = 0; const jobs = new Map(), listeners = {}, decoded = [];
  function timer(fn, ms, repeating) { jobs.set(++sequence, { fn, ms, at: now + ms, repeating }); return sequence; }
  async function advance(ms) {
    const end = now + ms; await flush();
    while (true) {
      const pair = [...jobs].sort((a,b) => a[1].at - b[1].at)[0];
      if (!pair || pair[1].at > end) break;
      const [id, j] = pair; now = j.at; if (j.repeating) j.at += j.ms; else jobs.delete(id);
      j.fn(); await flush();
    }
    now = end;
  }
  function element() {
    return { attrs: {}, offsetWidth: 1280, parentNode: null, child: null,
      setAttribute(k,v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; },
      appendChild(v) { assert.equal(this.child, null, 'only one video attached'); this.child = v; v.parentNode = this; },
      removeChild(v) { assert.equal(this.child, v); this.child = null; v.parentNode = null; } };
  }
  const host = element(); host.parentNode = element();
  const ctx = {
    navigator: {}, AbortController, setTimeout: (f,n) => timer(f,n,false), setInterval: (f,n) => timer(f,n,true),
    clearInterval: id => jobs.delete(id), clearTimeout: id => jobs.delete(id), addEventListener() {},
    document: { hidden: false, addEventListener(k, f) { listeners[k] = f; }, createElement() {
      const v = Object.assign(element(), { duration: 1900, currentTime: 0, videoWidth: 1920, paused: true,
        canPlayType: () => 'probably', pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); }, load() {} });
      decoded.push(v); return v;
    } }
  };
  ctx.window = ctx; vm.runInNewContext(script, ctx);
  const calls = [], ended = [], a = { kind: 'movie', id: 'tt0100000', title: 'Fixture' };
  const context = { host, scope: 'detail', title: a, progress: null, current: () => true, animeCount: a => a.episodes || 0,
    seasons: () => null, source(title, ep, signal) { calls.push(['program',title.id,ep,signal]); return { url: 'https://media.example/movie.mp4', type: 'mp4' }; },
    trailer() { calls.push(['trailer']); return null; }, onDone: value => ended.push(value) };
  function frame() {
    const v = host.child; assert.ok(v); v.onloadedmetadata(); if (v.onseeked) v.onseeked();
    v.currentTime += .25; v.ontimeupdate(); return v;
  }
  return { ctx, host, calls, ended, context, decoded, advance, frame, listeners, start() { return ctx.PopcornPreview.start(context); } };
}

test('resume uses the exact timestamp with muted separate media, expires at 30 seconds and releases the decoder', async () => {
  const f = fixture(); f.context.progress = { ep: 1, time: 810, dur: 1900 }; assert.equal(f.start(), true);
  await f.advance(1099); assert.equal(f.calls.length, 0); await f.advance(1);
  assert.deepEqual(f.calls.map(c => c.slice(0,3)), [['program','tt0100000',1]]);
  const v = f.frame(); assert.equal(v.currentTime, 810.25); assert.equal(v.muted, true); assert.equal(v.volume, 0);
  assert.equal(f.host.attrs['data-preview-state'], 'playing'); await f.advance(29800);
  assert.equal(f.host.attrs['data-preview-state'], 'ending'); await f.advance(200);
  assert.equal(f.host.child, null); assert.equal(f.host.attrs['data-preview-state'], undefined);
  assert.deepEqual(f.ended, [true]); assert.equal(v.paused, true);
});

test('fresh titles prefer their native trailer and select a supported 1080p variant inside the preview budget', async () => {
  const f = fixture(); f.context.trailer = () => ({ qualities: [
    {url:'https://media.example/720.mp4', height:720}, {url:'https://media.example/2160.mp4', height:2160},
    {url:'https://media.example/oversize.mp4', height:1080, bitrate:8000000}, {url:'https://media.example/1080.mp4', height:1080, bitrate:4500000}
  ] });
  f.start(); await f.advance(1100); assert.equal(f.host.child.src, 'https://media.example/1080.mp4'); assert.equal(f.calls.length, 0);
  f.frame(); f.listeners.keydown(); assert.equal(f.host.child, null); assert.deepEqual(f.ended, [false]);
});

test('fresh and nearly finished series use only known aired episodes, including the next season', async () => {
  const f = fixture(); f.context.title = { kind:'tv', id:'tt0000200' };
  f.context.seasons = () => [{s:1,eps:[{e:1},{e:3}]},{s:2,eps:[{e:1},{e:2,aired:'2999-01-01'}]}];
  f.context.progress = {ep:1003,time:970,dur:1000}; f.start(); await f.advance(1100);
  assert.equal(f.calls[0][2], 2001); f.frame(); assert.ok(f.host.child.currentTime < 60);
  f.ctx.PopcornPreview.stop(); f.context.progress = {ep:2002,time:88,dur:1000}; f.calls.length = 0;
  f.start(); await f.advance(1100); assert.deepEqual(f.calls.map(c=>c[0]),['trailer']); assert.equal(f.host.child,null);
});

test('iframe-only and blocked sources leave the artwork without opening or retrying an external player', async () => {
  const f = fixture(); const count = [];
  f.context.trailer = () => ({qualities:[{url:'javascript:invalid'}]});
  f.context.source = () => { count.push(1); return { mode:'embed', embeds:[{url:'https://provider.example/embed'}] }; };
  f.start(); await f.advance(1100); assert.equal(f.host.child,null); assert.deepEqual(count,[1]); assert.deepEqual(f.ended,[false]);
  const g = fixture(); g.context.source = () => ({url:'https://media.example/blocked.mp4'});
  g.start(); await g.advance(1100); g.host.child.onloadedmetadata(); g.host.child.play = () => Promise.reject(new Error('blocked'));
  g.host.child.onseeked(); await flush(); assert.equal(g.host.child,null);
});

test('leaving, replacing the title or timing out aborts its request and ignores stale results', async () => {
  const f = fixture(); let resolve, signal;
  f.context.progress = {ep:1,time:150,dur:600}; f.context.source = (_,__,sig) => {signal = sig; return new Promise(r=>{resolve=r;});};
  f.start(); await f.advance(1100); f.ctx.document.hidden = true; f.listeners.visibilitychange();
  assert.ok(signal.aborted); resolve({url:'https://media.example/old.mp4'}); await flush(); assert.equal(f.host.child,null);
  const g = fixture(); g.context.scope = 'home'; let pending;
  g.context.trailer = () => new Promise(r=>{pending=r;}); g.start(); await g.advance(2400); await g.advance(2000);
  assert.equal(g.host.child.src,'https://media.example/movie.mp4'); pending({url:'https://media.example/stale.mp4'});
  await flush(); assert.equal(g.host.child.src,'https://media.example/movie.mp4'); await g.advance(6000); assert.equal(g.host.child,null);
  const h = fixture(); h.start(); await h.advance(1100); const old = h.host.child;
  h.context.title = {kind:'movie', id:'tt0000002'}; h.start(); await h.advance(1100); assert.notEqual(h.host.child, old);
  assert.equal(old.onloadedmetadata,null); h.listeners.scroll({target:{id:'viewHome'}}); assert.equal(h.host.child,null);
});

test('Commons requires an exact catalog ID, a trailer role and public-domain rights; the checked file is cached', async () => {
  async function commons(license) {
    const f = fixture(), requests = [];
    f.context.title = { kind: 'movie', id: 'tt0056869' }; f.context.source = () => null;
    f.ctx.fetch = url => {
      requests.push(url);
      const response = url.startsWith('https://query.wikidata.org/') ?
        { results: { bindings: [{file: {value:'http://commons.wikimedia.org/wiki/Special:FilePath/The%20Birds.webm'}}] } } :
        {query:{pages:{1:{videoinfo:[{url:'https://upload.wikimedia.org/verified.webm',mime:'video/webm',height:720,
          extmetadata:{LicenseShortName:{value:license}},derivatives:[{src:'https://other.example/not-allowed.mp4',type:'video/mp4',height:1080}]}]}}}};
      return Promise.resolve({ok:true,json:()=>Promise.resolve(response)});
    };
    f.start(); await f.advance(1100);
    return { f, requests };
  }
  const { f, requests } = await commons('Public domain');
  assert.match(decodeURIComponent(requests[0]), /wdt:P345 "tt0056869"/);
  assert.match(decodeURIComponent(requests[0]), /pq:P3831 wd:Q622550/);
  assert.match(decodeURIComponent(requests[1]), /titles=File:The Birds.webm/);
  assert.equal(f.host.child.src, 'https://upload.wikimedia.org/verified.webm');
  f.ctx.PopcornPreview.stop(); f.start(); await f.advance(1100); assert.equal(requests.length, 2);
  const restricted = await commons('CC BY-SA 4.0');
  assert.equal(restricted.f.host.child, null); assert.deepEqual(restricted.f.ended,[false]);
  assert.equal(restricted.f.start(), false, 'a failed title does not restart lookups on rapid refocus');
});
