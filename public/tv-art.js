// Look up replacement art only after a visible item's supplied images have failed.
(function (root) {
  'use strict';
  var cache = [], jobs = [], running = 0;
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
    var ctrl = root.AbortController ? new AbortController() : null;
    var options = ctrl ? { signal: ctrl.signal } : {};
    var url = 'https://v3-cinemeta.strem.io/meta/' + (title.kind === 'tv' ? 'series' : 'movie') + '/' + id + '.json';
    if (anime) {
      url = 'https://graphql.anilist.co'; options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify({ query: 'query($id:Int){Media(id:$id,type:ANIME){id coverImage{extraLarge large medium} bannerImage}}', variables: { id: Number(id) } });
    }
    return new Promise(function (resolve) {
      var timeout = setTimeout(function () { if (ctrl) ctrl.abort(); resolve([]); }, 4500);
      fetch(url, options).then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
        clearTimeout(timeout);
        if (anime) {
          var a = d.data && d.data.Media, c = a && a.coverImage || {};
          resolve(a && String(a.id) === id ? unique([c.large, c.medium, c.extraLarge, a.bannerImage]) : []);
        } else {
          var m = d.meta;
          resolve(m && String(m.id) === id ? unique([m.poster, m.background]) : []);
        }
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
  root.PopcornArt = { unique: unique, lookup: lookup };
}(window));
