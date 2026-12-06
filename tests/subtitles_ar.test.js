const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const main = fs.readFileSync(path.join(__dirname, '../public/main.js'), 'utf8');
const functions = main.slice(main.indexOf('  function parseVtt('), main.indexOf('  // ---- Embeds with a documented'));
const overlay = main.slice(main.indexOf('  function renderSubs('), main.indexOf('  function startSubLoop('));
const syncRow = main.match(/  function subtitleSyncRow\(\) \{[\s\S]*?\r?\n  \}/)[0];
const ar = 'أنا هنا الآن. هل أنت بخير؟ لماذا لم تخبرني بهذا الأمر؟';
const fa = 'من اين كار را در خانه انجام دادم. شما بايد از من كمك بخواهيد.';
const subtitles = text => 'WEBVTT\n\n00:00:00.000 --> 00:00:10.000\n' + text + '\n';
const res = body => new Response(typeof body === 'string' ? body : JSON.stringify(body));

function player(fetch, preferences = {}) {
  const saved = Object.assign({}, preferences), box = { textContent: '' };
  const scope = {
    state: { view: 'player', token: 1, ep: 1, anime: { id: 'tt0133093', kind: 'movie' } },
    ED_LITE: false, document: { querySelectorAll: () => [] }, window: { AbortController }, AbortController, TextDecoder,
    store: { get: (k, d) => saved[k] ?? d, set: (k, v) => { saved[k] = v; } },
    fetch, clearTimeout, setTimeout, toast() {}, renderMenu() {}, isVid: a => a.kind === 'tv' || a.kind === 'movie',
    isTv: a => a.kind === 'tv', tvS: n => Math.floor(n / 1000), tvE: n => n % 1000,
    $: () => box, requestAnimationFrame() {}, hideOverlay: () => false, video: { currentTime: 2 },
  };
  vm.createContext(scope);
  vm.runInContext(functions + overlay + syncRow, scope);
  scope.state.os = scope.newOs(scope.osKey());
  return scope;
}

function dialogueTimings(seed, count) {
  let start = 0;
  return Array.from({ length: count }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    start += .55 + (seed % 850) / 100;
    return { s: start, e: start + .5, text: ar };
  });
}

test('caption download stops and cancels a body that exceeds the TV memory budget', async () => {
  const chunk = Buffer.from(' '.repeat(256 * 1024));
  let cancelled = false, left = 12;
  const p = player(async () => new Response(new ReadableStream({ pull(c) { if (left-- > 0) c.enqueue(chunk); else c.close(); }, cancel() { cancelled = true; } })));
  await assert.rejects(p.subtitleRequest('oversize', false), /too large/);
  assert.equal(cancelled, true);
});

test('subtitle sync recognizes early, late and frame-rate converted editions across the episode', () => {
  const p = player();
  const reference = dialogueTimings(57, 310);
  for (const [rate, offset] of [[1, 8.2], [1, -6.75], [25 / 24, 4.4], [24 / 25 / 1.001, -3.1]]) {
    const file = reference.filter((_, i) => i % 19 !== 0).map(c => ({ s: c.s * rate + offset, e: c.e * rate + offset, text: ar }));
    const fit = p.alignOffset(file, reference);
    assert.ok(fit && fit.share > .85);
    for (const t of [20, 540, 1200]) assert.ok(Math.abs((t * fit.rate + fit.off) - (t * rate + offset)) < .35);
  }
  assert.equal(p.alignOffset(dialogueTimings(999, 310), reference), null);
  assert.equal(p.alignOffset(reference.slice(0, 3), reference), null);
});

test('normalizes language tags and rejects Persian written entirely in shared Arabic letters', () => {
  const p = player();
  for (const tag of ['ar', 'ara', 'ar-EG', 'Arabic (CC)', 'العربية']) assert.equal(p.subtitleLanguage(tag), 'ar');
  for (const tag of ['fa', 'fas', 'per', 'fa-IR', 'Farsi', 'فارسي']) assert.equal(p.subtitleLanguage(tag), 'fa');
  assert.equal(p.arabicDialogue([{ text: ar }]), true);
  assert.equal(p.arabicDialogue([{ text: fa }]), false);
  assert.equal(p.arabicDialogue([{ text: 'هذه ترجمة عربية' }, ...Array(30).fill({ text: fa })]), false);
  for (const text of ['King of the North', 'أحمد محمد علي', 'سلام']) assert.equal(p.arabicDialogue([{ text }]), false);
});

test('skips mislabeled and failed Arabic files and renders a verified RTL cue over an English hardsub', async () => {
  const requested = [];
  const p = player(async url => {
    requested.push(url);
    if (url === 'bad') return { ok: false, status: 404 };
    return res(subtitles(url === 'wrong' ? fa : ar));
  });
  p.state.src = { hardsub: true };
  p.subSetStream([{ lang: 'per', url: 'persian' }, { lang: 'eng', url: 'english' }]);
  p.addOsTracks(p.state.os, ['wrong', 'bad', 'good'].map(url => ({ url, lang: 'ara' })));
  const done = p.subAuto();
  p.renderSubs();
  assert.equal(p.$().textContent, '');
  await done;
  p.renderSubs();
  assert.equal(p.state.os.items[p.state.os.idx].url, 'good');
  assert.equal(p.$().textContent, ar);
  assert.equal(p.$().dir, 'rtl');
  assert.deepEqual(requested.slice(0, 3), ['wrong', 'bad', 'good']);
});

