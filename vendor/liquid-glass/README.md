# Liquid Glass optics for Samsung TV

The checked-in TypeScript files are unmodified snapshots from [@zakisheriff/liquid-glass 4.0.3](https://github.com/zakisheriff/Liquid-Glass/tree/3d6fd4ee4f76fa12904e3e0650204f0547aceed3). The upstream commit is `3d6fd4ee4f76fa12904e3e0650204f0547aceed3`.

| File | Upstream location | Purpose |
| --- | --- | --- |
| `refraction.ts` | `src/engine/refraction.ts` | Generates the displacement maps and the SVG filter graph |
| `spring.ts` | `src/engine/spring.ts` | Supplies the original `clamp` helper |
| `LensTrack.tsx` | `src/components/internal/LensTrack.tsx` | Reference for the tab bar surface and magnifying lens parameters |

Run `python tools/build_tv_glass.py` from the repository root with Node available. The builder verifies the source hashes, downloads the integrity-pinned TypeScript 5.9.3 compiler, and compiles the optical functions and the local DOM adapter into `public/tv-glass.js`. The TV loads the plain JavaScript bundle from its package.

The adapter in `tools/tv_glass_adapter.js` measures the Details button and two playback surfaces and bakes their maps one at a time when the TV browser is idle. It handles mounted filters and a three-entry cache of unused sizes. A localized 7 px blur frosts the sampled background before the optical filter bends it. The solid side drawer uses the TV navigation controller. Unsupported engines and Fast mode use the base styles.

The MIT licence is included here and in the deployed app at `public/licenses/liquid-glass.txt`.
