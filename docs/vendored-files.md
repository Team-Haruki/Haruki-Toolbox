# Vendored files

Built or binary files that were copied into this repository, with where they come from. `scripts/vendored-files.test.ts`
compares every hash and fails on a file that is not listed. Update the row together with the file.

The Live2D Cubism Core is not in the repository: its licence does not allow it here. `src/modules/story/engine/cubism-core.ts`
pins the version and hash, and the build fetches it.

## Haruki-3D engine

- Source: `Team-Haruki/Prsk-3D` (private), `haruki-3d-engine` 0.1.0 at commit `ce5b0887a2ff1804817f76466480e1ddd42b3e05`, branch
  `fix/toolbox-costume-shop`. Only its CostumeShop entry is here
- Licence: that repository names none. `LICENSE` next to the files (MIT) is the one of
  [Team-Haruki/Haruki-3D](https://github.com/Team-Haruki/Haruki-3D), where the engine was before
- Compiled in: @msgpack/msgpack 3.1.3 (ISC), an ASTC decoder from AssetStudio (MIT) and the KTX2 loader of three.js 0.178 with
  ktx-parse and zstddec (MIT, BSD-3-Clause). `THIRD_PARTY_NOTICES.md` next to the files has the texts
- `three` itself is not compiled in. The engine is developed against 0.178; the app brings its own version
- A build of that commit gives these files, apart from the `sourceMappingURL` lines. How to update: the README next to them
- Open upstream: a running load cannot be aborted, `destroy()` waits for it
- The KTX2 loader would fetch the Basis transcoder from `/basis/`. No texture of the original bundles is KTX2, so the app does not
  ship it

| File | SHA-256 |
| --- | --- |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Accessory_Toon-LzVE9cS0.js` | `088df48629170d22bbe0c4a8037af94d47b894af90ce0bbc385e0acd0543c12c` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Eye-Base-DLHDyaOn.js` | `5e88e73cfb31380deb656b9807280ff15432c44857466c51dae04bab65dc68c4` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Eye-Highlight-B3sbvzqR.js` | `663515ee761d7190066cda4007738455ed572a79d10b5bf4e2fa2b0eedaa46d9` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Toon-Dm8eHoZX.js` | `b67309ceb273946c8c5b0c05e5f2d82f0276271d6d4f96fed0ed7fc6ab840495` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Toon-v3-XGZIb5UQ.js` | `2659eee781aa7209dc91b003e665c58d811dd685c57ba9bca51e198d1ea24db7` |
| `src/modules/costumes/vendor/haruki-3d-engine/costume_shop-C5XvCUJf.js` | `be486571699943e5e12c063d8154de85b005f6f0d03c3a02d755f7a3ffe88b63` |
| `src/modules/costumes/vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js` | `0a7df2d37a7de25430e4d08514845a26d22609d7bca838f59ab8e5b61d6cbf05` |
| `src/modules/costumes/vendor/haruki-3d-engine/mirrorContent-DkcWvKB6.js` | `1bbb5288ef0133226c3be47b10877841aa925bef0f2e81cb97a8a73ce8fe6a34` |
| `src/modules/costumes/vendor/haruki-3d-engine/originalPartWorker-BvF5xTZ6.js` | `aa7de14a46cc16a34d5807d7768952e1f22678542027da2f28a3c11caf2130fa` |
| `src/modules/costumes/vendor/haruki-3d-engine/unityPrefabRuntime-qpDmWMaU.js` | `34abdb5a6c505ebac33c175b41818d50838fd2a2dadb0a5a464ac93800934a2d` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/originalPartWorker-BOEHggOM.js` | `307f119c1cfdd76360c5c0bc4f9ccfeaa8a1d3a7836aafc63d29d883004e5777` |

## pjsekai-scores-rs

- Source: [Team-Haruki/pjsekai-scores-rs](https://github.com/Team-Haruki/pjsekai-scores-rs) 0.7.1 at commit `66370b9b5528bc39d69d90ab000fefde0f881870`
- Licence: MIT, `LICENSE` next to the files
- Built with rustc 1.96.0, wasm-pack 0.15.2 and wasm-bindgen 0.2.130. The README next to the files has the command, which gives the same bytes in any directory

| File | SHA-256 |
| --- | --- |
| `src/modules/music-library/wasm/pjsekai-scores/black.css` | `87624bdfa2f4c30b86e510073d9ee5209ac981ac8927d0a68be57622f4f95afc` |
| `src/modules/music-library/wasm/pjsekai-scores/pjsekai_scores_rs.js` | `92b8267885db2d3f257c534c397fec6540f86d5f43065ba8258cb9da02ae81d7` |
| `src/modules/music-library/wasm/pjsekai-scores/pjsekai_scores_rs_bg.wasm` | `e2b784430130d86a10a133e69346704a6e39ce9b2e0dc53aba7853b847a7cfee` |

## Rank border font

- Source: DejaVu Sans Bold 2.35 from [DejaVu fonts](https://dejavu-fonts.github.io/), converted to WOFF2 without changing a glyph. It is not Source Han Sans, whatever the file name says
- Licence: Bitstream Vera and Arev font licences, written into the font file; DejaVu's changes are in the public domain

| File | SHA-256 |
| --- | --- |
| `public/rank-border/fonts/SourceHanSansSC-Bold.woff2` | `394031970044af7e8de0166aa1fe5ffd3f87e31e81f121281a122bf5ffd3c8e5` |
