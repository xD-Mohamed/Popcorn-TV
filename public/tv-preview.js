// Home and Details share one disposable preview decoder. The browser controls audible autoplay.
(function () {
  'use strict';
  var active = null, failures = [], LIMIT = 30000, HEIGHT = 1080, BITRATE = 6000000;
  function usableUrl(url) {
    if (typeof url !== 'string') return false;
    return /^https:\/\//i.test(url) || /^http:\/\/(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?\//i.test(url);
  }
  function choices(data, video) {
    if (!data || data.mode === 'embed' || data.mode === 'p2p' || (window.PopcornStreamHealth && PopcornStreamHealth.providerNotice(data))) return [];
    var items = (data.qualities || []).slice();
    if (data.url) items.push({ url: data.url, type: data.type, height: data.height, bitrate: data.bitrate, label: data.quality });
    var ranked = items.map(function (q) {
      var type = String(q.type || ''), hls = /hls|mpegurl/i.test(type) || /\.m3u8(?:[?#]|$)/i.test(q.url || '');
      var mime = hls ? 'application/vnd.apple.mpegurl' : /^video\//i.test(type) ? type : /\.webm(?:[?#]|$)/i.test(q.url || '') ? 'video/webm' : 'video/mp4';
      var h = +q.height || (/4k/i.test(q.label || '') ? 2160 : parseInt(q.label, 10)) || 0, rate = +q.bitrate || 0;
      var support = video.canPlayType(mime.replace(/,\s+/g, ',')), adaptive = hls && window.Hls && Hls.isSupported();
      if (!usableUrl(q.url) || h > HEIGHT || rate > BITRATE || (!support && !adaptive)) return null;
      return { url: q.url, hls: hls, h: h, rate: rate, mime: mime, confident: support === 'probably' || !!adaptive };
    }).filter(Boolean).sort(function (a,b) { return (+b.confident - +a.confident) || (+b.hls - +a.hls) || b.h - a.h || b.rate - a.rate; });
    if (!ranked.length) return [];
    var first = ranked[0], other = ranked.filter(function (v) { return v.url !== first.url; });
    var alternate = other.filter(function (v) { return v.mime !== first.mime || v.hls !== first.hls; })[0] || other[0];
    return alternate ? [first, alternate] : [first];
  }
  function viable(s) {
    return active === s && !document.hidden && s.options.current() && s.host.offsetWidth > 0;
  }
  function release(s) {
    clearTimeout(s.deadline); clearTimeout(s.fade); clearTimeout(s.end);
    s.retryAudio = null; s.afterDwell = null;
    if (s.controller) { s.controller.abort(); s.controller = null; }
    var v = s.video; s.video = null;
    if (v) v.onloadedmetadata = v.onseeked = v.onplaying = v.ontimeupdate = v.onerror = v.onended = null;
    if (s.hls) { s.hls.destroy(); s.hls = null; }
    if (v) {
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
      if (v.parentNode) v.parentNode.removeChild(v);
    }
  }
  function stop(reason, scope) {
    var s = active;
    if (!s || (scope && s.options.scope !== scope)) return;
    active = null; clearTimeout(s.delay); clearInterval(s.watch);
    if (s.observer) s.observer.disconnect();
    release(s); s.host.removeAttribute('data-preview-state');
    s.host.parentNode.removeAttribute('data-preview-playing');
    if (reason === 'unavailable' && s.options.scope !== 'manual') {
      failures.push({ key: s.key, until: Date.now() + 60000 });
      if (failures.length > 20) failures.shift();
    }
    if (s.options.onDone) s.options.onDone(!!s.played && (reason === 'complete' || reason === 'ended'), reason);
  }
  function next(s) {
    if (!viable(s)) { if (active === s) stop('left'); return; }
    var index = ++s.at; release(s);
    var resolve = s.steps[index];
    if (!resolve) { stop('unavailable'); return; }
    s.host.setAttribute('data-preview-state', 'loading');
    s.controller = window.AbortController ? new AbortController() : null;
    function current() { return viable(s) && s.at === index; }
    function failed() {
      if (!current()) return;
      if (s.played) stop('media error'); else next(s);
    }
    // Each lookup has one chance. An existing provider iframe never becomes a browsing preview.
    s.deadline = setTimeout(failed, resolve === s.options.trailer ? 2000 : s.options.scope === 'detail' ? 12000 : 5500);
    Promise.resolve().then(function () {
      return current() ? resolve(s.controller && s.controller.signal, current) : null;
    }).then(function (data) {
      if (!current()) return;
      if (!data) { failed(); return; }
      var v = document.createElement('video'), supported = choices(data, v);
      if (!supported.length) { failed(); return; }
      clearTimeout(s.deadline);
      function begin() { if (current()) loadPreviewMedia(s, data, v, supported[0], supported[1], current, failed); }
      if (s.dwellReady) begin(); else s.afterDwell = begin;
    }).catch(failed);
  }
  function loadPreviewMedia(s, data, v, choice, alternate, phaseCurrent, phaseFailed) {
    function current() { return phaseCurrent() && s.video === v; }
    function failed() { if (current()) phaseFailed(); }
    function unsupported() {
      if (!current()) return;
      if (!alternate || s.variantRetried || s.played) { failed(); return; }
      s.variantRetried = true;
      release(s);
      loadPreviewMedia(s, data, document.createElement('video'), alternate, null, phaseCurrent, phaseFailed);
    }
    clearTimeout(s.deadline); s.deadline = setTimeout(failed, 6000);
    s.video = v; s.host.appendChild(v);
    v.muted = false; v.defaultMuted = false; v.autoplay = false; v.loop = false;
    v.preload = 'metadata'; v.setAttribute('playsinline', '');
    v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    var beginning = 0, started = false, retriedAudio = false;
    function playRejected(error) {
      if (!current()) return;
      if (error && error.name === 'NotSupportedError') { unsupported(); return; }
      if (!error || error.name !== 'NotAllowedError') { failed(); return; }
      if (retriedAudio) { stop('audio blocked'); return; }
      clearTimeout(s.deadline);
      if (s.hls) s.hls.stopLoad();
      s.host.setAttribute('data-preview-state', 'gesture');
      if (s.options.onGestureRequired) s.options.onGestureRequired();
      s.retryAudio = function () {
        if (!current()) return;
        retriedAudio = true; started = false; s.retryAudio = null;
        if (s.hls) s.hls.startLoad(-1);
        s.deadline = setTimeout(failed, 6000);
        playVideo();
      };
    }
    function playVideo() {
      if (!current() || started) return;
      started = true;
      try { var p = v.play(); if (p && p.catch) p.catch(playRejected); } catch (e) { playRejected(e); }
    }
    v.onloadedmetadata = function () {
      if (!current() || started) return;
      var duration = v.duration;
      // Fresh samples can start with the first segment even before Tizen reports a finite duration.
      beginning = data.start > 0 ? Number(data.start) : 0;
      if (!isFinite(beginning) || (beginning && isFinite(duration) && duration > 0 && beginning >= duration - .25)) { failed(); return; }
      if (beginning > .25) { v.onseeked = playVideo; try { v.currentTime = beginning; } catch (e) { failed(); } }
      else playVideo();
    };
    v.onplaying = v.ontimeupdate = function () {
      if (!current() || !started || v.paused || !v.videoWidth || v.currentTime <= beginning + .03) return;
      if (!s.played) {
        s.played = true; clearTimeout(s.deadline);
        s.host.setAttribute('data-preview-state', 'playing'); s.host.parentNode.setAttribute('data-preview-playing', '1');
        if (s.options.onVerified) s.options.onVerified({url:choice.url, type:choice.hls ? 'hls' : choice.mime,
          start:beginning, trailer:s.steps[s.at] === s.options.trailer});
        if (s.options.onPlaying) s.options.onPlaying();
        s.fade = setTimeout(function () { if (current()) s.host.setAttribute('data-preview-state', 'ending'); }, LIMIT - 280);
        s.end = setTimeout(function () { if (current()) stop('complete'); }, LIMIT);
      }
      if (v.currentTime - beginning >= LIMIT / 1000) stop('complete');
    };
    v.onerror = function () {
      if (v.error && (v.error.code === 3 || v.error.code === 4)) unsupported();
      else failed();
    };
    v.onended = function () { if (current()) { if (s.played) stop('ended'); else failed(); } };
    var nativeHls = choice.hls && !choice.useMse && v.canPlayType('application/vnd.apple.mpegurl') &&
      /Tizen|SMART-TV|Safari/i.test(navigator.userAgent || '') && !/CriOS|Android/i.test(navigator.userAgent || '') &&
      (/Tizen|SMART-TV/i.test(navigator.userAgent || '') || !/Chrome|Chromium/i.test(navigator.userAgent || ''));
    if (nativeHls && !alternate && window.Hls && Hls.isSupported()) {
      alternate = {url:choice.url, hls:true, mime:choice.mime, useMse:true};
    }
    if (choice.hls && !nativeHls && window.Hls && Hls.isSupported()) {
      var h = s.hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 8, maxMaxBufferLength: 12,
        maxBufferSize: 10000000, backBufferLength: 0, maxLoadingDelay: 2, startLevel: -1,
        manifestLoadingMaxRetry: 0, levelLoadingMaxRetry: 0, fragLoadingMaxRetry: 0 });
      h.on(Hls.Events.MANIFEST_PARSED, function () {
        if (!current()) return;
        var cap = -1;
        (h.levels || []).forEach(function (level, i) { if (level.height <= HEIGHT && level.bitrate <= BITRATE) cap = i; });
        if (cap < 0) { failed(); return; }
        h.autoLevelCapping = cap;
      });
      h.on(Hls.Events.ERROR, function (_, error) { if (!error.fatal) return;
        if (error.type === 'mediaError' || /codec/i.test(error.details || '')) unsupported(); else failed(); });
      h.loadSource(choice.url); h.attachMedia(v);
    } else v.src = choice.url;
  }
  function start(options) {
    if (!options.host || !options.current() || document.hidden || (options.scope !== 'manual' && (
        (navigator.connection && (navigator.connection.saveData || /^(slow-2g|2g)$/.test(navigator.connection.effectiveType))) ||
        (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)))) return false;
    if (active && active.key === options.key && active.options.scope === options.scope && options.scope !== 'manual') return true;
    stop('replaced');
    if (options.scope !== 'manual' && failures.some(function (entry) { return entry.key === options.key && entry.until > Date.now(); })) return false;
    var s = active = { options: options, host: options.host, key: options.key, at: -1, played: false,
      scrollTop: options.scrollRoot ? options.scrollRoot.scrollTop : 0, dwellReady: options.scope !== 'detail',
      steps: options.replay ? [function () { return options.replay; }] :
        options.resume || !options.trailer ? [options.program, options.trailer].filter(Boolean) : [options.trailer, options.program] };
    s.host.setAttribute('data-preview-state', 'waiting');
    if (options.scope === 'detail') {
      settleDetail(s); next(s);  // start the exact-title lookup now, reveal only after the viewer settles
    } else if (options.scope === 'manual') next(s);
    else s.delay = setTimeout(function () { next(s); }, 2400);
    s.watch = setInterval(function () { if (active === s && !viable(s)) stop('left'); }, 450);
    if (window.MutationObserver && document.body) {
      s.observer = new MutationObserver(function () { if (active === s && !viable(s)) stop('covered'); });
      s.observer.observe(document.body, { childList: true, attributes: true, attributeFilter: ['data-drawer-open'] });
    }
    return true;
  }
  function settleDetail(s) {
    if (s.dwellReady) return;
    clearTimeout(s.delay);
    s.delay = setTimeout(function () {
      if (!viable(s)) { if (active === s) stop('left'); return; }
      s.dwellReady = true;
      var begin = s.afterDwell; s.afterDwell = null; if (begin) begin();
    }, 1600);
  }
  function episodeTarget(a, progress, historyEp, seasons, animeCount) {
    var ep = progress && Number(progress.ep) || historyEp || 1, at = progress && Number(progress.time) || 0;
    var dur = progress && Number(progress.dur) || 0, nearlyFinished = dur > 0 && at >= dur * .95;
    if (a.status === 'NOT_YET_RELEASED') return null;
    if (a.kind === 'tv') {
      var list = [], now = Date.now();
      (seasons || []).forEach(function (s) { (s.eps || []).forEach(function (e) {
        if (+s.s > 0 && +e.e > 0 && !(Date.parse(e.aired) > now)) list.push(s.s * 1000 + Number(e.e));
      }); });
      list.sort(function (left, right) { return left - right; });
      if (!list.length) return null;
      if (!progress && !historyEp) ep = list[0];
      var ix = list.indexOf(ep); if (ix < 0) return null;
      if (nearlyFinished && list[ix + 1]) { ep = list[ix + 1]; at = 0; }
    } else if (a.kind !== 'movie' && a.format !== 'MOVIE') {
      var count = animeCount(a);
      if (count && ep > count) return null;
      // Episode one is an exact-ID availability check for an already releasing title, even if the card lacks its count.
      if (!count && !at && !(ep === 1 && /^(RELEASING|FINISHED)$/.test(a.status || ''))) return null;
      if (nearlyFinished && ep < count) { ep++; at = 0; }
    }
    if (at && dur && at >= dur) return null;
    return { ep: ep, start: at > 0 ? at : 0 };
  }
  function startTitle(context) {
    var a = context.title, p = context.progress;
    if (!a || a.sports || a.kind === 'live' || a.status === 'NOT_YET_RELEASED') return false;
    function program(signal, stillCurrent) {
      var seasons = a.kind === 'tv' ? context.seasons(a, signal) : null;
      return Promise.resolve(seasons).then(function (ss) {
        if (!stillCurrent() || (signal && signal.aborted)) return null;
        var target = episodeTarget(a, p, context.historyEp, ss, context.animeCount);
        if (!target) return null;
        return Promise.resolve(context.source(a, target.ep, signal)).then(function (d) {
          if (!d || !d.url || (d.mode && d.mode !== 'direct')) return null;
          return { url: d.url, type: d.type, qualities: d.qualities, quality: d.quality, matched: d.matched, proxyUrl: d.proxyUrl,
            start: target.start };
        });
      });
    }
    context.program = program;
    context.key = context.scope + ':' + (a.kind || 'anime') + ':' + a.id + ':' + ((p && p.ep) || context.historyEp || 1);
    context.resume = !!(p && (p.time > 0 || p.ep > 1));
    return start(context);
  }
  function interrupt(e) {
    if (!active || active.retryAudio || active.options.scope === 'manual') return;
    if (active.options.scope === 'detail' && e && e.type === 'keydown' && e.keyCode >= 37 && e.keyCode <= 40) {
      settleDetail(active); return;
    }
    if (active.options.scope === 'detail' && e && e.type === 'pointerdown') return;
    stop('interaction');
  }
  function retryOnGesture(e) {
    var s = active;
    if (!s || !s.retryAudio || !e.isTrusted || e.repeat) return;
    if (!viable(s)) { stop('left'); return; }
    s.retryAudio();
  }
  document.addEventListener('keydown', interrupt, true);
  document.addEventListener('pointerdown', interrupt, true);
  // Bubble after the app handles navigation, while genuine user activation is still available.
  window.addEventListener('keydown', retryOnGesture);
  window.addEventListener('click', retryOnGesture);
  document.addEventListener('scroll', function (e) {
    var s = active;
    if (!s) return;
    if (e.target === document || (e.target === s.options.scrollRoot && e.target.scrollTop !== s.scrollTop)) stop('scroll');
  }, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop('hidden'); });
  window.addEventListener('pagehide', function () { stop('hidden'); });
  window.PopcornPreview = { start: startTitle, replay: start, stop: stop };
}());