test('a late download cannot override Off, a source replacement, a new episode, or exiting playback', async () => {
  for (const interrupt of ['off', 'source', 'episode', 'exit']) {
    let finish;
    const p = player(() => new Promise(r => { finish = r; }));
    p.subSetStream([{ lang: 'ar', url: 'waiting' }]);
    const pending = p.subAuto();
    if (interrupt === 'off') { p.state.os.userPick = true; await p.subSelect(-1); }
    if (interrupt === 'source') p.subSetStream([]);
    if (interrupt === 'episode') p.state.os = p.newOs('next');
    if (interrupt === 'exit') { p.state.token++; p.state.view = 'detail'; }
    finish(res(subtitles(ar)));
    await pending;
    assert.equal(p.state.os.cues.length, 0, interrupt);
  }
});

test('respects saved English, Persian, Off, and stream preferences', async () => {
  for (const lang of ['en', 'fa', 'off', 'ar']) {
    const p = player(async () => res(subtitles(ar)), { ea_sublang: lang, ea_subkind: 'stream' });
    p.subSetStream([{ lang: 'eng', url: 'en' }, { lang: 'fas', url: 'fa' }, { lang: 'ara', url: 'ar' }]);
    p.addOsTracks(p.state.os, [{ url: 'other', lang: 'ar' }]);
    p.subAuto(); await new Promise(r => setImmediate(r));
    assert.equal(p.state.os.items[p.state.os.idx]?.url ?? 'off', lang);
  }
});

test('independent Arabic catalogue uses mapped episode numbers and deduplicates proxied file IDs', async () => {
  const requested = [];
  const p = player(async url => {
    requested.push(url);
    if (url.includes('ani.zip')) return res({ mappings: { anilist_id: 176496, type: 'TV', imdb_id: 'tt21209876' }, episodes: { 1: { seasonNumber: 2, episodeNumber: 1 } } });
    if (url.includes('/search/')) return res([{ IDSubtitleFile: '12345', SubLanguageID: 'ara' }, { IDSubtitleFile: '67890', SubLanguageID: 'ara' }]);
    return res(subtitles(ar));
  });
  p.state.anime = { kind: 'anime', id: 176496 };
  p.state.os = p.newOs(p.osKey());
  const direct = 'https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/12345';
  p.api = async () => ({ subtitles: [{ lang: 'ar', url: 'https://host.test/api?action=proxy&url=' + encodeURIComponent(direct) }] });
  p.osFetchList();
  await new Promise(r => setImmediate(r));
  assert.ok(requested.includes('https://rest.opensubtitles.org/search/episode-1/imdbid-21209876/season-2/sublanguageid-ara'));
  assert.equal(p.state.os.items.filter(x => x.lang === 'ar').length, 2);
  assert.equal(p.state.os.cues[0].text, ar);
});

test('a failed preferred file times out and falls through even on an engine without AbortController', async () => {
  const p = player(url => url === 'hung' ? new Promise(() => {}) : Promise.resolve(res(subtitles(ar))));
  p.window.AbortController = null;
  p.setTimeout = fn => setTimeout(fn, 5);
  p.subSetStream([{ lang: 'ar', url: 'hung' }, { lang: 'ara', url: 'next' }]);
  await p.subAuto();
  assert.equal(p.state.os.items[p.state.os.idx].url, 'next');
});

test('renders spoken Arabic from ASS served as SubRip, with centiseconds, commas, line breaks and harmless overrides', async () => {
  const script = String.raw`[Script Info]
Title: Sample
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Comment: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,ignore
Dialogue: 0,0:00:01.25,0:00:05.70,Default,,0,0,0,,{\an8\i1}أنا هنا, الآن\Nهل أنت بخير؟
Dialogue: 1,0:00:01.25,0:00:05.70,Default,,0,0,0,,{\bord1}أنا هنا, الآن\Nهل أنت بخير؟
Dialogue: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,{\p1}m 0 0 l 100 100
Dialogue: 0,0:00:02.00,0:00:03.00,OP1 - ARA,,0,0,0,,كلمات الأغنية
[Fonts]
Dialogue: 0,0:00:02.00,0:00:05.00,Default,,0,0,0,,not an event`;
  const p = player(async () => res(script));
  p.addOsTracks(p.state.os,[{lang:'ara',url:'ssa-with-srt-mime'}]);
  await p.subAuto(); p.renderSubs();
  assert.equal(p.state.os.cues.length,1);
  assert.equal(p.state.os.cues[0].s,1.25); assert.equal(p.state.os.cues[0].e,5.7);
  assert.equal(p.$().textContent,'أنا هنا, الآن\nهل أنت بخير؟'); assert.equal(p.$().dir,'rtl');
  const reordered=p.parseVtt('[Events]\nFormat: Start, Text, Style, End\nDialogue: 0:01:02.30,one,two,Default,0:01:03.00');
  assert.equal(reordered[0].text,'one,two'); assert.equal(reordered[0].s,62.3);
  const persian = script.replaceAll('أنا هنا, الآن\\Nهل أنت بخير؟',fa);
  const other=player(async()=>res(persian));
  other.addOsTracks(other.state.os,[{lang:'ara',url:'persian-with-arabic-lyrics'}]);
  await other.subAuto(); assert.equal(other.state.os.idx,-1);
});

