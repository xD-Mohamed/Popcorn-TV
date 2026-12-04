// A visible tile uses its supplied artwork; only the active hero or detail backdrop seeks a decoded HD replacement.
(function (root) {
  'use strict';
  var cache = [], jobs = [], running = 0;
  // A stale catalogue row can carry the IMDb ID of an entirely different film.
  // Keep local artwork when the enrichment record contradicts both title and year.
  function matchesMetadata(title, meta) {
    if (!title || !meta || (meta.id && String(meta.id) !== String(title.id))) return false;
    var wantedYear = parseInt(title.year, 10), foundYear = parseInt(meta.releaseInfo || meta.year || meta.released, 10);
    if (!wantedYear || !foundYear || Math.abs(wantedYear - foundYear) <= 2) return true;
    function name(value) { return String(value || '').toLowerCase().replace(/[\s.,:!?'’–—-]+/g, ' ').trim(); }
    var wanted = name(title.title), found = name(meta.name || meta.title);
    return !!wanted && wanted === found;
  }
  function unique(urls) {
    var out = [];
    urls.forEach(function (value) {
      if (typeof value !== 'string') return;
      var url = value.trim().replace(/^\/\//, 'https://');
      if (/^(https?:\/\/|data:image\/)/i.test(url) && out.indexOf(url) < 0) out.push(url);
    });
    return out;
  }
  function read(title) {
    var id = String(title.id || ''), anime = title.kind === 'anime';
    if (anime ? !/^\d+$/.test(id) : !/^tt\d+$/.test(id)) return Promise.resolve([]);
    if (!anime) return movieMeta(title).then(function (m) {
      return m ? unique(tileImages({ id: id, cover: m.poster, banner: m.background }, false)) : [];
    });
    var ctrl = root.AbortController ? new AbortController() : null;
    var options = ctrl ? { signal: ctrl.signal } : {};
    var url = 'https://graphql.anilist.co'; options.method = 'POST';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify({ query: 'query($id:Int){Media(id:$id,type:ANIME){id coverImage{extraLarge large medium} bannerImage}}', variables: { id: Number(id) } });
    return new Promise(function (resolve) {
      var timeout = setTimeout(function () { if (ctrl) ctrl.abort(); resolve([]); }, 4500);
      fetch(url, options).then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
        clearTimeout(timeout);
        var a = d.data && d.data.Media, c = a && a.coverImage || {};
        resolve(a && String(a.id) === id ? unique(tileImages({ id: id, cover: c.extraLarge, coverSm: c.large || c.medium, banner: a.bannerImage }, false)) : []);
      }).catch(function () { clearTimeout(timeout); resolve([]); });
    });
  }
  function pump() {
    if (running >= 2 || !jobs.length) return;
    var job = jobs.shift(); running++;
    read(job.title).then(function (urls) {
      job.entry.until = Date.now() + (urls.length ? 600000 : 60000);
      job.resolve(urls); running--; pump();
    });
  }
  function lookup(title) {
    var key = title.kind + ':' + title.id, now = Date.now();
    for (var i = 0; i < cache.length; i++) if (cache[i].key === key && cache[i].until > now) return cache[i].promise;
    if (jobs.length >= 12) return Promise.resolve([]);
    var entry = { key: key, until: Infinity };
    entry.promise = new Promise(function (resolve) { jobs.push({ entry: entry, title: title, resolve: resolve }); });
    cache.push(entry); if (cache.length > 80) cache.shift();
    pump(); return entry.promise;
  }
  // The tile's physical target is roughly twice its CSS width. Recompute once on resize.
  var screenW = root.innerWidth || 1920, screenH = root.innerHeight || 1080;
  if (root.addEventListener) root.addEventListener('resize', function () { screenW = root.innerWidth; screenH = root.innerHeight; });
  function metaSize(url, id, kind, size) {
    var m = /^https:\/\/images\.metahub\.space\/(poster|background)\/(small|medium|large|original)\/(tt\d+)\/img(\?[^#]*)?$/.exec(url || '');
    return m && m[1] === kind && m[3] === String(id) ? 'https://images.metahub.space/' + kind + '/' + size + '/' + id + '/img' + (m[4] || '') : '';
  }
  function tileImages(a, wide) {
    var w = screenW * .24, size = w <= 300 ? 'small' : w <= 540 ? 'medium' : 'large';
    var poster = metaSize(a.cover || a.coverSm, a.id, 'poster', size);
    var covers = w > 320 ? [a.cover, a.coverSm] : [a.coverSm, a.cover];
    if (poster) covers.unshift(poster);
    var thumb = wide && metaSize(a.banner, a.id, 'background', 'small');
    return wide ? (thumb ? [thumb, a.banner] : [a.banner]).concat(covers) : covers.concat([a.banner]);
  }
  function requestJson(url) {
    var ctl = root.AbortController ? new AbortController() : null;
    return new Promise(function (resolve) {
      var timer = setTimeout(function () { if (ctl) ctl.abort(); resolve(null); }, 4500);
      fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { clearTimeout(timer); resolve(d); }, function () { clearTimeout(timer); resolve(null); });
    });
  }
  var records = [], candidateCache = [], resolved = [], activeArt = false, pendingArt = null;
  function cached(list, limit, key, load, current) {
    for (var i = list.length - 1; i >= 0; i--) {
      if (Date.now() >= list[i].until) list.splice(i, 1);
      else if (list[i].key === key) return list[i].promise;
    }
    var entry = { key: key, until: Infinity };
    entry.promise = load().then(function (v) { entry.until = !v && current && !current() ? 0 : Date.now() + (v ? 600000 : 45000); return v; },
      function () { entry.until = Date.now() + 45000; return null; });
    list.push(entry); if (list.length > limit) list.shift(); return entry.promise;
  }
  function movieMeta(a) {
    if (!a || !/^(movie|tv)$/.test(a.kind) || !/^tt\d+$/.test(String(a.id))) return Promise.resolve(null);
    return cached(records, 3, a.kind + ':' + a.id, function () {
      return requestJson('https://v3-cinemeta.strem.io/meta/' + (a.kind === 'tv' ? 'series' : 'movie') + '/' + a.id + '.json').then(function (d) {
        var m = d && d.meta; return m && String(m.imdb_id || m.id) === String(a.id) ? m : null;
      });
    }).then(function (m) { return m && matchesMetadata(a, m) ? m : null; });
  }
  function animeFanart(a) {
    if (!/^\d+$/.test(String(a.id))) return Promise.resolve(null);
    return cached(candidateCache, 32, 'anime:' + a.id, function () {
      return requestJson('https://api.ani.zip/mappings?anilist_id=' + encodeURIComponent(a.id)).then(function (d) {
        if (!d || !d.mappings || String(d.mappings.anilist_id) !== String(a.id)) return null;
        var art = (d.images || []).filter(function (x) { return x && x.coverType === 'Fanart' && /^https:\/\//.test(x.url); });
        return art.length ? unique(art.map(function (x) { return x.url; })).slice(0, 2) : null;
      });
    });
  }
  function target(stage) {
    var scale = Math.min(2, root.devicePixelRatio || 1);
    return { w: Math.min(3840, screenW * scale), h: Math.min(2160, screenH * scale * (stage === 'hero' ? .66 : 1)) };
  }
  function score(image, area) {
    return image && image.w && image.h && image.w / image.h >= 1.32 ? Math.min(image.w / area.w, image.h / area.h) : 0;
  }
  function fitted(image, stage) { return !!(image && image.w && image.h && score(image, target(stage)) < .52); }
  function decode(url) {
    return new Promise(function (resolve) {
      var img = new root.Image(), done = false;
      function finish(ok) {
        if (done) return; done = true; clearTimeout(timer); img.onload = img.onerror = null;
        resolve(ok && img.naturalWidth && img.naturalHeight ? { url: url, w: img.naturalWidth, h: img.naturalHeight } : null);
      }
      var timer = setTimeout(function () { finish(false); }, 4500);
      img.decoding = 'async'; img.onerror = function () { finish(false); };
      img.onload = function () { if (img.decode) img.decode().then(function () { finish(true); }, function () { finish(false); }); else finish(true); };
      img.src = url;
    });
  }
  function improve(a, stage, base, current, extra, apply) {
    var area = target(stage), initial = score(base, area);
    if (!a || !current() || initial >= .97) return;
    var id = a.kind + ':' + a.id + ':' + String(a.title || '') + ':' + (a.year || '') + ':' + area.w + ':' + area.h;
    pendingArt = function () {
      if (!current()) return Promise.resolve();
      return cached(resolved, 32, id, function () {
        var best = null, tried = {};
        function choose(urls) {
          var url = (urls || []).filter(function (u) { return u && u !== (base && base.url) && !tried[u]; })[0];
          if (!url || !current()) return Promise.resolve(best);
          tried[url] = true;
          return decode(url).then(function (im) {
            if (im && im.w >= Math.min(area.w, 800) && im.h >= Math.min(area.h, 450) &&
                score(im, area) > Math.max(score(best, area), initial * 1.06)) best = im;
            return score(best, area) >= .97 ? best : choose(urls);
          });
        }
        if (a.kind === 'anime') return animeFanart(a).then(choose);
        return movieMeta(a).then(function (m) {
          if (!m || !current()) return null;
          var size = area.w > 2250 ? 'original' : 'large';
          return choose(unique([metaSize(m.background, a.id, 'background', size), m.background])).then(function (im) {
            if (score(im, area) >= .97 || !current() || !extra) return im;
            return new Promise(function (resolve) {
              var timer = setTimeout(function () { resolve(null); }, 2800);
              extra(a).then(function (x) { clearTimeout(timer); resolve(x); }, function () { clearTimeout(timer); resolve(null); });
            }).then(function (x) { return choose(x && String(x.id) === String(a.id) ? unique([x.bg]) : []); });
          });
        });
      }, current).then(function (im) { if (im && current() && score(im, area) > initial * 1.06) apply(im); });
    };
    pumpArt();
  }
  function pumpArt() {
    if (activeArt || !pendingArt) return;
    var next = pendingArt; pendingArt = null; activeArt = true;
    function done() { activeArt = false; pumpArt(); }
    next().then(done, done);
  }
  root.PopcornArt = { unique: unique, lookup: lookup, matchesMetadata: matchesMetadata,
    tileImages: tileImages, fitted: fitted, movieMeta: movieMeta, improve: improve,
    better: function (a, b, stage) { var area = target(stage); return score(a, area) > score(b, area) * 1.06; } };
}(window));
