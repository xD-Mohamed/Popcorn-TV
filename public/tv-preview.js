// One independently muted, disposable decoder for the details and Home artwork.
(function () {
  'use strict';
  var active = null, failures = [], commonsCache = [], LIMIT = 30000, HEIGHT = 1080, BITRATE = 6000000;
  function usableUrl(url) {
    if (typeof url !== 'string') return false;
    return /^https:\/\//i.test(url) || /^http:\/\/(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?\//i.test(url);
  }
  function choices(data, video) {
    if (!data || data.mode === 'embed' || data.mode === 'p2p') return null;
    var items = (data.qualities || []).slice();
    if (data.url) items.push({ url: data.url, type: data.type, height: data.height, bitrate: data.bitrate, label: data.quality });
    return items.map(function (q) {
      var type = String(q.type || ''), hls = /hls|mpegurl/i.test(type) || /\.m3u8(?:[?#]|$)/i.test(q.url || '');
      var mime = hls ? 'application/vnd.apple.mpegurl' : /^video\//i.test(type) ? type : /\.webm(?:[?#]|$)/i.test(q.url || '') ? 'video/webm' : 'video/mp4';
      var h = +q.height || (/4k/i.test(q.label || '') ? 2160 : parseInt(q.label, 10)) || 0, rate = +q.bitrate || 0;
      if (!usableUrl(q.url) || h > HEIGHT || rate > BITRATE ||
          (!video.canPlayType(mime) && !(hls && window.Hls && Hls.isSupported()))) return null;
      return { url: q.url, hls: hls, h: h, rate: rate };
    }).filter(Boolean).sort(function (a,b) { return (+b.hls - +a.hls) || b.h - a.h || b.rate - a.rate; })[0] || null;
  }
  function commonsTrailer(a, signal, current) {
    // Wikidata P10 is generic footage. Require the trailer role (Q622550), exact catalog ID,
    // and public-domain/CC0 rights on the specific Commons file before decoding anything.
    var movie = a.kind === 'movie' || a.kind === 'tv', id = String(a.id || ''), key = (movie ? 'imdb:' : 'anilist:') + id;
    if (!window.fetch || !(movie ? /^tt\d+$/.test(id) : /^[1-9]\d*$/.test(id))) return null;
    var cached = commonsCache.filter(function (row) { return row.key === key && row.until > Date.now(); })[0];
    if (cached) return cached.value;
    function get(url) {
      return fetch(url, { signal: signal || undefined, credentials: 'omit' }).then(function (r) {
        if (!r.ok) throw new Error('Trailer metadata unavailable'); return r.json();
      });
    }
    var query = 'SELECT ?file WHERE { ?film wdt:' + (movie ? 'P345' : 'P8729') + ' "' + id +
      '"; p:P10 ?statement. ?statement ps:P10 ?file; pq:P3831 wd:Q622550. } LIMIT 1';
    return get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query)).then(function (data) {
      var row = data.results && data.results.bindings && data.results.bindings[0];
      var match = row && row.file && /^https?:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/(.+)$/i.exec(row.file.value);
      if (!match || !current()) return null;
      var filename = decodeURIComponent(match[1]);
      if (!/\.(webm|ogv|mp4|m4v)$/i.test(filename) || filename.length > 250) return null;
      return get('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&uselang=en&prop=videoinfo' +
        '&viprop=url%7Cmime%7Csize%7Cderivatives%7Cextmetadata&viextmetadatafilter=LicenseShortName&titles=' +
        encodeURIComponent('File:' + filename)).then(function (description) {
        var pages = description.query && description.query.pages || {}, page = pages[Object.keys(pages)[0]];
        var v = page && page.videoinfo && page.videoinfo[0], rights = v && v.extmetadata && v.extmetadata.LicenseShortName;
        if (!rights || !/^(public domain|CC0(?: 1\.0)?)$/i.test(rights.value)) return null;
        var variants = [{ url: v.url, type: v.mime, height: v.height }].concat((v.derivatives || []).map(function (x) {
          return { url: x.src, type: x.type, height: x.height, bitrate: x.bandwidth };
        })).filter(function (x) { return /^https:\/\/upload\.wikimedia\.org\//i.test(x.url || '') && /^video\//i.test(x.type || ''); });
        return variants.length ? { qualities: variants } : null;
      });
    }).then(function (value) {
      if (current()) {
        commonsCache.push({ key: key, value: value, until: Date.now() + (value ? 3600000 : 600000) });
        if (commonsCache.length > 32) commonsCache.shift();
      }
      return value;
    });
  }
  function viable(s) {
    return active === s && !document.hidden && s.options.current() && s.host.offsetWidth > 0;
  }
  function release(s) {
    clearTimeout(s.deadline); clearTimeout(s.fade); clearTimeout(s.end);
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
    release(s); s.host.removeAttribute('data-preview-state');
    s.host.parentNode.removeAttribute('data-preview-playing');
    if (reason === 'unavailable') {
      failures.push({ key: s.options.key, until: Date.now() + 60000 });
      if (failures.length > 20) failures.shift();
    }
    if (s.options.onDone) s.options.onDone(!!s.played && (reason === 'complete' || reason === 'ended'));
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
      if (s.played) stop('ended'); else next(s);
    }
    // Each lookup has one chance. An existing provider iframe never becomes a browsing preview.
    s.deadline = setTimeout(failed, s.steps[index] === s.options.trailer ? 2000 : 5500);
    Promise.resolve().then(function () {
      return current() ? resolve(s.controller && s.controller.signal, current) : null;
    }).then(function (data) {
      if (!current()) return;
      var v = document.createElement('video'), choice = choices(data, v);
      if (!choice) { failed(); return; }
      clearTimeout(s.deadline); s.deadline = setTimeout(failed, 6000);
      s.video = v; s.host.appendChild(v);
      v.muted = true; v.defaultMuted = true; v.volume = 0; v.autoplay = false; v.loop = false;
      v.preload = 'metadata'; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      var beginning = 0, started = false;
      function playVideo() {
        if (!current() || started) return;
        started = true;
        try { var p = v.play(); if (p && p.catch) p.catch(failed); } catch (e) { failed(); }
      }
      v.onloadedmetadata = function () {
        if (!current() || started) return;
        var duration = v.duration;
        if (!isFinite(duration) || duration <= 0) { failed(); return; }
        // A saved timestamp must still exist in this cut. Fresh content samples stay near its beginning.
        beginning = data.start > 0 ? Number(data.start) : data.sample ? Math.min(45, duration * .04) : 0;
        if (!isFinite(beginning) || beginning >= duration - .25) { failed(); return; }
        if (beginning > .25) { v.onseeked = playVideo; try { v.currentTime = beginning; } catch (e) { failed(); } }
        else playVideo();
      };
      v.onplaying = v.ontimeupdate = function () {
        if (!current() || !started || v.paused || !v.videoWidth || v.currentTime <= beginning + .03) return;
        if (!s.played) {
          s.played = true; clearTimeout(s.deadline);
          s.host.setAttribute('data-preview-state', 'playing'); s.host.parentNode.setAttribute('data-preview-playing', '1');
          if (s.options.onPlaying) s.options.onPlaying();
          s.fade = setTimeout(function () { if (current()) s.host.setAttribute('data-preview-state', 'ending'); }, LIMIT - 280);
          s.end = setTimeout(function () { if (current()) stop('complete'); }, LIMIT);
        }
        if (v.currentTime - beginning >= LIMIT / 1000) stop('complete');
      };
      v.onerror = failed;
      v.onended = function () { if (current()) { if (s.played) stop('ended'); else failed(); } };
      if (choice.hls && window.Hls && Hls.isSupported()) {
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
        h.on(Hls.Events.ERROR, function (_, error) { if (error.fatal) failed(); });
        h.loadSource(choice.url); h.attachMedia(v);
      } else v.src = choice.url;
    }).catch(failed);
  }
  function start(options) {
    if (!options.host || !options.current() || document.hidden ||
        (navigator.connection && (navigator.connection.saveData || /^(slow-2g|2g)$/.test(navigator.connection.effectiveType))) ||
        (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return false;
    stop('replaced');
    if (failures.some(function (entry) { return entry.key === options.key && entry.until > Date.now(); })) return false;
    var s = active = { options: options, host: options.host, at: -1, played: false,
      steps: options.resume ? [options.program, options.trailer] : [options.trailer, options.program] };
    s.steps.push(function (signal, current) { return commonsTrailer(options.title, signal, current); });
    s.host.setAttribute('data-preview-state', 'waiting');
    s.delay = setTimeout(function () { next(s); }, options.scope === 'home' ? 2400 : 1100);
    s.watch = setInterval(function () { if (active === s && !viable(s)) stop('left'); }, 450);
    return true;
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
      if ((!count && !at) || (count && ep > count)) return null;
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
          return { url: d.url, type: d.type, qualities: d.qualities, quality: d.quality,
            start: target.start, sample: !target.start };
        });
      });
    }
    context.program = program;
    context.key = (a.kind || 'anime') + ':' + a.id + ':' + ((p && p.ep) || context.historyEp || 1);
    context.resume = !!(p && (p.time > 0 || p.ep > 1));
    return start(context);
  }
  document.addEventListener('keydown', function () { stop('key'); }, true);
  document.addEventListener('pointerdown', function () { stop('pointer'); }, true);
  document.addEventListener('scroll', function (e) {
    if (active && (e.target === document || e.target.id === 'dScroll' || e.target.id === 'viewHome')) stop('scroll');
  }, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop('hidden'); });
  window.addEventListener('pagehide', function () { stop('hidden'); });
  window.PopcornPreview = { start: startTitle, stop: stop };
}());
