# Samsung Tizen development

Popcorn targets the full Samsung TV app. The `samsung-tizen` branch starts at upstream's `stable-v1.34` release.

- The TV starts at `public/index.html`. The TV layout and control styles live in `public/tv-*.css`; `public/main.js` handles browsing and remote navigation. Check D-pad, Select and Back when changing interactive screens.
- The TV launcher reads the display name, icon and app ID from `public/config.xml`. Keep the package and app IDs for in-place updates. The TV app uses the hosted backend selected in `public/main.js`.
- From the repository root, run `python -X utf8 tools/check_compat.py` to check TV engine compatibility and `python tools/build_wgt.py` to produce `Popcorn.wgt`.
- Distribute the unsigned WGT. Sign locally for each destination TV. Keep signing certificates and their passwords outside the repository. Preserve the notices in `LICENSE` and `NOTICE.md`.

- Popcorn's app ID for in-place updates is `oXabc12345.EnglishAnime`. The launcher uses `public/icon.png`. The horizontal wordmark is `public/popcorn-wordmark.png`. Apps2Samsung may assign a new ID on the first rename from Aniultimatium. For this migration, sign the stock package with the existing certificate and install through Samsung's TV developer tools using the original ID.
- The physical U8000F reports Chromium 130 in its DevTools version, but omits the `Chrome/` token in the Tizen user agent. Verify the mounted glass filters on-device. Rebuild the optical engine with `python tools/build_tv_glass.py` when its adapter or pinned sources change.
- Verify playback changes with `python tests/tv_search_smoke.py --player-only`. Match AniSkip markers to the stream's measured runtime. ElfHosted can return a playable MP4 notice instead of an HTTP error, so screen provider results before starting playback.
- Test cross-origin provider controls in browser fixtures; do not loosen iframe permissions just because a provider refuses a sandbox. Use the exact frame and registered origin for player messages. Never publish a widget that contains the scoped Worker base, or deploy `ALLOW_PRIVATE_RELAY=1` outside a local test.

TV references used for the fork include the [Crunchyroll screenshots in Samsung's TV store](https://www.samsung.com/us/tvs/smart-tv/samsung-tv-apps-detail/?appId=3202302030097), [Netflix's TV layout](https://www.netflix.com/tudum/articles/netflix-new-tv-layout), and [Samsung's memory optimization guide](https://developer.samsung.com/smarttv/develop/guides/web-app-memory-optimization-guide.html). The original optics study used the [21st.dev tab bar](https://21st.dev/@floodesign/components/liquid-glass-tab-bar) and [glass button](https://21st.dev/@pedro21062014/components/liquid-glass-button). Popcorn's side drawer uses an opaque black surface. The Details and playback surfaces use the pinned [Liquid Glass engine](vendor/liquid-glass/README.md).
