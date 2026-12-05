const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const pub = path.resolve(__dirname, '../public');
const main = fs.readFileSync(path.join(pub, 'main.js'), 'utf8');
const loader = main.slice(main.indexOf('  function titleImage('), main.indexOf('  // Pictures load only'));
function view(fetch) {
  const ctx = { window: {}, fetch, setTimeout, clearTimeout, lazyIO: null, document:{documentElement:{contains:()=>true}} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(pub,'tv-art.js'),'utf8') + '\n' + loader, ctx);
  return ctx;
}
function image() {
  return {style:{},removeAttribute(k){delete this[k]}, parentNode:{
     setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}
  }};
}
const tick=()=>new Promise(r=>setImmediate(r));
function decodedView(response, sizes) {
  const reads=[], images=[];
  const ctx=view(async url=>{reads.push(url);return {ok:true,json:async()=>response(url)};});
  ctx.window.Image=class {
    set src(url) { images.push(url); const size=sizes[url]; queueMicrotask(()=>{if(!size){if(this.onerror)this.onerror();return;}
      [this.naturalWidth,this.naturalHeight]=size;if(this.onload)this.onload();}); }
    decode(){return Promise.resolve();}
  };
  return {art:ctx.window.PopcornArt,reads,images};
}

test('1080p cards request a bounded poster size or landscape thumbnail without a metadata request',()=>{
  const {art,reads}=decodedView(()=>{},{}), base='https://images.metahub.space/';
  const a={id:'tt0816692',kind:'movie',cover:base+'poster/small/tt0816692/img',banner:base+'background/medium/tt0816692/img'};
  assert.equal(art.tileImages(a,false)[0],base+'poster/medium/tt0816692/img');
  assert.equal(art.tileImages(a,true)[0],base+'background/small/tt0816692/img');
  assert.equal(art.tileImages({id:'tt00001',cover:a.cover},false)[0],a.cover);
  assert.deepEqual(reads,[]);
});

test('only decoded landscape Fanart belonging to the exact mapped anime upgrades a poor backdrop',async()=>{
  const a={id:151807,kind:'anime',title:'Solo Leveling'}, base={url:'https://s/banner',w:758,h:140};
  const rows=[{coverType:'Banner',url:'https://s/strip'},{coverType:'Poster',url:'https://s/portrait'},
    {coverType:'Fanart',url:'https://s/bad'},{coverType:'Fanart',url:'https://s/hd'}];
  const {art,reads,images}=decodedView(()=>({mappings:{anilist_id:a.id},images:rows}),
    {'https://s/bad':[680,1000],'https://s/hd':[1920,1080]});
  const accepted=[];
  art.improve(a,'detail',base,()=>true,null,i=>accepted.push(i));await tick();
  assert.equal(art.fitted({w:300,h:450},'detail'),true);
  assert.deepEqual(images,['https://s/bad','https://s/hd']);
  assert.deepEqual(accepted.map(i=>[i.url,i.w,i.h]),[['https://s/hd',1920,1080]]);
  art.improve(a,'detail',base,()=>true,null,i=>accepted.push(i));await tick();assert.equal(reads.length,1);assert.equal(images.length,2);
  art.improve(a,'hero',{w:1920,h:1080},()=>true,null,()=>assert.fail('adequate current backdrop'));
  art.improve({...a,id:999},'detail',base,()=>true,null,()=>assert.fail('mismatched anime'));await tick();assert.equal(images.length,2);
});

test('a movie upgrade deduplicates the Cinemeta request, uses matching IMDb artwork and never downgrades a better active backdrop',async()=>{
  const a={id:'tt0816692',kind:'movie',title:'Interstellar',year:2014}, base='https://images.metahub.space/background/';
  const {art,reads,images}=decodedView(()=>({meta:{id:a.id,name:a.title,year:2014,background:base+'medium/'+a.id+'/img'}}),
    {[base+'large/'+a.id+'/img']:[1920,1080]});
  const got=[];const lookup=art.movieMeta(a);
  art.improve(a,'detail',{w:480,h:270},()=>true,null,i=>got.push(i));
  await lookup;await tick();assert.equal(reads.length,1);assert.equal(got[0].w,1920);
  assert.equal(art.better(got[0],{w:2560,h:1440},'detail'),false);
  art.improve({...a,title:'Unrelated film',year:1960},'detail',{w:300,h:450},()=>true,null,()=>assert.fail());
  await tick();assert.equal(images.length,1);
});