test('uses official v3 only as a bounded exact-episode fallback and rejects wrong series or season rows', async () => {
  const urls=[];
  const p=player(async url=>{
    urls.push(url);
    if(url.includes('ani.zip')) return res({mappings:{anilist_id:139587,type:'TV',imdb_id:'tt15483602'},episodes:{1:{seasonNumber:1,episodeNumber:1}}});
    if(url.includes('rest.opensubtitles')) return res([
      {SubLanguageID:'ara',IDSubtitleFile:'321',SeriesIMDBParent:'10000000',SeriesSeason:'1',SeriesEpisode:'1'},
      {SubLanguageID:'ara',IDSubtitleFile:'322',SeriesIMDBParent:'15483602',SeriesSeason:'2',SeriesEpisode:'1'}]);
    if(url.includes('opensubtitles-v3.strem.io')) return res({subtitles:[{lang:'per',url:'https://example.test/fa'},
      {lang:'ara',url:'https://example.test/ar'}]});
    return res(subtitles(ar));
  });
  p.state.anime={id:139587,kind:'anime'}; p.state.os=p.newOs(p.osKey()); p.api=async()=>({subtitles:[]});
  p.osFetchList(); await new Promise(r=>setImmediate(r)); p.osFetchList(); await new Promise(r=>setImmediate(r));
  assert.equal(p.state.os.items[p.state.os.idx].url,'https://example.test/ar');
  assert.equal(urls.filter(x=>x.includes('opensubtitles-v3.strem.io/subtitles/series/tt15483602%3A1%3A1.json')).length,1);
  assert.ok(!urls.some(x=>/file\/32[12]|\/fa$/.test(x)));
  const bad=player(async()=>res({mappings:{anilist_id:123,type:'TV',imdb_id:'tt15483602'},episodes:{1:{seasonNumber:1,episodeNumber:1}}}));
  assert.equal(await bad.subtitleTarget({id:139587,kind:'anime'},1),null);
});

test('late full stream dialogue selects the matching Arabic release and calibrates offset and drift', async () => {
  const ref=dialogueTimings(372,270), wrong=dialogueTimings(873,250), rate=25/24, off=21.5, requested=[];
  const p=player(async url=>{
    requested.push(url);
    const cues=url==='good' ? ref.map(c=>({...c,s:c.s*rate+off,e:c.e*rate+off})) : url==='wrong' ? wrong : url==='short' ? ref.slice(0,2) : ref;
    return res('WEBVTT\n\n'+Array.from(cues,c=>p.vttTime(c.s)+' --> '+p.vttTime(c.e)+'\n'+(url==='good'||url==='wrong'?ar:'Reference dialogue.')).join('\n\n'));
  });
  p.addOsTracks(p.state.os,[{lang:'ara',url:'wrong'},{lang:'ara',url:'good'}]);
  await p.subAuto(); assert.equal(p.state.os.items[p.state.os.idx].url,'wrong');
  p.subSetStream([{lang:'en',label:'English forced signs only',url:'skip'},{lang:'en',label:'English',url:'short'},
    {lang:'ja',label:'Japanese',url:'reference'}]);
  await p.subAuto();
  const o=p.state.os;
  assert.equal(o.items[o.idx].url,'good'); assert.ok(!requested.includes('skip'));
  assert.ok(Math.abs(o.off-off)<.12 && Math.abs(o.rate-rate)<.00001);
  const calibrated=o.off; p.subtitleSyncRow().change(1);
  assert.equal(o.off,Math.round((calibrated+.5)*10)/10);
  await p.subAuto(); assert.ok(o.timingEdited);
});

test('explicit Arabic file can auto-align but manual timing wins over a late reference', async () => {
  const ref=dialogueTimings(948,230);
  let finish;
  const p=player(url=>{
    const t=ref.map(c=>p.vttTime(c.s+(url==='chosen'?5:0))+' --> '+p.vttTime(c.e+(url==='chosen'?5:0))+'\n'+(url==='chosen'?ar:'Reference.'));
    const response=res('WEBVTT\n\n'+t.join('\n\n'));
    return url==='ref'?new Promise(r=>{finish=()=>r(response);}):Promise.resolve(response);
  });
  p.subSetStream([{lang:'en',url:'ref'}]); p.addOsTracks(p.state.os,[{lang:'ar',url:'chosen'}]);
  p.state.os.userPick=true;
  const work=p.subSelect(1,true); await new Promise(r=>setImmediate(r));
  p.subtitleSyncRow().change(-1); finish(); await work;
  assert.equal(p.state.os.items[p.state.os.idx].url,'chosen'); assert.equal(p.state.os.off,-.5);
});
