# Sunvale v1, the original (history)

The first Sunvale, written in Blood and WebGL2. It is played at https://tonyler.github.io/BigBlood/v1/ and is
not developed any more. The game of today is in [`v3/`](../v3/README.md).

It stays because `v3/tests/` compares the ground, the walking, the plants and the items with it, number for
number, through `site/walk.wasm`. Its page is `site/v1/index.html`; its shaders and `host.js` lie at the top of `site/`.

To build it again: Blood 0.0.23 ([release](https://github.com/anomalyco/blood/releases/tag/v0.0.23)) with its
standard library beside it, Clang and wasm-ld 23.1.8 on the PATH, then `sh walk/build.sh`.

Notes about Blood, the pictures of v1 and the ink-and-wash study (v2) are in Git before 31 December 2026:
commit `c093f4a`.
