'use strict';
// Cinematic look (Apple TV style): the setting, the floating top bar, the hero, the wide Continue Watching cards, the look picker.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('the Samsung edition opens Home with a closed five-item side drawer and independent wordmark', () => {
  const main = read('public/main.js'), html = read('public/index.html'), css = read('public/tv-drawer.css');
  const nav = html.match(/<nav[^>]+id="tabs"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]), ['discover', 'search', 'browse', 'list', 'settings']);
  assert.match(main, /ED_LITE \? '' : ' cinema-tv'/);
  assert.match(main, /if \(!ED_LITE\) \{ showTab\('discover', false\); return; \}/);
  assert.ok(html.indexOf('id="navigationBrand"') < html.indexOf('<header id="nav" aria-hidden="true">'));
  assert.match(html, /id="drawerToggle"[^>]*aria-controls="nav"/);
  assert.match(css, /background: #000/);
});

test('the TV spotlight keeps Play and Details, crossfades two backdrop layers and respects reduced motion', () => {
  const main = read('public/main.js'), html = read('public/index.html');
  assert.match(main, /'heroTitle'\)\.textContent = tname\(a\)/);
  for (const id of ['heroPlay', 'heroInfo']) assert.match(html, new RegExp('id="' + id + '" class="[^"]*focusable'));
  assert.doesNotMatch(html, /id="heroArrows"|data-hd=/);
  assert.equal((html.match(/class="spot-layer"/g) || []).length, 2);
  assert.match(read('public/tv-shell.css'), /prefers-reduced-motion: reduce[^}]*spot-layer\s*\{\s*transition: none/);
});

test('Cinematic rows: "52m left" on Continue Watching, wide pictures (banner first), runtimes as 1h 49m', () => {
  const main = read('public/main.js');
  const fn = name => new Function('return ' + new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}').exec(main)[0].replace('function ' + name, 'function'))();
  const runtimeOf = fn('runtimeOf'), leftLabel = fn('leftLabel');
  assert.strictEqual(runtimeOf('109 min'), '1h 49m'); assert.strictEqual(runtimeOf('95 min'), '1h 35m'); assert.strictEqual(runtimeOf('45 min'), '45m'); assert.strictEqual(runtimeOf(''), '');
  assert.strictEqual(leftLabel(52 * 60), '52m left'); assert.strictEqual(leftLabel(93 * 60), '1h 33m left'); assert.strictEqual(leftLabel(10), '1m left');
  assert.match(main, /\(UI_CINE \|\| ED_LITE\) && extra\.dur > 60 \? leftLabel\(extra\.dur - extra\.time\)/);
  const picked = [];
  const art = { window: {} };
  require('node:vm').runInNewContext(read('public/tv-art.js'), art);
  const card = require('node:vm').runInNewContext('(' + main.match(/function card\(a, extra\) \{[\s\S]*?\r?\n  \}/)[0] + ')', {
    window: art.window,
    el: () => ({ appendChild() {}, setAttribute() {} }),
    titleImage: (_, title, candidates) => picked.push(Array.from(candidates)), tname: a => a.title, titleEnglish: () => '',
    UI_CINE: false, ED_LITE: false, ic: () => ''
  });
  const item = { title: 'Example', kind: 'movie', cover: 'poster', coverSm: 'thumbnail', banner: 'wide' };
  card(item); card(item, { cont: true }); card(item, { wide: true });
  assert.deepEqual(picked, [['poster','thumbnail','wide'], ['wide','poster','thumbnail'], ['wide','poster','thumbnail']]);
});

test('Cinematic styles: floating centred pill bar with icon tabs (name on the active / focused one), blur with a solid fallback, old-engine fallbacks', () => {
  const css = read('public/styles.css');
  assert.match(css, /body\.ui-cine #nav\{top:1\.3rem;[^}]*left:50%;[^}]*border-radius:2\.2rem/);
  assert.match(css, /@supports \(\(-webkit-backdrop-filter:blur\(1px\)\) or \(backdrop-filter:blur\(1px\)\)\)\{body\.ui-cine #nav\{/);
  assert.match(css, /body\.ui-cine \.tab \.tl\{display:none/);
  assert.match(css, /body\.ui-cine \.tab\.active \.tl,body\.ui-cine \.tab\.focused \.tl\{display:inline\}/);
  assert.match(css, /body\.ui-cine \.row\.cont \.card\{width:25rem\}/);
  assert.match(css, /\.noar body\.ui-cine \.row\.cont \.poster\{height:0;padding-top:56\.25%\}/, 'Tizen 4 has no aspect-ratio');
  assert.ok(!/body\.ui-cine[^{]*\{[^}]*(inset:|aspect-ratio:\s*16)/.test(css.split('/* ===== Old-engine')[0]), 'no Chromium-57+ only CSS in the look');
});

test('first start creates a default profile and boots; existing PINs and profile choice still work', () => {
  const vm = require('node:vm');
  const run = read('public/start.js').match(/function run\(\) \{[\s\S]*?\r?\n  \}/)[0];
  function launch(seed) {
    const store = new Map([['ea_profiles', seed]]), actions = [];
    const ctx = { profiles: () => store.get('ea_profiles'), set: (k, v) => store.set(k, v),
      get: k => store.get(k), byId: () => null,
      sessionStorage: { getItem: () => null, removeItem() {} },
      boot: id => actions.push('boot:' + id), askPin: () => actions.push('pin'), picker: () => actions.push('choose') };
    vm.runInNewContext(run + ';run()', ctx);
    return { store, actions };
  }
  const fresh = launch([]);
  assert.deepEqual(fresh.actions, ['boot:p1']);
  assert.equal(fresh.store.get('ea_profiles')[0].id, 'p1');
  assert.deepEqual(launch([{ id: 'old', pin: 'hash' }]).actions, ['pin']);
  assert.deepEqual(launch([{ id: 'old' }, { id: 'other' }]).actions, ['choose']);
});

test('Cinematic settings: three-pane layout (categories, options, explanation) is built', () => {
  const m = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'main.js'), 'utf8');
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  assert.ok(/function cineSettings\(/.test(m) && /function cineMove\(/.test(m) && /id = 'setInfo'/.test(m));
  assert.ok(/body\.ui-cine #setRail/.test(css) && /body\.ui-cine #setInfo/.test(css));
});
