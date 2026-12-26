# Vendored files

Built or binary files that were copied into this repository, with where they come from. `scripts/vendored-files.test.ts`
compares every hash and fails on a file that is not listed. Update the row together with the file.

The Live2D Cubism Core is not in the repository: its licence does not allow it here. `src/modules/story/engine/cubism-core.ts`
pins the version and hash, and the build fetches it.

## Haruki-3D engine

- Source: [Team-Haruki/Haruki-3D](https://github.com/Team-Haruki/Haruki-3D) 0.2.0 at commit `3065a5d154e109878d784a92237dd864a6a23a52`
- Licence: MIT, `LICENSE` next to the files. It does not cover the shader programs of the game (`Sekai_Live_*.js`)
- Compiled in: three.js r178 with a changed renderer (MIT), @msgpack/msgpack 3.1.3 (ISC) and an ASTC decoder from AssetStudio (MIT).
  `THIRD_PARTY_NOTICES.md` next to the files has the texts. The app itself does not import three.js, so it is not a dependency
- The README next to the files has the build command, which gives the same bytes
- Needs Chrome 115 or later: the engine compiles its WebAssembly while it starts, which older ones refuse on the page's thread
- Open upstream: a running load cannot be aborted, `destroy()` waits for it

| File | SHA-256 |
| --- | --- |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Accessory_Toon-VhCq9ttH.js` | `a35b0d2c35fadb4078acd7706a42604b168998b302f7a4eda7cdd3f963069074` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Eye-Base-CFztwcUv.js` | `6485acb02257fe4e633079b746c4aef14ccbbd351c985db65c66278cf23ab98f` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Eye-Highlight-C8A5voob.js` | `89a033c975f60fee337ec585a7d0fa783511e7fe28ffad296c9d8bdd051a4ab7` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Toon-CbGBLyaX.js` | `d99063d9808e1db6649e583d2474964ee869906f07e0c33b8bde527b18798578` |
| `src/modules/costumes/vendor/haruki-3d-engine/Sekai_Live_Character_Toon-v3-BBxBlW9k.js` | `6a1f049dc49905223572e337fb9ce756d7bc08f87021ebb95061e6a1ecfa939e` |
| `src/modules/costumes/vendor/haruki-3d-engine/freeBytes-BMP8FtAw.js` | `47a02d01a82f781884e11a9cd37fb08efa2471e6ba646748d624fb5eb99facb2` |
| `src/modules/costumes/vendor/haruki-3d-engine/gameMeshes-CBarM0OB.js` | `1ce75afffef3adf84b2e4e106dd695552243ba590dc058433ee5b74cbdc9dfec` |
| `src/modules/costumes/vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js` | `7d34ab51f93f0a2a635a95206018867f7ae89041b162aef0e7fc8f04b0402d4d` |
| `src/modules/costumes/vendor/haruki-3d-engine/originalBundleStore-C4V081Yq.js` | `9c3bfb1a64a1006c9b4a2a9c680500d241a618fa9a6eb81aacd69182572dbd26` |
| `src/modules/costumes/vendor/haruki-3d-engine/originalPartWorker-BEblU8hu.js` | `ccbaaa8cb38d204e700df9f9fe9829ec9913a1dffce8d926e136848b33626bac` |
| `src/modules/costumes/vendor/haruki-3d-engine/packedBundles-ZAJ_mZJF.js` | `dcf67ede886a9fa09a4813db3070ac3e5b77ef44d271836c8697dc2becd9c479` |
| `src/modules/costumes/vendor/haruki-3d-engine/textureDecoding-CAKEnMKh.js` | `260716e12364df516bbea93bcb0b80f047a420e2fc51aa6ee0aceaf064ac426a` |
| `src/modules/costumes/vendor/haruki-3d-engine/texturePixels-X3dfLYCy.js` | `2c60f4802e1341f24be49f2ddc572d47e92ad956e5d06ff274ef47ed23f7887e` |
| `src/modules/costumes/vendor/haruki-3d-engine/typeTrees-C7tU--Js.js` | `f34cab4c32e5c6765bbb6601f24977875c3d2c3a6a271b52c6f7cbf090643059` |
| `src/modules/costumes/vendor/haruki-3d-engine/unityAnimationClip-f9-H9fDL.js` | `dc9ff99f952b2303e7aece6fb53baaed6b604105bad0fefbda03d81035e9470e` |
| `src/modules/costumes/vendor/haruki-3d-engine/unityBundle-CmqpJDBe.js` | `7d64f9d3e08496094152ef17061950c1595cbb3ef3c0ebae52bf61ff9cc9ca5d` |
| `src/modules/costumes/vendor/haruki-3d-engine/unpackWasm-7fhzcaR6.js` | `109a2c6beeb02d0f1a07dec8ab55cb57e76e4340778a72172bc32683a4d32414` |
| `src/modules/costumes/vendor/haruki-3d-engine/unpackWasmPlain-CL0x3tao.js` | `9fe8d33deed441de33ac13c8ddfa18bb4a01bad9747d227ec271e155087bd9ed` |
| `src/modules/costumes/vendor/haruki-3d-engine/workerPool-ClN10lV1.js` | `9d40b3f9cef407f7f4ff704af9ca3a3e8c61eec43ab702bc735c88fa907014f4` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/hairRecolor.worker-DvR6wJ8t.js` | `a46f67d9adacea48109caa25c6c56e2a491a533f3e580348c09443a9d1de3bc7` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/kernelJobs.worker-UeihRiE7.js` | `3ab0fd28f63719e2776ed592179c521fa3f17504937275dc9b05364bec877014` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/originalPartWorker-B4cZyNuX.js` | `8528e2a23c96d8df25a1820acb451d40774e9467e1379b0bec12b1d5386367ed` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/texture.worker-BaVsqWLy.js` | `c1329b5d61312cf0ef38f1a2877859c44e96d59b26727ebc98384bdfbf2683fd` |
| `src/modules/costumes/vendor/haruki-3d-engine/assets/unpack.worker-8D1ENTOB.js` | `6ff8c0afbd0ebffe29e12ba49749336b810de9edc9233a9a4fb3df6b95e37b6e` |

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
