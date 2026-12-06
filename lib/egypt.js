const IMDb = /^tt\d{5,10}$/;
const IMAGE = 'https://image.tmdb.org/t/p';
const isImdbId = id => typeof id === 'string' && IMDb.test(id);
const tmdbId = id => (typeof id === 'string' || typeof id === 'number') && /^[1-9]\d{0,9}$/.test(String(id)) ? Number(id) : null;
const catalogId = (kind, id) => `tmdb:${kind}:${id}`;
const image = (path, size) => typeof path === 'string' && /^\/[\w-]+\.(?:jpg|png|webp)$/i.test(path) ? `${IMAGE}/${size}${path}` : null;

// Both crosswalks and artwork paths are verified on the public TMDB title pages; see docs/EGYPT.md.
const seeds = {
  tv: [{ id: 'tt39676651', tmdb: 297621, titleAr: 'فخر الدلتا', titleEn: 'Fakhr El Delta', year: 2026, episodeFirstAir: '2026-02-18',
    synonyms: ['Pride of the Delta', 'Fakhr El Dilta', 'Fakhr of the Delta'],
    cover: image('/e8jAzECm044wQvZMQAW7gtD9xDy.jpg', 'w500'), banner: image('/5q4md2UrIXWknFKhopE7Y6CCQbK.jpg', 'w780') }],
  movie: [{ id: 'tt3461252', tmdb: 289510, titleAr: 'الفيل الأزرق', titleEn: 'The Blue Elephant', year: 2014,
    synonyms: ['Al Fil Al Azraq'],
    cover: image('/lPirLy8UKj2V6SyaWC8zXm5xeUS.jpg', 'w500'), banner: image('/eGPSl6OL0c1oTBpHQxtbPhO2mPC.jpg', 'w780') },
  { id: 'tt43641011', tmdb: 1582058, titleAr: 'خلي بالك من نفسك', titleEn: 'Take Care of Yourself', year: 2026,
    synonyms: ['خلى بالك من نفسك', 'Khalli Balak Min Nafsak'],
    cover: 'https://btttr.cc/poster/imdb/poster-default/tt43641011.jpg?lang=ar' }],
};

function egyptianCard(kind, fields) {
  const { titleAr, titleEn, tmdb } = fields;
  const imdbId = isImdbId(fields.id) ? fields.id : null;
  const key = tmdb ? catalogId(kind, tmdb) : null;
  const title = titleAr || titleEn || fields.titleOriginal;
  return {
    description: '', status: null, score: null, genres: [], runtime: null, cast: [], episodes: null,
    ...fields, kind, title, titleRomaji: title, imdbId, id: imdbId || key, catalogId: key, metadataOnly: !imdbId,
    originCountry: 'EG', originalLanguage: 'ar', format: kind === 'tv' ? 'TV Show' : 'Movie',
  };
}

function seedCards(kind) {
  return seeds[kind].map(seed => egyptianCard(kind, { ...seed, synonyms: [...seed.synonyms] }));
}

function normalizeTitle(text) {
  return (typeof text === 'string' ? text : '').normalize('NFKD').toLowerCase()
    .replace(/[ـ\u200c\u200d]/g, '').replace(/\p{Mark}/gu, '').replace(/ى/g, 'ي')
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();
}

function titleRank(card, normalizedQuery) {
  const titles = [card.title, card.titleAr, card.titleEn, ...(card.synonyms || [])].map(normalizeTitle);
  if (!normalizedQuery) return 0;
  if (titles.includes(normalizedQuery)) return 3;
  if (titles.some(title => title.startsWith(normalizedQuery))) return 2;
  return titles.some(title => title.includes(' ' + normalizedQuery)) ? 1 : 0;
}

function uniqueCards(items) {
  const byId = new Set(), byCatalog = new Set();
  return items.filter(item => {
    if (!item.id || byId.has(item.id) || (item.catalogId && byCatalog.has(item.catalogId))) return false;
    byId.add(item.id);
    if (item.catalogId) byCatalog.add(item.catalogId);
    return true;
  });
}

module.exports = { isImdbId, tmdbId, image, catalogId, egyptianCard, seedCards, normalizeTitle, titleRank, uniqueCards };
