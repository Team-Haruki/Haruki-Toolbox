# haruki-3d-engine (vendored browser build)

Prebuilt costume shop of [Haruki-3D](https://github.com/Team-Haruki/Haruki-3D), with three.js inside and the files it loads. It
reads original game bundles that the host supplies (see `docs/api.md` there). Here they come from the raw-bundle mirror on the
asset CDN, `<asset root>/raw-bundles/<region>/android/` (with `master/characters/<id>.json`, all written by the asset updater), through
`createMirrorContent(base, { masterLayout: "characters", fetch })`; see `../../lib/costume-content.ts`.

The page reads the Brotli copies (`.bundle.br`) itself, for the loading bar and the second route. It takes `packedBundles` and
`packedFiles` out of the `current.json` that the engine sees, or the engine would read packed copies past both.

The commit, the licences and the hash of every file are in `docs/vendored-files.md`.

Files:

- `haruki-3d-engine-costume-shop.js`: the entry, with `createHaruki3DKernel`, `createMirrorContent`, `listRoleParts`,
  `listDefaultOutfits`, `releaseCostumeShopContent`
- `assets/originalPartWorker-*.js`: the worker that reads the bundles. `originalPartWorker-*.js` and `originalBundleStore-*.js` do the
  same on the page where there are no workers
- `assets/texture.worker-*.js`, `textureDecoding-*.js`: decoders for GPUs without ASTC, and for recoloured textures
- `assets/hairWork.worker-*.js`: finds the colours and ornaments of borrowed hair and recolours it
- `Sekai_Live_*.js`: the shader programs, each loaded only when a material uses it
- `gameMeshes-*.js`: the meshes built into the game, loaded only when a part names one
- `packedBundles-*.js`, `typeTrees-*.js`, `unpackWasm*.js`, `assets/unpack.worker-*.js`: packed copies (`.hmv4`), not used here yet
- `assets/kernelJobs.worker-*.js`: only on a cross-origin isolated page, which this one is not
- `haruki-3d-engine-costume-shop.d.ts`: hand-written declarations of what the app uses

To update, in a clean checkout of Haruki-3D:

```sh
bun install --frozen-lockfile
cat > vite.toolbox.config.mjs <<'EOT'
import base from "./vite.config.ts"
export default { ...base, build: { ...base.build, outDir: "dist-toolbox", rollupOptions: {} } }
EOT
bunx vite build --config vite.toolbox.config.mjs
```

Replace every `.js` file here with those of `dist-toolbox/` (keep `assets/`), and update the `.d.ts` when the API changes. Record the
new commit and hashes in `docs/vendored-files.md`, and new third-party code in `THIRD_PARTY_NOTICES.md`. `vendor-api.test.ts` checks
the exports and that every relative import resolves. Do not edit the generated files by hand.
