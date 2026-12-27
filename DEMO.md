# Sunvale — current release and next demo

[Play main](https://tonyler.github.io/BigBlood/) · [Current implementation evidence](docs/sunvale/README.md)

**Live:** the original 108 × 108 m valley, hills, trail, groves, crops, ponds, reactive foliage, rock/corn interactions, walk/sprint/jump/crouch, collision, wading, round cartoon paws, desktop/touch controls and sound. Implemented in Blood/WASM + custom WebGL2.

**Next:** redesign main in JavaScript + Three.js. Preserve the experience and mechanics, make the cartoon environment richer, and verify desktop/mobile performance. A fresh implementation is acceptable; copying old renderer internals is not mandatory. Keep the live demo working until the redesign passes review. V2 Ink & Wash was only concept art.

## First redesign handoff

Use [roster.md](roster.md) to divide the rewrite among agents; Director owns contracts, integration and release.

- Start from latest `main` and work on a dedicated branch (e.g. `redesign/threejs`). Build the new JavaScript/Three.js source under `v3/` (or its own dedicated source subdirectory) and produce a self-contained static output in `site/v3/`. The public target is **https://tonyler.github.io/BigBlood/v3/**. Preserve the existing `site/` root and `site/v2/` files; the existing Pages workflow publishes `site/`, so the new V3 can coexist without changing the root demo. Only publish V3 after verification/review. Do not run or modify legacy Blood `build.sh` as the new build pipeline.
- Pin Three.js and any reviewed dependencies in a package manifest and lockfile. Provide documented local dev, test and production build commands; output a self-contained static artifact with relative asset paths. No backend, cloud AI generator or proprietary asset dependency for this slice.
- Use the actual local PC browser/GPU for development, screenshots and profiling where available. Do not misrepresent headless/no-WebGL failures or synthetic phone emulation as real device performance. Capture a representative valley/path/pond view and test the original [control and item behaviors](docs/sunvale/README.md).
- Stop at one polished playable Sunvale-equivalent scene, not all roadmap biomes or MCP. Report build/test results, screenshots, differences from legacy main, measured frame times and payload and unresolved limits. Director reviews/test-gates V3 before public release; normal verified commits and pushes do not wait for owner approval. Do not replace the root demo.

## Acceptance:
1. One Three.js renderer draws the complete main scene, with no permanent second renderer.
2. First-person movement, collisions, existing item actions, paws, audio and desktop/touch controls work as expected.
3. Main's friendly, stylized cartoon visual identity is preserved and improved; no V2 visual migration.
4. Actual browser tests, fixed route profiling, measured payload/memory/frame time. Aim for 30 FPS older supported Android and 60 FPS capable desktop; report limitations.
5. Static solo build deployable on GitHub Pages with relative asset paths. No backend required for this slice.

[Graphics](graphics.md) · [Renderer](docs/renderer.md) · [Roadmap](docs/milestones.md)

Multiplayer/proximity chat, more items, puzzles, vehicles, mini-games, creative plots and JSON/MCP remain in the roadmap, not required for this redesign slice.
