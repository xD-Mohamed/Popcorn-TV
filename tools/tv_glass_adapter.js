// TV lifecycle for the pinned pure refraction engine above. Only dimensions
// affect the baked field: translating a tab lens never requests another bake.
function startTVOptics() {
  // Physical Samsung model U8000F reports a Chromium version without "Chrome/".
  var samsungChromium = /SMART-TV/i.test(navigator.userAgent) && /Tizen\s+\d/i.test(navigator.userAgent);
  if (!window.CSS || !CSS.supports('backdrop-filter', 'url("#tv-glass-probe")') ||
      !(canRefractBackdrop() || samsungChromium) || !window.ResizeObserver || !window.IntersectionObserver ||
      !window.HTMLCanvasElement || !window.SVGFEDisplacementMapElement) return;

  var descriptions = [
    ['#heroInfo', 'surface', 0.85],
    ['#pMainToggle', 'surface', 0.80],
    ['#phud .pbottom', 'surface', 0.72]
  ];
  var slots = [], maps = [], clock = 0, timer = 0, idleJob = 0, baking = false, disposed = false;
  var viewport = '';
  var resize = new ResizeObserver(function () { schedule(135); });
  var inView = new IntersectionObserver(function (changes) {
    changes.forEach(function (record) {
      slots.forEach(function (slot) { if (slot.node === record.target) slot.visible = record.isIntersecting; });
    });
    schedule(35);
  });

  descriptions.forEach(function (description) {
    var node = document.querySelector(description[0]);
    if (!node) return;
    slots.push({ node: node, kind: description[1], strength: description[2], visible: false,
      mounted: null, wanted: null, failed: '' });
    resize.observe(node); inView.observe(node);
  });

  function schedule(wait) {
    if (disposed) return;
    clearTimeout(timer);
    timer = setTimeout(measure, wait);
  }

  function unmount(slot) {
    if (!slot.mounted) return;
    slot.node.removeAttribute('data-lg-refract');
    slot.node.style.removeProperty('--lg-refraction');
    slot.node.style.removeProperty('--lg-rim');
    slot.mounted = null;
  }

  function mount(slot, entry) {
    if (slot.mounted === entry) return;
    entry.used = ++clock;
    slot.node.style.setProperty('--lg-refraction', entry.optics.filter);
    slot.node.style.setProperty('--lg-rim', entry.optics.rim);
    slot.node.setAttribute('data-lg-refract', slot.kind);
    slot.mounted = entry;
  }

  function discard(entry) {
    var id = entry.optics.filter.slice(5, -1), node = document.getElementById(id);
    if (node && node.parentNode) node.parentNode.removeChild(node);
    if (disposed && defs && !defs.firstChild) { defs.parentNode.remove(); defs = null; }
  }

  function prune() {
    // Active filters plus three recently used maps for normal tab widths.
    var free = maps.filter(function (entry) {
      return !slots.some(function (slot) { return slot.mounted === entry; });
    }).sort(function (a, b) { return b.used - a.used; });
    free.forEach(function (entry, i) {
      if (i >= 3 || entry.viewport !== viewport) { discard(entry); maps.splice(maps.indexOf(entry), 1); }
    });
  }

  var player = document.getElementById('player'), detail = document.getElementById('detail');
  function measure() {
    if (disposed) return;
    viewport = [window.innerWidth, window.innerHeight, window.devicePixelRatio || 1].join('/');
    var inPlayer = player && !player.classList.contains('hidden');
    var inDetail = detail && !detail.classList.contains('hidden');
    var hud = document.getElementById('phud');
    var enabled = !document.hidden && document.body.classList.contains('cinema-tv') && !document.body.classList.contains('lite');
    slots.forEach(function (slot) {
      var node = slot.node, width = node.offsetWidth, height = node.offsetHeight;
      var transport = player && player.contains(node);
      var obscured = transport ? (!inPlayer || !hud || hud.classList.contains('fade')) : (inPlayer || inDetail);
      if (!enabled || obscured || !slot.visible || width < 4 || height < 4) {
        slot.wanted = null; unmount(slot); return;
      }
      var radius = Math.min(width / 2, height / 2, cornerRadius(node, width, height));
      var key = [slot.kind, slot.strength, width, height, radius.toFixed(1), window.devicePixelRatio || 1].join('/');
      slot.wanted = { key: key, width: width, height: height, radius: radius };
      var hit = maps.filter(function (entry) { return entry.key === key; })[0];
      if (hit) mount(slot, hit);
      else if (slot.mounted && slot.mounted.key !== key) unmount(slot);
    });
    prune(); queueBake();
  }

  function queueBake() {
    if (disposed || idleJob || baking) return;
    var pending = slots.some(function (slot) {
      return slot.wanted && !slot.mounted && slot.failed !== slot.wanted.key;
    });
    if (!pending) return;
    idleJob = window.requestIdleCallback ? window.requestIdleCallback(nextBake, { timeout: 220 }) : setTimeout(nextBake, 24);
  }

  function nextBake() {
    idleJob = 0;
    if (disposed || document.hidden) return;
    var slot = slots.filter(function (s) { return s.wanted && !s.mounted && s.failed !== s.wanted.key; })[0];
    if (!slot) return;
    var box = slot.wanted, bakeViewport = viewport, shape = { kind: slot.kind, strength: slot.strength };
    baking = true;
    Promise.resolve().then(function () {
      return bake(box.width, box.height, box.radius, resolve(shape, box.width, box.height));
    }).then(function (optics) {
      var entry = { key: box.key, viewport: bakeViewport, optics: { filter: optics.filter, rim: optics.rim }, used: ++clock };
      if (disposed) { discard(entry); return; }
      maps.push(entry);
      if (slot.wanted && slot.wanted.key === box.key) mount(slot, entry);
    }, function () { slot.failed = box.key; }).then(function () {
      baking = false;
      if (!disposed) measure();
    });
  }

  // View visibility can change without resizing (notably when the player covers the home screen).
  // Observe only these existing nodes, never the catalog tree or tab motion.
  var visibility = new MutationObserver(function () { schedule(45); });
  [document.body, player, detail, document.getElementById('phud')].forEach(function (node) {
    if (node) visibility.observe(node, { attributes: true, attributeFilter: ['class'] });
  });
  function onVisibility() { schedule(30); }
  document.addEventListener('visibilitychange', onVisibility);
  function shutdown(event) {
    if (event.persisted) return;
    disposed = true; clearTimeout(timer);
    if (idleJob) { if (window.cancelIdleCallback) window.cancelIdleCallback(idleJob); else clearTimeout(idleJob); }
    resize.disconnect(); inView.disconnect(); visibility.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    slots.forEach(unmount); maps.forEach(discard); maps.length = 0;
    window.removeEventListener('pagehide', shutdown);
  }
  window.addEventListener('pagehide', shutdown);
  schedule(90);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startTVOptics);
else startTVOptics();