test('one decision per visit: late decoded HD warms the next reveal without replacing the current composition', async()=>{
  let metadata;
  const a={id:151807,kind:'anime',title:'Solo Leveling',banner:'https://s/fast'};
  const {art,images}=decodedView(()=>new Promise(r=>{metadata=r;}),{'https://s/fast':[960,540],'https://s/hd':[1920,1080]});
  const warm=art.prepare(a,null,3), shown=[];
  await new Promise(resolve=>art.reveal(warm,15,im=>{shown.push(im.url);resolve();}));
  assert.deepEqual(shown,['https://s/fast']);
  metadata({mappings:{anilist_id:a.id},images:[{coverType:'Fanart',url:'https://s/hd'}]});await tick();
  assert.equal(warm.best.url,'https://s/hd');assert.deepEqual(shown,['https://s/fast']);
  const later=art.prepare(a,null,3);assert.equal(warm,later);
  await new Promise(resolve=>art.reveal(later,720,im=>{shown.push(im.url);resolve();}));
  assert.deepEqual(shown,['https://s/fast','https://s/hd']);assert.equal(images.length,2);
});

test('a portrait-only title retains its decoded poster, and cancellation suppresses stale reveals',async()=>{
  const {art}=decodedView(()=>({mappings:{anilist_id:1},images:[]}),{'https://s/portrait':[680,1000]});
  const warm=art.prepare({kind:'anime',id:1,title:'Portrait only',cover:'https://s/portrait'},null,1);
  const cancel=art.reveal(warm,30,()=>assert.fail('old visit painted'));cancel();
  const result=await new Promise(resolve=>art.reveal(warm,30,resolve));
  assert.deepEqual([result.url,result.w,result.h,result.poster],['https://s/portrait',680,1000,true]);
});

test('a broken banner and cover fall through to the supplied smaller poster',async()=>{
  const {art,images}=decodedView(()=>({}),{'https://s/small':[300,450]});
  const r=art.prepare({kind:'anime',id:7,title:'Example',banner:'https://s/broken',cover:'https://s/bad',coverSm:'https://s/small'},null,2);
  const result=await new Promise(resolve=>art.reveal(r,100,resolve));
  assert.deepEqual(images.slice(0,3),['https://s/broken','https://s/bad','https://s/small']);
  assert.equal(result.url,'https://s/small');assert.equal(result.poster,true);
});

test('episode rows prefer an available still and otherwise use art from their own title',()=>{
  const getArt=main.slice(main.indexOf('  function episodeArt('),main.indexOf('  function renderEpisodes('));
  const a={kind:'anime',id:3,title:'Example',cover:'https://s/poster'}, calls=[];
  function el(tag,cls){return {tag,cls,children:[],appendChild(x){this.children.push(x);},querySelector(s){return this.children.find(x=>x.tag===s)||null;},setAttribute(){}};}
  const ctx={window:{PopcornArt:{tileImages:t=>[t.banner,t.cover]}}, state:{anime:a},el,esc:String,
    isTv:t=>t.kind==='tv',epLabel:()=>'',ic:()=>'', titleImage:(img,title,urls)=>calls.push({title,urls:Array.from(urls).filter(Boolean)})};
  vm.createContext(ctx);vm.runInContext(getArt,ctx);
  const row=ctx.episodeRow(a,1,{e:1},null,{});
  assert.equal(row.__art.children.length,1);assert.deepEqual(calls[0],{title:a,urls:['https://s/poster']});
  ctx.episodeArt(row,{e:1,thumbnail:'https://s/still'});assert.deepEqual(calls[1].urls,['https://s/still','https://s/poster']);
  ctx.episodeArt(row,{e:1,thumbnail:'https://s/still'});assert.equal(calls.length,2);
});

