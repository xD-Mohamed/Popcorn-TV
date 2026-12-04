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
    clearInterval: id => jobs.delete(id), clearTimeout: id => jobs.delete(id), addEventListener(k, fn) { listeners['window:' + k] = fn; },
    document: { hidden: false, addEventListener(k, f) { listeners[k] = f; }, createElement() {
      const v = Object.assign(element(), { duration: 1900, currentTime: 0, videoWidth: 1920, paused: true, volume: 1,
        canPlayType: () => 'probably', pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); }, load() {} });
      decoded.push(v); return v;
    } }
  };
  ctx.window = ctx; vm.runInNewContext(script, ctx);
  const calls = [], ended = [], a = { kind: 'movie', id: 'tt0100000', title: 'Fixture' };
  const context = { host, scrollRoot: {scrollTop:0}, scope: 'detail', title: a, progress: null, current: () => true, animeCount: a => a.episodes || 0,
    seasons: () => null, source(title, ep, signal) { calls.push(['program',title.id,ep,signal]); return { url: 'https://media.example/movie.mp4', type: 'mp4' }; },
    trailer() { calls.push(['trailer']); return null; }, onDone: value => ended.push(value) };
  function frame() {
    const v = host.child; assert.ok(v); v.onloadedmetadata(); if (v.onseeked) v.onseeked();
    v.currentTime += .25; v.ontimeupdate(); return v;
  }
  return { ctx, host, calls, ended, context, decoded, advance, frame, listeners, start() { return ctx.PopcornPreview.start(context); } };
}

test('resume uses an audible separate video at the exact timestamp and releases it after 30 seconds', async () => {
  const f = fixture(); f.context.progress = { ep: 1, time: 810, dur: 1900 }; assert.equal(f.start(), true);
  await f.advance(0); assert.equal(f.calls.length, 1); assert.equal(f.host.child, null); await f.advance(1600);
  assert.deepEqual(f.calls.map(c => c.slice(0,3)), [['program','tt0100000',1]]);
  const v = f.frame(); assert.equal(v.currentTime, 810.25); assert.equal(v.muted, false); assert.equal(v.volume, 1);
  assert.equal(f.host.attrs['data-preview-state'], 'playing'); await f.advance(29800);
  assert.equal(f.host.attrs['data-preview-state'], 'ending'); await f.advance(200);
  assert.equal(f.host.child, null); assert.equal(f.host.attrs['data-preview-state'], undefined);
  assert.deepEqual(f.ended, [true]); assert.equal(v.paused, true);
});

