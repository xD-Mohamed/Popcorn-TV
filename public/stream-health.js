(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PopcornStreamHealth = factory();
}(this, function () {
  'use strict';
  function providerNotice(stream) {
    if (!stream) return false;
    var label = [stream.name, stream.title, stream.description, stream.matched].join(' ');
    if (/\bpublic\s+rate[-\s]?limit\s+exceeded\b/i.test(label)) return true;
    return [stream.url, stream.proxyUrl].some(function (value) {
      var url = String(value || '');
      try { url = decodeURIComponent(url); } catch (e) {}
      return /https?:\/\/(?:[\w-]+\.)*elfhosted\.com\/assets\/public-rate-limit-exceeded\.mp4(?:\b|$)/i.test(url);
    });
  }
  function orderedEmbeds(list, preferNoAds, hasAds, lead) {
    return (list || []).map(function (entry, index) { return { entry: entry, index: index }; }).filter(function (row) {
      return row.entry && (!row.entry.health || row.entry.health.state !== 'dead');
    }).sort(function (x, y) {
      var a = x.entry, b = y.entry;
      if (preferNoAds && !!hasAds(a.key) !== !!hasAds(b.key)) return +!!hasAds(a.key) - +!!hasAds(b.key);
      if (!!a.clickToPlay !== !!b.clickToPlay) return +!!b.clickToPlay - +!!a.clickToPlay;
      if (lead && (a.key === lead) !== (b.key === lead)) return a.key === lead ? -1 : 1;   // a slow probe does not demote the lead server
      return +(!!(b.health && b.health.state === 'reachable')) - +(!!(a.health && a.health.state === 'reachable')) || x.index - y.index;
    }).map(function (row) { return row.entry; });
  }
  function bingeEvent(raw, origin) {
    if (origin !== 'https://bingeapi.st' || !raw || raw.source !== 'bingeapi_player') return null;
    if (raw.event === 'error') {
      var message = String(raw.info || '').slice(0, 100);
      return { event: /all.*servers|no.*sources|episode.*(unavailable|not available)|title.*(not found|doesn.t exist)/i.test(message) ? 'exhausted' : 'retrying' };
    }
    return /^(play|pause|ended|time|duration|seek|serverchange)$/.test(raw.event) ? { event: raw.event, value: raw.info } : null;
  }
  function customTemplates(value) {
    var seen = Object.create(null);
    return String(value || '').split(/\s*\|\s*/).filter(function (x) {
      if (seen[x] || !/^https:\/\/[^\s@]+$/i.test(x) || !/\{(?:id|imdb|tmdb)\}/.test(x)) return false;
      seen[x] = true; return true;
    }).slice(0, 6);
  }
  function distinctEmbeds(list) {
    var seen = Object.create(null);
    return list.filter(function (e) {
      if (!e || typeof e.url !== 'string') return false;
      var id;
      try { id = new URL(e.url).href; } catch (err) { return false; }
      if (seen[id]) return false;
      seen[id] = true;
      return true;
    });
  }
  // The server that last played a title is tried first for its next episode.
  function rememberServer(map, title, server, now, cap) {
    var rows = [], next = {};
    Object.keys(map || {}).forEach(function (k) {
      var v = map[k];
      if (k !== title && v && typeof v.k === 'string') rows.push([k, v]);
    });
    rows.sort(function (a, b) { return (+b[1].t || 0) - (+a[1].t || 0); });
    rows.slice(0, Math.max(0, (cap || 120) - 1)).forEach(function (r) { next[r[0]] = r[1]; });
    if (title && server) next[title] = { k: String(server), t: now };
    return next;
  }
  function preferServer(list, server) {
    var i = -1;
    for (var j = 0; server && j < list.length; j++) if (list[j] && list[j].key === server) { i = j; break; }
    return i > 0 ? [list[i]].concat(list.slice(0, i), list.slice(i + 1)) : list;
  }
  function preferOrder(order, server) {
    var keys = String(order || '').split(',').filter(Boolean);
    if (!server || keys.indexOf(server) < 0) return keys.join(',');
    return [server].concat(keys.filter(function (k) { return k !== server; })).join(',');
  }
  return { providerNotice: providerNotice, orderedEmbeds: orderedEmbeds, bingeEvent: bingeEvent, customTemplates: customTemplates,
    distinctEmbeds: distinctEmbeds, rememberServer: rememberServer, preferServer: preferServer, preferOrder: preferOrder };
}));
