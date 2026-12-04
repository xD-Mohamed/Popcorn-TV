/* A series may have several AniList TV media IDs. Keep every ID and episode
   local to its release. Only a verified chronological edge can join titles. */
(function (root) {
  'use strict';
  var owner = {}, records = {}, checked = {}, groups = [];
  function tv(a) { return a && a.kind === 'anime' && a.format === 'TV' && Number(a.id) > 0; }
  function seasonTitle(title) {
    var s = String(title || '').toLowerCase().trim();
    var m = /^(.*?)\s*[:\-]?\s*(?:season\s+(\d+)|(\d+)(?:st|nd|rd|th)\s+season|(?:the\s+)?(final)\s+season)(?:\s*[:\-]?\s*(?:part|cour)\s*(\d+))?(?:\s*[:–-]\s*.+)?\s*[.!]?$/i.exec(s);
    var part = !m && /^(.*?)\s*[:\-]?\s+(?:part|cour)\s*(\d+)[.!]?$/i.exec(s);
    var root = m ? m[1] : part ? part[1] : s, number = m ? +(m[2] || m[3] || 0) : 0;
    var label = m ? (number ? 'Season ' + number : 'Final season') + (m[5] ? ' · Part ' + m[5] : '') : part ? 'Part ' + part[2] : '';
    return { base: root.replace(/[\s:.,!_–—-]+/g, ' ').trim(), n: number, label: label };
  }
  function qualifier(a) {
    var first = seasonTitle(a.title); return first.label ? first : seasonTitle(a.titleRomaji);
  }
  function sameSeries(a, b) {
    if (!tv(a) || !tv(b)) return false;
    if (!qualifier(a).label && !qualifier(b).label) {
      var left = a.title.split(':')[0].trim().toLowerCase(), right = b.title.split(':')[0].trim().toLowerCase();
      return left.length >= 5 && left === right && /\barc\b/i.test(a.title + ' ' + b.title) &&
        (a.title.indexOf(':') > 0 || b.title.indexOf(':') > 0);
    }
    var aTitles = [a.title, a.titleRomaji], bTitles = [b.title, b.titleRomaji];
    return aTitles.some(function (x) {
      var name = seasonTitle(x).base;
      return !!name && bTitles.some(function (y) { return name === seasonTitle(y).base; });
    });
  }
  function copy(a, into) {
    var out = into || {};
    Object.keys(a || {}).forEach(function (k) {
      if (k !== 'seriesParts' && a[k] != null && a[k] !== '') out[k] = a[k];
    });
    return out;
  }
  function store(a) {
    if (!tv(a) || !owner[a.id]) return;
    copy(a, records[a.id] || (records[a.id] = {}));
  }
  function join(a, b) {
    if (!sameSeries(a, b)) return false;
    var previous = owner[a.id], next = owner[b.id], group = previous || next;
    if (!group) { group = { key: 'al-series:' + a.id, ids: [], follows: {} }; groups.push(group); }
    if (previous && next && previous !== next) {
      next.ids.forEach(function (id) { owner[id] = group; if (group.ids.indexOf(id) < 0) group.ids.push(id); });
      Object.keys(next.follows).forEach(function (id) { if (!group.follows[id]) group.follows[id] = next.follows[id]; });
      groups.splice(groups.indexOf(next), 1);
    }
    group.follows[b.id] = +a.id;
    [a,b].forEach(function (item) { owner[item.id] = group; if (group.ids.indexOf(+item.id) < 0) group.ids.push(+item.id); store(item); });
    return previous !== group || next !== group;
  }
  // Verified AniList SEQUEL/PREQUEL pair. Airing counts are populated from the
  // live catalog, never inferred from the original 170-episode release.
  join({ id: 97940, kind: 'anime', format: 'TV', title: 'Black Clover', episodes: 170, year: 2017 },
       { id: 195604, kind: 'anime', format: 'TV', title: 'Black Clover Season 2', titleRomaji: 'Black Clover 2nd Season' });
  // Verified IMDb adaptation of this AniList TV series. Keep the IMDb item
  // when it is the only result (notably the Series filter).
  var imdbAnime = { tt7441658: 97940 };
  function key(a) {
    var id = tv(a) ? a.id : a && a.kind === 'tv' ? imdbAnime[a.id] : 0;
    return id && owner[id] ? owner[id].key : '';
  }
  function nextPart(a) {
    var group = tv(a) && owner[a.id];
    if (!group) return null;
    var successors = group.ids.filter(function (id) { return group.follows[id] === Number(a.id); });
    return successors.length === 1 && records[successors[0]] ? copy(records[successors[0]]) : null;
  }
  function parts(a) {
    if (!tv(a) || !key(a)) return [];
    store(a);
    var group = owner[a.id], pending = group.ids.slice(), ordered = [];
    while (pending.length) {
      var index = 0;
      for (var i = 0; i < pending.length; i++) if (pending.indexOf(group.follows[pending[i]]) < 0) { index = i; break; }
      ordered.push(copy(records[pending.splice(index, 1)[0]]));
    }
    return ordered;
  }
  function collapse(items) {
    var result = [], done = {}, anime = {};
    items.forEach(function (a) { if (tv(a) && key(a)) { (a.seriesParts || []).forEach(store); store(a); anime[key(a)] = a; } });
    items.forEach(function (a) {
      var k = key(a);
      if (!k) { result.push(a); return; }
      if (done[k]) return;
      done[k] = true;
      if (!anime[k]) { result.push(a); return; }
      var list = parts(anime[k]), card = copy(list[0]);
      if (!card.cover) card.cover = anime[k].cover;
      if (!card.banner) card.banner = anime[k].banner;
      card.seriesParts = list; result.push(card);
    });
    return result;
  }
  var fields = 'id type format status episodes seasonYear startDate{year} title{english romaji} coverImage{large extraLarge} bannerImage genres nextAiringEpisode{episode airingAt} description(asHtml:false)';
  function mapped(m) {
    if (!m || m.type !== 'ANIME' || m.format !== 'TV') return null;
    return { id: m.id, kind: 'anime', format: m.format, title: m.title.english || m.title.romaji, titleRomaji: m.title.romaji,
      episodes: m.episodes, status: m.status, year: m.seasonYear || (m.startDate && m.startDate.year),
      cover: m.coverImage && (m.coverImage.extraLarge || m.coverImage.large), coverSm: m.coverImage && m.coverImage.large,
      banner: m.bannerImage, genres: m.genres, description: String(m.description || '').replace(/<[^>]+>/g, ''),
      next: m.nextAiringEpisode && { ep: m.nextAiringEpisode.episode, at: m.nextAiringEpisode.airingAt } };
  }
  function register(nodes) {
    var changed = false;
    nodes.forEach(function (m) {
      var a = mapped(m); if (!a) return;
      ((m.relations && m.relations.edges) || []).forEach(function (edge) {
        if (edge.relationType !== 'PREQUEL' && edge.relationType !== 'SEQUEL') return;
        var other = mapped(edge.node); if (!other) return;
        if (edge.relationType === 'PREQUEL' ? join(other, a) : join(a, other)) changed = true;
      });
      store(a);
    });
    return changed;
  }
  function discover(items, includeBase) {
    var ids = [], waits = [], now = Date.now();
    items.forEach(function (a) {
      if (!tv(a) || (!includeBase && !qualifier(a).label && !/\barc\b/i.test(a.title))) return;
      var check = checked[a.id];
      if (check && check.until > now) { if (waits.indexOf(check.promise) < 0) waits.push(check.promise); return; }
      if (ids.length < 12 && ids.indexOf(+a.id) < 0) ids.push(+a.id);
    });
    if (ids.length && root.EA && root.EA.aniQuery) {
      var query = 'query($ids:[Int]){Page(perPage:12){media(id_in:$ids,type:ANIME,isAdult:false){' + fields +
        ' relations{edges{relationType node{' + fields + '}}}}}}';
      var request = root.EA.aniQuery(query, { ids: ids }).then(function (d) { return register((d && d.Page && d.Page.media) || []); }, function () {
        ids.forEach(function (id) { checked[id].until = Date.now() + 60000; }); return false;
      });
      ids.forEach(function (id) { checked[id] = { promise: request, until: now + 1800000 }; });
      waits.push(request);
    }
    return Promise.all(waits).then(function (updates) { return updates.some(Boolean); });
  }
  function discoverFamily(a, current) {
    var visited = {};
    function step() {
      if (!current()) return Promise.resolve();
      var family = parts(a); if (!family.length) family = [a];
      var unseen = family.filter(function (item) { return !visited[item.id]; }).slice(0, 12);
      if (!unseen.length) return Promise.resolve();
      unseen.forEach(function (item) { visited[item.id] = true; });
      return discover(unseen, true).then(step);
    }
    return step();
  }
  root.PopcornAnimeSeries = { key: key, parts: parts, nextPart: nextPart, collapse: collapse, discover: discover, discoverFamily: discoverFamily, register: register,
    seasonLabel: function (a, index) { return qualifier(a).label || (/\barc\b/i.test(a.title) ? a.title.split(':').pop().trim() : 'Season ' + (index + 1)); } };
}(typeof window === 'undefined' ? module.exports : window));
