# Sunvale — current release and next demo

[Play main](https://tonyler.github.io/BigBlood/) · [Current implementation evidence](docs/sunvale/README.md)

**Live:** the original 108 × 108 m valley, hills, trail, groves, crops, ponds, reactive foliage, rock/corn interactions, walk/sprint/jump/crouch, collision, wading, round cartoon paws, desktop/touch controls and sound. Implemented in Blood/WASM + custom WebGL2.

**Next:** redesign main in JavaScript + Three.js. Preserve the experience and mechanics, make the cartoon environment richer, and verify desktop/mobile performance. A fresh implementation is acceptable; copying old renderer internals is not mandatory. Keep the live demo working until the redesign passes review. V2 Ink & Wash was only concept art.

Acceptance:
1. One Three.js renderer draws the complete main scene, with no permanent second renderer.
2. First-person movement, collisions, existing item actions, paws, audio and desktop/touch controls work as expected.
3. Main's friendly, stylized cartoon visual identity is preserved and improved; no V2 visual migration.
4. Actual browser tests, fixed route profiling, measured payload/memory/frame time. Aim for 30 FPS older supported Android and 60 FPS capable desktop; report limitations.
5. Static solo build deployable on GitHub Pages with relative asset paths. No backend required for this slice.

[Graphics](graphics.md) · [Renderer](docs/renderer.md) · [Roadmap](docs/milestones.md)

Multiplayer/proximity chat, more items, puzzles, vehicles, mini-games, creative plots and JSON/MCP remain in the roadmap, not required for this redesign slice.
