'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const main = fs.readFileSync(path.join(__dirname, '..', 'public', 'main.js'), 'utf8');
const timing = main.slice(main.indexOf('  var skipLabels ='), main.indexOf('  function hideSkip()'));

function fixture() {
  const state = {view:'player', token:4, finishToken:4, anime:{id:21,kind:'anime'}, ep:1, skipMal:21,
    skip:{}, skipFallback:{}, next:true};
  const video = {duration:1444, currentTime:0, readyState:4, addEventListener(){}};
  const ctx = {state, video, isVid:a=>a.kind!=='anime', nextEpisodeTarget:()=>state.next,
    updateSkip(){}, hostTransport:()=>true, cinNow:()=>0, setTimeout, clearTimeout, AbortController};
  ctx.window=ctx;
  vm.runInNewContext(timing,ctx);
  return ctx;
}
const at = (ctx,t) => (ctx.timedSegment(t)||{}).kind;

test('Next requires an explicit complete closing marker, a measured runtime and an aired successor', () => {
  const ctx=fixture();
  for (const bad of [{start:0,end:95},{start:650,end:740},{start:500,end:1443},{start:1140,end:1170}]) {
    ctx.state.skip.ed=bad;
    assert.equal(at(ctx,bad.start+1),undefined);
    assert.equal(at(ctx,1400),undefined,'a range stretching across the story is never converted into a late prompt');
  }
  ctx.state.skip.ed={start:1334,end:1424};
  assert.equal(at(ctx,1380),'ed');
  for(const duration of [NaN,Infinity,0]) {
    ctx.video.duration=duration; assert.equal(at(ctx,1380),undefined);
  }
  ctx.state.embed=true; ctx.state.cin={d:1444}; assert.equal(at(ctx,1380),'ed');
  ctx.state.cin.d=2200; assert.equal(at(ctx,1380),undefined,'hosted media uses the provider clock');
  ctx.state.cin.d=1444; ctx.state.next=false; assert.equal(at(ctx,1380),undefined);
});

test('source chapters override overlapping external types; external fallback fills only missing or invalid ranges', () => {
  const ctx=fixture();
  ctx.mergeSkipTimes({op:{start:15,end:85}, ed:{start:40,end:52}},4);
  ctx.state.skipFallback={recap:{start:10,end:32,episodeLength:1444},op:{start:120,end:155,episodeLength:1444},
    ed:{start:1334,end:1424,episodeLength:1444}};
  assert.equal(at(ctx,12),'recap'); assert.equal(at(ctx,22),'op');
  assert.equal(at(ctx,125),undefined);
  assert.equal(at(ctx,1380),'ed','a correct ED can replace an invalid early source tag');
  ctx.video.duration=1500; assert.equal(at(ctx,12),undefined); assert.equal(at(ctx,1380),undefined);
  ctx.mergeSkipTimes({episodeLength:1410,recap:{start:200,end:230}},4);
  assert.equal(ctx.state.skip.recap.episodeLength,1410); assert.equal(at(ctx,210),undefined);
});

test('native chapter tracks can supply a recap without treating normal subtitle lines as chapter labels', () => {
  const ctx=fixture(); ctx.video.textTracks=[
    {kind:'subtitles',mode:'showing',cues:[{text:'Recap',startTime:0,endTime:120}]},
    {kind:'chapters',mode:'disabled',cues:[{text:'Previously on',startTime:18,endTime:95},
      {text:'Credits',startTime:601,endTime:691}]}
  ];
  ctx.readSkipChapters();
  assert.equal(ctx.video.textTracks[1].mode,'hidden');
  assert.equal(at(ctx,12),undefined); assert.equal(at(ctx,30),'recap'); assert.equal(at(ctx,650),undefined);
});

test('AniSkip response must match this episode length; mixed endings, stale replies and repeated polls are ignored', async () => {
  const ctx=fixture(), calls=[];
  ctx.fetch=(url,options)=>new Promise(resolve=>calls.push({url,signal:options.signal,resolve}));
  ctx.requestSkipForRuntime(); ctx.requestSkipForRuntime();
  assert.equal(calls.length,1);
  const url=new URL(calls[0].url);
  assert.equal(url.pathname,'/v2/skip-times/21/1'); assert.equal(url.searchParams.get('episodeLength'),'1444.000');
  const row=(skipType,episodeLength,startTime,endTime)=>({skipType,episodeLength,interval:{startTime,endTime}});
  calls[0].resolve({ok:true,json:async()=>({results:[
    row('recap',1500,130,200),row('recap',1444,10,28),row('mixed-ed',1444,1335,1430),
    row('ed',1444,50,1400),row('op',undefined,30,90)
  ]})});
  await new Promise(setImmediate);
  assert.equal(ctx.state.skipFallback.recap.episodeLength,1444);
  assert.deepEqual(Object.keys(ctx.state.skipFallback),['recap']);
  ctx.video.duration=1500; ctx.requestSkipForRuntime(); assert.equal(calls.length,2);
  ctx.state.token=5; ctx.state.skipFallback={}; ctx.cancelSkipLookup(); assert.ok(calls[1].signal.aborted);
  calls[1].resolve({ok:true,json:async()=>({results:[row('recap',1500,130,200)]})});
  await new Promise(setImmediate); assert.deepEqual(Object.keys(ctx.state.skipFallback),[]);
});
