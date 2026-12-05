/* Arabic titles for movies and series. ES5 for older Tizen engines.
   Cinemeta names every title in English: an Egyptian film is listed as "Bittersweet" instead of «عسل إسود», and a search typed in Arabic finds nothing.
   - localize(list, late): a movie or series whose original language is Arabic takes its Arabic name from Wikidata (looked up by IMDb ID);
     every other title keeps its English name. Answers within WAIT ms; a slower answer renames the titles afterwards through late(changed).
   - search(q, kind): a search typed in Arabic letters is answered from Wikidata's Arabic names; each match is then read from Cinemeta
     (poster, details, episodes), so it opens and plays like any other title. Arabic works carry their Arabic name, others their English one. */
(function (root) {
  'use strict';
  var SPARQL = 'https://query.wikidata.org/sparql?format=json&query=';
  var CINEMETA = 'https://v3-cinemeta.strem.io/meta/';
  // ISO 639-3 codes of Arabic and its spoken varieties (the P220 code of a work's original language, P364)
  var ARABIC = ' ara arb arz apc ajp acm acq acw acx acy adf aeb aec afb aao abh abv apd arq ars ary auz avl ayh ayl ayn ayp bbz pga shu ssh ';
  // Arab League members (P297 of the country of origin, P495): used only when Wikidata gives no original language
  var ARAB_COUNTRIES = ' EG SA AE KW QA BH OM YE IQ SY LB JO PS DZ MA TN LY SD MR SO DJ KM ';
  var LETTERS = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  var STORE = 'popcorn_ar_titles', DAY = 86400000, WAIT = 2500;
  var known = load(), pending = {};          // IMDb ID -> { t: Arabic name, or '' for a work that keeps its English name; x: when to ask again }

  function load() { try { return JSON.parse(root.localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }
  function save() {
    try {
      var now = Date.now(), ids = Object.keys(known).filter(function (id) { return known[id].x > now; });
      var keep = {}; ids.slice(-800).forEach(function (id) { keep[id] = known[id]; }); known = keep;
      root.localStorage.setItem(STORE, JSON.stringify(known));
    } catch (e) { /* no storage: this session only */ }
  }
  function json(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctl = root.AbortController ? new root.AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); reject(new Error('timeout')); }, ms);
      root.fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (d) { clearTimeout(timer); resolve(d); }, function (e) { clearTimeout(timer); reject(e); });
    });
  }
  function sparql(q) { return json(SPARQL + encodeURIComponent(q), 9000).then(function (d) { return (d.results && d.results.bindings) || []; }); }
  function value(b, k) { return b[k] ? b[k].value : ''; }
  function isArabic(text) { return LETTERS.test(String(text || '')); }
  function isTitle(a) { return !!a && (a.kind === 'movie' || a.kind === 'tv') && /^tt\d+$/.test(String(a.id)); }
  function clean(name) { return String(name || '').replace(/\s*\((فيلم|مسلسل)[^)]*\)\s*$/, '').trim(); }
  // The Arabic name to show, or '' when the work keeps its English one
  function arabicName(b) {
    var codes = value(b, 'codes').split(' ').filter(Boolean), countries = value(b, 'countries').split(' ').filter(Boolean);
    var arabicWork = codes.length ? codes.some(function (c) { return ARABIC.indexOf(' ' + c + ' ') >= 0; })
      : countries.some(function (c) { return ARAB_COUNTRIES.indexOf(' ' + c + ' ') >= 0; });
    var name = clean(value(b, 'ar'));
    return arabicWork && isArabic(name) ? name : '';
  }
  var FIELDS = ' (SAMPLE(?arLabel) AS ?ar) (GROUP_CONCAT(DISTINCT ?code) AS ?codes) (GROUP_CONCAT(DISTINCT ?country) AS ?countries) ';
  var DETAILS = ' OPTIONAL { ?item rdfs:label ?arLabel FILTER(LANG(?arLabel) = "ar") }' +
    ' OPTIONAL { ?item wdt:P364 ?language . ?language wdt:P220 ?code }' +
    ' OPTIONAL { ?item wdt:P495 ?origin . ?origin wdt:P297 ?country } ';
  function remember(id, name) { known[id] = { t: name, x: Date.now() + (name ? 30 : 3) * DAY }; }

  function lookup(ids) {
    var ask = ids.filter(function (id) { return !pending[id]; }), jobs = [];
    for (var i = 0; i < ask.length; i += 60) {
      (function (batch) {
        var job = sparql('SELECT ?imdb' + FIELDS + 'WHERE { VALUES ?imdb { "' + batch.join('" "') + '" } ?item wdt:P345 ?imdb .' + DETAILS + '} GROUP BY ?imdb')
          .then(function (rows) {
            var found = {};
            rows.forEach(function (b) { var id = value(b, 'imdb'); found[id] = found[id] || arabicName(b); });
            batch.forEach(function (id) { remember(id, found[id] || ''); });
            save();
          });
        batch.forEach(function (id) { pending[id] = job; });
        job.then(done, done);
        function done() { batch.forEach(function (id) { if (pending[id] === job) delete pending[id]; }); }
      }(ask.slice(i, i + 60)));
    }
    return Promise.all(ids.map(function (id) { return pending[id]; }).filter(Boolean).filter(function (p, n, all) { return all.indexOf(p) === n; }));
  }
  // Give a work its Arabic name; the English name stays findable as a synonym. True when the shown name changed.
  function apply(a, name) {
    if (!name || a.title === name) return false;
    var syn = (a.synonyms || []).slice();
    if (a.title && syn.indexOf(a.title) < 0) syn.push(a.title);
    a.synonyms = syn; a.titleEn = a.titleEn || a.title;
    a.title = name; a.titleRomaji = name;      // the romaji name setting is for anime: an Arabic work keeps its Arabic name either way
    return true;
  }
  function localize(list, late) {
    var items = (list || []).filter(isTitle), now = Date.now(), want = [];
    items.forEach(function (a) {
      var k = known[a.id];
      if (k && k.x > now) apply(a, k.t);
      else if (want.indexOf(a.id) < 0) want.push(a.id);
    });
    if (!want.length) return Promise.resolve(list);
    var asked = lookup(want).then(function () {
      return items.filter(function (a) { return want.indexOf(a.id) >= 0 && apply(a, (known[a.id] || {}).t); });
    });
    return new Promise(function (resolve) {
      var waiting = true;
      var timer = setTimeout(function () {
        waiting = false; resolve(list);
        asked.then(function (changed) { if (changed.length && late) late(changed); }, function () {});
      }, WAIT);
      function finish() { if (waiting) { waiting = false; clearTimeout(timer); resolve(list); } }
      asked.then(finish, finish);
    });
  }

  var KIND = { movie: 'wd:Q11424', tv: 'wd:Q5398426' };     // film, television series (and their subclasses)
  function search(q, kind) {
    kind = kind === 'tv' ? 'tv' : 'movie';
    var term = String(q || '').split('"').join(' ').split(String.fromCharCode(92)).join(' ').replace(/[\x00-\x1f\s]+/g, ' ').trim();   // no quote or backslash can end the query string
    if (!isArabic(term)) return Promise.resolve([]);
    var query = 'SELECT ?imdb ?ord' + FIELDS + '(SAMPLE(?enLabel) AS ?en) WHERE {' +
      ' SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "Search"; wikibase:endpoint "www.wikidata.org"; mwapi:srsearch "' + term + ' haswbstatement:P345"; mwapi:srlimit "30" .' +
      ' ?item wikibase:apiOutputItem mwapi:title . ?ord wikibase:apiOrdinal true . }' +
      ' ?item wdt:P345 ?imdb . FILTER(STRSTARTS(?imdb, "tt")) ?item wdt:P31/wdt:P279* ' + KIND[kind] + ' .' + DETAILS +
      ' OPTIONAL { ?item rdfs:label ?enLabel FILTER(LANG(?enLabel) = "en") } } GROUP BY ?imdb ?ord ORDER BY ?ord';
    return sparql(query).then(function (rows) {
      var seen = {}, hits = [];
      rows.forEach(function (b) {
        var id = value(b, 'imdb'); if (seen[id] || hits.length >= 12) return;
        seen[id] = true; remember(id, arabicName(b));
        hits.push({ id: id, ar: clean(value(b, 'ar')) });
      });
      save();
      return Promise.all(hits.map(function (h) {
        return json(CINEMETA + (kind === 'tv' ? 'series/' : 'movie/') + h.id + '.json', 7000).then(function (d) {
          var m = d && d.meta; if (!m || !m.name) return null;
          var year = parseInt(m.year || m.releaseInfo, 10) || null, a = {
            id: m.imdb_id || m.id || h.id, kind: kind, title: m.name, titleRomaji: m.name, synonyms: [], cover: m.poster || 'https://images.metahub.space/poster/small/' + h.id + '/img',
            banner: m.background || null, description: m.description || '', year: year, format: kind === 'tv' ? 'TV Show' : 'Movie', status: null,
            score: m.imdbRating || null, genres: m.genres || [], runtime: m.runtime || null, cast: (m.cast || []).slice(0, 6), episodes: null };
          if (!apply(a, known[h.id].t) && h.ar && a.synonyms.indexOf(h.ar) < 0) a.synonyms.push(h.ar);   // a foreign work found by its Arabic name: English name shown, Arabic one still ranks
          return a;
        }, function () { return null; });
      })).then(function (list) { return list.filter(Boolean); });
    });
  }

  root.PopcornArabicTitles = { isArabic: isArabic, localize: localize, search: search };
}(typeof window !== 'undefined' ? window : this));
