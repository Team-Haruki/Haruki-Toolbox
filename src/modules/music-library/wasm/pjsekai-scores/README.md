# pjsekai-scores-rs (wasm)

Prebuilt WebAssembly bundle of [Team-Haruki/pjsekai-scores-rs](https://github.com/Team-Haruki/pjsekai-scores-rs)
(v0.7.1, MIT — see `LICENSE`), used for in-browser static chart rendering. The
commit, the tool versions and the hashes are in `docs/vendored-files.md`.

Rebuild from the upstream repo with:

```bash
RUSTFLAGS="--remap-path-prefix=$HOME/.cargo=/cargo --remap-path-prefix=$(rustc --print sysroot)/lib/rustlib/src/rust=/rust" \
  wasm-pack build --release --target web --no-opt --no-default-features --features wasm
```

(the remapping keeps paths of your home directory out of the file; `wasm-opt`
does not make the download smaller) and copy `pkg/pjsekai_scores_rs.js`,
`pkg/pjsekai_scores_rs_bg.wasm` and the two `.d.ts` files here. `black.css` is
`css/black.css` from upstream. Do not edit these files by hand.

`lib/chart-dynamic.ts` is a hand-written port of the chart parser: compare it
with upstream's `src/score/sus.rs` when updating.
