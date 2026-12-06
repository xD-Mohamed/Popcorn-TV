# Popcorn TV

<img src="public/icon.png" width="72" height="72" alt="Popcorn app icon">

Popcorn is a remote-first streaming app for Samsung Tizen TVs. Search anime, movies and series, resume a saved episode, or open a live TV playlist. The TV connects directly to the hosted service over the internet. After installation, your computer can be turned off.

## Install or update

1. [Download Popcorn.wgt](https://github.com/xD-Mohamed/Popcorn-TV/releases/latest/download/Popcorn.wgt) from the [official releases](https://github.com/xD-Mohamed/Popcorn-TV/releases).
2. Enable Developer Mode on the TV, enter the installing computer’s IP address, and restart the TV. [Samsung’s device setup](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html)
3. For a new installation, connect [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung/wiki/) to the TV and install the downloaded WGT. With Tizen Studio, sign the unsigned widget with a Samsung certificate profile that includes the TV, then install it. [Certificate setup](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html) · [Samsung CLI guide](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html)

For an in-place update, use the same author certificate and application ID. When migrating from Aniultimatium, use Tizen Studio with the original ID `oXabc12345.EnglishAnime` to preserve your saved data.

## Remote

Use the arrows to move, **OK** to select, and **Back** to return. **Episodes** opens the season and episode guide. During playback, **Left/Right** seek and **Up** opens playback controls.

## Build

From the repository root, run `node --test tests/*.test.js`, `python -X utf8 tools/check_compat.py`, then `python tools/build_wgt.py`. The unsigned output is `Popcorn.wgt`.

## Hosting

See [Cloudflare hosting](docs/HOSTING.md) for the private Worker deployment, provider setup, and building a widget preconfigured for your own server. The widget attached to GitHub releases connects to the Popcorn server automatically; **Settings → Stream server** can point it at another backend.

Based on [AniUltimatium](https://github.com/AdvaithAvinash/AniUltimatium). [MIT licence](LICENSE) · [Third-party credits](NOTICE.md)
