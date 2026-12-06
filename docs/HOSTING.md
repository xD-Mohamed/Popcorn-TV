# Cloudflare backend

Popcorn uses the operator's Worker and its SQLite Durable Object (`PAIR`), not the upstream project's deployment or OAuth client. The bundled clients and Worker still communicate with independent media and catalog providers; the Worker does not store their video. Old cloud accounts and data are not imported. Keep original source and third-party license notices.

## Private pilot

1. Install locked dependencies (`npm ci`) and authorize Wrangler on the intended account. Use a fresh Worker named `popcorn-tv` on your account's `workers.dev` domain. Do not overwrite another deployment.
2. Generate a unique, random 24-character lowercase hex `POPCORN_STAGE_KEY` and a separate high-entropy `AUTH_SECRET`. Store them as Worker secrets; use `wrangler deploy --secrets-file` with a temporary JSON file outside the repository for first deployment. Never commit the JSON or invite URL. Without a valid key, application routes return 404; `/link.html` is a standalone public OAuth callback, not a relay.
3. The backend base is `https://popcorn-tv.<account-subdomain>.workers.dev/s/<private-key>`. Set it in **Settings → Stream server**, or supply it in a local text file to `python tools/build_wgt.py --server-file <path>` for a preconfigured unsigned build. For a public release, add a separate random 24-character hex `POPCORN_PUBLIC_KEY` secret and build with that base. Anyone with the release can extract it; delete or replace that secret to cut off public builds without changing the owner's `POPCORN_STAGE_KEY`. Do not commit either base. A stock source build requires configuration and never falls back to the upstream server.
4. Admitted private requests have no per-client request-count limit; access is controlled by the private path. `limits.cpu_ms` caps CPU per invocation, and invalid URLs are rejected before storage or upstream fetches. This does not cap the bill. Share the private path only with trusted viewers, set account spending alerts, and rotate `POPCORN_STAGE_KEY` if the path leaks. Keep invocation logs off while private routes and IPTV credentials are in request URLs.

## Optional provider setup

- `SPORTSRC_KEY`: a Worker secret if enabling SportSRC matches; other supported providers do not get this credential.
- `ANILIST_CLIENT_ID`: use your own public client ID. Register the Worker origin plus `/link.html` as the exact redirect; do not include the private invite. The callback keeps the OAuth response in the browser and returns it only to a matching pending link in that tab. The current implicit flow does not need a client secret.
- `FANART_KEY`: optional Worker secret for movie artwork.
- The Subtitle Database backs up OpenSubtitles for exact IMDb titles and episodes, without a key. Popcorn lists Arabic and English SRT tracks and skips oversized files and translations the provider labels AI-generated. Embedded tracks remain available. Wyzie is optional (`WYZIE_SUBS_KEY`), not required.

- Hosted sports and movie frames run without popup or top-level-navigation permissions. On Node hosts, relayed media connections use public addresses selected in the socket lookup. Never expose the local dev server to the public Internet or use `ALLOW_PRIVATE_RELAY=1` outside an isolated test. The Cloudflare deployment uses public Internet egress without VPC bindings.

For titles without a verified playback ID, continue to offer browse and episode metadata; playback explicitly reports that no verified source can be used. The TMDB credit is in the app’s Settings.

Before sharing with a broader audience, replace the shared invite with individually revocable access, review Cloudflare video delivery and source permissions, and verify playback and Back on a real television.
