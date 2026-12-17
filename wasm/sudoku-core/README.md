# Experimental uniqueness kernel

Standard 9x9 count/solve port of `js/engine/uniqueness.js`, under the repository MIT license. No production engine changes. Rust 1.85.1, wasm32-unknown-unknown, no dependencies, allocator, WASI or host imports. Fixed 256 KiB memory, 64 KiB stack, reusable scratch frames. Supports integer solution caps 1..100. Traversal and first solution match the JS reference; randomized filling and grading stay JS.

Install Rust via rustup and put cargo in PATH. From repository root:

```
node tools/build-wasm.mjs
node tools/build-wasm.mjs --check
node tools/build-wasm.mjs --verify-build
node --test test/wasm-kernel.test.mjs
```

Default builds with pinned toolchain and updates binary/manifest. `--check` verifies source, lockfile, toolchain, build-recipe and binary hashes without Rust. `--verify-build` compiles then compares bytes to the checked-in binary without rewriting release assets. The manifest records artifact identity and configured memory; it is not a signature or hardware attestation.

Browser consumers load `js/wasm/solver.js` in a worker. The synchronous solver has no cooperative interruption; the parent must terminate its worker for hard cancellation. No speedup or physical-device adoption claim is implied. Unsupported geometry is rejected explicitly, retaining general-shape JS routing outside this experimental adapter.
