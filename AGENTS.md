# Samsung Tizen development

This fork targets the full Samsung TV app. The `samsung-tizen` branch starts at upstream's `stable-v1.34` release.

- The TV starts at `public/index.html`. Edit `public/styles.css` for layout and `public/main.js` for browsing and navigation. Check D-pad, Select and Back when changing interactive screens.
- The TV launcher reads the display name, icon and app ID from `public/config.xml`. Keep the package and app IDs for in-place updates. The TV app uses the hosted backend selected in `public/main.js`.
- From the repository root, run `python -X utf8 tools/check_compat.py` to check TV engine compatibility and `python tools/build_wgt.py` to produce `Aniultimatium.wgt`.
- Distribute the unsigned WGT. Sign locally for each destination TV. Keep signing certificates and their passwords outside the repository. Preserve the notices in `LICENSE` and `NOTICE.md`.