test('audible autoplay denial keeps the art and retries the same source once after a genuine same-title gesture', async () => {
  const f = fixture(); f.start(); await f.advance(1600);
  const v = f.host.child; let plays = 0;
  v.play = () => {
    plays++;
    if (plays === 1) return Promise.reject(Object.assign(new Error('gesture required'), {name:'NotAllowedError'}));
    v.paused = false; return Promise.resolve();
  };
  v.onloadedmetadata(); if (v.onseeked) v.onseeked(); await flush();
  assert.equal(f.host.attrs['data-preview-state'], 'gesture'); assert.equal(v.muted, false);
  f.listeners.keydown(); f.listeners['window:keydown']({isTrusted:false});
  f.listeners['window:keydown']({isTrusted:true, repeat:true}); assert.equal(plays, 1);
  await f.advance(10000); assert.equal(f.host.child,v);
  f.listeners['window:click']({isTrusted:true}); await flush(); assert.equal(plays,2);
  v.currentTime += .25; v.ontimeupdate();
  assert.equal(f.host.attrs['data-preview-state'], 'playing');
  assert.equal(f.decoded.length,1); assert.equal(f.calls.filter(x=>x[0]==='program').length,1);
  f.listeners.pointerdown(); assert.equal(f.host.child,null); assert.equal(v.paused,true);
  const g = fixture(); g.start(); await g.advance(1600);
  const waiting = g.host.child; let attempts = 0;
  waiting.play = () => { attempts++; return Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'})); };
  waiting.onloadedmetadata(); if (waiting.onseeked) waiting.onseeked(); await flush();
  g.context.current = () => false;
  g.listeners['window:keydown']({isTrusted:true}); assert.equal(attempts,1); assert.equal(g.host.child,null);
});

test('fresh titles prefer their native trailer and select a supported 1080p variant inside the preview budget', async () => {
  const f = fixture(); f.context.trailer = () => ({ qualities: [
    {url:'https://media.example/720.mp4', height:720}, {url:'https://media.example/2160.mp4', height:2160},
    {url:'https://media.example/oversize.mp4', height:1080, bitrate:8000000}, {url:'https://media.example/1080.mp4', height:1080, bitrate:4500000}
  ] });
  f.start(); await f.advance(1600); assert.equal(f.host.child.src, 'https://media.example/1080.mp4'); assert.equal(f.calls.length, 0);
  f.frame(); f.listeners.keydown(); assert.equal(f.host.child, null); assert.deepEqual(f.ended, [false]);
});

test('Samsung prefers an explicitly supported VP9/Opus derivative and retires a rejected decoder before a single alternate', async () => {
  const f = fixture();
  const create = f.ctx.document.createElement;
  f.ctx.document.createElement = () => {
    const v = create();
    v.canPlayType = mime => mime === 'video/webm; codecs="vp9,opus"' ? 'probably' : mime === 'video/webm' ? 'maybe' : '';
    return v;
  };
  f.context.source = () => null;
  f.context.trailer = () => ({qualities:[
    {url:'https://media.example/original.webm', type:'video/webm', height:358},
    {url:'https://media.example/240.webm', type:'video/webm; codecs="vp9, opus"', height:238},
    {url:'https://media.example/legacy.mov', type:'video/quicktime; codecs="mp4v"', height:358},
    {url:'https://media.example/third.webm', type:'video/webm', height:180}
  ]});
  f.start(); await f.advance(1600);
  const first = f.host.child;
  assert.equal(first.src,'https://media.example/240.webm');
  const lateError = first.onerror;
  first.error = {code:4}; lateError();
  const second = f.host.child;
  assert.equal(second.src,'https://media.example/original.webm');
  assert.equal(first.parentNode,null); assert.equal(first.onerror,null); assert.equal(first.paused,true);
  lateError(); assert.equal(f.host.child,second,'stale callbacks do not consume the live decoder');
  second.error = {code:3}; second.onerror(); await flush();
  assert.equal(f.host.child,null); assert.equal(f.decoded.filter(v => v.src).length,2);
  assert.deepEqual(f.ended,[false]);
});

test('fresh and nearly finished series use only known aired episodes, including the next season', async () => {
  const f = fixture(); f.context.title = { kind:'tv', id:'tt0000200' };
  f.context.seasons = () => [{s:1,eps:[{e:1},{e:3}]},{s:2,eps:[{e:1},{e:2,aired:'2999-01-01'}]}];
  f.context.progress = {ep:1003,time:970,dur:1000}; f.start(); await f.advance(1600);
  assert.equal(f.calls[0][2], 2001); f.frame(); assert.ok(f.host.child.currentTime < 60);
  f.ctx.PopcornPreview.stop(); f.context.progress = {ep:2002,time:88,dur:1000}; f.calls.length = 0;
  f.start(); await f.advance(1600); assert.deepEqual(f.calls.map(c=>c[0]),['trailer']); assert.equal(f.host.child,null);
});

test('iframe-only and blocked sources leave the artwork without opening or retrying an external player', async () => {
  const f = fixture(); const count = [];
  f.context.trailer = () => ({qualities:[{url:'javascript:invalid'}]});
  f.context.source = () => { count.push(1); return { mode:'embed', embeds:[{url:'https://provider.example/embed'}] }; };
  f.start(); await f.advance(1600); assert.equal(f.host.child,null); assert.deepEqual(count,[1]); assert.deepEqual(f.ended,[false]);
  const g = fixture(); g.context.source = () => ({url:'https://media.example/blocked.mp4'});
  g.start(); await g.advance(1600); g.host.child.play = () => Promise.reject(new Error('blocked'));
  g.host.child.onloadedmetadata(); await flush(); assert.equal(g.host.child,null);
});

test('leaving, replacing the title or timing out aborts its request and ignores stale results', async () => {
  const f = fixture(); let resolve, signal;
  f.context.progress = {ep:1,time:150,dur:600}; f.context.source = (_,__,sig) => {signal = sig; return new Promise(r=>{resolve=r;});};
  f.start(); await f.advance(1600); f.ctx.document.hidden = true; f.listeners.visibilitychange();
  assert.ok(signal.aborted); resolve({url:'https://media.example/old.mp4'}); await flush(); assert.equal(f.host.child,null);
  const g = fixture(); g.context.scope = 'home'; let pending;
  g.context.trailer = () => new Promise(r=>{pending=r;}); g.start(); await g.advance(2400); await g.advance(2000);
  assert.equal(g.host.child.src,'https://media.example/movie.mp4'); pending({url:'https://media.example/stale.mp4'});
  await flush(); assert.equal(g.host.child.src,'https://media.example/movie.mp4'); await g.advance(6000); assert.equal(g.host.child,null);
  const h = fixture(); h.start(); await h.advance(1600); const old = h.host.child;
  h.context.title = {kind:'movie', id:'tt0000002'}; h.start(); await h.advance(1600); assert.notEqual(h.host.child, old);
  assert.equal(old.onloadedmetadata,null);
  h.listeners.scroll({target:h.context.scrollRoot}); assert.ok(h.host.child, 'late scroll notification at the same offset');
  h.context.scrollRoot.scrollTop = 160; h.listeners.scroll({target:h.context.scrollRoot}); assert.equal(h.host.child,null);
});

test('exact anime source resolves immediately, arrows defer reveal without cancelling, and proof needs a decoded frame', async () => {
  const f = fixture(); let proved = null;
  f.context.title = {kind:'anime', id:191656, status:'RELEASING', episodes:12};
  f.context.trailer = null; f.context.onVerified = p => { proved = p; };
  f.start(); await f.advance(400); assert.equal(f.calls[0][1],191656); assert.equal(f.calls[0][2],1);
  f.listeners.keydown({type:'keydown',keyCode:39});
  await f.advance(1300); assert.equal(f.host.child,null);
  await f.advance(300); assert.ok(f.host.child); assert.equal(proved,null);
  f.host.child.duration = Infinity; const v = f.frame();
  assert.equal(v.currentTime,.25); assert.equal(proved.start,0); assert.equal(proved.trailer,false);
  f.listeners.keydown({type:'keydown',keyCode:37}); assert.equal(f.host.child,v);
  assert.equal(f.calls.length,1);
});

test('unavailable exact sources stay on artwork without any external lookup', async () => {
  const f = fixture(); f.ctx.fetch = () => { throw new Error('unexpected external lookup'); };
  f.context.title = {kind:'anime',id:191656,status:'RELEASING',episodes:12}; f.context.trailer = null;
  f.context.source = () => null;
  f.start(); await f.advance(1600); assert.deepEqual(f.ended,[false]);
  assert.equal(f.host.child,null); assert.equal(f.start(),false);
});

test('Samsung starts fresh HLS natively without seeking or requiring a finite initial duration', async () => {
  const f=fixture(); let mseConstructed=0;
  f.ctx.navigator.userAgent='SMART-TV Tizen 10.0';
  f.ctx.Hls=function(){mseConstructed++;}; f.ctx.Hls.isSupported=()=>true;
  f.context.title={id:191656,kind:'anime',status:'RELEASING',episodes:12};
  f.context.trailer=null; f.context.source=()=>({url:'https://media.example/exact.m3u8',type:'hls'});
  f.start(); await f.advance(1600);
  const v=f.host.child; v.duration=Infinity; v.onloadedmetadata();
  assert.equal(v.src,'https://media.example/exact.m3u8');
  assert.equal(v.paused,false); assert.equal(v.currentTime,0); assert.equal(v.onseeked,undefined);
  v.currentTime=.25; v.ontimeupdate();
  assert.equal(f.host.attrs['data-preview-state'],'playing'); assert.equal(mseConstructed,0);
});
