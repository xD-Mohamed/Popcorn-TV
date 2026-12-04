/* The drawer owns the D-pad only while open. Content retains its actual focused node. */
(function () {
  'use strict';
  var menu = document.getElementById('nav'), toggle = document.getElementById('drawerToggle');
  if (!menu || !toggle) return;
  var ctx, opened = false, previous = null, savedTab = '';
  function focusItem(b) {
    if (!b) return;
    ctx.focus(b, true);
    try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); }
  }
  function pageTarget() {
    var view = ctx.view(), all = view && view.querySelectorAll('.focusable');
    for (var i = 0; all && i < all.length; i++) if (all[i].offsetParent && !all[i].disabled && getComputedStyle(all[i]).visibility !== 'hidden') return all[i];
    return null;
  }
  function close(restore) {
    if (!opened) return;
    opened = false;
    document.body.removeAttribute('data-drawer-open'); menu.setAttribute('aria-hidden', 'true');
    toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open main menu');
    ctx.changed();
    if (menu.contains(document.activeElement)) document.activeElement.blur();
    if (ctx.state.focusEl && menu.contains(ctx.state.focusEl)) {
      ctx.state.focusEl.classList.remove('focused'); ctx.state.focusEl = null;
    }
    var saved = previous; previous = null;
    if (restore && ctx.state.tab === savedTab && ctx.allowed()) {
      var target = saved && document.body.contains(saved) && saved.offsetParent ? saved : pageTarget();
      if (target) ctx.focus(target, true);
    }
  }
  function open() {
    if (!ctx || opened || !ctx.allowed()) return false;
    previous = ctx.state.focusEl; savedTab = ctx.state.tab;
    opened = true;
    document.body.setAttribute('data-drawer-open',''); menu.setAttribute('aria-hidden','false');
    toggle.setAttribute('aria-expanded','true'); toggle.setAttribute('aria-label','Close main menu');
    ctx.changed();
    focusItem(menu.querySelector('.tab.active') || menu.querySelector('.tab'));
    return true;
  }
  function accepts(e) {
    if (opened && !ctx.allowed()) close(false);
    return opened ? menu.contains(e) : !menu.contains(e);
  }
  toggle.addEventListener('click', function () { if (opened) close(true); else open(); });
  toggle.addEventListener('keydown', function (e) {
    if (!opened && (e.keyCode === 13 || e.keyCode === 32)) { e.preventDefault(); e.stopPropagation(); open(); }
  });
  var scrim = document.getElementById('drawerScrim');
  scrim.addEventListener('click', function () { close(true); });
  scrim.addEventListener('wheel', function (e) {
    if (!opened || !e.deltaY) return;
    var view = ctx.view(), step = e.deltaMode === 2 ? view.clientHeight : e.deltaMode === 1 ? 20 : 1;
    e.preventDefault(); close(true); view.scrollTop += e.deltaY * step;
  }, { passive: false });
  var touchY = 0;
  scrim.addEventListener('touchstart', function (e) { if (e.touches.length) touchY = e.touches[0].clientY; }, { passive: true });
  scrim.addEventListener('touchmove', function (e) {
    if (!opened || !e.touches.length) return;
    var delta = touchY - e.touches[0].clientY;
    if (Math.abs(delta) < 6) return;
    e.preventDefault(); var view = ctx.view(); close(true); view.scrollTop += delta;
  }, { passive: false });
  document.addEventListener('keydown', function (e) {
    if (!opened) return;
    if (!ctx.allowed()) { close(false); return; }
    var k = e.keyCode, cur = ctx.state.focusEl;
    if (k !== 9 && k !== 37 && k !== 38 && k !== 39 && k !== 40 && k !== 13 && !ctx.back(k)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (ctx.back(k) || k === 39) { if (ctx.back(k)) ctx.state.lastBack = Date.now(); close(true); return; }
    if (k === 13) { if (!e.repeat && cur && menu.contains(cur)) ctx.activate(cur); return; }
    if (k === 37) return;
    var list = Array.prototype.filter.call(menu.querySelectorAll('.focusable'), function (b) { return b.offsetParent && !b.disabled; });
    var at = list.indexOf(cur), step = k === 38 || (k === 9 && e.shiftKey) ? -1 : 1;
    var next = k === 9 ? (at + step + list.length) % list.length : Math.max(0, Math.min(list.length - 1, at + step));
    focusItem(list[next]);
  }, true);
  window.TVDrawer = { bind: function (app) { ctx = app; }, open: open, close: close, accepts: accepts,
    isOpen: function () { return opened; }, ready: function () { return !!ctx; }, pageTarget: pageTarget };
}());
