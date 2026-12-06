'use strict';
// Stream verification: evidence of readable media from this host, not of decoded playback.
//   MP4:  a small ranged read must return video bytes (not an HTML / JSON error page).
//   HLS:  the playlist must parse; a master playlist's first variant must list segments; the encryption key (if any) must be readable;
//         and the FIRST SEGMENT's prefix must look like media (MPEG-TS, fMP4, AAC or a supported wrapper).
// Nothing is decrypted, unlocked or bypassed: this only reads what the player itself would read.
const { withDeadline, followGet, cancelBody } = require('./http');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const BAD_TYPE = /text\/html|application\/json|text\/xml|application\/xml|text\/plain/;
const MEDIA_PREFIX = 2048, PLAYLIST_LIMIT = 256 * 1024;

function headersOf(r, ua) {
  const h = Object.assign({ 'User-Agent': ua || UA }, r.headers || {});
  const ref = h.Referer || h.referer;
  if (ref && !h.Origin) { try { h.Origin = new URL(ref).origin; } catch (e) { /* ignore */ } }
  return h;
}
// Reject explicit local/private addresses (including each redirect). Deployment egress rules can additionally constrain DNS targets.
function publicUrl(u, allowPrivate = !!process.env.ALLOW_PRIVATE_ADDONS) {
  let h; try { h = new URL(u); } catch (e) { return false; }
  if (!/^https?:$/.test(h.protocol) || h.username || h.password) return false;
  if (allowPrivate) return true;
  const host = h.hostname.toLowerCase().replace(/\.$/, '');
  return !(host === 'localhost' || !host.includes('.') || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || /^(127|10|0)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^\[|^::/.test(host));
}
function sniff(b) {                                    // first bytes of a media segment / file -> kind or ''
  if (!b || !b.length) return '';
  if (b[0] === 0x47) return 'ts';
  const s4 = String.fromCharCode.apply(null, Array.prototype.slice.call(b, 4, 8));
  if (/^(ftyp|styp|moof|moov|mdat|sidx)$/.test(s4)) return 'mp4';
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return 'id3';                       // ID3 tag in front of AAC / MP3
  if (b[0] === 0xFF && (b[1] & 0xF0) === 0xF0) return 'aac';
  if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) return 'webm';
  if (b[0] === 0x89 && b[1] === 0x50) return 'png';                                         // image-wrapped segments (the player strips the header)
  if (b[0] === 0xFF && b[1] === 0xD8) return 'jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return 'riff';
  return '';
}

async function readBytes(body, limit, full) {
  if (!body) return new Uint8Array(0);
  const reader = body.getReader(), out = new Uint8Array(limit);
  let n = 0;
  try {
    while (full || n < limit) {
      const { value, done } = await reader.read();
      if (done) break;
      if (full && value.length > limit - n) throw new Error('playlist exceeds probe size limit');
      const chunk = value.subarray(0, limit - n);
      out.set(chunk, n);
      n += chunk.length;
    }
    return out.subarray(0, n);
  } finally { void reader.cancel().catch(() => {}); }
}

async function read(url, o, extra) {
  const { response: x, url: finalUrl } = await followGet(url, {
    fetch: o.fetch, signal: o.signal, allowUrl: publicUrl, headers: { ...o.headers, ...extra.headers },
  });
  const type = (x.headers.get('content-type') || '').toLowerCase();
  const base = { status: x.status, ok: x.ok, type, url: finalUrl };
  if (!x.ok || (!extra.text && BAD_TYPE.test(type))) { cancelBody(x); return base; }
  const bytes = await readBytes(x.body, extra.text ? PLAYLIST_LIMIT : MEDIA_PREFIX, extra.text);
  return extra.text ? { ...base, text: new TextDecoder().decode(bytes) } : { ...base, bytes };
}
const abs = (u, base) => new URL(u.trim(), base).href;
function firstUri(text) { return text.split('\n').map(l => l.trim()).find(l => l && l[0] !== '#') || ''; }

