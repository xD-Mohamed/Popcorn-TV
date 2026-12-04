/* Incremental, windowed shelves for the full TV catalogue. ES5 for older Tizen engines. */
(function () {
  'use strict';
  var seasons = ['Winter', 'Spring', 'Summer', 'Fall'];
  var genres = {
    anime: ['Adventure', 'Mystery', 'Sports', 'Drama', 'Sci-Fi', 'Music', 'Slice of Life', 'Thriller', 'Supernatural', 'Psychological', 'Comedy', 'Romance', 'Fantasy', 'Action'],
    movies: ['Adventure', 'Mystery', 'Family', 'Crime', 'Animation', 'Music', 'Western', 'Documentary', 'War', 'Romance', 'Fantasy', 'Thriller', 'Horror', 'Sci-Fi'],
    tv: ['Thriller', 'Comedy', 'Adventure', 'History', 'Family', 'Documentary', 'Fantasy', 'Sci-Fi', 'Animation', 'Horror', 'Drama', 'Crime', 'Mystery']
  };
  var labels = { anime: 'anime', movies: 'movies', tv: 'series' };
  var cache = Object.create(null), recent = [], active = null;
  function definition(mode, n, date) {
    var list = genres[mode], year = date.getUTCFullYear(), g = list[n];
    if (g) return { mode: mode, genre: g, title: g + ' ' + labels[mode], rated: n % 3 === 1 };
    n -= list.length;
    if (n === 0) return { mode: mode, title: 'More top-rated ' + labels[mode], rated: true, page: 2 };
    if (n === 1) return { mode: mode, title: 'More trending ' + labels[mode], page: 2 };
    n -= 2;
    if (mode === 'anime') {
      var quarter = year * 4 + Math.floor(date.getUTCMonth() / 3) - n;
      var season = seasons[quarter % 4], y = Math.floor(quarter / 4);
      if (y < 1970) return null;
      return { mode: mode, year: y, season: season, title: season + ' ' + y + ' anime' };
    }
    year -= n;
    return year < 1950 ? null : { mode: mode, year: year, title: (mode === 'tv' ? 'Series' : 'Movies') + ' of ' + year };
  }
  function json(url) {
    return new Promise(function (resolve, reject) {
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); reject(new Error('Catalogue timeout')); }, 6500);
      fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        if (!r.ok) throw new Error('Catalogue HTTP ' + r.status);
        return r.json();
      }).then(function (d) { clearTimeout(timer); resolve(d); }, function (e) { clearTimeout(timer); reject(e); });
    });
  }
  function cinema(q) {
    var tv = q.mode === 'tv', path = q.year ? 'year' : q.rated ? 'imdbRating' : 'top', args = [];
    if (q.year || q.genre) args.push('genre=' + encodeURIComponent(q.year || q.genre));
    if (q.page) args.push('skip=' + (q.page - 1) * 50);
    return json('https://v3-cinemeta.strem.io/catalog/' + (tv ? 'series' : 'movie') + '/' + path + (args.length ? '/' + args.join('&') : '') + '.json').then(function (d) {
      return (d.metas || []).filter(function (m) { return m.poster && /^tt\d+$/.test(m.imdb_id || m.id); }).map(function (m) {
        return { id: m.imdb_id || m.id, kind: tv ? 'tv' : 'movie', title: m.name, cover: m.poster, banner: m.background,
          description: (m.description || '').slice(0, 550), year: parseInt(m.year || m.releaseInfo, 10) || null, genres: m.genres || [],
          format: tv ? 'TV Show' : 'Movie', score: m.imdbRating, runtime: m.runtime, cast: (m.cast || []).slice(0, 6) };
      });
    });
  }
  function kitsu(q) {
    var fields = 'canonicalTitle,titles,posterImage,coverImage,synopsis,episodeCount,averageRating,startDate,subtype,status,nsfw,mappings,categories';
    var args = ['include=mappings,categories', 'fields[anime]=' + fields, 'fields[mappings]=externalSite,externalId', 'fields[categories]=title',
      'filter[ageRating]=G,PG,R', 'sort=' + (q.rated ? '-averageRating' : '-userCount'), 'page[limit]=20', 'page[offset]=' + ((q.page || 1) - 1) * 20];
    if (q.genre) args.push('filter[categories]=' + encodeURIComponent(q.genre.toLowerCase().replace(/[^a-z0-9]+/g, '-')));
    if (q.year) args.push('filter[year]=' + q.year);
    return json('https://kitsu.io/api/edge/anime?' + args.join('&')).then(function (d) {
      var byId = {}, out = [];
      (d.included || []).forEach(function (x) { byId[x.type + '/' + x.id] = x.attributes; });
      (d.data || []).forEach(function (x) {
        var a = x.attributes || {}, rel = x.relationships || {}, al = 0, mal = 0, tags = [];
        if (q.year && (parseInt(a.startDate, 10) !== q.year || seasons[Math.floor((Number(String(a.startDate).slice(5, 7)) - 1) / 3)] !== q.season)) return;
        ((rel.mappings || {}).data || []).forEach(function (r) {
          var m = byId[r.type + '/' + r.id]; if (!m) return;
          if (m.externalSite === 'anilist/anime') al = +m.externalId;
          if (m.externalSite === 'myanimelist/anime') mal = +m.externalId;
        });
        if (!al || a.nsfw || !a.posterImage) return;
        ((rel.categories || {}).data || []).forEach(function (r) { var t = byId[r.type + '/' + r.id]; if (t && t.title) tags.push(t.title); });
        var t = a.titles || {}, p = a.posterImage, b = a.coverImage || {};
        out.push({ id: al, mal: mal, kind: 'anime', title: t.en || a.canonicalTitle || t.en_jp, titleRomaji: t.en_jp, cover: p.large || p.original,
          coverSm: p.medium || p.small, banner: b.large || b.original, description: (a.synopsis || '').slice(0, 550), episodes: a.episodeCount,
          year: parseInt(a.startDate, 10) || null, format: String(a.subtype || '').toUpperCase(), score: Math.round(+a.averageRating) || null, genres: tags });
      });
      return out;
    });
  }
  function fetchShelf(q, anime) {
    var key = q.mode + ':' + q.title;
    if (cache[key]) return Promise.resolve(cache[key]);
    var request = q.mode === 'anime' ? anime(q).then(function (items) { return items.length ? items : kitsu(q); }, function () { return kitsu(q); }) : cinema(q);
    return request.then(function (items) {
      if (items.length) {
        if (!cache[key]) recent.push(key);
        cache[key] = items; if (recent.length > 30) delete cache[recent.shift()];
      }
      return items;
    });
  }
  function stop() {
    var f = active; active = null;
    if (!f) return;
    f.ctx.root.removeEventListener('scroll', f.schedule); window.removeEventListener('resize', f.schedule);
    if (f.raf) cancelAnimationFrame(f.raf);
    if (f.measure) f.measure.disconnect();
    f.slots.forEach(function (s) { if (s.row || s.draft) f.ctx.discard(s.row || s.draft); });
    if (f.host.parentNode) f.host.parentNode.removeChild(f.host);
  }
  function start(ctx) {
    stop();
    var host = document.createElement('div'), more = document.createElement('button');
    host.className = 'catalogue-tail'; more.className = 'btn focusable catalogue-more'; more.textContent = 'More titles';
    host.appendChild(more); ctx.box.appendChild(host);
    var f = active = { ctx: ctx, host: host, slots: [], seen: Object.create(null), center: -1, seed: 0, index: 0, busy: false, raf: 0, retry: false };
    if (window.ResizeObserver) f.measure = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) {
        var s = f.slots[entry.target.__shelfIndex];
        if (s && s.row && entry.contentRect.height > 0) s.height = entry.contentRect.height;
      });
    });
    var initial = ctx.box.querySelectorAll('.card'), modes = ctx.modes, date = new Date(), hidden = ctx.hidden || {};
    for (var i = 0; i < initial.length; i++) if (initial[i].__anime) f.seen[ctx.key(initial[i].__anime)] = true;
    function prepare(i) {
      var s = f.slots[i]; if (!s || s.row) return true;
      var wide = ctx.mixed && s.mode !== 'anime';
      if (!s.draft) { s.draft = ctx.row(s.title, [], wide); s.track = s.draft.querySelector('.track'); }
      var deadline = performance.now() + 3, count = 0;
      while (s.track.children.length < s.items.length && count++ < 8) {
        s.track.appendChild(ctx.card(s.items[s.track.children.length], wide));
        if (performance.now() >= deadline) break;
      }
      if (s.track.children.length < s.items.length) return false;
      s.row = s.draft; s.draft = null; s.el.style.height = ''; s.el.appendChild(s.row);
      if (f.measure) f.measure.observe(s.el);
      if (s.left) s.track.scrollLeft = s.left;
      return true;
    }
    function trim(i) {
      var evict = [], focus = ctx.focus(), returning = ctx.returnFocus();
      f.slots.forEach(function (s, j) {
        if (Math.abs(j - i) <= 2) return;
        if (s.draft) { ctx.discard(s.draft); s.draft = s.track = null; }
        if (!s.row || s.el.contains(focus) || s.el.contains(returning)) return;
        var h = f.measure && s.height || s.el.offsetHeight;
        if (h) evict.push({ s: s, h: h, left: s.track.scrollLeft });
      });
      evict.forEach(function (entry) {
        var s = entry.s; s.left = entry.left; s.el.style.height = entry.h + 'px';
        if (f.measure) f.measure.unobserve(s.el);
        ctx.discard(s.row); s.el.removeChild(s.row); s.row = s.track = null;
      });
    }
    function append(title, items, mode, limit) {
      if (hidden[title]) return false;
      items = ctx.seriesRow(items, limit, f.seen);
      var fresh = [], keys = [];
      for (var j = 0; j < items.length && fresh.length < limit; j++) {
        var a = items[j]; if (!a || !a.id || !a.title || !a.cover) continue;
        var key = ctx.key(a); if (f.seen[key] || keys.indexOf(key) >= 0) continue;
        fresh.push(a); keys.push(key);
      }
      if (!fresh.length) return false;
      keys.forEach(function (key) { f.seen[key] = true; });
      var slot = document.createElement('div'), index = f.slots.length;
      slot.className = 'catalogue-slot'; slot.__shelfIndex = index;
      slot.style.cssText = 'display:flex;flex-direction:column;height:' + (ctx.mixed && mode !== 'anime' ? '17' : '25') + 'rem';
      host.insertBefore(slot, more); f.slots.push({ el: slot, title: title, items: fresh, mode: mode, row: null, left: 0 });
      return true;
    }
    function next() {
      if (!modes.length) return null;
      var n = f.index++, mode = modes[n % modes.length];
      return definition(mode, Math.floor(n / modes.length), date);
    }
    function grow(manual) {
      if (f.busy || active !== f || (f.retry && !manual)) return;
      f.retry = false; f.busy = true;
      var from = f.slots.length, count = 0;
      while (f.seed < ctx.seed.length && count < 4) {
        var s = ctx.seed[f.seed++]; if (append(s.title, s.items, s.mode, 24)) count++;
      }
      function finish(failed, end) {
        if (active !== f) return;
        f.busy = false; f.retry = failed;
        more.textContent = failed ? 'Retry more titles' : 'More titles';
        if (end) more.style.display = 'none';
        if (count && f.slots.length > from && ctx.focus() === more) deferMove(more, from, 0);
        if (!failed && !end && f.slots.length > from) f.schedule();
      }
      if (count || !modes.length) { finish(false, !modes.length && f.seed === ctx.seed.length); return; }
      more.textContent = 'Loading more titles…';
      var startIndex = f.index, errors = 0;
      function batch(attempt) {
        var jobs = [];
        for (var j = 0; j < (modes.length === 1 ? 4 : modes.length); j++) {
          var q = next(); if (!q) continue;
          (function (d) {
            jobs.push(fetchShelf(d, ctx.anime).then(function (items) {
              if (active !== f) return;
              var at = f.slots.length;
              if (append(d.title, items, d.mode, 16) && ctx.visible() && ctx.focus() === more && !f.pending) deferMove(more, at, 0);
            }, function () { errors++; }));
          }(q));
        }
        if (!jobs.length) { finish(false, true); return; }
        Promise.all(jobs).then(function () {
          if (active !== f) return;
          if (f.slots.length > from) { finish(false, false); return; }
          if (errors === jobs.length && attempt === 0) { f.index = startIndex; finish(true, false); return; }
          if (attempt < 2) { batch(attempt + 1); return; }
          finish(true, false);
        });
      }
      batch(0);
    }
    function slotOf(e) {
      var row = e && e.parentNode && e.parentNode.parentNode, slot = row && row.parentNode;
      return slot && slot.parentNode === host && slot.__shelfIndex !== undefined ? slot.__shelfIndex : -1;
    }
    function xCenter(e) { var r = e.getBoundingClientRect(); return r.width ? r.left + r.width / 2 : NaN; }
    function nearest(track, x) {
      var cards = track.children, lo = 0, hi = cards.length - 1, bad = false;
      if (hi < 0) return null;
      while (lo < hi) {
        var mid = (lo + hi) >> 1, px = xCenter(cards[mid]);
        if (isNaN(px)) { bad = true; break; }
        if (px < x) lo = mid + 1; else hi = mid;
      }
      var right = xCenter(cards[lo]), left = lo ? xCenter(cards[lo - 1]) : -Infinity;
      if (!bad && !isNaN(right) && !isNaN(left)) return lo && x - left <= right - x ? cards[lo - 1] : cards[lo];
      var target = null, best = Infinity;
      for (var j = 0; j < cards.length; j++) {
        var d = Math.abs(xCenter(cards[j]) - x); if (d < best) { best = d; target = cards[j]; }
      }
      return target;
    }
    function deferMove(from, at, x) {
      f.pending = { from: from, at: at, x: x, delta: from === more ? 1 : f.direction }; f.schedule();
    }
    function step(from, at, x) {
      var s = f.slots[at];
      if (s && s.row) { var target = nearest(s.track, x); if (target) ctx.select(target); }
      else if (s) deferMove(from, at, x);
      else if (more.offsetParent) ctx.select(more);
      return true;
    }
    function tick() {
      f.raf = 0; if (active !== f || !ctx.visible() || !host.parentNode) { f.pending = null; return; }
      var intent = f.pending;
      if (intent && ctx.focus() !== intent.from) f.pending = intent = null;
      if (intent) {
        if (f.center !== intent.at) { f.center = intent.at; trim(intent.at); }
        if (!prepare(intent.at)) { f.schedule(); return; }
        f.pending = null; step(intent.from, intent.at, intent.x);
        f.schedule(); return;
      }
      var rootRect = ctx.root.getBoundingClientRect(), mid = rootRect.top + rootRect.height / 2;
      var lo = 0, hi = f.slots.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (f.slots[m].el.getBoundingClientRect().bottom < mid) lo = m + 1; else hi = m; }
      var at = slotOf(ctx.focus()), center = at >= 0 && Math.abs(lo - at) <= 2 ? at : lo;
      var nearEnd = f.slots.length - center <= 4 || (more.offsetParent && more.getBoundingClientRect().top < rootRect.bottom + rootRect.height * 1.2);
      if (center !== f.center) { f.center = center; trim(center); }
      var dir = f.direction || 1, order = [center, center + dir, center - dir, center + 2 * dir, center - 2 * dir];
      for (var j = 0; j < order.length; j++) {
        var s = f.slots[order[j]];
        if (s && !s.row) { prepare(order[j]); f.schedule(); break; }
      }
      if (nearEnd) grow(false);
    }
    f.schedule = function () { if (!f.raf) f.raf = requestAnimationFrame(tick); };
    f.focused = function (e) {
      if (f.pending && f.pending.from !== e) f.pending = null;
      if (!ctx.visible()) return;
      var at = slotOf(e);
      if (at !== f.lastFocus || e === more) { f.lastFocus = at; f.schedule(); }
    };
    f.move = function (e, dir) {
      if (!ctx.visible()) return false;
      if (dir !== 'up' && dir !== 'down') { f.pending = null; return false; }
      var delta = dir === 'up' ? -1 : 1;
      if (f.pending) {
        if (f.pending.from === e && f.pending.delta === delta) return true;
        f.pending = null;
      }
      var track = e.parentNode;
      if (!track || !track.classList.contains('track') || !ctx.box.contains(track)) return false;
      var at = slotOf(e), x = xCenter(e); f.direction = delta;
      if (at >= 0 && at + delta >= 0) return step(e, at + delta, x);
      // The hero and navigation stay on the general route. Adjacent catalogue tracks need no page-wide hit test.
      var tracks = ctx.box.getElementsByClassName('track'), previous = null, found = false;
      for (var j = 0; j < tracks.length; j++) {
        var t = tracks[j];
        if (host.contains(t)) break;
        if (!t.children.length) continue;
        if (t === track) { if (delta < 0) break; found = true; }
        else if (found) { var next = nearest(t, x); if (next) { ctx.select(next); return true; } }
        else previous = t;
      }
      if (delta > 0 && found) return step(e, 0, x);
      if (delta < 0 && previous) { var p = nearest(previous, x); if (p) { ctx.select(p); return true; } }
      return false;
    };
    more.__moreShelves = function () { grow(true); };
    ctx.root.addEventListener('scroll', f.schedule); window.addEventListener('resize', f.schedule);
    if (ctx.seed.length) grow(false);
    f.schedule();
  }
  window.TVCatalogue = { start: start, stop: stop, focus: function (e) { if (active) active.focused(e); },
    move: function (e, dir) { return active ? active.move(e, dir) : false; } };
}());
