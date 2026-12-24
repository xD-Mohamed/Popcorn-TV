# Third-party notices

Popcorn TV is released under the MIT licence in [LICENSE](LICENSE). The following components retain their respective licences.

| Component | Where | Licence |
|---|---|---|
| [Lucide](https://lucide.dev), selected icons from lucide-static 1.87.0 | SVG shapes in `public/main.js`; [bundled licence](public/licenses/lucide.txt) | ISC and MIT (Feather-derived icons) |
| [Liquid Glass 4.5.1](https://github.com/xD-Mohamed/Liquid-Glass/tree/3f1e3043354e5e3c18c2d88b2c78fa5630c9383f), xD-Mohamed’s fork of Zaki Sheriff’s library | [Pinned package](vendor/liquid-glass/README.md) used by the website, sign-in and admin bundles. The bundles retain the [library licence](public/licenses/liquid-glass.txt) and [Phosphor Icons notices](https://github.com/xD-Mohamed/Liquid-Glass/blob/3f1e3043354e5e3c18c2d88b2c78fa5630c9383f/THIRD_PARTY_NOTICES.md). | MIT |
| [React](https://react.dev) and React DOM 19.3.1, by Meta Platforms, Inc. and affiliates | Bundled into `public/signin.js` (web sign-in page) and the website (`public/site.js` and its `public/site-*.js` chunks) | [MIT](public/licenses/react.txt) |
| [hls.js](https://github.com/video-dev/hls.js) 1.7.5 | `public/hls.min.js` and the website chunk `public/site-hls.min-*.js` | [Apache License 2.0](public/licenses/Apache-2.0.txt) and [hls.js notices](public/licenses/hls-js.txt) |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, by Kazuhiko Arase | `public/qr.js`; also bundled into the website (`public/site.js`) | [MIT](public/licenses/qrcode-generator.txt) |
| [TweetNaCl.js](https://github.com/dchest/tweetnacl-js) 1.0.3 (`nacl-fast.min.js`), checks signed over-the-air updates | `public/vendor/nacl-fast.min.js` | [Public domain (Unlicense)](public/licenses/tweetnacl.txt) |
| [Anivexa API](https://github.com/walterwhite-69/Anivexa-API) (`all-api` npm dependency, used by the server's anime sources) | `package.json` | Its own terms; not part of this repository |

## Data

Intro, recap and credits times for series that are not anime: contains information from [SkipDB](https://skipdb.tv), made available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Times for anime come from [AniSkip](https://aniskip.com).

The names and artwork of third-party streaming services, anime and films shown inside the app belong to their owners. Popcorn TV hosts no media and is not affiliated with any of them.

The Samsung TV interface bundles Geist from Vercel, under the SIL Open Font License 1.1. The licence is included at `public/fonts/OFL.txt`.

The Roku channel bundles IBM Plex Sans Arabic from IBM, under the SIL Open Font License 1.1. The licence is included at `public/fonts/OFL-IBMPlexSansArabic.txt`.
