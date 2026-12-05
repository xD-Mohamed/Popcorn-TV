/* Arabic names for Egyptian movies and series. ES5 for older Tizen engines.
   Cinemeta names every title in English: «عسل إسود» is listed as "Bittersweet", «فخر الدلتا» as "Fakhr El Dilta", and a search typed in Arabic finds nothing.
   Only Egyptian works change: Wikidata gives Egypt as the country of origin (P495) or Egyptian Arabic as the original language (P364). Every other
   title keeps its English name, Arab or not.
   - track(a, late): called for every movie / series card. A name already known is applied at once; the others are looked up in batches
     (Wikidata, by IMDb ID) and late(changed) renames the cards when the answer arrives.
   - localize(list, late, deep): the same for a list, answering within WAIT ms (later answers go to late). With deep = n, the first n titles that
     Wikidata does not link to their IMDb ID are also matched by name when Cinemeta says they are Egyptian (search results, the title page).
   - search(q, kind): a search typed in Arabic letters is answered from Wikidata's Arabic names; each match is read from Cinemeta (poster, details,
     episodes), so it opens and plays like any other title. Egyptian works carry their Arabic name, others their English one.
   Wikidata's API allows a device only a few requests in a row, so it is used for searches alone (one per typed text, one per few unlinked titles):
   everything else comes from the query service, which answers 100 titles in one request. When the API refuses, the query service runs the search;
   when the query service is down, the API answers for Egyptian works only. A service that fails is left alone for a minute. */
