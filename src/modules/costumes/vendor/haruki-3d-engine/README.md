# haruki-3d-engine (vendored browser build)

Prebuilt CostumeShop entry of the Haruki-3D engine (`haruki-3d-engine/costume_shop`, `bun run build:lib`), with the
chunks it loads. The kernel reads original game content supplied by the host (see the engine's `docs/api.md`,
"Content"): the AssetBundleInfo, original bundles and master rows. Here they come from the raw-bundle mirror on the
asset CDN, `<asset root>/raw-bundles/<region>/android/` (with `master/characters/<id>.json`, all written by the asset updater), through
`createMirrorContent(base, { masterLayout: "characters", fetch })`; see `../../lib/costume-content.ts`.

Built from Prsk-3D `0eb5235e` (branch `fix/borrowed-hair`, on `fix/original-rgb24` and `fix/toolbox-costume-shop`: `00086dd5` with
borrowed hair that joins the face without gaps and takes exactly the wearer's hair colours but for its ornaments, bounded caches, the restart of a
part worker that failed to load, `releaseCostumeShopContent`, the spring bones' length limits, the motion of a load
that was superseded or failed, textures with mip levels, in ETC or in RGB24, meshes and materials kept in another part's bundle,
and the few parts the game ships in an unusual form).

The commit, the licences and the hash of every file are in `docs/vendored-files.md`.

Files:

- `haruki-3d-engine-costume-shop.js` — the entry: `createHaruki3DKernel`, `createMirrorContent`, `listRoleParts`,
  `listDefaultOutfits`, `releaseCostumeShopContent`
- `costume_shop-*.js`, `mirrorContent-*.js`, `unityPrefabRuntime-*.js` — the kernel and its runtime (with the ASTC decoder)
- `originalPartWorker-*.js`, `assets/originalPartWorker-*.js` — the worker that reads the bundles (MessagePack is
  bundled into it)
- `Sekai_Live_*.js` — the official shader tables, each loaded only when a material uses it
- `haruki-3d-engine-costume-shop.d.ts` — hand-written declarations mirroring upstream `docs/api.md`

`three` is the Toolbox's own dependency (imported as `three`).

To update: `bun run build:lib` in the engine repo, copy `dist/haruki-3d-engine-costume-shop.js` and every file it
reaches through relative imports and `new URL("assets/…", import.meta.url)` (keeping `assets/`), drop the trailing
`//# sourceMappingURL=` lines (the `.map` files are not vendored), and update the `.d.ts` when the API changes. Record the
new commit and hashes in `docs/vendored-files.md`, and new third-party code in `THIRD_PARTY_NOTICES.md`.
`vendor-api.test.ts` checks the exports and that every relative import resolves. Do not edit the generated files by
hand otherwise.
