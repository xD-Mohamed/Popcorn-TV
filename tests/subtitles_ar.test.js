const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const main = fs.readFileSync(path.join(__dirname, '../public/main.js'), 'utf8');
const functions = main.slice(main.indexOf('  function parseVtt('), main.indexOf('  // ---- Embeds with a documented'));
const overlay = main.slice(main.indexOf('  function renderSubs('), main.indexOf('  function startSubLoop('));
const ar = 'أنا هنا الآن. هل أنت بخير؟ لماذا لم تخبرني بهذا الأمر؟';
const fa = 'من اين كار را در خانه انجام دادم. شما بايد از من كمك بخواهيد.';
const subtitles = text => 'WEBVTT\n\n00:00:00.000 --> 00:00:10.000\n' + text + '\n';
const res = body => ({ ok: true, text: async () => body, json: async () => body });

function player(fetch, preferences = {}) {
  const saved = Object.assign({}, preferences), box = { textContent: '' };
  const scope = {
    state: { view: 'player', token: 1, ep: 1, anime: { id: 'tt0133093', kind: 'movie' } },
    ED_LITE: false, document: { querySelectorAll: () => [] }, window: { AbortController }, AbortController,
    store: { get: (k, d) => saved[k] ?? d, set: (k, v) => { saved[k] = v; } },
    fetch, clearTimeout, setTimeout, toast() {}, renderMenu() {}, isVid: a => a.kind === 'tv' || a.kind === 'movie',
    isTv: a => a.kind === 'tv', tvS: n => Math.floor(n / 1000), tvE: n => n % 1000,
    $: () => box, requestAnimationFrame() {}, hideOverlay: () => false, video: { currentTime: 2 },
  };
  vm.createContext(scope);
  vm.runInContext(functions + overlay, scope);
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
    if (url.includes('ani.zip')) return res({ mappings: { type: 'TV', imdb_id: 'tt21209876' }, episodes: { 1: { seasonNumber: 2, episodeNumber: 1 } } });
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
