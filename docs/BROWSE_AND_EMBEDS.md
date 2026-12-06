# Browse and external players

Browse keeps four primary collections (Anime, Movies, Series, Arabic), a compact shortcut strip, and collapsed Genres and More panels. The Arabic section shows separate film and series shelves, using verified localized backend titles. Use existing Popcorn typography and focus colors; take only general navigation ideas from the [Netflix TV redesign](https://help.netflix.com/en/node/321880164349028) and [Crunchyroll's TV catalogue](https://www.crunchyroll.com/news/announcements/2024/2/5/crunchyroll-app-now-available-on-samsung-tv).

- Automatic embed attempts are bounded. A reachable HTML page is not playback proof; confirmed per-title 404/410 results are dropped, but 403s and timeouts alone are inconclusive.
- Hosted frames cannot navigate the app or open new windows. Some providers refuse to play inside a sandbox; Popcorn does not grant elevated permissions to make them work. The provider's bottom controls are covered only while Popcorn's own transport is visible. Use **Provider controls** to interact with the frame, and **Return** to leave it.
- [BingeAPI](https://bingeapi.com/docs) chooses its internal servers. Popcorn reads its documented player events from the current registered iframe and exact origin: an individual failure stays inside BingeAPI; exhaustion or the startup deadline advances the outer plan. Successful playback is tracked by the actual media clock.
- In Settings, the Custom movie player address can take up to six distinct HTTPS templates separated by ` | `. `{imdb}`, `{tmdb}`, `{s}`, and `{e}` are filled from the selected work. Use the Custom option to prioritize them. This does not make an untested provider available for a particular episode.
- Tested episode 1 of فخر الدلتا / Pride of the Delta against existing embeds and candidate alternatives without observing decoded playback. BingeAPI itself reported no sources for that title. Do not interpret this as global unavailability for all titles or networks.

Run `python -X utf8 tests/tv_browse_smoke.py` and `node --test tests/embed_health.test.js tests/movie_reliability.test.js`.