test('an empty stage recovers once from verified AniList metadata, but a late HD answer cannot repaint it',async()=>{
  let releaseArtwork, releaseFanart;
  const {art,images}=decodedView(url=>url.includes('graphql')?new Promise(r=>{releaseArtwork=r;}):new Promise(r=>{releaseFanart=r;}),
    {'https://s/recovered':[460,690],'https://s/hd':[1920,1080]});
  const r=art.prepare({kind:'anime',id:51,title:'Test',year:2023,banner:'https://s/broken'},null,3), visits=[];
  await new Promise(resolve=>art.reveal(r,8,im=>{visits.push(im?.url||null);resolve();},im=>visits.push(im.url)));
  assert.deepEqual(visits,[null]);
  releaseArtwork({data:{Media:{id:51,seasonYear:2023,title:{english:'Test'},coverImage:{extraLarge:'https://s/recovered'}}}});
  await tick();assert.deepEqual(visits,[null,'https://s/recovered']);
  releaseFanart({mappings:{anilist_id:51},images:[{coverType:'Fanart',url:'https://s/hd'}]});await tick();
  assert.deepEqual(visits,[null,'https://s/recovered']);assert.equal(r.best.url,'https://s/hd');
  assert.equal(images.filter(u=>u==='https://s/recovered').length,1);
});

test('canceling after the placeholder or receiving a different anime ID never paints late artwork',async()=>{
  for(const pass of ['cancel','wrong ID']) {
    let release;const {art,images}=decodedView(url=>url.includes('graphql')?new Promise(r=>{release=r;}):{},
      {'https://s/poster':[460,690]});
    const r=art.prepare({kind:'anime',id:52,title:'Example'},null,3), seen=[];
    let cancel;await new Promise(resolve=>{cancel=art.reveal(r,8,im=>{seen.push(im);resolve();},im=>seen.push(im));});
    if(pass==='cancel')cancel();
    release({data:{Media:{id:pass==='cancel'?52:999,coverImage:{large:'https://s/poster'}}}});await tick();
    assert.deepEqual(seen,[null]);if(pass==='wrong ID')assert.deepEqual(images,[]);
  }
});
test('secondary records with a conflicting release year and title cannot supply artwork', () => {
  const match = view().window.PopcornArt.matchesMetadata;
  const title = {id:'tt8014982',kind:'movie',title:'The Body',year:2026};
  assert.equal(match(title,{id:title.id,name:'The Prince of Arcadia',releaseInfo:'1932'}),false);
  assert.equal(match(title,{id:title.id,name:'The Body',releaseInfo:'2026'}),true);
});
test('bad thumbnail falls through to cover, then same-title banner before contacting metadata',async()=>{
  const ctx=view(()=>{throw Error('unexpected metadata request')});
  const img=image();
  ctx.titleImage(img,{kind:'movie',id:'tt100'},['https://s/small','https://s/cover','https://s/banner'],true);
  assert.equal(img.src,'https://s/small');
  img.onerror();assert.equal(img.src,'https://s/cover');img.onerror();assert.equal(img.src,'https://s/banner');
  img.onload();assert.equal(img.className,'ld');assert.equal(img.style.display,'');
});
test('visible missing posters share one exact-ID metadata lookup and reject unrelated art',async()=>{
  let count=0;
  const ctx=view(async url=>{
    count++;
    const meta=url.includes('tt101')?{id:'tt999',poster:'https://s/wrong'}:{id:'tt100',poster:'https://s/real'};
    return {ok:true,json:async()=>({meta})};
  });
  const a=image(),b=image(),wrong=image();
  ctx.titleImage(a,{id:'tt100',kind:'movie'},[],true);ctx.titleImage(b,{id:'tt100',kind:'movie'},[],true);
  await tick();assert.equal(count,1);assert.equal(a.src,'https://s/real');assert.equal(b.src,a.src);
  ctx.titleImage(wrong,{id:'tt101',kind:'movie'},[],true);await tick();
  assert.equal(wrong.src,undefined);assert.equal(wrong.style.display,'none');
});
test('late artwork cannot replace a recycled element now showing another title',async()=>{
  let respond;
  const ctx=view(()=>new Promise(resolve=>{respond=resolve}));
  const img=image();
  ctx.titleImage(img,{id:'tt100',kind:'movie'},[],true);
  ctx.titleImage(img,{id:'tt101',kind:'movie'},['https://s/new'],true);
  respond({ok:true,json:async()=>({meta:{id:'tt100',poster:'https://s/old'}})});await tick();
  assert.equal(img.src,'https://s/new');
});
