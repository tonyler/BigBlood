# Big Blood

A lightweight, browser-first 3D social exploration and cooperative sandbox built around **Blood and WebAssembly**. Original upright Chihuahua travelers explore a welcoming, richly illustrated world, play with physical objects and eventually share adventures with friends.

## Play the first demo

- [Sunvale — current main demo](https://tonyler.github.io/BigBlood/)
- [Sunvale II — Ink & Wash visual variant](https://tonyler.github.io/BigBlood/v2/)

Sunvale is live on GitHub Pages. Both variants use the same Blood world and item simulation with WebGL2; the main demo adds the round cartoon paws, crouching and game audio. V2 explores illustrated, hand-painted terrain and camera-facing cutouts. Both are prototypes, not separate games. See [Sunvale run instructions and evidence](docs/sunvale/README.md) for the actual controls, differences and limitations.

![Sunvale illustrated landscape](docs/sunvale/ink-hill.png)

## Direction from here

The owner retired low-poly as an art direction on 27 December 2026. Preserve the welcoming, painterly/hand-drawn aesthetic, real spatial 3D and expressive cartoon characters. Optimize geometry, textures and effects without targeting a visibly low-polygon look. [graphics.md](graphics.md) is the authoritative art brief; [DEMO.md](DEMO.md) describes the shipped baseline and next verification priorities. The full planned game still includes items, cooperative puzzles and traversal, vehicles, social spaces and mini-games; [gameplay.md](gameplay.md) records those plans and sequencing. The [open community MCP proposal](docs/community-mcp.md) describes how anyone could eventually create original assets and bring approved contributions into the game.

Run locally from the repository root with `python3 -m http.server 8000`, then open http://localhost:8000/site/ or http://localhost:8000/site/v2/. Build with `sh build.sh` using the pinned toolchain. The static release is the `site/` directory, served under the Pages project subpath.

## Start here (human or AI)

1. [AGENTS.md](AGENTS.md) — binding scope, boundaries, and verification.
2. [VISION.md](VISION.md), [graphics.md](graphics.md), [world.md](world.md), [characters.md](characters.md), [gameplay.md](gameplay.md) — product, art and roadmap.
3. [DEMO.md](DEMO.md), [milestones](docs/milestones.md) — delivered baseline, next gates.
4. [Blood toolchain](docs/toolchain.md), [language field guide](docs/blood-language.md), [official upstream skill](docs/upstream/blood/SKILL.md) — read before authoring Blood.
5. [Browser architecture](docs/browser-architecture.md), [renderer brief](docs/renderer.md), [ecosystem shortlist](docs/ecosystem.md) — architecture and tooling.

Blood owns non-graphic game logic (movement, collision, items, world layout and later shared rules). Three.js and Blender are allowed for graphics, not required; current runtime is the existing custom WebGL2 renderer with a browser host, GLSL and authored textures. Systole and Basalt remain technical references, not dependencies. Browser-native APIs may require a host adapter; do not move game logic into it.

Pinned upstream: [Blood v0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), source `f3fc22cb0beab5bef698feaf274a7d472deb61af`. Pre-alpha; updates require review and repeatable tests.
