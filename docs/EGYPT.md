# Egyptian movie and TV metadata

## Configuration

`TMDB_API_TOKEN` is an optional **server secret** containing the TMDB API Read Access Token (without a `Bearer ` prefix). The server uses v3 Bearer authentication; the token is never sent to the TV or placed in a URL.[14] When the shelf has fewer than eight Egyptian titles with artwork, the Worker adds results from ArabCinemeta's Egyptian collections (metadata from elCinema.com, non-commercial use with attribution).[15] The small verified local seed still works if both feeds are unavailable.

TMDB discover uses `with_origin_country=EG` and `with_original_language=ar`.[5][6] Search queries `ar-EG` and `en-US`; TMDB indexes original, translated and alternative titles.[4] Results are checked against same-ID details for country and original language, with explicit origin taking precedence over production-country fallback. Local alias matching ignores case, diacritics and punctuation; it does not infer an IMDb match from the title. Details use `append_to_response` for translations, alternate names, and external IDs.[10]

TMDB work has a four-second shared deadline per operation and no retries. Caps: one discover page and up to 12 details per home call; two first search pages and up to eight details per search; one series detail and at most eight regular seasons per series metadata call. Detail calls run at most four at a time. `401`, `403` and `429` stop the current TMDB operation early.

The fallback only accepts exact IMDb records with Egypt and Arabic confirmed on the detail, not merely an Arabic-localized title. It does not trust a secondary catalogue's TMDB links. A shelf makes at most one fallback catalogue request and 16 detail requests in bounded batches. For episodes, official TMDB crosswalks and Cinemeta take precedence; a seeded first-air date can authorize a specific fallback series. No credentials or stream requests are sent to ArabCinemeta. A playback TMDB hint is accepted only if it agrees with the server's crosswalk or TMDB's typed IMDb lookup.

Before distributing TMDB-backed metadata, add the [approved TMDB logo](https://www.themoviedb.org/about/logos-attribution) and the notice in About or Credits: “This product uses the TMDB API but is not endorsed or certified by TMDB.”[7]

## API and TV integration

- `cinemeta.home(type)` returns `{ rows }`. `type === 'series'` selects TV; otherwise it selects movies. The corresponding `Egyptian TV Shows` or `Egyptian Movies` row is inserted after the regular popular row, or first if that row is unavailable. Separate editorial shelves can still feature the same title.
- `cinemeta.search(q, type)` returns a list (the existing `movies_search` endpoint wraps it in `{ results }`). Exact aliases rank ahead of partial matches. An Egyptian record and a Cinemeta record collapse only on exact IMDb ID or an explicit same-type TMDB crosswalk. Different works with the same title stay distinct. If neither provider supplies a common ID, the server will not guess that two cards are the same work.
- Egyptian cards: `title` (Arabic first), `titleAr`, `titleEn` (nullable), `synonyms`, `originCountry: 'EG'`, `originalLanguage: 'ar'`, `tmdb` (numeric or null), and `catalogId` (`tmdb:movie:<id>` or `tmdb:tv:<id>` when corroborated). Display only the Arabic title if available; keep English names for search and persisted cards. On TV, preserve natural text direction while aligning titles to the left.
- `egypt_catalogue` loads additional verified cards by `type=movie|series` and `page=0..9`, returning `{ items, next }`. It uses a fixed set of metadata feeds; the viewer does not supply URLs or need a key. Browse auto-loads two extra pages per row, then offers independent More buttons, without replacing existing cards. Remove duplicates by same-type IMDb or explicit typed catalogue ID, not by display names. Counts can change when providers update their lists.
- Playback, previews that use playback, and IMDb-only extras should get a valid `imdbId` or legacy `tt…` `id`. A card without a verified IMDb ID keeps its real `tmdb:<kind>:<id>` `id`, has `imdbId: null` and `metadataOnly: true`, and remains browsable. A valid IMDb ID does not guarantee a playable stream. Do not send a namespaced ID to playback or IMDb-only extras.
- `cinemeta.seriesMeta(id, { tmdb })` accepts a regular IMDb ID or `tmdb:tv:<id>` (positive decimal, up to ten digits). For a matched Egyptian IMDb card, pass its numeric `tmdb` hint so localized episode metadata can be used. The hint must match the official show crosswalk; if it doesn't, the server falls back to Cinemeta using only the IMDb ID. Existing season format `{ seasons: [{ s, eps: [{ e, name, aired }] }] }` is unchanged; TMDB-only results may include `partial: true` when season metadata is capped or incomplete. Extend only the `tv_meta` endpoint's ID validation; include the optional hint in its cache key. Browse-only series can open seasons without offering playback.

## Fixture provenance

- WATCH IT lists **فخر الدلتا / Fakhr El Delta**.[1][8]
- TMDB calls it **Pride of the Delta** and links TV `297621` to IMDb `tt39676651`, where it is listed as **Fakhr El Dilta**.[2][9]
- TMDB lists **الفيل الأزرق / The Blue Elephant** as movie `289510` and links it to IMDb `tt3461252`.[3]
- **خلي بالك من نفسك / Take Care of Yourself** is movie `1582058` on TMDB and `tt43641011` on IMDb; ArabCinemeta supplies the poster.[15][16][17]
- Tests also use the real **جعفر العمدة / Gaafar El Omda** crosswalk and two distinct movies named **The Blue Elephant 2**. Test payloads simulate missing or mismatched links, not claims about defects in the live catalogue.[11][12][13]

Run `node --test tests/egypt.test.js` for fixture coverage without any account or token.

## Sources

[1] https://www.watchit.com/watch/en/series/Fakhr-El-Delta/series-1220
[2] https://www.themoviedb.org/tv/297621
[3] https://www.themoviedb.org/movie/289510
[4] https://developer.themoviedb.org/docs/finding-data
[5] https://developer.themoviedb.org/reference/discover-movie
[6] https://developer.themoviedb.org/reference/discover-tv
[7] https://developer.themoviedb.org/docs/faq
[8] https://www.watchit.com/watch/ar/series/%D9%81%D8%AE%D8%B1-%D8%A7%D9%84%D8%AF%D9%84%D8%AA%D8%A7-/series-1220
[9] https://www.imdb.com/title/tt39676651
[10] https://developer.themoviedb.org/docs/append-to-response
[11] https://www.themoviedb.org/tv/218739
[12] https://www.themoviedb.org/movie/599672
[13] https://www.themoviedb.org/movie/112956
[14] https://developer.themoviedb.org/docs/authentication-application
[15] https://arabcinemeta.osamayousry.com/manifest.json
[16] https://www.themoviedb.org/movie/1582058
[17] https://www.imdb.com/title/tt43641011
