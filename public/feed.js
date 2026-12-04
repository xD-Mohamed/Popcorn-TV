// Aniultimatium "Feed": what is airing and what is new for YOU.
//   Schedule tab   a week of airing episodes (yesterday + the next 6 days) in your local time, filter "My list", bell reminders
//   Airing info    next-episode countdowns on cards, the hero and the detail page (filled in from AniList when the home data lacks them)
//   Alerts         "New episodes for you": shows you follow (list, history, reminders) that have episodes you have not watched yet
//   Recommendations "Because you watched ..." on the home page, and "More like this" on a title page
// Everything is read straight from AniList by the device (through the app's rate-limited AniList queue) and cached on the device. No account needed.
// Plain ES5 (Tizen 4 = Chromium 56). Loaded after main.js; talks to it through window.EA.
(function () {
  'use strict';
  var EA = window.EA; if (!EA) return;
  var $ = EA.$, el = EA.el, esc = EA.esc, store = EA.store, state = EA.state, toast = EA.toast, setFocus = EA.setFocus;
  var DAY = 86400;

  // ------------------------------------------------------------------ small cache (shared by everything below)
  function cget(k, ttl) { var c = store.get('ea_fc', {}); var e = c[k]; return e && Date.now() - e.t < ttl ? e.d : null; }
  function cput(k, d) {
    var c = store.get('ea_fc', {}); c[k] = { t: Date.now(), d: d };
    var ks = Object.keys(c); if (ks.length > 40) { ks.sort(function (a, b) { return c[a].t - c[b].t; }); for (var i = 0; i < ks.length - 40; i++) delete c[ks[i]]; }
    store.set('ea_fc', c);
  }
  var FIELDS = 'id idMal title{romaji english} coverImage{extraLarge large color} bannerImage description(asHtml:false) episodes status format seasonYear averageScore genres synonyms popularity isAdult nextAiringEpisode{episode airingAt}';
  function mapFull(m) {                                                              // AniList media -> the app's anime object (+ next airing)
    var a = EA.aniMap(m);
    a.next = m.nextAiringEpisode && m.nextAiringEpisode.airingAt ? { ep: m.nextAiringEpisode.episode, at: m.nextAiringEpisode.airingAt } : null;
    return a;
  }
  function followed() {                                                              // anime ids the viewer follows: list (not finished / dropped), recent history, reminders
    var ids = {}, out = [];
    (store.get('ea_list', []) || []).forEach(function (x) { if (x.kind === 'anime' && x.st !== 'completed' && x.st !== 'dropped') ids[x.id] = 1; });
    (EA.getHist() || []).slice(0, 30).forEach(function (h) { if (h.anime && h.anime.kind === 'anime') { var it = EA.listItem(h.anime); if (!it || (it.st !== 'completed' && it.st !== 'dropped')) ids[h.anime.id] = 1; } });
    var rm = store.get('ea_remind', {}); Object.keys(rm).forEach(function (k) { ids[k] = 1; });
    Object.keys(ids).forEach(function (k) { out.push(+k); });
    return out.slice(0, 50);
  }

  // ------------------------------------------------------------------ airing info for cards / hero / detail
  function enrichHome(rows) {
    if (store.get('ea_airbadge', true) === false) return;
    var want = [], seen = {}, nx = store.get('ea_next', {}) || {}, now = Date.now(), dirty = false;
    function take(a) {
      if (!a || a.kind !== 'anime' || seen[a.id]) return; seen[a.id] = 1;
      if (a.next) return;
      var c = nx[a.id];
      if (c && now - c.t < 30 * 60000) { if (c.at) a.next = { ep: c.ep, at: c.at }; return; }
      want.push(a);
    }
    (rows || []).forEach(function (r) { (r.items || []).forEach(take); });
    (state.hero || []).forEach(take);
    function done() { EA.paintAirBadges(); if (state.hero && state.hero[state.heroIdx] && state.hero[state.heroIdx].next && EA.showHero) EA.showHero(state.heroIdx, true); }
    if (!want.length) { done(); return; }
    var byId = {}, ids = []; want.slice(0, 100).forEach(function (a) { byId[a.id] = a; ids.push(a.id); });
    function batch(i) {
      var part = ids.slice(i, i + 50); if (!part.length) { store.set('ea_next', nx); done(); return; }
      EA.aniQuery('query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){id nextAiringEpisode{episode airingAt}}}}', { ids: part }).then(function (d) {
        var got = {}; ((d.Page && d.Page.media) || []).forEach(function (m) { got[m.id] = m.nextAiringEpisode; });
        part.forEach(function (id) { var n = got[id], a = byId[id]; nx[id] = n && n.airingAt ? { ep: n.episode, at: n.airingAt, t: now } : { ep: 0, at: 0, t: now }; if (n && n.airingAt) a.next = { ep: n.episode, at: n.airingAt }; });
        dirty = true; done(); batch(i + 50);
      }).catch(function () { if (dirty) store.set('ea_next', nx); });
    }
    batch(0);
  }

  // ------------------------------------------------------------------ alerts: new episodes for shows you follow
  var alertBusy = false;
  function progEp(a) {
    var best = 0, p = EA.progOf(a); if (p && p.ep > best) best = p.ep;
    (EA.getHist() || []).forEach(function (h) { if (h.key === EA.keyOf(a) && h.ep > best) best = h.ep; });
    return best;
  }
  function checkAlerts(cb) {
    var c = cget('alerts', 30 * 60000); if (c) { cb(c); return; }
    var ids = followed(); if (!ids.length || alertBusy) { cb([]); return; }
    alertBusy = true;
    EA.aniQuery('query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){' + FIELDS + '}}}', { ids: ids }).then(function (d) {
      alertBusy = false;
      var rm = store.get('ea_remind', {}), out = [];
      ((d.Page && d.Page.media) || []).forEach(function (m) {
        if (m.isAdult) return;
        var a = mapFull(m), last = m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : (m.status === 'FINISHED' ? m.episodes : 0);
        if (!last || last < 1) return;
        var w = progEp(a), base = rm[a.id] ? rm[a.id].base || 0 : 0, from = Math.max(w, base);
        var following = w > 0 || !!rm[a.id] || (EA.listItem(a) && EA.listItem(a).st === 'watching');
        if (following && last > from) out.push({ id: a.id, a: slimAlert(a), aired: last, behind: last - w });
      });
      out.sort(function (x, y) { return x.behind - y.behind; });
      cput('alerts', out); cb(out);
    }).catch(function () { alertBusy = false; cb([]); });
  }
  function slimAlert(a) { return { id: a.id, kind: 'anime', mal: a.mal, title: a.title, titleRomaji: a.titleRomaji, cover: a.cover, coverSm: a.coverSm, banner: a.banner, color: a.color, description: (a.description || '').slice(0, 400), episodes: a.episodes, format: a.format, year: a.year, status: a.status, genres: a.genres, synonyms: a.synonyms, score: a.score, next: a.next }; }

  // ------------------------------------------------------------------ recommendations
  function recsFor(h, cb) {
    var k = 'recs:' + h.id, c = cget(k, 12 * 3600000); if (c) { cb(c); return; }
    EA.aniQuery('query($id:Int){Media(id:$id){recommendations(sort:RATING_DESC,perPage:24){nodes{rating mediaRecommendation{' + FIELDS + '}}}}}', { id: h.id }).then(function (d) {
      var nodes = (((d.Media || {}).recommendations || {}).nodes || []), out = [];
      nodes.forEach(function (n) { var m = n.mediaRecommendation; if (m && !m.isAdult && (n.rating || 0) > 0) out.push(slimAlert(mapFull(m))); });
      cput(k, out); cb(out);
    }).catch(function () { cb([]); });
  }
  function lastWatched() { var h = EA.getHist() || []; for (var i = 0; i < h.length; i++) if (h[i].anime && h[i].anime.kind === 'anime') return h[i].anime; return null; }
  function hiddenRow(t) { var pr = store.get('ea_rows', null); return !!(pr && pr.hide && pr.hide[t]); }

  // ------------------------------------------------------------------ home rows (called by main.js after Continue Watching)
  function insertAfterTop(row) {
    var rows = $('rows'); if (!rows) return;
    var ref = rows.querySelector('.row:not(.cont):not(.alrow):not(.feedrow)'); rows.insertBefore(row, ref);
  }
  function renderRows() {
    var rows = $('rows'); if (!rows || state.mode !== 'anime') return;
    var olds = rows.querySelectorAll('.row.feedrow'); for (var i = 0; i < olds.length; i++) olds[i].parentNode.removeChild(olds[i]);
    var cont = rows.querySelector('.row.cont'); if (!rows.querySelector('.row')) return;          // the home page is not drawn yet
    if (store.get('ea_alerts', true) !== false && !hiddenRow('New episodes for you')) checkAlerts(function (list) {
      if (!list.length || state.mode !== 'anime' || rows.querySelector('.row.feedrow.new')) return;
      var row = EA.makeRow('New episodes for you', list.map(function (x) { return x.a; }), 'feedrow new', function (a) { var it = list.filter(function (x) { return x.id === a.id; })[0]; return { al: true, ep: it ? it.aired : 0 }; });
      insertAfterTop(row); EA.paintAirBadges();
    });
    var lw = lastWatched();
    if (lw && store.get('ea_recs', true) !== false && !hiddenRow('Because you watched')) recsFor(lw, function (list) {
      var mine = {}; (EA.getHist() || []).forEach(function (h) { mine[EA.keyOf(h.anime)] = 1; });
      list = list.filter(function (a) { return !mine[EA.keyOf(a)]; }).slice(0, 18);
      if (!list.length || state.mode !== 'anime' || rows.querySelector('.row.feedrow.recs')) return;
      var row = EA.makeRow('Because you watched ' + EA.tname(lw), list, 'feedrow recs');
      var n = rows.querySelector('.row.feedrow.new'); if (n) rows.insertBefore(row, n.nextSibling); else insertAfterTop(row);
      EA.paintAirBadges();
    });
  }

  // Title-specific AniList recommendations and catalogue similarity for films and series.
  // Direct prequels, sequels and alternate editions are not recommendation candidates.
  var currentSimilar = null, genreLists = [], animeRequests = {};
  var commonWords = /^(about|after|again|against|along|among|another|around|back|become|becomes|been|before|being|both|could|comes|each|even|ever|family|find|finds|first|from|have|help|herself|himself|into|journey|life|lives|living|more|most|must|only|other|over|people|save|series|story|take|takes|that|their|them|themselves|then|there|these|they|this|those|through|time|under|unexpected|upon|very|what|when|where|which|while|will|with|world|young)$/;
  function normalized(s) { return String(s || '').toLowerCase().replace(/^science fiction$|^sci[ -]?fi$/, 'sci-fi').trim(); }
  function unique(values) {
    var result = [];
    if (typeof values === 'string') values = [values];
    (values || []).forEach(function (v) { var k = normalized(v); if (k && result.indexOf(k) < 0) result.push(k); });
    return result;
  }
  function words(s) {
    return unique(String(s || '').toLowerCase().slice(0, 650).match(/[a-z]{4,}/g) || []).filter(function (w) { return !commonWords.test(w); });
  }
  function genresOf(a) { return unique(a.genres); }
  function distinctive(g) { return !/^(action|adventure|comedy|drama|animation|family)$/.test(g); }
  // Equivalent subjects often use different words in two synopses. Only
  // credit a subject if it appears in both actual descriptions.
  var subjects = [
    /\b(cartels?|gangsters?|mobsters?|methamphetamine|cocaine|narcotics|kingpins?)\b|drug (trade|empire|dealer|traffick|lord)|organi[sz]ed crime|crime famil|criminal empire|money launder|mafia/i,
    /simulation|simulated reality|artificial intelligence|\bAI\b|\bhackers?\b|virtual (reality|world)|subconscious|dream.sharing|replicants?|cyberpunk/i,
    /spacecraft|astronaut|interstellar|outer space|space mission|galactic/i,
    /serial killer|serial murder|forensic|cold case|homicide detective/i,
    /heist|bank robb|jewel thie|master thief|con artist|conning/i,
    /espionage|undercover agent|secret agent|\bspies\b|\bspy\b|intelligence officer/i,
    /zombie|undead|viral outbreak|pandemic|post.apocalyptic/i,
    /time travel|time loop|reliv(?:e|ing) the same|alternate timeline/i,
    /haunted|paranormal|demonic possession|poltergeist|exorcism/i,
    /political scandal|political campaign|presidential election|parliament|political power/i,
    /courtroom|defense attorney|prosecutor|law firm|criminal trial/i,
    /space inva|alien inva|extraterrestrial|alien species|alien civilization/i,
    /martial arts|kung fu|karate|samurai|swordsmanship/i
  ];
  function subjectMatches(text, choices) {
    return choices.filter(function (pattern) { return pattern.test(text || ''); });
  }
  function family(a) { return window.PopcornAnimeSeries && window.PopcornAnimeSeries.key(a) || ''; }
  function titleKey(a) { return a.year && a.title ? '$' + normalized(a.title) + '|' + a.year : ''; }
  function ranked(a, entries) {
    var tags = genresOf(a), cast = unique(a.cast), directors = unique(a.director), plot = words(a.description), themes = subjectMatches(a.description, subjects), stats = {}, candidates = [];
    if (!tags.length && !directors.length && !cast.length) return [];
    entries.forEach(function (entry, i) {
      var item = entry.a; if (!item || item.kind !== a.kind || EA.keyOf(item) === EA.keyOf(a)) return;
      var genre = unique((item.genres || []).concat(entry.genres || [])), shared = tags.filter(function (g) { return genre.indexOf(g) >= 0; });
      var actors = unique(item.cast).filter(function (c) { return cast.indexOf(c) >= 0; }).length;
      var directed = unique(item.director).some(function (d) { return directors.indexOf(d) >= 0; });
      if (!shared.length && !(directed && actors)) return;
      var common = words(item.description).filter(function (w) { return plot.indexOf(w) >= 0; });
      common.forEach(function (w) { stats[w] = (stats[w] || 0) + 1; });
      candidates.push({ a: item, shared: shared, genre: genre, actors: actors, directed: directed, common: common,
        themes: subjectMatches(item.description, themes).length, i: i });
    });
    var scored = [];
    candidates.forEach(function (x) {
      var specific = x.shared.filter(distinctive).length;
      // A single broad genre cannot bridge different subjects on its own
      // (for instance a holiday action comedy and a cyberpunk film).
      if (tags.some(distinctive) && !specific && !x.directed && x.actors < 2 && x.shared.length < 3) return;
      var plotScore = 0, rare = 0;
      x.common.forEach(function (w) { if (stats[w] <= Math.max(2, candidates.length / 8)) { rare++; plotScore += 1.5; } });
      var onlyGenre = tags.length === 1 && specific && x.genre[0] === tags[0] && x.genre.length <= 2;
      if (x.shared.length < 2 && !x.themes && !x.actors && !x.directed && rare < 2 && !onlyGenre) return;
      var overlap = x.shared.length / Math.max(1, tags.length + x.genre.length - x.shared.length);
      var score = x.shared.length * 3 + specific * 2 + overlap * 4 + Math.min(3, x.actors) * 2.5 +
        (x.directed ? 5 : 0) + 7 * Math.min(2, x.themes) + Math.min(8, plotScore);
      if (a.year && x.a.year) score += Math.max(0, 1 - Math.abs(a.year - x.a.year) / 35);
      scored.push({ a: x.a, score: score, i: x.i });
    });
    scored.sort(function (l, r) { return r.score - l.score || l.i - r.i; });
    return scored.map(function (x) { return x.a; });
  }
  function cleanSimilar(a, items, blocked) {
    var ids = Object.create(null), groups = Object.create(null), titles = Object.create(null), out = [];
    ids[EA.keyOf(a)] = true; if (family(a)) groups[family(a)] = true;
    if (titleKey(a)) titles[titleKey(a)] = true;
    (blocked || []).forEach(function (id) { ids['a:' + id] = true; });
    items.forEach(function (item) {
      if (out.length >= 12 || !item || !item.id || !item.title || item.isAdult) return;
      var id = EA.keyOf(item), group = family(item), title = titleKey(item);
      if (ids[id] || (group && groups[group]) || (title && titles[title])) return;
      ids[id] = true; if (group) groups[group] = true; if (title) titles[title] = true;
      out.push(item);
    });
    return out;
  }
  function current(s) { return currentSimilar === s && state.view === 'detail' && state.anime === s.a; }
  function paintSimilar(s, items) {
    if (!current(s)) return;
    var box = $('dMore'), existing = box.querySelector('.track'), focus = state.focusEl, preserve = focus && box.contains(focus);
    // Keep a row stable once the viewer starts navigating it. An enriched list
    // can replace the provisional row before the viewer reaches it.
    var restoreKey = preserve && focus.__anime && EA.keyOf(focus.__anime), left = existing ? existing.scrollLeft : 0;
    if (preserve && existing) {
      var shown = Array.prototype.map.call(existing.children, function (node) { return node.__anime; });
      if (cleanSimilar(s.a, shown, s.blocked).length === shown.length) return;
    }
    var signature = items.map(EA.keyOf).join('|');
    if (signature === s.signature) return;
    s.signature = signature; box.innerHTML = '';
    if (items.length) box.appendChild(EA.makeRow('More like this', items, 'moreRow'));
    if (preserve) {
      var cards = box.querySelectorAll('.card'), target = cards[0];
      for (var i = 0; i < cards.length; i++) if (EA.keyOf(cards[i].__anime) === restoreKey) target = cards[i];
      setFocus(target || $('dPlay')); if (target) target.parentNode.scrollLeft = left;
    }
  }
  function catalogGenre(s) {
    var tags = s.a.genres || [];
    return tags.filter(function (t) { return distinctive(normalized(t)); })[0] || tags[0] || '';
  }
  function genreCandidates(kind, genre) {
    var key = kind + '|' + normalized(genre), now = Date.now();
    var old = genreLists.filter(function (entry) { return entry.key === key && now < entry.until; })[0];
    if (old) return old.promise;
    var entry = { key: key, until: now + 1800000 };
    var type = kind === 'movie' ? 'movie' : 'series';
    entry.promise = fetch('https://v3-cinemeta.strem.io/catalog/' + type + '/top/genre=' + encodeURIComponent(genre) + '.json').then(function (r) {
      if (!r.ok) throw new Error('Catalogue unavailable'); return r.json();
    }).then(function (data) {
      return (data.metas || []).slice(0, 60).filter(function (m) { return m.name && m.poster && /^tt\d+$/.test(m.imdb_id || m.id); }).map(function (m) {
        return { a: { id: m.imdb_id || m.id, kind: kind, title: m.name, cover: m.poster, banner: m.background,
          year: parseInt(m.year || m.releaseInfo, 10) || null, format: kind === 'movie' ? 'Movie' : 'TV Show', genres: m.genres || [],
          description: m.description || '', score: m.imdbRating, runtime: m.runtime, director: m.director || [], cast: m.cast || [] }, genres: [genre] };
      });
    }).catch(function () { entry.until = Date.now() + 60000; return []; });
    genreLists.unshift(entry); if (genreLists.length > 10) genreLists.pop();
    return entry.promise;
  }
  function animeSimilar(a) {
    var k = 'similar:' + a.id, cached = cget(k, 12 * 3600000);
    if (cached) return Promise.resolve(cached);
    if (animeRequests[k]) return animeRequests[k];
    var q = 'query($id:Int){Media(id:$id,type:ANIME){id nextAiringEpisode{episode airingAt} relations{edges{relationType node{id}}} recommendations(sort:RATING_DESC,perPage:20){nodes{rating mediaRecommendation{' + FIELDS + '}}}}}';
    var request = EA.aniQuery(q, { id: +a.id }).then(function (r) {
      var m = r.Media; if (!m || +m.id !== +a.id) return null;
      var exclude = [], recs = [];
      ((m.relations && m.relations.edges) || []).forEach(function (edge) {
        if (edge.node && /^(PREQUEL|SEQUEL|ALTERNATIVE|SUMMARY|COMPILATION)$/.test(edge.relationType)) exclude.push(edge.node.id);
      });
      ((m.recommendations && m.recommendations.nodes) || []).forEach(function (entry) {
        if (entry.mediaRecommendation && !entry.mediaRecommendation.isAdult && entry.rating > 0) recs.push(slimAlert(mapFull(entry.mediaRecommendation)));
      });
      var d = { blocked: exclude, recs: recs, next: m.nextAiringEpisode && { ep: m.nextAiringEpisode.episode, at: m.nextAiringEpisode.airingAt } };
      cput(k, d); return d;
    }, function () { return null; });
    animeRequests[k] = request; request.then(function () { delete animeRequests[k]; }, function () { delete animeRequests[k]; });
    return request;
  }
  function similarCandidates(s) {
    var local = ranked(s.a, s.catalogue.concat(s.extra || []));
    return cleanSimilar(s.a, (s.direct || []).concat(local), s.blocked);
  }
  function refreshSimilar(a) {
    var s = currentSimilar;
    if (!s || s.restored || s.a !== a || !current(s)) return;
    var items = similarCandidates(s); paintSimilar(s, items);
    if (a.kind === 'anime' || items.length >= 4 || s.genreRequest) return;
    var genre = catalogGenre(s); if (!genre) return;
    s.genreRequest = true;
    genreCandidates(a.kind, genre).then(function (entries) {
      if (!current(s) || !entries.length) return;
      s.extra = entries; paintSimilar(s, similarCandidates(s));
    });
  }
  function detailMore(a, restored) {
    var s = currentSimilar = { a: a, catalogue: [], signature: null };
    if (restored && restored.length) { s.restored = true; paintSimilar(s, restored); return; }
    if (!a || a.direct) return;
    s.catalogue = EA.catalogueTitles();
    refreshSimilar(a);
    if (a.kind !== 'anime') return;
    animeSimilar(a).then(function (d) {
      if (!d || !current(s)) return;
      if (d.next && (!a.next || a.next.at !== d.next.at)) { a.next = d.next; EA.refreshDetailTags(a); }
      s.blocked = d.blocked; s.direct = d.recs; paintSimilar(s, similarCandidates(s));
    });
  }

  // ------------------------------------------------------------------ Schedule tab
  var S = { day: 1, filter: 'all', days: [], data: {} };
  function startOfToday() { var d = new Date(); d.setHours(0, 0, 0, 0); return Math.floor(d.getTime() / 1000); }
  function buildDays() {
    var base = startOfToday(), n = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    S.days = [];
    for (var i = 0; i < 8; i++) {
      var t = base + (i - 1) * DAY, d = new Date(t * 1000 + 12 * 3600 * 1000);                  // noon: safe across daylight-saving changes
      S.days.push({ t: t, top: i === 0 ? 'Yesterday' : i === 1 ? 'Today' : i === 2 ? 'Tomorrow' : n[d.getDay()], sub: mo[d.getMonth()] + ' ' + d.getDate() });
    }
  }
  function fetchDay(i, cb) {
    var day = S.days[i], key = 'sch:' + day.t, c = cget(key, i === 0 ? 6 * 3600000 : 20 * 60000);
    if (c) { cb(c); return; }
    var q = 'query($a:Int,$b:Int,$p:Int){Page(page:$p,perPage:50){pageInfo{hasNextPage} airingSchedules(airingAt_greater:$a,airingAt_lesser:$b,sort:TIME){airingAt episode media{id title{romaji english} coverImage{large color} format episodes averageScore isAdult countryOfOrigin popularity}}}}';
    var out = [];
    function page(p) {
      EA.aniQuery(q, { a: day.t - 1, b: day.t + DAY, p: p }).then(function (d) {
        var pg = d.Page || {};
        (pg.airingSchedules || []).forEach(function (x) {
          var m = x.media; if (!m || m.isAdult) return;
          out.push({ id: m.id, t: m.title.english || m.title.romaji, r: m.title.romaji, c: m.coverImage.large, col: m.coverImage.color || null, ep: x.episode, at: x.airingAt, f: m.format, n: m.episodes || null, s: m.averageScore ? (m.averageScore / 10).toFixed(1) : null, p: m.popularity || 0 });
        });
        if (pg.pageInfo && pg.pageInfo.hasNextPage && p < 3) page(p + 1); else { cput(key, out); cb(out); }
      }).catch(function (e) { if (out.length) { cb(out); return; } cb(null, e); });
    }
    page(1);
  }
  function mineIds() { var m = {}; followed().forEach(function (id) { m[id] = 1; }); (store.get('ea_list', []) || []).forEach(function (x) { if (x.kind === 'anime') m[x.id] = 1; }); return m; }
  function fmtStatus(x) {
    var now = Date.now() / 1000;
    if (x.at <= now) return { cls: 'aired', text: 'AIRED' };
    var m = Math.round((x.at - now) / 60);
    if (m < 60 * 20) return { cls: 'soon', text: EA.airIn(x.at).toUpperCase() };
    return { cls: 'up', text: 'UPCOMING' };
  }
  function paintDays() {
    var box = $('schDays'); box.innerHTML = '';
    S.days.forEach(function (d, i) { var b = el('button', 'sch-day focusable' + (i === S.day ? ' on' : ''), '<b>' + esc(d.top) + '</b><span>' + esc(d.sub) + '</span>'); b.__feed = { k: 'day', i: i }; box.appendChild(b); });
    var bar = $('schBar'); bar.innerHTML = '';
    [['all', 'All shows'], ['mine', 'My list & follows']].forEach(function (f) { var b = el('button', 'chip focusable' + (S.filter === f[0] ? ' on' : ''), f[1]); b.__feed = { k: 'filter', v: f[0] }; bar.appendChild(b); });
  }
  function paintList(list) {
    var box = $('schList'); box.innerHTML = ''; $('schMsg').textContent = '';
    if (!list) { $('schMsg').innerHTML = 'Could not load the schedule (AniList is busy or offline). <button class="retry focusable" id="schRetry">Retry</button>'; var r = $('schRetry'); if (r) r.__feed = { k: 'retry' }; return; }
    var mine = S.filter === 'mine' ? mineIds() : null, rm = store.get('ea_remind', {}), shown = list.filter(function (x) { return !mine || mine[x.id]; });
    if (!shown.length) { $('schMsg').textContent = S.filter === 'mine' ? 'None of your list or followed shows air on this day. Tap the bell on a show to follow it.' : 'Nothing airs on this day.'; return; }
    var lastTime = '', firstUpcoming = null;
    shown.forEach(function (x) {
      var tm = EA.fmtTime(x.at); if (tm !== lastTime) { lastTime = tm; box.appendChild(el('div', 'sch-time', '<i></i>' + esc(tm))); }
      var st = fmtStatus(x), row = el('div', 'sch-row');
      var it = el('div', 'sch-item focusable' + (st.cls === 'aired' ? ' past' : ''), '<span class="si-img"><img alt="" src="' + esc(x.c || '') + '"></span><span class="si-main"><b>' + esc(store.get('ea_tlang', 'en') === 'romaji' ? x.r : x.t) + '</b><em>Episode ' + x.ep + (x.n ? ' of ' + x.n : '') + '</em><span class="si-tags">' +
        (x.f ? '<i>' + esc(String(x.f).replace(/_/g, ' ')) + '</i>' : '') + (x.s ? '<i>' + EA.ic('star', 'Rating') + ' ' + esc(x.s) + '</i>' : '') + (mine && false ? '' : '') + '</span></span><span class="si-side"><b>' + esc(tm) + '</b><span class="si-st ' + st.cls + '">' + esc(st.text) + '</span></span>');
      it.__feed = { k: 'open', x: x }; row.appendChild(it);
      var bell = el('button', 'si-bell focusable' + (rm[x.id] ? ' on' : ''), EA.ic('bell')); bell.title = rm[x.id] ? 'Remove reminder' : 'Remind me'; bell.setAttribute('aria-label', bell.title); bell.setAttribute('aria-pressed', String(!!rm[x.id])); bell.__feed = { k: 'bell', x: x }; row.appendChild(bell);
      box.appendChild(row);
      if (!firstUpcoming && x.at > Date.now() / 1000) firstUpcoming = it;
    });
    S.firstUpcoming = firstUpcoming;
  }
  function loadDay(focus) {
    $('schMsg').textContent = 'Loading…'; $('schList').innerHTML = '';
    var i = S.day;
    fetchDay(i, function (list, err) {
      if (S.day !== i || state.tab !== 'schedule') return;
      S.data = list; paintList(list);
      if (focus === 'list') { var t = i === 1 && S.firstUpcoming || $('schList').querySelector('.sch-item'); if (t) setFocus(t); }
    });
  }
  function show(focusContent) {
    buildDays(); if (S.day < 0 || S.day > 7) S.day = 1;
    paintDays(); loadDay();
    if (focusContent !== false) { var on = $('schDays').querySelector('.sch-day.on'); if (on) setFocus(on); }
  }
  function openShow(x) {
    toast('Opening…');
    EA.aniQuery('query($id:Int){Media(id:$id){' + FIELDS + '}}', { id: x.id }).then(function (d) { if (d.Media) EA.openDetail(mapFull(d.Media)); else throw new Error('x'); }).catch(function () {
      EA.openDetail({ id: x.id, kind: 'anime', title: x.t, titleRomaji: x.r, cover: x.c, coverSm: x.c, banner: null, color: x.col, description: '', episodes: x.n, format: x.f, genres: [], synonyms: [], score: x.s, next: null });
    });
  }
  function activate(e) {
    var f = e.__feed;
    if (f.k === 'day') { S.day = f.i; paintDays(); loadDay(); var on = $('schDays').querySelector('.sch-day.on'); if (on) setFocus(on, true); return; }
    if (f.k === 'filter') { S.filter = f.v; paintDays(); paintList(S.data); var bs = $('schBar').querySelectorAll('.chip'); for (var i = 0; i < bs.length; i++) if (bs[i].__feed.v === f.v) setFocus(bs[i], true); return; }
    if (f.k === 'retry') { loadDay(); return; }
    if (f.k === 'open') { openShow(f.x); return; }
    if (f.k === 'bell') {
      var rm = store.get('ea_remind', {}), id = f.x.id;
      if (rm[id]) { delete rm[id]; toast('Reminder removed'); } else { rm[id] = { t: f.x.t, base: Math.max(0, f.x.ep - 1) }; toast('Following ' + f.x.t + ' — new episodes show on your home page'); }
      store.set('ea_remind', rm); cput('alerts', null); e.className = 'si-bell focusable focused' + (rm[id] ? ' on' : '');
    }
  }

  EA.feed = { show: show, activate: activate, renderRows: renderRows, enrichHome: enrichHome, detailMore: detailMore, refreshSimilar: refreshSimilar, _checkAlerts: checkAlerts, _fetchDay: fetchDay, _followed: followed };
  if (state.view === 'detail' && state.anime) detailMore(state.anime);
}());
