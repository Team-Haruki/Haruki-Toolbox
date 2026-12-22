# Vendored files

Built or binary files that were copied into this repository, with where they come from. `scripts/vendored-files.test.ts`
compares every hash and fails on a file that is not listed. Update the row together with the file.

The Live2D Cubism Core is not in the repository: its licence does not allow it here. `src/modules/story/engine/cubism-core.ts`
pins the version and hash, and the build fetches it.

## Haruki-3D engine

- Source: [Team-Haruki/Haruki-3D](https://github.com/Team-Haruki/Haruki-3D), `engine/` 0.1.0 at commit `9e7d2d0d83412a1bac075bfcf28d27daf16f1086`
- Licence: MIT. Compiled in: brotli-wasm 3.0.1 (Apache-2.0) and @msgpack/msgpack 3.1.3 (ISC). `LICENSE` and `THIRD_PARTY_NOTICES.md` next to the files
- `three` is not compiled in. The engine is developed against 0.178; the app brings its own version
- A build of that commit gives these files, apart from the `sourceMappingURL` lines. How to update: the README next to them
- Open upstream: `destroy()` frees a kernel, but the decode worker and the last 16 decoded packages stay until the page is
  left, and a running load cannot be aborted. The engine has no call for either

| File | SHA-256 |
| --- | --- |
| `src/modules/costumes/vendor/haruki-3d-engine/CostumeShopKernel-CDAqCRts.js` | `fa2103d7f62590bb940287df0a621cd3ca7b7ddf329272cf7de381d5fbd6d0dd` |
| `src/modules/costumes/vendor/haruki-3d-engine/animationPlaybackRuntime-CWE76hAs.js` | `449ed5ab42a811cd55314607065da238e18f68ac6291156cfd1f6f13d127cc1e` |
| `src/modules/costumes/vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js` | `b859520fe1069f1217aa43e3770828554f092ef100abe589e5745794b3f350bc` |
| `src/modules/costumes/vendor/haruki-3d-engine/haruki-3d-engine.js` | `700b49fc2f57327135d2ed828b20f5b2152245cb3ea58ea1363d7d6e1300fd5f` |
| `src/modules/costumes/vendor/haruki-3d-engine/runtimeMessagePackDecodeCore-BptdOkvu.js` | `d7a090f028a3341a4835f6669edc6bc6ce199815f69e12e0990ee9962a3ef2e8` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/brotli_wasm_bg-NfWIZley.wasm` | `9ef0a025046bf7d87b7cdb8eac3f73a5c8fea2f1adb848cc9768345573fcd8a9` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/runtimeDecodeWorker-CzgHFjDH.js` | `515e93fe8b1448d7282e4efd626cfd13ab02ff863a4abd9db8d5e13cfe328306` |

## Basis Universal transcoder

- Source: `examples/jsm/libs/basis` of three.js 0.178.0, the same files as in 0.187.0. By [Binomial](https://github.com/BinomialLLC/basis_universal)
- Licence: Apache-2.0, in the notices of the Haruki-3D engine

| File | SHA-256 |
| --- | --- |
| `public/basis/basis_transcoder.js` | `8478b5b6d6b74e7d3082b89f6417321d8d1dc0307f2b30d4484bb11b441696a1` |
| `public/basis/basis_transcoder.wasm` | `6cf17dc889352c42e9acf8897107978d127005fe3386c36a0e3845e27967630a` |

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