async function checkStream(r, o) {
  const t0 = Date.now(), v = { level: 'playlist', variants: 0 };
  let res;
  if (!publicUrl(r.url)) throw new Error('stream address is not public');
  if (r.mp4) {
      res = await read(r.url, o, { headers: { Range: 'bytes=0-2047' } });
      if (!res.ok) throw new Error('stream HTTP ' + res.status);
      if (BAD_TYPE.test(res.type)) throw new Error('stream is not video');
      const k = sniff(res.bytes);
      if (!res.bytes || !res.bytes.length || (!k && !/video|audio|octet-stream|mpeg|mp4/.test(res.type))) throw new Error('stream is not video');
      v.level = 'file'; v.kind = k || 'unknown';
    } else {
      res = await read(r.url, o, { text: true });
      if (!res.ok) throw new Error('stream HTTP ' + res.status);
      if (res.text.slice(0, 64).indexOf('#EXTM3U') < 0) throw new Error('stream is not a playlist');
      if (o.deep) {
        let media = res.text, base = res.url;
        if (/#EXT-X-STREAM-INF/.test(media)) {                                             // master playlist: look at its first variant
          const lines = media.split('\n').map(l => l.trim()), vars = [];
          for (let i = 0; i < lines.length; i++) if (/^#EXT-X-STREAM-INF/.test(lines[i])) { const u = firstUri(lines.slice(i + 1).join('\n')); if (u) vars.push(u); }
          v.variants = vars.length;
          if (!vars.length) throw new Error('playlist lists no streams');
          base = abs(vars[0], base);
          if (!publicUrl(base)) throw new Error('stream address is not public');
          const m = await read(base, o, { text: true });
          if (!m.ok) throw new Error('stream variant HTTP ' + m.status);
          if (m.text.slice(0, 64).indexOf('#EXTM3U') < 0) throw new Error('stream variant is not a playlist');
          media = m.text;
          base = m.url;
        }
        const seg = firstUri(media.split('\n').filter(l => !/^#EXT-X-MAP/.test(l)).join('\n'));
        if (!seg) throw new Error('playlist has no segments');
        const segUrl = abs(seg, base);
        if (!publicUrl(segUrl)) throw new Error('segment address is not public');
        const key = /#EXT-X-KEY:[^\n]*METHOD=(?!NONE)[^\n]*URI="([^"]+)"/.exec(media);
        if (key) {
          const kr = await read(abs(key[1], base), o, {});
          if (!kr.ok) throw new Error('encryption key HTTP ' + kr.status);
          if (BAD_TYPE.test(kr.type) || !kr.bytes || !kr.bytes.length) throw new Error('encryption key is not a key');
        }
        const sr = await read(segUrl, o, { headers: { Range: 'bytes=0-2047' } });
        if (!sr.ok) throw new Error('segment HTTP ' + sr.status);
        if (BAD_TYPE.test(sr.type)) throw new Error('segment is not media');
        if (!sr.bytes || !sr.bytes.length) throw new Error('segment is empty');
        const k = sniff(sr.bytes);
        if (!k && !/video|audio|octet-stream|mpeg|binary|image/.test(sr.type)) throw new Error('segment is not media');
        v.level = 'segment'; v.kind = k || 'unknown';
      }
  }
  v.ms = Date.now() - t0;
  return Object.assign({}, r, { verified: v });
}

async function verifyStream(r, opts) {
  const o = { timeout: 5000, deep: true, ua: UA, ...opts };
  try {
    return await withDeadline(signal => checkStream(r, { ...o, signal, headers: headersOf(r, o.ua) }), o, 'stream check');
  } catch (e) {
    if (!o.requireEvidence && /subrequest/i.test(String(e && e.message))) return r; // Preserve the legacy opt-out for other callers.
    throw e;
  }
}

module.exports = { verifyStream, publicUrl, sniff, UA };