(function (root) {
  'use strict';
  var API = 'https://www.wikidata.org/w/api.php?format=json&origin=*&';
  var SPARQL = 'https://query.wikidata.org/sparql?format=json&query=';
  var CINEMETA = 'https://v3-cinemeta.strem.io/';
  var EGYPT = 'haswbstatement:P495=Q79|P364=Q29919';                         // country of origin Egypt, or original language Egyptian Arabic
  var MOVIE = ['Q11424', 'Q506240', 'Q202866', 'Q24869', 'Q93204', 'Q24862'];          // film, TV film, animated, feature, documentary, short film
  var TV = ['Q5398426', 'Q1259759', 'Q526877', 'Q15416', 'Q581714', 'Q117467246'];     // TV series, miniseries, web series, TV programme, animated series
  var KINDS = 'haswbstatement:' + MOVIE.concat(TV).map(function (q) { return 'P31=' + q; }).join('|');
  function range(a, b) { return String.fromCharCode(a) + '-' + String.fromCharCode(b); }
  var LETTERS = new RegExp('[' + range(0x600, 0x6FF) + range(0x750, 0x77F) + range(0x8A0, 0x8FF) + range(0xFB50, 0xFDFF) + range(0xFE70, 0xFEFF) + ']');
  var MARKS = new RegExp('[' + range(0x300, 0x36F) + ']', 'g');
  var STOP = ' the and of el al an in on to for with from season part ';
  var STORE = 'popcorn_ar_titles2', DAY = 86400000, WAIT = 2500, BATCH = 100;
  var known = load(), pending = {}, deeping = {}, terms = {};                // IMDb ID -> { t: Arabic name or '', x: ask again after, d: name match done until }
  var cool = { api: 0, sparql: 0 };

  function load() {
    try { root.localStorage.removeItem('popcorn_ar_titles'); } catch (e) { /* the first version's cache (all Arab works) */ }
    try { return JSON.parse(root.localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try {
      var now = Date.now(), ids = Object.keys(known).filter(function (id) { return known[id].x > now; });
      var keep = {}; ids.slice(-1500).forEach(function (id) { keep[id] = known[id]; }); known = keep;
      root.localStorage.setItem(STORE, JSON.stringify(known));
    } catch (e) { /* no storage: this session only */ }
  }
  function remember(id, name, d) { known[id] = { t: name, x: Date.now() + (name ? 30 : 10) * DAY, d: d || (known[id] && known[id].d) || 0 }; }
  function unique(l) { return l.filter(function (x, i) { return l.indexOf(x) === i; }); }
  function isTT(x) { return /^tt[0-9]+$/.test(String(x)); }
  function json(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctl = root.AbortController ? new root.AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); reject(new Error('timeout')); }, ms);
      root.fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);                     // 429: "You are making too many requests"
        return r.json();
      }).then(function (d) { clearTimeout(timer); resolve(d); }, function (e) { clearTimeout(timer); reject(e); });
    });
  }
  function waiting(k) { return Date.now() < cool[k]; }
  function failed(k) { return function (e) { cool[k] = Date.now() + 60000; throw e; }; }
  var line = Promise.resolve();
  function wd(params) {                                                      // Wikidata's API: one request at a time, a quarter second apart
    if (waiting('api')) return Promise.reject(new Error('Wikidata asked us to wait'));
    var p = line.then(function () { return json(API + params, 9000); }).catch(failed('api'));
    line = p.then(rest, rest);
    return p;
  }
  function rest() { return new Promise(function (r) { setTimeout(r, 250); }); }
  function sparql(q) {
    if (waiting('sparql')) return Promise.reject(new Error('query service resting'));
    return json(SPARQL + encodeURIComponent(q), 7000).then(function (d) { return (d.results && d.results.bindings) || []; }, failed('sparql'));
  }
  function v(b, k) { return b[k] ? b[k].value : ''; }
  function items(qs) { return 'wd:' + qs.join(' wd:'); }
  // Wikidata's search: from the device, or through the query service when the API refuses. Item IDs in the search's order. q never holds a quote.
  function find(q, limit) {
    function viaQuery() {
      return sparql('SELECT ?item WHERE { SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "Search"; wikibase:endpoint "www.wikidata.org"; mwapi:srsearch "' + q +
        '"; mwapi:srlimit "' + limit + '" . ?item wikibase:apiOutputItem mwapi:title . ?ord wikibase:apiOrdinal true . } } ORDER BY ?ord')
        .then(function (rows) { return rows.map(function (b) { return v(b, 'item').split('/').pop(); }); });
    }
    var p = waiting('api') ? viaQuery() : wd('action=query&list=search&srprop=&srlimit=' + limit + '&srsearch=' + encodeURIComponent(q))
      .then(function (d) { return ((d.query && d.query.search) || []).map(function (x) { return x.title; }); }, viaQuery);
    return p.then(function (qs) { return unique(qs.filter(function (x) { return /^Q[0-9]+$/.test(x); })); });
  }
  function isArabic(text) { return LETTERS.test(String(text || '')); }
  function isTitle(a) { return !!a && (a.kind === 'movie' || a.kind === 'tv') && isTT(a.id); }
  function clean(name) { return String(name || '').replace(/\s*\((فيلم|مسلسل)[^)]*\)\s*$/, '').trim(); }
  function arOnly(n) { n = clean(n); return isArabic(n) ? n : ''; }
  function yearOf(s) { var m = /^[+-]?0*([0-9]{4})/.exec(s || ''); return m ? +m[1] : 0; }
  function kindOf(classes) {
    return classes.some(function (q) { return TV.indexOf(q) >= 0; }) ? 'tv' : classes.some(function (q) { return MOVIE.indexOf(q) >= 0; }) ? 'movie' : '';
  }
  // What a work is: { q, ar: Arabic name, names: English names, tts: IMDb IDs, egypt, kind: 'movie' | 'tv' | '' (neither), year }, in qs's order.
  // From the query service; with light (a list of Egyptian works only, small) Wikidata's API answers when the query service does not.
  function details(qs, light) {
    if (!qs.length) return Promise.resolve([]);
    var cls = function (l) { return 'wd:' + l.join(', wd:'); };
    return sparql('SELECT ?item ?eg ?tv ?mv (SAMPLE(?a) AS ?ar) (SAMPLE(?z) AS ?arz) (SAMPLE(?e) AS ?en) (GROUP_CONCAT(DISTINCT ?al; SEPARATOR="|") AS ?als)' +
      ' (GROUP_CONCAT(DISTINCT ?imdb; SEPARATOR="|") AS ?tts) (MIN(STR(?d)) AS ?date) WHERE { VALUES ?item { ' + items(qs) + ' }' +
      ' BIND(EXISTS { ?item wdt:P495 wd:Q79 } || EXISTS { ?item wdt:P364 wd:Q29919 } AS ?eg)' +
      ' BIND(EXISTS { ?item wdt:P31 ?c . FILTER(?c IN (' + cls(TV) + ')) } AS ?tv) BIND(EXISTS { ?item wdt:P31 ?k . FILTER(?k IN (' + cls(MOVIE) + ')) } AS ?mv)' +
      ' OPTIONAL { ?item rdfs:label ?a FILTER(LANG(?a) = "ar") } OPTIONAL { ?item rdfs:label ?z FILTER(LANG(?z) = "arz") }' +
      ' OPTIONAL { ?item rdfs:label ?e FILTER(LANG(?e) = "en") } OPTIONAL { ?item skos:altLabel ?al FILTER(LANG(?al) = "en") }' +
      ' OPTIONAL { ?item wdt:P345 ?imdb } OPTIONAL { ?item wdt:P577|wdt:P580 ?d } } GROUP BY ?item ?eg ?tv ?mv').then(function (rows) {
      var by = {};
      rows.forEach(function (b) {
        by[v(b, 'item').split('/').pop()] = {
          ar: arOnly(v(b, 'ar')) || arOnly(v(b, 'arz')), names: unique([v(b, 'en')].concat(v(b, 'als').split('|')).filter(Boolean)),
          tts: v(b, 'tts').split('|').filter(isTT), egypt: v(b, 'eg') === 'true', kind: v(b, 'tv') === 'true' ? 'tv' : v(b, 'mv') === 'true' ? 'movie' : '', year: yearOf(v(b, 'date'))
        };
      });
      return qs.map(function (q) { var d = by[q]; if (d) d.q = q; return d; }).filter(Boolean);
    }, function (e) {
      if (!light) throw e;
      return wd('action=wbgetentities&languages=ar|arz|en&props=labels|aliases|claims&ids=' + qs.join('|')).then(function (d) {
        var es = d.entities || {};
        return qs.map(function (q) { var x = es[q]; return x && x.claims ? fromEntity(q, x) : null; }).filter(Boolean);
      });
    });
  }
  function fromEntity(q, e) {
    function claims(p) {
      return ((e.claims || {})[p] || []).map(function (s) { var d = s.mainsnak && s.mainsnak.datavalue, x = d && d.value; return !x ? '' : typeof x === 'string' ? x : x.id || x.time || ''; }).filter(Boolean);
    }
    function label(l) { var x = e.labels && e.labels[l]; return (x && x.value) || ''; }
    var c = claims('P495').concat(claims('P364')), dates = claims('P577').concat(claims('P580')).map(yearOf).filter(Boolean).sort();
    return { q: q, ar: arOnly(label('ar')) || arOnly(label('arz')), names: unique([label('en')].concat(((e.aliases || {}).en || []).map(function (x) { return x.value; })).filter(Boolean)),
      tts: claims('P345').filter(isTT), egypt: c.indexOf('Q79') >= 0 || c.indexOf('Q29919') >= 0, kind: kindOf(claims('P31')), year: dates[0] || 0 };
  }
  // How alike two Latin names are, 0..1 ("Fakhr El Delta" / "Fakhr El Dilta" = 0.93)
  function norm(s) {
    s = String(s || '').toLowerCase(); if (s.normalize) s = s.normalize('NFD').replace(MARKS, '');
    return s.replace(/[^a-z0-9]+/g, ' ').replace(/^the /, '').replace(/\b(el|al)\b/g, 'el').trim();
  }
  function similar(x, y) {
    x = norm(x); y = norm(y); if (!x || !y) return 0; if (x === y) return 1;
    var prev = [], cur, i, j;
    for (j = 0; j <= y.length; j++) prev[j] = j;
    for (i = 1; i <= x.length; i++) {
      cur = [i];
      for (j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x.charAt(i - 1) === y.charAt(j - 1) ? 0 : 1));
      prev = cur;
    }
    return 1 - prev[y.length] / Math.max(x.length, y.length);
  }
  function best(names, list, namesOf, ok) {                                  // the item whose name is most like one of names (0.8 at least)
    var top = null, score = 0.8;
    list.forEach(function (x) {
      if (ok && !ok(x)) return;
      namesOf(x).forEach(function (n) { names.forEach(function (m) { var s = similar(n, m); if (s >= score) { score = s; top = x; } }); });
    });
    return top;
  }
  function wordsOf(names) {
    return unique(norm(names.join(' ')).split(' ').filter(function (w) { return w.length > 2 && STOP.indexOf(' ' + w + ' ') < 0; })).slice(0, 4);
  }

  // The Egyptian works among these IMDb IDs, with their Arabic names: [[id, name]]
  function egyptianOf(batch) {
    return sparql('SELECT ?imdb (SAMPLE(?a) AS ?ar) (SAMPLE(?z) AS ?arz) WHERE { VALUES ?imdb { "' + batch.join('" "') + '" } ?item wdt:P345 ?imdb .' +
      ' { ?item wdt:P495 wd:Q79 } UNION { ?item wdt:P364 wd:Q29919 }' +
      ' OPTIONAL { ?item rdfs:label ?a FILTER(LANG(?a) = "ar") } OPTIONAL { ?item rdfs:label ?z FILTER(LANG(?z) = "arz") } } GROUP BY ?imdb')
      .then(function (rows) { return rows.map(function (b) { return [v(b, 'imdb'), arOnly(v(b, 'ar')) || arOnly(v(b, 'arz'))]; }); }, function () {
        var parts = [];                                                      // the query service is down: Wikidata's search, 25 titles at a time
        for (var i = 0; i < batch.length; i += 25) parts.push(batch.slice(i, i + 25));
        return Promise.all(parts.map(function (part) {
          return find('haswbstatement:' + part.map(function (id) { return 'P345=' + id; }).join('|') + ' ' + EGYPT, 50)
            .then(function (qs) { return details(qs, true); })
            .then(function (ds) { var out = []; ds.forEach(function (d) { d.tts.forEach(function (tt) { out.push([tt, d.ar]); }); }); return out; });
        })).then(function (l) { return [].concat.apply([], l); });
      });
  }
  function lookup(ids) {
    var ask = ids.filter(function (id) { return !pending[id]; });
    for (var i = 0; i < ask.length; i += BATCH) {
      (function (batch) {
        var job = egyptianOf(batch).then(function (pairs) {
          var names = {};
          pairs.forEach(function (p) { if (!names[p[0]]) names[p[0]] = p[1]; });
          batch.forEach(function (id) { remember(id, names[id] || ''); });
          save();
        }, function () { /* not answered: asked again next time */ });
        batch.forEach(function (id) { pending[id] = job; });
        job.then(function () { batch.forEach(function (id) { if (pending[id] === job) delete pending[id]; }); });
      }(ask.slice(i, i + BATCH)));
    }
    return Promise.all(unique(ids.map(function (id) { return pending[id]; }).filter(Boolean)));
  }
  // A title Wikidata does not link to its IMDb ID («فخر الدلتا»): when Cinemeta says it is Egyptian, it is found on Wikidata by its English name.
  // Titles asked for together share one search (three at a time).
  var deepQ = [], deepTimer = null;
  function deep(a) {
    var k = known[a.id] || {}, id = a.id;
    if (k.t || k.d > Date.now()) return Promise.resolve();
    if (deeping[id]) return deeping[id];
    var kind = a.kind === 'tv' ? 'tv' : 'movie';
    deeping[id] = json(CINEMETA + 'meta/' + (kind === 'tv' ? 'series/' : 'movie/') + id + '.json', 7000).then(function (d) {
      var m = (d && d.meta) || {};
      if (!/egypt/i.test(String(m.country || ''))) { remember(id, (known[id] || {}).t || '', Date.now() + 30 * DAY); save(); return; }
      var names = unique([a.titleEn || a.title, m.name].filter(function (n) { return n && !isArabic(n); }));
      return new Promise(function (done) {
        deepQ.push({ id: id, kind: kind, names: names, year: a.year || parseInt(m.year || m.releaseInfo, 10) || 0, done: done });
        if (!deepTimer) deepTimer = setTimeout(deepFlush, 60);
      });
    }, function () { /* asked again next time */ }).then(function () { delete deeping[id]; });
    return deeping[id];
  }
  function deepFlush() {
    var all = deepQ, groups = [], g = null; deepQ = []; deepTimer = null;
    all.forEach(function (it) {
      var words = g ? unique(g.words.concat(wordsOf(it.names))) : wordsOf(it.names);
      if (!g || g.items.length >= 3 || words.join(' OR ').length > 180) { g = { items: [], words: wordsOf(it.names) }; groups.push(g); } else g.words = words;
      g.items.push(it);
    });
    groups.forEach(function (g) {
      var job = !g.words.length ? Promise.resolve([]) : find(g.words.join(' OR ') + ' ' + EGYPT, 30).then(function (qs) { return details(qs, true); });
      job.then(function (ds) {
        g.items.forEach(function (it) {
          var d = best(it.names, ds, function (d) { return d.names; }, function (d) {
            return d.ar && d.kind === it.kind && (!d.tts.length || d.tts.indexOf(it.id) >= 0) && !(d.year && it.year && Math.abs(d.year - it.year) > 1);   // another IMDb title, kind or year: not this one
          });
          remember(it.id, d ? d.ar : '', Date.now() + 30 * DAY);
        });
        save();
      }, function () { /* asked again next time */ }).then(function () { g.items.forEach(function (it) { it.done(); }); });
    });
  }
  // Give a work its Arabic name; the English name stays findable as a synonym and is kept in titleEn. True when the shown name changed.
  function apply(a, name) {
    if (!name || a.title === name) return false;
    var syn = (a.synonyms || []).slice();
    if (a.title && syn.indexOf(a.title) < 0) syn.push(a.title);
    a.synonyms = syn; a.titleEn = a.titleEn || a.title;
    a.title = name; a.titleRomaji = name;      // the romaji name setting is for anime: an Egyptian work keeps its Arabic name either way
    return true;
  }
  function nameOf(a) { return (known[a.id] || {}).t; }
  function localize(list, late, deepN) {
    var titles = (list || []).filter(isTitle), now = Date.now(), want = [];
    titles.forEach(function (a) {
      var k = known[a.id];
      if (k && k.x > now) apply(a, k.t);
      else if (want.indexOf(a.id) < 0) want.push(a.id);
    });
    function more() { return deepN ? titles.filter(function (a) { var k = known[a.id] || {}; return !k.t && !(k.d > Date.now()); }).slice(0, deepN) : []; }
    if (!want.length && !more().length) return Promise.resolve(list);
    var asked = lookup(want).then(function () {
      var changed = titles.filter(function (a) { return want.indexOf(a.id) >= 0 && apply(a, nameOf(a)); }), extra = more();
      return Promise.all(extra.map(deep)).then(function () { return changed.concat(extra.filter(function (a) { return apply(a, nameOf(a)); })); });
    });
    return new Promise(function (resolve) {
      var open = true;
      var timer = setTimeout(function () {
        open = false; resolve(list);
        asked.then(function (changed) { if (changed.length && late) late(changed); }, function () {});
      }, WAIT);
      function finish() { if (open) { open = false; clearTimeout(timer); resolve(list); } }
      asked.then(finish, finish);
    });
  }
  var queue = [], lates = [], qTimer = null;
  function track(a, late) {
    if (!isTitle(a)) return;
    var k = known[a.id];
    if (k && k.x > Date.now()) { apply(a, k.t); return; }
    queue.push(a); if (late && lates.indexOf(late) < 0) lates.push(late);
    if (!qTimer) qTimer = setTimeout(flush, 300);                            // the cards of one screen go out as one batch
  }
  function flush() {
    var list = queue, fns = lates; queue = []; lates = []; qTimer = null;
    lookup(unique(list.map(function (a) { return a.id; }))).then(function () {
      var changed = list.filter(function (a) { return apply(a, nameOf(a)); });
      if (changed.length) fns.forEach(function (f) { try { f(changed); } catch (e) { /* a screen that is gone */ } });
    });
  }

  // ---- Search in Arabic letters: one search per typed text, shared by the movie and series searches ----
  function hitsFor(term) {
    var job = terms[term];
    if (job && Date.now() - job.at < 600000) return job.p;
    var p = find(term + ' ' + KINDS, 25).then(function (qs) {
      return details(qs, false).then(null, function () {                     // the query service is down: Egyptian works only, from Wikidata's API
        return find(term + ' ' + EGYPT + ' ' + KINDS, 12).then(function (eg) { return details(eg, true); });
      });
    }).then(function (ds) {
      ds = ds.filter(function (d) { return d.kind && d.egypt && d.ar; }).concat(ds.filter(function (d) { return d.kind && !(d.egypt && d.ar); }));   // Egyptian works first
      return Promise.all(ds.map(function (d) {
        var egypt = d.egypt && !!d.ar;
        if (d.tts[0]) return { id: d.tts[0], ar: d.ar, egypt: egypt, kind: d.kind };
        if (!egypt || !d.names.length) return null;
        return json(CINEMETA + 'catalog/' + (d.kind === 'tv' ? 'series' : 'movie') + '/top/search=' + encodeURIComponent(d.names[0]) + '.json', 7000).then(function (r) {
          var m = best(d.names, (r && r.metas) || [], function (m) { return [m.name]; }, function (m) {   // not linked to IMDb on Wikidata: found on Cinemeta by name
            var my = parseInt(m.year || m.releaseInfo, 10) || 0; return isTT(m.imdb_id || m.id) && !(d.year && my && Math.abs(d.year - my) > 1);
          });
          return m ? { id: m.imdb_id || m.id, ar: d.ar, egypt: true, kind: d.kind } : null;
        }, function () { return null; });
      }));
    }).then(function (l) { return l.filter(Boolean); });
    terms[term] = { at: Date.now(), p: p };
    p.then(null, function () { delete terms[term]; });
    return p;
  }
  function search(q, kind) {
    kind = kind === 'tv' ? 'tv' : 'movie';
    var term = String(q || '').split('').filter(function (c) { var n = c.charCodeAt(0); return n > 31 && n !== 34 && n !== 92; }).join('').replace(/\s+/g, ' ').trim();   // no quote or backslash: they could change the query
    if (!isArabic(term)) return Promise.resolve([]);
    return hitsFor(term).then(function (all) {
      var seen = {}, hits = all.filter(function (h) { if (h.kind !== kind || seen[h.id]) return false; seen[h.id] = true; return true; }).slice(0, 12);
      return Promise.all(hits.map(function (h) {
        return json(CINEMETA + 'meta/' + (kind === 'tv' ? 'series/' : 'movie/') + h.id + '.json', 7000).then(function (d) {
          var m = d && d.meta; if (!m || !m.name) return null;
          var year = parseInt(m.year || m.releaseInfo, 10) || null, a = {
            id: m.imdb_id || m.id || h.id, kind: kind, title: m.name, titleRomaji: m.name, synonyms: [], cover: m.poster || 'https://images.metahub.space/poster/small/' + h.id + '/img',
            banner: m.background || null, description: m.description || '', year: year, format: kind === 'tv' ? 'TV Show' : 'Movie', status: null,
            score: m.imdbRating || null, genres: m.genres || [], runtime: m.runtime || null, cast: (m.cast || []).slice(0, 6), episodes: null };
          if (h.egypt) { remember(a.id, h.ar, Date.now() + 30 * DAY); apply(a, h.ar); }
          else if (h.ar && a.synonyms.indexOf(h.ar) < 0) a.synonyms.push(h.ar);    // found by its Arabic name: English name shown, the Arabic one still ranks
          return a;
        }, function () { return null; });
      })).then(function (list) { save(); return list.filter(Boolean); });
    });
  }

  root.PopcornArabicTitles = { isArabic: isArabic, localize: localize, track: track, search: search };
}(typeof window !== 'undefined' ? window : this));
