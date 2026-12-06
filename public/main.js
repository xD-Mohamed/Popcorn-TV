const POPCORN_API_URL = ""; // Set in private Samsung builds by tools/build_wgt.py; never commit an invite URL.

(function () {
  'use strict';

  // ======================= Constants & helpers =======================
  var BACKS = [10009, 27, 8, 166, 461, 10182];                       // Tizen Return, Esc, Backspace, browser/webOS back, Exit
  function isBackKey(k) { return BACKS.indexOf(k) > -1; }
  var KEY = { UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39, ENTER: 13, BACK: 10009, ESC: 27, BKSP: 8, SPACE: 32,
              PLAY: 415, PAUSE: 19, PLAYPAUSE: 10252, STOP: 413, FF: 417, RW: 412 };
  var GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror', 'Mystery', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural'];
  var IS_SAFARI = /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Android|Tizen|SMART-?TV|Web0S|NetCast/i.test(navigator.userAgent);
  var IS_TV = /Tizen|SMART-?TV|Web0S|NetCast|AniUltimatiumTV|AFT[A-Z]/i.test(navigator.userAgent);      // AniUltimatiumTV = the Android TV / Fire TV app
  // Selected Lucide 1.87.0 vectors. Licence and Feather attribution travel with the TV package.
  var ICONS = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    browse: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    list: '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
    gear: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    person: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    profile: '<path d="M17.925 20.056a6 6 0 0 0-11.851.001"/><circle cx="12" cy="11" r="4"/><circle cx="12" cy="12" r="10"/>',
    anime: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    film: '<path d="m12.296 3.464 3.02 3.956"/><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m6.18 5.276 3.1 3.899"/>',
    tv: '<path d="M7 21h10"/><rect width="20" height="14" x="2" y="3" rx="2"/>',
    live: '<path d="M16.247 7.761a6 6 0 0 1 0 8.478"/><path d="M19.075 4.933a10 10 0 0 1 0 14.134"/><path d="M4.925 19.067a10 10 0 0 1 0-14.134"/><path d="M7.753 16.239a6 6 0 0 1 0-8.478"/><circle cx="12" cy="12" r="2"/>',
    sports: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
    cal: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
    prev: '<path d="M17.971 4.285A2 2 0 0 1 21 6v12a2 2 0 0 1-3.029 1.715l-9.997-5.998a2 2 0 0 1-.003-3.432z"/><path d="M3 20V4"/>',
    next: '<path d="M21 4v16"/><path d="M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z"/>',
    rew: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    ff: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    mute: '<path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z"/><path d="m16.5 14.5 5-5"/><path d="m16.5 9.5 5 5"/>',
    vol: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    cc: '<rect width="18" height="14" x="3" y="5" rx="2" ry="2"/><path d="M7 15h4m4 0h2M7 11h2m4 0h4"/>',
    fs: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    pip: '<path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
    bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    peers: '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    link: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>',
    sort: '<path d="M2 5h20"/><path d="M6 12h12"/><path d="M9 19h6"/>',
    layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    qr: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
    unplug: '<circle cx="12" cy="12" r="10"/><line x1="9" x2="15" y1="15" y2="9"/>',
    airplay: '<path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1"/><path d="m12 15 5 6H7Z"/>'
  };
  function ic(n, label) {
    if (!Object.prototype.hasOwnProperty.call(ICONS, n)) return '';
    var aria = label ? 'role="img" aria-label="' + esc(label) + '"' : 'aria-hidden="true"';
    return '<svg class="ic" viewBox="0 0 24 24" focusable="false" ' + aria + '><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[n] + '</g></svg>';
  }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ext(a, b) { Object.keys(b || {}).forEach(function (k) { a[k] = b[k]; }); return a; }
  function hasCls(e, c) { return (' ' + e.className + ' ').indexOf(' ' + c + ' ') > -1; }
  function up(e, cls) { while (e && e !== document) { if (e.nodeType === 1 && hasCls(e, cls)) return e; e = e.parentNode; } return null; }
  function fmt(t) {
    if (!isFinite(t)) t = 0; t = Math.floor(t);
    var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  // Per-profile keys (list, history, progress, AniList link) get the profile id appended; the first profile keeps the old names (see start.js)
  function pk(k) { var p = window.EA_PROFILE; return p && p.id !== 'p1' && window.EA_PROF && EA_PROF.perProfile.test(k) ? k + '@' + p.id : k; }
  var cardPrefs = Object.create(null);
  function cardPref(k, fallback) {
    var key = pk(k);
    if (!(key in cardPrefs)) cardPrefs[key] = store.get(k, fallback);
    return cardPrefs[key];
  }
  window.addEventListener('storage', function (e) { if (e.key === null) cardPrefs = Object.create(null); else delete cardPrefs[e.key]; });
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(pk(k)); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { var key = pk(k); delete cardPrefs[key]; try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { try { prune(); localStorage.setItem(key, JSON.stringify(v)); } catch (e2) { /* storage full */ } } }
  };
  function prune() { try { ['ea_adseen', 'ea_live_countries', 'ea_am'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* ignore */ } }   // storage full: drop the caches first

  // Kinds: 'anime' (AniList), 'movie' and 'tv' (Cinemeta + hosted players). TV episodes are numbered season*1000+episode (S2 E5 = 2005).
  function isVid(a) { return !!a && (a.kind === 'movie' || a.kind === 'tv'); }
  function isTv(a) { return !!a && a.kind === 'tv'; }
  function modeOf(a) { return a.kind === 'movie' ? 'movies' : a.kind === 'tv' ? 'tv' : 'anime'; }
  function isHomeTab(t) { return t === 'discover' || t === 'home' || t === 'movies' || t === 'tv'; }
  function tvS(ep) { return Math.floor(ep / 1000) || 1; }
  function tvE(ep) { return ep % 1000 || 1; }
  function epLabel(a, ep) { return isTv(a) ? 'S' + tvS(ep) + ' E' + tvE(ep) : 'EP ' + ep; }
  // Old TV browsers (Tizen 4 = Chromium 56, Tizen 5 = 63, 5.5 = 69, 6 = 76) cannot even parse the hosted movie players' code (ES2018/ES2020 syntax: object spread, optional chaining, nullish operator)
  var OLD_ENGINE = (function () { try { new Function('var o={a:1},b={.' + '..o};return o?' + '.a?' + '?b.a'); return false; } catch (e) { return true; } })();
  var CHROME_V = (function () { var m = navigator.userAgent.match(/Chrome\/(\d+)/); return m ? +m[1] : 0; })();
  // Fast mode (stored as ea_lite): no animations / banner rotation, smaller pictures. Default on for the oldest engines (Chromium < 63: Tizen 4)
  var LITE = store.get('ea_lite', null); if (LITE === null) LITE = OLD_ENGINE && CHROME_V > 0 && CHROME_V < 63;

  // AniUltimatium Lite (lite.html / AniultimatiumLite.wgt): no hosted players and no scraped anime; only the viewer's add-ons, public-domain films, IPTV and direct streams
  var ED_LITE = !!window.EA_LITE;
  if (ED_LITE && !/^(best|rand|first|u:)/.test(String(store.get('ea_msrc', 'best')))) store.set(playbackKey('ea_msrc'), 'best');
  if (ED_LITE && !store.get('ea_ui_lite2', false)) { store.set('ea_ui', 'modern'); store.set('ea_ui_lite2', true); }      // Lite: side-rail look (the Apple-TV style pill does not suit it)
  if (ED_LITE && store.get('ea_ui', 'modern') === 'cine') store.set('ea_ui', 'modern');
  if (window.EA_NOVARS && store.get('ea_ui', 'classic') !== 'classic') store.set('ea_ui', 'classic');        // engines without CSS variables (Tizen 3) always use the Classic look
  var UI_MODERN = ED_LITE && store.get('ea_ui', 'modern') === 'modern';          // side rail look (its remote navigation differs)
  var UI_CINE = false;              // Cinematic look: Apple TV style, floating top bar (navigates like Classic)
  function bodyCls() { var pz = store.get('ea_pz', 'normal'); return (IS_TV ? 'tv' : 'desktop') + (ED_LITE ? '' : ' cinema-tv') + (ED_LITE ? ' ed-lite' : '') + (LITE ? ' lite' : '') + (UI_MODERN || UI_CINE ? ' ui-modern' : '') + (UI_CINE ? ' ui-cine' : '') + (pz === 'small' ? ' pz-s' : pz === 'large' ? ' pz-l' : ''); }
  document.body.className = bodyCls();
  // Cinema starts with automatic playback. Keep previous-edition overrides available to that edition.
  function playbackKey(k) {
    return !ED_LITE && /^(ea_msrc|ea_mq|ea_q)$/.test(k) ? 'cinema_' + k : k;
  }
  var state = {
    view: 'home', tab: 'home', focusEl: null, anime: null, ep: 1, hls: null, token: 0,
    hero: [], heroIdx: 0, heroTimer: null, hudTimer: null, lastSave: 0, returnFocus: null,
    genre: '', epRange: 0, searchTimer: null, trackUrls: [],
    mode: 'anime', smode: 'all', speed: 1, audioPref: store.get('ea_audio', 'sub'), srcAudio: 'sub', cache: {}, skip: null, mvia: 'auto', mq: store.get(playbackKey('ea_mq'), 'auto')
  };

  // ======================= Persistence =======================
  // Airing info: a.next = { ep: next episode number, at: when it airs (unix seconds) }. Shown as a small badge on cards and a tag in the hero / detail page.
  function airIn(at) {                                                             // "in 40m" / "in 5h" / "in 2d 3h"
    var m = Math.round((at * 1000 - Date.now()) / 60000);
    if (m <= 0) return 'now';
    if (m < 60) return 'in ' + m + 'm';
    if (m < 1440) return 'in ' + Math.floor(m / 60) + 'h' + (m % 60 >= 10 && m < 360 ? ' ' + (m % 60) + 'm' : '');
    return 'in ' + Math.floor(m / 1440) + 'd' + (Math.floor((m % 1440) / 60) ? ' ' + Math.floor((m % 1440) / 60) + 'h' : '');
  }
  function clock12() { return !!(store.get('ea_live_set', {}) || {}).clock12; }
  function fmtTime(at) { var d = new Date(at * 1000), h = d.getHours(), m = d.getMinutes(); m = m < 10 ? '0' + m : '' + m; if (clock12()) return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM'); return (h < 10 ? '0' + h : h) + ':' + m; }
  function fmtDay(at) { var d = new Date(at * 1000), n = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]; return n + ' ' + fmtTime(at); }
  function airBadgeOn() { return cardPref('ea_airbadge', true) !== false; }
  function airBadgeText(n) { return 'EP ' + n.ep + ' · ' + airIn(n.at); }
  function paintAir(c) {                                                           // (re)draw the airing badge of one card
    var a = c.__anime, p = c.querySelector('.poster'); if (!p) return;
    var old = p.querySelector('.badge.air'); if (old) p.removeChild(old);
    if (!a || !a.next || !airBadgeOn() || c.__cont || c.__hist || a.kind !== 'anime') return;
    if (a.next.at * 1000 - Date.now() > 7 * 86400000) return;
    p.appendChild(el('div', 'badge air', esc(airBadgeText(a.next))));
  }
  function paintAirBadges() { var cs = document.querySelectorAll('#rows .card, #listGrid .card, #searchGrid .card'); for (var i = 0; i < cs.length; i++) paintAir(cs[i]); }
  function tname(a) { return a.titleAr && isVid(a) ? a.titleAr : a.titleRomaji && cardPref('ea_tlang', 'en') === 'romaji' ? a.titleRomaji : a.title; }

  function isEgyptianArabic(a) { return isVid(a) && a.originCountry === 'EG' && a.originalLanguage === 'ar' && !!a.titleAr; }
  function keyOf(a) { return (a.kind === 'movie' ? 'm:' : a.kind === 'tv' ? 't:' : 'a:') + a.id; }
  function slim(a) {
    return { id: a.id, kind: isVid(a) ? a.kind : 'anime', mal: a.mal || null, title: a.title, titleRomaji: a.titleRomaji, titleAr: a.titleAr || null, titleEn: a.titleEn || null, tmdb: a.tmdb || null, catalogId: a.catalogId || null, imdbId: a.imdbId || null, metadataOnly: !!a.metadataOnly, cover: a.cover, coverSm: a.coverSm || null, banner: a.banner, color: a.color,
             description: (a.description || '').slice(0, 500), episodes: a.episodes, airedEpisodes: a.airedEpisodes || null, format: a.format, year: a.year, runtime: a.runtime || null, cast: a.cast || [],
             status: a.status, next: a.next ? { ep: a.next.ep, at: a.next.at } : null, genres: a.genres || [], synonyms: a.synonyms || [], score: a.score };
  }
  function nowTs() { return Date.now(); }
  function getDel() { return store.get('ea_del', {}); }
  function addDel(k) { var d = getDel(); d[k] = nowTs(); store.set('ea_del', d); }
  function getProg() { return store.get('ea_progress', {}); }
  function progOf(a) { return getProg()[keyOf(a)]; }
  function setProg(a, ep, time, dur) {
    var p = getProg();
    p[keyOf(a)] = { anime: slim(a), ep: ep, time: time, dur: dur, ts: nowTs() };
    store.set('ea_progress', p); scheduleSync();
  }
  function removeProg(key) {
    var p = getProg(); delete p[key]; store.set('ea_progress', p); addDel('p:' + key); scheduleSync();
  }
  function inList(a) { var k = keyOf(a); return store.get('ea_list', []).some(function (x) { return (x.key || keyOf(x)) === k; }); }
  function toggleList(a) {
    var k = keyOf(a), l = store.get('ea_list', []), had = false;
    l = l.filter(function (x) { if ((x.key || keyOf(x)) === k) { had = true; return false; } return true; });
    if (had) addDel('l:' + k); else { var it = slim(a); it.key = k; it.ts = nowTs(); it.st = 'planning'; l.unshift(it); }
    store.set('ea_list', l); scheduleSync();
    toast(had ? 'Removed from My List' : 'Added to My List');
    return !had;
  }
  // ---- Library statuses (Watching / Planning / Completed / Paused / Dropped), kept with each list entry and synced with it ----
  var ST_ORDER = ['watching', 'planning', 'completed', 'paused', 'dropped'];
  var ST_CYCLE = ['planning', 'watching', 'completed', 'paused', 'dropped'];                // the detail-page button goes through these in turn
  var ST_LABEL = { watching: 'Watching', planning: 'Planning', completed: 'Completed', paused: 'Paused', dropped: 'Dropped' };
  function listItem(a) { var k = keyOf(a), l = store.get('ea_list', []); for (var i = 0; i < l.length; i++) if ((l[i].key || keyOf(l[i])) === k) return l[i]; return null; }
  function statusOf(a) { var it = listItem(a); return it ? (it.st || 'planning') : ''; }
  function setStatus(a, st) {
    var k = keyOf(a), l = store.get('ea_list', []), hit = false;
    l.forEach(function (x) { if ((x.key || keyOf(x)) === k && x.st !== st) { x.st = st; x.ts = nowTs(); hit = true; } });
    if (hit) { store.set('ea_list', l); scheduleSync(); }
    return hit;
  }
  function autoStatus(a, ep, finished) {                                           // watching an episode moves a Planning / Paused entry to Watching; the last episode completes it
    if (!a || isVid(a)) return;
    var cur = statusOf(a); if (!cur) return;
    if (finished && a.episodes && ep >= a.episodes) { if (cur !== 'completed') setStatus(a, 'completed'); return; }
    if (cur === 'planning' || cur === 'paused') setStatus(a, 'watching');
  }
  function getHist() { return store.get('ea_hist', []); }
  function addHist(a, ep) {
    var k = keyOf(a), h = getHist().filter(function (x) { return !(x.key === k && x.ep === ep); });
    h.unshift({ key: k, anime: slim(a), ep: ep, ts: nowTs() });
    store.set('ea_hist', h.slice(0, 200)); scheduleSync();
  }
  function removeHist(key, ep) {
    store.set('ea_hist', getHist().filter(function (x) { return !((x.key || keyOf(x.anime)) === key && x.ep === ep); }));
    addDel('h:' + key + ':' + ep); scheduleSync();
  }
  function clearHist() { store.set('ea_hist', []); addDel('h:all'); scheduleSync(); }
  function continueItems() {
    var p = getProg(), out = [];
    Object.keys(p).forEach(function (k) { if (p[k] && p[k].anime && (state.mode === 'all' || modeOf(p[k].anime) === state.mode)) out.push(p[k]); });
    out.sort(function (a, b) { return b.ts - a.ts; });
    return out.slice(0, 20);
  }
  // one-time migration from the older id-keyed progress
  (function migrate() {
    var p = getProg(), changed = false;
    Object.keys(p).forEach(function (k) { if (!/^[amt]:/.test(k)) { p['a:' + k] = p[k]; delete p[k]; changed = true; } });
    if (changed) store.set('ea_progress', p);
  })();

  // ---- accounts & cloud sync ----
  function auth() { return store.get('ea_auth', null); }
  function localData() { return { progress: getProg(), list: store.get('ea_list', []), history: getHist(), deleted: getDel() }; }
  function mergeData(L, R) {
    L = L || {}; R = R || {};
    var del = {};
    [L.deleted || {}, R.deleted || {}].forEach(function (d) { Object.keys(d).forEach(function (k) { del[k] = Math.max(del[k] || 0, d[k]); }); });
    var prog = {};
    [L.progress || {}, R.progress || {}].forEach(function (pp) { Object.keys(pp).forEach(function (k) { if (!prog[k] || pp[k].ts > prog[k].ts) prog[k] = pp[k]; }); });
    Object.keys(prog).forEach(function (k) { if ((del['p:' + k] || 0) >= prog[k].ts) delete prog[k]; });
    var lm = {};
    (L.list || []).concat(R.list || []).forEach(function (x) { var k = x.key || keyOf(x); x.key = k; x.ts = x.ts || 0; if (!lm[k] || x.ts > lm[k].ts) lm[k] = x; });
    var list = Object.keys(lm).map(function (k) { return lm[k]; }).filter(function (x) { return (del['l:' + x.key] || 0) < x.ts || !del['l:' + x.key]; })
      .sort(function (a, b) { return b.ts - a.ts; });
    var hm = {};
    (L.history || []).concat(R.history || []).forEach(function (x) { var k = x.key + ':' + x.ep; if (!hm[k] || x.ts > hm[k].ts) hm[k] = x; });
    var hist = Object.keys(hm).map(function (k) { return hm[k]; }).filter(function (x) {
      return x.ts > (del['h:all'] || 0) && x.ts > (del['h:' + x.key + ':' + x.ep] || 0);
    }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, 200);
    return { progress: prog, list: list, history: hist, deleted: del };
  }
  var syncTimer = null;
  function scheduleSync() { if (!auth()) return; clearTimeout(syncTimer); syncTimer = setTimeout(function () { syncNow(false); }, 2500); }
  function syncNow(manual) {
    if (!auth()) return Promise.resolve();
    return api({ action: 'sync_get' }).then(function (r) {
      var m = mergeData(localData(), r.data || {});
      store.set('ea_progress', m.progress); store.set('ea_list', m.list); store.set('ea_hist', m.history); store.set('ea_del', m.deleted);
      return api({ action: 'sync_put' }, { body: { data: m } });
    }).then(function () {
      if (manual) toast('Synced');
      if (isHomeTab(state.tab)) renderContinue();
      if (state.tab === 'list') renderList();
      if (state.tab === 'history') renderHistory();
    }).catch(function (e) {
      if (/sign in again/i.test(e.message)) { store.set('ea_auth', null); paintTabs(); if (state.tab === 'account') renderAccount(); }
      if (manual) toast('Sync failed: ' + e.message);
    });
  }

  // ======================= SourceIQ: ranks sources from real outcomes on this device (see iq.js) =======================
  var SRC_KEYS = window.SourceIQ ? SourceIQ.DEFAULT_ORDER : ['animex', 'animeyubi', 'anikoto', 'aniwaves'];
  var iq = window.SourceIQ ? SourceIQ.create({ get: function () { return store.get('ea_iq', null); }, set: function (v) { store.set('ea_iq', v); } })
    : { order: function (k) { return k; }, recordTrace: function () {}, recordPlay: function () {}, status: function () { return { short: '' }; }, rank: function (k) { return k; } };
  function iqOrder() { return iq.order(SRC_KEYS).join(','); }
  function playFailed() {                       // the stream of this source did not (or stopped) play: remember it once per attempt
    var p = state.pPlay;
    if (p && !p.failed && p.key) {
      p.failed = true;
      if (p.ok) flushQuality(true);                                      // it had started: that is a drop (counted with its quality)
      else { iq.recordPlay(p.key, false); forgetTitleServer(state.anime, p.key); }   // a failed start
    }
  }
  // ---- Playback quality, measured while a stream plays (stalls, resolution, seconds watched) and given to SourceIQ when playback ends or drops ----
  function qInit() { state.pq = { stalls: 0, stallMs: 0, waitAt: 0, played: 0, lastT: -1, h: 0 }; }
  function qHeight() { var h = state.hls && state.hls.levels && state.hls.currentLevel >= 0 && state.hls.levels[state.hls.currentLevel] ? state.hls.levels[state.hls.currentLevel].height : 0; return h || video.videoHeight || 0; }
  function flushQuality(dropped) {
    var q = state.pq, p = state.pPlay; state.pq = null;
    if (!q || !p || !p.key || !state.anime || isVid(state.anime)) return;
    if (q.waitAt) q.stallMs += Date.now() - q.waitAt;
    iq.recordQuality(p.key, { played: q.played, stalls: q.stalls, stallMs: q.stallMs, height: q.h, dropped: !!dropped });
  }
  function streamDead() {                       // route switch did not help: refresh a possibly stale prefetched link once, else try the next source
    var d = state.src;
    if (d && d.pre && !state.preRetried && state.anime && !isVid(state.anime)) {
      state.preRetried = true; toast('Refreshing the link…');
      play(state.anime, state.ep, video.currentTime > 5 ? video.currentTime : state.startAt, true, state.srcSkip);
      return true;
    }
    if (!ED_LITE && state.anime && isVid(state.anime) && !state.anime.direct && state.mvia === 'auto' && state.embeds && state.embeds.length) {
      state.embedResume = video.currentTime > 1 ? video.currentTime : state.startAt || 0;
      state.embedIdx = 0;
      if (OLD_ENGINE) { stopVideo(); showOldEng(false); }
      else { toast('Trying another player…'); startEmbed(state.embeds[0].url); }
      return true;
    }
    if (ED_LITE && liteAdvance('stopped')) return true;
    playFailed();
    return nextSource();
  }

  // ======================= API =======================
  // Keep old upstream overrides out of the new backend slot; do not touch other saved settings.
  function apiBase() {
    var custom = (store.get('ea_popcorn_server', '') || '').trim();
    if (custom) return (/^https?:\/\//i.test(custom) ? custom : 'http://' + custom).replace(/\/+$/, '');
    if (/^https?:$/.test(location.protocol)) {
      var scope = location.pathname.match(/^\/s\/[0-9a-f]{24}(?=\/|$)/);
      return location.origin + (scope ? scope[0] : '');
    }
    return POPCORN_API_URL;
  }
  function streamServerStatus() {
    if (!apiBase()) return 'Stream server: not configured';
    return store.get('ea_popcorn_server', '') ? 'Stream server: custom address saved' : 'Stream server: configured automatically';
  }
  // Stability: every API call has a time limit (a hung connection never leaves the screen waiting forever), and a plain GET gets one more try after a dropped connection or a 502/503/504
  function delay(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function fetchRetry(url, init, ms) {
    function once() { return Promise.race([fetch(url, init), new Promise(function (_, rej) { setTimeout(function () { rej(new Error('The server did not answer in time')); }, ms); })]); }
    function go(n) {
      return once().then(function (r) { return (r.status === 502 || r.status === 503 || r.status === 504) && n < 1 && !init.body ? delay(700).then(function () { return go(n + 1); }) : r; },
        function (e) { if (n < 1 && !init.body && !(e && e.name === 'AbortError')) return delay(700).then(function () { return go(n + 1); }); throw e; });
    }
    return go(0);
  }
  function api(params, opts) {
    opts = opts || {};
    var amId = (params.action === 'sources' && params.id) || (params.action === 'subs' && params.anilist) || '';
    if (amId && !opts.hasAm) {
      return aniFull(amId).then(function (am) {
        var p2 = {}; Object.keys(params).forEach(function (k) { p2[k] = params[k]; });
        if (am) p2.am = am;
        return api(p2, { body: opts.body, hasAm: true, signal: opts.signal });
      });
    }
    var qs = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    var headers = {}, au = auth(), init = { headers: headers };
    if (opts.signal) init.signal = opts.signal;
    if (opts.headers) Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
    if (au && /^(me|sync_get|sync_put)$/.test(params.action)) headers.Authorization = 'Bearer ' + au.token;
    if (opts.body) { init.method = 'POST'; headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    var aniAct = /^(home|trending|search)$/.test(params.action);
    var ckey = /^(search|trending|movies_search)$/.test(params.action) && !opts.body ? qs : null;
    if (ckey && apiCache[ckey] && Date.now() - apiCache[ckey].t < 120000) return Promise.resolve(apiCache[ckey].d);       // same search again within 2 min
    if (opts.catalogSearch) return remote();  // search all catalogs on the selected server; anime retains its device fallback
    // A server that AniList blocks (Cloudflare Workers) is skipped for 10 minutes: ask AniList from the device straight away (saves a failing round trip)
    if (aniAct && Date.now() < (store.get('ea_aldirect', 0) || 0)) return aniDirect(params).catch(function () { return remote(true); });
    if (/^(search|trending)$/.test(params.action)) return aniDirect(params).then(function (d) { if (ckey) apiCache[ckey] = { t: Date.now(), d: d }; return d; }, function () { return remote(true); });   // search: the device asks AniList itself; the server (AniList, else Kitsu) is the backup
    return remote();
    function remote(triedDirect) {
      var base = apiBase(), url = base + '/api?' + qs;
      var response = !base ? Promise.reject(new Error('No Popcorn server is set up. Open Settings → Stream server'))
        : opts.once ? fetch(url, init) : fetchRetry(url, init, /^(sources|movie_sources|movie_home|proxy)$/.test(params.action) ? 45000 : 25000);
      return response.then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) { var er = new Error(j.error || 'HTTP ' + r.status); er.data = j; er.status = r.status; er.nojson = !Object.keys(j).length; throw er; }
          return j;
        });
      }).then(function (j) {
        if (opts.catalogSearch && !Array.isArray(params.action === 'movies_home' ? j.rows : j.results)) throw new Error('Invalid catalog response');
        if (ckey) { apiCache[ckey] = { t: Date.now(), d: j }; var ks = Object.keys(apiCache); if (ks.length > 12) delete apiCache[ks[0]]; }
        return j;
      }).catch(function (e) {
        // Some hosts (e.g. Cloudflare Workers) get blocked by AniList: ask AniList straight from the device instead
        if (aniAct && !triedDirect && !(e && e.name === 'AbortError')) {
          if (/403/.test(e.message || '')) store.set('ea_aldirect', Date.now() + 10 * 60 * 1000);
          return aniDirect(params).catch(function () { throw e; });
        }
        throw e;
      });
    }
  }
  var apiCache = {};
  // Full AniList record, handed to the backend so it never has to reach AniList itself (Cloudflare Workers get blocked there)
  // Kept on the device (12 h; 2 h while a show is airing) so opening a show again costs no AniList request at all
  var AM_FIELDS = 'id idMal title{english romaji native} status format episodes seasonYear startDate{year month day} genres synonyms nextAiringEpisode{episode airingAt timeUntilAiring}';
  var amCache = {}, amInflight = {};
  function amGet(id) {
    if (amCache[id] !== undefined) return amCache[id];
    var all = store.get('ea_am', {}), e = all[id];
    if (e && Date.now() < e.x) return (amCache[id] = e.v);
    return undefined;
  }
  function amPut(id, media) {
    var v = JSON.stringify(media); amCache[id] = v;
    var all = store.get('ea_am', {}), now = Date.now(), keys = Object.keys(all);
    all[id] = { v: v, x: now + (media && media.status === 'RELEASING' ? 2 : 12) * 3600000 };
    if (keys.length > 80) keys.sort(function (a, b) { return all[a].x - all[b].x; }).slice(0, keys.length - 80).forEach(function (k) { delete all[k]; });
    store.set('ea_am', all); return v;
  }
  function aniFull(id) {
    if (!id || isNaN(id)) return Promise.resolve('');
    var c = amGet(id); if (c !== undefined) return Promise.resolve(c);
    if (amInflight[id]) return amInflight[id];
    return (amInflight[id] = aniQuery('query($id:Int){Media(id:$id,type:ANIME){' + AM_FIELDS + '}}', { id: Number(id) })
      .then(function (d) { delete amInflight[id]; return amPut(id, d.Media); }, function () { delete amInflight[id]; return ''; }));
  }
  var AL_F = 'id title{romaji english} coverImage{extraLarge large color} bannerImage description(asHtml:false) idMal episodes nextAiringEpisode{episode airingAt} format seasonYear averageScore status genres synonyms popularity isAdult';
  // Episodes aired in the last 7 days -> "Popular This Week" (most popular shows with a new episode) and "New Releases" (newest first)
  function weekRows(d) {
    var sched = [].concat((d.week && d.week.airingSchedules) || [], (d.week2 && d.week2.airingSchedules) || []), seen = {}, latest = [];
    sched.forEach(function (x) { var m = x.media; if (!m || m.isAdult || seen[m.id]) return; seen[m.id] = 1; latest.push({ m: m, at: x.airingAt, pop: m.popularity || 0 }); });
    return { pop: latest.slice().sort(function (a, b) { return b.pop - a.pop; }).slice(0, 20).map(function (x) { return aniMap(x.m); }),
             fresh: latest.filter(function (x) { return x.pop >= 2000; }).sort(function (a, b) { return b.at - a.at; }).slice(0, 20).map(function (x) { return aniMap(x.m); }) };
  }
  function aniMap(m) {
    return { id: m.id, mal: m.idMal || null, kind: 'anime', title: m.title.english || m.title.romaji, titleRomaji: m.title.romaji,
      cover: m.coverImage.extraLarge || m.coverImage.large, coverSm: m.coverImage.large || null, banner: m.bannerImage || null, color: m.coverImage.color || null,
      description: (m.description || '').replace(/<[^>]+>/g, '').trim(),
      episodes: m.episodes || (m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : null), format: m.format, year: m.seasonYear,
      status: m.status, genres: m.genres || [], synonyms: (m.synonyms || []).filter(function (x) { return /^[\x20-\x7e]+$/.test(x); }).slice(0, 4),
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
      next: m.nextAiringEpisode && m.nextAiringEpisode.airingAt ? { ep: m.nextAiringEpisode.episode, at: m.nextAiringEpisode.airingAt } : null };
  }
  // ---- AniList from the device: ONE queue for every request (AniList allows 30 requests a minute per IP and answers 429 above that) ----
  // Requests run one at a time, spaced out when AniList says few are left (X-RateLimit-Remaining), and a 429 waits Retry-After seconds and tries again (twice).
  var alQ = { busy: false, list: [], until: 0, last: 0 };
  function alSend(body, token) {
    return new Promise(function (resolve, reject) { alQ.list.push({ body: body, token: token, resolve: resolve, reject: reject, tries: 0 }); alPump(); });
  }
  function alPump() {
    if (alQ.busy || !alQ.list.length) return;
    var job = alQ.list[0], now = Date.now(), wait = Math.max(alQ.until - now, alQ.last + 120 - now, 0);
    if (wait > 0) { alQ.busy = true; setTimeout(function () { alQ.busy = false; alPump(); }, wait); return; }
    alQ.busy = true; alQ.last = now;
    var h = { 'Content-Type': 'application/json', Accept: 'application/json' }; if (job.token) h.Authorization = 'Bearer ' + job.token;
    fetch('https://graphql.anilist.co', { method: 'POST', headers: h, body: job.body }).then(function (r) {
      var rem = parseInt(r.headers.get('X-RateLimit-Remaining'), 10), reset = parseInt(r.headers.get('X-RateLimit-Reset'), 10);
      if (r.status === 429) {
        var ra = parseInt(r.headers.get('Retry-After'), 10); if (!(ra > 0)) ra = reset > 0 ? Math.max(1, reset - Math.floor(Date.now() / 1000)) : 30;
        alQ.until = Date.now() + Math.min(ra, 65) * 1000;
        if (job.tries++ < 2) { if (ra > 3) toast('AniList is busy — retrying in ' + ra + 's'); return 'retry'; }
        var e = new Error('AniList is busy (too many requests) — try again in a minute'); e.status = 429; throw e;
      }
      if (rem >= 0 && rem <= 3) alQ.until = Date.now() + (rem <= 1 ? 8000 : 2500);       // nearly out: slow down instead of hitting the wall
      return r.json().catch(function () { return {}; }).then(function (j) { j.__status = r.status; return j; });
    }).then(function (j) {
      alQ.busy = false;
      if (j === 'retry') { alPump(); return; }
      alQ.list.shift(); job.resolve(j); alPump();
    }, function (err) { alQ.busy = false; alQ.list.shift(); job.reject(err); alPump(); });
  }
  function aniQuery(query, vars) {
    return alSend(JSON.stringify({ query: query, variables: vars || {} })).then(function (j) {
      if (!j.data) throw new Error(j.errors && j.errors[0] && j.errors[0].message ? 'AniList: ' + j.errors[0].message : 'AniList unavailable'); return j.data; });
  }
  function aniDirect(p) {
    var shelf = function (a, args) { return a + ':Page(perPage:20){media(type:ANIME,isAdult:false,' + args + '){...F}}'; };
    if (p.action === 'home') {
      var hc = store.get('ea_homec', null);
      if (hc && Date.now() - hc.t < 15 * 60000 && hc.d && hc.d.rows) return Promise.resolve(hc.d);       // one home request per 15 min at most
      var mo = new Date().getUTCMonth(), season = ['WINTER', 'SPRING', 'SUMMER', 'FALL'][Math.floor(mo / 3)];
      var now = Math.floor(Date.now() / 1000), sch = function (a, pg) { return a + ':Page(page:' + pg + ',perPage:50){airingSchedules(airingAt_greater:$a,airingAt_lesser:$b,sort:TIME_DESC){airingAt media{...F}}}'; };
      var q = 'query($season:MediaSeason,$year:Int,$a:Int,$b:Int){' + [sch('week', 1), sch('week2', 2), shelf('trending', 'sort:TRENDING_DESC'), shelf('season', 'season:$season,seasonYear:$year,sort:POPULARITY_DESC'),
        shelf('top', 'sort:SCORE_DESC'), shelf('action', 'genre:"Action",sort:POPULARITY_DESC'), shelf('romance', 'genre:"Romance",sort:POPULARITY_DESC'),
        shelf('comedy', 'genre:"Comedy",sort:POPULARITY_DESC'), shelf('fantasy', 'genre:"Fantasy",sort:POPULARITY_DESC')].join(' ') + '} fragment F on Media{' + AL_F + '}';
      return aniQuery(q, { season: season, year: new Date().getUTCFullYear(), a: now - 7 * 86400, b: Math.floor(now / 600) * 600 }).then(function (d) {
        var names = [['trending', 'Trending Now'], ['season', 'Popular This Season'], ['top', 'Top Rated'], ['action', 'Action'], ['romance', 'Romance'], ['comedy', 'Comedy'], ['fantasy', 'Fantasy']];
        var rows = names.map(function (n) { return { title: n[1], items: ((d[n[0]] && d[n[0]].media) || []).map(aniMap) }; });
        var w = weekRows(d); rows.splice(1, 0, { title: 'Popular This Week', items: w.pop }, { title: 'New Releases', items: w.fresh });
        var out = { rows: rows.filter(function (r) { return r.items.length; }) };
        store.set('ea_homec', { t: Date.now(), d: out });
        return out;
      }, function (e) { if (hc && hc.d && hc.d.rows) return hc.d; throw e; });          // AniList busy: last home page is better than an error
    }
    var term = p.action === 'search' ? p.q : '', genre = p.action === 'search' ? p.genre : '';
    return aniQuery('query($s:String,$g:String,$sort:[MediaSort]){Page(perPage:30){media(type:ANIME,search:$s,genre:$g,sort:$sort,isAdult:false){' + AL_F + '}}}',
      { s: term || undefined, g: genre || undefined, sort: [term ? 'SEARCH_MATCH' : (p.action === 'trending' ? 'TRENDING_DESC' : 'POPULARITY_DESC')] }).then(function (d) {
      return { results: d.Page.media.map(aniMap) };
    });
  }
  function toast(t) {
    var e = $('toast'); e.textContent = t; e.className = 'on';
    clearTimeout(toast.t); toast.t = setTimeout(function () { e.className = ''; }, 2400);
  }

  // ======================= Cards & rows =======================
  function runtimeOf(r) {                                                             // "109 min" -> "1h 49m"
    var m = /^(\d+)\s*min/i.exec(String(r || '')); if (!m) return r || '';
    var t = +m[1]; return t >= 60 ? Math.floor(t / 60) + 'h ' + (t % 60) + 'm' : t + 'm';
  }
  function leftLabel(sec) {                                                           // "52m left", "1h 33m left"
    var m = Math.max(1, Math.round(sec / 60)), h = Math.floor(m / 60);
    return (h ? h + 'h ' + (m % 60) + 'm' : m + 'm') + ' left';
  }
  function card(a, extra) {
    var c = el('div', 'card focusable');
    var p = el('div', 'poster');
    var img = el('img'); img.alt = '';
    c.__posterImage = img;
    var label = tname(a) || '';
    p.setAttribute('data-title', label);
    var wide = extra && (extra.wide || extra.cont);
    titleImage(img, a, window.PopcornArt.tileImages(a, wide), false);
    p.appendChild(img);
    var movie = a.kind === 'movie';
    if (extra && extra.cont) {
      p.appendChild(el('div', 'badge ep', (UI_CINE || ED_LITE) && extra.dur > 60 ? leftLabel(extra.dur - extra.time) : movie ? 'RESUME' : epLabel(a, extra.ep)));
      if (extra.dur) p.appendChild(el('div', 'pbar', '<i style="width:' + Math.min(100, extra.time / extra.dur * 100) + '%"></i>'));
    } else if (extra && extra.rel) {
      p.appendChild(el('div', 'badge ep', esc(extra.rel)));
    } else if (extra && extra.al) {
      p.appendChild(el('div', 'badge ep al', 'EP ' + extra.ep));
    } else if (extra && extra.hist) {
      p.appendChild(el('div', 'badge ep', movie ? 'MOVIE' : epLabel(a, extra.ep)));
    } else if (a.score) p.appendChild(el('div', 'badge', ic('star', 'Rating') + ' ' + esc(a.score)));
    if (extra && (extra.cont || extra.hist)) {
      var remove = el('button', 'cx', ic('close'));
      remove.setAttribute('aria-label', 'Remove ' + label + (extra.hist ? ' from History' : ' from Continue Watching'));
      p.appendChild(remove);
    }
    if (extra && extra.st) p.appendChild(el('div', 'badge st st-' + extra.st, esc(ST_LABEL[extra.st] || extra.st)));
    c.appendChild(p);
    var title = el('div', 'ct'); title.textContent = label; title.dir = 'auto'; c.appendChild(title);

    c.__anime = a;
    if (a.next && (!extra || extra.st)) paintAir(c);
    if (extra && extra.cont) { c.__cont = extra; }
    if (extra && extra.hist) { c.__hist = extra; }
    return c;
  }
  function titleImage(img, title, candidates, immediate) {
    var urls = window.PopcornArt.unique(candidates);
    var job = { title: title, list: urls, tried: [], fetched: false };
    img.__artJob = job; img.style.display = ''; img.className = ''; img.removeAttribute('src');
    img.onload = titleImageLoaded;
    img.onerror = titleImageFailed;
    if (immediate || !lazyIO) tryTitleImage(img, job);
    else { img.__src = urls[0] || true; lazyIO.observe(img); }
  }
  function titleImageLoaded() {
    if (!this.__artJob) return;
    this.className = 'ld'; this.style.display = '';
    if (this.parentNode) this.parentNode.removeAttribute('data-art-missing');
  }
  function titleImageFailed() {
    if (this.__artJob) tryTitleImage(this, this.__artJob);
  }
  function discardImages(root) {
    if (!root) return;
    var images = root.getElementsByTagName('img');
    for (var i = 0; i < images.length; i++) {
      if (lazyIO && images[i].__src) lazyIO.unobserve(images[i]);
      images[i].__src = null; images[i].__artJob = null;
    }
  }
  function clearCards(root) { discardImages(root); root.textContent = ''; }
  function tryTitleImage(img, job) {
    if (img.__artJob !== job) return;
    img.__src = null;
    while (job.list.length) {
      var next = job.list.shift();
      if (job.tried.indexOf(next) !== -1) continue;
      job.tried.push(next); img.src = next; return;
    }
    if (img.parentNode) img.parentNode.setAttribute('data-art-missing', '');
    if (!job.fetched && document.documentElement.contains(img)) {
      job.fetched = true;
      window.PopcornArt.lookup(job.title).then(function (urls) {
        if (img.__artJob !== job || !document.documentElement.contains(img)) return;
        job.list = urls.slice(); tryTitleImage(img, job);
      });
    } else { img.style.display = 'none'; }
  }
  // Pictures load only when their card is near the screen (IntersectionObserver: Chromium 51+, so Tizen 4 too); everything else waits.
  // A remote moves one card at a time, so the next few cards in a row are loaded when a card gets focus (see setFocus).
  var lazyIO = window.IntersectionObserver ? new IntersectionObserver(function (ents) {
    ents.forEach(function (en) { if (en.isIntersecting || en.intersectionRatio > 0) { lazyIO.unobserve(en.target); loadImg(en.target); } });
  }, { rootMargin: '400px 0px 400px 0px' }) : null;
  function loadImg(img) { if (img.__artJob && img.__src) { tryTitleImage(img, img.__artJob); return; } if (img.__src) { var u = img.__src; img.__src = null; img.src = u; } }
  function lazyImg(img, url, alt) {
    img.__alt = alt && alt !== url ? alt : null;
    if (!url) return;
    if (!lazyIO) { img.src = url; return; }
    img.__src = url; lazyIO.observe(img);
  }
  function warmNear(e) {                                             // focused card: load it and its next 5 neighbours in the row
    var n = e, i = 0;
    while (n && i < 6) { var im = n.__posterImage; if (im && im.__src) { lazyIO.unobserve(im); loadImg(im); } n = n.nextElementSibling; i++; }
  }
  function skeletonRows() {
    var rows = $('rows'); clearCards(rows);
    for (var r = 0; r < 2; r++) {
      var row = el('div', 'row skel', '<div class="rowhead"><h3>&nbsp;</h3></div>');
      var t = el('div', 'track');
      for (var i = 0; i < 9; i++) t.appendChild(el('div', 'card', '<div class="poster"></div><div class="ct">.</div>'));
      row.appendChild(t); rows.appendChild(row);
    }
  }
  function rowButtons() {
    return '<div class="rowbtns"><button class="rowbtn" data-dir="-1" aria-label="Scroll row left">' + ic('left') +
      '</button><button class="rowbtn" data-dir="1" aria-label="Scroll row right">' + ic('right') + '</button></div>';
  }
  function makeRow(title, items, cls, extraFn) {                                   // a row of cards that is not appended yet (feed.js builds its own rows with it)
    var row = el('div', 'row' + (cls ? ' ' + cls : ''));
    row.appendChild(el('div', 'rowhead', '<h3>' + esc(title) + '</h3>' + rowButtons()));
    var track = el('div', 'track');
    items.forEach(function (it) { track.appendChild(card(it, extraFn ? extraFn(it) : undefined)); });
    row.appendChild(track); return row;
  }
  function addRow(title, items, contMode) {
    var row = el('div', 'row');
    var head = el('div', 'rowhead', '<h3>' + esc(title) + '</h3>' + rowButtons());
    var track = el('div', 'track');
    items.forEach(function (it) {
      track.appendChild(contMode ? card(it.anime, { cont: true, ep: it.ep, time: it.time, dur: it.dur }) : card(it));
    });
    row.appendChild(head); row.appendChild(track);
    $('rows').appendChild(row);
  }

  // ======================= Home =======================
  var catalogues = [
    { mode: 'anime', tab: 'home', title: 'Trending anime', query: { action: 'home' } },
    { mode: 'movies', tab: 'movies', title: 'Movies this week', query: { action: 'movies_home' } },
    { mode: 'tv', tab: 'tv', title: 'Popular series', query: { action: 'movies_home', type: 'series' } }
  ];
  var discoverVisit = 0;
  var homeSeries = Object.create(null);
  var homeGroupTimer = 0, homeGroupQueue = [];
  function updateHomeTitle(previous, merged) {
    var oldTitle = previous.title, oldCover = previous.cover;
    ext(previous, merged);
    if (previous.title === oldTitle && previous.cover === oldCover) return;
    var cards = $('rows').querySelectorAll('.card');
    for (var i = 0; i < cards.length; i++) if (cards[i].__anime === previous) {
      cards[i].querySelector('.ct').textContent = tname(previous);
      var img = cards[i].__posterImage;
      if (img && oldCover !== previous.cover) titleImage(img, previous, window.PopcornArt.tileImages(previous, !!up(cards[i], 'wide-shelf')), false);
    }
  }
  function discoverHomeGroups(items) {
    var series = window.PopcornAnimeSeries, registry = homeSeries;
    if (!series || !series.discover) return;
    items.forEach(function (a) { if (a.kind === 'anime' && a.format === 'TV' && !series.key(a)) homeGroupQueue.push(a); });
    if (homeGroupTimer || !homeGroupQueue.length) return;
    homeGroupTimer = setTimeout(function () {
      var batch = homeGroupQueue; homeGroupQueue = []; homeGroupTimer = 0;
      series.discover(batch).then(function () {
        if (registry !== homeSeries || !(state.tab === 'discover' || state.tab === 'home')) return;
        batch.forEach(function (a) {
          var family = series.key(a); if (!family) return;
          var first = registry[family] || (registry[family] = a), merged = series.collapse([first, a]);
          if (merged.length !== 1) return;
          updateHomeTitle(first, merged[0]); if (a !== first) updateHomeTitle(a, merged[0]);
        });
      });
    }, 200);
  }
  function homeSeriesRow(items, limit, seen) {
    var series = window.PopcornAnimeSeries, out = [], used = Object.create(null);
    (series ? series.collapse(items) : items).forEach(function (a) {
      if (!a || !a.id || !a.title || (seen && !a.cover)) return;
      var k = keyOf(a), family = series && (state.tab === 'discover' || a.kind === 'anime') && series.key(a), previous = family && homeSeries[family];
      if (previous) {
        var merged = series.collapse([previous, a]);
        if (merged.length === 1) {
          updateHomeTitle(previous, merged[0]);
          return;
        }
      }
      if (out.length >= limit || used[k] || (seen && seen[k])) return;
      used[k] = true;
      if (family || a.kind === 'anime' && a.format === 'TV') a = ext({}, a);
      if (family && !previous) homeSeries[family] = a;
      out.push(a);
    });
    discoverHomeGroups(out); return out;
  }
  var catalogueRequests = {};
  function requestCatalogue(c, force) {
    var cache = state.cache, pending = catalogueRequests[c.mode];
    if (!force && cache[c.mode]) return Promise.resolve(cache[c.mode]);
    if (pending && pending.cache === cache) return pending.request;
    var req = api(c.query).then(function (data) {
      if (!data || !(data.rows || []).some(function (r) { return r.items && r.items.length; })) throw new Error('Empty catalogue');
      cache[c.mode] = data; return data;
    });
    catalogueRequests[c.mode] = { cache: cache, request: req };
    function done() { if (catalogueRequests[c.mode] && catalogueRequests[c.mode].request === req) delete catalogueRequests[c.mode]; }
    req.then(done, done); return req;
  }
  var browseGenres = GENRES.concat(['Animation', 'Crime', 'Family', 'Music', 'Thriller', 'Documentary', 'Historical']);
  function genreKey(g) {
    var key = String(g || '').toLowerCase().trim();
    return /^(sci[ -]?fi|science fiction)$/.test(key) ? 'sci-fi' : key;
  }
  function catalogueTitles() {
    var entries = [], seen = Object.create(null), shelfGenres = browseGenres.map(genreKey);
    catalogues.forEach(function (c) {
      if (!catOn(c.tab) || !state.cache[c.mode]) return;
      (state.cache[c.mode].rows || []).forEach(function (row) {
        var shelf = genreKey(row.title);
        (row.items || []).forEach(function (a) {
          if (!a || !a.id || !a.title) return;
          var key = keyOf(a), entry = seen[key];
          if (!entry) { entry = seen[key] = { a: a, key: key, genres: [], mode: c.mode }; entries.push(entry); }
          var genres = (a.genres || []).map(genreKey);
          if (shelfGenres.indexOf(shelf) >= 0) genres.push(shelf);
          genres.forEach(function (g) { if (g && entry.genres.indexOf(g) < 0) entry.genres.push(g); });
        });
      });
    });
    var families = Object.create(null), distinct = [], series = window.PopcornAnimeSeries;
    if (!series) return entries;
    entries.forEach(function (entry) {
      var k = series.key(entry.a), first = k && families[k];
      if (first) {
        var merged = series.collapse([first.a, entry.a]);
        if (merged.length === 1) {
          first.a = merged[0]; first.key = keyOf(first.a); first.mode = modeOf(first.a);
          entry.genres.forEach(function (g) { if (first.genres.indexOf(g) < 0) first.genres.push(g); });
          return;
        }
      }
      if (k && !first) families[k] = entry;
      distinct.push(entry);
    });
    return distinct;
  }
  function mixedTitles(entries, limit, perKind) {
    var groups = {}, out = [];
    catalogues.forEach(function (c) { groups[c.mode] = []; });
    entries.forEach(function (e) { if (groups[e.mode].length < perKind) groups[e.mode].push(e.a); });
    for (var i = 0; i < perKind && out.length < limit; i++) {
      catalogues.forEach(function (c) { if (out.length < limit && groups[c.mode][i]) out.push(groups[c.mode][i]); });
    }
    return out;
  }
  function localPicks(entries, progress, list, history) {
    var known = Object.create(null), interests = Object.create(null), byKey = Object.create(null);
    entries.forEach(function (e) { byKey[e.key] = e; });
    function signal(a, weight, dropped) {
      if (!a || !a.id) return;
      var k = keyOf(a), old = known[k];
      if (old && (old.dropped || (!dropped && old.weight >= weight))) return;
      known[k] = { weight: weight, dropped: dropped, genres: (a.genres && a.genres.length ? a.genres.map(genreKey) : byKey[k] ? byKey[k].genres : []) };
    }
    var statusWeight = { completed: 5, watching: 4, planning: 2, paused: 1 };
    list.forEach(function (a) { if (a) signal(a, statusWeight[a.st || 'planning'] || 0, a.st === 'dropped'); });
    Object.keys(progress).forEach(function (k) {
      var p = progress[k]; if (p) signal(p.anime, p.dur > 0 && p.time / p.dur >= 0.7 ? 4 : p.time >= 60 || p.ep > 1 && !isVid(p.anime) ? 3 : 1);
    });
    history.forEach(function (h) { if (h) signal(h.anime, 1); });
    Object.keys(known).forEach(function (k) {
      var s = known[k]; if (!s.dropped) s.genres.forEach(function (g) { interests[g] = (interests[g] || 0) + s.weight; });
    });
    var personalized = Object.keys(interests).length > 0, ranked = [];
    entries.forEach(function (e, order) {
      if (known[e.key]) return;
      var affinity = e.genres.reduce(function (n, g) { return n + (interests[g] || 0); }, 0);
      if (personalized && !affinity) return;
      var rating = parseFloat(e.a.score) || 0;
      ranked.push({ a: e.a, mode: e.mode, affinity: affinity, rating: rating > 10 ? rating / 10 : rating, order: order });
    });
    ranked.sort(function (a, b) { return b.affinity - a.affinity || b.rating - a.rating || a.order - b.order; });
    return { title: personalized ? 'Recommended for you' : 'Popular across collections', items: mixedTitles(ranked, 14, 14) };
  }
  function renderLocalPicks() {
    var rowBox = $('rows'), prev = $('localPicks');
    var picks = store.get('ea_recs', true) ? localPicks(catalogueTitles(), getProg(), store.get('ea_list', []), getHist()) : { items: [] };
    var ids = picks.items.map(keyOf).join('|');
    if (prev && prev.__ids === ids && prev.__label === picks.title) return;
    var old = prev && state.returnFocus && prev.contains(state.returnFocus) ? state.returnFocus : null;
    var at = old ? Array.prototype.indexOf.call(old.parentNode.children, old) : 0;
    var row = picks.items.length ? makeRow(picks.title, picks.items, 'catalog-row') : null;
    if (row) { row.id = 'localPicks'; row.__ids = ids; row.__label = picks.title; }
    if (prev) discardImages(prev);
    if (prev && row) rowBox.replaceChild(row, prev);
    else if (prev) rowBox.removeChild(prev);
    else if (row) rowBox.appendChild(row);
    if (old) {
      var cards = row ? row.querySelectorAll('.card') : [], k = keyOf(old.__anime);
      state.returnFocus = cards[Math.min(at, cards.length - 1)] || rowBox.querySelector('.card') || $('heroPlay');
      for (var i = 0; i < cards.length; i++) if (keyOf(cards[i].__anime) === k) { state.returnFocus = cards[i]; break; }
    }
  }
  function loadDiscover(force) {
    clearTimeout(homeGroupTimer); homeGroupTimer = 0; homeGroupQueue = [];
    homeSeries = Object.create(null);
    if (window.TVCatalogue) TVCatalogue.stop();
    var visit = ++discoverVisit, ready = 0, pending = 0, missed = 0;
    var rowBox = $('rows');
    var available = catalogues.filter(function (c) { return catOn(c.tab); }).map(function (c) { return c.mode; });
    var modes = available.filter(function (m) { return m !== 'tv'; }); if (!modes.length) modes = available;
    var priorKind = store.get('ea_spotlight_kind', ''), wanted = modes[(modes.indexOf(priorKind) + 1) % modes.length];
    var bins = {}, pool = {}, firstMode = '', opened = false, grace = 0;
    function cycle(choices, startMode, prefix) {
      var types = modes.filter(function (m) { return choices[m] && choices[m].length; });
      if (!types.length && choices.tv) types = ['tv'];
      var arranged = prefix.slice(), names = Object.create(null); arranged.forEach(function (a) { names[spotName(a)] = true; });
      var start = Math.max(0, types.indexOf(startMode));
      for (var rank = 0; rank < 8; rank++) for (var i = 0; i < types.length; i++) {
        var a = choices[types[(start + i) % types.length]][rank];
        if (a && arranged.length < 8 && !names[spotName(a)]) { names[spotName(a)] = true; arranged.push(a); }
      }
      return arranged;
    }
    function freshCycle() {
      var choices = {}, last = modeOf(state.hero[state.heroIdx]);
      Object.keys(pool).forEach(function (m) { choices[m] = catalogueSpotlights(m, pool[m].items, pool[m].rows, false); });
      return cycle(choices, last === 'anime' ? 'movies' : 'anime', []);
    }
    function featureReady() {
      if (state.tab !== 'discover' || visit !== discoverVisit || !firstMode) return;
      var base = opened ? state.hero[0] && modeOf(state.hero[0]) : bins[wanted] ? wanted : firstMode;
      var arranged = cycle(bins, base, opened ? state.hero.slice(0, state.heroIdx + 1) : []);
      if (!arranged.length) return;
      if (!opened) {
        opened = true; clearTimeout(grace); store.set('ea_spotlight_kind', wanted);
        setHeroList(arranged); $('hero').style.visibility = '';
        if (spotlight) spotlight.refresh = freshCycle;
        if (state.view === 'discover' && (!state.focusEl || !document.body.contains(state.focusEl))) setFocus($('heroPlay'), true);
      } else {
        state.hero = arranged; if (spotlight) spotlight.upcoming = null;
        var dots = $('heroDots'); while (dots.children.length < arranged.length) dots.appendChild(el('i'));
        syncSpotlight();
      }
    }
    resetSpotlight();
    state.hero = [];
    $('hero').style.visibility = 'hidden';
    $('heroDots').innerHTML = '';
    $('homeMsg').textContent = 'Loading titles…';
    clearCards(rowBox);
    renderContinue();
    catalogues.forEach(function (c) {
      if (!catOn(c.tab)) return;
      pending++;
      var slot = el('div', 'catalog-slot');
      rowBox.appendChild(slot);
      var request = requestCatalogue(c, force);
      request.then(function (data) {
        var row = (data.rows || []).filter(function (r) { return r.items && r.items.length; })[0];
        if (!row) throw new Error('Empty catalogue');
        if (visit !== discoverVisit || state.tab !== 'discover') return;
        var items = homeSeriesRow(row.items, 14);
        var wideShelf = c.mode !== 'anime';
        slot.appendChild(makeRow(c.title, items, wideShelf ? 'catalog-row wide-shelf' : 'catalog-row', wideShelf ? function () { return { wide: true }; } : null));
        pool[c.mode] = { items: row.items, rows: data.rows || [] };
        bins[c.mode] = catalogueSpotlights(c.mode, row.items, data.rows || [], !priorKind);
        if (!firstMode) firstMode = c.mode;
        $('homeMsg').textContent = '';
        if (opened || c.mode === wanted) featureReady();
        else if (!grace) grace = setTimeout(featureReady, 420);
        ready++;
      }).catch(function () { missed++; }).then(function () {
        if (--pending || visit !== discoverVisit || state.tab !== 'discover') return;
        if (ready && !opened) featureReady();
        if (ready) renderLocalPicks();
        startCatalogueShelves('discover');
        if (missed) {
          $('homeMsg').innerHTML = (ready ? 'Some titles are unavailable. ' : 'The catalogue is unavailable. ') + '<button class="retry focusable" id="retryHome">Retry</button>';
          if (!ready && state.view === 'discover' && !rowBox.querySelector('.card') && !$('nav').contains(state.focusEl)) setFocus($('retryHome'));
        }
      });
    });
    if (!pending) $('homeMsg').textContent = 'Open Browse to choose a collection.';
    if (rowBox.querySelector('.cont .card') && state.view === 'discover' && !$('nav').contains(state.focusEl)) setFocus(rowBox.querySelector('.cont .card'), true);
  }

  var browseGroups = [
    ['Collections', [['home','Anime','anime'], ['movies','Movies','film'], ['tv','Series','tv'], ['arabic','عربي','film']]],
    ['Live & more', [['live','Live TV','live'], ['sports','Sports','sports'], ['schedule','Airing schedule','cal'], ['dream','DreamStream','star'], ['direct','Direct stream','play']]],
    ['Library', [['history','History','history'], ['account','Accounts','person']]]
  ];
  function browseTab(tab) {
    return browseGroups.some(function (group) { return group[1].some(function (item) { return item[0] === tab; }); });
  }
  var genreVisit = 0, openGenre = '', genreButton = null;
  var homeHeroBeforeArabic = null;
  function popularArtworkChoices(place, mode) {
    var choices = [], seen = Object.create(null), last = (store.get('ea_last_art', {}) || {})[place];
    catalogues.forEach(function (c) {
      if ((mode && mode !== c.mode) || !catOn(c.tab)) return;
      var rows = (state.cache[c.mode] || {}).rows || [];
      var popular = rows.filter(function (r) { return /trend|popular/i.test(r.title) && r.items && r.items.length; })[0] || rows[0];
      ((popular && popular.items) || []).slice(0, 14).forEach(function (a) {
        if (!a || !a.id || !(a.banner || a.cover)) return;
        var key = keyOf(a); if (!seen[key]) { choices.push({ a: a }); seen[key] = true; }
      });
    });
    if (choices.length > 1 && last) choices = choices.filter(function (e) { return keyOf(e.a) !== last; });
    for (var i = choices.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), tmp = choices[j]; choices[j] = choices[i]; choices[i] = tmp;
    }
    return choices;
  }
  function rememberArtwork(place, a) {
    var last = store.get('ea_last_art', {}) || {}; last[place] = keyOf(a); store.set('ea_last_art', last);
  }
  function libraryArtwork(img, entries, onReady) {
    if (!img || img.__artReady || img.__artLoading) return;
    var sources = [], tried = img.__artTried || (img.__artTried = Object.create(null));
    ['banner', 'cover'].forEach(function (field) {
      for (var i = 0, count = 0; i < entries.length && count < 3; i++) {
        var a = entries[i].a, url = a[field];
        if (url && !tried[url] && sources.every(function (s) { return s.url !== url; })) {
          sources.push({ url: url, title: tname(a), a: a }); count++;
        }
      }
    });
    function next() {
      var s = sources.shift();
      if (!s) { img.__artLoading = false; img.onload = img.onerror = null; return; }
      tried[s.url] = true; img.__artLoading = true;
      img.onload = function () {
        img.__artLoading = false; img.__artReady = true; img.onload = img.onerror = null; img.className = 'art-ready';
        if (onReady) onReady(s);
      };
      img.onerror = next; img.src = s.url;
    }
    next();
  }
  function closeBrowseGenre() {
    unmountArabicSpotlight();
    openGenre = '';
    $('genrePanel').className = 'hidden'; $('genrePanel').innerHTML = '';
    $('browseSections').className = ''; $('viewBrowse').querySelector('h2').textContent = 'Browse';
    if (genreButton && document.body.contains(genreButton)) setFocus(genreButton);
  }
  function unmountArabicSpotlight() {
    var box = $('arabicSpotlight'); if (!box) return;
    if (homeHeroBeforeArabic) {
      // Move the single shared hero back when leaving Arabic Browse.
      resetSpotlight(); clearInterval(state.heroTimer);
      $('viewHome').insertBefore($('hero'), $('homeMsg'));
      $('hero').style.visibility = homeHeroBeforeArabic.visibility;
      state.hero = homeHeroBeforeArabic.list; state.heroIdx = homeHeroBeforeArabic.index;
      homeHeroBeforeArabic = null;
    }
    $('viewBrowse').removeAttribute('data-arabic-featured');
    box.parentNode.removeChild(box);
  }
  function refreshArabicSpotlight() {
    var box = $('arabicSpotlight'); if (!box || state.tab !== 'browse') return;
    function picks(kind) {
      var deck = $('arabic-' + kind), wide = [], posters = [];
      if (!deck) return [];
      for (var i = 0; i < deck.children.length && wide.length < 3; i++) {
        var a = deck.children[i].__anime;
        if (!a || a.metadataOnly) continue;
        if (a.banner) wide.push(a); else if (a.cover && posters.length < 3) posters.push(a);
      }
      return wide.concat(posters).slice(0, 3);
    }
    var films = picks('movie'), series = picks('tv'), list = [];
    var current = homeHeroBeforeArabic && state.hero[state.heroIdx];
    if (current) {
      var group = current.kind === 'tv' ? series : films;
      if (group.indexOf(current) < 0) group[Math.min(group.length, 2)] = current;
    }
    for (var i = 0; i < 3; i++) { if (films[i]) list.push(films[i]); if (series[i]) list.push(series[i]); }
    if (!list.length) return;
    if (!homeHeroBeforeArabic) {
      var hero = $('hero');
      homeHeroBeforeArabic = { list: state.hero, index: state.heroIdx, visibility: hero.style.visibility };
      box.appendChild(hero); box.hidden = false; hero.style.visibility = '';
      $('viewBrowse').setAttribute('data-arabic-featured', '');
      setHeroList(list);
    } else if (list.length !== state.hero.length || list.some(function (a, i) { return a !== state.hero[i]; })) {
      state.hero = list;
      paintHeroDots(list); showHero(Math.max(0, list.indexOf(current)), true); syncSpotlight();
    }
  }
  function arabicDeck(grid, kind) {
    var section = el('section', 'browse-arabic-shelf');
    var heading = el('h3', 'browse-arabic-heading', kind === 'movie' ? 'أفلام مصرية' : 'مسلسلات مصرية');
    heading.dir = 'rtl'; section.appendChild(heading);
    var deck = el('div', 'cards browse-arabic-row'); deck.id = 'arabic-' + kind; section.appendChild(deck);
    var more = el('button', 'browse-item browse-arabic-more focusable', kind === 'movie' ? 'عرض أفلام أكتر' : 'عرض مسلسلات أكتر');
    more.dir = 'rtl'; more.__arabicMore = deck; more.hidden = !apiBase(); section.appendChild(more);
    deck.__more = more; deck.__next = 0; deck.__kind = kind; deck.__grid = grid; deck.__label = more.textContent;
    grid.appendChild(section);
    return deck;
  }
  function addArabicCards(deck, items) {
    var seen = deck.__grid.__shown, first;
    items.forEach(function (a) {
      if (!a || a.kind !== deck.__kind || !isEgyptianArabic(a) || !a.id) return;
      var k = keyOf(a), cross = a.catalogId;
      if (seen[k] || cross && seen[cross]) return;
      seen[k] = true; if (cross) seen[cross] = true;
      var node = card(a); deck.appendChild(node); if (!first) first = node;
    });
    if ($('arabicWaiting') && deck.firstChild) $('arabicWaiting').className = 'hidden';
    return first;
  }
  function moreArabic(deck, auto) {
    if (!apiBase() || deck.__busy || deck.__next === null) return;
    var button = deck.__more, page = deck.__next;
    deck.__busy = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'جاري التحميل…';
    function current() { return $('genreGrid') === deck.__grid && openGenre === 'Arabic'; }
    function ready(text) { deck.__busy = false; button.textContent = text; button.removeAttribute('aria-busy'); }
    api({ action: 'egypt_catalogue', type: deck.__kind === 'tv' ? 'series' : 'movie', page: page }).then(function (d) {
      if (!current()) return;
      var first = addArabicCards(deck, Array.isArray(d.items) ? d.items : []);
      if (first) refreshArabicSpotlight();
      deck.__next = d.next === page + 1 && d.next <= 9 ? d.next : null;
      ready(deck.__label); button.hidden = deck.__next === null;
      if (!auto && state.view === 'browse' && state.focusEl === button && (first || button.hidden)) setFocus(first || deck.lastElementChild || $('genreBack'));
      if (auto > 1 && deck.__next !== null) moreArabic(deck, auto - 1);
    }, function () {
      if (current()) ready('إعادة المحاولة');
    });
  }
  function fillGenreGrid(entries) {
    var grid = $('genreGrid');
    if (!grid || !openGenre) return;
    if (openGenre === 'Arabic') {
      ['movie', 'tv'].forEach(function (kind) {
        var items = entries.filter(function (e) { return e.a.kind === kind && isEgyptianArabic(e.a); }).map(function (e) { return e.a; });
        var deck = $('arabic-' + kind) || arabicDeck(grid, kind);
        addArabicCards(deck, items);
      });
      refreshArabicSpotlight();
      return;
    }
    var matching = entries.filter(function (e) { return e.genres.indexOf(genreKey(openGenre)) >= 0; });
    mixedTitles(matching, 48, 16).forEach(function (a) {
      var k = keyOf(a);
      if (!grid.__shown[k]) { grid.__shown[k] = true; grid.appendChild(card(a)); }
    });
  }
  function showBrowseGenre(button) {
    unmountArabicSpotlight();
    genreButton = button; openGenre = button.__browseGenre;
    var arabic = openGenre === 'Arabic', box = $('genrePanel'), grid = el('div', arabic ? 'browse-arabic-shelves' : 'cards');
    $('browseSections').className = 'hidden'; $('viewBrowse').querySelector('h2').textContent = arabic ? 'عربي' : openGenre;
    if (arabic) $('viewBrowse').scrollTop = 0;
    box.className = ''; box.innerHTML = '';
    var back = el('button', 'browse-item focusable', ic('left') + 'Back to Browse'); back.id = 'genreBack'; box.appendChild(back);
    if (arabic) { var waiting = el('p', 'msg', 'جاري تحميل الأفلام والمسلسلات المصرية…'); waiting.id = 'arabicWaiting'; box.appendChild(waiting); }
    if (arabic) {
      var spot = el('section'); spot.id = 'arabicSpotlight'; spot.hidden = true; spot.setAttribute('aria-label', 'مختارات مصرية');
      var view = $('viewBrowse'); view.insertBefore(spot, view.querySelector('.pagehead'));
    }
    grid.id = 'genreGrid'; grid.__shown = Object.create(null); box.appendChild(grid);
    fillGenreGrid(catalogueTitles());
    setFocus(arabic ? back : (grid.querySelector('.focusable') || back), arabic);
    if (arabic) ['movie', 'tv'].forEach(function (kind) { moreArabic($('arabic-' + kind), 2); });
  }
  function renderBrowse(focusContent) {
    unmountArabicSpotlight();
    var box = $('browseSections'), panel = $('genrePanel'), visit = ++genreVisit;
    if ($('browseWash')) $('browseWash').__artReady = false;
    if (!panel) { panel = el('div'); panel.id = 'genrePanel'; box.parentNode.appendChild(panel); }
    openGenre = ''; genreButton = null; box.className = ''; box.innerHTML = ''; panel.innerHTML = ''; panel.className = 'hidden';
    $('viewBrowse').querySelector('h2').textContent = 'Browse';
    var group = el('section', 'browse-group genre-group hidden'), genres = el('div', 'browse-buttons'), status = el('p', 'msg'), tiles = [];
    group.id = 'browseGenres';
    var tools = el('section', 'browse-tools browse-links'), more = el('div', 'browse-links hidden'); more.id = 'browseMore';
    var search = el('button', 'browse-item focusable', ic('search') + 'Search'); search.__tab = 'search'; tools.appendChild(search);
    var chooseGenres = el('button', 'browse-item focusable', 'Genres'); chooseGenres.__browseToggle = group; chooseGenres.setAttribute('aria-expanded', 'false'); tools.appendChild(chooseGenres);
    group.appendChild(el('h3', '', 'Genres')); group.appendChild(genres); group.appendChild(status);
    browseGroups.forEach(function (group) {
      var available = group[1].filter(function (item) { return catOn(item[0]); });
      if (!available.length) return;
      var collections = group[0] === 'Collections';
      var section = el('section', 'browse-group' + (collections ? ' browse-collections' : ' browse-links')), buttons = el('div', 'browse-buttons');
      section.appendChild(el('h3', '', group[0]));
      available.forEach(function (item) {
        var button = el('button', 'browse-item focusable');
        if (collections) {
          button.className += ' collection-tile collection-' + item[0];
          var img = el('img', 'collection-art'); img.alt = ''; button.appendChild(img);
          var label = el('span', 'collection-label'), credit = el('small', 'collection-credit');
          label.appendChild(el('strong', '', item[1])); label.appendChild(credit); button.appendChild(label);
          button.appendChild(el('span', 'collection-arrow', ic('right'))); button.setAttribute('aria-label', item[1]);
          tiles.push({ mode: item[0] === 'home' ? 'anime' : item[0], img: img, credit: credit });
        } else button.innerHTML = ic(item[2]) + '<span>' + item[1] + '</span>';
        if (item[0] === 'arabic') button.__browseGenre = 'Arabic'; else button.__tab = item[0];
        if (collections) buttons.appendChild(button);
        else if (item[0] === 'live' || item[0] === 'sports' || item[0] === 'history') tools.appendChild(button);
        else more.appendChild(button);
      });
      if (collections) { section.appendChild(buttons); box.appendChild(section); }
    });
    if (more.firstChild) { var expand = el('button', 'browse-item focusable', 'More'); expand.__browseToggle = more; expand.setAttribute('aria-expanded', 'false'); tools.appendChild(expand); }
    box.appendChild(tools); box.appendChild(group); box.appendChild(more);
    var added = Object.create(null), available = catalogues.filter(function (c) { return catOn(c.tab); });
    // Revalidate on entry; retain cached rows on transient failure, and only
    // commit artwork for a collection after its latest request has settled.
    var waiting = Object.create(null), pending = available.length;
    available.forEach(function (c) { waiting[c.mode] = true; });
    function updateGenres() {
      if (visit !== genreVisit || state.tab !== 'browse') return;
      var entries = catalogueTitles(), found = Object.create(null);
      tiles.forEach(function (tile) {
        if (tile.img.__artReady || tile.img.__artLoading || waiting[tile.mode] ||
            (tile.mode === 'arabic' && (waiting.movies || waiting.tv))) return;
        libraryArtwork(tile.img, tile.mode === 'arabic' ? entries.filter(function (e) { return isEgyptianArabic(e.a); }) : popularArtworkChoices(tile.mode, tile.mode), function (art) {
          if (visit !== genreVisit || state.tab !== 'browse') return;
          rememberArtwork(tile.mode, art.a);
          tile.credit.textContent = art.title;
          var wash = $('browseWash');
          if (wash && !wash.__artReady) { wash.__artReady = true; wash.src = art.url; wash.className = 'art-ready'; }
        });
      });
      entries.forEach(function (e) { e.genres.forEach(function (g) { found[g] = true; }); });
      browseGenres.forEach(function (g) {
        if (!found[genreKey(g)] || added[g]) return;
        var b = el('button', 'browse-item focusable'); b.textContent = g; b.__browseGenre = g; genres.appendChild(b); added[g] = true;
      });
      status.textContent = genres.firstChild ? '' : pending ? 'Loading genres…' : 'No genres available.';
      status.className = genres.firstChild ? 'hidden' : 'msg';
      if (!pending && !genres.firstChild && available.length && !$('genreRetry')) {
        var retry = el('button', 'browse-item focusable', 'Retry'); retry.id = 'genreRetry'; group.appendChild(retry);
      }
      if (openGenre) fillGenreGrid(entries);
    }
    updateGenres();
    available.forEach(function (c) {
      function done() { delete waiting[c.mode]; pending--; updateGenres(); }
      requestCatalogue(c, true).then(done, done);
    });
    if (focusContent !== false) setFocus(box.querySelector('.focusable'));
  }

  function loadHome(force) {
    if (state.tab === 'discover') return loadDiscover(force);
    $('hero').style.visibility = '';
    var m = state.mode, openedTab = state.tab, visit = ++discoverVisit;
    $('homeMsg').innerHTML = '';
    if (!force && state.cache[m]) return renderHome(state.cache[m]);
    resetSpotlight();
    state.hero = []; clearInterval(state.heroTimer);
    skeletonRows();
    api(m === 'anime' ? { action: 'home' } : m === 'tv' ? { action: 'movies_home', type: 'series' } : { action: 'movies_home' }).then(function (d) {
      state.cache[m] = d;
      if (m === state.mode && state.tab === openedTab && visit === discoverVisit) renderHome(d);
    }).catch(function (e) {
      if (m !== state.mode || state.tab !== openedTab || visit !== discoverVisit) return;
      clearCards($('rows'));
      var unset = !apiBase();
      $('homeMsg').innerHTML = esc(unset ? 'Set your Popcorn server address in Settings' : 'Could not load ' + (m === 'movies' ? 'movies' : m === 'tv' ? 'TV shows' : 'anime') + ': ' + e.message) +
        '<button class="retry focusable" id="retryHome">Retry</button>';
      if (isHomeTab(state.tab)) setFocus($('retryHome'));
      if (!ED_LITE && isHomeTab(state.tab)) startCatalogueShelves(state.tab, []);
    });
  }
  var animeShelfBatch = [];
  function fetchAnimeShelf(q) {
    return new Promise(function (resolve, reject) {
      animeShelfBatch.push({ q: q, resolve: resolve, reject: reject });
      if (animeShelfBatch.length === 1) setTimeout(flushAnimeShelves, 0);
    });
  }
  function flushAnimeShelves() {
    var jobs = animeShelfBatch; animeShelfBatch = [];
    function fail(err) { jobs.forEach(function (job) { job.reject(err); }); }
    if (alQ.until > Date.now() || alQ.list.length > 1) { fail(new Error('AniList catalogue queue is busy')); return; }
    var shelves = jobs.map(function (job, i) {
      var q = job.q, args = ['type:ANIME', 'isAdult:false', 'sort:' + (q.rated ? 'SCORE_DESC' : q.page ? 'TRENDING_DESC' : 'POPULARITY_DESC')];
      if (q.genre) args.push('genre:' + JSON.stringify(q.genre));
      if (q.year) args.push('seasonYear:' + q.year, 'season:' + q.season.toUpperCase());
      return 's' + i + ':Page(page:' + (q.page || 1) + ',perPage:24){media(' + args.join(',') + '){...F}}';
    });
    var timer = setTimeout(function () { fail(new Error('AniList catalogue timeout')); }, 3800);
    aniQuery('query{' + shelves.join(' ') + '} fragment F on Media{' + AL_F + '}').then(function (d) {
      clearTimeout(timer); jobs.forEach(function (job, i) { job.resolve(((d['s' + i] || {}).media || []).map(aniMap)); });
    }, function (e) { clearTimeout(timer); fail(e); });
  }
  function startCatalogueShelves(tab, remainingRows) {
    if (!window.TVCatalogue || ED_LITE || state.tab !== tab) return;
    var allowed = catalogues.filter(function (c) { return (tab === 'discover' || c.tab === tab) && catOn(c.tab); });
    var queues = allowed.map(function (c) {
      var original = (state.cache[c.mode] || {}).rows || [], rows = remainingRows, queue = [];
      if (tab === 'discover') {
        rows = rowPrefs(original).filter(function (r) { return r !== original[0]; });
        if (original[0] && original[0].items.length > 14) rows.push({ title: 'More from ' + original[0].title, items: original[0].items.slice(14) });
      }
      rows.forEach(function (r) {
        var name = tab !== 'discover' ? r.title : r.title + ' · ' + (c.mode === 'tv' ? 'Series' : c.mode === 'movies' ? 'Movies' : 'Anime');
        var items = r.items || [];
        for (var from = 0; from < items.length; from += 24) {
          queue.push({ title: from ? name + ' · ' + (1 + from / 24) : name, items: items.slice(from, from + 24), mode: c.mode });
        }
      });
      return queue;
    });
    var seed = [], index = 0;
    while (queues.some(function (q) { return index < q.length; })) { queues.forEach(function (q) { if (q[index]) seed.push(q[index]); }); index++; }
    var prefs = store.get('ea_rows', {}) || {};
    TVCatalogue.start({
      root: $('viewHome'), box: $('rows'), seed: seed, hidden: prefs.hide, mixed: tab === 'discover', modes: allowed.map(function (c) { return c.mode; }), key: keyOf,
      visible: function () { return state.view === tab && state.tab === tab; }, seriesRow: homeSeriesRow,
      focus: function () { return state.focusEl; }, returnFocus: function () { return state.view === tab ? null : state.returnFocus; }, select: setFocus,
      row: function (title, items, wide) { return makeRow(title, items, wide ? 'deep-shelf wide-shelf' : 'deep-shelf', wide ? function () { return { wide: true }; } : null); },
      card: function (a, wide) { return card(a, wide ? { wide: true } : null); },
      discard: function (row) {
        if (!lazyIO) return;
        discardImages(row);
      },
      anime: fetchAnimeShelf
    });
  }
  // Settings -> Home rows: hide rows and put the rest in your own order. Row titles are the keys; unknown rows keep their place at the end.
  function rowPrefs(rows) {
    var pr = store.get('ea_rows', null); if (!pr) return rows;
    var hide = pr.hide || {}, order = pr.order || [];
    var out = rows.filter(function (r) { return !hide[r.title]; });
    out.sort(function (a, b) { var x = order.indexOf(a.title), y = order.indexOf(b.title); return (x < 0 ? 999 : x) - (y < 0 ? 999 : y); });
    return out;
  }
  function renderHome(d) {
    clearTimeout(homeGroupTimer); homeGroupTimer = 0; homeGroupQueue = [];
    homeSeries = Object.create(null);
    clearCards($('rows')); $('homeMsg').innerHTML = '';
    var rows = d.rows || [];
    renderContinue();
    rows = rowPrefs(rows);
    var longCatalogue = !ED_LITE && isHomeTab(state.tab) && window.TVCatalogue;
    var front = longCatalogue ? rows.slice(0, state.tab === 'home' ? 2 : 1) : rows, overflow = [];
    front.forEach(function (r) {
      var items = longCatalogue ? homeSeriesRow(r.items.slice(0, 24), 24) : r.items;
      if (items.length) addRow(r.title, items);
      if (longCatalogue && r.items.length > 24) overflow.push({ title: 'More from ' + r.title, items: r.items.slice(24) });
    });
    var feat = [];
    (rows[0] ? rows[0].items : []).forEach(function (a) { if (a.banner && feat.length < 6) feat.push(a); });
    if (!feat.length && rows[0]) feat = rows[0].items.slice(0, 5);
    setHeroList(ED_LITE ? feat : pickSpotlight(rows[0] ? rows[0].items : [], 6, true));
    if (isHomeTab(state.tab) && state.view === state.tab && (!state.focusEl || !document.body.contains(state.focusEl))) setFocus($('heroPlay'));
    if (EA.feed && state.mode === 'anime') EA.feed.enrichHome(rows);
    if (longCatalogue) startCatalogueShelves(state.tab, overflow.concat(rows.slice(front.length)));
  }
  function renderContinue() {
    var old = $('rows').querySelector('.row.cont');
    if (old) { discardImages(old); old.parentNode.removeChild(old); }
    var c = continueItems(); var cpr = store.get('ea_rows', null);
    if (!c.length || (cpr && cpr.hide && cpr.hide['Continue Watching'])) return;
    addRow('Continue Watching', c, true);
    var rows = $('rows'), last = rows.lastChild;
    last.className += ' cont';
    rows.insertBefore(last, rows.firstChild);
  }
  var renderContinue0 = renderContinue;
  renderContinue = function () { renderContinue0(); renderAlRow(); if (EA.feed && state.mode === 'anime') EA.feed.renderRows(); };

  var spotlight = null, lastSpotTitle = {};
  function spotName(a) { return String(a.title || '').toLowerCase().trim(); }
  function spotRecentKey(a) { return modeOf(a) + '|' + spotName(a); }
  function rememberSpot(a) {
    var key = spotRecentKey(a), recent = (store.get('ea_spotlight_recent', []) || []).filter(function (x) { return x !== key; });
    recent.push(key); store.set('ea_spotlight_recent', recent.slice(-80));
  }
  function catalogueSpotlights(mode, popular, rows, firstVisit) {
    var candidates = Object.create(null), recent = store.get('ea_spotlight_recent', []) || [];
    var iconic = mode === 'anime' ? /\b(one piece|naruto|dragon ball|attack on titan|demon slayer|jujutsu kaisen|bleach|hunter x hunter|my hero academia|fullmetal alchemist|death note|solo leveling|detective conan)\b/i :
      /\b(avatar|avengers|jurassic|inception|interstellar|star wars|the dark knight|spider.man|the matrix|lord of the rings|harry potter|dune|batman|the godfather)\b/i;
    function take(items, weight) {
      (items || []).slice(0, 36).forEach(function (a, i) {
        if (!a || !a.id || !a.title || !(a.banner || a.cover)) return;
        var name = spotName(a), row = candidates[name] || (candidates[name] = { a: a, weight: 0 });
        row.weight += weight * (1.5 - i / 48);
      });
    }
    take(popular, 2);
    rows.forEach(function (r) { if (/trending|popular|top.?rated|highest.?rated|this season|favorites/i.test(r.title)) take(r.items, 3); });
    var list = Object.keys(candidates).map(function (key) {
      var r = candidates[key]; r.seen = recent.indexOf(spotRecentKey(r.a)); r.hit = iconic.test(r.a.title);
      r.random = Math.pow(Math.random(), 1 / (r.weight * (r.hit ? 5 : 1))); return r;
    });
    list.sort(function (a, b) {
      if (a.seen !== b.seen) return a.seen - b.seen;
      if (firstVisit && mode === 'anime' && a.hit !== b.hit) return a.hit ? -1 : 1;
      return b.random - a.random;
    });
    return list.slice(0, 8).map(function (r) { return r.a; });
  }
  function pickSpotlight(items, limit, opening) {
    var seen = Object.create(null), pool = [];
    items.slice(0, 24).forEach(function (a) {
      if (!a || !a.id || !a.title) return;
      var name = spotName(a); if (!seen[name]) { seen[name] = true; pool.push(a); }
    });
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), temp = pool[i]; pool[i] = pool[j]; pool[j] = temp; }
    if (opening && pool.length > 1) {
      var previous = (store.get('ea_spotlight_starts', {}) || {})[state.tab], last = lastSpotTitle[state.tab];
      var first = pool.filter(function (a) { return spotName(a) !== previous && spotName(a) !== last; })[0] ||
        pool.filter(function (a) { return spotName(a) !== previous; })[0];
      if (first) { pool.splice(pool.indexOf(first), 1); pool.unshift(first); }
    }
    return pool.slice(0, limit);
  }
  function resetSpotlight() {
    if (!spotlight) return;
    stopSpotPreview(spotlight, 'left-home');
    clearTimeout(spotlight.timer);
    [spotlight.first, spotlight.next, spotlight.frontJob].forEach(function (job) { if (job && job.cancel) job.cancel(); });
    spotlight = null;
    [$('heroBg'), $('heroBgAlt')].forEach(function (layer) { layer.removeAttribute('data-on'); layer.removeAttribute('data-leaving'); });
  }
  function spotVisible(s) {
    var start = $('start');
    if ((window.TVDrawer && TVDrawer.isOpen()) || (start && !hasCls(start, 'out'))) return false;
    if (s.tab !== state.tab || state.view !== s.tab || document.hidden || searchComposing ||
        (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) return false;
    var r = $('hero').getBoundingClientRect();
    return r.height > 0 && r.bottom > r.height * .28 && r.top < window.innerHeight;
  }
  function artTheme(a) {
    var tint = /^#[0-9a-f]{6}$/i.test(a.color || '') ? a.color : '#263041';
    return 'radial-gradient(ellipse at 76% 36%, ' + tint + ' 0%, #17202d 43%, #080a0f 83%)';
  }
  function spotImage(s, a) {
    var r = window.PopcornArt.prepare(a, extraFor, s.firstShown ? 1 : 2), job = { a: a, record: r, done: false };
    job.cancel = window.PopcornArt.reveal(r, 850, function () {
      if (spotlight === s) { job.done = true; syncSpotlight(); }
    }, function () {
      if (spotlight === s && s.frontJob === job && !job.painted && spotVisible(s)) displaySpotArt(s, job);
    });
    return job;
  }
  function displaySpotArt(s, job) {
    var art = job.record.best, old = s.front, next = old === $('heroBg') ? $('heroBgAlt') : $('heroBg');
    if (s.frontJob === job && (job.painted || !art)) return;
    if (s.frontJob && s.frontJob !== job && s.frontJob.cancel) s.frontJob.cancel();
    var picture = art ? 'url(' + JSON.stringify(art.url) + ')' : '';
    next.style.backgroundImage = art && art.poster ? picture + ', ' + artTheme(job.a) : picture || artTheme(job.a);
    next.style.backgroundPosition = art && art.poster ? '80% center, center' : 'center 32%';
    next.style.backgroundSize = art && art.poster ? 'auto ' + Math.min(art.h, Math.round(window.innerHeight * .58)) + 'px, cover' : 'cover';
    if (old) next.removeAttribute('data-enter'); else next.setAttribute('data-enter', '');
    next.removeAttribute('data-leaving'); next.setAttribute('data-on', '1');
    if (old) { old.setAttribute('data-leaving', ''); old.removeAttribute('data-on'); }
    s.front = next; s.frontJob = job; job.painted = !!art;
  }
  var detailArtSelection = 0, detailArtIdentity = '', cancelDetailArt = null, detailFront = null, artDwell = 0;
  function warmFocusedArt(e) {
    clearTimeout(artDwell);
    if (!e.__anime || state.view !== state.tab) return;
    artDwell = setTimeout(function () {
      artDwell = 0;
      if (state.focusEl === e && state.view === state.tab && !document.hidden) window.PopcornArt.prepare(e.__anime, extraFor, 0);
    }, 360);
  }
  function selectDetailArt(a, carry) {
    var identity = keyOf(a) + '|' + a.title;
    if (carry && detailArtIdentity === identity) return;
    detailArtIdentity = identity;
    var serial = ++detailArtSelection;
    if (cancelDetailArt) cancelDetailArt();
    var first = $('dBackdropImage').parentNode, alt = $('dBackdropAlt').parentNode;
    if (!carry) {
      [first, alt].forEach(function (layer) { layer.removeAttribute('data-on'); layer.removeAttribute('data-leaving'); });
      detailFront = null;
    }
    var r = window.PopcornArt.prepare(a, extraFor, 3);
    function current() { return serial === detailArtSelection && state.view === 'detail' && state.anime && keyOf(state.anime) + '|' + state.anime.title === identity; }
    var imageCommitted = false;
    function present(art) {
      if (!current() || imageCommitted) return;
      var old = detailFront, layer = old === first ? alt : first, img = layer.firstElementChild;
      function paint() {
        if (!current()) return;
        img.onload = img.onerror = null; layer.style.backgroundImage = artTheme(a);
        if (art && art.poster) layer.setAttribute('data-poster', ''); else layer.removeAttribute('data-poster');
        if (old) layer.removeAttribute('data-enter'); else layer.setAttribute('data-enter', '');
        layer.removeAttribute('data-leaving'); layer.setAttribute('data-on', '1');
        if (old) { old.setAttribute('data-leaving', ''); old.removeAttribute('data-on'); }
        detailFront = layer; imageCommitted = !!art; $('detail').setAttribute('data-backdrop', art ? 'yes' : 'no');
      }
      if (!art) { img.style.display = 'none'; paint(); return; }
      img.style.display = ''; img.onload = paint;
      img.onerror = function () { art = null; img.style.display = 'none'; paint(); };
      img.src = art.url; if (img.complete && img.naturalWidth) paint();
    }
    cancelDetailArt = window.PopcornArt.reveal(r, 720, present, present);
  }
  function stopSpotPreview(s, reason) {
    if (!s.previewTitle) return;
    s.previewTitle = null; s.previewPlaying = false;
    if (EA && EA.stopPreview) EA.stopPreview(reason, 'home');
  }
  function syncSpotPreview(s, title) {
    var hero = $('hero');
    function current() { return spotlight === s && s.previewTitle === title && state.hero[state.heroIdx] === title && spotVisible(s) && $('viewHome').scrollTop < 24 && hero.contains(state.focusEl); }
    if (s.previewTitle && (s.previewTitle !== title || !current())) stopSpotPreview(s, 'hero-focus');
    if (!s.previewTitle && EA && EA.previewHero && hero.contains(state.focusEl) && $('viewHome').scrollTop < 24) {
      s.previewTitle = title;
      EA.previewHero(title, {
        current: current,
        onPlaying: function () { if (current()) { s.previewPlaying = true; s.due = false; clearTimeout(s.timer); s.timer = 0; } },
        onDone: function (played) {
          if (spotlight !== s || s.previewTitle !== title) return;
          s.previewPlaying = false; s.due = !!played; syncSpotlight();
        }
      });
    }
  }
  function syncSpotlight() {
    var s = spotlight; if (!s) return;
    if (!spotVisible(s)) { clearTimeout(s.timer); s.timer = 0; s.due = false; stopSpotPreview(s, 'hero-hidden'); return; }
    var list = state.hero, current = list[state.heroIdx]; if (!current) return;
    if (s.frontJob && !s.frontJob.painted && s.frontJob.record.best) displaySpotArt(s, s.frontJob);
    if (s.tab !== 'browse') syncSpotPreview(s, current);
    if (!s.firstShown) {
      if (!s.first) s.first = spotImage(s, current);
      if (s.first.done) { displaySpotArt(s, s.first); s.firstShown = true; s.first = null; }
    }
    if (list.length < 2 || (s.tab === 'browse' && (LITE || $('hero').contains(state.focusEl) || store.get('ea_hero', true) === false ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)))) {
      clearTimeout(s.timer); s.timer = 0; s.due = false; return;
    }
    var index = (state.heroIdx + 1) % list.length;
    if (index === 0 && s.refresh && !s.upcoming) s.upcoming = s.refresh();
    var nextTitle = index === 0 && s.upcoming && s.upcoming.length ? s.upcoming[0] : list[index];
    if (!s.next || s.next.a !== nextTitle) {
      if (s.next && s.next.cancel) s.next.cancel();
      s.next = spotImage(s, nextTitle);
    }
    if (s.previewPlaying) return;
    if (s.due && s.next.done) {
      var ready = s.next; s.next = null; s.due = false;
      if (s.first && s.first.cancel) s.first.cancel();
      s.firstShown = true; s.first = null;
      if (index === 0 && s.upcoming && s.upcoming.length) { state.hero = s.upcoming; s.upcoming = null; }
      stopSpotPreview(s, 'new-spotlight'); displaySpotArt(s, ready); showHero(index, true); lastSpotTitle[s.tab] = spotName(ready.a);
      if (s.tab === 'discover') rememberSpot(ready.a);
      syncSpotlight(); return;
    }
    if (!s.timer && !s.due) s.timer = setTimeout(function () {
      if (spotlight !== s) return;
      s.timer = 0; s.due = true; syncSpotlight();
    }, 9000);
  }
  if ($('heroBgAlt')) {
    var spotFrame = 0;
    var spotViewportChanged = function () {
      if (!spotlight || spotFrame) return;
      spotFrame = requestAnimationFrame(function () { spotFrame = 0; syncSpotlight(); });
    };
    if (window.IntersectionObserver) {
      var spotObserver = new IntersectionObserver(spotViewportChanged, { root: $('viewHome'), threshold: [0, .28] });
      spotObserver.observe($('hero'));
    } else $('viewHome').addEventListener('scroll', spotViewportChanged);
    $('viewBrowse').addEventListener('scroll', spotViewportChanged);
    $('viewHome').addEventListener('scroll', function () {
      var s = spotlight; if (!s) return;
      var atTop = this.scrollTop < 24;
      if (s.atTop !== atTop) { s.atTop = atTop; spotViewportChanged(); }
    });
    if (window.MutationObserver) new MutationObserver(function (changes) {
      if (!spotlight) return;
      for (var i = 0; i < changes.length; i++) {
        var c = changes[i], nodes = [c.addedNodes, c.removedNodes];
        for (var j = 0; j < nodes.length; j++) for (var k = 0; k < nodes[j].length; k++) if (nodes[j][k].id === 'start') { spotViewportChanged(); return; }
      }
    }).observe(document.body, { childList: true });
    window.addEventListener('resize', spotViewportChanged);
    document.addEventListener('focusin', syncSpotlight);
    document.addEventListener('focusout', spotViewportChanged);
    document.addEventListener('visibilitychange', syncSpotlight);
  }
  function paintHeroDots(list) {
    var dots = $('heroDots'); dots.innerHTML = '';
    list.forEach(function () { dots.appendChild(el('i')); });
  }
  function setHeroList(list) {
    resetSpotlight();
    state.hero = list; state.heroIdx = 0;
    paintHeroDots(list);
    if (!ED_LITE && $('heroBgAlt') && list.length) {
      var starts = store.get('ea_spotlight_starts', {}) || {};
      starts[state.tab] = lastSpotTitle[state.tab] = spotName(list[0]); store.set('ea_spotlight_starts', starts);
      spotlight = { tab: state.tab, timer: 0, firstShown: false, due: false };
      if (state.tab === 'discover') rememberSpot(list[0]);
    }
    showHero(0, true); syncSpotlight();
    clearInterval(state.heroTimer);
    if (ED_LITE && list.length > 1 && !LITE && store.get('ea_hero', true) !== false) state.heroTimer = setInterval(function () {
      if (isHomeTab(state.view) && state.view === state.tab) showHero((state.heroIdx + 1) % state.hero.length);
    }, 9000);
  }
  function stepHero(d) {
    var n = state.hero.length; if (n < 2) return;
    showHero((state.heroIdx + d + n) % n);
    clearInterval(state.heroTimer);
    if (ED_LITE && !LITE && store.get('ea_hero', true) !== false) state.heroTimer = setInterval(function () { if (isHomeTab(state.view) && state.view === state.tab) showHero((state.heroIdx + 1) % state.hero.length); }, 9000);
  }
  function showHero(i, instant) {
    var a = state.hero[i]; if (!a) return;
    var body = $('heroBody'), bg = $('heroBg');
    function paint() {
      state.heroIdx = i;
      if (ED_LITE || !$('heroBgAlt')) {
        bg.style.backgroundImage = 'url("' + (a.banner || a.cover) + '")';
        bg.style.backgroundPosition = a.banner ? 'center 32%' : 'center 20%';
      }
      var movie = isVid(a);
      var airTag = a.next && airBadgeOn() && a.next.at * 1000 - Date.now() < 4 * 86400000 ? '<span class="tag air">New episode ' + a.next.ep + ' ' + airIn(a.next.at) + '</span>' : '';
      $('heroTitle').textContent = tname(a); $('heroTitle').dir = 'auto';

      if (!UI_MODERN || ED_LITE) {                                                                // Compact metadata: one clean line, "Movie • Horror • 1h 35m • 2026 • IMDb 7.5"
        var parts = [movie ? (isTv(a) ? 'TV Show' : 'Movie') : 'Anime'].concat((a.genres || []).slice(0, 2), [movie ? runtimeOf(a.runtime) : overviewEpisodeLabel(a), a.year]).filter(Boolean);
        $('heroTags').innerHTML = airTag;
        $('heroMeta').innerHTML = parts.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + (a.score ? (movie ? '<span class="imdb"><b>IMDb</b>' + esc(a.score) + '</span>' : '<span class="score">' + ic('star', 'Rating') + ' ' + esc(a.score) + '</span>') : '');
      } else {
      $('heroTags').innerHTML = '<span class="tag hot">#' + (i + 1) + (movie ? ' Popular' : ' Trending') + '</span>' +
        (a.next && airBadgeOn() && a.next.at * 1000 - Date.now() < 4 * 86400000 ? '<span class="tag air">New episode ' + a.next.ep + ' ' + airIn(a.next.at) + '</span>' : '') +
        (a.genres || []).slice(0, 3).map(function (g) { return '<span class="tag">' + esc(g) + '</span>'; }).join('');
      $('heroMeta').innerHTML = (a.score ? '<span class="score">' + ic('star', 'Rating') + ' ' + esc(a.score) + '</span>' : '') +
        [a.format, a.year, movie ? a.runtime : overviewEpisodeLabel(a)].filter(Boolean).map(esc).map(function (x) { return '<span>' + x + '</span>'; }).join('') +
        (movie ? '' : '<span class="tag">ENG SUB</span>');
      }
      $('heroLogo').className = 'hidden'; $('heroTitle').style.visibility = '';
      if ((UI_MODERN || UI_CINE) && isVid(a) && !a.titleAr) extraFor(a).then(function (x) { if (!x || !x.logo || state.hero[state.heroIdx] !== a) return; var lg = $('heroLogo'); lg.onload = function () { if (state.hero[state.heroIdx] === a) { lg.className = ''; $('heroTitle').style.visibility = 'hidden'; } }; lg.src = x.logo; });
      var synopsis = cleanSynopsis(a.description);
      $('heroDesc').textContent = state.tab !== 'browse' || /[\u0600-\u06ff]/.test(synopsis) ? synopsis : '';
      var p = progOf(a);
      $('heroPlay').innerHTML = ic('play') + (isTv(a) ? (p ? 'Continue ' + epLabel(a, p.ep) : 'Play S1 E1') : movie ? (p ? 'Resume' : 'Play Movie') : (p ? 'Continue EP ' + p.ep : 'Play EP 1'));
      $('heroInfo').innerHTML = ic('info') + ((UI_CINE || ED_LITE) ? 'View details' : 'Details');
      var dots = $('heroDots').children;
      for (var k = 0; k < dots.length; k++) dots[k].className = k === i ? 'on' : '';
      if ($('heroCount')) $('heroCount').textContent = (i + 1) + ' / ' + dots.length;
      body.className = ''; if (ED_LITE || !$('heroBgAlt')) bg.className = '';
    }
    if (instant || LITE || !ED_LITE) return paint();
    body.className = 'swap'; bg.className = 'swap';
    setTimeout(paint, 380);
  }

  // ======================= Tabs =======================
  var VIEW_OF = { discover: 'viewHome', browse: 'viewBrowse', home: 'viewHome', movies: 'viewHome', tv: 'viewHome', live: 'viewLive', sports: 'viewSports', dream: 'viewDream', schedule: 'viewSchedule', direct: 'viewDirect', search: 'viewSearch', list: 'viewList', history: 'viewHistory', account: 'viewAccount', settings: 'viewSettings' };
  var TAB_ICON = { discover: 'home', browse: 'browse', home: 'anime', movies: 'film', tv: 'tv', live: 'live', sports: 'sports', dream: 'star', schedule: 'cal', direct: 'play', search: 'search', list: 'list', history: 'history', account: 'person', settings: 'gear' };
  function paintTabs() {
    var tabs = document.querySelectorAll('.tab'), names = { discover: 'Home', browse: 'Browse', direct: 'Direct stream', home: 'Anime', movies: 'Movies', tv: 'TV Shows', live: 'Live TV', sports: 'Sports', dream: 'DreamStream', schedule: 'Schedule', search: 'Search', list: 'My List', history: 'History', account: auth() ? auth().username : 'Account', settings: 'Settings' };
    for (var i = 0; i < tabs.length; i++) {
      var t = tabs[i].getAttribute('data-tab');
      tabs[i].innerHTML = ic(TAB_ICON[t]) + '<span class="tl">' + esc(names[t]) + '</span>';
      tabs[i].title = names[t];
      tabs[i].setAttribute('aria-label', names[t]);
      var on = catOn(t); tabs[i].style.display = on ? '' : 'none';
      tabs[i].className = 'tab' + (on ? ' focusable' : '') + (t === state.tab || (t === 'browse' && browseTab(state.tab)) ? ' active' : '') + (tabs[i] === state.focusEl ? ' focused' : '');
      tabs[i].__tab = t;
    }
  }
  function showTab(t, focusContent) {
    stopTitlePreview('page changed');
    var prev = state.tab;
    if (prev === 'browse' && t !== prev) unmountArabicSpotlight();
    if (window.TVDrawer) TVDrawer.close(false);
    if (prev !== t) resetSpotlight();
    if (t === 'settings' && prev !== t && $('settingsScene')) {
      var scene = $('settingsScene'), nextScene = el('img'); nextScene.id = scene.id; nextScene.alt = ''; scene.parentNode.replaceChild(nextScene, scene);
    }
    if (t !== prev && window.TVCatalogue) TVCatalogue.stop();
    if (prev === 'search' && t !== 'search') cancelSearch();
    state.tab = t; state.view = t;
    var trv = $('tour'); if (trv && trv.className === '') { state.tourPrev = t; state.view = 'tour'; }
    if (t === 'discover') state.mode = 'all';
    if (t === 'home') state.mode = 'anime';
    if (t === 'movies') state.mode = 'movies';
    if (t === 'tv') state.mode = 'tv';
    var shown = VIEW_OF[t];
    ['viewBrowse', 'viewHome', 'viewSearch', 'viewList', 'viewHistory', 'viewAccount', 'viewSettings', 'viewLive', 'viewSports', 'viewDream', 'viewSchedule', 'viewDirect'].forEach(function (id) {
      $(id).className = 'view' + (id === shown ? '' : ' hidden');
    });
    $('nav').className = t === 'live' || activeView().scrollTop > 40 ? 'solid' : '';
    paintTabs();
    if (t === 'browse') renderBrowse(focusContent);
    if (t === 'discover') loadDiscover();
    else if (isHomeTab(t)) {
      if (state.rowsDirty && state.cache[state.mode]) { state.rowsDirty = false; renderHome(state.cache[state.mode]); }
      else if (state.hero.length && state.cache[state.mode] && prev === state.tab) { renderContinue(); showHero(state.heroIdx, true); }
      else loadHome();
    }
    if (t === 'search') {
      paintTypeChips();
      if (focusContent !== false) {
        var input = $('searchInput');
        setFocus(input); input.focus();  // native focus inside this activation opens Samsung's on-screen keyboard
      }
      runSearch();
    }
    if (t === 'live' && EA.live) EA.live.show(focusContent);
    if (t === 'sports' && EA.sports) EA.sports.show(focusContent);
    if (t === 'dream' && EA.dream) EA.dream.show(focusContent);
    if (t === 'schedule' && EA.feed) EA.feed.show(focusContent);
    if (t === 'list') renderList();
    if (t === 'history') renderHistory();
    if (t === 'direct') { renderDirect(focusContent); }
    if (t === 'account') renderAccount();
    if (t === 'settings') { paintTipsBtn(); paintSetSubs(); paintSettingsApp(); paintExtras(); paintProf(); $('serverInput').value = store.get('ea_popcorn_server', ''); $('setUsing').textContent = streamServerStatus(); $('setSave').innerHTML = ic('check') + 'Save'; $('setTest').innerHTML = ic('play') + 'Test streams'; $('setReset').innerHTML = 'Reset'; if ($('setEveryday')) toggleSettingsAdvanced(false); else cineSettings(); if (focusContent !== false) setFocus(($('setEveryday') || (UI_CINE || ED_LITE ? $('setCustomize') : $('setApp'))).firstChild || $('serverInput')); }
    if (focusContent && isHomeTab(t) && state.hero.length) setFocus($('heroPlay'));
    if (focusContent && t === 'list') { var f = $('listGrid').firstChild; if (f) setFocus(f); }
    if (focusContent && t === 'history') { var hb = $('clearHist'); setFocus($('histGrid').firstChild || hb); }
    if (focusContent && t === 'account') setFocus($(auth() ? 'accSync' : 'accUser'));
    if (window.TVDrawer && focusContent && state.view === t && !state.focusEl) setFocus(TVDrawer.pageTarget());
  }
  function renderList() {
    var l = store.get('ea_list', []), g = $('listGrid'), f = state.lst || '', ch = $('listChips'), cnt = { '': l.length };
    g.innerHTML = ''; ch.innerHTML = '';
    l.forEach(function (x) { var k = x.st || 'planning'; cnt[k] = (cnt[k] || 0) + 1; });
    [''].concat(ST_ORDER).forEach(function (k) {
      if (k && !cnt[k] && k !== f) return;
      var b = el('button', 'chip focusable' + (f === k ? ' on' : ''), (k ? ST_LABEL[k] : 'All') + ' <i>' + (cnt[k] || 0) + '</i>'); b.__lst = k; ch.appendChild(b);
    });
    var shown = l.filter(function (x) { return !f || (x.st || 'planning') === f; });
    $('listMsg').textContent = !l.length ? 'Your list is empty. Open a title and choose “My List” to save it here.' : !shown.length ? 'Nothing here yet.' : '';
    shown.forEach(function (a) { g.appendChild(card(a, { st: a.st || 'planning' })); });
  }
  function renderHistory() {
    var h = getHist(), g = $('histGrid'); g.innerHTML = '';
    $('histMsg').textContent = h.length ? '' : 'Nothing watched yet.';
    $('clearHist').innerHTML = 'Clear all history';
    h.forEach(function (it) { g.appendChild(card(it.anime, { hist: true, ep: it.ep, key: it.key })); });
  }
  function renderAccount() {
    var au = auth();
    $('accOut').className = au ? 'hidden' : '';
    $('accIn').className = au ? '' : 'hidden';
    $('accLogin').innerHTML = ic('check') + 'Sign in'; $('accRegister').innerHTML = ic('plus') + 'Create account';
    $('accSync').innerHTML = ic('history') + 'Sync now'; $('accLogout').innerHTML = 'Sign out';
    $('accWho').textContent = au ? 'Signed in as ' + au.username : '';
    renderAniList();
  }
  function accMsg(t, bad) { $('accMsg').textContent = t || ''; $('accMsg').className = 'accmsg' + (bad ? ' bad' : ''); }
  function doAuth(kind) {
    var u = $('accUser').value.trim(), pw = $('accPass').value;
    if (!u || !pw) { accMsg('Enter a username and password', true); return; }
    accMsg(kind === 'register' ? 'Creating account…' : 'Signing in…');
    api({ action: kind }, { body: { username: u, password: pw } }).then(function (r) {
      store.set('ea_auth', { token: r.token, username: r.username });
      $('accPass').value = '';
      accMsg(r.persistent ? '' : 'Note: this server keeps accounts only temporarily. Run the app locally (npm start) or add an Upstash database for permanent accounts.', !r.persistent);
      toast(kind === 'register' ? 'Account created' : 'Welcome back, ' + r.username);
      paintTabs(); renderAccount(); syncNow(true); setFocus($('accSync'));
    }).catch(function (e) { accMsg(e.message, true); });
  }
  function logout() { store.set('ea_auth', null); paintTabs(); renderAccount(); accMsg(''); toast('Signed out'); setFocus($('accUser')); }

  // ======================= AniList (optional link to the user's AniList account) =======================
  // The TV shows a code; the user signs in on a phone/laptop at <server>/link.html. AniList calls go straight to graphql.anilist.co.
  var AL_GQL = 'https://graphql.anilist.co';
  state.alProg = {};                                     // AniList progress by media id (from the user's list)
  function alAuth() {
    var a = store.get('ea_anilist', null);
    if (a && a.exp && a.exp < Date.now()) { store.set('ea_anilist', null); return null; }
    return a && a.token ? a : null;
  }
  function alAutoOn() { return store.get('ea_al_auto', true) !== false; }
  function alGql(query, vars) {
    var a = alAuth(); if (!a) return Promise.reject(new Error('AniList is not linked'));
    return alSend(JSON.stringify({ query: query, variables: vars || {} }), a.token).then(function (j) {
      if (j.__status === 401 || (j.errors && /invalid token|unauthorized/i.test(j.errors[0].message || ''))) { store.set('ea_anilist', null); renderAniList(); throw new Error('AniList sign-in expired — link it again in Account'); }
      if (j.errors && j.errors.length) throw new Error(j.errors[0].message);
      if (!j.data) throw new Error('AniList HTTP ' + j.__status);
      return j.data;
    });
  }
  function alLoadViewer() {
    return alGql('query{Viewer{id name avatar{medium}}}').then(function (d) {
      var a = alAuth(); if (!a) return;
      a.id = d.Viewer.id; a.name = d.Viewer.name; store.set('ea_anilist', a);
      renderAniList(); return a;
    });
  }
  function renderAniList() {
    var a = alAuth();
    $('alWho').textContent = a ? 'Linked to AniList as ' + (a.name || '…') + '. Episodes you finish here update your AniList progress.'
      : 'Link your AniList account to update your watch progress automatically and see your AniList “Watching” list on the home page.';
    $('alLink').innerHTML = a ? ic('history') + 'Refresh' : ic('plus') + 'Link AniList';
    $('alAuto').innerHTML = 'Auto-update: ' + (alAutoOn() ? 'On' : 'Off');
    $('alAuto').style.display = a ? '' : 'none';
    $('alUnlink').innerHTML = 'Unlink';
    $('alUnlink').style.display = a ? '' : 'none';
  }
  function alStopPoll() { clearInterval(state.alPoll); state.alPoll = null; $('alLinkBox').className = 'hidden'; }
  function alStartLink() {
    if (alAuth()) { alLoadViewer().then(function () { toast('AniList refreshed'); state.alRowAt = 0; }).catch(function (e) { toast(e.message); }); return; }
    // a laptop browser on the app's own site can sign in right here
    if (!IS_TV && /^https?:$/.test(location.protocol) && new URL(apiBase()).origin === location.origin) { location.href = apiBase() + '/link.html?local=1'; return; }
    accMsg('');
    api({ action: 'al_start' }).then(function (r) {
      $('alUrl').textContent = r.url.replace(/^https?:\/\//, ''); $('alCode').textContent = r.code;
      if (EA.qr) EA.qr($('alQr'), r.url + '?code=' + r.code);                       // phone: scan instead of typing the address
      $('alWait').textContent = r.persistent ? 'Waiting for you to sign in…' : 'Waiting… (tip: add a KV namespace named STORE to the Worker if linking never completes)';
      $('alLinkBox').className = '';
      clearInterval(state.alPoll);
      var until = Date.now() + r.expiresIn * 1000;
      state.alPoll = setInterval(function () {
        if (Date.now() > until) { alStopPoll(); toast('The code expired — try again'); return; }
        api({ action: 'al_poll', code: r.code }).then(function (p) {
          if (p.status === 'ok') {
            alStopPoll();
            store.set('ea_anilist', { token: p.token, exp: p.expiresIn ? Date.now() + p.expiresIn * 1000 : 0 });
            alLoadViewer().then(function (a) { toast('AniList linked' + (a && a.name ? ' — hi ' + a.name : '')); state.alRowAt = 0; }).catch(function (e) { toast(e.message); });
          } else if (p.status === 'expired') { alStopPoll(); toast('The code expired — try again'); }
        }).catch(function () {});
      }, 4000);
    }).catch(function (e) { toast(e.message); $('alWho').textContent = e.message; });
  }
  function alUnlink() { alStopPoll(); store.set('ea_anilist', null); state.alProg = {}; state.alRowAt = 0; renderAniList(); toast('AniList unlinked'); }
  // Home: the user's AniList "Watching" list
  var AL_LIST_Q = 'query($u:Int){MediaListCollection(userId:$u,type:ANIME,status_in:[CURRENT,REPEATING],sort:UPDATED_TIME_DESC){lists{entries{progress media{' + AL_F + '}}}}}';
  function renderAlRow() {
    var a = alAuth();
    var old = $('rows').querySelector('.row.alrow'); if (old) old.parentNode.removeChild(old);
    if (!a || !a.id || state.mode !== 'anime') return;
    function draw(items) {
      if (!items.length || state.mode !== 'anime') return;
      var o2 = $('rows').querySelector('.row.alrow'); if (o2) o2.parentNode.removeChild(o2);
      var rows = $('rows'), row = el('div', 'row alrow');
      row.appendChild(el('div', 'rowhead', '<h3>AniList · Watching</h3>' + rowButtons()));
      var track = el('div', 'track');
      items.forEach(function (it) { var c = card(it.anime, { al: true, ep: it.next }); track.appendChild(c); });
      row.appendChild(track);
      var cont = rows.querySelector('.row.cont');
      rows.insertBefore(row, cont ? cont.nextSibling : rows.firstChild);
    }
    if (state.alRow && Date.now() - (state.alRowAt || 0) < 300000) return draw(state.alRow);
    if (state.alRowBusy) return; state.alRowBusy = true;
    alGql(AL_LIST_Q, { u: a.id }).then(function (d) {
      var items = [];
      ((d.MediaListCollection && d.MediaListCollection.lists) || []).forEach(function (l) { (l.entries || []).forEach(function (e) {
        var m = aniMap(e.media); state.alProg[m.id] = e.progress || 0;
        if (!m.episodes || e.progress < m.episodes) items.push({ anime: m, next: (e.progress || 0) + 1 });
      }); });
      state.alRow = items.slice(0, 30); state.alRowAt = Date.now(); state.alRowBusy = false; draw(state.alRow);
    }).catch(function () { state.alRowBusy = false; if (state.alRow) draw(state.alRow); });
  }
  // Detail page: status button (cycles Planning > Watching > Completed > Paused > Dropped > not on list)
  var AL_STATUS = ['PLANNING', 'CURRENT', 'COMPLETED', 'PAUSED', 'DROPPED'];
  var AL_NAMES = { PLANNING: 'Plan to watch', CURRENT: 'Watching', COMPLETED: 'Completed', PAUSED: 'Paused', DROPPED: 'Dropped', REPEATING: 'Rewatching' };
  function paintAlButton(entry) {
    var a = state.anime, b = $('dAL');
    if (!alAuth() || !a || isVid(a)) { b.className = 'btn focusable hidden'; return; }
    b.className = 'btn focusable';
    state.alEntry = entry === undefined ? state.alEntry : entry;
    var e = state.alEntry;
    b.innerHTML = e ? 'AniList: ' + (AL_NAMES[e.status] || e.status) + (e.progress ? ' · EP ' + e.progress : '') : '+ AniList';
  }
  function alLoadEntry(a) {
    state.alEntry = null; paintAlButton(null);
    if (!alAuth() || isVid(a)) return;
    alGql('query($id:Int){Media(id:$id,type:ANIME){' + AM_FIELDS + ' mediaListEntry{id status progress}}}', { id: a.id }).then(function (d) {
      var e = d.Media && d.Media.mediaListEntry;
      if (d.Media && amGet(a.id) === undefined) { var m2 = {}; Object.keys(d.Media).forEach(function (k) { if (k !== 'mediaListEntry') m2[k] = d.Media[k]; }); amPut(a.id, m2); }
      if (state.anime !== a) return;
      if (e) state.alProg[a.id] = e.progress || 0;
      paintAlButton(e || null); paintDetailButtons();
    }).catch(function () {});
  }
  function alCycle() {
    var a = state.anime, e = state.alEntry;
    var i = e ? AL_STATUS.indexOf(e.status) : -1, next = AL_STATUS[i + 1];
    var p = next ? alGql('mutation($m:Int,$s:MediaListStatus){SaveMediaListEntry(mediaId:$m,status:$s){id status progress}}', { m: a.id, s: next })
                   .then(function (d) { return d.SaveMediaListEntry; })
                 : alGql('mutation($id:Int){DeleteMediaListEntry(id:$id){deleted}}', { id: e.id }).then(function () { return null; });
    p.then(function (ne) { if (state.anime === a) paintAlButton(ne); state.alRowAt = 0; toast(ne ? 'AniList: ' + AL_NAMES[ne.status] : 'Removed from your AniList'); })
     .catch(function (er) { toast(er.message); });
  }
  // Player: mark the episode watched on AniList once 85% of it has played
  function alMaybeUpdate(a, ep, t, d) {
    if (!alAuth() || !alAutoOn() || !a || isVid(a) || !d || t < d * 0.85) return;
    var key = a.id + ':' + ep; if (state.alDone === key) return; state.alDone = key;
    if ((state.alProg[a.id] || 0) >= ep) return;
    var done = a.episodes && ep >= a.episodes;
    alGql('mutation($m:Int,$p:Int,$s:MediaListStatus){SaveMediaListEntry(mediaId:$m,progress:$p,status:$s){id status progress}}',
      { m: a.id, p: ep, s: done ? 'COMPLETED' : 'CURRENT' }).then(function (r) {
      state.alProg[a.id] = ep; state.alRowAt = 0; toast('AniList updated: EP ' + ep + (done ? ' · Completed' : ''));
    }).catch(function (e) { state.alDone = null; });
  }

  // ======================= Search =======================
  var searchCatalogs = [
    { mode: 'anime', tab: 'home', kind: 'anime', label: 'Anime', item: 'Anime' },
    { mode: 'movies', tab: 'movies', kind: 'movie', label: 'Movies', item: 'Movie' },
    { mode: 'tv', tab: 'tv', kind: 'tv', label: 'Series', item: 'Series' }
  ];
  var searchSession = null, searchComposing = false;
  function paintTypeChips() {
    var cs = $('typeChips').children;
    for (var i = 0; i < cs.length; i++) {
      var selected = cs[i].__stype === state.smode;
      cs[i].className = 'chip focusable' + (selected ? ' on' : '') + (cs[i] === state.focusEl ? ' focused' : '');
      cs[i].setAttribute('aria-pressed', String(selected));
    }
    $('chips').style.display = state.smode !== 'anime' ? 'none' : '';
    $('searchInput').placeholder = state.smode === 'all' ? (ED_LITE ? 'Search movies and series' : 'Search anime, movies and series') :
      'Search ' + (state.smode === 'movies' ? 'movies' : state.smode === 'tv' ? 'series' : 'anime');
  }
  function buildChips() {
    var tc = $('typeChips'); tc.innerHTML = '';
    var all = el('button', 'chip focusable', ic('browse') + ' All'); all.__stype = 'all'; tc.appendChild(all);
    searchCatalogs.forEach(function (s) {
      if (!catOn(s.tab)) return;
      var b = el('button', 'chip focusable', ic(TAB_ICON[s.tab]) + ' ' + s.label); b.__stype = s.mode; tc.appendChild(b);
    });
    var c = $('chips'); c.innerHTML = '';
    GENRES.forEach(function (g) {
      var b = el('button', 'chip focusable', esc(g)); b.__genre = g; c.appendChild(b);
    });
    paintChips(); paintTypeChips();
  }
  function paintChips() {
    var cs = $('chips').children;
    for (var i = 0; i < cs.length; i++) {
      cs[i].className = 'chip focusable' + (cs[i].__genre === state.genre ? ' on' : '') + (cs[i] === state.focusEl ? ' focused' : '');
    }
  }
  function cancelSearch() {
    clearTimeout(state.searchTimer);
    if (searchSession && searchSession.controller) searchSession.controller.abort();
    searchSession = null;
  }
  function searchText(s) {
    return String(s || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
      .replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A').replace(/[\s:.,!?/()_\u060C\u061F-]+/g, ' ').trim();
  }
  function searchRank(a, term) {
    if (!term) return 0;
    var best = 4, titles = [a.title, a.titleRomaji, a.titleAr, a.titleEn].concat(a.synonyms || []);
    (a.seriesParts || []).forEach(function (part) { titles.push(part.title, part.titleRomaji); });
    for (var i = 0; i < titles.length; i++) {
      var name = searchText(titles[i]);
      if (name === term) return 0;
      if (name.indexOf(term) === 0) best = Math.min(best, 1);
      else if (name.indexOf(' ' + term) >= 0) best = Math.min(best, 2);
      else if (name.indexOf(term) >= 0) best = Math.min(best, 3);
    }
    return best;
  }
  function addSearchResults(session, source, list) {
    var grid = $('searchGrid'), before = grid.children;
    var series = window.PopcornAnimeSeries, original = list;
    if (source.kind === 'anime' && series) list = series.collapse(list);
    list.forEach(function (a, index) {
      if (!a || !a.id || !a.title || a.kind !== source.kind || session.seen[keyOf(a)]) return;
      session.seen[keyOf(a)] = true;
      var c = card(a), meta = el('div', 'search-meta');
      meta.textContent = source.item + (a.year ? ' · ' + a.year : '');
      c.appendChild(meta);
      // Keep each provider's order within a relevance tier and alternate catalogs at equal positions.
      c.__searchOrder = searchRank(a, session.term) * 100000 + index * searchCatalogs.length + searchCatalogs.indexOf(source);
      var pos = before.length;
      while (pos && before[pos - 1].__searchOrder > c.__searchOrder) pos--;
      grid.insertBefore(c, before[pos] || null);
    });
    if (state.view === 'search' && grid.contains(state.focusEl)) ensureVisible(state.focusEl);
    function reconcile() {
      if (session !== searchSession) return;
      var groups = {};
      Array.prototype.slice.call(grid.children).forEach(function (node) {
        var k = series.key(node.__anime); if (!k) return;
        (groups[k] || (groups[k] = [])).push(node);
      });
      Object.keys(groups).forEach(function (k) {
        var nodes = groups[k], merged = series.collapse(nodes.map(function (node) { return node.__anime; }))[0];
        var keep = nodes.filter(function (node) { return node.__anime.kind === merged.kind; })[0];
        keep.__anime = merged; keep.querySelector('.ct').textContent = tname(merged);
        nodes.forEach(function (node) {
          if (node === keep) return;
          if (state.returnFocus === node) state.returnFocus = keep;
          if (state.focusEl === node) setFocus(keep);
          grid.removeChild(node);
        });
      });
      paintSearchStatus(session);
    }
    if (series && state.smode === 'all') reconcile();
    if (source.kind === 'anime' && series) series.discover(original, false).then(function (changed) { if (changed) reconcile(); });
  }
  function paintSearchStatus(s) {
    var count = $('searchGrid').children.length;
    var failed = s.failed.map(function (source) { return source.label; }).join(', ');
    var text = count ? (s.q || s.genre ? count + (count === 1 ? ' result' : ' results') : 'Popular right now') : '';
    if (s.pending) text += (text ? ' · ' : '') + 'Searching…';
    if (failed) text += (text ? ' · ' : '') + 'Unavailable: ' + failed;
    s.message.textContent = text || 'No matches. Try another title.';
    s.retry.style.display = failed ? '' : 'none';
    if (s.focusResults && count && state.view === 'search' && state.focusEl === $('searchInput') && document.activeElement !== $('searchInput')) {
      setFocus($('searchGrid').firstChild); s.focusResults = false;
    }
  }
  function fetchSearchCatalogs(s, sources) {
    s.pending += sources.length;
    paintSearchStatus(s);
    sources.forEach(function (source) {
      var params = source.mode === 'anime' ? (s.q || s.genre ? { action: 'search', q: s.q, genre: s.genre } : { action: 'trending' }) :
        (s.q ? { action: 'movies_search', q: s.q } : { action: 'movies_home' });
      if (source.mode === 'tv') params.type = 'series';
      api(params, { catalogSearch: true, signal: s.controller && s.controller.signal }).then(function (d) {
        if (s !== searchSession) return;
        var list = params.action === 'movies_home' ? (d.rows[0] ? d.rows[0].items : []) : d.results;
        addSearchResults(s, source, list);
      }).catch(function () {
        if (s === searchSession) s.failed.push(source);
      }).then(function () {
        if (s !== searchSession) return;
        s.pending--; paintSearchStatus(s);
      });
    });
  }
  function runSearch(submit) {
    clearTimeout(state.searchTimer);
    if (state.tab !== 'search' || searchComposing) return;
    var q = $('searchInput').value.trim(), genre = state.smode === 'anime' ? state.genre : '';
    var sources = searchCatalogs.filter(function (source) { return catOn(source.tab) && (state.smode === 'all' || source.mode === state.smode); });
    var key = JSON.stringify([q, genre, state.smode, sources.map(function (s) { return s.mode; })]);
    if (searchSession && searchSession.key === key) {
      if (submit) { searchSession.focusResults = true; paintSearchStatus(searchSession); }
      return;
    }
    cancelSearch();
    clearCards($('searchGrid'));
    var msg = $('searchMsg'); msg.innerHTML = '';
    if (!sources.length) { msg.textContent = 'Enable Anime, Movies or TV Shows in Settings to search.'; return; }
    if (!q && state.smode === 'all') { msg.textContent = 'Enter a title to search.'; return; }
    var s = searchSession = { key: key, q: q, term: searchText(q), genre: genre, pending: 0, failed: [], seen: {},
      focusResults: !!submit, controller: window.AbortController ? new window.AbortController() : null,
      message: el('span'), retry: el('button', 'retry focusable', 'Retry') };
    s.retry.id = 'retrySearch';
    msg.appendChild(s.message); msg.appendChild(s.retry);
    fetchSearchCatalogs(s, sources);
  }
  function queueSearch() {
    cancelSearch();                    // old responses must stop before the debounce timer expires
    clearCards($('searchGrid'));
    $('searchMsg').textContent = '';
    if (searchComposing || state.tab !== 'search') return;
    if (!$('searchInput').value.trim()) { runSearch(); return; }
    state.searchTimer = setTimeout(runSearch, 350);
  }

  // ======================= Detail =======================
  function paintGenres(a) {                                                        // genre tags (+ the next-episode tag when we know it)
    var movie = isVid(a);
    $('dGenres').innerHTML = (a.next && airBadgeOn() && !movie ? '<span class="tag air">Episode ' + a.next.ep + ' airs ' + fmtDay(a.next.at) + ' · ' + airIn(a.next.at) + '</span>' : '') + (a.genres || []).map(function (g) { return '<span class="tag">' + esc(g) + '</span>'; }).join('') +
      (movie && ED_LITE && a.cast && a.cast.length ? '<span class="tag cast">' + esc(a.cast.slice(0, 4).join(' · ')) + '</span>' : '');
  }
  function refreshDetailTags(a) {
    if (state.anime !== a || state.view !== 'detail') return;
    paintGenres(a); paintTitleMetadata(a);
    if (!isVid(a)) refreshEpisodeProjection(a);
  }
  // ---- Cast, trailer and fanart.tv artwork (title logo, HD background) for movies and shows; one request per title, remembered (Worker action title_extra) ----
  var XC = {};
  function extraFor(a) {
    if (ED_LITE || !isVid(a) || !/^tt\d+$/.test(String(a.id))) return Promise.resolve(null);
    var k = a.kind + a.id;
    if (!XC[k]) XC[k] = api({ action: 'title_extra', id: a.id, type: a.kind === 'tv' ? 'series' : 'movie' }).catch(function () { XC[k] = null; return null; });
    return XC[k];
  }
  function initials(n) { var p = String(n).split(/\s+/); return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  function paintExtra(a) {
    var logo = $('dLogo'), cast = $('dCast');
    logo.className = 'hidden'; logo.removeAttribute('src'); $('dTitle').style.display = ''; forgetClip();
    var names = (a.cast || []).slice(0, 14); cast.innerHTML = ''; cast.className = names.length ? '' : 'hidden';
    function castRow(list, dir) {
      cast.innerHTML = ''; if (!list.length) { cast.className = 'hidden'; return; } cast.className = 'focusable' + (state.focusEl === cast ? ' focused' : '');
      cast.appendChild(el('div', 'cast-h', 'Cast' + (dir && dir.length ? ' <span>Directed by ' + esc(dir.join(', ')) + '</span>' : '')));
      var row = el('div', 'cast-row', ''); list.forEach(function (n) { row.appendChild(el('div', 'cast-p', '<i>' + esc(initials(n)) + '</i><b>' + esc(n) + '</b>')); }); cast.appendChild(row);
    }
    if (!isVid(a)) { cast.className = 'hidden'; return; }
    castRow(names, null);
    extraFor(a).then(function (x) {
      if (!x || state.anime !== a || state.view !== 'detail') return;
      if (x.cast && x.cast.length) castRow(x.cast, x.director);
      if (x.logo && !a.titleAr && !$('dHeroStage')) { logo.onload = function () { if (state.anime === a) { logo.className = ''; $('dTitle').style.display = 'none'; } }; logo.onerror = function () { logo.className = 'hidden'; }; logo.src = x.logo; }
      if (x.bg && !$('dBackdropImage')) { var im = new Image(); im.onload = function () { if (state.anime === a && state.view === 'detail') { $('dBg').style.backgroundImage = 'url("' + x.bg + '")'; $('detail').setAttribute('data-backdrop', 'yes'); } }; im.src = x.bg; }
    });
  }
  function forgetClip() {
    state.detailClip = null; state.previewDetailTitle = null;
    var b = $('dTrailer');
    if (b) { b.className = 'btn focusable hidden'; b.textContent = ''; }
  }
  function verifiedClip(a, clip) {
    if (state.view !== 'detail' || state.anime !== a || inEpisodeGuide()) return;
    state.detailClip = { title: a, media: clip };
    var b = $('dTrailer'); b.innerHTML = ic('play') + (clip.trailer ? 'Watch trailer' : 'Watch clip');
    b.className = 'btn focusable' + (state.focusEl === b ? ' focused' : '');
  }
  function openTrailer() {
    var record = state.detailClip, host = $('clipSurface');
    if (!host || !record || record.title !== state.anime || !window.PopcornPreview) return;
    stopTitlePreview('manual clip'); state.trailerOn = true; $('trailer').className = '';
    $('clipStatus').textContent = 'Opening clip…'; $('clipStart').className = 'btn focusable hidden'; setFocus($('trailerClose'));
    var ok = PopcornPreview.replay({ scope:'manual', host:host, replay:record.media,
      current:function () { return state.trailerOn && state.view === 'detail' && state.anime === record.title; },
      onGestureRequired:function () { $('clipStatus').textContent = ''; $('clipStart').className = 'btn focusable'; setFocus($('clipStart')); },
      onPlaying:function () { $('clipStatus').textContent = ''; $('clipStart').className = 'btn focusable hidden'; setFocus($('trailerClose')); },
      onDone:function (played, reason) {
        if (!state.trailerOn) return;
        if (reason === 'unavailable' || reason === 'media error') { forgetClip(); toast('This clip is no longer available'); }
        closeTrailer();
      } });
    if (!ok) closeTrailer();
  }
  function closeTrailer() {
    state.trailerOn = false; stopTitlePreview('close clip', 'manual'); $('trailer').className = 'hidden';
    setFocus(state.detailClip ? $('dTrailer') : $('dPlay'));
  }
  function cleanSynopsis(value) {
    if (typeof value !== 'string') return '';
    var text = value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ');
    if (/&(?:#\d+|#x[\da-f]+|[a-z]{2,10});/i.test(text)) {
      var decoder = document.createElement('textarea');
      decoder.innerHTML = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      text = decoder.value.replace(/<[^>]*>/g, ' ');
    }
    text = text.replace(/\s+/g, ' ').trim();
    return /^(?:no (?:description|synopsis)(?: (?:is )?(?:available|provided|found|yet))?|n\/a)[.!]?$/i.test(text) ? '' : text;
  }
  function overviewEpisodeLabel(a, group, selected) {
    var series = window.PopcornAnimeSeries;
    var members = group || a.seriesParts || (series && series.key(a) ? series.parts({ id: a.id, kind: a.kind, format: a.format }) : []);
    var count = animeEpisodeCount(a), released = a.status === 'RELEASING';
    var evidence = Math.max(scheduledCount(a), Number(a.airedEpisodes) || 0, (airedCatalog[a.id] || {}).count || 0);
    var amount = released ? (evidence ? detailCountLabel(evidence, true) : 'Airing') : a.status === 'NOT_YET_RELEASED' ? 'Upcoming' : count ? detailCountLabel(count, false) : '';
    if (!members || members.length < 2 || !series) return amount;
    var seasons = [], onlySeasons = true, current = '';
    members.forEach(function (part, i) {
      var label = series.seasonLabel(part, i), match = /^(Season \d+|Final season)(?:$| · )/i.exec(label);
      if (match && seasons.indexOf(match[1]) < 0) seasons.push(match[1]);
      if (!match) onlySeasons = false;
      if (+a.id === +part.id) current = label;
    });
    var family = onlySeasons ? seasons.length + (seasons.length === 1 ? ' season' : ' seasons') : members.length + ' releases';
    return family + (selected && current ? ' · ' + current + (amount ? ' · ' + amount : '') : '');
  }
  function paintTitleMetadata(a) {
    if (state.view !== 'detail' || a !== state.anime) return;
    var movie = isVid(a);
    $('dMeta').innerHTML = (a.score ? '<span class="score">' + ic('star', 'Rating') + ' ' + esc(a.score) + '</span>' : '') +
      (movie ? [isTv(a) ? 'Series' : 'Movie', a.year, a.runtime] : ['Anime', (state.detailSeries[0] || a).year, a.format ? String(a.format).replace(/_/g, ' ') : '', overviewEpisodeLabel(a, state.detailSeries, true)]).filter(Boolean)
        .map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
    var text = cleanSynopsis(a.description);
    a.description = text;
    $('dDesc').textContent = text; $('dDesc').className = text ? '' : 'hidden';
    if ($('dFullDesc')) { $('dFullDesc').textContent = text; $('dFullDesc').className = text.length > 220 ? '' : 'hidden'; }
  }
  var detailTrail = [];
  function inEpisodeGuide() { return $('detail').getAttribute('data-detail-pane') === 'episodes'; }
  function guideTarget() {
    var mark = state.guideLast, saved = progOf(state.anime);
    if (mark && mark.id && $(mark.id) && $(mark.id).offsetParent) return $(mark.id);
    var preferred = mark && mark.ep || state.historyEp || (saved && saved.ep);
    var rows = $('dEps').querySelectorAll('.ep.focusable');
    for (var i = 0; i < rows.length; i++) if (rows[i].__ep === preferred) return rows[i];
    return rows[0] || ($('dSeasonToggle').offsetParent && $('dSeasonToggle')) || $('dEpisodeBack');
  }
  function showEpisodeGuide() {
    if (!state.anime || $('detail').getAttribute('data-has-episodes') !== 'yes') return;
    stopTitlePreview('episode guide', 'detail');
    toggleDetailOptions(false, false); state.epPicker = '';
    $('detail').setAttribute('data-detail-pane', 'episodes');
    renderEpisodes();
    $('dScroll').scrollTop = state.guideTop || 0;
    var target = guideTarget();
    state.guideWaiting = target === $('dEpisodeBack') && (state.episodeGuidePending || (isTv(state.anime) && !tvSeasons(state.anime)));
    setFocus(target);
  }
  function returnToTitleOverview() {
    state.guideTop = $('dScroll').scrollTop; state.guideWaiting = false; state.epPicker = '';
    $('detail').setAttribute('data-detail-pane', 'overview');
    $('dScroll').scrollTop = 0; setFocus($('dBrowseEpisodes'), true);
    if (EA.previewDetail) EA.previewDetail(state.anime);
  }
  function guideReady() {
    if (!state.guideWaiting || !inEpisodeGuide() || state.view !== 'detail') return;
    var target = guideTarget();
    if (target === $('dEpisodeBack')) return;
    state.guideWaiting = false;
    if (state.focusEl === $('dEpisodeBack')) setFocus(target);
  }
  function detailIdentity(a) { return (window.PopcornAnimeSeries && window.PopcornAnimeSeries.key(a)) || keyOf(a); }
  function openSimilarTitle(card) {
    var target = detailIdentity(card.__anime), track = card.parentNode;
    if (target === detailIdentity(state.anime)) return;
    for (var i = 0; i < detailTrail.length; i++) if (detailIdentity(detailTrail[i].a) === target) {
      var previous = detailTrail[i]; detailTrail.length = i;
      openDetail(previous.a, previous.historyEp, true, previous); return;
    }
    var items = Array.prototype.map.call(track.children, function (node) { return node.__anime; });
    // Preserve the original detail and the most recent visits without retaining their DOM trees.
    if (detailTrail.length >= 8) detailTrail.splice(1, 1);
    detailTrail.push({ a: state.anime, historyEp: state.historyEp, range: state.epRange, season: state.tvSeason,
      pane: inEpisodeGuide() ? 'episodes' : 'overview', guideLast: state.guideLast, guideTop: state.guideTop,
      items: items, focused: keyOf(card.__anime), left: track.scrollLeft, top: $('dScroll').scrollTop });
    openDetail(card.__anime);
  }
  function openDetail(a, historyEp, explicitSeason, previous) {
    var carryBackdrop = state.view === 'detail';
    stopTitlePreview('open details');
    var pane = previous ? previous.pane : (explicitSeason && state.view === 'detail' && inEpisodeGuide() ? 'episodes' : 'overview');
    if (state.view !== 'detail') { detailTrail.length = 0; state.returnFocus = state.focusEl; }
    var series = window.PopcornAnimeSeries, group = series ? series.parts(a) : [];
    state.detailSeries = group; state.detailPart = 0;
    if (group.length) {
      var wanted = a.id, newest = 0;
      if (!historyEp && !explicitSeason && a.seriesParts) group.forEach(function (media) {
        var progress = progOf(media);
        if (progress && progress.ts > newest) { newest = progress.ts; wanted = media.id; }
      });
      group.forEach(function (media, index) { if (Number(media.id) === Number(wanted)) { a = media; state.detailPart = index; } });
    }
    state.anime = a; state.view = 'detail'; syncSpotlight();
    state.historyEp = historyEp || 0;
    var saved = progOf(a), selectedEp = state.historyEp || (saved && saved.ep) || 1;
    state.episodeGuidePending = false;
    state.pendingEpisode = !isVid(a) && !animeEpisodeCount(a) ? selectedEp : 0;
    if (!isVid(a)) primeAnimeEpisodes(a);
    state.epRange = isVid(a) ? 0 : Math.max(0, Math.floor((Math.min(selectedEp, animeEpisodeCount(a) || 1) - 1) / 50));
    if (previous) { state.epRange = previous.range; state.pendingEpisode = 0; }
    state.epPicker = '';
    var movie = isVid(a);
    $('detail').className = '';
    $('detail').setAttribute('data-detail-pane', pane || 'overview');
    $('detail').setAttribute('data-has-episodes', a.kind === 'movie' || a.format === 'MOVIE' ? 'no' : 'yes');
    state.guideLast = previous && previous.guideLast; state.guideTop = previous && previous.guideTop || 0; state.guideWaiting = false;
    if ($('dBrowseEpisodes')) {
      $('dBrowseEpisodes').innerHTML = ic('layers') + 'Episodes';
      $('dEpisodeBack').innerHTML = ic('back') + 'Back to title';
      $('dGuideTitle').textContent = tname(group[0] || a);
    }
    if (!carryBackdrop || detailArtIdentity !== keyOf(a) + '|' + a.title) $('detail').setAttribute('data-backdrop', $('dBackdropImage') ? 'pending' : a.banner ? 'yes' : 'no');
    if ($('dBackdropImage')) selectDetailArt(a, carryBackdrop);
    else $('dBg').style.backgroundImage = a.banner ? 'url("' + a.banner + '")' : '';
    var cover = $('dCover');
    titleImage(cover, a, window.PopcornArt.tileImages(a, false), true);
    if ($('dOptions')) {
      $('dOptions').className = 'hidden'; $('dOptionsButton').setAttribute('aria-expanded', 'false');
    }
    clearCards($('dMore'));
    $('dTitle').textContent = tname(group[0] || a); $('dTitle').dir = 'auto';

    paintTitleMetadata(a);
    paintGenres(a); paintExtra(a);
    $('dBack').innerHTML = ic('back') + 'Back';
    $('detail').setAttribute('data-kind', movie ? a.kind : 'anime');
    $('detail').querySelector('.sec').textContent = 'Episodes';
    closeDrops(false); if (movie) renderDrops();
    if (isTv(a)) { state.tvSeason = previous ? previous.season : 0; loadTvMeta(a).then(function (m) {
      if (state.anime !== a || state.view !== 'detail') return;
      if (!previous) m.seasons.forEach(function (x, i) {
        if (x.s !== tvS(selectedEp)) return;
        state.tvSeason = i;
        for (var j = 0; j < x.eps.length; j++) if (x.eps[j].e === tvE(selectedEp)) { state.epRange = Math.floor(j / 50); break; }
      });
      renderEpisodes(); paintDetailButtons(); guideReady();
    }).catch(function (e) { if (state.anime === a && state.view === 'detail') $('dEps').textContent = 'Could not load the episode list: ' + e.message; }); }
    if (movie) enrichTitleMetadata(a);
    $('dPhoneBox').className = 'hidden';
    paintDetailButtons();
    alLoadEntry(a);
    if (!movie) {
      if (!a.description || (!a.next && (!a.episodes || a.status === 'RELEASING') && a.status !== 'NOT_YET_RELEASED')) hydrateEpisodeGuide(a);
      else { rememberAired(a); if (!alAuth()) aniFull(a.id); }
    }
    renderEpisodes();
    $('dScroll').scrollTop = 0;
    if (EA.feed) EA.feed.detailMore(a, previous && previous.items);
    setFocus(inEpisodeGuide() && $('dBrowseEpisodes') ? guideTarget() : $('dPlay'));
    if (previous) {
      var restored = $('dMore').querySelectorAll('.card');
      for (var r = 0; r < restored.length; r++) if (keyOf(restored[r].__anime) === previous.focused) {
        setFocus(restored[r], true); restored[r].parentNode.scrollLeft = previous.left; $('dScroll').scrollTop = previous.top; break;
      }
    }
    if (!previous && !explicitSeason) previewDetail(a);
    if (series && !movie && a.format === 'TV') series.discoverFamily(a, function () { return state.view === 'detail' && state.anime === a; }).then(function () {
      if (state.view !== 'detail' || state.anime !== a || !series.key(a)) return;
      var updated = series.parts({ id: a.id, kind: 'anime', format: 'TV' });
      if (!updated.length) return;
      var current = state.focusEl, priorEp = current && current.__ep, option = current && (current.__season !== undefined ? '__season' : current.__range !== undefined ? '__range' : '');
      state.detailSeries = updated;
      updated.forEach(function (part, i) { if (+part.id === +a.id) { state.detailPart = i; ext(a, part); } });
      $('dTitle').textContent = tname(updated[0]); if ($('dGuideTitle')) $('dGuideTitle').textContent = tname(updated[0]); paintTitleMetadata(a); paintDetailButtons();
      renderEpisodes();
      if (option) {
        var choices = $('dRanges').children;
        for (var k = 0; k < choices.length; k++) if (choices[k][option] === current[option]) { setFocus(choices[k], true); break; }
      }
      if (priorEp) {
        var rows = $('dEps').children;
        for (var i = 0; i < rows.length; i++) if (rows[i].__ep === priorEp) { setFocus(rows[i], true); break; }
      }
    });
  }
  // ----- movie dropdowns: Source and desired Quality (picked on the movie page, before Play) -----
  // ---- Ads: a source gets an "Ads" tag when it is known to open popups. Built-in findings are in ADS_KNOWN (docs/SOURCE_ADS.md explains what was tested);
  // on the Android app every popup the shell blocks is counted for the source on screen, so the tag also appears from your own experience.
  var ADS_KNOWN = { cinesrc: 'popups', vidfast: 'popups', vidlink: 'popups' };       // from reading the players' own scripts (tools/probe_ads.js static): see docs/SOURCE_ADS.md
  function adsSeen() { return store.get('ea_adseen', {}) || {}; }
  function hasAds(key) { return ADS_KNOWN[key] === 'popups' || (adsSeen()[key] || 0) >= 1; }
  function adWarnOn() { return store.get('ea_adwarn', true) !== false; }
  function embedKey(name) { return String(name || '').toLowerCase(); }
  window.EA_popup = function (kind) {                                            // called by the Android shell: a popup or an ad redirect was blocked
    if (!state.embed) return;
    var k = state.embedName === (customSrc() || {}).name ? 'custom' : embedKey(state.embedName), seen = adsSeen();
    seen[k] = (seen[k] || 0) + 1; store.set('ea_adseen', seen);
    var now = Date.now(); if (now - (state.popToast || 0) > 8000) { state.popToast = now; toast('Blocked a popup ad from ' + srvName(state.embedName) + (adWarnOn() ? ' — it is now tagged “Ads”' : '')); }
  };
  window.EA_key = function (code) {                                              // Android shell: remote keys that WebView does not deliver (media, colour, channel) arrive as the codes this app already knows
    var ev = document.createEvent('Event'); ev.initEvent('keydown', true, true); ev.keyCode = code; document.dispatchEvent(ev);
  };
  // ---- Optional extra sources: Stremio / Nuvio add-ons, a debrid account, a CinePro Core server. Everything is stored on this device only. ----
  function hostOf(u) { return String(u || '').replace(/^\w+:\/\//, '').split('/')[0]; }
  var PRE = ED_LITE ? [
    { id: 'cinemeta', name: 'Cinemeta', url: 'https://v3-cinemeta.strem.io/manifest.json', note: 'titles and details' },
    { id: 'watchhub', name: 'WatchHub', url: 'https://watchhub.strem.io/manifest.json', note: 'where it is streaming legally' },
    { id: 'opensubs', name: 'OpenSubtitles v3', url: 'https://opensubtitles-v3.strem.io/manifest.json', note: 'subtitles' },
    { id: 'submaker', name: 'SubMaker', url: 'https://submaker.elfhosted.com/manifest.json', note: 'subtitles · set it up on its page first' }
  ] : [
    { id: 'torrentio', name: 'Torrentio', url: 'https://torrentio.strem.fun/qualityfilter=480p,720p,other/manifest.json' },
    { id: 'peerflix', name: 'Peerflix', url: 'https://addon.peerflix.mov/manifest.json' }
  ];
  function preState(id) { var s = store.get('ea_pre', null); return s && (s[id] === 'off' || s[id] === 'gone') ? s[id] : 'on'; }
  function setPre(id, v) { var s = store.get('ea_pre', null) || {}; if (v === 'on') delete s[id]; else s[id] = v; store.set('ea_pre', s); }
  function addonList() {                                                          // the add-ons that are used: the preinstalled ones that are on, then your own
    var l = PRE.filter(function (p) { return preState(p.id) === 'on'; }).map(function (p) { return { url: p.url, name: p.name, pre: p.id }; });
    return l.concat(userAddons());
  }
  function userAddons() {
    var l = store.get('ea_addons', null);
    if (!l) { var old = store.get('ea_addon', ''); l = typeof old === 'string' && /^(https?|stremio):\/\/\S+$/i.test(old) ? [{ url: old, name: hostOf(old) }] : []; }      // the single add-on of the previous version
    return Array.isArray(l) ? l.filter(function (x) { return x && /^(https?|stremio):\/\/\S+$/i.test(x.url || ''); }) : [];
  }
  function addonNamesParam() { return JSON.stringify(addonList().slice(0, 12).map(function (x) { return x.name; })); }
  function addonsParam() { var l = addonList().slice(0, 12); return l.length ? JSON.stringify(l.map(function (x) { return x.url; })) : ''; }
  function debridCfg() { var d = store.get('ea_debrid', null); return d && /^(rd|ad|pm|tb)$/.test(d.p) && typeof d.k === 'string' && d.k.length >= 8 ? d : null; }
  function debridHdr() { var d = debridCfg(); return d ? { 'x-debrid': d.p + ':' + d.k } : undefined; }        // sent with the request, never stored by the server
  function cineproUrl() { var u = store.get('ea_cinepro', ''); return typeof u === 'string' && /^https?:\/\/\S+$/i.test(u) ? u : ''; }
  function hasExtra() { return addonList().length > 0 || !!cineproUrl(); }
  var DEBRIDS = [['rd', 'Real-Debrid'], ['ad', 'AllDebrid'], ['pm', 'Premiumize'], ['tb', 'TorBox']];
  function debridName(p) { for (var i = 0; i < DEBRIDS.length; i++) if (DEBRIDS[i][0] === p) return DEBRIDS[i][1]; return p; }
  function customSrc() { var c = store.get('ea_custom_src', null); return c && /^https?:\/\//i.test(c.url || '') ? c : null; }
  function customEmbeds(d, a, ep) {
    var c = customSrc(); if (!c) return [];
    return PopcornStreamHealth.customTemplates(c.url).filter(function (url) { return !/\{tmdb\}/.test(url) || d.tmdb; }).map(function (url, i) {
      url = url.replace(/\{imdb\}|\{id\}/g, encodeURIComponent(a.imdbId || a.id)).replace(/\{tmdb\}/g, encodeURIComponent(d.tmdb || '')).replace(/\{s\}/g, isTv(a) ? tvS(ep) : 1).replace(/\{e\}/g, isTv(a) ? tvE(ep) : 1);
      return { key: 'custom', name: c.name + (i ? ' · ' + (i + 1) : ''), url: url };
    });
  }
  function embedOrder(list) {
    if (state.mvia !== 'auto' && state.mvia !== 'custom') return list;
    return PopcornStreamHealth.orderedEmbeds(list, store.get('ea_noads', false) === true, hasAds, 'bingeapi');
  }
  // Remember the server that actually played each title, so its next episode starts there instead of retrying failed servers.
  function titleServers() { var v = store.get('ea_title_srv', null); return v && typeof v === 'object' ? v : {}; }
  function titleServer(a) { var v = a && !a.direct ? titleServers()[keyOf(a)] : null; return v && typeof v.k === 'string' ? v.k : ''; }
  function rememberTitleServer(a, server) {
    if (!a || a.direct || !server) return;
    store.set('ea_title_srv', PopcornStreamHealth.rememberServer(titleServers(), keyOf(a), server, Date.now(), 120));
  }
  function forgetTitleServer(a, server) {
    if (!a || !server || titleServer(a) !== server) return;
    var all = titleServers(); delete all[keyOf(a)]; store.set('ea_title_srv', all);
  }
  function currentEmbedKey() { var e = state.embeds && state.embeds[state.embedIdx || 0]; return e && e.key || ''; }
  function titleServerFailed() { if (!state.embedMoved) forgetTitleServer(state.anime, currentEmbedKey()); }
  function titleServerPlaying() {
    if (state.embedRemembered || !state.embed) return;
    // Opaque players report no clock; two minutes on the same server without an error counts as working.
    var opaque = state.embedLoaded && !state.embedExpected && !state.playFail && performance.now() - (state.embedStarted || 0) > 120000;
    if (!state.embedMoved && !opaque) return;
    state.embedRemembered = true; rememberTitleServer(state.anime, currentEmbedKey());
  }
  function titleOrder(a) { return PopcornStreamHealth.preferOrder(iqOrder(), titleServer(a)); }
  // The movie / TV "Servers". Each has a codename (what you pick and see); the real player's name is the small text on the right. Auto tries them in this order.
  var SERVERS = [['bingeapi', 'Helios', 'bingeapi'], ['cinesrc', 'Nebula', 'cinesrc'], ['videasy', 'Quasar', 'videasy'],
                 ['2embed', 'Vega', '2embed'], ['superembed', 'Lyra', 'superembed'], ['vidsrcmov', 'Titan', 'vidsrc.mov'],
                 ['nontongo', 'Draco', 'nontongo'], ['rive', 'Cygnus', 'rive'], ['vidsrcsu', 'Atlas', 'vidsrc.su'], ['moviesapi', 'Nova', 'moviesapi.club'],
                 ['vidlink', 'Comet', 'vidlink · optional, may not work everywhere']];
  var MOVIE_SOURCES = [['auto', 'Auto (best)', 'compatible sources first']].concat(SERVERS, [['archive', 'Public domain', 'our own player']]);
  var savedMovieSource = store.get(playbackKey('ea_msrc'), 'auto');
  // 2.21.6 moves existing installs back to automatic servers and quality once; later choices are kept.
  if (!store.get('ea_auto_settings_2216', false)) {
    if (savedMovieSource !== 'custom' && savedMovieSource !== 'addon') { savedMovieSource = 'auto'; store.set(playbackKey('ea_msrc'), 'auto'); }
    store.set(playbackKey('ea_mq'), 'auto'); store.set(playbackKey('ea_q'), 'auto'); state.mq = 'auto';
    store.set('ea_auto_settings_2216', true);
  }
  if (savedMovieSource === 'custom' || savedMovieSource === 'addon' || MOVIE_SOURCES.some(function (row) { return row[0] === savedMovieSource; })) state.mvia = savedMovieSource;
  var SERVER_NAME = {}; SERVERS.forEach(function (o) { SERVER_NAME[o[0]] = o[1]; });
  function srvName(realName) { var n = SERVER_NAME[embedKey(realName).replace(/[^a-z0-9]/g, '')]; return n || realName; }          // "CineSrc" -> "Nebula" (names of a custom player stay as they are)
  var MOVIE_QUALITIES = [['auto', 'Auto (default)', 'best available'], ['2160', '4K (2160p)', ''], ['1440', '1440p', ''], ['1080', '1080p', ''], ['720', '720p', ''], ['480', '480p', '']];
  function liteStreamList() { return userAddons().filter(function (x) { return x.st !== false; }); }      // your add-ons that give streams (Torrentio, MediaFusion…); the preinstalled ones only give information
  function litePick() {                                                                      // Random add-on / First in list / one add-on you chose
    var l = liteStreamList(), v = String(state.mvia || 'best'), i, idx = -1;
    if (!l.length) return null;
    if (v === 'best') return { url: '', name: 'Best source' };
    if (v === 'first') idx = 0;
    else if (v.indexOf('u:') === 0) { for (i = 0; i < l.length; i++) if ('u:' + l[i].url === v) idx = i; if (idx < 0) idx = 0; }
    else { idx = Math.floor(Math.random() * l.length); if (l.length > 1 && idx === state.litePrev) idx = (idx + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length; }
    state.litePrev = idx; return l[idx];
  }
  function sizeText(b) { return !b ? '' : b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : Math.round(b / 1048576) + ' MB'; }
  function litePerText() { var p = state.litePer || []; return p.length ? ' (asked: ' + p.map(function (x) { return x.name + ' ' + (x.err ? 'no answer' : x.n); }).join(' · ') + ')' : ''; }
  function paintLiteInfo(d) {                                                           // top-left of the player: title, then where the stream comes from
    var c = d && d.chosen, sub = $('pSub'); if (!sub) return;
    sub.textContent = c ? [c.addon, c.res ? c.res + 'p' : '', sizeText(c.size), (c.tags || []).join(' ')].filter(Boolean).join(' · ') + (d.unverified ? ' · unchecked' : '') : '';
  }
  function liteAdvance(why) {                                                          // the stream that was playing did not work: skip it, try the next one in the ranked list
    var a = state.anime; if (!ED_LITE || !a || !state.src || !state.src.liteId) return false;
    state.liteSkip = (state.liteSkip || []).concat([state.src.liteId]);
    if (state.liteSkip.length > 6) return false;
    var at = video.currentTime > 5 ? video.currentTime : state.startAt || 0;
    toast('That source did not play (' + why + '): trying the next one'); play(a, state.ep, at, true); return true;
  }
  // ----- Sources sheet (Lite): every stream your add-ons found for this title, best first; OK plays the one you choose -----
  function openSources() {
    var l = state.liteList || []; if (!ED_LITE) return;
    if (!l.length) { toast('No sources listed yet' + litePerText()); return; }
    var s = $('srcSheet'); if (!s) { s = el('div', ''); s.id = 'srcSheet'; $('player').appendChild(s); }
    state.sheetOpen = true; state.sheetIdx = Math.max(0, l.map(function (x) { return x.id; }).indexOf(state.liteChosen && state.liteChosen.id));
    if (state.menuOpen) closeMenu();
    s.className = ''; paintSources();
  }
  function paintSources() {
    var l = state.liteList || [], s = $('srcSheet'), n = {}; l.forEach(function (x) { n[x.addon] = 1; });
    var h = '<div class="ssbox"><div class="sshead"><h3>Sources</h3><span>' + l.length + ' stream' + (l.length === 1 ? '' : 's') + ' from ' + Object.keys(n).length + ' add-on' + (Object.keys(n).length === 1 ? '' : 's') + '</span></div><div id="ssList">';
    l.forEach(function (x, i) {
      var cur = state.liteChosen && state.liteChosen.id === x.id, need = x.kind === 'torrent' && !debridCfg();
      h += '<div class="ssrow' + (i === state.sheetIdx ? ' sel' : '') + (cur ? ' cur' : '') + '" data-i="' + i + '"><div class="ssmain">' + esc(x.label) + '</div><div class="ssmeta">' +
        '<span class="ssa">' + esc(x.addon) + '</span>' + (x.res ? '<span class="ssq">' + x.res + 'p</span>' : '') + (x.size ? '<span>' + sizeText(x.size) + '</span>' : '') + (x.seeds ? '<span>' + ic('peers', 'Seeders') + ' ' + esc(x.seeds) + '</span>' : '') +
        (x.tags || []).map(function (t) { return '<span class="sst">' + esc(t) + '</span>'; }).join('') + (x.kind === 'torrent' ? '<span class="sst">' + (need ? 'torrent · needs debrid or P2P' : 'torrent') + '</span>' : '') + (cur ? '<span class="ssnow">Playing</span>' : '') + '</div></div>';
    });
    s.innerHTML = h + '</div><div class="sshint">Up / Down choose · OK play this one · Back close</div></div>';
    var sel = s.querySelector('.sel'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' });
    var rows = s.querySelectorAll('.ssrow'); for (var i = 0; i < rows.length; i++) rows[i].onclick = (function (k) { return function () { state.sheetIdx = k; chooseSource(); }; })(i);
  }
  function closeSources() { state.sheetOpen = false; var s = $('srcSheet'); if (s) s.className = 'hidden'; hud(); }
  function chooseSource() {
    var x = (state.liteList || [])[state.sheetIdx]; if (!x) return;
    state.liteOnly = x.id; state.liteSkip = []; closeSources();
    var a = state.anime, at = video.currentTime > 5 ? video.currentTime : 0; toast('Source: ' + x.addon + (x.res ? ' · ' + x.res + 'p' : '')); play(a, state.ep, at, true);
  }
  function sourcesKey(k) {
    var n = (state.liteList || []).length; if (!n) { closeSources(); return; }
    if (k === KEY.UP) state.sheetIdx = (state.sheetIdx + n - 1) % n; else if (k === KEY.DOWN) state.sheetIdx = (state.sheetIdx + 1) % n;
    else if (k === KEY.ENTER) { chooseSource(); return; } else return;
    paintSources();
  }
  function p2pOn() { return store.get('ea_p2p', true) !== false; }
  function p2pServer() { var u = (store.get('ea_p2psrv', '') || '').trim(); return u ? (/^https?:\/\//i.test(u) ? u : 'http://' + u).replace(/\/+$/, '') : ''; }
  function srcOpts() {
    if (ED_LITE) return [['best', 'Best source', 'asks all your add-ons, checks the best ones'], ['rand', 'Random add-on', 'a different one of your add-ons each time'], ['first', 'First in list', 'your first add-on']].concat(liteStreamList().map(function (x) { return ['u:' + x.url, x.name, 'only this add-on']; }));
    var base = isTv(state.anime) ? MOVIE_SOURCES.filter(function (o) { return o[0] !== 'archive'; }).map(function (o) { return o[0] === 'auto' ? ['auto', 'Auto (best)', 'Nebula first'] : o; }) : MOVIE_SOURCES.slice();
    var c = customSrc(); if (c) base.push(['custom', 'Custom: ' + c.name, 'your own player address']);
    if (hasExtra()) base.unshift(['addon', 'Your add-ons' + (debridCfg() ? ' + ' + debridName(debridCfg().p) : ''), 'plays in our own player · works on every TV']);
    return base.map(function (o) { return hasAds(o[0]) && adWarnOn() ? [o[0], o[1] + ' · Ads', 'may open popup ads' + (o[2] ? ' · ' + o[2] : '')] : o; });
  }
  var DROPS = {
    src: { btn: 'dSrcBtn', list: 'dSrcList', label: 'Server', opts: MOVIE_SOURCES, get: function () { return state.mvia; }, set: function (v) { state.mvia = v; store.set(playbackKey('ea_msrc'), v); } },
    q: { btn: 'dQBtn', list: 'dQList', label: 'Quality', opts: MOVIE_QUALITIES, get: function () { return String(state.mq); }, set: function (v) { state.mq = v; store.set(playbackKey('ea_mq'), v); } }
  };
  function optName(opts, v) { for (var i = 0; i < opts.length; i++) if (opts[i][0] === v) return opts[i][1]; return opts[0][1]; }
  function movieSrcName(v) { return optName(MOVIE_SOURCES, v); }
  function renderDrops() { DROPS.src.opts = srcOpts(); Object.keys(DROPS).forEach(function (k) { var d = DROPS[k]; $(d.btn).innerHTML = '<span>' + d.label + ': ' + esc(optName(d.opts, d.get())) + '</span>' + ic('down'); }); }
  function openDropKey() { var f = null; Object.keys(DROPS).forEach(function (k) { if ($(DROPS[k].list).className !== 'hidden') f = k; }); return f; }
  function anyDropOpen() { return openDropKey() !== null; }
  function closeDrops(refocus) {
    var k = openDropKey();
    Object.keys(DROPS).forEach(function (x) { $(DROPS[x].list).className = 'hidden'; });
    if (refocus && k) setFocus($(DROPS[k].btn));
  }
  function openDrop(k) {
    closeDrops(false);
    var d = DROPS[k], box = $(d.list), sel = null; box.innerHTML = '';
    d.opts.forEach(function (o) {
      var on = o[0] === d.get();
      var it = el('div', 'dsopt focusable' + (on ? ' on' : ''), '<span>' + esc(o[1]) + (on ? ' ' + ic('check', 'Selected') : '') + '</span><span class="hint2">' + esc(o[2]) + '</span>');
      it.__drop = k; it.__dropval = o[0]; if (on) sel = it; box.appendChild(it);
    });
    box.className = ''; setFocus(sel || box.firstChild);
  }
  function pickDrop(k, v) { DROPS[k].set(v); renderDrops(); closeDrops(false); setFocus($('dPlay')); toast(DROPS[k].label + ': ' + optName(DROPS[k].opts, v)); }
  // ----- Watch on phone: a QR code that opens this same title in the app's web version on the phone (same sources, same player) -----
  function phoneLink(a) {
    var o = {}, keep = ['id', 'kind', 'title', 'name', 'romaji', 'english', 'native', 'cover', 'year', 'format', 'episodes', 'imdb', 'tmdb', 'runtime', 'score'];
    keep.forEach(function (k) { var v = a[k]; if (v != null && v !== '' && (typeof v === 'number' || typeof v === 'string' && v.length < 220)) o[k] = v; });
    if (a.title && typeof a.title === 'object') o.title = a.title;
    var p = progOf(a); if (p) o._ep = p.ep;
    return apiBase() + '/?open=' + encodeURIComponent(JSON.stringify(o));
  }
  function phoneOpen(a) {
    var box = $('dPhoneBox');
    if (box.className !== 'hidden') { box.className = 'hidden'; return; }
    box.className = ''; var url = phoneLink(a);
    if (EA.qr) EA.qr($('dPhoneQr'), url);
    $('dPhoneTxt').innerHTML = '<b>Scan with your phone camera</b> to open <b>' + esc(tname(a)) + '</b> in the browser and watch it there (same sources and player as on the TV). Press the button again to hide the code.';
  }
  function phoneBoot() {                                                          // opened from that QR code: show the title's page
    var mm = /[?&]open=([^&#]+)/.exec(location.search); if (!mm) return;
    try { var a = JSON.parse(decodeURIComponent(mm[1])); if (!a || !a.id) return; delete a._ep;
      if (history.replaceState) history.replaceState(null, '', location.pathname);
      setTimeout(function () { openDetail(a); }, 600);
    } catch (e) { /* ignore a broken link */ }
  }
  // ----- Direct stream (Lite): play any HLS (.m3u8) or video address the viewer enters, or sends from the phone -----
  function directList() { var l = store.get('ea_direct', null); return Array.isArray(l) ? l.filter(function (x) { return x && /^https?:\/\/\S+$/i.test(x.url || ''); }) : []; }
  function renderDirect(focusIt) {
    var box = $('dirList'); box.innerHTML = '';
    directList().forEach(function (x, i) { var b = el('button', 'setr focusable', '<span>' + esc(x.name) + '</span><b>Play</b>'); b.__dplay = i; box.appendChild(b); var r = el('button', 'setr focusable dirdel', '<span>Remove ' + esc(x.name) + '</span><b>' + ic('trash') + '</b>'); r.__ddel = i; box.appendChild(r); });
    if (!box.firstChild) box.innerHTML = '<p class="hint">Saved streams appear here.</p>';
    if (focusIt !== false) setFocus($('dirUrl'));
  }
  function directSrc(u, ref) {                                                               // what the player gets for a typed-in address: the address itself, and the server relay as the second route
    var hls = /\.m3u8(\?|#|$)|m3u8/i.test(u), file = /\.(mp4|m4v|mkv|webm|mov|avi)(\?|#|$)/i.test(u), mixed = location.protocol === 'https:' && /^http:/i.test(u);
    var px = apiBase() + '/api?action=proxy&ref=' + encodeURIComponent(ref || '') + '&url=' + encodeURIComponent(u);
    return { url: mixed || ref ? px : u, proxyUrl: mixed || ref ? '' : px, type: hls ? 'hls' : file ? 'file' : 'auto', mp4: file, headers: {}, subtitles: [], quality: 'auto', matched: 'Direct stream', provider: 'direct' };
  }
  function directPlay(x) { play({ id: 'direct:' + x.url.slice(-40), kind: 'movie', title: x.name, direct: x.url }, 1, 0); }
  function directSave(go) {
    var u = $('dirUrl').value.trim(), n = $('dirName').value.trim();
    if (!/^https?:\/\/\S+$/i.test(u)) { toast('Enter the stream address (https://…/stream.m3u8)'); setFocus($('dirUrl')); return; }
    var x = { url: u, name: (n || hostOf(u)).slice(0, 60) }, l = directList().filter(function (y) { return y.url !== u; }); l.unshift(x); store.set('ea_direct', l.slice(0, 30));
    $('dirUrl').value = ''; $('dirName').value = ''; renderDirect(false);
    if (go) directPlay(x); else toast('Saved');
  }
  function directPhone() {
    clearInterval(state.dPoll); $('dirInfo').textContent = 'Getting a code…';
    api({ action: 'pair_start' }).then(function (p) {
      $('dirInfo').textContent = 'Scan the QR code (or open ' + p.url.replace(/^https?:\/\//, '') + ' and enter ' + p.code + '), choose “M3U link”, paste the stream address and send.';
      if (EA.qr) EA.qr($('dirQr'), p.url + '?code=' + p.code + '&kind=m3u');
      var until = Date.now() + p.expiresIn * 1000;
      state.dPoll = setInterval(function () {
        if (Date.now() > until || state.tab !== 'direct') { clearInterval(state.dPoll); return; }
        api({ action: 'pair_poll', code: p.code }).then(function (x) {
          if (x.status !== 'ok' || !x.playlist || !x.playlist.url) return;
          clearInterval(state.dPoll); $('dirQr').innerHTML = ''; $('dirInfo').textContent = 'Received.';
          $('dirUrl').value = x.playlist.url; $('dirName').value = x.playlist.name || ''; directSave(false);
        }).catch(function () {});
      }, 3000);
    }).catch(function (e) { $('dirInfo').textContent = e.message; });
  }
  function paintDetailButtons() {
    var a = state.anime, p = progOf(a), movie = isVid(a);
    $('dPlay').innerHTML = ic('play') + (isTv(a) ? (p ? 'Continue ' + epLabel(a, p.ep) + (p.time > 10 ? ' · ' + fmt(p.time) : '') : 'Play ' + epLabel(a, tvFirst(a)))
      : movie ? (p ? 'Resume' + (p.time > 10 ? ' · ' + fmt(p.time) : '') : 'Play Movie')
      : (p ? 'Continue EP ' + p.ep + (p.time > 10 ? ' · ' + fmt(p.time) : '') : alNextEp(a) > 1 ? 'Continue EP ' + alNextEp(a) + ' (AniList)' : 'Play EP 1'));
    if (state.historyEp && a.kind !== 'movie' && (!p || p.ep !== state.historyEp)) $('dPlay').innerHTML = ic('play') + 'Play ' + epLabel(a, state.historyEp);
    var listed = inList((state.detailSeries || [])[0] || a);
    $('dList').innerHTML = ic(listed ? 'check' : 'plus') + (listed ? 'In My List' : 'My List');
    $('dList').setAttribute('aria-pressed', String(listed));
    $('dPhone').innerHTML = ic('qr') + 'Watch on phone';
    var stb = $('dStatus'); if (stb) { var cs = statusOf(a); stb.style.display = cs && !isVid(a) ? '' : 'none'; stb.innerHTML = 'Status: ' + (ST_LABEL[cs] || ''); }
    $('dRemove').innerHTML = ic('trash') + 'Remove from Continue Watching';
    $('dRemove').style.display = p ? '' : 'none';
  }
  var airedCatalog = store.get('ea_aired_catalog', {}) || {}, episodeGuides = {};
  function primeAnimeEpisodes(a) {
    a.airedEpisodes = Math.max(Number(a.airedEpisodes) || 0, (airedCatalog[a.id] || {}).count || 0);
    if (a.next || (a.episodes && a.status !== 'RELEASING')) return;
    var raw = amGet(a.id), media;
    if (!raw) return;
    try { media = JSON.parse(raw); } catch (e) { return; }
    if (!media || +media.id !== +a.id) return;
    if (media.episodes > 0) a.episodes = media.episodes;
    if (media.nextAiringEpisode && media.nextAiringEpisode.episode > 0 && media.nextAiringEpisode.airingAt > 0)
      a.next = { ep: media.nextAiringEpisode.episode, at: media.nextAiringEpisode.airingAt };
  }
  function scheduledCount(a) {
    var ep = a.next && +a.next.ep, at = a.next && +a.next.at;
    return ep > 0 && at > 0 ? Math.max(0, ep - (at * 1000 > Date.now() ? 1 : 0)) : 0;
  }
  function rememberAired(a) {
    var count = Math.max(Number(a.airedEpisodes) || 0, scheduledCount(a));
    if (!count || a.status === 'NOT_YET_RELEASED') return;
    a.airedEpisodes = count;
    if (airedCatalog[a.id] && airedCatalog[a.id].count >= count) return;
    airedCatalog[a.id] = { count: count, at: Date.now() };
    var keys = Object.keys(airedCatalog);
    if (keys.length > 64) {
      keys.sort(function (x, y) { return airedCatalog[x].at - airedCatalog[y].at; });
      delete airedCatalog[keys[0]];
    }
    store.set('ea_aired_catalog', airedCatalog);
  }
  function animeEpisodeCount(a) {
    if (a.status === 'NOT_YET_RELEASED') return 0;
    var confirmed = Math.max(Number(a.airedEpisodes) || 0, scheduledCount(a));
    return Math.max(0, Math.floor(a.status === 'RELEASING' ? confirmed : a.status === 'FINISHED' ? Number(a.episodes) || confirmed : confirmed || Number(a.episodes) || 0));
  }
  function refreshEpisodeProjection(a) {
    rememberAired(a);
    if (state.anime !== a || state.view !== 'detail') return;
    var count = animeEpisodeCount(a);
    if (count === state.renderedEpisodeCount && (count || state.renderedGuidePending === state.episodeGuidePending)) return;
    if (count && state.pendingEpisode) {
      state.epRange = Math.floor((Math.max(1, Math.min(count, state.pendingEpisode)) - 1) / 50); state.pendingEpisode = 0;
    }
    if ($('dBrowseEpisodes') && !inEpisodeGuide()) return;
    var old = state.focusEl, ep = old && old.__ep, range = old && old.__range, season = old && old.__season;
    renderEpisodes();
    guideReady();
    if (old && document.body.contains(old)) return;
    var options = $('dEpisodes') || $('dScroll'), buttons = options.querySelectorAll('.focusable');
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      if ((ep && b.__ep === ep) || (range !== undefined && b.__range === range) || (season !== undefined && b.__season === season)) {
        setFocus(b, true); return;
      }
    }
  }
  function hydrateEpisodeGuide(a) {
    var id = Number(a.id);
    if (!(id > 0)) return;
    if (state.view === 'detail') state.episodeGuidePending = true;
    var entry = episodeGuides[id];
    if (!entry || entry.until < Date.now()) {
      var now = Math.floor(Date.now() / 1000);
      var query = 'query PopcornEpisodeGuide($id:Int,$now:Int){Media(id:$id,type:ANIME){description(asHtml:false) ' + AM_FIELDS +
        '} Page(perPage:1){airingSchedules(mediaId:$id,airingAt_lesser:$now,sort:TIME_DESC){mediaId episode airingAt}}}';
      entry = episodeGuides[id] = { until: Date.now() + 600000 };
      entry.promise = aniQuery(query, { id: id, now: now }).then(function (d) {
        if (!d.Media || +d.Media.id !== id) return null;
        var synopsis = cleanSynopsis(d.Media.description);
        delete d.Media.description;  // the source lookup sends this record in its URL; the synopsis belongs to the UI
        amPut(id, d.Media);
        var row = d.Page && d.Page.airingSchedules && d.Page.airingSchedules[0];
        return { media: d.Media, synopsis: synopsis, aired: row && +row.mediaId === id && row.airingAt > 0 && row.airingAt <= now ? +row.episode || 0 : 0 };
      }).catch(function () { entry.until = Date.now() + 30000; return null; });
      Object.keys(episodeGuides).forEach(function (k) { if (episodeGuides[k].until < Date.now()) delete episodeGuides[k]; });
    }
    entry.promise.then(function (result) {
      if (result) {
        var media = result.media, next = media.nextAiringEpisode;
        if (!cleanSynopsis(a.description) && result.synopsis) a.description = result.synopsis;
        if (media.status) a.status = media.status;
        if (media.episodes > 0) a.episodes = media.episodes;
        if (next && next.episode > 0 && next.airingAt > 0) a.next = { ep: next.episode, at: next.airingAt };
        a.airedEpisodes = Math.max(Number(a.airedEpisodes) || 0, result.aired);
        rememberAired(a);
      }
      if (state.anime !== a) return;
      if (state.view === 'player') { paintNextEpisode(); return; }
      if (state.view !== 'detail') return;
      state.episodeGuidePending = false; refreshDetailTags(a);
    });
  }
  function toggleDetailOptions(show, focus) {
    var panel = $('dOptions'), button = $('dOptionsButton');
    if (!panel || !button) return;
    panel.className = show ? '' : 'hidden'; button.setAttribute('aria-expanded', String(show));
    if (!focus) return;
    var controls = panel.querySelectorAll('.focusable');
    for (var i = 0; show && i < controls.length; i++) if (controls[i].offsetParent !== null) { setFocus(controls[i]); return; }
    setFocus(button);
    if (!show && $('dBrowseEpisodes')) $('dScroll').scrollTop = 0;
  }
  function detailRangeLabel(page, count, episodes) {
    var first = page * 50, last = Math.min(count - 1, first + 49);
    return 'Episodes ' + (episodes ? episodes[first].e + '–' + episodes[last].e : (first + 1) + '–' + (last + 1));
  }
  function detailSeasonLabel(season) {
    var prefix = 'Season ' + season.s, name = season.name || season.title;
    if (season.label) return season.label;
    return name && String(name).toLowerCase() !== prefix.toLowerCase() ? prefix + ' · ' + name : prefix;
  }
  function detailCountLabel(n, aired) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (aired ? ' aired' : n === 1 ? ' episode' : ' episodes');
  }
  function describedSeason(season) {
    var count = season.count, aired = season.aired;
    if (season.eps) {
      count = season.eps.length;
      var released = 0, dated = 0, now = Date.now();
      season.eps.forEach(function (episode) {
        var date = Date.parse(episode.aired);
        if (isFinite(date)) { dated++; if (date <= now) released++; }
      });
      if (dated === count && released < count) { count = released; aired = true; }
    }
    return detailSeasonLabel(season) + (count > 0 || aired ? ' · ' + detailCountLabel(count || 0, aired) : ' · Episode count pending');
  }
  function detailEpisodeTools(seasons, count, episodes) {
    var range = $('dRangeToggle'), season = $('dSeasonToggle'), options = $('dRanges');
    var part = (state.detailSeries && state.detailSeries.length ? state.detailPart : state.tvSeason) || 0, page = state.epRange || 0, pick = state.epPicker;
    var showSeasons = seasons && seasons.length > 1, showRanges = count > 50;
    function option(label, prop, value, selected) {
      var b = el('button', 'chip focusable' + (selected ? ' on' : ''), esc(label));
      b[prop] = value; b.setAttribute('aria-pressed', String(selected)); options.appendChild(b);
    }
    if (range) {
      range.className = 'btn focusable' + (showRanges ? '' : ' hidden') + (range === state.focusEl ? ' focused' : ''); range.setAttribute('aria-expanded', String(pick === 'range'));
      var confirmed = !isVid(state.anime) && state.anime.status === 'RELEASING' && (scheduledCount(state.anime) || state.anime.airedEpisodes);
      if (showRanges) {
        var rangeTitle = detailRangeLabel(page, count, episodes);
        if (!showSeasons) rangeTitle += ' of ' + detailCountLabel(count, confirmed);
        range.innerHTML = esc(rangeTitle) + ' ' + ic('down');
      }
      season.className = 'btn focusable' + (showSeasons ? '' : ' hidden') + (season === state.focusEl ? ' focused' : ''); season.setAttribute('aria-expanded', String(pick === 'season'));
      if (showSeasons) season.innerHTML = esc(describedSeason(seasons[part])) + ' ' + ic('down');
      var label = count ? detailCountLabel(count, confirmed) : '';
      if (seasons && seasons.length === 1 && count) label = describedSeason(seasons[0]);
      $('dEpisodeCount').textContent = showSeasons || showRanges ? '' : label;
      options.className = pick ? '' : 'hidden';
    }
    if (showSeasons && (pick === 'season' || !range)) seasons.forEach(function (s, i) { option(describedSeason(s), '__season', i, i === part); });
    if (showRanges && (pick === 'range' || !range)) for (var r = 0; r * 50 < count; r++) option(detailRangeLabel(r, count, episodes), '__range', r, r === page);
  }
  function detailPicker(kind) {
    state.epPicker = state.epPicker === kind ? '' : kind;
    renderEpisodes();
    setFocus(state.epPicker ? $('dRanges').querySelector('.on') || $('dRanges').firstChild : $(kind === 'range' ? 'dRangeToggle' : 'dSeasonToggle'));
  }
  function episodeHistory(a) {
    var watched = {}, key = keyOf(a);
    getHist().forEach(function (x) { if ((x.key || (x.anime && keyOf(x.anime))) === key) watched[x.ep] = true; });
    return watched;
  }
  function episodeArt(row, v) {
    var a = state.anime, thumb = v.thumbnail || v.still || '', runtime = v.runtime || v.duration;
    if (row.__art) {
      var img = row.__art.querySelector('img'), still = /^https?:\/\//i.test(thumb) ? thumb : '';
      if (!img || still && !img.__episodeStill && !img.naturalWidth) {
        if (!img) { img = el('img'); img.alt = ''; row.__art.appendChild(img); }
        img.__episodeStill = still;
        titleImage(img, a, [still].concat(window.PopcornArt.tileImages(a, true)), false);
      }
    }
    var detail = row.querySelector('small'), extras = [];
    if (runtime) extras.push(typeof runtime === 'number' ? runtime + ' min' : String(runtime));
    if (v.aired && /^\d{4}-\d\d-\d\d/.test(v.aired)) extras.push(String(v.aired).slice(0, 10));
    if (detail) detail.textContent = extras.length ? extras.join(' · ') : '';
    var overview = v.overview || v.description; if (overview) row.title = overview;
  }
  function episodeRow(a, code, v, p, watched) {
    var series = isTv(a), upcoming = v.aired && Date.parse(v.aired) > Date.now();
    var current = p && p.ep === code, marker = current ? (p.time > 0 ? 'Resume' : 'Up next') : watched[code] ? 'Played' : '';
    var b = el('button', 'ep' + (upcoming ? ' seen' : ' focusable') + (current ? ' cur' : ''));
    b.__ep = code; b.disabled = !!upcoming;
    var number = v.e, name = v.name || (series ? 'Episode ' + number : 'EP ' + number);
    if (series || a.cover || a.coverSm || a.banner || v.thumbnail || v.still) {
      b.__art = el('span', 'episode-art', '<span>E' + esc(number) + '</span>'); b.appendChild(b.__art);
    }
    b.appendChild(el('span', 'episode-body', '<b>' + esc(name) + '</b>' + (series ? '<small></small>' : '')));
    if (upcoming) marker = 'Upcoming';
    if (marker) b.appendChild(el('span', 'episode-indicator', marker === 'Played' ? ic('check', marker) : esc(marker)));
    if (current && p.dur) b.appendChild(el('span', 'pbar', '<i style="width:' + Math.max(0, Math.min(100, p.time / p.dur * 100)) + '%"></i>'));
    b.setAttribute('aria-label', (series ? epLabel(a, code) + ' · ' : '') + name + (marker ? ' · ' + marker : ''));
    if (b.__art) episodeArt(b, v);
    return b;
  }
  function renderEpisodes() {
    var a = state.anime, ranges = $('dRanges'), box = $('dEps');
    discardImages(box);
    ranges.innerHTML = ''; box.innerHTML = '';
    if ($('dBrowseEpisodes') && !inEpisodeGuide()) return;
    if (a.kind === 'movie') return;
    if (isTv(a)) { renderTvEpisodes(a, ranges, box); return; }
    var n = animeEpisodeCount(a), p = progOf(a), seen = episodeHistory(a);
    state.renderedEpisodeCount = n; state.renderedGuidePending = state.episodeGuidePending;
    state.epRange = Math.min(state.epRange, Math.max(0, Math.ceil(n / 50) - 1));
    var seasons = (state.detailSeries || []).map(function (part, index) {
      var item = index === state.detailPart ? a : part, actual = Math.max(scheduledCount(item), Number(item.airedEpisodes) || 0, (airedCatalog[item.id] || {}).count || 0);
      return { s: index + 1, label: window.PopcornAnimeSeries.seasonLabel(part, index),
        count: item.status === 'RELEASING' ? actual || null : animeEpisodeCount(item), aired: item.status === 'RELEASING' && actual > 0 };
    });
    detailEpisodeTools(seasons.length ? seasons : null, n);
    if (!n) { box.textContent = a.status === 'NOT_YET_RELEASED' ? 'Episodes have not aired yet.' : state.episodeGuidePending ? 'Loading the episode guide…' : 'Episode numbering is unavailable from the catalog.'; return; }
    var fragment = document.createDocumentFragment();
    for (var i = state.epRange * 50 + 1; i <= Math.min(n, (state.epRange + 1) * 50); i++) fragment.appendChild(episodeRow(a, i, { e: i }, p, seen));
    box.appendChild(fragment);
  }
  // ----- TV shows: seasons and episodes from Cinemeta -----
  state.tvMeta = {};
  function loadTvMeta(a) {
    var c = state.tvMeta[a.id]; if (c && c.seasons) return Promise.resolve(c); if (c && c.then) return c;
    var p = api({ action: 'tv_meta', id: a.id, tmdb: a.tmdb || '' }).then(function (m) { state.tvMeta[a.id] = m; return m; }, function (e) { delete state.tvMeta[a.id]; throw e; });
    state.tvMeta[a.id] = p; return p;
  }
  function tvSeasons(a) { var m = state.tvMeta[a.id]; return m && m.seasons ? m.seasons : null; }
  function tvFirst(a) { var ss = tvSeasons(a); return ss && ss[0] ? ss[0].s * 1000 + ss[0].eps[0].e : 1001; }
  function tvStep(a, ep, d) {                                        // next / previous episode code, 0 when there is none
    var ss = tvSeasons(a), list = [];
    if (!ss) return d > 0 ? ep + 1 : (tvE(ep) > 1 ? ep - 1 : 0);
    ss.forEach(function (x) { x.eps.forEach(function (v) { list.push(x.s * 1000 + v.e); }); });
    var i = list.indexOf(ep); if (i < 0) return d > 0 ? list[0] || 0 : 0;
    return list[i + d] || 0;
  }
  function nextPlayableEpisode(a, ep) {
    if (!a || a.direct || a.kind === 'movie' || a.format === 'MOVIE' || a.status === 'NOT_YET_RELEASED') return 0;
    var now = Date.now();
    if (isTv(a)) {
      var seasons = tvSeasons(a);
      if (!seasons) return 0;
      var found = false, next = 0;
      seasons.forEach(function (season) {
        season.eps.forEach(function (entry) {
          var code = season.s * 1000 + Number(entry.e);
          if (code === ep) found = true;
          if (code > ep && (!next || code < next) && !(Date.parse(entry.aired) > now)) next = code;
        });
      });
      return found ? next : 0;
    }
    var last = Number(a.episodes) || 0;
    if (a.next && a.next.ep && a.next.at) {
      var aired = a.next.ep - (a.next.at * 1000 > now ? 1 : 0);
      last = last ? Math.min(last, aired) : aired;
    } else if (a.status === 'RELEASING') last = Number(a.airedEpisodes) || 0;
    last = Math.max(last, Number(a.airedEpisodes) || 0);
    return ep > 0 && ep < last ? ep + 1 : 0;
  }
  function nextEpisodeTarget(a, ep) {
    var same = nextPlayableEpisode(a, ep);
    if (same) return { title: a, ep: same };
    if (!a || a.kind !== 'anime' || a.format !== 'TV' || a.status !== 'FINISHED' ||
        !a.episodes || ep !== Number(a.episodes) || !window.PopcornAnimeSeries) return null;
    var next = PopcornAnimeSeries.nextPart(a);
    if (!next || next.format !== 'TV' || next.status === 'NOT_YET_RELEASED') return null;
    var aired = Number(next.airedEpisodes) || scheduledCount(next);
    return aired >= 1 || (next.status === 'FINISHED' && Number(next.episodes) >= 1) ? { title: next, ep: 1 } : null;
  }
  function paintNextEpisode() {
    var next = document.querySelector('#phud [data-act="next"]');
    if (!next) return;
    var focused = hudAction();
    next.className = nextEpisodeTarget(state.anime, state.ep) ? 'pbtn' : 'pbtn hidden';
    if (focused) focusHudAction(focused === 'next' && hasCls(next, 'hidden') ? 'toggle' : focused);
  }
  var detailArtCache = [];
  function directTrailers(meta, title) {
    if (!meta || String(meta.imdb_id || meta.id || '') !== String(title.id) ||
        (window.PopcornArt && PopcornArt.matchesMetadata && !PopcornArt.matchesMetadata(title, meta))) return null;
    var files = (meta.trailerStreams || []).filter(function (t) {
      return t && typeof t.url === 'string' && /\.(?:mp4|webm|m3u8)(?:[?#]|$)/i.test(t.url);
    });
    return files.length ? { qualities: files } : null;
  }
  function stopTitlePreview(reason, scope) {
    if (window.PopcornPreview) PopcornPreview.stop(reason, scope);
  }
  function previewDetail(a) {
    state.previewDetailTitle = a;
    return startTitlePreview(a, 'detail', { historyEp: state.historyEp,
      onVerified: function (clip) { verifiedClip(a, clip); },
      onDone: function (_, reason) { if (reason === 'media error' && state.anime === a) forgetClip(); },
      current: function () {
      var pane = $('detail').getAttribute('data-detail-pane') || 'overview';
      return pane === 'overview' && state.view === 'detail' && state.anime === a && !state.trailerOn;
    } });
  }
  function startTitlePreview(a, scope, hooks) {
    if (!window.PopcornPreview || ED_LITE || LITE || !a || a.sports || a.metadataOnly) return false;
    function current() {
      var input = document.activeElement, profile = $('start');
      return hooks.current() && !(profile && !hasCls(profile, 'out')) && !(window.TVDrawer && TVDrawer.isOpen()) && !(input && /^(INPUT|TEXTAREA)$/.test(input.tagName)) && !state.liveOn && !state.trailerOn && state.view !== 'player' && !document.hidden &&
        !(window.AVP && AVP.active()) && (!video || video.paused || video.ended);
    }
    return PopcornPreview.start({ title: a, progress: progOf(a), scope: scope, historyEp: hooks.historyEp || 0,
      host: $(scope === 'home' ? 'heroPreview' : 'dPreview'), scrollRoot: $(scope === 'home' ? 'viewHome' : 'dScroll'),
      current: current, onPlaying: hooks.onPlaying, onVerified: hooks.onVerified, onDone: hooks.onDone,
      animeCount: animeEpisodeCount,
      seasons: function (show, signal) {
        var meta = state.tvMeta[show.id];
        return Promise.resolve(meta || api({ action: 'tv_meta', id: show.id, tmdb: show.tmdb || '' }, { once: true, signal: signal }))
          .then(function (m) { return m && m.seasons; });
      },
      source: function (title, ep, signal) {
        if (title.direct) return { url: title.direct, type: /\.m3u8(?:[?#]|$)/i.test(title.direct) ? 'hls' : 'mp4' };
        var movie = isVid(title), params = movie ? movieSourceParams(title, ep, 0) : sourceParams(title, ep);
        if (movie) { params.p2p = 0; if (!params.quality || +params.quality > 1080) params.quality = '1080'; }
        else {
          var known = amGet(title.id);
          if (known) params.am = known;
          // Reuse the existing exact AniList lookup from Details. A preview never needs its own metadata write.
          else if (amInflight[title.id]) return amInflight[title.id].then(function (am) {
            if ((signal && signal.aborted) || !current()) return null;
            if (am) params.am = am;
            return api(params, { once: true, hasAm: true, signal: signal });
          });
        }
        return api(params, { once: true, hasAm: true, signal: signal, headers: movie ? debridHdr() : null });
      },
      trailer: !isVid(a) ? null : function (signal) {
        if (!isVid(a) || !/^tt\d+$/.test(String(a.id))) return null;
        var known = detailArtCache.filter(function (entry) { return entry.id === a.id && entry.kind === a.kind; })[0];
        if (known) return known.ready.then(function () { return known.trailer; });
        return fetch('https://v3-cinemeta.strem.io/meta/' + (isTv(a) ? 'series/' : 'movie/') + encodeURIComponent(a.id) + '.json', { signal: signal || undefined })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { return d ? directTrailers(d.meta, a) : null; });
      }
    });
  }
  function enrichTitleMetadata(a) {
    if (!/^tt\d+$/.test(String(a.id)) || ED_LITE) return;
    var cached = detailArtCache.filter(function (entry) { return entry.id === a.id && entry.kind === a.kind; })[0];
    if (!cached) {
      cached = { id: a.id, kind: a.kind };
      cached.ready = window.PopcornArt.movieMeta(a).then(function (info) {
        var byCode = {};
        if (!info) return;
        cached.trailer = directTrailers(info, a);
        cached.info = { description: info.description, genres: info.genres, score: info.imdbRating, runtime: info.runtime, cast: info.cast, director: info.director };
        (info.videos || []).forEach(function (v) {
          if (v.season > 0 && v.number > 0) byCode[v.season * 1000 + v.number] = { thumbnail: v.thumbnail, runtime: v.runtime, overview: v.overview || v.description, aired: v.firstAired || v.released };
        });
        cached.items = byCode;
      }).catch(function () {});
      detailArtCache.unshift(cached); if (detailArtCache.length > 2) detailArtCache.pop();
    }
    cached.ready.then(function () {
      if (!cached.items || state.anime !== a || state.view !== 'detail') return;
      var info = cached.info;
      if (!cleanSynopsis(a.description) && info.description) a.description = cleanSynopsis(info.description);
      if ((!a.genres || !a.genres.length) && info.genres) { a.genres = info.genres; paintGenres(a); }
      if (!a.score && info.score) a.score = info.score;
      if (!a.runtime && info.runtime) a.runtime = info.runtime;
      if ((!a.cast || !a.cast.length) && info.cast) a.cast = info.cast;
      if (!a.director && info.director) a.director = info.director;
      paintTitleMetadata(a);
      if (EA.feed) EA.feed.refreshSimilar(a);
      var rows = $('dEps').children;
      for (var i = 0; i < rows.length; i++) if (cached.items[rows[i].__ep]) episodeArt(rows[i], cached.items[rows[i].__ep]);
    });
  }
  function renderTvEpisodes(a, ranges, box) {
    var ss = tvSeasons(a);
    if (!ss || !ss.length) { detailEpisodeTools(null, 0); box.textContent = ss ? 'No episodes listed yet.' : 'Loading episodes…'; return; }
    state.tvSeason = Math.min(state.tvSeason || 0, ss.length - 1);
    var season = ss[state.tvSeason], episodes = season.eps, count = episodes.length, p = progOf(a), seen = episodeHistory(a);
    state.epRange = Math.min(state.epRange, Math.max(0, Math.ceil(count / 50) - 1));
    detailEpisodeTools(ss, count, episodes);
    var cache = detailArtCache.filter(function (entry) { return entry.id === a.id; })[0], fragment = document.createDocumentFragment();
    episodes.slice(state.epRange * 50, state.epRange * 50 + 50).forEach(function (v) {
      var code = season.s * 1000 + Number(v.e), row = episodeRow(a, code, v, p, seen);
      if (cache && cache.items && cache.items[code]) episodeArt(row, cache.items[code]);
      fragment.appendChild(row);
    });
    box.appendChild(fragment);
  }
  function closeDetail() {
    stopTitlePreview('left details', 'detail'); forgetClip();
    if (detailTrail.length) {
      var previous = detailTrail.pop(); openDetail(previous.a, previous.historyEp, true, previous); return;
    }
    state.view = state.tab;
    syncSpotlight();
    $('detail').className = 'hidden';
    if (isHomeTab(state.tab)) renderContinue();
    if (state.tab === 'discover') renderLocalPicks();
    var f = state.returnFocus;
    if (state.tab === 'history' || state.tab === 'list') {
      var history = state.tab === 'history', grid = $(history ? 'histGrid' : 'listGrid');
      var index = Array.prototype.indexOf.call(grid.children, f), key = f && f.__anime && keyOf(f.__anime);
      if (history) renderHistory(); else renderList();
      var cards = grid.children;
      for (var i = 0; i < cards.length; i++) {
        if (keyOf(cards[i].__anime) === key && (!history || (f.__hist && f.__hist.ep === cards[i].__hist.ep))) {
          setFocus(cards[i]); return;
        }
      }
      setFocus(cards[Math.max(0, Math.min(index, cards.length - 1))] || (history ? $('clearHist') : $('listChips').firstChild)); return;
    }
    if (f && document.body.contains(f) && f.offsetParent !== null) setFocus(f);
    else setFocus(activeView().querySelector('.focusable') || $('tabs').querySelector('.active'));
  }
  function alNextEp(a) { var n = state.alProg[a.id]; return n ? Math.min(n + 1, a.episodes || n + 1) : 0; }
  function startFromDetail() {
    var a = state.anime, p = progOf(a), al = !p && !isVid(a) ? alNextEp(a) : 0;
    play(a, a.kind === 'movie' ? 1 : state.historyEp || (p ? p.ep : isTv(a) ? tvFirst(a) : al || 1));
  }

  // ======================= Player =======================
  var video = $('video');
  function hud(show) {
    if (state.view !== 'player') return;
    var h = $('phud'); clearTimeout(state.hudTimer);
    if (show === false) { h.className = 'fade'; $('player').className = 'idle'; $('player').removeAttribute('data-hud'); return; }
    h.className = ''; $('player').className = ''; $('player').setAttribute('data-hud', '1');
    state.hudTimer = setTimeout(function () {
      if (state.view !== 'player' || state.menuOpen || state.sheetOpen || state.oldEng || state.playFail) return;
      var paused = state.embed ? (hostTransport() && state.cin.paused) : video.paused;
      if (paused) return;
      // A timed Skip can still be accepted while its segment is playing.
      if (hudAction() !== 'skip') { state.hudIdx = -1; hudPaint(); }
      hud(false);
    }, 3500);
  }
  function pmsg(t, busy) { $('pMsg').textContent = t || ''; $('spinner').className = busy ? 'on' : ''; hud(); }
  function paintPlayBtn() {
    var button = document.querySelector('[data-act="toggle"]');
    var paused = state.embed ? state.cin.paused : video.paused;
    var provider = state.embed && !hostTransport();
    var name = provider ? 'Open provider controls' : (paused ? 'Play' : 'Pause'), glyph = button.querySelector('.transport-glyph');
    if (button.getAttribute('aria-label') === name && glyph && glyph.firstChild) return;
    if (!glyph) { glyph = el('span', 'transport-glyph'); button.appendChild(glyph); }
    glyph.innerHTML = ic(provider || paused ? 'play' : 'pause');
    button.setAttribute('aria-label', name);
  }
  function initPlayerIcons() {
    var staticIcons = document.querySelectorAll('[data-tv-icon]');
    for (var i = 0; i < staticIcons.length; i++) staticIcons[i].innerHTML = ic(staticIcons[i].getAttribute('data-tv-icon'));
    var map = { back: 'back', prev: 'prev', next: 'next', rew: 'rew', ff: 'ff', cc: 'cc', fs: 'fs', pip: 'pip',
      airplay: 'airplay', sources: 'layers', provider: 'link', menu: 'gear' };
    Object.keys(map).forEach(function (k) {
      var b = document.querySelector('[data-act="' + k + '"]');
      if (!b) return;
      if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', b.title || b.textContent);
      var text = hasCls(b, 'txt') ? b.textContent : '';
      b.innerHTML = ic(map[k]) + (text ? ' ' + esc(text) : '');
    });
    paintPlayBtn(); paintMute(); paintSpeed(); paintCC();
    var ap = document.querySelector('[data-act="airplay"]'); if (ap && window.WebKitPlaybackTargetAvailabilityEvent) ap.style.display = '';          // Safari / Mac: AirPlay
    if (!(document.pictureInPictureEnabled || video.webkitSetPresentationMode)) { var pb = document.querySelector('[data-act="pip"]'); if (pb) pb.style.display = 'none'; }
  }
  // D-pad control of the on-screen buttons: Down opens the row, Left / Right move, OK presses, Up or Back returns to seek mode
  function hudBtns() { var all = document.querySelectorAll('#skipBtn.show, #phud .pbtn'), out = [], i; for (i = 0; i < all.length; i++) if (all[i].offsetParent !== null) out.push(all[i]); return out; }
  function hudPaint() { var b = hudBtns(), i; for (i = 0; i < b.length; i++) b[i].className = b[i].className.replace(/\s*\bhf\b/g, '') + (i === state.hudIdx ? ' hf' : ''); }
  function hudAction() {
    var b = state.hudIdx >= 0 && hudBtns()[state.hudIdx];
    return b ? b.getAttribute('data-act') : '';
  }
  function focusHudAction(name) {
    var buttons = hudBtns();
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].getAttribute('data-act') === name) { state.hudIdx = i; hudPaint(); hud(); return; }
    }
  }
  function primaryUp() { focusHudAction(state.skipActive ? 'skip' : 'menu'); }
  function hudFocusEnter() {
    hud(); var b = hudBtns(), i; if (!b.length) return;
    if (!(state.hudIdx >= 0)) {
      var primary = 'toggle'; state.hudIdx = 0;
      for (i = 0; i < b.length; i++) if (b[i].getAttribute('data-act') === primary) state.hudIdx = i;
    }
    hudPaint();
  }
  function hudFocusLeave() { state.hudIdx = -1; hudPaint(); hud(); }
  function hudFocusKey(k) {
    var b = hudBtns(); if (!b.length) { state.hudIdx = -1; return false; }
    var cur = b[Math.min(state.hudIdx, b.length - 1)], act = cur.getAttribute('data-act');
    var upper = act === 'back' || act === 'menu' || act === 'next';
    function focusAct(name) {
      for (var i = 0; i < b.length; i++) if (b[i].getAttribute('data-act') === name) { state.hudIdx = i; break; }
    }
    if (isBackKey(k)) { state.lastBack = Date.now(); hudFocusLeave(); return true; }
    if (k === KEY.LEFT || k === KEY.RIGHT) {
      if (upper) {
        if (k === KEY.LEFT) focusAct(act === 'next' ? 'menu' : 'back');
        else focusAct(act === 'back' ? 'menu' : 'next');
      } else seek(k === KEY.LEFT ? -10 : 10);
    } else if (k === KEY.UP) {
      if (act === 'toggle' && state.skipActive) focusAct('skip'); else focusAct('menu');
    } else if (k === KEY.DOWN) {
      if (upper && state.skipActive) focusAct('skip'); else focusAct('toggle');
    } else if (k === KEY.ENTER) {
      playerAct(act);
      if (state.view !== 'player' || state.menuOpen || state.providerFocus) { state.hudIdx = -1; hudPaint(); return true; }
    } else return false;
    hudPaint(); hud(); return true;
  }
  function paintMute() {
    var b = document.querySelector('[data-act="mute"]'), muted = video.muted || video.volume === 0;
    if (b) { b.innerHTML = ic(muted ? 'mute' : 'vol'); b.setAttribute('aria-label', muted ? 'Unmute' : 'Mute'); }
  }
  function paintSpeed() { var b = document.querySelector('[data-act="speed"]'); if (b) b.innerHTML = (state.speed || 1) + '&times;'; }
  function volume(d) {                                                                            // wheel / keys: 5 % steps; unmutes
    try { video.muted = false; video.volume = Math.max(0, Math.min(1, Math.round((video.volume + d) * 100) / 100)); } catch (e) { return; }
    paintMute(); toast('Volume ' + Math.round(video.volume * 100) + '%'); hud();
  }
  function cycleSpeed(dir) { var i = Math.max(0, SPEEDS.indexOf(state.speed || 1)); state.speed = SPEEDS[(i + dir + SPEEDS.length) % SPEEDS.length]; try { video.playbackRate = state.speed; } catch (e) {} paintSpeed(); toast('Speed ' + state.speed + '×'); hud(); }
  function togglePip() {
    try {
      if (document.pictureInPictureElement && document.exitPictureInPicture) { document.exitPictureInPicture(); return; }
      if (video.requestPictureInPicture) { video.requestPictureInPicture().catch(function () { toast('Picture in picture is not available here'); }); return; }
      if (video.webkitSetPresentationMode) { video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture'); return; }
    } catch (e) { /* fall through */ }
    toast('Picture in picture is not available here');
  }
  function airplay() { try { if (video.webkitShowPlaybackTargetPicker) video.webkitShowPlaybackTargetPicker(); else toast('AirPlay is not available here'); } catch (e) { toast('AirPlay is not available here'); } }
  // Fullscreen on every browser (Safari on Mac needs the webkit names; some need the video itself)
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function leaveFS() { try { if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); } catch (e) { /* ignore */ } }
  function play(a, ep, startAt, keepVia, skip) {
    if (a && isVid(a) && a.metadataOnly) { toast('This title is listed, but no verified playback ID is available yet.'); return; }
    stopTitlePreview('main playback');
    var tk = ++state.token, movie = isVid(a); state.finishToken = 0;
    if (state.view !== 'player') state.beforePlayer = { view: state.view, focus: state.focusEl, title: state.anime };
    abortSources(); hideOldEng();                                                               // the previous lookup is not needed any more
    state.playFail = false; state.embeds = []; state.embedAttempts = 0; state.hudIdx = -1;
    state.menuOpen = false; $('pmenu').className = 'hidden'; $('player').removeAttribute('data-sub-preview');
    if (!keepVia) state.audioPref = store.get('ea_audio', 'sub');
    state.srcSkip = skip || [];                                                   // sources already tried for this episode
    if (!keepVia) { state.dubFailed = false; state.preRetried = false; state.oldTry = false; state.liteSkip = []; state.liteOnly = ''; }
    if (!keepVia && state.via && state.anime && state.anime.id !== a.id) state.via = 'auto';
    if (!state.skipSeen || !keepVia || !state.anime || keyOf(a) !== keyOf(state.anime) || ep !== state.ep) {
      state.skipSeen = {}; state.autoSkipped = {};
    }
    cancelSkipLookup(); state.skipFallback = {}; state.skipMal = a.mal || 0;
    state.anime = a; state.ep = ep; state.view = 'player'; state.skip = {}; state.skipActive = null; syncSpotlight(); hideEmbed();
    if (state.os.key !== osKey()) state.os = newOs(osKey());
    $('player').className = ''; $('player').setAttribute('data-kind', movie ? a.kind : 'anime');
    $('skipBtn').className = 'skipbtn hidden';
    if ($('pSub')) $('pSub').textContent = '';
    $('pTitle').textContent = a.kind === 'movie' ? tname(a) : isTv(a) ? tname(a) + ' — ' + epLabel(a, ep) : a.title + ' — Episode ' + ep;
    $('pTitle').dir = 'auto';
    if (!movie && !keepVia && a.status === 'RELEASING') {
      primeAnimeEpisodes(a);
      if (!a.next && !a.airedEpisodes) hydrateEpisodeGuide(a);
    }
    paintNextEpisode();
    if (isTv(a)) loadTvMeta(a).then(function () { if (tk === state.token) paintNextEpisode(); }).catch(function () {});
    stopVideo(); state.src = null; state.pPlay = null;
    focusPlayback();
    var pr = progOf(a);
    if (startAt == null) startAt = pr && pr.ep === ep ? pr.time : 0;
    state.embedResume = state.startAt = startAt || 0;
    if (!keepVia && !a.direct) { addHist(a, ep); autoStatus(a, ep, false); }
    if (window.AVP && AVP.prefer) AVP.prefer(!!a.direct);                                  // a typed-in address: the Samsung player first (it has no cross-origin limits and plays HLS, TS, MP4, MKV)
    $('player').setAttribute('data-direct', a.direct ? '1' : '');
    if (a.direct) { state.liteList = []; state.liteChosen = null; if ($('pSub')) $('pSub').textContent = 'Direct stream'; pmsg('Opening the stream…', true); startVideo(directSrc(a.direct, a.directRef), startAt || 0, tk); return; }
    pmsg(movie ? 'Finding a stream…' : state.srcSkip.length ? 'Trying more sources… (' + state.srcSkip.length + ' checked)' : 'Finding an English-subbed stream…', true);
    state.srcCtl = !movie && window.AbortController ? new AbortController() : null;                  // Tizen 4 has no AbortController: stale answers are ignored instead
    var usedPre = false;
    if (ED_LITE && !movie) { pmsg('Not available in AniUltimatium Lite.   Back: leave', false); return; }
    var lp = ED_LITE ? litePick() : null;
    if (ED_LITE && !lp) { pmsg('None of your add-ons gives streams yet.   Settings → Extra sources → Add-ons: add one such as Torrentio or MediaFusion, or sign in to Stremio from your phone.   Back: leave', false); return; }
    if (lp && lp.url) toast('Source: ' + lp.name);
    var lonly = state.liteOnly || ''; state.liteOnly = '';
    var req = ED_LITE ? api(ext({ action: 'lite_sources', id: a.id, quality: state.mq !== 'auto' ? state.mq : '', addons: addonsParam(), names: addonNamesParam(), pick: lp.url, strict: String(state.mvia || '').indexOf('u:') === 0 ? 1 : 0, skip: (state.liteSkip || []).join(','), only: lonly, p2p: p2pOn() ? 1 : 0 }, isTv(a) ? { type: 'series', s: tvS(ep), e: tvE(ep) } : {}), { headers: debridHdr() })
      : movie ? requestMovieSources(a, ep, startAt, tk)
      : (function () { var pre = takePrefetch(a, ep); if (pre) { usedPre = true; return pre; } return api({ action: 'sources', via: state.via || 'auto', audio: state.audioPref === 'dub' ? 'dub' : '', id: a.id, title: a.title, alt: a.titleRomaji || '', syn: (a.synonyms || []).join('|'), ep: ep, skip: state.srcSkip.join(','), order: titleOrder(a) }, { signal: state.srcCtl && state.srcCtl.signal }); })();
    req.then(function (d) {
      if (tk !== state.token) return;
      if (!movie && d.trace) iq.recordTrace(d.trace);                             // which sources answered / failed / timed out, as seen by the backend
      if (usedPre) d.pre = true;
      if (movie && d.addonError && state.mvia === 'addon') toast('Add-on: ' + d.addonError);
      if (ED_LITE) { state.liteList = d.list || []; state.liteChosen = d.chosen || null; state.litePer = d.perAddon || []; paintLiteInfo(d);
        if (d.unverified) toast('Could not check this source from the server: trying it on the TV'); }
      if (movie && d.mode === 'p2p' && d.torrents && d.torrents.length) {             // P2P: torrent-only title, played through the viewer's own streaming server (Stremio service), never ours
        var srv = p2pServer();
        if (!srv) throw new Error('This title is only shared peer-to-peer. Add a debrid service, or a P2P streaming server (the Stremio service on your computer, e.g. http://192.168.1.20:11470) in Settings → Extra sources');
        var t0 = d.torrents[0]; d = { url: srv + '/' + t0.infoHash + '/' + (t0.fileIdx >= 0 ? t0.fileIdx : 0), mp4: true, headers: {}, subtitles: d.subtitles || [], quality: t0.q ? t0.q + 'p' : 'P2P', matched: 'P2P: ' + (t0.name || 'torrent'), provider: 'p2p' };
      }
      if (movie && d.mode === 'embed' && d.embeds && d.embeds.length) {
        var elist = embedOrder(d.embeds);
        if (state.mvia === 'custom') elist = customEmbeds(d, a, ep).concat(elist);
        else if (state.mvia === 'auto') elist = elist.concat(customEmbeds(d, a, ep));
        elist = PopcornStreamHealth.distinctEmbeds(elist);
        if (state.mvia === 'auto') elist = PopcornStreamHealth.preferServer(elist, titleServer(a));
        if (!elist.length) { showPlayFail('no available embed for this title', startAt); return; }
        state.embeds = elist; state.embedIdx = 0;
        if (OLD_ENGINE && !state.oldTry) { showOldEng(false); return; }          // this TV cannot run the hosted players: say so instead of hanging on "fetching media"
        startEmbed(elist[0].url, elist[0].key === 'custom' ? elist[0].name : null); mergeSkipTimes(d.skip, tk); return;
      }
      if (movie && d.embeds && d.embeds.length) state.embeds = embedOrder(d.embeds);
      if (!d.url) throw new Error(d.error || 'No stream found');
      if (PopcornStreamHealth.providerNotice(d)) {
        if (!movie) {
          state.src = d;
          iq.recordPlay(d.key, false);
          if (nextSource()) return;
        }
        throw new Error('The provider is temporarily rate-limited');
      }
      if (!movie && !state.skipMal) {
        // A saved card can omit MAL even when its exact AniList source record is already cached.
        try { var media = JSON.parse(amGet(a.id) || 'null'); if (media && Number(media.id) === Number(a.id)) state.skipMal = media.idMal || 0; } catch (ignore) {}
      }
      startVideo(d, startAt, tk);
      mergeSkipTimes(d.skip, tk);
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      if (tk === state.token && !movie && e.data && e.data.trace) iq.recordTrace(e.data.trace);
      if (tk === state.token && !movie && e.nojson && e.status >= 500 && state.srcSkip.length < 3) {   // the backend call died without an answer (e.g. Cloudflare CPU limit): drop the lead source and ask again
        var lead = iqOrder().split(',').filter(function (k) { return state.srcSkip.indexOf(k) < 0; })[0];
        if (lead && (!state.via || state.via === 'auto')) { iq.recordTrace([{ k: lead, ok: false, ms: 0, kind: 'fail' }]); return play(a, ep, startAt, true, state.srcSkip.concat([lead])); }
      }
      if (tk === state.token && !movie && e.data && e.data.retry && e.data.skip && state.srcSkip.length < 12) {   // server ran out of its per-call budget: continue with the remaining sources
        return play(a, ep, startAt, true, String(e.data.skip).split(','));
      }
      if (tk === state.token && !movie && state.audioPref === 'dub' && !state.dubFailed) {   // no English dub here: fall back to Japanese audio
        state.dubFailed = true; state.audioPref = 'sub'; toast('No English dub for this episode — using Japanese audio');
        return play(a, ep, startAt, true);
      }
      if (ED_LITE && e && e.data && e.data.perAddon) state.litePer = e.data.perAddon;
      if (tk === state.token) { state.playFail = true; state.failAt = startAt || 0; pmsg('Could not start playback: ' + e.message + (ED_LITE ? litePerText() : '') + '.   OK to retry · select the gear for settings · Back to leave', false); }
    });
  }
  // ---- Old TV engines (Tizen 4/5/5.5/6): the hosted movie/TV players are written for 2020+ browsers and do not run there ----
  function showOldEng(failed) {
    pmsg('', false);
    var b = $('oldEng'), has = hasExtra(), tz = CHROME_V >= 76 ? '6' : CHROME_V >= 69 ? '5.5' : CHROME_V >= 63 ? '5' : '4';
    b.innerHTML = '<h3>' + (failed ? 'The player did not start on this TV' : 'This TV\'s browser is too old for these players') + '</h3>' +
      '<p>The hosted movie and TV players need a 2020 or newer browser. This TV has Chromium ' + (CHROME_V || '56') + ' (Tizen ' + tz + '), which cannot run them.</p>' +
      '<p>' + (has ? 'Your extra sources had no stream for this title.' : 'You can still watch here: add a <b>Stremio / Nuvio add-on</b> address below (or a debrid service in Settings → Extra sources). It gives us a plain video file that plays in our own player, which this TV can run.') + '</p>' +
      '<input id="oeUrl" class="focusable" type="text" placeholder="https://your-addon.example/manifest.json" value="" autocomplete="off" spellcheck="false">' +
      '<div class="setrow"><button id="oeSave" class="btn primary focusable">Save add-on and play</button><button id="oeTry" class="btn focusable">' + (failed ? 'Try the next player' : 'Try the player anyway') + '</button></div>' +
      '<p class="hint">Up / Down to move · OK to type or press · Back to return. Public-domain films and all anime play normally.</p>';
    b.className = ''; state.oldEng = { failed: failed }; setFocus($('oeUrl'));
  }
  function hideOldEng() { $('oldEng').className = 'hidden'; state.oldEng = null; }
  function oldEngGo(useAddon) {
    var failed = state.oldEng && state.oldEng.failed;
    if (useAddon) {
      var u = $('oeUrl').value.trim();
      if (!/^(https?|stremio):\/\/\S+$/i.test(u)) { toast('Enter the add-on address first (it starts with https://)'); setFocus($('oeUrl')); return; }
      addAddon(u, hostOf(u)); state.mvia = 'addon'; store.set(playbackKey('ea_msrc'), 'addon'); hideOldEng(); play(state.anime, state.ep, 0, true); return;
    }
    var list = state.embeds || [], i = failed ? (state.embedIdx || 0) + 1 : (state.embedIdx || 0);
    hideOldEng();
    if (!list[i]) { pmsg('None of the players started on this TV. Press Back to return.', false); return; }
    state.embedIdx = i; state.oldTry = true; startEmbed(list[i].url);
  }
  function oldEngKey(e) {
    var k = e.keyCode, ids = ['oeUrl', 'oeSave', 'oeTry'], cur = state.focusEl ? ids.indexOf(state.focusEl.id) : -1;
    if (isBackKey(k) || k === KEY.STOP) { e.preventDefault(); state.lastBack = Date.now(); hideOldEng(); closePlayer(); return; }
    if (k === KEY.UP || k === KEY.DOWN) { e.preventDefault(); setFocus($(ids[Math.max(0, Math.min(2, (cur < 0 ? 0 : cur) + (k === KEY.DOWN ? 1 : -1)))])); return; }
    if (cur === 0) { if (k === KEY.ENTER && !(document.activeElement && document.activeElement.tagName === 'INPUT')) { e.preventDefault(); $('oeUrl').focus(); } return; }   // OK opens the TV keyboard; while typing, keys go to it
    if (k === KEY.ENTER) { e.preventDefault(); if (cur === 1) oldEngGo(true); else oldEngGo(false); }
  }
  // Hosted embed player (iframe). Used for movies when no direct file exists; Back always exits.
  var EMBED_NAMES = [[/vidfast/, 'VidFast'], [/vidcore/, 'VidCore'], [/videasy/, 'Videasy'], [/cinesrc/, 'CineSrc'], [/vidlink/, 'VidLink'], [/2embed/, '2Embed'], [/multiembed|streamingnow/, 'SuperEmbed'],
                     [/vidsrc\.mov/, 'VidSrc.mov'], [/bingeapi/, 'BingeAPI'], [/^akwam\.ss$/, 'Akwam'], [/vidzee/, 'VidZee'], [/vidrock/, 'VidRock'], [/111movies/, '111Movies'], [/cinemaos/, 'CinemaOS'], [/nontongo/, 'NontonGo'], [/rivestream/, 'Rive'], [/vidsrc\.su/, 'VidSrc.su'], [/embed\.su/, 'Embed.su'], [/moviesapi\.club/, 'MoviesAPI']];
  function embedNameOf(url) { var host = hostOf(url); for (var i = 0; i < EMBED_NAMES.length; i++) if (EMBED_NAMES[i][0].test(host)) return EMBED_NAMES[i][1]; return 'Hosted player'; }
  function hostedFailure(reason, requested) {
    titleServerFailed();
    // A picked server that fails falls back to the remaining ones instead of stopping.
    var next = (requested || (state.embedAttempts || 0) < 6) && state.embeds[(state.embedIdx || 0) + 1];
    var at = state.cin && state.cin.t > 1 ? state.cin.t : state.embedResume || 0;
    if (next) {
      state.embedResume = at;
      state.embedIdx++;
      toast(srvName(state.embedName) + ' did not play. Trying ' + srvName(next.name));
      startEmbed(next.url, next.key === 'custom' ? next.name : null);
    } else {
      hideEmbed();
      showPlayFail(reason, at);
    }
  }
  function armHostedStartup(f, tk, delay) {
    clearTimeout(state.embedDog);
    state.embedDog = setTimeout(function () {
      if (tk !== state.token || !state.embed || $('embedFrame') !== f || state.embedMoved || state.embedPausedByUser) return;
      // A loaded opaque iframe might be playing normally. Silence is a failure
      // signal only for known telemetry providers; explicit internal errors count even while focused.
      if (!state.embedRetrying && (state.providerFocus || (state.embedLoaded && !state.embedExpected && !state.embedHeard))) return;
      if (OLD_ENGINE) { hideEmbed(); showOldEng(true); }
      else hostedFailure('the provider did not start playback');
    }, delay);
  }
  // Keep external players inside the sandbox. A provider that refuses it does not get elevated permissions.
  function startEmbed(url, customName) {
    hideSkip(); state.skip = {}; state.finishToken = state.token;
    state.embedAttempts = (state.embedAttempts || 0) + 1;
    var dest;
    try {
      dest = new URL(url);
      if (dest.protocol !== 'https:' || dest.username || dest.password || dest.port ||
          dest.origin === location.origin || dest.origin === new URL(apiBase(), location.href).origin) throw new Error('unsafe player address');
    } catch (e) { hostedFailure('the player address is not allowed'); return; }
    url = dest.href;
    var choice = state.embeds[state.embedIdx || 0];
    var clickToPlay = choice && choice.clickToPlay && choice.url === url && dest.hostname === 'akwam.ss' && /^\/watch\/\d+\/\d+\//.test(dest.pathname);
    stopVideo();
    state.mclock = null; state.embed = true; state.embedKind = !customName && dest.hostname === 'bingeapi.st' ? 'binge' : !customName && dest.hostname === 'cinesrc.st' ? 'cinesrc' : 'vidcore';   // generic transport is accepted only from this frame's registered origin
    state.embedName = customName || embedNameOf(url);
    if ($('pSub')) $('pSub').textContent = 'Server: ' + srvName(state.embedName);
    state.cin = { t: 0, d: 0, paused: true, stamp: performance.now(), live: false };
    state.vcNoCmd = false; state.vcChk = null; state.embedHeard = false; state.providerFocus = false;
    state.embedRetrying = false; state.embedLoaded = false;
    state.embedStarted = performance.now(); state.embedRemembered = false;
    state.embedExpected = !customName && /^(?:cinesrc\.st|vidfast\.vc|vidcore\.io|player\.videasy\.to|bingeapi\.st)$/.test(dest.hostname);
    state.playFail = false; state.embedOrigin = dest.origin; state.src = null; state.pPlay = null;
    $('player').removeAttribute('data-provider-focus'); focusPlayback();
    // A new WindowProxy lets us reject late 'ended' messages from the previous provider or episode.
    var oldFrame = $('embedFrame'), f = oldFrame.cloneNode(false);
    f.removeAttribute('src'); oldFrame.parentNode.replaceChild(f, oldFrame);
    f.className = 'show';

    pmsg('Opening player…', true);
    f.onload = function () {
      if (!state.embed || $('embedFrame') !== f) return;
      state.embedLoaded = true;
      if (state.providerFocus) return;
      focusPlayback(); pmsg('', false);
      if (clickToPlay) toast('Akwam · Select Play for the provider controls');
    };
    f.onerror = function () {
      if (!state.embed || $('embedFrame') !== f || f.getAttribute('src') !== url) return;
      hostedFailure('the provider could not open');
    };
    f.src = url;
    $('player').setAttribute('data-embed', '1');
    paintHostedControls();
    clearInterval(state.ebarTick); state.ebarTick = setInterval(paintHostedControls, 500);
    clearInterval(state.vcPoll); if (state.embedKind === 'vidcore') state.vcPoll = setInterval(function () { cinSend('getStatus'); }, 2000);
    setTimeout(function () { if (state.embed && $('embedFrame') === f) pmsg('', false); }, 6000);
    clearInterval(state.embedMoveIv);
    state.embedMoved = false; state.embedPausedByUser = false; state.embedLastT = null;
    state.embedMoveIv = setInterval(function () {
      var t = state.cin ? +state.cin.t || 0 : 0;
      if (state.embedLastT !== null && t > state.embedLastT + 0.5) state.embedMoved = true;
      state.embedLastT = t;
      titleServerPlaying();
    }, 1000);
    armHostedStartup(f, state.token, clickToPlay ? 45000 : state.embedKind === 'binge' ? 26000 : 15000);
    startSubLoop();                                  // OpenSubtitles overlay, locked to the player clock
    subSetStream([]);
    osFetchList();
  }
  function hideEmbed() {
    state.mclock = null; state.embed = false; state.embedKind = null; $('player').removeAttribute('data-embed');
    $('embedSubs').textContent = ''; state.providerFocus = false; state.vcChk = null;
    $('player').removeAttribute('data-provider-focus'); $('player').removeAttribute('data-host-controls');
    clearInterval(state.ebarTick); clearInterval(state.vcPoll); clearTimeout(state.embedDog); clearInterval(state.embedMoveIv);
    var f = $('embedFrame');
    f.onload = f.onerror = null;
    if (f.className !== '') { f.className = ''; f.removeAttribute('src'); }
  }
  function clearTracks() {
    while (video.firstChild) video.removeChild(video.firstChild);
    state.trackUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    state.trackUrls = [];
  }
  // Start at the best quality the connection can sustain (hls.js default starts low)
  function newHls() {
    var h = new Hls({ maxBufferLength: 45, maxMaxBufferLength: 90, backBufferLength: 60, abrEwmaDefaultEstimate: 10000000, startLevel: -1, capLevelToPlayerSize: false,
                      manifestLoadingMaxRetry: 4, levelLoadingMaxRetry: 4, fragLoadingMaxRetry: 6, fragLoadingRetryDelay: 600 });
    h.on(Hls.Events.MANIFEST_PARSED, function () { applyQualityPref(); setQualityLabel(); });
    h.on(Hls.Events.AUDIO_TRACKS_UPDATED, function () { var i = isVid(state.anime) ? -1 : hlsAudio(state.audioPref === 'dub' ? 'dub' : 'sub'); if (i >= 0 && h.audioTrack !== i) h.audioTrack = i; if (state.menuOpen) renderMenu(); });
    h.on(Hls.Events.LEVEL_SWITCHED, function () { setQualityLabel(); });
    return h;
  }
  // saved choice: 'auto' or a height (e.g. 1080). Locks to the best level <= that height.
  function applyQualityPref() {
    var movie = isVid(state.anime);
    var pref = movie ? store.get(playbackKey('ea_mq'), 'auto') : store.get(playbackKey('ea_q'), 'auto'), h = state.hls;
    if (pref !== 'auto') pref = parseInt(pref, 10) || 'auto';
    if (!h || !h.levels || pref === 'auto') return;
    var best = -1, bh = 0;
    h.levels.forEach(function (l, i) { if (l.height <= pref && l.height >= bh) { bh = l.height; best = i; } });
    if (best < 0) best = 0;
    h.currentLevel = best;
  }
  function qualityOptions() {
    var h = state.hls, d = state.src, out = [];
    if (h && h.levels && h.levels.length) {
      out.push({ label: 'Auto', pref: 'auto', apply: function () { h.currentLevel = -1; } });
      h.levels.map(function (l, i) { return { i: i, h: l.height, bw: l.bitrate }; })
        .sort(function (a, b) { return b.h - a.h || b.bw - a.bw; })
        .filter(function (x, k, arr) { return !k || arr[k - 1].h !== x.h; })
        .forEach(function (x) { out.push({ label: x.h + 'p', pref: x.h, apply: function () { h.currentLevel = x.i; } }); });
    } else if (d && d.qualities && d.qualities.length > 1) {
      d.qualities.forEach(function (q, i) {
        out.push({ label: q.label, pref: parseInt(q.label, 10) || 'auto', apply: function () {
          state.qIdx = i; var at = video.currentTime; video.src = q.url;
          var sv = store.get('ea_vol', null); if (sv) { try { video.volume = sv.v; video.muted = !!sv.m; } catch (e) {} }
    try { video.playbackRate = state.speed || 1; } catch (e) {}
    video.onloadedmetadata = function () { if (at > 1) video.currentTime = at; };
          var pr = video.play(); if (pr && pr.catch) pr.catch(function () {});
        } });
      });
    }
    return out;
  }
  function curQualityIndex(opts) {
    var h = state.hls;
    if (h && h.levels && h.levels.length) {
      // hls.js: currentLevel = the level PLAYING now (changes only after the next fragment), loadLevel = the level asked for.
      // Reading currentLevel made the row lag one press behind, so Left/Right seemed stuck on the same quality.
      if (h.autoLevelEnabled) return 0;
      var lv = h.levels[h.loadLevel >= 0 ? h.loadLevel : h.currentLevel];
      for (var i = 1; i < opts.length; i++) if (lv && opts[i].label === lv.height + 'p') return i;
      return 0;
    }
    return state.qIdx || 0;
  }
  function setQualityLabel() {
    if (state.menuOpen && state.menuPage === 'advanced') renderMenu();
  }
  // ======================= Subtitles (OpenSubtitles) & CineSrc control =======================
  function parseVtt(text) {
    var cues = [], source = String(text || '').replace(/^\uFEFF/, '');
    if (!source || source.length > 8 * 1024 * 1024) return cues;
    source = source.replace(/\r/g, '');
    function tm(x) { var m = x.trim().match(/^(?:(\d+):)?(\d+):(\d+)[.,](\d+)/); return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+('0.' + m[4])) : NaN; }
    if (/^\s*\[Events\]\s*$/im.test(source)) {
      var lines = source.split('\n'), inEvents = false, columns = null, seen = Object.create(null);
      for (var j = 0; j < lines.length && cues.length < 24000; j++) {
        var line = lines[j].trim();
        if (line.charAt(0) === '[') { inEvents = /^\[events\]$/i.test(line); continue; }
        if (!inEvents) continue;
        if (/^format:/i.test(line)) {
          columns = line.slice(7).toLowerCase().split(',').map(function (v) { return v.trim(); });
          continue;
        }
        if (!/^dialogue:/i.test(line)) continue;
        var fields = columns || ['layer','start','end','style','name','marginl','marginr','marginv','effect','text'];
        var ti = fields.indexOf('text'), si = fields.indexOf('start'), ei = fields.indexOf('end'), sty = fields.indexOf('style');
        if (ti < 0 || si < 0 || ei < 0) continue;
        var parts = line.slice(9).split(','), extra = parts.length - fields.length;
        if (extra < 0) continue;
        if (extra) parts.splice(ti, extra + 1, parts.slice(ti, ti + extra + 1).join(','));
        var start = tm(parts[si]), end = tm(parts[ei]);
        if (!(end > start)) continue;
        var drawing = false, plain = '';
        parts[ti].split(/(\{[^}]*\})/).forEach(function (part) {
          if (part.charAt(0) === '{') {
            part.replace(/\\p(\d+)/gi, function (_, mode) { drawing = Number(mode) > 0; return ''; });
          } else if (!drawing) plain += part;
        });
        plain = plain.replace(/\\[Nn]/g, '\n').replace(/\\h/g, ' ').replace(/<[^>]+>/g, '').trim();
        if (!plain) continue;
        var aux = sty >= 0 && /(?:^|[^a-z])(?:op\d*|ed\d*|opening|ending|karaoke|signs?|sings?|credits?|titles?|logo|romaji|typeset)(?:$|[^a-z])/i.test(parts[sty]);
        var key = start + '|' + end + '|' + plain;
        if (seen[key]) { if (!aux) seen[key].aux = false; continue; }
        var cue = { s: start, e: end, text: plain, aux: !!aux };
        seen[key] = cue; cues.push(cue);
      }
      return cues.sort(function (a, b) { return a.s - b.s || a.e - b.e; });
    }
    var blocks = source.split(/\n[ \t]*\n+/);
    blocks.forEach(function (b) {
      var lines = b.split('\n'), i = 0;
      while (i < lines.length && lines[i].indexOf('-->') < 0) i++;
      if (i >= lines.length) return;
      var t = lines[i].split('-->');
      var txt = lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').trim();
      var start = tm(t[0]), end = tm(t[1]);
      if (txt && end > start) cues.push({ s: start, e: end, text: txt });
    });
    cues.sort(function (a, b) { return a.s - b.s; });
    return cues;
  }
  function vttTime(x) { x = Math.max(0, x); var h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), sec = x % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec.toFixed(3); }
  function cuesToVtt(cues, off) { return 'WEBVTT\n\n' + cues.map(function (c, i) { return (i + 1) + '\n' + vttTime(c.s + off) + ' --> ' + vttTime(c.e + off) + '\n' + c.text; }).join('\n\n') + '\n'; }
  // Every player shares the stream's subtitle tracks and the available OpenSubtitles files.
  // They are drawn by our own overlay, locked to the real playback clock (video.currentTime, or CineSrc's clock) — no native <track>
  // (which is what made subtitles unreliable), so sync is exact and works the same on TV, laptop and embeds.
  var LANG_NAMES = { en: 'English', ja: 'Japanese', ml: 'Malayalam', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', kn: 'Kannada', bn: 'Bengali', es: 'Spanish', pt: 'Portuguese', fr: 'French', de: 'German', ar: 'Arabic',
                     it: 'Italian', id: 'Indonesian', ru: 'Russian', ko: 'Korean', zh: 'Chinese', tr: 'Turkish', vi: 'Vietnamese', ms: 'Malay', fa: 'Persian', pl: 'Polish', nl: 'Dutch', th: 'Thai' };
  var LANG_ORDER = ['ar', 'en', 'ja', 'ml', 'hi', 'ta', 'te'];
  function newOs(key) { return { key: key, items: [], idx: -1, off: 0, rate: 1, cues: [], osLoaded: false, osLoading: false, userPick: false, auto: false, selection: 0 }; }
  state.os = newOs('');
  function osKey() { var a = state.anime; return a ? (a.kind === 'movie' ? 'm:' + a.id : (isTv(a) ? 't:' : 'a:') + a.id + ':' + state.ep) : ''; }
  function subtitleLanguage(code) {
    var s = String(code || '').toLowerCase().trim(), base = s.split(/[-_\s(]/)[0];
    if (/^(ar|ara|arabic|العربية|عربي)$/.test(base)) return 'ar';
    if (/^(fa|fas|per|farsi|persian|فارسی|فارسي)$/.test(base)) return 'fa';
    if (/^(eng|english)$/.test(base)) return 'en';
    return s || 'en';
  }
  function preferredSub() { return subtitleLanguage(store.get('ea_sublang', ED_LITE ? 'en' : 'ar')); }
  // Arabic and Persian share a script. Count language-specific dialogue words across the file,
  // with orthography as supporting evidence only. Sparse or inconclusive files stay unselected.
  function arabicDialogue(cues) {
    var arabic = 0, persian = 0, vocab = {}, distinct = 0, samples = Math.min(72, cues.length);
    for (var i = 0; i < samples; i++) {
      var line = cues[Math.floor((i + 0.5) * cues.length / samples)].text;
      var words = line.replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ی/g, 'ي').replace(/ک/g, 'ك').match(/[\u0621-\u063a\u0641-\u064a\u0671-\u06d3]+/g) || [];
      for (var j = 0; j < words.length; j++) {
        var w = words[j];
        if (/^(من|في|الى|على|لا|لم|لن|قد|لقد|كان|كانت|انا|انت|انتم|نحن|انها|انه|هذا|هذه|ذلك|تلك|ماذا|لماذا|كيف|متي|متى|الذي|التي|الذين|الان|ايها|هيا|هل|هناك|هنا|يجب|اريد|اعرف|شيء|كل|ولكن|لكن|مع|سوف|نعم|شكرا|اين|بخير|بك|ليس|ليست|يا|مش|عايز|ايه|شو|ليش)$/.test(w)) {
          arabic += w === 'من' ? 0 : 2;  // "من" also means "I" in Persian.
          if (w !== 'من' && !vocab[w]) { vocab[w] = true; distinct++; }
        } else if (/^ال.{2,}|ة$/.test(w)) arabic += 0.5;
        if (/^(را|از|در|كه|اين|اون|براي|بايد|نيست|است|هست|هستم|بود|بودم|بودن|شد|شده|بودند|كرد|كردم|كردن|شما|ولي|همين|خيلي|بله|نه|اره|چرا|چطور|چي|هيچ|خودم|خودت|خودش|داره|دارم|داريم|ديگه|ديگر|باشه|مي|نمي|اگر|وقتي|الانش)$/.test(w) || /^(ن?مي)(خوا|كن|دون|گ|بين|دان|تون|شد|شه)/.test(w)) persian += 2;
        if (/[پچژگ]/.test(w)) persian += 0.5;
      }
    }
    return distinct >= 2 && arabic >= 4 && arabic > persian * 1.5;
  }
  function subLabel(it) { return it.label; }
  function partialTrack(it) { return /forced|signs?[\s_-]*(?:only|&|and|songs?)|(?:songs?|karaoke)[\s_-]*only/i.test(it.sourceLabel || it.label || ''); }
  function arabicFitKey(o) {
    return String(o.streamRevision || 0) + ':' + o.items.filter(function (x) { return x.kind === 'os' && x.lang === 'ar'; }).length;
  }
  // stream-provided tracks (replaces only the stream items, keeps OpenSubtitles ones)
  function subSetStream(list) {
    var o = state.os, keep = o.items.filter(function (x) { return x.kind === 'os'; }), n = {};
    var st = (list || []).filter(function (t) { return t && t.url; }).map(function (t) {
      var code = subtitleLanguage(t.lang || t.label); n[code] = (n[code] || 0) + 1;
      return { kind: 'stream', lang: code, sourceLabel: t.label || '', label: (LANG_NAMES[code] || t.label || 'Subtitles') + (t.label && /sdh|cc/i.test(t.label) ? ' (SDH)' : '') + (n[code] > 1 && !/sdh/i.test(t.label || '') ? ' #' + n[code] : ''), url: t.url, short: 'Stream' + (t.label && /sdh|cc/i.test(t.label) ? ' (SDH)' : ''), cues: null };
    });
    var selected = o.items[o.idx];
    o.selection++; o.streamRevision = (o.streamRevision || 0) + 1;
    if (!o.timingEdited) { o.off = 0; o.autoOffset = 0; o.rate = 1; }
    o.items = st.concat(keep); o.idx = selected ? o.items.indexOf(selected) : -1;
    o.cues = o.idx >= 0 ? selected.cues || [] : [];
    if (o.idx < 0 && selected) o.userPick = false;
    paintCC();
  }
  function captionText(response) {
    var cap = 2 * 1024 * 1024;
    if (!response.body || !response.body.getReader || typeof TextDecoder !== 'function') return Promise.reject(new Error('Subtitle streaming is unavailable'));
    if (Number(response.headers.get('content-length')) > cap) {
      response.body.cancel().catch(function () {});
      return Promise.reject(new Error('Subtitle response too large'));
    }
    var reader = response.body.getReader(), decoder = new TextDecoder(), total = 0, text = '';
    function read() {
      return reader.read().then(function (r) {
        if (r.done) return text + decoder.decode();
        total += r.value.byteLength;
        if (total > cap) { reader.cancel().catch(function () {}); throw new Error('Subtitle response too large'); }
        text += decoder.decode(r.value, { stream: true });
        return read();
      });
    }
    return read();
  }
  function subtitleRequest(url, json) {
    var ctl = window.AbortController ? new AbortController() : null;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { if (ctl) ctl.abort(); reject(new Error('Subtitle request timed out')); }, 6500);
      fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        if (!r.ok) throw new Error('Subtitle HTTP ' + r.status);
        return captionText(r).then(function (text) { return json ? JSON.parse(text) : text; });
      }).then(function (value) { clearTimeout(timer); resolve(value); }, function (err) { clearTimeout(timer); reject(err); });
    });
  }
  function subtitleTarget(a, ep) {
    if (isVid(a)) return Promise.resolve({ id: a.id, season: isTv(a) ? tvS(ep) : null, episode: isTv(a) ? tvE(ep) : null });
    if (!/^\d+$/.test(String(a.id))) return Promise.resolve(null);
    return subtitleRequest('https://api.ani.zip/mappings?anilist_id=' + encodeURIComponent(a.id), true).then(function (d) {
      var m = d.mappings || {}, e = (d.episodes || {})[ep];
      if (+m.anilist_id !== +a.id || !/^tt\d+$/.test(m.imdb_id || '')) return null;
      if (m.type === 'MOVIE') return { id: m.imdb_id };
      return e && /^\d+$/.test(e.seasonNumber) && /^\d+$/.test(e.episodeNumber) && +e.episodeNumber > 0 ? { id: m.imdb_id, season: +e.seasonNumber, episode: +e.episodeNumber } : null;
    });
  }
  function addOsTracks(o, tracks) {
    var seen = {}, counts = {};
    o.items.forEach(function (it) { if (it.kind === 'os') { var key = it.lang + ':' + (it.source || 'OpenSubtitles'); seen[it.fileKey] = true; counts[key] = (counts[key] || 0) + 1; } });
    tracks.forEach(function (x) {
      if (!x || !x.url) return;
      var url = String(x.url), decoded = url;
      try { decoded = decodeURIComponent(url); } catch (e) {}
      var file = /\/file\/(\d+)(?:\b|$)/.exec(decoded), key = file ? 'os:' + file[1] : url;
      if (seen[key]) return;
      seen[key] = true;
      var lang = subtitleLanguage(x.lang), source = x.source === 'The Subtitle Database' || x.source === 'Wyzie' ? x.source : 'OpenSubtitles';
      var countKey = lang + ':' + source, n = counts[countKey] = (counts[countKey] || 0) + 1, name = source + ' #' + n;
      o.items.push({ kind: 'os', lang: lang, source: source, label: (LANG_NAMES[lang] || lang) + ' · ' + name, short: name, release: x.release || '', url: url, fileKey: key, cues: null });
    });
  }
  function arabicOsList(o) {
    if (o.arabicRequested) return;
    o.arabicRequested = true;
    subtitleTarget(state.anime, state.ep).then(function (t) {
      if (state.os !== o || !t || !/^tt\d+$/.test(t.id)) return [];
      o.arabicTarget = t;
      var path = 'imdbid-' + t.id.slice(2);
      if (t.season != null) path = 'episode-' + Number(t.episode) + '/' + path + '/season-' + Number(t.season);
      return subtitleRequest('https://rest.opensubtitles.org/search/' + path + '/sublanguageid-ara', true);
    }).then(function (rows) {
      if (state.os !== o || !Array.isArray(rows)) return;
      var t = o.arabicTarget;
      var tracks = rows.filter(function (x) {
        if (!x || !t || subtitleLanguage(x.SubLanguageID) !== 'ar' || !/^\d+$/.test(String(x.IDSubtitleFile))) return false;
        if (t.season == null) return !x.IDMovieImdb || +x.IDMovieImdb === +t.id.slice(2);
        return (!+x.SeriesIMDBParent || +x.SeriesIMDBParent === +t.id.slice(2)) &&
          (x.SeriesSeason == null || +x.SeriesSeason === t.season) && (x.SeriesEpisode == null || +x.SeriesEpisode === t.episode);
      }).slice(0, 8).map(function (x) {
        return { lang: 'ar', release: x.MovieReleaseName || '', url: 'https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/' + x.IDSubtitleFile };
      });
      addOsTracks(o, tracks);
      if (!tracks.length) extraArabicList(o);
      if (state.view === 'player') { subAuto(); if (state.menuOpen) renderMenu(); }
    }).catch(function () { extraArabicList(o); });
  }
  function extraArabicList(o) {
    var t = o.arabicTarget;
    if (state.os !== o || state.view !== 'player' || !t || o.triedArabicV3) return;
    o.triedArabicV3 = true;
    var resource = t.season == null ? 'movie/' + t.id : 'series/' + encodeURIComponent(t.id + ':' + t.season + ':' + t.episode);
    return subtitleRequest('https://opensubtitles-v3.strem.io/subtitles/' + resource + '.json', true).then(function (d) {
      if (state.os !== o || state.view !== 'player') return;
      var tracks = (d.subtitles || []).filter(function (x) { return x && subtitleLanguage(x.lang) === 'ar' && /^https:\/\//i.test(x.url); }).slice(0, 8);
      var before = o.items.length;
      addOsTracks(o, tracks);
      if (o.items.length !== before) { subAuto(); if (state.menuOpen) renderMenu(); }
    }).catch(function () {});
  }
  function osFetchList() {
    var a = state.anime, k = osKey();
    if (!a) return;
    if (state.os.key !== k) state.os = newOs(k);
    var o = state.os;
    if (preferredSub() === 'ar') arabicOsList(o);
    if (o.osLoaded || o.osLoading) { if (o.osLoaded) subAuto(); return; }
    o.osLoading = true;
    var req = a.kind === 'movie' ? api({ action: 'subs', imdb: a.id }) : isTv(a) ? api({ action: 'subs', imdb: a.id, season: tvS(state.ep), episode: tvE(state.ep) })
      : api({ action: 'subs', anilist: a.id, ep: state.ep });
    req.then(function (r) {
      if (state.os !== o) return;
      addOsTracks(o, r.subtitles || []);
      o.osLoaded = true; o.osLoading = false;
      if (state.view === 'player') { subAuto(); if (state.menuOpen) renderMenu(); }
    }).catch(function () {
      if (state.os !== o) return;
      if (!o.retried) { o.retried = true; o.osLoading = false; setTimeout(function () { if (state.os === o && state.view === 'player' && !o.osLoaded) osFetchList(); }, 1500); return; }
      state.os.osLoaded = true; state.os.osLoading = false; if (state.menuOpen) renderMenu();
    });
  }
  // choose an item (idx -1 = off)
  function paintCC() {                                               // the subtitles button shows whether subtitles are on and which language
    var on = state.os && state.os.idx >= 0 && state.os.items[state.os.idx], lang = on ? String(on.lang || '').toUpperCase().slice(0, 3) : '';
    var bs = document.querySelectorAll('[data-act="cc"],[data-ec="cc"]'), i;
    for (i = 0; i < bs.length; i++) { bs[i].className = bs[i].className.replace(/\s*\bccon\b/g, '') + (on ? ' ccon' : ''); bs[i].setAttribute('aria-pressed', String(!!on)); if (on) bs[i].setAttribute('data-lang', lang); else bs[i].removeAttribute('data-lang'); }
  }
  function subSelect(idx, quiet) {
    var o = state.os, it = o.items[idx], generation = ++o.selection, token = state.token;
    function current() { return state.os === o && o.selection === generation && state.token === token && state.view === 'player'; }
    function show(item, cues) {
      o.idx = item ? o.items.indexOf(item) : -1; o.cues = cues; paintCC();
      if (state.menuOpen) renderMenu();
    }
    if (!it || o.items[o.idx] !== it) { o.off = 0; o.autoOffset = 0; o.rate = 1; o.timingEdited = false; }
    o.wantedArabic = !!it && it.lang === 'ar';
    if (o.userPick) o.manualFile = it || null;
    if (!it) { show(null, []); return Promise.resolve(); }
    if (it.lang !== 'ar') {
      o.idx = it ? idx : -1; paintCC();
      o.cues = [];
      return loadCues(it).then(function (cues) {
        if (!current()) return;
        show(cues.length ? it : null, cues);
        if (!quiet) toast(cues.length ? subLabel(it) : 'Could not load that subtitle');
      });
    }
    if (!o.items[o.idx] || o.items[o.idx].lang !== 'ar') show(null, []);
    var files = [it];
    [it.kind, it.kind === 'os' ? 'stream' : 'os'].forEach(function (kind) {
      o.items.forEach(function (file) { if (file !== it && file.lang === 'ar' && file.kind === kind) files.push(file); });
    });
    function tryFile(n) {
      if (!current()) return;
      var file = files[n];
      if (!file) { show(null, []); if (!quiet) toast('No verified Arabic subtitle available'); return extraArabicList(o); }
      return loadCues(file).then(function (cues) {
        if (!current()) return;
        if (!cues.length) return tryFile(n + 1);
        show(file, cues);
        if (!quiet) toast(subLabel(file));
        if (file.kind !== 'os' || o.timingEdited) return;
        o.arabicFitKey = arabicFitKey(o);
        var refs = o.items.filter(function (x) { return x.kind === 'stream' && !x.invalid && !partialTrack(x); });
        function priority(x) { return x.lang === 'ar' ? 0 : x.lang === 'en' ? 1 : x.lang === 'ja' ? 2 : 3; }
        refs.sort(function (x, y) { return priority(x) - priority(y); });
        refs = refs.slice(0, 2);
        var comparisons = [file];
        if (!o.userPick) comparisons = comparisons.concat(files.slice(n + 1).filter(function (x) { return x.kind === 'os' && !x.invalid; }).slice(0, 2));
        var best = null;
        function usable() { return current() && !o.timingEdited; }
        function referenceAt(r) {
          if (!usable() || r >= refs.length) return;
          return loadCues(refs[r]).then(function (reference) {
            if (!usable()) return;
            reference = reference.filter(function (c) { return !c.aux; });
            if (reference.length < 16) return referenceAt(r + 1);
            function compare(i) {
              if (!usable() || best && best.share > .82 && best.score > .38) return;
              if (i >= comparisons.length) return referenceAt(r + 1);
              var candidate = comparisons[i];
              return loadCues(candidate).then(function (lines) {
                if (!usable()) return;
                var fit = alignOffset(lines, reference);
                if (fit && (!best || fit.score + fit.share * .25 > best.score + best.share * .25 + .035)) {
                  best = fit; o.autoOffset = fit.off; o.off = fit.off; o.rate = fit.rate;
                  show(candidate, lines);
                }
                return compare(i + 1);
              });
            }
            return compare(0);
          });
        }
        return referenceAt(0);
      });
    }
    return tryFile(0);
  }
  function loadCues(it) {
    if (it.cues && (!it.failedAt || Date.now() - it.failedAt < 30000)) return Promise.resolve(it.cues);
    if (!it.loading) it.loading = subtitleRequest(it.url, false).then(function (text) {
      var cues = parseVtt(text);
      if (it.lang === 'ar') {
        cues = cues.filter(function (cue) { return !cue.aux; });
        if (!arabicDialogue(cues)) { it.invalid = true; cues = []; }
      }
      it.cues = cues; it.failedAt = 0; it.loading = null; return cues;
    }).catch(function () { it.failedAt = Date.now(); it.loading = null; it.cues = []; return it.cues; });
    return it.loading;
  }
  // Match a bounded sample of dialogue starts to the stream's own timed track. A
  // neighbouring cue alone is poor evidence: dense dialogue also matches by chance.
  function alignOffset(file, ref) {
    if (file.length < 16 || ref.length < 16) return null;
    var samples = [], n = Math.min(88, ref.length), i;
    for (i = 0; i < n; i++) samples.push(ref[Math.floor(i * (ref.length - 1) / (n - 1))].s);
    if (samples[n - 1] - samples[0] < 35) return null;
    function lower(t) {
      var low = 0, high = file.length;
      while (low < high) { var mid = (low + high) >> 1; if (file[mid].s < t) low = mid + 1; else high = mid; }
      return low;
    }
    function residual(t) {
      var j = lower(t), a = j < file.length ? file[j].s - t : Infinity, b = j ? file[j - 1].s - t : Infinity;
      return Math.abs(a) < Math.abs(b) ? a : b;
    }
    function evaluate(rate, off) {
      var hits = [], thirds = [0, 0, 0];
      for (var k = 0; k < n; k++) {
        var delta = residual(samples[k] * rate + off);
        if (Math.abs(delta) < .46) { hits.push(delta); thirds[Math.min(2, Math.floor(k * 3 / n))]++; }
      }
      return { hits: hits, bands: thirds, share: hits.length / n };
    }
    var best = null;
    var rates = samples[n - 1] - samples[0] > 360 ? [1, 24 / 25, 25 / 24, 24 / 25 / 1.001, 25 / 24 * 1.001, 1.001, 1 / 1.001] : [1];
    rates.forEach(function (rate) {
      if (best && best.rate === 1 && best.share > .94 && best.score > .65) return;
      var bins = new Uint16Array(723), radius = 90;
      samples.forEach(function (t) {
        var target = t * rate, from = lower(target - radius), to = Math.min(lower(target + radius), from + 160);
        var last = -1;
        for (var j = from; j < to; j++) {
          var b = Math.round((file[j].s - target + radius) * 4) + 1;
          if (b !== last) { bins[b]++; last = b; }
        }
      });
      var peaks = [];
      for (i = 1; i < bins.length - 1; i++) {
        var votes = bins[i] + bins[i - 1] + bins[i + 1];
        if (bins[i] && votes >= n * .3) peaks.push({ off: (i - 1) / 4 - radius, votes: votes });
      }
      peaks.sort(function (a, b) { return b.votes - a.votes || Math.abs(a.off) - Math.abs(b.off); });
      var tried = [];
      for (var k = 0; k < peaks.length && tried.length < 4; k++) {
        var off = peaks[k].off;
        if (tried.some(function (v) { return Math.abs(v - off) < 1; })) continue;
        tried.push(off);
        var fit = evaluate(rate, off);
        if (fit.share < .50 || Math.min.apply(Math, fit.bands) < n * .085) continue;
        fit.hits.sort(function (a, b) { return a - b; });
        off += fit.hits[Math.floor(fit.hits.length / 2)];
        var noise = (evaluate(rate, off - 2.3).share + evaluate(rate, off + 3.7).share) / 2;
        var score = fit.share - noise;
        if (score < .21) continue;
        if (!best || score > best.score + .025 || (Math.abs(score - best.score) <= .025 && fit.share > best.share + .025)) {
          best = { off: Math.round(off * 100) / 100, rate: rate, share: fit.share, score: score };
        }
      }
    });
    return best;
  }
  function itemsOf(lang, kind) { var out = []; state.os.items.forEach(function (it, i) { if (it.lang === lang && (!kind || it.kind === kind)) out.push(i); }); return out; }
  // Full TV edition starts with Arabic. An explicitly selected language and source take precedence.
  function subAuto() {
    var o = state.os, pref = preferredSub(), kind = store.get('ea_subkind', pref === 'ar' ? 'stream' : 'os');
    if (pref === 'off') return;
    var current = o.items[o.idx];
    if (o.userPick && !(o.wantedArabic && o.idx < 0)) {
      if (current && current.lang === 'ar' && current.kind === 'os' && !o.timingEdited && o.arabicFitKey !== arabicFitKey(o)) return subSelect(o.idx, true);
      return;
    }
    var token = state.token, st = itemsOf(pref, 'stream'), os = itemsOf(pref, 'os'), hard = state.src && state.src.hardsub;
    if (pref === 'ar') {
      var full = st.filter(function (i) { return !partialTrack(o.items[i]); }), ranked = kind === 'stream' ? full.concat(os) : os.concat(full);
      if (!ranked.length) ranked = st;
      if (current && current.lang === 'ar' && o.cues.length && (current.kind === kind || !full.length && current.kind === 'os')) {
        if (current.kind === 'os' && !o.timingEdited && o.arabicFitKey !== arabicFitKey(o)) return subSelect(o.idx, true);
        return;
      }
      var selected = o.userPick && o.manualFile ? o.items.indexOf(o.manualFile) : -1;
      if (ranked.length) { o.auto = !o.userPick; return subSelect(selected >= 0 ? selected : ranked[0], true); }
      return;
    }
    if (hard && !st.length) return;                                    // picture already has burned-in subtitles
    if (kind === 'stream' && st.length) { if (o.idx < 0) { subSelect(st[0], true); o.auto = true; } return; }   // you explicitly prefer the stream's own track
    if (!os.length) {                                                  // OpenSubtitles not (yet) available: show the stream track meanwhile
      if (st.length && o.idx < 0) { subSelect(st[0], true); o.auto = true; }
      return;
    }
    if (!st.length) { if (o.idx < 0 || o.auto) { o.off = 0; subSelect(os[0], true); o.auto = true; } return; }   // no reference: first OpenSubtitles file
    if (o.idx < 0) { subSelect(st[0], true); o.auto = true; }           // instant: stream English while OpenSubtitles are compared
    var reference = o.items[st[0]], choices = os.slice(0, 6).map(function (i) { return o.items[i]; });
    loadCues(reference).then(function (ref) {
      return Promise.all(choices.map(function (file) { return loadCues(file).then(function (c) { return { i: o.items.indexOf(file), a: alignOffset(c, ref), n: c.length }; }); }));
    }).then(function (res) {
      if (state.os !== o || state.token !== token || state.os.userPick || state.view !== 'player' || o.items[st[0]] !== reference) return;
      var best = null; res.forEach(function (r) { if (r.i >= 0 && r.n && (!best || (r.a ? r.a.share : -1) > (best.a ? best.a.share : -1))) best = r; });
      if (!best) return;
      state.os.auto = true;
      subSelect(best.i, true);
      state.os.off = best.a ? best.a.off : 0; state.os.rate = best.a ? best.a.rate : 1;                                          // ALWAYS OpenSubtitles (best-aligned file), never left on the stream track
      if (Math.abs(state.os.off) >= 0.3) toast('OpenSubtitles auto-aligned (' + (state.os.off > 0 ? '+' : '') + state.os.off.toFixed(1) + 's)');
      if (state.menuOpen) renderMenu();
    });
  }
  function rememberSub(idx) { var it = state.os.items[idx]; if (it) { store.set('ea_sublang', it.lang); store.set('ea_subkind', it.kind); } }

  // ---- Embeds with a documented postMessage API: CineSrc (cinesrc:*) and VidCore (timeupdate / PLAYER_EVENT / ended) ----
  var CIN = 'https://cinesrc.st', VCO = 'https://vidcore.io';
  state.cin = { t: 0, d: 0, paused: true, stamp: 0, last: 0 };
  function isCin() { return state.embed && (state.embedKind === 'cinesrc' || state.cin.live); }
  function cinSend(cmd, args) {
    try {
      var w = $('embedFrame').contentWindow;
      if (state.embedKind === 'binge') { w.postMessage({ source: 'bingeapi_player_command', command: cmd, value: args && args.length ? args[0] : null }, 'https://bingeapi.st'); return; }
      if (state.embedKind === 'vidcore') {
        var t = args && args.length ? args[0] : cinNow();
        if (state.embedOrigin) w.postMessage({ command: cmd, action: cmd, time: t }, state.embedOrigin);
      }
      else w.postMessage({ type: 'cinesrc:command', command: cmd, args: args || [] }, CIN);
    } catch (e) {}
  }
  function focusPlayback() {
    var player = $('player'); player.setAttribute('tabindex', '-1');
    try { player.focus(); } catch (e) {}
  }
  function vcFocus() {
    if (!state.embed) return;
    closeMenu(); hudFocusLeave(); state.providerFocus = true;
    $('player').setAttribute('data-provider-focus', '1'); hud(false);
    try { $('embedFrame').focus(); } catch (e) {}
    toast('Provider controls · Press Return on the TV remote to go back');
  }
  // Some hosted pages request focus as they load. Keep the D-pad with the app until the viewer hands it over.
  window.addEventListener('blur', function () {
    setTimeout(function () {
      if (state.embed && !state.providerFocus && document.activeElement === $('embedFrame')) focusPlayback();
    }, 0);
  });
  function leaveProvider() {
    state.providerFocus = false; $('player').removeAttribute('data-provider-focus');
    if ((state.embedExpected || state.embedHeard || !state.embedLoaded) && !state.embedMoved && !state.embedRetrying) armHostedStartup($('embedFrame'), state.token, 6000);
    focusPlayback(); hud();
  }
  function hostTransport() {
    return state.embed && !state.vcNoCmd && isCin() && state.embedHeard;
  }
  function providerHint() {
    hudFocusEnter();
    toast('Select Play to open the provider controls');
  }
  // Subtitle timer: servers that never report their playback clock (the plain players) get subtitles from a timer the viewer starts when the film starts (new setting keys use the prefix ea_au_)
  function mNow() { var m = state.mclock; return m ? m.t + (m.on ? (performance.now() - m.stamp) / 1000 : 0) : 0; }
  function mToggle() { var m = state.mclock || (state.mclock = { t: 0, on: false, stamp: 0 }); m.t = mNow(); m.stamp = performance.now(); m.on = !m.on; toast(m.on ? 'Subtitle timer started' : 'Subtitle timer paused'); }
  function mBack(sec) { var m = state.mclock || (state.mclock = { t: 0, on: false, stamp: 0 }); m.t = Math.max(0, mNow() - sec); m.stamp = performance.now(); toast('Subtitle timer ' + fmt(m.t)); }
  function subClock() { return isCin() ? cinNow() : mNow(); }
  function subClockOn() { return isCin() || !!(state.mclock && (state.mclock.on || state.mclock.t > 0)); }
  function cinNow() {
    var clock = state.cin;
    // A stalled iframe can stop sending time updates without emitting pause.
    // Only interpolate briefly between its reported video timestamps.
    var elapsed = clock.paused ? 0 : Math.max(0, Math.min(1.5, (performance.now() - clock.stamp) / 1000));
    return Math.min(clock.d || Infinity, clock.t + elapsed);
  }
  // Hosted transports are asynchronous. Only a report from the active frame changes the clock or pause icon.
  function hostCommand(command, target) {
    if (!hostTransport()) { providerHint(); return; }
    var check = state.vcChk = { command: command, target: target, at: Date.now() };
    if (command === 'pause' || command === 'play') state.embedPausedByUser = command === 'pause';
    cinSend(command, command === 'seek' ? [target] : []);
    setTimeout(function () {
      if (!state.embed || state.vcChk !== check) return;
      state.vcChk = null; state.vcNoCmd = true; paintHostedControls();
      toast('This provider controls playback. Select Play for its controls.');
    }, 4500);
  }
  function hostReport() {
    var c = state.cin, check = state.vcChk;
    if (check && ((check.command === 'seek' && Math.abs(c.t - check.target) < 3) ||
        (check.command === 'pause' && c.paused) || (check.command === 'play' && !c.paused))) state.vcChk = null;
    if (state.embedResume > 1 && c.d > 0 && hostTransport()) {
      var at = state.embedResume; state.embedResume = 0;
      if (at < c.d - 5 && Math.abs(c.t - at) > 4) hostCommand('seek', at);
    }
    paintHostedControls(); saveEmbedProgress(); if (hostTransport() && state.cin.d) updateSkip(cinNow());
  }
  window.addEventListener('message', function (e) {
    if (!state.embed || e.origin !== state.embedOrigin) return;
    var fromFrame = false; try { fromFrame = e.source === $('embedFrame').contentWindow; } catch (er) {}
    if (!fromFrame) return;
    var raw = e.data; if (typeof raw === 'string' && /^\s*\{/.test(raw)) { try { raw = JSON.parse(raw); } catch (er2) {} }   // some players post JSON strings
    if (fromFrame && state.embed && state.embedKind === 'binge') {
      var msg = PopcornStreamHealth.bingeEvent(raw, e.origin), clock = state.cin;
      if (!msg) return;
      if (msg.event === 'retrying') {
        if (!state.embedRetrying && state.embedMoved) armHostedStartup($('embedFrame'), state.token, 18000);
        state.embedRetrying = true; state.embedMoved = false; state.embedLastT = null;
        pmsg('Trying another internal server…', true); return;
      }
      if (msg.event === 'exhausted') { hostedFailure('the internal servers had no working stream'); return; }
      if (msg.event === 'serverchange') { if (!state.embedMoved) pmsg('Opening internal server…', true); return; }
      if (msg.event === 'ended') { if (state.embedMoved) embedEnded(); return; }
      state.embedHeard = true; clock.live = true;
      if (msg.event === 'play' || msg.event === 'pause') clock.paused = msg.event === 'pause';
      if (msg.event === 'duration' && isFinite(+msg.value)) clock.d = Math.max(0, +msg.value);
      if ((msg.event === 'time' || msg.event === 'seek') && isFinite(+msg.value)) {
        var nextTime = Math.max(0, +msg.value);
        if (msg.event === 'time' && nextTime > clock.t + .25) { state.embedMoved = true; state.embedRetrying = false; clock.paused = false; pmsg('', false); }
        clock.t = nextTime; clock.stamp = performance.now();
      }
      hostReport(); return;
    }
    if (fromFrame && state.embed && state.embedKind === 'vidcore' && raw && typeof raw === 'object') {
      var v = raw, vd = v.data || {}, vc = state.cin;
      if (v.type !== 'timeupdate' && v.type !== 'PLAYER_EVENT' && v.type !== 'ended') return;
      state.embedHeard = true;
      if (!vc.live && (v.type === 'timeupdate' || v.type === 'PLAYER_EVENT')) { vc.live = true; pmsg('', false); }
      if (v.type === 'timeupdate') {
        var vt = +vd.currentTime || 0;
        if (Math.abs(vt - vc.t) > 0.05 && vt > vc.t) vc.paused = false;
        vc.t = vt; vc.d = +vd.duration || vc.d; vc.stamp = performance.now();
      } else if (v.type === 'PLAYER_EVENT') {
        if (vd.event === 'error') { hostedFailure('the provider reported a playback error'); return; }
        if (vd.currentTime != null) { vc.t = +vd.currentTime || 0; vc.stamp = performance.now(); }
        if (vd.duration) vc.d = +vd.duration;
        if (vd.event === 'playerstatus' && vd.paused != null) vc.paused = !!vd.paused;
        if (vd.event === 'play' || vd.event === 'playing') vc.paused = false;
        else if (vd.event === 'pause') vc.paused = true;
        else if (vd.event === 'ended') embedEnded();
      } else if (v.type === 'ended') embedEnded();
      if (state.embed) hostReport();
      return;
    }
    if (!fromFrame || state.embedKind !== 'cinesrc' || !state.embed || !e.data || typeof e.data !== 'object') return;
    var m = e.data, c = state.cin;
    if (/^cinesrc:/.test(m.type || '')) state.embedHeard = true;
    switch (m.type) {
      case 'cinesrc:timeupdate': {                                   // only counts as "playing" while the time is actually moving
        var nt = +m.currentTime || 0;
        if (Math.abs(nt - c.t) > 0.05 && nt > c.t) c.paused = false;
        c.t = nt; c.d = +m.duration || c.d; c.stamp = performance.now(); break;
      }
      case 'cinesrc:seeked': case 'cinesrc:seeking': c.t = +m.currentTime || 0; c.stamp = performance.now(); break;
      case 'cinesrc:play': c.paused = false; c.stamp = performance.now(); break;
      case 'cinesrc:pause': c.t = cinNow(); c.paused = true; break;
      case 'cinesrc:loadedmetadata': c.d = +m.duration || c.d; break;
      case 'cinesrc:ended': embedEnded(); break;
      case 'cinesrc:ready': pmsg('', false); break;
      case 'cinesrc:error': hostedFailure('the provider reported a playback error'); return;
      default: return;
    }
    if (state.embed) hostReport();
  });
  function paintHostedControls() {
    if (!state.embed || !state.cin) return;
    var c = state.cin, t = cinNow(), known = hostTransport();
    $('player').setAttribute('data-host-controls', known ? '1' : '0');
    $('pTime').textContent = c.d ? fmt(t) + ' / ' + fmt(c.d) : '';
    $('seekBar').style.width = c.d ? Math.max(0, Math.min(100, t / c.d * 100)) + '%' : '0';
    paintPlayBtn();
  }
  function saveEmbedProgress() {
    var c = state.cin; if (!state.anime || Date.now() - state.lastSave < 5000 || c.t < 5 || !c.d) return;
    state.lastSave = Date.now(); setProg(state.anime, state.ep, c.t, c.d);
  }
  function embedEnded() {
    if (state.embed) finishEpisode(false);
  }
  // BETA - subtitle layers: a hosted player draws its own subtitles inside its frame (the app cannot touch those) and AniUltimatium draws one more layer in front of it.
  // When two layers show the same lines, this removes the front one (AniUltimatium's). Saved on the device; off by default.
  function hideOverlay() { return state.hideOv === undefined ? (state.hideOv = store.get('ea_ovl_off', false) === true) : state.hideOv; }
  function layerRow() {
    return { key: 'layers', label: 'Subtitle layers (beta)', value: hideOverlay() ? 'Player only (front layer removed)' : 'Player + Popcorn',
      change: function () { state.hideOv = !hideOverlay(); store.set('ea_ovl_off', state.hideOv); $('embedSubs').textContent = ''; toast('Subtitle layers (beta): ' + (state.hideOv ? 'Popcorn\u2019s front layer removed' : 'both layers shown')); } };
  }
  function renderSubs() {
    var box = $('embedSubs'), o = state.os;
    if (state.view !== 'player') { if (box.textContent) box.textContent = ''; return; }
    state.subRaf = requestAnimationFrame(renderSubs);
    if (o.idx < 0 || !o.cues.length || (state.embed && !subClockOn()) || hideOverlay()) { if (box.textContent) box.textContent = ''; return; }
    var t = (state.embed ? subClock() : video.currentTime) * (o.rate || 1) + o.off, cues = o.cues, lo = 0, hi = cues.length - 1, hit = null;
    while (lo <= hi) {                                               // last cue starting at or before t
      var mid = (lo + hi) >> 1;
      if (cues[mid].s <= t) { hit = mid; lo = mid + 1; } else hi = mid - 1;
    }
    var txt = '';
    for (var i = hit; i !== null && i >= 0 && i > hit - 3; i--) if (cues[i].e >= t) { txt = cues[i].text; break; }
    if (box.textContent !== txt) { box.dir = /^(ar|fa|he|ur)$/.test(o.items[o.idx].lang) ? 'rtl' : 'auto'; box.textContent = txt; }
  }
  function startSubLoop() { cancelAnimationFrame(state.subRaf); state.subRaf = requestAnimationFrame(renderSubs); }

  // Anime sources in Auto order (AnimeX is the default; the rest are fallbacks, also pickable here)
  var SOURCES = ['auto'].concat(SRC_KEYS);
  var SRC_NAMES = { auto: 'Auto (AnimeX first)', animex: 'AnimeX', anikoto: 'AniKoto', animeyubi: 'AnimeYubi', aniwaves: 'AniWaves' };
  // subtitle languages available now (English, Japanese, Malayalam, Hindi, Tamil, Telugu first), plus Off
  function subLangs() {
    var seen = {}, langs = [];
    state.os.items.forEach(function (it) { if (!seen[it.lang]) { seen[it.lang] = 1; langs.push(it.lang); } });
    langs.sort(function (a, b) { var x = LANG_ORDER.indexOf(a), y = LANG_ORDER.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (LANG_NAMES[a] || a).localeCompare(LANG_NAMES[b] || b); });
    return langs;
  }
  function pickLang(lang) {                                           // default file for a language: OpenSubtitles #1, else the stream track
    var os = itemsOf(lang, 'os'), st = itemsOf(lang, 'stream'), i = os.length ? os[0] : st[0];
    state.os.userPick = true; state.os.off = 0; rememberSub(i); subSelect(i);
    if (lang === 'ar') arabicOsList(state.os);
  }
  function subOptions() {                                             // used by the quick toggle (green key / CC button)
    var o = state.os, opts = [{ label: 'Off', apply: function () { o.userPick = true; subSelect(-1); } }];
    subLangs().forEach(function (l) { opts.push({ label: LANG_NAMES[l] || l, apply: function () { pickLang(l); } }); });
    var cur = 0; if (o.idx >= 0) { var l2 = o.items[o.idx].lang, k = subLangs().indexOf(l2); cur = k + 1; }
    return { opts: opts, cur: cur };
  }
  // ----- audio: Japanese (original) / English (dub) -----
  function hlsAudio(kind) {                                          // find an HLS audio track for 'sub' (Japanese) or 'dub' (English)
    var h = state.hls, tr = (h && h.audioTracks) || [], i;
    if (tr.length < 2) return -1;
    var re = kind === 'dub' ? /^en|engl/i : /^ja|^jp|japan/i;
    for (i = 0; i < tr.length; i++) if (re.test(tr[i].lang || '') || re.test(tr[i].name || '')) return i;
    return -1;
  }
  function audioCur() {
    var h = state.hls;
    if (h && h.audioTracks && h.audioTracks.length > 1 && h.audioTrack >= 0) {
      var t = h.audioTracks[h.audioTrack] || {};
      return /^en|engl/i.test((t.lang || '') + ' ' + (t.name || '')) ? 'dub' : 'sub';
    }
    return state.srcAudio === 'dub' ? 'dub' : 'sub';
  }
  function setAudio(kind) {
    store.set('ea_audio', kind); state.audioPref = kind;
    var i = hlsAudio(kind);
    if (i >= 0) { state.hls.audioTrack = i; toast('Audio: ' + (kind === 'dub' ? 'English (dub)' : 'Japanese')); return; }
    if (audioCur() === kind) return;
    toast(kind === 'dub' ? 'Looking for an English dub…' : 'Switching to Japanese audio…');
    var at = video.currentTime; closeMenu(); play(state.anime, state.ep, at > 5 ? at : 0, true);
  }
  // ----- subtitle position & size (every player: our overlay is drawn by renderSubs) -----
  var SUBPOS = ['Bottom', 'Low', 'Lower middle', 'Middle', 'High', 'Highest'];
  var SUBSIZE = [['s', 'Small'], ['m', 'Medium (default)'], ['l', 'Large'], ['xl', 'Extra large']];
  function subPos() { var v = store.get('ea_subpos', 1); return v >= 0 && v < SUBPOS.length ? v : 1; }
  function subSize() { var v = store.get('ea_subsize', 'm'); return /^(s|m|l|xl)$/.test(v) ? v : 'm'; }
  var SUBCOLORS = [['white', 'White'], ['yellow', 'Yellow'], ['cyan', 'Cyan']];
  var SUBBACKGROUNDS = [['none', 'Off'], ['dim', 'Translucent'], ['black', 'Black']];
  function applySubStyle() {
    var p = $('player');
    p.setAttribute('data-subpos', String(subPos())); p.setAttribute('data-subsize', subSize());
    p.setAttribute('data-subcolor', store.get('ea_subcolor', 'white'));
    p.setAttribute('data-subbg', store.get('ea_subbg', 'none'));
  }
  function subtitleSyncRow() {
    var o = state.os, ready = o.idx >= 0;
    return { key: 'sync', label: 'Subtitle timing', value: ready ? (o.off >= 0 ? '+' : '') + o.off.toFixed(1) + ' s' : 'Select subtitles first', info: !ready,
      change: function (dir) {
        if (!ready) return;
        var base = o.autoOffset || 0;
        o.userPick = true; o.timingEdited = true;
        o.off = Math.max(base - 15, Math.min(base + 15, Math.round((o.off + dir * 0.5) * 10) / 10));
      } };
  }
  function subtitleAppearanceRows() {
    function styleRow(key, label, options, fallback) {
      var current = store.get(key, fallback), at = options.map(function (entry) { return String(entry[0]); }).indexOf(String(current));
      if (at < 0) at = options.map(function (entry) { return entry[0]; }).indexOf(fallback);
      return { key: key, label: label, value: options[at][1], change: function (dir) {
        var next = options[(at + dir + options.length) % options.length][0];
        store.set(key, next); applySubStyle();
      } };
    }
    return [styleRow('ea_subcolor', 'Text color', SUBCOLORS, 'white'),
      styleRow('ea_subsize', 'Text size', SUBSIZE, 'm'),
      styleRow('ea_subbg', 'Background', SUBBACKGROUNDS, 'none'),
      styleRow('ea_subpos', 'Position', SUBPOS.map(function (label, i) { return [i, label]; }), 1), subtitleSyncRow()];
  }
  function setSubPos(v) { store.set('ea_subpos', v); applySubStyle(); toast('Subtitle position: ' + SUBPOS[v]); }
  // ----- app settings: one row per setting, OK cycles through the choices -----
  var ACCENTS = { pink: '255,61,127', cyan: '0,200,230', violet: '150,110,255', green: '61,220,151', orange: '255,150,50', red: '235,64,64', blue: '64,132,255', gold: '240,190,50', teal: '20,184,166', white: '230,230,238' };
  function applyAccent() {
    var k = store.get('ea_accent', 'pink'), rgb = ED_LITE ? (ACCENTS[k] || ACCENTS.pink) : '232,90,22', p = rgb.split(',');
    if (window.EA_setVars) { window.EA_setVars({ '--accent-rgb': rgb, '--accent': 'rgb(' + rgb + ')' }); return; }        // Tizen 3: no CSS variables (novars.js)
    var r = document.documentElement.style; r.setProperty('--accent-rgb', rgb); r.setProperty('--accent', 'rgb(' + rgb + ')');
  }
  var QOPTS = [['auto', 'Auto'], ['1080', '1080p'], ['720', '720p'], ['480', '480p']];
  var APPSET = [
    ['ea_engine', 'Player engine (Samsung TVs)', 'auto', [['auto', 'Auto (AVPlay on Tizen 4)'], ['avplay', 'Samsung AVPlay'], ['html5', 'Standard HTML5']]],
    ['ea_tlang', 'Titles', 'en', [['en', 'English'], ['romaji', 'Romaji (Japanese)']]],
    ['ea_pz', 'Poster size', 'normal', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']], function () { document.body.className = bodyCls(); }],
    ['ea_airbadge', 'Airing badges (episode countdown)', true, [[true, 'On'], [false, 'Off']], function () { paintAirBadges(); }],
    ['ea_alerts', 'New-episode alerts on the home page', true, [[true, 'On'], [false, 'Off']]],
    ['ea_recs', 'Recommendations on the home page', true, [[true, 'On'], [false, 'Off']]],
    ['ea_ui', 'Look', 'classic', [['classic', 'Classic · low-end devices'], ['modern', 'Modern · better looking']].slice(0, window.EA_NOVARS ? 1 : 2).concat(window.EA_LITE || window.EA_NOVARS ? [] : [['cine', 'Cinematic · Apple TV style']]), function (v) { UI_MODERN = v === 'modern'; UI_CINE = v === 'cine'; document.body.className = bodyCls(); if (state.hero.length) showHero(state.heroIdx, true); if (state.cache[state.mode]) state.rowsDirty = true; }],
    ['ea_intro', 'Opening animation', true, [[true, 'On'], [false, 'Off']]],
    ['ea_start', 'Start on', 'home', [['home', 'Anime'], ['movies', 'Movies'], ['tv', 'TV Shows'], ['live', 'Live TV'], ['sports', 'Sports']]],
    ['ea_autonext', 'Play the next episode automatically', true, [[true, 'On'], [false, 'Off']]],
    ['ea_autoskip', 'Skip intro and recap automatically', false, [[false, 'Off'], [true, 'On']]],
    ['ea_sublang', 'Preferred subtitles', ED_LITE ? 'en' : 'ar', [['ar', 'Arabic'], ['en', 'English'], ['ja', 'Japanese'], ['es', 'Spanish'], ['fr', 'French']]],
    ['ea_audio', 'Default audio (anime)', 'sub', [['sub', 'Japanese (sub)'], ['dub', 'English (dub)']], function (v) { state.audioPref = v; }],
    ['ea_q', 'Default quality (anime)', 'auto', QOPTS],
    ['ea_mq', 'Default quality (movies and TV)', 'auto', [['auto', 'Auto'], ['2160', '4K'], ['1080', '1080p'], ['720', '720p'], ['480', '480p']], function (v) { state.mq = v; }],
    ['ea_hero', 'Rotate featured banners', true, [[true, 'On'], [false, 'Off']]],
    ['ea_adwarn', 'Show an “Ads” tag on sources with popups', true, [[true, 'Show'], [false, 'Hide']]],
    ['ea_noads', 'Movies and TV: try ad-free sources first', false, [[false, 'Off'], [true, 'On']]]
  ];
  if (ED_LITE) APPSET.forEach(function (r) { if (r[0] === 'ea_start') { r[2] = 'movies'; r[3] = [['movies', 'Movies'], ['tv', 'TV Shows'], ['live', 'Live TV'], ['direct', 'Direct stream']]; } });
  // ----- Customize: colour, categories (each can be switched off; at least one stays on), ads -----
  var CATS = [['home', 'ea_c_anime'], ['movies', 'ea_c_movies'], ['tv', 'ea_c_tv'], ['live', 'ea_c_live'], ['sports', 'ea_c_sports'], ['dream', 'ea_c_dream']];
  function catOn(tab) {
    if (tab === 'arabic') return !ED_LITE && (catOn('movies') || catOn('tv'));
    if (tab === 'direct') return ED_LITE;
    if (tab === 'dream') return !ED_LITE && store.get('ea_c_dream', true) !== false;                      // opens an outside website: not in Lite
    if (tab === 'sports') return !ED_LITE && store.get('ea_c_sports', true) !== false;                  // Lite has no hosted players: Matchora's player is one
    if (ED_LITE && (tab === 'home' || tab === 'schedule')) return false;
    if (tab === 'schedule') return catOn('home');                                  // the airing schedule is anime only
    for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === tab) return store.get(CATS[i][1], true) !== false;
    return true;
  }
  function firstCat() { for (var i = 0; i < CATS.length; i++) if (catOn(CATS[i][0])) return CATS[i][0]; return 'search'; }
  function applyCats(v, row) {
    if (!CATS.some(function (c) { return catOn(c[0]); })) { store.set(row[0], true); toast('Keep at least one category on'); }
    paintTabs(); buildChips();
    if (!catOn(state.smode === 'anime' ? 'home' : state.smode)) { state.smode = 'all'; paintTypeChips(); }
    if (!catOn(state.tab) && state.tab !== 'settings') showTab(firstCat(), false);
  }
  var SHOWN = [[true, 'Shown'], [false, 'Hidden']];
  var CUSTOMSET = [
    ['ea_accent', 'Accent colour', 'pink', [['pink', 'Pink'], ['red', 'Red'], ['orange', 'Orange'], ['gold', 'Gold'], ['green', 'Green'], ['teal', 'Teal'], ['cyan', 'Cyan'], ['blue', 'Blue'], ['violet', 'Violet'], ['white', 'White']], applyAccent],
    ['ea_c_anime', 'Anime (and its Schedule)', true, SHOWN, applyCats],
    ['ea_c_movies', 'Movies', true, SHOWN, applyCats],
    ['ea_c_tv', 'TV Shows', true, SHOWN, applyCats],
    ['ea_c_live', 'Live TV (IPTV)', true, SHOWN, applyCats],
    ['ea_c_sports', 'Live Sports', true, SHOWN, applyCats],
    ['ea_c_dream', 'DreamStream (FlyStream)', true, SHOWN, applyCats],
  ];
  function setLabel(row) { var cur = store.get(playbackKey(row[0]), row[2]), o = row[3].filter(function (x) { return String(x[0]) === String(cur); })[0]; return o ? o[1] : String(cur); }
  var livingRoomSettings = {
    ea_autonext: ['Autoplay next episode', 'play', 'Start the next episode after the current one ends.'],
    ea_audio: ['Anime audio', 'vol', 'Choose Japanese audio or the English dub when both are available.'],
    ea_sublang: ['Preferred language', 'cc', 'Look for subtitles in this language when a title starts.'],
    setSubSize: ['Text size', 'cc', 'Adjust the subtitle text for your viewing distance.'],
    setSubPos: ['Position', 'layers', 'Move subtitles higher or lower on the picture.'],
    ea_mq: ['Movies and series', 'film', 'Auto lets the player adapt to your connection.'],
    ea_q: ['Anime', 'anime', 'Set the preferred resolution when the anime source offers a choice.'],
    setAdvanced: ['Advanced settings', 'gear', 'Choose video quality, manage sources, or customize your library.']
  };
  function livingRoomRow(b, key, value) {
    var item = livingRoomSettings[key];
    b.innerHTML = '<span class="setting-label"><i>' + ic(item[1]) + '</i>' + esc(item[0]) + '</span><b>' + esc(value) + '</b>';
    b.__help = item[2];
  }
  function settingsArtwork() {
    var photo = $('settingsScene');
    if (!photo || photo.__artReady || photo.__artLoading) return;
    function draw() {
      if (state.tab !== 'settings' || $('settingsScene') !== photo) return;
      libraryArtwork(photo, popularArtworkChoices('settings'), function (art) {
        if (state.tab === 'settings' && $('settingsScene') === photo) rememberArtwork('settings', art.a);
      });
    }
    draw();
    if (!photo.__artReady && !photo.__artLoading && !photo.__watching) {
      var pending = Object.keys(catalogueRequests);
      photo.__watching = pending.length;
      pending.forEach(function (m) {
        function settled() { photo.__watching--; draw(); }
        catalogueRequests[m].request.then(settled, settled);
      });
    }
  }
  function paintSettingsApp() {
    var everyday = $('setEveryday');
    var quality = $('setQuality'), language = $('setLanguage');
    if (everyday) { everyday.innerHTML = ''; quality.innerHTML = ''; language.innerHTML = ''; settingsArtwork(); }
    var retired = { ea_ui: 1, ea_intro: 1, ea_hero: 1, ea_start: 1, ea_accent: 1 };
    var cbx = $('setCustomize'); if (cbx) { cbx.innerHTML = ''; CUSTOMSET.forEach(function (row, i) { if (!ED_LITE && retired[row[0]]) return; if (ED_LITE && row[0] === 'ea_c_anime') return; var b = el('button', 'setr focusable', '<span>' + esc(row[1]) + '</span><b>' + esc(setLabel(row)) + '</b>'); b.__set = 'c' + i; cbx.appendChild(b); }); }
    var box = $('setApp'); if (!box) return; box.innerHTML = '';
    var LHIDE = { ea_tlang: 1, ea_airbadge: 1, ea_alerts: 1, ea_audio: 1, ea_q: 1, ea_adwarn: 1, ea_noads: 1, ea_autoskip: 1 };
    APPSET.forEach(function (row, i) {
      var key = row[0];
      if ((ED_LITE && LHIDE[key]) || (!ED_LITE && retired[key])) return;
      var b = el('button', 'setr focusable'), target = box;
      if (everyday && livingRoomSettings[key]) {
        livingRoomRow(b, key, setLabel(row));
        target = key === 'ea_q' || key === 'ea_mq' ? quality : key === 'ea_sublang' ? language : everyday;
      } else b.innerHTML = '<span>' + esc(row[1]) + '</span><b>' + esc(setLabel(row)) + '</b>';
      b.__set = i; target.appendChild(b);
    });
    var c = customSrc(), cb = el('button', 'setr focusable', '<span>Custom movie player</span><b>' + (c ? esc(c.name) : 'None') + '</b>'); cb.__set = 'custom'; if (!ED_LITE) box.appendChild(cb);
    if ((UI_CINE || ED_LITE) && cineQ && $('setRail')) cineSearch();
    $('setCustomHelp').textContent = c ? c.url : 'Add a player of your own with an address like https://player.example/movie/{tmdb} ({imdb} {tmdb} {s} {e} are filled in).';
  }

  // ----- Cinematic settings: categories on the left, the options of one category in the middle, an explanation on the right -----
  var SETDESC = {
    ea_accent: 'The colour of buttons, highlights and progress bars across the whole app.',
    ea_c_anime: 'Turn off the categories you never watch. They disappear from the top bar. One always stays on.',
    ea_engine: 'Auto uses Samsung AVPlay on 2018 TVs and the standard player elsewhere. Change it only if playback fails.',
    ea_tlang: 'Show anime titles in English or in Romaji (the Japanese name written in Latin letters).',
    ea_pz: 'How big the posters are in the rows. Smaller shows more titles at once.',
    ea_airbadge: 'A small badge on anime that shows the countdown to the next episode.',
    ea_ui: 'Classic is lightest for older TVs. Modern adds a side rail. Cinematic is the Apple TV style top bar and big banner.',
    ea_start: 'The page that opens when you start the app.',
    ea_autonext: 'When an episode ends, the next one starts by itself after a short countdown.',
    ea_autoskip: 'Jumps over openings and endings when the player knows where they are.',
    ea_hero: 'The big banner at the top changes title every few seconds. Off keeps it still and saves power.',
    ea_noads: 'Movies and TV try the sources with fewer popups before the others.',
  };
  var cineGroup = 0, cineQ = '';
  function cineSearch() {                                                         // Cinematic settings search: while something is typed, every matching option from every category is listed
    var p = $('setPanel'), q = cineQ.trim().toLowerCase(), rows = p.querySelectorAll('.setr'), i, hit = 0, t;
    p.className = p.className.replace(/\s*\bsearching\b/g, '') + (q ? ' searching' : '');
    for (i = 0; i < rows.length; i++) { t = rows[i].textContent.toLowerCase(); var on = q && t.indexOf(q) >= 0; if (on) hit++; rows[i].className = rows[i].className.replace(/\s*\bsmatch\b/g, '') + (on ? ' smatch' : ''); }
    var no = $('setNone'); if (!no) { no = el('div', 'hint'); no.id = 'setNone'; p.insertBefore(no, p.firstChild); }
    no.textContent = q ? (hit ? hit + ' result' + (hit > 1 ? 's' : '') + ' for “' + cineQ.trim() + '”' : 'No setting matches “' + cineQ.trim() + '”') : ''; no.style.display = q ? 'block' : 'none';
  }
  function cineKey(e) { var s = e.__set; if (s === undefined) return ''; var c = typeof s === 'string' && s.charAt(0) === 'c' && s !== 'custom'; var row = s === 'custom' ? null : (c ? CUSTOMSET[+s.slice(1)] : APPSET[s]); return row ? row[0] : ''; }
  function cineDiff() { var n = 0; APPSET.concat(CUSTOMSET).forEach(function (r) { if (String(store.get(r[0], r[2])) !== String(r[2])) n++; }); return n; }
  function cineSettings() {
    if ($('setEveryday') || (!UI_CINE && !ED_LITE)) return;
    var v = $('viewSettings'), p = $('setPanel'), kids = p.children, g = -1, names = [], i, k;
    for (i = 0; i < kids.length; i++) { k = kids[i]; if (k.tagName === 'H3') { g++; names.push(k.textContent.replace(/\s*\(.*\)/, '')); } k.__g = Math.max(g, 0); k.className = k.className.replace(/\s*\bsg\b/g, '') + ' sg'; }
    var rail = $('setRail'), info = $('setInfo');
    if (!rail) { rail = el('div', ''); rail.id = 'setRail'; v.appendChild(rail); info = el('div', ''); info.id = 'setInfo'; v.appendChild(info); }
    if (cineGroup >= names.length) cineGroup = 0;
    var n = cineDiff();
    rail.innerHTML = '<div class="srh">Categories</div><div class="srd">' + (n ? n + ' different from default' : 'Everything is on default') + '</div>';
    var SI = { Customize: 'star', Interface: 'tv', Home: 'home', Support: 'heart', Profile: 'person', Extra: 'film', Stream: 'live', Subtitles: 'cc', Performance: 'fs', Tips: 'info' };
    var sb = el('input', 'focusable'); sb.id = 'setSearch'; sb.type = 'text'; sb.placeholder = 'Search settings'; sb.autocomplete = 'off'; sb.spellcheck = false; sb.value = cineQ; sb.oninput = function () { cineQ = sb.value; cineSearch(); };
    rail.insertBefore(sb, rail.children[2]);
    names.forEach(function (nm, j) { var b = el('button', 'srb focusable', ic(SI[nm.split(' ')[0]] || 'gear') + '<span>' + esc(nm) + '</span>'); b.__rg = j; b.onclick = function () { cineShow(j); }; rail.appendChild(b); });
    cineShow(cineGroup); cineSearch();
  }
  function cineShow(j) {
    cineGroup = j; var kids = $('setPanel').children, i, rb = $('setRail').querySelectorAll('.srb');
    for (i = 0; i < kids.length; i++) kids[i].className = kids[i].className.replace(/\s*\bgon\b/g, '') + (kids[i].__g === j ? ' gon' : '');
    for (i = 0; i < rb.length; i++) rb[i].className = rb[i].className.replace(/\s*\bon\b/g, '') + (i === j ? ' on' : '');
  }
  function cineFocus(e) {
    var info = $('setInfo'); if (!info) return;
    var pc = e; while (pc && pc.parentNode && pc.parentNode.id !== 'setPanel') pc = pc.parentNode;
    if (e.__rg !== undefined) { if (e.__rg !== cineGroup) cineShow(e.__rg); var h = $('setPanel').querySelector('.gon.hint'); info.innerHTML = '<div class="sit">' + esc(e.textContent) + '</div><p>' + esc(h ? h.textContent : '') + '</p><div class="sik">Right: open this category</div>'; return; }
    if (pc && pc.__g !== undefined && pc.__g !== cineGroup) cineShow(pc.__g);
    var sp = e.querySelector ? e.querySelector('span') : null, vb = e.querySelector ? e.querySelector('b') : null, key = cineKey(e), h2 = $('setPanel').querySelector('.gon.hint');
    var title = sp ? sp.textContent : (e.id === 'serverInput' ? 'Stream server address' : e.textContent), val = vb ? vb.textContent : '';
    var row = null; if (e.__set !== undefined && e.__set !== 'custom') { row = String(e.__set).charAt(0) === 'c' ? CUSTOMSET[+String(e.__set).slice(1)] : APPSET[e.__set]; }
    var def = ''; if (row) { var d = row[3].filter(function (x) { return String(x[0]) === String(row[2]); })[0]; def = d ? d[1] : ''; }
    info.innerHTML = '<div class="sit">' + esc(title) + '</div>' + (val ? '<div class="siv">' + esc(val) + '</div>' : '') +
      '<p>' + esc(SETDESC[key] || (h2 ? h2.textContent : '')) + '</p>' + (def ? '<div class="sid">Default · ' + esc(def) + '</div>' : '') +
      '<div class="sik"><b>OK</b> change · <b>Back</b> leave</div>';
  }
  function cineMove(cur, dir) {
    var rail = $('setRail'); if (!rail) return false;
    if (cur.id === 'setSearch' && dir === 'right') { var f0 = $('setPanel').querySelector('.setr.smatch, .gon.focusable, .gon .focusable'); if (f0) setFocus(f0); return true; }
    if (cur.__rg !== undefined) {
      if (dir === 'right') { var f = $('setPanel').querySelector('.gon.focusable, .gon .focusable'); if (f) { setFocus(f); return true; } return true; }
      if (dir === 'left') return true;
      if (dir === 'down' && cur.__rg === rail.querySelectorAll('.srb').length - 1) return true;
      return false;
    }
    if ($('setPanel').contains(cur) && (dir === 'up' || dir === 'down')) {
      var all = $('setPanel').querySelectorAll('.focusable'), list = [], at = -1;
      for (var q = 0; q < all.length; q++) if (all[q].offsetParent !== null) { if (all[q] === cur) at = list.length; list.push(all[q]); }
      if (at >= 0) {
        var nx = list[at + (dir === 'down' ? 1 : -1)];
        if (nx) { setFocus(nx); return true; }
        if (dir === 'up') { var tb = $('tabs').querySelector('.tab.active'); if (tb) setFocus(tb); }
        return true;
      }
    }
    if (dir === 'left' && $('setPanel').contains(cur) && cur.tagName !== 'INPUT') { var rb = rail.querySelectorAll('.srb')[cineGroup]; if (rb) { setFocus(rb); return true; } }
    return false;
  }
  function toggleSettingsAdvanced(show) {
    var b = $('setAdvanced');
    $('tvAdvanced').className = show ? '' : 'hidden';
    b.setAttribute('aria-expanded', show ? 'true' : 'false');
    livingRoomRow(b, 'setAdvanced', show ? 'Hide' : 'Show');
  }
  function cycleAppSetting(i) {
    var cust = typeof i === 'string' && i.charAt(0) === 'c', idx = cust ? +i.slice(1) : i;
    var row = (cust ? CUSTOMSET : APPSET)[idx], cur = store.get(playbackKey(row[0]), row[2]), opts = row[3], at = 0, k;
    for (k = 0; k < opts.length; k++) if (String(opts[k][0]) === String(cur)) at = k;
    var nv = opts[(at + 1) % opts.length][0]; store.set(playbackKey(row[0]), nv); if (row[4]) row[4](nv, row);
    paintSettingsApp(); var kids = $('setPanel').querySelectorAll('.setr'), nb = null; for (var q = 0; q < kids.length; q++) if (kids[q].__set === i) nb = kids[q]; if (nb) setFocus(nb, true);
    if (row[0] === 'ea_hero' && state.hero.length > 1) setHeroList(state.hero);
  }
  function editCustomSource() {
    var c = customSrc() || {};                                                              // the TV keyboard works on input fields: use the two fields in the settings page
    $('setCustomName').value = c.name || ''; $('setCustomUrl').value = c.url || ''; $('setCustomBox').className = ''; setFocus($('setCustomName'));
  }
  // ---- Profiles (start.js owns the screens; these are the Settings entry points) ----
  function paintProf() {
    var box = $('setProf'); if (!box || !window.EA_PROF) return; box.innerHTML = '';
    var p = EA_PROF.current(); if (!p) return;
    var rows = [['switch', 'Profile', p.name, '<span class="pav">' + EA_PROF.avatarOf(p) + '</span>'], ['padd', 'Add a profile', EA_PROF.list().length >= 6 ? 'Up to 6' : '', '']];
    if (EA_PROF.list().length > 1 && EA_PROF.manage) rows.push(['pman', 'Remove another profile', EA_PROF.list().length + ' profiles', '']);
    if (EA_PROF.removeCurrent) rows.push(['pdel', 'Delete this profile', p.name, '']);
    rows.forEach(function (r) { var b = el('button', 'setr focusable', r[3] + '<span>' + esc(r[1]) + '</span><b>' + esc(r[2]) + '</b>'); b.__p = r[0]; box.appendChild(b); });
    paintProfBtn();
  }
  function paintProfBtn() {
    var b = $('navProf'), p = window.EA_PROF && EA_PROF.current();
    if (!b) return;
    var art = p && (p.img || (p.av && p.av !== 'ninja')) ? EA_PROF.avatarOf(p) : ic('profile');
    b.innerHTML = window.TVDrawer ? '<span class="drawer-avatar">' + art + '</span><span>' + esc(p && p.name || 'Profile') + '</span>' : art;
    b.title = p && p.name ? 'Profile · ' + p.name : 'Profile';
    b.setAttribute('aria-label', b.title);
  }
  function profAct(k) {
    if (k === 'switch') { EA_PROF.switchTo(); return; }
    if (k === 'padd') { if (EA_PROF.list().length >= 6) { toast('Up to 6 profiles — remove one first'); return; } EA_PROF.add(); return; }
    if (k === 'pman') { EA_PROF.manage(function () { paintProf(); var b = $('setProf').querySelector('button'); if (b) setFocus(b); }); return; }
    if (k === 'pdel' && EA_PROF.removeCurrent) { EA_PROF.removeCurrent(); return; }
    if (k === 'pdel') {
      if (!state.pdelAsk) { state.pdelAsk = true; paintProf(); clearTimeout(state.pdelT); state.pdelT = setTimeout(function () { state.pdelAsk = false; paintProf(); }, 4000); return; }
      state.pdelAsk = false; var cur = EA_PROF.current();
      var go = function () { EA_PROF.remove(cur.id); try { sessionStorage.setItem('ea_switch', '1'); } catch (e) { /* ignore */ } location.reload(); };
      if (cur.pin) EA_PROF.verify(go); else go();
    }
  }
  // ---- Settings -> Home rows ----
  function homeRowTitles() {
    var t = [], c = state.cache.anime; if (c && c.rows) c.rows.forEach(function (r) { t.push(r.title); });
    ['Continue Watching', 'New episodes for you', 'Because you watched'].forEach(function (x) { if (t.indexOf(x) < 0) t.push(x); });
    var pr = store.get('ea_rows', null), order = pr && pr.order || [];
    t.sort(function (a, b) { var x = order.indexOf(a), y = order.indexOf(b); return (x < 0 ? 999 : x) - (y < 0 ? 999 : y); });
    return t;
  }
  function openRows(keep) {
    var box = $('setXBox'); state.xk = 'rows'; clearInterval(state.xPoll);
    var pr = store.get('ea_rows', null) || { hide: {}, order: [] }, titles = homeRowTitles();
    pr.order = titles; store.set('ea_rows', pr);
    var h = '<p class="hint">Choose which rows appear on the Anime home page and in what order. Hidden rows are not loaded or drawn.</p>';
    var SPECIAL = { 'Continue Watching': 1, 'New episodes for you': 1, 'Because you watched': 1 };
    titles.forEach(function (t, i) { h += '<div class="rrow"><span class="rt">' + esc(t) + (SPECIAL[t] ? ' <i>(always at the top)</i>' : '') + '</span><button class="btn focusable" data-i="' + i + '" data-a="tog">' + (pr.hide[t] ? 'Hidden' : 'Shown') + '</button>' + (SPECIAL[t] ? '' : '<button class="btn focusable" data-i="' + i + '" data-a="up">Up</button><button class="btn focusable" data-i="' + i + '" data-a="dn">Down</button>') + '</div>'; });
    h += '<div class="setrow"><button id="xClose" class="btn primary focusable">Done</button></div>';
    box.innerHTML = h; box.className = '';
    var bs = box.querySelectorAll('button[data-a]'); for (var i = 0; i < bs.length; i++) bs[i].__rows = { i: +bs[i].getAttribute('data-i'), a: bs[i].getAttribute('data-a') };
    var f = keep ? box.querySelector('button[data-i="' + keep.i + '"][data-a="' + keep.a + '"]') : box.querySelector('button[data-a]'); setFocus(f || $('xClose'));
  }
  function rowsAct(r) {
    var pr = store.get('ea_rows', null) || { hide: {}, order: [] }, t = pr.order, i = r.i;
    if (r.a === 'tog') pr.hide[t[i]] = !pr.hide[t[i]] ? 1 : 0;
    else if (r.a === 'up' && i > 0) { var x = t[i]; t[i] = t[i - 1]; t[i - 1] = x; i--; }
    else if (r.a === 'dn' && i < t.length - 1) { var y = t[i]; t[i] = t[i + 1]; t[i + 1] = y; i++; }
    store.set('ea_rows', pr); state.rowsDirty = true; openRows({ i: i, a: r.a });
  }
  function addAddon(url, name, st) {
    var l = userAddons().filter(function (x) { return x.url !== url; }); l.unshift({ url: url, name: name || hostOf(url), st: st !== false }); store.set('ea_addons', l.slice(0, 8));
  }
  // ---- Settings -> Extra sources (all optional) ----
  function paintExtras() {
    var box = $('setExtra'); if (!box) return; box.innerHTML = '';
    var d = debridCfg(), l = addonList(), c = cineproUrl();
    [['debrid', 'Debrid service', d ? debridName(d.p) + ' · connected' : 'None'], ['addons', 'Add-ons (Stremio / Nuvio)', l.length + ' on' + (userAddons().length ? ' · ' + userAddons().length + ' yours' : ' · preinstalled')], ['cinepro', 'CinePro Core server', c ? hostOf(c) : 'None'], ['p2p', 'P2P (peer-to-peer) streams', p2pOn() ? 'On' : 'Off'], ['p2psrv', 'P2P streaming server', p2pServer() ? hostOf(p2pServer()) : 'None']].filter(function (r) { return !(ED_LITE && r[0] === 'cinepro'); }).forEach(function (r) {
      var b = el('button', 'setr focusable', '<span>' + r[1] + '</span><b>' + esc(r[2]) + '</b>'); b.__x = r[0]; box.appendChild(b);
    });
  }
  function closeExtra() { clearInterval(state.xPoll); state.xPoll = null; $('setXBox').className = 'hidden'; $('setXBox').innerHTML = ''; state.xk = null; paintExtras(); }
  function openExtra(kind) {
    var box = $('setXBox'); clearInterval(state.xPoll); state.xk = kind; state.xProv = (debridCfg() || { p: 'rd' }).p;
    var h = '';
    if (kind === 'debrid') {
      h = '<p class="hint">Use your own debrid account to play torrent entries that your add-ons list. The key stays on this device and is sent with each request; our server never stores it. Only files the service already has cached play.</p>' +
        '<button id="xProv" class="btn focusable"></button><input id="xKey" class="focusable" type="text" placeholder="API key" autocomplete="off" spellcheck="false">' +
        '<div class="setrow"><button id="xSave" class="btn primary focusable">Save and check</button><button id="xPhone" class="btn focusable">Send from phone</button><button id="xRemove" class="btn focusable">Remove</button><button id="xClose" class="btn focusable">Close</button></div>';
    } else if (kind === 'addons') {
      h = '<p class="hint">' + PRE.map(function (p) { return p.name; }).join(', ') + ' are <b>already preinstalled</b> and on. Switch one off here with OK, or remove or add it from your phone (Send from phone). Add your own below, or scan the QR code with Send from phone to sign in to your Stremio account and bring your add-ons. Stremio and Nuvio add-ons both work: paste the add-on\'s address (the link that ends in manifest.json). Add-ons are optional extra sources and are never required to play anything.</p><div id="xList"></div>' +
        '<input id="xUrl" class="focusable" type="text" placeholder="https://your-addon.example/manifest.json" autocomplete="off" spellcheck="false">' +
        '<div class="setrow"><button id="xSave" class="btn primary focusable">Add</button><button id="xPhone" class="btn focusable">Send from phone</button><button id="xClose" class="btn focusable">Close</button></div>';
    } else if (kind === 'p2psrv') {
      h = '<p class="hint">P2P titles (torrents from your add-ons) play through a streaming server you run yourself: the free Stremio service on a computer in your home (it listens on port 11470). Enter its address, for example http://192.168.1.20:11470. A debrid service works too and needs no server.</p>' +
        '<input id="xUrl" class="focusable" type="text" placeholder="http://192.168.1.20:11470" autocomplete="off" spellcheck="false">' +
        '<div class="setrow"><button id="xSave" class="btn primary focusable">Save</button><button id="xRemove" class="btn focusable">Remove</button><button id="xClose" class="btn focusable">Close</button></div>';
    } else {
      h = '<p class="hint">CinePro Core is an open-source streaming API that you (or someone you trust) host. Enter its address, for example https://cinepro.example. It is an optional extra source.</p>' +
        '<input id="xUrl" class="focusable" type="text" placeholder="https://your-cinepro.example" autocomplete="off" spellcheck="false">' +
        '<div class="setrow"><button id="xSave" class="btn primary focusable">Save</button><button id="xPhone" class="btn focusable">Send from phone</button><button id="xRemove" class="btn focusable">Remove</button><button id="xClose" class="btn focusable">Close</button></div>';
    }
    box.innerHTML = h + '<div id="xInfo" class="hint"></div><div id="xQr"></div>'; box.className = '';
    if (kind === 'debrid') { paintProv(); $('xKey').value = ''; setFocus($('xKey')); }
    else { if (kind === 'addons') paintAddonList(); else $('xUrl').value = kind === 'p2psrv' ? store.get('ea_p2psrv', '') : cineproUrl(); setFocus($('xUrl')); }
  }
  function paintProv() { $('xProv').textContent = 'Service: ' + debridName(state.xProv); }
  function paintAddonList() {
    var l = userAddons(), box = $('xList'); box.innerHTML = '';
    var gone = 0; PRE.forEach(function (p) { var s = preState(p.id); if (s === 'gone') { gone++; return; } var b = el('button', 'setr focusable', '<span>' + esc(p.name) + ' <small>preinstalled' + (p.note ? ' · ' + esc(p.note) : '') + '</small></span><b>' + (s === 'on' ? 'On' : 'Off') + '</b>'); b.__pre = p.id; box.appendChild(b); });
    if (gone) { var rb = el('button', 'setr focusable', '<span>Restore preinstalled add-ons</span><b>' + gone + ' removed</b>'); rb.id = 'xRestore'; box.appendChild(rb); }
    l.forEach(function (x, i) { var b = el('button', 'setr focusable', '<span>' + esc(x.name) + '</span><b>Remove</b>'); b.__xdel = i; box.appendChild(b); });
  }
  function xmsg(t) { var i = $('xInfo'); if (i) i.textContent = t; toast(t); }
  function saveExtra() {
    var k = state.xk;
    if (k === 'debrid') {
      var key = $('xKey').value.trim(); if (key.length < 8) { xmsg('Paste your API key first'); return; }
      xmsg('Checking the key…');
      api({ action: 'debrid_check' }, { headers: { 'x-debrid': state.xProv + ':' + key } }).then(function (r) {
        store.set('ea_debrid', { p: state.xProv, k: key });
        xmsg(debridName(state.xProv) + ' connected' + (r.user ? ' as ' + r.user : '') + (r.premium === false ? ' — but the account is not premium' : ''));
        $('xKey').value = ''; paintExtras();
      }).catch(function (e) { xmsg('Could not use that key: ' + e.message); });
    } else if (k === 'addons') {
      var u = $('xUrl').value.trim(); if (!/^(https?|stremio):\/\/\S+$/i.test(u)) { xmsg('Enter the add-on address (https://…/manifest.json)'); return; }
      xmsg('Checking the add-on…');
      api({ action: 'addon_check', url: u }).then(function (r) {
        if (r.streams === false && !ED_LITE) { xmsg((r.name || 'That add-on') + ' does not provide streams'); return; }
        addAddon(u, r.name, r.streams !== false); $('xUrl').value = ''; paintAddonList(); paintExtras();
        xmsg(r.name + ' added' + (r.config ? ' (it may need configuring on its own page first)' : ''));
      }).catch(function (e) { xmsg('Could not use that add-on: ' + e.message); });
    } else if (k === 'p2psrv') {
      var ps = $('xUrl').value.trim(); if (!/^(https?:\/\/)?[^\s\/]+(:\d+)?\/?$/i.test(ps)) { xmsg('Enter the server address, e.g. http://192.168.1.20:11470'); return; }
      store.set('ea_p2psrv', ps); paintExtras(); xmsg('P2P streaming server saved');
    } else {
      var c = $('xUrl').value.trim();
      if (!/^https?:\/\/\S+$/i.test(c)) { xmsg('Enter the server address (https://…)'); return; }
      store.set('ea_cinepro', c); paintExtras(); xmsg('CinePro Core saved');
    }
  }
  function removeExtra() {
    if (state.xk === 'debrid') { store.set('ea_debrid', null); xmsg('Debrid service removed'); }
    else if (state.xk === 'p2psrv') { store.set('ea_p2psrv', ''); $('xUrl').value = ''; xmsg('P2P streaming server removed'); }
    else if (state.xk === 'cinepro') { store.set('ea_cinepro', ''); $('xUrl').value = ''; xmsg('CinePro Core removed'); }
    if (state.mvia === 'addon' && !hasExtra()) { state.mvia = 'auto'; store.set(playbackKey('ea_msrc'), 'auto'); }
    paintExtras();
  }
  function phoneExtra() {                                                          // like the IPTV "Add with your phone": scan the QR, type there, it arrives here
    var kind = state.xk; clearInterval(state.xPoll); $('xInfo').textContent = 'Getting a code…';
    api({ action: 'pair_start' }).then(function (p) {
      if (state.xk !== kind) return;
      $('xInfo').textContent = 'On your phone open ' + p.url.replace(/^https?:\/\//, '') + ' and enter the code ' + p.code + ' (or scan the QR code), then choose ' + (kind === 'debrid' ? 'Debrid key' : kind === 'addons' ? 'Stremio account or Add-on' : 'CinePro') + '.';
      if (EA.qr) EA.qr($('xQr'), p.url + '?code=' + p.code + (ED_LITE ? '&lite=1' : '') + (kind === 'addons' ? '&kind=stremio' : kind === 'debrid' ? '&kind=debrid' : ''));
      var until = Date.now() + p.expiresIn * 1000;
      state.xPoll = setInterval(function () {
        if (Date.now() > until) { clearInterval(state.xPoll); $('xInfo').textContent = 'The code expired. Press Send from phone again.'; return; }
        api({ action: 'pair_poll', code: p.code }).then(function (x) {
          if (x.status === 'expired') { clearInterval(state.xPoll); $('xInfo').textContent = 'The code expired. Press Send from phone again.'; return; }
          if (x.status !== 'ok' || !x.playlist) return;
          clearInterval(state.xPoll); var d = x.playlist;
          if (d.type === 'debrid') { store.set('ea_debrid', { p: d.p, k: d.k }); xmsg(debridName(d.p) + ' key received'); }
          else if (d.type === 'addon') { addAddon(d.url, hostOf(d.url)); xmsg('Add-on received'); if (state.xk === 'addons') paintAddonList(); }
          else if (d.type === 'stremio') { applyStremio(d); xmsg('Stremio add-ons received: ' + (d.addons || []).length); if (state.xk === 'addons') paintAddonList(); }
          else if (d.type === 'cinepro') { store.set('ea_cinepro', d.url); xmsg('CinePro Core received'); }
          paintExtras();
        }).catch(function () {});
      }, 3000);
    }).catch(function (e) { $('xInfo').textContent = e.message; });
  }
  function applyStremio(d) {                                                      // add-ons from the phone's Stremio sign-in: replace the ones synced last time, keep the ones typed in, never touch Torrentio/Comet/Peerflix except as asked
    var keep = userAddons().filter(function (x) { return !x.stremio; }), add = [];
    (d.addons || []).slice(0, 20).forEach(function (x) { if (x && /^https?:\/\/\S+$/i.test(x.url || '') && !PRE.some(function (p) { return p.url === x.url; })) add.push({ url: x.url, name: String(x.name || hostOf(x.url)).slice(0, 60), stremio: 1, st: x.st !== false, sub: !!x.sub }); });
    store.set('ea_addons', add.concat(keep).slice(0, 12));
    if (d.pre) PRE.forEach(function (p) { if (d.pre[p.id] === false) setPre(p.id, 'gone'); else if (d.pre[p.id] === true && preState(p.id) === 'gone') setPre(p.id, 'on'); });
  }
  function saveCustomSource() {
    var n = $('setCustomName').value.trim(), u = $('setCustomUrl').value.trim();
    if (!u) { store.set('ea_custom_src', null); if (state.mvia === 'custom') { state.mvia = 'auto'; store.set(playbackKey('ea_msrc'), 'auto'); } toast('Custom player removed'); }
    else if (!PopcornStreamHealth.customTemplates(u).length) { toast('Use HTTPS templates with {imdb} or {tmdb}; separate alternatives with |'); return; }
    else { store.set('ea_custom_src', { name: n || 'Custom', url: PopcornStreamHealth.customTemplates(u).join(' | ') }); toast('Custom embed links saved'); }
    $('setCustomBox').className = 'hidden'; paintSettingsApp(); setFocus($('setApp').lastChild);
  }
  function resetAppSettings() {
    cardPrefs = Object.create(null);
    APPSET.forEach(function (row) { try { localStorage.removeItem(playbackKey(row[0])); } catch (e) { /* ignore */ } });
    ['ea_custom_src', 'ea_adseen', 'ea_lite', 'ea_subpos', 'ea_subsize', 'ea_subcolor', 'ea_subbg', 'ea_live_set'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    state.audioPref = 'sub'; state.mq = 'auto'; state.mvia = ED_LITE ? 'best' : 'auto'; store.set(playbackKey('ea_msrc'), state.mvia); applyAccent(); applySubStyle(); paintSettingsApp(); paintSetSubs(); toast('Settings reset (playlists, favorites and progress are kept)');
  }
  function paintSetSubs() {
    if ($('setEveryday')) {
      livingRoomRow($('setSubPos'), 'setSubPos', SUBPOS[subPos()]);
      livingRoomRow($('setSubSize'), 'setSubSize', optName(SUBSIZE, subSize()));
    } else {
      $('setSubPos').innerHTML = 'Subtitle position · ' + SUBPOS[subPos()]; $('setSubSize').innerHTML = 'Subtitle size · ' + optName(SUBSIZE, subSize());
    }
    $('setLite').innerHTML = ic(LITE ? 'check' : 'unplug') + (LITE ? ' Fast mode: On' : ' Fast mode: Off');
  }
  var SPEEDS = [0.75, 1, 1.25, 1.5, 2];
  function menuRows() {                                              // the hosted-player menu also gets the subtitle layers row (beta)
    var rows = menuRows0();
    if (rows && isVid(state.anime) && state.embed) { var at = rows.length; rows.forEach(function (r, i) { if (r && r.key === 'subs' && at === rows.length) at = i + 1; }); rows.splice(at, 0, layerRow()); }
    var basic = { audio: 1, subs: 1 };
    if (state.menuPage === 'servers') return serverChoices();
    if (state.menuPage === 'appearance') return subtitleAppearanceRows();
    rows = rows.filter(function (r) { return r && (state.menuPage === 'advanced' ? !basic[r.key] : basic[r.key]); });
    if (state.menuPage === 'advanced') {
      if (state.embed) rows.unshift({ label: 'Provider controls', value: 'Open', change: vcFocus, action: true });
      if (state.embed && state.embeds[(state.embedIdx || 0) + 1]) rows.unshift({ label: 'Next server', value: 'Try', change: function () { closeMenu(); hostedFailure('the player could not open', true); }, action: true });
      if (!state.embed && document.pictureInPictureEnabled) rows.push({ label: 'Picture in picture', value: 'Open', change: togglePip, action: true });
      if (!state.embed && video.webkitShowPlaybackTargetPicker) rows.push({ label: 'AirPlay', value: 'Open', change: airplay, action: true });
    } else {
      rows.push({ key: 'appearance', label: 'Subtitle appearance', value: 'Open', action: true, change: function () { changeMenuPage('appearance'); } });
      rows.push({ key: 'advanced', label: 'Advanced', value: 'Open', action: true, change: function () { changeMenuPage('advanced'); } });
    }
    return rows;
  }
  function changeMenuPage(page) { state.menuPage = page; state.menuIdx = 0; renderMenu(); }
  function backMenu() {
    if (state.menuPage === 'servers') changeMenuPage('advanced');
    else if (state.menuPage === 'appearance') {
      changeMenuPage(''); state.menuIdx = state.menuRows.map(function (r) { return r.key; }).indexOf('appearance'); renderMenu();
    } else if (state.menuPage === 'advanced') changeMenuPage('');
    else closeMenu();
  }
  function serverChoices() {
    var movie = isVid(state.anime), current = movie ? state.mvia : state.via || 'auto';
    var options = movie ? srcOpts() : SOURCES.map(function (k) { return [k, SRC_NAMES[k] || k]; });
    options = options.slice().sort(function (a, b) { return a[0] === 'auto' ? -1 : b[0] === 'auto' ? 1 : 0; });
    return options.map(function (o) {
      return { label: o[0] === 'auto' ? 'Automatic' : o[1], value: o[0] === current ? 'Selected' : '', action: true,
        change: function () {
          if (current === o[0]) { backMenu(); return; }
          if (movie) { state.mvia = o[0]; store.set(playbackKey('ea_msrc'), o[0]); } else state.via = o[0];
          var at = state.embed ? (isCin() ? cinNow() : state.embedResume) : video.currentTime;
          closeMenu(); play(state.anime, state.ep, at > 1 ? at : 0, true);
        } };
    });
  }
  function movieAudioRow() {
    if (state.embed) return { key: 'audio', label: 'Audio', value: 'Provider controls', action: true, change: vcFocus };
    var h = state.hls, tracks = h && h.audioTracks && h.audioTracks.length ? h.audioTracks : video.audioTracks;
    if (!tracks || !tracks.length) return { key: 'audio', label: 'Audio', value: 'Original', info: true };
    var idx = h && tracks === h.audioTracks ? h.audioTrack : 0;
    for (var i = 0; i < tracks.length; i++) if (tracks[i].enabled) idx = i;
    idx = Math.max(0, Math.min(tracks.length - 1, idx));
    var tr = tracks[idx];
    return { key: 'audio', label: 'Audio', value: tr.name || tr.label || tr.lang || tr.language || 'Track ' + (idx + 1), info: tracks.length < 2,
      change: function (dir) {
        var next = (idx + dir + tracks.length) % tracks.length;
        if (h && tracks === h.audioTracks) h.audioTrack = next;
        else for (var k = 0; k < tracks.length; k++) tracks[k].enabled = k === next;
      } };
  }
  function menuRows0() {
    var opts = qualityOptions(), qi = curQualityIndex(opts);
    var movie = isVid(state.anime);
    var vias = movie ? srcOpts().map(function (o) { return o[0]; }) : SOURCES, cur = movie ? (state.mvia || 'auto') : (state.via || 'auto'), vi = Math.max(0, vias.indexOf(cur));
    var names = movie ? (function () { var n = {}; srcOpts().forEach(function (o) { n[o[0]] = o[1]; }); return n; })() : SRC_NAMES;
    function srcLabel(k) {                                          // SourceIQ status: Recommended / Reliable / Untested / Temporarily unavailable
      if (movie) { var real = SERVERS.filter(function (o) { return o[0] === k; })[0]; return (names[k] || k) + (real ? '  (' + real[2].split(' ')[0] + ')' : ''); }
      if (k === 'auto') return 'Auto · ' + (SRC_NAMES[iq.order(SRC_KEYS)[0]] || 'AnimeX') + ' first';
      var st = iq.status(k, SRC_KEYS); return (SRC_NAMES[k] || k) + (st && st.short ? ' · ' + st.short : '');
    }
    var litePre = ED_LITE ? [{ key: 'sources', label: 'Sources', value: (state.liteList || []).length + ' found', action: true, change: openSources }] : [];
    var srcRow = { key: 'source', label: movie ? 'Server' : 'Source', value: cur === 'auto' ? 'Automatic' : srcLabel(vias[vi]), action: true,
      change: function () { changeMenuPage('servers'); } };
    function subRow() {
      var so = subOptions(), loading = state.os.osLoading && !state.os.osLoaded;
      return { key: 'subs', label: 'Subtitles', value: so.opts[so.cur].label + (loading ? ' · loading…' : ''),
        change: function (dir) {
          if (!state.os.osLoaded && !state.os.osLoading) { osFetchList(); toast('Fetching OpenSubtitles…'); }
          var n = (so.cur + dir + so.opts.length) % so.opts.length; so.opts[n].apply();
        } };
    }
    function timerRow() {                                             // plain players: subtitles run on a timer the viewer starts with the film
      var m = state.mclock, on = !!(m && m.on);
      return { key: 'timer', label: 'Subtitle timer', value: on ? 'Running ' + fmt(mNow()) + ' · OK pauses · Left rewinds 10 s' : (m && m.t > 0 ? 'Paused ' + fmt(m.t) + ' · OK resumes' : 'Press OK when the film starts'),
        change: function (dir) { if (dir < 0) mBack(10); else mToggle(); } };
    }
    function fileRow() {                                              // which file of the chosen language (OpenSubtitles #1..#n / stream track)
      var o = state.os; if (o.idx < 0) return null;
      var lang = o.items[o.idx].lang, group = itemsOf(lang); if (group.length < 2) return null;
      var pos = group.indexOf(o.idx), it = o.items[o.idx];
      return { key: 'file', label: 'Subtitle file', value: (it.short || it.label) + ' (' + (pos + 1) + '/' + group.length + ')',
        change: function (dir) { o.userPick = true; o.off = 0; var ni = group[(pos + dir + group.length) % group.length]; subSelect(ni); rememberSub(ni); } };
    }
    if (movie && state.embed) {
      if (state.embedKind === 'vidcore') return isCin() ? [srcRow, movieAudioRow(), subRow(), fileRow(),
        { key: 'q', label: 'Quality', value: 'Provider controls', action: true, change: vcFocus }] : [srcRow, movieAudioRow(),
        subRow(), fileRow(), timerRow(),
        { key: 'q', label: 'Quality', value: 'Provider controls', action: true, change: vcFocus }];
      return [srcRow, movieAudioRow(), subRow(), fileRow(),
        { key: 'q', label: 'Quality', value: optName(MOVIE_QUALITIES, String(state.mq)),
          change: function (dir) {
            var qs = MOVIE_QUALITIES.map(function (o) { return o[0]; }), n = qs[(qs.indexOf(String(state.mq)) + dir + qs.length) % qs.length];
            state.mq = n; store.set(playbackKey('ea_mq'), n); var at = cinNow(); closeMenu(); toast('Quality: ' + optName(MOVIE_QUALITIES, n)); play(state.anime, state.ep, at > 5 ? at : 0, true);
          } }];
    }
    var rows = [
      { key: 'quality', label: 'Quality', value: opts.length ? opts[qi].label : (qHeight() ? qHeight() + 'p' : 'Source quality'), info: opts.length < 2,
        change: function (dir) { if (opts.length < 2) { toast('This source has a single quality'); return; }
          var n = (qi + dir + opts.length) % opts.length; opts[n].apply(); store.set(playbackKey(movie ? 'ea_mq' : 'ea_q'), String(opts[n].pref)); if (movie) state.mq = String(opts[n].pref); setQualityLabel(); toast('Quality: ' + opts[n].label); } }
    ];
    if (!movie) rows.push({ key: 'audio', label: 'Audio', value: audioCur() === 'dub' ? 'English (dub)' : 'Japanese (sub)', change: function () { setAudio(audioCur() === 'dub' ? 'sub' : 'dub'); } });
    else rows.push(movieAudioRow());
    rows.push(subRow());
    var fr = fileRow(); if (fr) rows.push(fr);
    rows.push({ key: 'speed', label: 'Speed', value: (state.speed || 1) + '×', change: function (dir) {
      var i = Math.max(0, SPEEDS.indexOf(state.speed || 1)); state.speed = SPEEDS[(i + dir + SPEEDS.length) % SPEEDS.length]; video.playbackRate = state.speed; } });
    if (litePre.length && movie) rows.push(litePre[0]);
    if (!state.anime.direct) rows.push(srcRow);
    return rows;
  }
  function renderMenu() {
    var rows = menuRows().filter(Boolean), box = $('mrows'); box.innerHTML = '';
    if (state.menuIdx >= rows.length) state.menuIdx = rows.length - 1;
    state.menuRows = rows;
    var appearance = state.menuPage === 'appearance';
    if (appearance) $('player').setAttribute('data-sub-preview', '1');
    else $('player').removeAttribute('data-sub-preview');
    $('pmenu').querySelector('.mhint').textContent = appearance && state.embed ?
      'Styles apply to Popcorn subtitles. Change the provider’s captions in its own player.' :
      (appearance ? 'Left / Right change · Back to playback settings' : 'Up/Down select · Left/Right or OK change · Back close');
    $('pmenu').querySelector('.mhead').textContent = appearance ? 'Subtitle appearance' : state.menuPage === 'servers' ? 'Choose a source' : state.menuPage === 'advanced' ? 'Advanced playback' : 'Playback settings';
    rows.forEach(function (r, i) {
      var d = el('div', 'mrow' + (i === state.menuIdx ? ' sel' : ''), '<span class="ml">' + esc(r.label) + '</span><span class="mv">' + (r.info || r.action ? '' : ic('left') + ' ') + esc(r.value) + (r.info ? '' : ' ' + ic('right')) + '</span>');
      d.onclick = function (event) { event.stopPropagation(); state.menuIdx = i; if (r.change && !r.info) r.change(1); if (!$('pmenu').className.match(/hidden/)) renderMenu(); };
      box.appendChild(d);
    });
    var selected = box.children[state.menuIdx];
    if (selected && selected.offsetTop + selected.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = selected.offsetTop + selected.offsetHeight - box.clientHeight;
    if (selected && selected.offsetTop < box.scrollTop) box.scrollTop = selected.offsetTop;
  }
  function openMenu() { state.menuPage = ''; state.menuIdx = 0; if (!state.os.osLoaded && !state.os.osLoading && state.anime) osFetchList(); state.menuOpen = true; $('pmenu').className = ''; renderMenu(); hud(); clearTimeout(state.hudTimer); }
  function closeMenu() {
    state.hudIdx = -1; hudPaint(); state.menuOpen = false; $('pmenu').className = 'hidden'; $('player').removeAttribute('data-sub-preview'); hud();
    if (!state.embed && state.skip && video.readyState >= 1) updateSkip(video.currentTime);
  }
  function menuKey(k) {
    var n = state.menuRows.length;
    if (k === KEY.UP) state.menuIdx = (state.menuIdx + n - 1) % n;
    else if (k === KEY.DOWN) state.menuIdx = (state.menuIdx + 1) % n;
    else if (k === KEY.LEFT) { var left = state.menuRows[state.menuIdx]; if (left.change && !left.info && !left.action) left.change(-1); }
    else if (k === KEY.RIGHT || k === KEY.ENTER) { var right = state.menuRows[state.menuIdx]; if (right.change && !right.info) right.change(1); }
    else return;                                                                  // only Back closes it
    if (state.menuOpen) renderMenu();
  }
  function startVideo(d, startAt, tk) {
    state.finishToken = tk; clearTracks();
    state.src = d; state.pPlay = { key: d.key, t0: performance.now(), ok: false, failed: false }; qInit(); state.playFail = false; guardStart(); state.triedProxy = false; state.startAt = startAt; state.qIdx = 0; state.menuOpen = false; $('pmenu').className = 'hidden'; $('player').removeAttribute('data-sub-preview');
    // Subtitle tracks from the stream are fetched through the API (CORS-open) and drawn by our overlay (exact sync)
    state.srcAudio = d.audio || 'sub';
    subSetStream(d.subtitles || []);
    subAuto();
    startSubLoop();
    if (!d.hardsub || preferredSub() === 'ar' || (d.subtitles && d.subtitles.length)) osFetchList();
    var isHls = d.type === 'hls' || /m3u8/i.test(d.url);
    var safariNative = IS_SAFARI && isHls && !!video.canPlayType('application/vnd.apple.mpegurl') && d.provider !== 'direct';          // Safari (Mac, iPad) plays HLS natively: smoother and AirPlay-ready
    if (isHls && window.Hls && Hls.isSupported() && !safariNative && !(window.AVP && AVP.use())) {   // Samsung AVPlay (avp.js) plays HLS itself
      state.hls = newHls();
      state.hls.loadSource(d.url);
      state.hls.attachMedia(video);
      state.netRetry = 0; state.mediaRetry = 0;
      state.hls.on(Hls.Events.ERROR, function (_, e) {                       // self-heal before giving up
        if (!e.fatal) return;
        if (state.src && state.src.provider === 'direct' && !state.triedProxy && /manifestLoad|levelLoad/.test(e.details || '') && fallbackToProxy()) return;      // a typed-in address that the browser may not read (no cross-origin permission): the relay at once
        if (e.type === Hls.ErrorTypes.NETWORK_ERROR && state.netRetry++ < 3) { state.hls.startLoad(); return; }
        if (e.type === Hls.ErrorTypes.MEDIA_ERROR && state.mediaRetry++ < 3) { state.hls.recoverMediaError(); return; }
        if (!fallbackToProxy() && !streamDead()) showPlayFail(e.details || 'playback error', video.currentTime);
      });
    } else {
      video.src = d.url; // native HLS (Tizen/Safari) or mp4
    }
    video.onloadedmetadata = function () {
      if (startAt > 5 && startAt < video.duration - 30) video.currentTime = startAt;
    };
    setQualityLabel();
    var pr = video.play(); if (pr && pr.catch) pr.catch(function () { pmsg('Press Enter / Space to play', false); });
    clearTimeout(state.startTimer);                                          // never started after 25s: other route, then next source
    state.startTimer = setTimeout(function startCheck() {
      if (tk !== state.token || state.view !== 'player' || video.paused || video.readyState >= 3 || video.currentTime > 0.5) return;
      if (fallbackToProxy()) { toast('Slow source — switching route'); state.startTimer = setTimeout(startCheck, 20000); } else streamDead();
    }, 25000);
  }
  video.addEventListener('playing', function () {
    if (state.liveOn || state.embed || state.view !== 'player') return;
    clearTimeout(state.waitTimer); pmsg('', false); paintPlayBtn();
    if (state.pq && state.pq.waitAt) { state.pq.stallMs += Date.now() - state.pq.waitAt; state.pq.waitAt = 0; }
    var p = state.pPlay;
    if (p && !p.ok && p.key && state.anime && !isVid(state.anime)) { p.ok = true; iq.recordPlay(p.key, true, performance.now() - p.t0); rememberTitleServer(state.anime, p.key); }      // time to first frame
  });
  video.addEventListener('pause', function () { if (state.liveOn || state.embed) return; paintPlayBtn(); hud(); });
  video.addEventListener('waiting', function () {
    if (state.liveOn || state.embed || state.view !== 'player') return;
    pmsg('', true);
    if (state.pq && state.pPlay && state.pPlay.ok && !state.pq.waitAt && !video.seeking) { state.pq.stalls++; state.pq.waitAt = Date.now(); }       // a stall (not a seek)
    clearTimeout(state.waitTimer);                                           // stalled for 15s -> try the server relay once
    state.waitTimer = setTimeout(function () { if (state.view === 'player' && video.readyState < 3 && !video.paused) { if (fallbackToProxy()) toast('Slow connection — switching route'); } }, 15000);
  });
  video.addEventListener('volumechange', function () { store.set('ea_vol', { v: video.volume, m: video.muted }); });
  // Look up the next episode's stream while this one plays, so "next episode" starts instantly
  function movieSourceParams(a, ep, startAt) {
    return ext({ action: 'movie_sources', via: isTv(a) && state.mvia === 'archive' ? 'auto' : state.mvia || 'auto',
      id: a.imdbId || a.id, tmdb: a.tmdb || '', title: a.titleEn || a.title, year: a.year || '', quality: state.mq !== 'auto' ? state.mq : '',
      t: startAt > 5 ? Math.floor(startAt) : '', addons: addonsParam(), cinepro: cineproUrl(), p2p: p2pOn() && p2pServer() ? 1 : 0 },
      isTv(a) ? { type: 'series', s: tvS(ep), e: tvE(ep) } : {});
  }
  function requestMovieSources(a, ep, at, token) {
    var params = movieSourceParams(a, ep, at);
    return api(params, { headers: debridHdr() }).then(function (d) {
      if (token !== state.token || !PopcornStreamHealth.providerNotice(d)) return d;
      if (d.embeds && d.embeds.length) return { mode: 'embed', embeds: d.embeds, tmdb: d.tmdb };
      // On the existing backend an add-on can return a valid MP4 containing only a notice.
      // Ask once for the normal catalogue without optional sources, keeping their saved settings.
      return api(ext(params, { via: 'auto', addons: '', cinepro: '', p2p: 0 }));
    });
  }
  function sourceParams(a, ep) {
    return { action: 'sources', via: state.via || 'auto', audio: state.audioPref === 'dub' ? 'dub' : '', id: a.id, title: a.title, alt: a.titleRomaji || '', syn: (a.synonyms || []).join('|'), ep: ep, skip: '', order: titleOrder(a) };
  }
  function abortSources() {                         // leaving a search / episode: stop work nobody is waiting for
    if (state.srcCtl) { try { state.srcCtl.abort(); } catch (e) {} state.srcCtl = null; }
  }
  function dropPrefetch() {
    if (state.pre && state.pre.ctl) { try { state.pre.ctl.abort(); } catch (e) {} }
    state.pre = null;
  }
  function prefetchNext() {
    var a = state.anime; if (!a || isVid(a) || (a.episodes && state.ep >= a.episodes)) return;
    var key = a.id + ':' + (state.ep + 1) + ':' + state.audioPref + ':' + (state.via || 'auto');
    if (state.pre && state.pre.key === key) return;
    var ctl = window.AbortController ? new AbortController() : null;
    var p = api(sourceParams(a, state.ep + 1), { signal: ctl && ctl.signal }); p.catch(function () {});
    state.pre = { key: key, p: p, at: Date.now(), ctl: ctl };
  }
  function takePrefetch(a, ep) {
    var pre = state.pre, key = a.id + ':' + ep + ':' + state.audioPref + ':' + (state.via || 'auto');
    if (!pre || pre.key !== key || state.srcSkip.length || Date.now() - pre.at > 10 * 60000) return null;   // older links may be stale
    state.pre = null; return pre.p;
  }
  // This source's stream does not play here: ask the server for the next source (Auto mode only)
  function nextSource() {
    var d = state.src, a = state.anime;
    if (!d || !d.key || !a || isVid(a) || (state.via && state.via !== 'auto') ||
        state.srcSkip.length >= 12 || state.srcSkip.indexOf(d.key) >= 0) return false;
    var at = video.currentTime > 5 ? video.currentTime : state.startAt;
    toast('That source did not play — trying the next one');
    play(a, state.ep, at, true, state.srcSkip.concat([d.key]));
    return true;
  }
  // If the direct link fails in this viewer's browser/TV, retry once through our own server
  function fallbackToProxy() {
    var d = state.src;
    if (!d || !d.proxyUrl || state.triedProxy || d.proxyUrl === d.url) return false;
    state.triedProxy = true;
    pmsg('Switching route…', true);
    var at = video.currentTime > 5 ? video.currentTime : state.startAt;
    state.startAt = at;
    if (state.hls) { state.hls.destroy(); state.hls = null; }
    if (d.type === 'auto' && window.fetch) {                                              // an address with no .m3u8 / .mp4 in it: look at the first bytes through the relay to see whether it is an HLS playlist
      var tk0 = state.token;
      fetch(d.proxyUrl, { headers: { Range: 'bytes=0-511' } }).then(function (r) {
        var rd = r.body && r.body.getReader ? r.body.getReader() : null;
        if (!rd) return r.text().then(function (t) { return t; });
        return rd.read().then(function (x) { try { rd.cancel(); } catch (e) { /* ignore */ } var b = x.value || [], s = ''; for (var i = 0; i < Math.min(b.length, 7); i++) s += String.fromCharCode(b[i]); return s; });
      }).then(function (head) {
        if (tk0 !== state.token) return;
        var hls = String(head).indexOf('#EXTM3U') === 0; d.type = hls ? 'hls' : 'file';
        if (hls) d.proxyUrl += '&hls=1';
        state.triedProxy = false; fallbackToProxy();
      }).catch(function () { if (tk0 === state.token) { d.type = 'file'; state.triedProxy = false; fallbackToProxy(); } });
      return true;
    }
    if (/m3u8/i.test(d.proxyUrl) || d.type === 'hls') {
      if (window.Hls && Hls.isSupported() && !(window.AVP && AVP.use())) { state.hls = newHls(); state.hls.loadSource(d.proxyUrl); state.hls.attachMedia(video); }
      else video.src = d.proxyUrl;
    } else video.src = d.proxyUrl;
    var pr = video.play(); if (pr && pr.catch) pr.catch(function () {});
    return true;
  }
  // ---- Playback guard: a stream that stalls, freezes or shows no picture is noticed within seconds and recovered step by step, and a final failure always leaves a visible message and choices ----
  //   1) re-fetch / recover in place   2) switch route (server relay)   3) next source (SourceIQ marks this one)   4) a clear panel: OK = retry, Up = choose another source, Back = leave
  var guard = { timer: null, last: -1, moveAt: 0, rung: 0, calm: 0, startAt: 0 };
  function guardStart() { clearInterval(guard.timer); guard.last = -1; guard.moveAt = Date.now(); guard.rung = 0; guard.calm = 0; guard.startAt = Date.now(); guard.timer = setInterval(guardTick, 2000); }
  function guardStop() { clearInterval(guard.timer); guard.timer = null; }
  function guardTick() {
    if (state.view !== 'player' || state.liveOn || state.embed || !state.src || state.oldEng || state.playFail) return;
    var now = Date.now(), t = video.currentTime;
    if (video.paused || video.seeking || state.menuOpen) { guard.moveAt = now; guard.last = t; return; }       // the viewer paused or is seeking
    if (Math.abs(t - guard.last) > 0.05) {                                                                      // the picture is moving
      guard.last = t; guard.moveAt = now; guard.calm += 2000;
      if (guard.calm > 20000) guard.rung = 0;                                                                   // healthy for 20 s: the next problem starts again at step 1
      var blind = !(window.AVP && AVP.active()) && state.pPlay && state.pPlay.ok && video.videoWidth === 0 && video.videoHeight === 0 && now - guard.startAt > 9000;   // sound but no picture
      if (blind && !guard.blindAt) guard.blindAt = now;
      if (blind && now - guard.blindAt > 8000) { guard.blindAt = 0; guardEscalate('no picture'); }
      if (!blind) guard.blindAt = 0;
      return;
    }
    guard.last = t; guard.calm = 0;
    var limit = state.pPlay && state.pPlay.ok ? 12000 : 30000;                                                   // frozen while playing / never started
    if (now - guard.moveAt > limit) { guard.moveAt = now; guardEscalate(state.pPlay && state.pPlay.ok ? 'stalled' : 'did not start'); }
  }
  function guardEscalate(why) {
    var r = guard.rung++, at = video.currentTime > 5 ? video.currentTime : state.startAt;
    if (r === 0 && state.hls) {                                              // 1) in place
      toast('Reconnecting…');
      try { if (why === 'no picture') state.hls.recoverMediaError(); else state.hls.startLoad(); } catch (e) { /* ignore */ }
      var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); return;
    }
    if (r <= 1 && fallbackToProxy()) { toast('Trying another route…'); return; }                               // 2) route
    if (r <= 2 && streamDead()) return;                                                                         // 3) next source (Auto), SourceIQ remembers
    showPlayFail(why, at);                                                                                      // 4) never a silent black screen
  }
  function showPlayFail(why, at) {
    guardStop(); playFailed(); state.playFail = true; state.failAt = at || 0; $('spinner').className = '';
    pmsg('Playback stopped (' + why + ').   OK to retry · select the gear for settings · Back to leave', false); hud();
  }
  function retryPlay() {
    state.playFail = false; var a = state.anime; if (!a) return;
    if (ED_LITE && state.src && state.src.liteId) state.liteSkip = (state.liteSkip || []).concat([state.src.liteId]);
    pmsg('Trying again…', true); state.srcSkip = []; state.triedProxy = false;
    play(a, state.ep, state.failAt || 0, true, []);
  }
  video.addEventListener('error', function () {
    if (state.liveOn || state.embed || state.view !== 'player' || !video.getAttribute('src')) return;
    if (!fallbackToProxy() && !streamDead()) showPlayFail('the stream could not be played', video.currentTime);
  });
  video.addEventListener('progress', function () {
    if (state.liveOn) return;
    if (video.duration && video.buffered.length) $('seekBuf').style.width = video.buffered.end(video.buffered.length - 1) / video.duration * 100 + '%';
  });
  video.addEventListener('timeupdate', function () {
    if (state.liveOn || state.embed || state.view !== 'player' || state.finishToken !== state.token) return;
    var d = video.duration, t = video.currentTime;
    if (state.pq) { var dt = t - state.pq.lastT; if (state.pq.lastT >= 0 && dt > 0 && dt < 2.5) state.pq.played += dt; state.pq.lastT = t; var qh = qHeight(); if (qh) state.pq.h = qh; }
    if (d) $('seekBar').style.width = t / d * 100 + '%';
    $('pTime').textContent = fmt(t) + ' / ' + fmt(d);
    if (Date.now() - state.lastSave > 5000 && t > 3 && d) { state.lastSave = Date.now(); setProg(state.anime, state.ep, t, d); alMaybeUpdate(state.anime, state.ep, t, d); }
    updateSkip(t);
    if (d && t > d * 0.6 && t > 60) prefetchNext();
  });
  // Source chapters belong to the selected cut. External intervals must also match its measured runtime.
  var skipLabels = { op: 'Skip Intro', recap: 'Skip Recap', ed: 'Next episode' };
  var skipLookup = null;
  function skipRuntime() { return state.embed ? state.cin && state.cin.d : video.duration; }
  function runtimeMatches(a, b) {
    return a > 0 && b > 0 && isFinite(a) && isFinite(b) && Math.abs(a - b) <= Math.min(2, b * .01);
  }
  function validSkipRange(r) {
    return r && typeof r.start === 'number' && typeof r.end === 'number' &&
      isFinite(r.start) && isFinite(r.end) && r.start >= 0 && r.end > r.start;
  }
  function fitsSkipRange(kind, r, length) {
    if (!validSkipRange(r) || !isFinite(length) || !(length > 0) || r.start >= length || r.end > length + Math.min(2, length * .01)) return false;
    if (r.episodeLength !== undefined && !runtimeMatches(r.episodeLength, length)) return false;
    // Reject a mislabeled range outright, including a long "ending" spanning the story.
    // These bounds validate an existing ED marker; they never manufacture credits from playback position.
    return kind !== 'ed' || (r.start >= Math.max(length * .8, length - 240) &&
      r.end >= length - Math.min(length * .1, 120));
  }
  function cancelSkipLookup() {
    var old = skipLookup; skipLookup = null;
    if (!old) return;
    clearTimeout(old.timer);
    if (old.controller) old.controller.abort();
  }
  function requestSkipForRuntime() {
    var a = state.anime, length = skipRuntime(), token = state.token;
    if (!a || isVid(a) || !state.skipMal || !window.fetch || state.view !== 'player' || state.liveOn ||
        state.finishToken !== token || !(length > 0) || !isFinite(length)) return;
    var previous = skipLookup && skipLookup.token === token ? skipLookup : null;
    if (previous && (runtimeMatches(previous.length, length) || previous.attempts >= 2)) return;
    if (fitsSkipRange('op', state.skip.op, length) && fitsSkipRange('recap', state.skip.recap, length) &&
        fitsSkipRange('ed', state.skip.ed, length)) return;
    cancelSkipLookup();
    var req = skipLookup = { token: token, length: length, attempts: previous ? previous.attempts + 1 : 1,
      controller: window.AbortController ? new AbortController() : null };
    req.timer = setTimeout(function () { req.expired = true; if (req.controller) req.controller.abort(); }, 6000);
    var url = 'https://api.aniskip.com/v2/skip-times/' + encodeURIComponent(state.skipMal) + '/' + encodeURIComponent(state.ep) +
      '?types=op&types=recap&types=ed&episodeLength=' + length.toFixed(3);
    fetch(url, req.controller ? { signal: req.controller.signal } : {}).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      clearTimeout(req.timer);
      if (!d || !Array.isArray(d.results) || req.expired || req !== skipLookup || token !== state.token || state.view !== 'player') return;
      var ranges = {};
      d.results.forEach(function (item) {
        if (!item || !Object.prototype.hasOwnProperty.call(skipLabels, item.skipType) || !item.interval || typeof item.episodeLength !== 'number') return;
        var r = { start: item.interval.startTime, end: item.interval.endTime, episodeLength: item.episodeLength }, prior = ranges[item.skipType];
        if (fitsSkipRange(item.skipType, r, length) && (!prior || Math.abs(r.episodeLength - length) < Math.abs(prior.episodeLength - length))) ranges[item.skipType] = r;
      });
      state.skipFallback = ranges;
      if (state.embed) { if (hostTransport()) updateSkip(cinNow()); }
      else updateSkip(video.currentTime);
    }).catch(function () { clearTimeout(req.timer); });
  }
  video.addEventListener('durationchange', requestSkipForRuntime);
  function mergeSkipTimes(ranges, token) {
    if (!ranges || token !== state.token || state.view !== 'player') return;
    Object.keys(skipLabels).forEach(function (kind) {
      var range = ranges[kind];
      if (validSkipRange(range)) {
        var r = { start: range.start, end: range.end };
        if (range.episodeLength !== undefined) r.episodeLength = range.episodeLength;
        else if (ranges.episodeLength !== undefined) r.episodeLength = ranges.episodeLength;
        var length = skipRuntime();
        if (!state.skip[kind] || (!fitsSkipRange(kind, state.skip[kind], length) && fitsSkipRange(kind, r, length))) state.skip[kind] = r;
      }
    });
    if (state.embed) { if (hostTransport() && state.cin.d) updateSkip(cinNow()); }
    else if (video.readyState >= 1) updateSkip(video.currentTime);
  }
  function readSkipChapters() {
    if (state.view !== 'player' || state.embed || state.liveOn || state.finishToken !== state.token) return;
    var tracks = video.textTracks, ranges = {}, length = skipRuntime();
    for (var i = 0; tracks && i < tracks.length; i++) {
      var track = tracks[i];
      if (track.kind !== 'chapters') continue;
      if (track.mode === 'disabled') track.mode = 'hidden';
      if (track.addEventListener) track.addEventListener('cuechange', readSkipChapters);
      for (var j = 0; track.cues && j < track.cues.length; j++) {
        var cue = track.cues[j], label = String(cue.text || '').trim();
        var kind = /^(?:recap|episode recap|previously on|ملخص الحلقة السابقة)$/i.test(label) ? 'recap' :
          /^(?:op|intro|opening)(?: theme| credits| sequence)?$/i.test(label) ? 'op' :
          /^(?:(?:ed|outro|ending)(?: theme| credits| sequence)?|(?:end |closing |final )?credits)$/i.test(label) ? 'ed' : '';
        var r = { start: cue.startTime, end: cue.endTime };
        if (kind && !ranges[kind] && fitsSkipRange(kind, r, length)) ranges[kind] = r;
      }
    }
    if (ranges.recap || ranges.op || ranges.ed) mergeSkipTimes(ranges, state.token);
  }
  video.addEventListener('loadeddata', readSkipChapters);
  if (video.textTracks && video.textTracks.addEventListener) video.textTracks.addEventListener('addtrack', readSkipChapters);
  function timedSegment(t) {
    var kinds = ['recap', 'op', 'ed'], length = skipRuntime();
    var sources = [state.skip, state.skipFallback];
    for (var s = 0; s < sources.length; s++) {
      if (!sources[s]) continue;
      for (var i = 0; i < kinds.length; i++) {
        var kind = kinds[i], r = sources[s][kind];
        if (s && fitsSkipRange(kind, state.skip && state.skip[kind], length)) continue;
        if (fitsSkipRange(kind, r, length) && t >= r.start && t < r.end && t < length) {
          if (kind === 'ed' && !nextEpisodeTarget(state.anime, state.ep)) continue;
          return { kind: kind, end: Math.min(r.end, length) };
        }
      }
    }
    return null;
  }
  function hideSkip() {
    if (!state.skipActive) return;
    var focus = hudAction(); state.skipActive = null;
    $('skipBtn').className = 'skipbtn hidden';
    if (focus) focusHudAction(focus === 'skip' ? 'toggle' : focus);
  }
  function updateSkip(t) {
    if (state.view !== 'player' || state.liveOn || (state.embed && (!hostTransport() || state.providerFocus))) return;
    requestSkipForRuntime();
    var hit = timedSegment(t), active = state.skipActive;
    if (!hit) { hideSkip(); return; }
    if (!active || active.kind !== hit.kind || active.end !== hit.end) {
      var focus = hudAction(), b = $('skipBtn');
      state.skipActive = hit; b.innerHTML = skipLabels[hit.kind] + ' ' + ic('next'); b.className = 'skipbtn show';
      if (focus) focusHudAction(focus);
    }
    if (hit.kind !== 'ed' && store.get('ea_autoskip', false) === true && !state.autoSkipped[hit.kind]) {
      state.autoSkipped[hit.kind] = true; doSkip(); return;
    }
    if (!state.skipSeen[hit.kind] && !state.menuOpen && !state.sheetOpen) {
      state.skipSeen[hit.kind] = true;
      focusHudAction('skip');
    }
  }
  function doSkip() {
    var hit = timedSegment(state.embed ? cinNow() : video.currentTime);
    if (!hit || !state.skipActive || hit.kind !== state.skipActive.kind) { hideSkip(); return; }
    state.skipSeen[hit.kind] = true; hideSkip();
    if (hit.kind === 'ed') { finishEpisode(true); return; }
    focusHudAction('toggle'); seekToTime(hit.end);
  }
  function finishEpisode(chosen) {
    if (state.view !== 'player' || state.liveOn || state.finishToken !== state.token) return;
    var a = state.anime, ep = state.ep, next = nextEpisodeTarget(a, ep);
    if (chosen && !next) return;
    state.finishToken = 0;
    if (a.kind === 'movie' || a.direct) { removeProg(keyOf(a)); closePlayer(true); return; }
    var complete = !isVid(a) && a.episodes && ep >= a.episodes && a.status !== 'RELEASING';
    if (complete) autoStatus(a, ep, true);
    if (!next) { setProg(a, ep, 0, 0); closePlayer(true); toast(complete ? 'Series finished' : 'Episode finished'); return; }
    if (keyOf(next.title) !== keyOf(a)) removeProg(keyOf(a));
    setProg(next.title, next.ep, 0, 0);
    if (!chosen && store.get('ea_autonext', true) === false) { closePlayer(true); toast('Episode finished'); return; }
    play(next.title, next.ep, 0);
  }
  video.addEventListener('ended', function () {
    if (!state.embed && video.ended) finishEpisode(false);
  });
  function stopVideo() {
    clearTimeout(state.startTimer); clearTimeout(state.waitTimer);
    video.onloadedmetadata = null;
    guardStop(); flushQuality(false);
    if (state.hls) { state.hls.destroy(); state.hls = null; }
    try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {}
    clearTracks();
    $('seekBar').style.width = '0'; $('seekBuf').style.width = '0';
  }
  function closePlayer(finished) {
    cancelSkipLookup();
    state.token++; abortSources(); dropPrefetch(); state.menuOpen = false; $('pmenu').className = 'hidden'; $('player').removeAttribute('data-sub-preview'); $('skipBtn').className = 'skipbtn hidden'; hideEmbed();
    if (!finished && video.duration && video.currentTime > 3) setProg(state.anime, state.ep, video.currentTime, video.duration);
    stopVideo();
    state.hudIdx = -1; if (fsElement()) leaveFS();
    $('player').className = 'hidden';
    if (state.sportsPlay && state.anime && state.anime.sports && EA.sports) { EA.sports.afterPlayer(); return; }                   // Live Sports (add-on channel): back to the match sheet
    var previous = state.beforePlayer; state.beforePlayer = null;
    if (previous && previous.view !== 'detail') {
      state.view = previous.view;
      setFocus(previous.focus && document.body.contains(previous.focus) ? previous.focus : $('tabs').querySelector('.active'));
      return;
    }
    state.view = 'detail';
    if (previous && previous.title) state.anime = previous.title;
    paintDetailButtons(); renderEpisodes();
    var previousEp = previous && previous.focus && previous.focus.__ep;
    var episodes = $('dEps').querySelectorAll('.focusable'), cur = null;
    for (var i = 0; i < episodes.length; i++) if (episodes[i].__ep === previousEp && previousEp != null) cur = episodes[i];
    setFocus(cur || (previous && previous.focus && document.body.contains(previous.focus) ? previous.focus : $('dPlay')));
  }
  function seekToTime(t) {
    if (state.embed) {
      if (!hostTransport() || !state.cin.d) { providerHint(); return; }
      hostCommand('seek', Math.min(state.cin.d, Math.max(0, t))); hud(); return;
    }
    var duration = video.duration;
    if (!isFinite(t) || !isFinite(duration) || duration <= 0) { toast('Seeking is unavailable for this stream'); return; }
    try { video.currentTime = Math.max(0, Math.min(duration, t)); } catch (e) { toast('This stream could not seek'); }
    hud();
  }
  function seek(sec) {
    var at = state.embed ? (state.vcChk && state.vcChk.command === 'seek' ? state.vcChk.target : cinNow()) : video.currentTime;
    seekToTime(at + sec);
  }
  function transportKey(k) {
    var paused = state.embed ? state.cin.paused : video.paused;
    var playNow = k === KEY.PLAY || (k !== KEY.PAUSE && paused);
    if (state.embed && !hostTransport()) { providerHint(); return; }
    if (playNow === paused) {
      if (state.embed) hostCommand(playNow ? 'play' : 'pause');
      else if (playNow) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      else video.pause();
    }
    hud();
  }
  function togglePlay() { transportKey(KEY.PLAYPAUSE); }
  function stepEp(d) {
    var a = state.anime, n = state.ep + d;
    if (a.kind === 'movie') return;
    if (d > 0) {
      var next = nextEpisodeTarget(a, state.ep);
      if (next) play(next.title, next.ep, 0); else toast('No next episode available');
      return;
    }
    if (isTv(a)) { n = tvStep(a, state.ep, d); if (!n) { toast(d > 0 ? 'This is the last episode' : 'This is the first episode'); return; } play(a, n, 0); return; }
    if (n < 1 || (a.episodes && n > a.episodes)) { toast(d > 0 ? 'This is the last episode' : 'This is the first episode'); return; }
    play(a, n, 0);
  }
  function toggleCC() {
    var so = subOptions();
    if (so.opts.length < 2) { toast(state.os.osLoading ? 'Looking for subtitles…' : 'No selectable subtitles on this stream'); if (!state.os.osLoaded) osFetchList(); return; }
    var n = so.cur === 0 ? Math.max(1, store.get('ea_lastsub', 1)) : 0;
    n = Math.min(n, so.opts.length - 1); so.opts[n].apply(); if (n > 0) store.set('ea_lastsub', n);
    if (n === 0) toast('Subtitles off');
  }
  function toggleFS() {
    var p = $('player');
    if (fsElement()) leaveFS();
    else if (p.requestFullscreen) { var r = p.requestFullscreen(); if (r && r.catch) r.catch(function () {}); }
    else if (p.webkitRequestFullscreen) p.webkitRequestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  }
  function playerAct(a) {
    ({ back: closePlayer, toggle: function () { if (state.embed && !hostTransport()) vcFocus(); else togglePlay(); }, rew: function () { seek(-10); }, ff: function () { seek(10); },
       prev: function () { stepEp(-1); }, next: function () { stepEp(1); }, cc: toggleCC, fs: toggleFS, provider: vcFocus, skip: doSkip,
       mute: function () { video.muted = !video.muted; paintMute(); toast(video.muted ? 'Muted' : 'Unmuted'); hud(); }, speed: function () { cycleSpeed(1); }, pip: togglePip, airplay: airplay, sources: openSources, menu: function () { state.menuOpen ? closeMenu() : openMenu(); } })[a]();
  }
  $('player').addEventListener('click', function (e) {
    if (e.target.id === 'skipBtn' || up(e.target, 'skipbtn')) { doSkip(); return; }
    var b = up(e.target, 'pbtn');
    if (b) { playerAct(b.getAttribute('data-act')); return; }
    if (e.target.id === 'seek' || (e.target.parentNode && e.target.parentNode.id === 'seek')) {
      var r = $('seek').getBoundingClientRect();
      seekToTime(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (state.embed ? state.cin.d : video.duration));
      hud(); return;
    }
    if (state.menuOpen && !up(e.target, 'mrow') && e.target.id !== 'pmenu' && !$('pmenu').contains(e.target) && !up(e.target, 'pbtn')) { closeMenu(); return; }
    if (e.target === video || (state.embed && e.target === $('player'))) togglePlay();
  });
  $('player').addEventListener('mousemove', function () { if (state.view === 'player') hud(); });
  $('player').addEventListener('dblclick', function (e) { if (e.target === video) toggleFS(); });
  $('player').addEventListener('wheel', function (e) { if (state.view !== 'player' || state.embed || state.menuOpen) return; e.preventDefault(); volume(e.deltaY < 0 ? 0.05 : -0.05); }, { passive: false });   // trackpad / wheel = volume
  $('seek').addEventListener('mousemove', function (e) {                                                  // hover: the time under the pointer
    var r = $('seek').getBoundingClientRect(), tip = $('seekTip'), duration = state.embed ? state.cin.d : video.duration; if (!duration) return;
    var f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); tip.textContent = fmt(f * duration); tip.style.left = (f * 100) + '%'; tip.className = '';
  });
  $('seek').addEventListener('mouseleave', function () { $('seekTip').className = 'hidden'; });
  video.addEventListener('volumechange', paintMute);

  // ======================= Spatial navigation =======================
  function setFocus(e, noScroll) {
    if (!e) return;
    if (window.TVDrawer && !TVDrawer.accepts(e)) return;
    var tr = $('tour'); if (tr && tr.className === '' && !tr.contains(e)) return;
    var gt = $('gate'); if (gt && gt.className === '' && !gt.contains(e)) return;          // the tutorial is open: it keeps the highlight
    var prev = state.focusEl;
    var shelfCard = hasCls(e, 'card') && state.view === state.tab && isHomeTab(state.tab);
    if (shelfCard && !noScroll) ensureVisible(e);
    if (prev) prev.className = prev.className.replace(/\s*\bfocused\b/g, '');
    if (document.activeElement && document.activeElement !== e && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
    state.focusEl = e;
    if (prev !== e && (e.__anime || artDwell)) warmFocusedArt(e);
    if (state.view === 'detail' && state.previewDetailTitle === state.anime && !state.detailClip && !state.trailerOn &&
        !inEpisodeGuide() && $('dHeroStage') && $('dHeroStage').contains(e)) previewDetail(state.anime);
    if (state.view === 'detail' && (e.__ep || e.id === 'dSeasonToggle' || e.id === 'dRangeToggle') && inEpisodeGuide()) {
      state.guideLast = e.__ep ? { ep: e.__ep } : { id: e.id };
    }
    if (spotlight && (spotlight.view !== state.view || $('hero').contains(prev) !== $('hero').contains(e))) { spotlight.view = state.view; syncSpotlight(); }
    e.className += ' focused';
    if (window.TVCatalogue && isHomeTab(state.tab)) TVCatalogue.focus(e);
    if (state.view === 'settings' && $('settingsContext')) {
      $('settingsContext').textContent = e.__help || SETDESC[cineKey(e)] || 'Choose how titles play and subtitles appear on this TV.';
    }
    if (hasCls(e, 'card')) warmNear(e);
    if ((UI_CINE || ED_LITE) && state.view === 'settings') cineFocus(e);
    if (EA.live) EA.live.onFocus(e);
    if (!noScroll && !shelfCard) ensureVisible(e);
  }
  function scrollRoot(e) {
    return up(e, 'view') || ($('detail').contains(e) ? $('dScroll') : null);
  }
  function ensureVisible(e) {
    var track = e.parentNode, horizontal = track && hasCls(track, 'track');
    var left = horizontal ? e.offsetLeft - (track.clientWidth - e.offsetWidth) / 2 : 0;
    var root = scrollRoot(e);
    if (!root || up(e, 'tab') || $('nav').contains(e)) { if (horizontal) track.scrollLeft = left; return; }
    var row = up(e, 'row');
    if (!row && $('hero').contains(e)) { root.scrollTop = 0; return; }
    // The "camera": scroll only as far as needed to keep the focused card (and its row heading) on screen. The top bar only exists in the Classic look;
    // in the Modern look the nav is a full-height side rail, so it must not be counted as something covering the top of the page.
    var rem = parseFloat(document.documentElement.style.fontSize) || 16;
    var er = e.getBoundingClientRect(), r = row ? row.getBoundingClientRect() : er, vr = root.getBoundingClientRect();
    var barH = root === $('dScroll') || UI_MODERN ? 0 : window.TVDrawer ? rem * 3.9 : $('nav').offsetHeight;
    var topSafe = vr.top + barH + rem * 1.2, bottomSafe = vr.bottom - rem * 1.2;
    var delta = r.top < topSafe ? r.top - topSafe : er.bottom > bottomSafe ? Math.min(er.bottom - bottomSafe, Math.max(0, r.top - topSafe)) : 0;
    var top = delta ? root.scrollTop + delta : 0;
    if (horizontal) track.scrollLeft = left;
    if (delta) root.scrollTop = top;
  }
  function candidates() {
    var roots = state.trailerOn ? [$('trailer')] : state.view === 'gate' ? [$('gate')] : state.view === 'tour' ? [$('tour')] : state.view === 'notice' ? [$('notice')] : state.view === 'modal' ? [$('liveModal')] : state.view === 'detail' ? [$('detail')] : window.TVDrawer ? [activeView()] : [$('nav'), activeView()], out = [];
    roots.forEach(function (r) {
      var all = r.querySelectorAll('.focusable');
      for (var i = 0; i < all.length; i++) out.push(all[i]);
    });
    return out;
  }
  function activeView() { return $(VIEW_OF[state.tab]); }
  function center(e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; }
  function moveDetailBand(cur, dir) {
    if (!cur || state.view !== 'detail' || state.trailerOn || (dir !== 'up' && dir !== 'down') || anyDropOpen()) return false;
    var panel = $('dScroll'), nodes = panel.querySelectorAll('.focusable'), positions = [];
    if (!panel.contains(cur)) return false;
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!node.offsetParent || node.disabled) continue;
      var rect = node.getBoundingClientRect();
      if (rect.height && rect.width) positions.push({ node: node, y: rect.top + rect.height / 2, x: rect.left + rect.width / 2, h: rect.height });
    }
    positions.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    var bands = [], band, currentBand = -1, origin;
    positions.forEach(function (item) {
      if (!band || item.y - band.y > Math.min(item.h, band.h) * 0.45) {
        band = { y: item.y, h: item.h, items: [] }; bands.push(band);
      }
      band.items.push(item);
      if (item.node === cur) { currentBand = bands.length - 1; origin = item; }
    });
    if (currentBand < 0) return false;
    var targetBand = bands[currentBand + (dir === 'up' ? -1 : 1)];
    if (!targetBand) return true;
    bands[currentBand].items[0].node.__detailLast = cur;
    var last = targetBand.items[0].node.__detailLast, best = null, distance = Infinity;
    var saved = dir === 'down' && !cur.__ep && targetBand.items[0].node.__ep ? progOf(state.anime) : null;
    var preferred = state.historyEp || (saved && saved.ep) || 0;
    targetBand.items.forEach(function (item) {
      var dx = Math.abs(item.x - origin.x);
      if (item.node === last) dx = -2;
      else if (!cur.__ep && preferred && item.node.__ep === preferred) dx = -1;
      if (dx < distance) { best = item.node; distance = dx; }
    });
    setFocus(best);
    var stage = $('dHeroStage');
    if (stage && !inEpisodeGuide() && stage.contains(best)) $('dScroll').scrollTop = 0;
    return true;
  }
  function move(dir) {
    var cur = state.focusEl;
    if (dir === 'left' && window.TVDrawer && (!cur || cur === $('heroPlay')) && TVDrawer.open()) return;
    if (moveDetailBand(cur, dir)) return;
    if (!cur || !document.body.contains(cur) || cur.offsetParent === null && !$('nav').contains(cur)) {
      var f = candidates()[0]; if (f) setFocus(f); return;
    }
    if ((UI_CINE || ED_LITE) && isHomeTab(state.view) && state.view === state.tab) {                       // Cinematic: Left on Play = previous title, Right on View Details = next title
      if (dir === 'left' && cur === $('heroPlay')) { stepHero(-1); return; }
      if (dir === 'right' && cur === $('heroInfo')) { stepHero(1); return; }
    }
    if ((UI_CINE || ED_LITE) && state.view === 'settings' && cineMove(cur, dir)) return;
    if (window.TVCatalogue && TVCatalogue.move(cur, dir)) return;
    var horizontal = dir === 'left' || dir === 'right';
    if (horizontal && hasCls(cur, 'card') && hasCls(cur.parentNode, 'track') && !state.trailerOn &&
        (state.view === state.tab && activeView().contains(cur) || state.view === 'detail' && $('detail').contains(cur))) {
      // A poster track is a single flex row, including its offscreen cards.
      var sibling = dir === 'left' ? cur.previousElementSibling : cur.nextElementSibling;
      while (sibling) {
        if (hasCls(sibling, 'focusable') && sibling.offsetParent !== null) { setFocus(sibling); return; }
        sibling = dir === 'left' ? sibling.previousElementSibling : sibling.nextElementSibling;
      }
      if (dir === 'left' && window.TVDrawer && TVDrawer.open()) return;
    }
    var c = center(cur), best = null, bestScore = Infinity, nav = $('nav'), inNav = nav.contains(cur);
    if (UI_MODERN && inNav && dir === 'right') {                      // Modern look: the tabs are a side rail, so Right enters the content (the row that is nearest in height)
      var tgt = null, td = Infinity;
      candidates().forEach(function (e) {
        if (nav.contains(e) || e.offsetParent === null) return;
        var r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0) return;
        var d = Math.abs((r.top + r.height / 2) - c.y) + Math.max(0, r.left) * 0.15; if (d < td) { td = d; tgt = e; }
      });
      if (tgt) { setFocus(tgt); return; }
    }
    var all = candidates(), reverse = dir === 'up', lastParent, skipTrack;
    var nearestColumn = Infinity, band = Math.max(4, Math.min(14, c.h * .18));
    for (var i = reverse ? all.length - 1 : 0; reverse ? i >= 0 : i < all.length; i += reverse ? -1 : 1) {
      var e = all[i], parent = e.parentNode;
      if (parent !== lastParent) {
        lastParent = parent; skipTrack = false;
        if (hasCls(parent, 'track') && hasCls(parent.parentNode, 'row')) {
          // An entire row can be ruled out without forcing layout of its offscreen posters.
          var bounds = parent.parentNode.getBoundingClientRect();
          if (horizontal) skipTrack = bounds.bottom < c.y - c.h * 0.6 || bounds.top > c.y + c.h * 0.6;
          else if (reverse) skipTrack = bounds.top > c.y - 4 || c.y - bounds.bottom > bestScore;
          else skipTrack = bounds.bottom < c.y + 4 || bounds.top - c.y > bestScore;
        }
      }
      if (skipTrack || e === cur || e.offsetParent === null && parent.id !== 'tabs') continue;
      var p = center(e), dx = p.x - c.x, dy = p.y - c.y, main, off;
      if (horizontal) {
        if (Math.abs(dy) > c.h * 0.6) continue;          // same row only
        main = dir === 'left' ? -dx : dx; off = Math.abs(dy);
      } else {
        main = dir === 'up' ? -dy : dy; off = Math.abs(dx);
        // Buttons and two-line card labels on the same visual row can have
        // slightly different centres. Vertical movement crosses a row first.
        if (main < Math.max(4, Math.min(c.h, p.h) * .45)) continue;
        if (main < bestScore - band || (main <= bestScore + band && off < nearestColumn)) {
          bestScore = Math.min(bestScore, main); nearestColumn = off; best = e;
        }
        continue;
      }
      if (main <= 1) continue;
      var score = main + off * 3;
      if (score < bestScore || reverse && score === bestScore) { bestScore = score; best = e; }
    }
    if (UI_MODERN && dir === 'left' && !inNav && (!best || nav.contains(best))) { var at = $('tabs').querySelector('.tab.active') || $('tabs').firstChild; if (at) best = at; }   // Left from the content goes to the current tab, not to whatever sits at the same height
    if (best) setFocus(best);
    else if (dir === 'left' && window.TVDrawer) TVDrawer.open();
  }

  function activate(e) {
    if (e.id === 'dBrowseEpisodes') { showEpisodeGuide(); return; }
    if (e.id === 'dEpisodeBack') { returnToTitleOverview(); return; }
    if (window.TVDrawer && TVDrawer.isOpen() && $('nav').contains(e)) TVDrawer.close(e.id === 'navProf');
    if (e.id === 'dOptionsButton') { toggleDetailOptions($('dOptions').className === 'hidden', true); return; }
    if (e.id === 'dSeasonToggle' || e.id === 'dRangeToggle') { detailPicker(e.id === 'dSeasonToggle' ? 'season' : 'range'); return; }
    if (e.__moreShelves) { e.__moreShelves(); return; }
    if (e.tagName === 'INPUT') { e.focus(); return; }
    if (e.__live && EA.live) { EA.live.activate(e); return; }
    if (e.id && /^live[A-Z]/.test(e.id) && EA.live) { EA.live.activate(e); return; }
    if (e.__sports && EA.sports) { EA.sports.activate(e); return; }
    if (e.__dream && EA.dream) { EA.dream.activate(e); return; }
    if (e.id === 'spBack' && EA.sports) { EA.sports.activate({ __sports: { a: 'barback' } }); return; }
    if (hasCls(e, 'harr')) { stepHero(Number(e.getAttribute('data-hd'))); return; }
    if (e.__browseToggle) {
      var target = e.__browseToggle, opening = target.classList.contains('hidden');
      target.classList.toggle('hidden'); e.setAttribute('aria-expanded', opening ? 'true' : 'false');
      if (opening) setFocus(target.querySelector('.focusable') || e);
      return;
    }
    if (e.__browseGenre) { showBrowseGenre(e); return; }
    if (e.__arabicMore) { moreArabic(e.__arabicMore, 0); return; }
    if (e.id === 'genreBack') { closeBrowseGenre(); return; }
    if (e.id === 'genreRetry') { renderBrowse(true); return; }
    if (e.__tab) { showTab(e.__tab, true); return; }
    if (e.__stype) { state.smode = e.__stype; paintTypeChips(); runSearch(); return; }
    if (e.id === 'retrySearch' && searchSession && searchSession.failed.length) {
      setFocus($('searchGrid').firstChild || $('searchInput'));
      fetchSearchCatalogs(searchSession, searchSession.failed.splice(0)); return;
    }
    if (e.id === 'heroPlay') {
      var h = state.hero[state.heroIdx]; if (!h) return;
      state.returnFocus = e; var p = progOf(h); state.anime = h;
      if (isTv(h) && !p) {
        var mount = homeHeroBeforeArabic, token = state.token;
        var startEpisode = function (ep) {
          if (mount && (homeHeroBeforeArabic !== mount || state.view !== 'browse' || state.token !== token)) return;
          play(h, ep);
        };
        loadTvMeta(h).then(function () { startEpisode(tvFirst(h)); }, function () { startEpisode(1001); });
        return;
      }
      play(h, h.kind === 'movie' ? 1 : (p ? p.ep : 1)); return;
    }
    if (e.id === 'heroInfo') { var h2 = state.hero[state.heroIdx]; if (h2) openDetail(h2); return; }
    if (e.id === 'setSave') { store.set('ea_popcorn_server', $('serverInput').value.trim()); $('setUsing').textContent = streamServerStatus(); toast('Saved'); state.cache = {}; loadHome(true); return; }
    if (e.id === 'setReset') { store.set('ea_popcorn_server', ''); $('serverInput').value = ''; $('setUsing').textContent = streamServerStatus(); toast('Reset to default'); state.cache = {}; loadHome(true); return; }
    if (e.id === 'setTest') { testStreams(); return; }
    if (e.id === 'noticeOk') { hideNotice(false); return; }
    if (e.id === 'noticeNever') { hideNotice(true); return; }
    if (e.id === 'setTips') { store.set('ea_notice_off', !store.get('ea_notice_off', false)); paintTipsBtn(); toast(store.get('ea_notice_off', false) ? 'Startup tips off' : 'Startup tips on'); return; }
    if (e.id === 'retryHome') { loadHome(true); return; }
    if (e.id === 'accLogin') { doAuth('login'); return; }
    if (e.id === 'accRegister') { doAuth('register'); return; }
    if (e.id === 'accLogout') { logout(); return; }
    if (e.id === 'accSync') { syncNow(true); return; }
    if (e.id === 'alLink') { alStartLink(); return; }
    if (e.id === 'alAuto') { store.set('ea_al_auto', !alAutoOn()); renderAniList(); return; }
    if (e.id === 'alUnlink') { alUnlink(); return; }
    if (e.id === 'dAL') { alCycle(); return; }
    if (e.id === 'clearHist') { clearHist(); renderHistory(); toast('History cleared'); setFocus($('clearHist')); return; }
    if (e.id === 'dSrcBtn' || e.id === 'dQBtn') { var dk = e.id === 'dSrcBtn' ? 'src' : 'q'; openDropKey() === dk ? closeDrops(true) : openDrop(dk); return; }
    if (e.__dropval !== undefined) { pickDrop(e.__drop, e.__dropval); return; }
    if (e.id === 'gNew') { liteGate(); return; }
    if (e.id === 'gSkip') { store.set('ea_lite_skipped', true); liteGateDone(true); return; }
    if (e.id === 'tourNext') { if (state.tourI >= TOUR.length - 1) tourClose(); else tourShow(state.tourI + 1); return; }
    if (e.id === 'tourPrev') { tourShow(Math.max(0, state.tourI - 1)); return; }
    if (e.id === 'tourSkip') { tourClose(); return; }
    if (e.id === 'setTour') { tourShow(0); return; }
    if (e.id === 'dirPlay') { directSave(true); return; }
    if (e.id === 'dirSave') { directSave(false); return; }
    if (e.id === 'dirPhone') { directPhone(); return; }
    if (e.__dplay !== undefined) { directPlay(directList()[e.__dplay]); return; }
    if (e.__ddel !== undefined) { var dl = directList(); dl.splice(e.__ddel, 1); store.set('ea_direct', dl); renderDirect(false); setFocus($('dirUrl')); return; }
    if (e.id === 'dPhone') { phoneOpen(state.anime); return; }
    if (e.id === 'dRemove') { removeProg(keyOf(state.anime)); paintDetailButtons(); renderEpisodes(); toast('Removed from Continue Watching'); setFocus($('dPlay')); return; }
    if (e.id === 'dBack') { closeDetail(); return; }
    if (e.id === 'trailerClose') { closeTrailer(); return; }
    if (e.id === 'dTrailer') { openTrailer(); return; }
    if (e.id === 'dPlay') { startFromDetail(); return; }
    if (e.id === 'dList') { toggleList((state.detailSeries || [])[0] || state.anime); paintDetailButtons(); return; }
    if (e.id === 'dStatus') { var cs = statusOf(state.anime), nx = ST_CYCLE[(ST_CYCLE.indexOf(cs) + 1) % ST_CYCLE.length]; setStatus(state.anime, nx); paintDetailButtons(); toast('Marked ' + ST_LABEL[nx]); return; }
    if (e.__lst !== undefined) { state.lst = e.__lst; renderList(); var again = $('listChips').querySelectorAll('.chip'); for (var q = 0; q < again.length; q++) if (again[q].__lst === e.__lst) setFocus(again[q]); return; }
    if (e.__genre !== undefined) { state.genre = state.genre === e.__genre ? '' : e.__genre; paintChips(); runSearch(); return; }
    if (e.__season !== undefined) {
      stopTitlePreview('season changed', 'detail');
      if (state.detailSeries && state.detailSeries.length) {
        var selected = state.detailSeries[e.__season];
        if (selected) openDetail(selected, 0, true);
        setFocus($('dEps').querySelector('.cur.focusable, .focusable') || $('dSeasonToggle')); return;
      }
      state.epPicker = ''; state.tvSeason = e.__season; state.epRange = 0; renderEpisodes();
      var season = tvSeasons(state.anime)[state.tvSeason], progress = progOf(state.anime);
      if (season && season.eps.length) {
        state.historyEp = progress && tvS(progress.ep) === season.s ? progress.ep : season.s * 1000 + Number(season.eps[0].e);
        paintDetailButtons();
      }
      setFocus($('dEps').querySelector('.focusable') || $('dSeasonToggle') || $('dRanges').firstChild); return;
    }
    if (e.id === 'setAdvanced') { toggleSettingsAdvanced(e.getAttribute('aria-expanded') !== 'true'); return; }
    if (e.__set !== undefined) { if (e.__set === 'custom') editCustomSource(); else cycleAppSetting(e.__set); return; }
    if (e.__feed && EA.feed) { EA.feed.activate(e); return; }
    if (e.__rows) { rowsAct(e.__rows); return; }
    if (e.id === 'setRowsBtn') { openRows(); return; }
    if (e.__p) { profAct(e.__p); return; }
    if (e.id === 'navProf') { EA_PROF.switchTo(); return; }
    if (e.__x === 'p2p') { store.set('ea_p2p', !p2pOn()); paintExtras(); var pb2 = $('setExtra').querySelectorAll('.setr'); for (var q2 = 0; q2 < pb2.length; q2++) if (pb2[q2].__x === 'p2p') setFocus(pb2[q2], true); toast('P2P streams ' + (p2pOn() ? 'on' : 'off')); return; }
    if (e.__x) { openExtra(e.__x); return; }
    if (e.__pre !== undefined) { setPre(e.__pre, preState(e.__pre) === 'on' ? 'off' : 'on'); paintAddonList(); paintExtras(); var pb = $('xList').children[PRE.map(function (p) { return p.id; }).filter(function (id) { return preState(id) !== 'gone'; }).indexOf(e.__pre)]; if (pb) setFocus(pb, true); return; }
    if (e.id === 'xRestore') { PRE.forEach(function (p) { setPre(p.id, 'on'); }); paintAddonList(); paintExtras(); xmsg('Preinstalled add-ons restored'); return; }
    if (e.__xdel !== undefined) { var al = userAddons(); al.splice(e.__xdel, 1); store.set('ea_addons', al); paintAddonList(); paintExtras(); if (!hasExtra() && state.mvia === 'addon') { state.mvia = 'auto'; store.set(playbackKey('ea_msrc'), 'auto'); } setFocus($('xUrl')); return; }
    if (e.id === 'xProv') { var pi = 0; DEBRIDS.forEach(function (d, i) { if (d[0] === state.xProv) pi = i; }); state.xProv = DEBRIDS[(pi + 1) % DEBRIDS.length][0]; paintProv(); return; }
    if (e.id === 'xSave') { saveExtra(); return; }
    if (e.id === 'xRemove') { removeExtra(); return; }
    if (e.id === 'xPhone') { phoneExtra(); return; }
    if (e.id === 'xClose') { closeExtra(); setFocus($('setExtra').firstChild); return; }
    if (e.id === 'setCustomSave') { saveCustomSource(); return; }
    if (e.id === 'setCustomCancel') { $('setCustomBox').className = 'hidden'; setFocus($('setApp').lastChild); return; }
    if (e.id === 'setResetAll') { resetAppSettings(); return; }
    if (e.id === 'setSubPos') { setSubPos((subPos() + 1) % SUBPOS.length); paintSetSubs(); return; }
    if (e.id === 'setSubSize') { var zs = SUBSIZE.map(function (x) { return x[0]; }); store.set('ea_subsize', zs[(zs.indexOf(subSize()) + 1) % zs.length]); applySubStyle(); paintSetSubs(); return; }
    if (e.id === 'setLite') { LITE = !LITE; store.set('ea_lite', LITE); document.body.className = bodyCls(); paintSetSubs(); toast('Fast mode ' + (LITE ? 'on' : 'off')); if (!LITE && state.hero.length > 1) setHeroList(state.hero); return; }
    if (e.__range !== undefined) {
      state.epPicker = ''; state.epRange = e.__range; renderEpisodes();
      setFocus($('dEps').querySelector('.focusable') || $('dRangeToggle') || $('dRanges').firstChild); return;
    }
    if (e.__ep) { play(state.anime, e.__ep); return; }
    if (e.__cont) { state.returnFocus = e; state.anime = e.__anime; play(e.__anime, e.__cont.ep); return; }
    if (e.__anime) {
      if (state.view === 'detail' && $('dMore').contains(e)) openSimilarTitle(e);
      else openDetail(e.__anime, e.__hist && e.__hist.ep);
    }
  }

  function testStreams() {
    var out = $('setOut'); out.textContent = 'Testing every scraper (can take ~30s)…';
    store.set('ea_popcorn_server', $('serverInput').value.trim());
    $('setUsing').textContent = streamServerStatus();
    api({ action: 'debug', title: 'Solo Leveling', alt: 'Ore dake Level Up na Ken', ep: 1 }).then(function (d) {
      out.innerHTML = d.providers.map(function (p) {
        return p.ok ? '<span class="ok">' + ic('check', 'Available') + ' ' + esc(p.provider) + '  ' + p.ms + 'ms</span>'
                    : '<span class="bad">' + ic('close', 'Failed') + ' ' + esc(p.provider) + ': ' + esc(String(p.error).slice(0, 160)) + '</span>';
      }).join('\n');
    }).catch(function (e) { out.innerHTML = '<span class="bad">Server unreachable: ' + esc(e.message) + '</span>'; });
  }

  // Remove a card from Continue Watching / History (mouse ✕, or Delete / X / red button on the remote)
  function removeCard(c) {
    if (!c || (!c.__cont && !c.__hist)) return false;
    var key = keyOf(c.__anime);
    if (c.__cont) { removeProg(key); toast('Removed from Continue Watching'); }
    else if (c.__hist) { removeHist(c.__hist.key || key, c.__hist.ep); toast('Removed from history'); }
    else return false;
    var next = c.nextSibling || c.previousSibling, track = c.parentNode;
    track.removeChild(c);
    if (hasCls(track, 'track') && !track.children.length) { var row = track.parentNode; row.parentNode.removeChild(row); }
    var hm = $('histMsg'); if (c.__hist && !$('histGrid').children.length) hm.textContent = 'Nothing watched yet.';
    setFocus(next || (c.__hist ? $('clearHist') : $('heroPlay')));
    return true;
  }

  // ----- first-run notice (controls) with "Don't show again" -----
  // ----- Navigation tutorial: a few cards with a drawn remote; first start of Lite, and Settings → Tips -----
  var TOUR = [
    ['Welcome' + (ED_LITE ? ' to AniUltimatium Lite' : ''), ED_LITE ? 'AniUltimatium Lite comes with nothing to watch built in: it plays what you add — your add-ons, your debrid account, your IPTV playlist and your own direct streams. This short tour shows how to get around with the remote.' : 'This short tour shows how to get around with the remote.', ''],
    ['Move and select', 'The arrow keys move the white highlight. OK opens or plays what is highlighted. Back (Return) goes one step back; on the first page it asks before closing the app.', 'arrows'],
    ED_LITE ? ['The side menu', 'Press Left until you reach the menu on the left. Up and Down move between pages (Movies, TV Shows, Live TV, Direct stream, Search, Settings…). Right goes back into the page.', 'arrows'] : ['The top bar', 'Press Up until you reach the bar at the top. Left and Right move between pages (Movies, TV Shows, Live TV, Search, Settings…). Down goes back into the page.', 'up'],
    ['The big banner', 'On Play, Left shows the previous title; on View Details, Right shows the next. Down moves to the rows, where Left and Right scroll through the titles.', 'lr'],
    ['Settings', 'Categories are on the left, their options in the middle, and an explanation on the right. Right enters a category, Left goes back to the list. The search box at the top finds any setting.', 'lr'],
    ['Your add-ons and sources', ED_LITE ? 'Next you connect your Stremio or Nuvio add-ons with a QR code. When you press Play, Lite picks one of your add-ons at random; select the playback settings gear, then Advanced, to pick another, or the first in your list.' : 'Settings → Extra sources → Add-ons → Send from phone. Scan the QR code and sign in to your Stremio account on the phone to bring your add-ons, or switch the preinstalled ones on and off here.', 'ok'],
    ['In the player', 'OK plays or pauses. When Skip is highlighted, OK skips the segment. Left and Right jump 10 seconds. Up highlights Skip or the settings gear. Select the gear to open playback settings.', 'ok']
  ];
  function tourRemote(k) {
    var on = function (x) { return k === x || (k === 'arrows' && /^(up|down|left|right)$/.test(x)) || (k === 'lr' && /^(left|right)$/.test(x)) ? ' on' : ''; };
    return '<div class="trem"><i class="tu' + on('up') + '"></i><i class="tl' + on('left') + '"></i><b class="tok' + on('ok') + '">OK</b><i class="tr' + on('right') + '"></i><i class="td' + on('down') + '"></i></div>';
  }
  function tourShow(i) {
    var t = $('tour'); if (!t) { t = el('div', ''); t.id = 'tour'; document.body.appendChild(t); }
    if (state.view !== 'tour') { state.tourPrev = state.view; state.tourFocus = state.focusEl; }
    state.view = 'tour'; state.tourI = i; var c = TOUR[i];
    t.innerHTML = '<div class="tbox"><div class="tstep">' + (i + 1) + ' / ' + TOUR.length + '</div>' + (c[2] ? tourRemote(c[2]) : '<div class="tlogo">' + ic('play') + '</div>') +
      '<h2>' + esc(c[0]) + '</h2><p>' + esc(c[1]) + '</p><div class="tdots">' + TOUR.map(function (x, j) { return '<i' + (j === i ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' +
      '<div class="setrow">' + (i ? '<button id="tourPrev" class="btn focusable">Back</button>' : '<button id="tourSkip" class="btn focusable">Skip</button>') + '<button id="tourNext" class="btn primary focusable">' + (i === TOUR.length - 1 ? 'Start watching' : 'Next') + '</button></div></div>';
    t.className = ''; setFocus($('tourNext'));
  }
  function tourClose() {
    store.set('ea_tour_done', true); var t = $('tour'); if (t) t.className = 'hidden';
    if (ED_LITE && !store.get('ea_lite_linked', false) && !store.get('ea_lite_skipped', false)) { state.view = state.tab; liteGate(); return; }
    state.view = state.tourPrev && state.tourPrev !== 'tour' ? state.tourPrev : state.tab;
    if (state.tourFocus && document.body.contains(state.tourFocus)) setFocus(state.tourFocus); else { var f = isHomeTab(state.tab) ? $('heroPlay') : null; if (f) setFocus(f); }
  }
  // ----- Lite sign-in gate: Lite has nothing built in, so the first thing it needs is your add-ons. Scan, sign in to Stremio (or send Nuvio / Stremio add-on addresses) on the phone, done. -----
  function liteGate() {
    var g = $('gate'); if (!g) { g = el('div', ''); g.id = 'gate'; document.body.appendChild(g); }
    if (state.view !== 'gate') state.gatePrev = state.view;
    state.view = 'gate'; clearInterval(state.gPoll);
    g.innerHTML = '<div class="gbox"><div class="gleft"><div class="gbrand">AniUltimatium <b>Lite</b></div><h1>Connect your add-ons</h1>' +
      '<p>Lite plays only what you add. Scan the code with your phone, sign in to your <b>Stremio</b> account (or send your <b>Nuvio</b> / Stremio add-on addresses) and choose the add-ons to bring here.</p>' +
      '<ol><li>Scan the QR code with your phone camera.</li><li>Sign in to Stremio and tick your add-ons.</li><li>Press <b>Send to my TV</b>. This screen continues by itself.</li></ol>' +
      '<div id="gMsg" class="gmsg">Getting a code…</div><div class="setrow"><button id="gNew" class="btn primary focusable">New code</button><button id="gSkip" class="btn focusable">Skip for now</button></div><div class="gnote">You can connect your add-ons later in Settings → Extra sources → Add-ons.</div></div>' +
      '<div class="gright"><div id="gQr"></div><div id="gCode"></div></div></div>';
    g.className = ''; setFocus($('gNew'));
    api({ action: 'pair_start' }).then(function (p) {
      if (state.view !== 'gate') return;
      $('gMsg').textContent = 'Waiting for your phone…'; $('gCode').innerHTML = 'or open <b>' + esc(p.url.replace(/^https?:\/\//, '')) + '</b> and enter <b>' + esc(p.code) + '</b>';
      if (EA.qr) EA.qr($('gQr'), p.url + '?code=' + p.code + '&lite=1&kind=stremio');
      var until = Date.now() + p.expiresIn * 1000;
      state.gPoll = setInterval(function () {
        if (state.view !== 'gate') { clearInterval(state.gPoll); return; }
        if (Date.now() > until) { clearInterval(state.gPoll); $('gMsg').textContent = 'The code expired. Press OK for a new code.'; return; }
        api({ action: 'pair_poll', code: p.code }).then(function (x) {
          if (x.status === 'expired') { clearInterval(state.gPoll); $('gMsg').textContent = 'The code expired. Press OK for a new code.'; return; }
          if (x.status !== 'ok' || !x.playlist) return;
          var d = x.playlist;
          if (d.type === 'stremio') applyStremio(d); else if (d.type === 'addon') addAddon(d.url, hostOf(d.url)); else if (d.type === 'debrid') store.set('ea_debrid', { p: d.p, k: d.k }); else return;
          clearInterval(state.gPoll); store.set('ea_lite_linked', true);
          $('gMsg').textContent = 'Connected.'; setTimeout(function () { liteGateDone(); }, 600);
        }).catch(function () {});
      }, 3000);
    }).catch(function (e) { $('gMsg').textContent = 'Could not get a code: ' + e.message + '. Press OK to try again.'; });
  }
  function liteGateDone(skipped) {
    clearInterval(state.gPoll); var g = $('gate'); if (g) g.className = 'hidden';
    state.view = state.tab; var n = liteStreamList().length;
    toast(skipped ? 'Skipped. Nothing will play until you add an add-on: Settings → Extra sources → Add-ons' : n ? n + ' add-on' + (n > 1 ? 's' : '') + ' ready' : 'Connected. Add an add-on that gives streams (Torrentio, MediaFusion…) in Settings → Extra sources');
    if (isHomeTab(state.tab)) { var f = $('heroPlay'); if (f) setFocus(f); }
  }
  function showNotice() {
    state.noticePrev = state.view; state.view = 'notice';
    $('notice').className = ''; setFocus($('noticeOk'));
  }
  function hideNotice(never) {
    if (never) { store.set('ea_notice_off', true); toast('Tips hidden — turn them back on in Settings'); }
    $('notice').className = 'hidden';
    state.view = state.noticePrev && state.noticePrev !== 'notice' ? state.noticePrev : state.tab;
    var f = isHomeTab(state.tab) ? $('heroPlay') : null; if (f) setFocus(f);
  }
  function paintTipsBtn() { var off = store.get('ea_notice_off', false); $('setTips').innerHTML = ic(off ? 'unplug' : 'check') + (off ? ' Startup tips: Off' : ' Startup tips: On'); }
  function goBack() {
    if (window.TVDrawer && TVDrawer.isOpen()) { TVDrawer.close(true); return; }
    if (state.view === 'search' && document.activeElement === $('searchInput')) {
      state.lastBack = Date.now(); $('searchInput').blur(); return;
    }
    if (EA.sports && EA.sports.back()) return;                                              // Live Sports: the match sheet and its embedded player have their own Back
    if (state.liveOn && EA.live) { EA.live.back(); return; }                           // Live TV player: its own Back
    if (state.trailerOn) { closeTrailer(); return; }
    if (state.view === 'gate') { askExit(); return; }
    if (state.view === 'tour') { tourClose(); return; }
    if (state.view === 'notice') { hideNotice(false); return; }
    if (state.view === 'modal' && EA.live) { EA.live.closeModal(); return; }
    if (state.view === 'player' && state.oldEng) { hideOldEng(); closePlayer(); return; }
    if (state.view === 'player' && state.sheetOpen) { closeSources(); return; }
    if (state.view === 'player' && state.menuOpen) { backMenu(); return; }          // Back closes the settings menu first
    if (state.view === 'player' && state.providerFocus) { leaveProvider(); return; }
    if (state.view === 'player' && state.hudIdx >= 0) { hudFocusLeave(); return; }
    if (state.view === 'detail' && anyDropOpen()) { closeDrops(true); return; }
    if (state.view === 'detail' && state.epPicker) { detailPicker(state.epPicker); return; }
    if (state.view === 'detail' && $('dOptions') && $('dOptions').className !== 'hidden') { toggleDetailOptions(false, true); return; }
    if (state.view === 'detail' && inEpisodeGuide()) { returnToTitleOverview(); return; }
    if (state.view === 'settings' && $('setAdvanced') && $('setAdvanced').getAttribute('aria-expanded') === 'true') {
      toggleSettingsAdvanced(false); setFocus($('setAdvanced')); return;
    }
    if (state.view === 'player') closePlayer();
    else if (state.view === 'detail') closeDetail();
    else if (state.tab === 'browse' && openGenre) closeBrowseGenre();
    else if (state.tab === 'discover' && activeView().scrollTop > 30) {
      activeView().scrollTop = 0;
      $('nav').removeAttribute('data-away');
      setFocus(state.hero.length ? $('heroPlay') : $('tabs').querySelector('.active'), true);
    }
    else if (!ED_LITE && browseTab(state.tab)) showTab('browse', true);
    else if (state.tab !== (ED_LITE ? firstCat() : 'discover')) showTab(ED_LITE ? firstCat() : 'discover', true);                                   // first the first shown category (Anime, unless hidden)
    else askExit();
  }
  // Back on the first screen: "Exit Popcorn?" Yes / No. No is chosen by default and Back means No, so a stray Back never closes the app.
  var exitBox = null;
  function canExit() { return !!((IS_TV && window.tizen && tizen.application) || (window.AniNative && AniNative.exit)); }
  function doExit() {
    if (IS_TV && window.tizen && tizen.application) tizen.application.getCurrentApplication().exit();
    else if (window.AniNative && AniNative.exit) AniNative.exit();                                   // Android TV / Fire TV app
  }
  function askExit() {
    if (exitBox) { exitBox.__close(); return; }
    if (!canExit()) return;                                                                          // a web page cannot close itself
    var prev = state.focusEl, sel = 1;
    exitBox = el('div', 'exitask', '<div class="ex-box"><h3>Exit Popcorn?</h3><p>Are you sure you want to exit?</p><div class="ex-btns"><button class="btn ex-yes">Yes, exit</button><button class="btn ex-no">No</button></div></div>');
    var yes = exitBox.querySelector('.ex-yes'), no = exitBox.querySelector('.ex-no');
    function paint() { yes.className = 'btn ex-yes' + (sel === 0 ? ' focused' : ''); no.className = 'btn primary ex-no' + (sel === 1 ? ' focused' : ''); }
    function close() { document.removeEventListener('keydown', onKey, true); if (exitBox && exitBox.parentNode) exitBox.parentNode.removeChild(exitBox); exitBox = null; if (prev && document.body.contains(prev)) setFocus(prev, true); }
    function onKey(e) {
      e.preventDefault(); e.stopPropagation(); var k = e.keyCode; state.lastBack = Date.now();
      if (k === KEY.LEFT || k === KEY.UP) sel = 0;
      else if (k === KEY.RIGHT || k === KEY.DOWN) sel = 1;
      else if (k === KEY.ENTER) { if (sel === 0) doExit(); else close(); return; }
      else if (isBackKey(k) || k === KEY.STOP) { close(); return; }
      paint();
    }
    yes.onclick = function () { doExit(); }; no.onclick = function () { close(); };
    exitBox.__close = close; document.body.appendChild(exitBox); document.addEventListener('keydown', onKey, true); paint();
  }

  function handlePlaybackKey(e) {
    var k = e.keyCode;
    e.preventDefault();
    if (state.providerFocus) {
      if (isBackKey(k)) { state.lastBack = Date.now(); leaveProvider(); }
      return;
    }
    if (e.repeat && (k === KEY.ENTER || k === KEY.SPACE || k === KEY.PLAYPAUSE)) return;
    if (k === KEY.STOP) { closePlayer(); return; }
    if (state.playFail && k === KEY.PLAY) { retryPlay(); return; }
    if (k === KEY.PLAY || k === KEY.PAUSE || k === KEY.PLAYPAUSE || k === KEY.SPACE) { transportKey(k); return; }
    if (k === KEY.RW || k === KEY.FF) { seek(k === KEY.RW ? -10 : 10); return; }
    if (state.sheetOpen) { if (isBackKey(k)) { state.lastBack = Date.now(); closeSources(); } else sourcesKey(k); return; }
    if (state.menuOpen) { if (isBackKey(k)) { state.lastBack = Date.now(); backMenu(); } else menuKey(k); return; }
    if (state.hudIdx >= 0 && hudFocusKey(k)) return;
    if (isBackKey(k) || k === KEY.STOP) { state.lastBack = Date.now(); closePlayer(); }
    else if (state.playFail && k === KEY.ENTER) retryPlay();
    else if (k === KEY.ENTER) transportKey(k);
    else if (k === KEY.LEFT) seek(-10);
    else if (k === KEY.RIGHT) seek(10);
    else if (k === KEY.UP) primaryUp();
    else if (k === 81 || k === 83 || k === 403 || k === 457) focusHudAction('menu');
    else if (k === KEY.DOWN) hudFocusEnter();
    else if (k === 70) toggleFS();
    else if (!state.embed && k === 77) playerAct('mute');
    else if (k === 74) seek(-10);                                                                       // J / L: 10 s back / forward (Mac and laptop keyboards)
    else if (k === 76) seek(10);
    else if (!state.embed && k === 188) cycleSpeed(-1); else if (!state.embed && k === 190) cycleSpeed(1);                                // , and . : slower / faster
    else if (k === 187 || k === 107 || k === 61) volume(0.05); else if (k === 189 || k === 109 || k === 173) volume(-0.05);   // + / -
    else if (!state.embed && k === 84) togglePip();                                                                      // T: picture in picture
    else if (k >= 48 && k <= 57) { seekToTime((state.embed ? state.cin.d : video.duration) * (k - 48) / 10); }   // 0-9: jump to 0 %-90 %
    else if (k === 67 || k === 404) focusHudAction('menu');
    else if (k === 78) stepEp(1);
    else if (k === 80) stepEp(-1);
    else hud();
  }

  // Some shells deliver the same Return as both a DOM key and a hardware event.
  // A Return that closes the drawer, Details or a player layer can echo on the revealed page.
  var layerReturn = null;
  function layerReturnEvent(e, source) {
    var now = Date.now(), r = layerReturn;
    var ownsReturn = state.view === 'detail' || (state.view === 'player' && !state.liveOn) || state.view === 'sportsplay' || state.view === 'sportssheet' || (window.TVDrawer && TVDrawer.isOpen());
    if (r && now - r.at > (r.held ? 1800 : 850)) r = layerReturn = null;
    if (!ownsReturn && !r) return false;
    if (source === 'up') {
      if (r) { r.held = false; r.released = true; r.at = now; }
    } else {
      var key = source === 'key';
      var samePress = e.repeat || (r && (key ? (r.held || (!r.key && !r.released)) : (r.key && (!r.native || r.held))));
      if (!samePress && !ownsReturn) { layerReturn = null; return false; }
      if (!samePress) r = layerReturn = { key: false, native: false, held: false, released: false, at: now };
      if (r) {
        r.at = now;
        if (key) { r.key = true; r.held = typeof e.repeat === 'boolean'; } else r.native = true;
      }
      if (!samePress) { state.lastBack = now; goBack(); }
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  }
  document.addEventListener('keyup', function (e) {
    if (isBackKey(e.keyCode)) layerReturnEvent(e, 'up');
  }, true);
  document.addEventListener('keydown', function (e) {
    lastMouseMove = 0;  // A stationary pointer can receive mouseover when Back uncovers a card.
    var k = e.keyCode;
    if (isBackKey(k)) { if (layerReturnEvent(e, 'key')) return; }
    else if (layerReturn && !layerReturn.held) layerReturn = null;
    if (EA.sports && EA.sports.key(e)) return;                                        // Live Sports: match sheet and embedded player keys
    if (EA.live && EA.live.key(e)) return;                                            // Live TV: its own lists, zapping and player keys
    if (state.view === 'player' && state.oldEng) { oldEngKey(e); return; }
    if (state.view === 'player') { handlePlaybackKey(e); return; }
    var ae = document.activeElement, typing = ae && ae.tagName === 'INPUT';
    // Some Samsung versions blur the input before delivering the IME result.
    if (state.view === 'search' && (ae === $('searchInput') || state.focusEl === $('searchInput')) && (k === 65376 || k === 65385)) {
      $('searchInput').blur();
      if (k === 65376) runSearch(true); else state.lastBack = Date.now();
      return;
    }
    if (typing) {
      if (ae.id === 'searchInput') {
        if (k === KEY.BACK || k === KEY.ESC) { e.preventDefault(); state.lastBack = Date.now(); ae.blur(); return; }
        // Keyboard arrows and composition belong to the native TV input panel.
        if (searchComposing || e.isComposing || k === 229 || (IS_TV && (k === KEY.DOWN || k === KEY.UP))) return;
        if (k === KEY.ENTER) { e.preventDefault(); ae.blur(); runSearch(true); return; }
      }
      if (k === KEY.ENTER) { e.preventDefault(); ae.blur(); return; }
      if (k === KEY.BACK || k === KEY.ESC) { e.preventDefault(); ae.blur(); return; }
      if (k === KEY.DOWN || k === KEY.UP) {
        e.preventDefault(); setFocus(ae, true); ae.blur(); move(k === KEY.DOWN ? 'down' : 'up');
      }
      return; // everything else edits the text
    }
    if ((k === 46 || k === 88 || k === 403) && state.focusEl && removeCard(state.focusEl)) { e.preventDefault(); return; }
    switch (k) {
      case KEY.UP: e.preventDefault(); move('up'); break;
      case KEY.DOWN: e.preventDefault(); move('down'); break;
      case KEY.LEFT: e.preventDefault(); move('left'); break;
      case KEY.RIGHT: e.preventDefault(); move('right'); break;
      case KEY.ENTER: e.preventDefault(); if (state.focusEl) activate(state.focusEl); break;
      case KEY.BACK: case KEY.ESC: case KEY.BKSP: case 166: case 461: case 10182: e.preventDefault(); state.lastBack = Date.now(); goBack(); break;
      default:
        // laptop convenience: "/" jumps to search
        if (k === 191 && state.view !== 'detail') { e.preventDefault(); showTab('search'); }
    }
  });

  // Mouse / Magic Remote pointer support
  var lastMouseMove = 0;                                                         // a still cursor under a screen that changed must not steal the remote's focus
  document.addEventListener('mousemove', function () { lastMouseMove = Date.now(); }, true);
  document.addEventListener('mouseover', function (e) {
    if (state.view === 'player' || Date.now() - lastMouseMove > 350) return;
    if (state.view === 'search' && document.activeElement === $('searchInput')) return;
    var f = up(e.target, 'focusable');
    if (f && f !== state.focusEl && f.tagName !== 'INPUT') setFocus(f, true);
  });
  document.addEventListener('click', function (e) {
    lastMouseMove = 0;  // An opened page must keep its focus until the pointer actually moves again.
    if (state.view === 'player') return;
    var ha = up(e.target, 'harr');
    if (ha) { stepHero(parseInt(ha.getAttribute('data-hd'), 10)); return; }
    var rb = up(e.target, 'rowbtn');
    if (rb) { var tr = rb.parentNode.parentNode.parentNode.querySelector('.track'); tr.scrollLeft += parseInt(rb.getAttribute('data-dir'), 10) * tr.clientWidth * 0.8; return; }
    if (state.view === 'detail' && anyDropOpen() && !up(e.target, 'dsopt') && e.target.id !== 'dSrcBtn' && e.target.id !== 'dQBtn' && !up(e.target, 'focusable')) closeDrops(false);
    var cx = up(e.target, 'cx');
    if (cx) { removeCard(up(cx, 'card')); return; }
    var f = up(e.target, 'focusable');
    if (!f) return;
    if (f !== state.focusEl) setFocus(f, true);
    activate(f);
  });
  $('searchInput').addEventListener('compositionstart', function () { searchComposing = true; queueSearch(); });
  $('searchInput').addEventListener('compositionend', function () { searchComposing = false; queueSearch(); });
  $('searchInput').addEventListener('input', queueSearch);
  $('searchInput').addEventListener('blur', function () { if (searchComposing) { searchComposing = false; queueSearch(); } });
  ['viewHome', 'viewSearch', 'viewList', 'viewHistory', 'viewAccount', 'viewSettings', 'viewSchedule', 'viewSports', 'viewDream'].forEach(function (id) {
    $(id).addEventListener('scroll', function () { $('nav').className = this.scrollTop > 40 ? 'solid' : ''; });
  });
  window.addEventListener('online', function () {
    if (!apiBase() || state.tab !== state.view) return;
    if (state.tab === 'browse' && !openGenre) renderBrowse(false);
    else if (isHomeTab(state.tab) && $('retryHome')) loadHome(true);
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden || state.view !== 'player' || (EA.live && EA.live.playing()) || (window.AVP && AVP.active())) return;
    if (state.embed) { if (hostTransport() && !state.cin.paused) hostCommand('pause'); }
    else video.pause();
  });
  video.addEventListener('avseekerror', function () { toast('This stream could not seek'); });
  video.addEventListener('avcommanderror', function () { paintPlayBtn(); toast('The TV could not change playback'); });

  // ======================= Bridge for public/live.js (Live TV) =======================
  var EA = window.EA = { previewHero: function (a, hooks) { return startTitlePreview(a, 'home', hooks); },
    previewDetail: previewDetail, stopPreview: stopTitlePreview, state: state, $: $, el: el, esc: esc, ic: ic, fmt: fmt, store: store, toast: toast, setFocus: setFocus, KEY: KEY, isBackKey: isBackKey, apiBase: apiBase, video: video,
    card: card, keyOf: keyOf, progOf: progOf, getProg: getProg, getHist: getHist, inList: inList, listItem: listItem, openDetail: openDetail, aniQuery: aniQuery, aniMap: aniMap, catalogueTitles: catalogueTitles, tname: tname, airIn: airIn, fmtTime: fmtTime, paintAir: paintAir, paintAirBadges: paintAirBadges, makeRow: makeRow, showHero: showHero, refreshDetailTags: refreshDetailTags, ST_LABEL: ST_LABEL, feed: null,
    hasCls: hasCls, up: up, srcOpts: srcOpts, play: function (a, ep, t) { return play(a, ep, t); }, IS_TV: IS_TV, OLD_ENGINE: OLD_ENGINE, CHROME_V: CHROME_V, lite: function () { return LITE; }, stopVideo: stopVideo, addons: function () { return { n: addonList().length, list: addonsParam(), names: addonNamesParam() }; }, showTab: showTab, paintTabs: paintTabs, live: null };

  // ======================= Init =======================
  if (window.TVDrawer) TVDrawer.bind({
    state: state, view: activeView, focus: setFocus, activate: activate, back: isBackKey, returnEvent: layerReturnEvent, changed: syncSpotlight,
    allowed: function () {
      var start = $('start'), typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
      return state.view === state.tab && !state.trailerOn && !state.liveOn && !exitBox && !typing &&
        !searchComposing && !(start && !hasCls(start, 'out'));
    }
  });
  try {
    if (window.tizen && tizen.tvinputdevice) {
      ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'Info', 'ChannelUp', 'ChannelDown', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function (n) {
        try { tizen.tvinputdevice.registerKey(n); } catch (e) {}
      });
    }
  } catch (e) {}
  document.addEventListener('tizenhwkey', function (e) {
    if (e.keyName !== 'back' || layerReturnEvent(e, 'native')) return;
    if (Date.now() - (state.lastBack || 0) > 500) { e.preventDefault(); goBack(); }
  });
  initPlayerIcons();
  applySubStyle(); applyAccent();
  buildChips();
  paintTabs();
  setFocus($('heroPlay'));
  (function () {                                                                               // Settings: Start on (a hidden category starts on the first shown one)
    if (!ED_LITE) { showTab('discover', false); return; }
    var st = store.get('ea_start', 'home'); if (!catOn(st)) st = firstCat();
    if (st === 'home') loadHome(); else showTab(st, false);
  })();
  if (auth()) syncNow(false);
  if (alAuth() && !alAuth().id) alLoadViewer().then(function () { state.alRowAt = 0; renderContinue(); }).catch(function () {});
  paintProfBtn();
  try { localStorage.removeItem('ea_boot'); } catch (e) { /* ignore */ }                         // started properly: start.js counts starts that never got this far (safe mode)
  var goAl = false; try { goAl = sessionStorage.getItem('ea_al_go') === '1'; sessionStorage.removeItem('ea_al_go'); } catch (e) { /* ignore */ }
  if (goAl) { showTab('account', false); setTimeout(function () { alStartLink(); }, 300); }                    // chosen on the "Connect to your list!" step
  else if (window.EA_SAFE) toast('Reduced motion is active after a startup problem.');
  else if (ED_LITE && !store.get('ea_tour_done', false)) setTimeout(function () { tourShow(0); }, 400);
  else if (ED_LITE && !store.get('ea_lite_linked', false) && !store.get('ea_lite_skipped', false)) setTimeout(function () { liteGate(); }, 300);
  else if (ED_LITE && !store.get('ea_notice_off', false)) showNotice();
  phoneBoot();
  window.EA_trim = function () { apiCache = {}; state.hero = state.hero.slice(0, 8); };                          // the Android shell calls this when the system is short of memory
})();
