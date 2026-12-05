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
  return { providerNotice: providerNotice };
}));
