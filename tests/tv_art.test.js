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
