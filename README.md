# Big Blood

A lightweight, browser-first 3D social exploration and cooperative sandbox built around **Blood and WebAssembly**. Original upright Chihuahua travelers explore a welcoming, stylized cartoon 3D world, play with physical objects and eventually share adventures with friends.

## Play the first demo

- **[Sunvale — active playable game demo](https://tonyler.github.io/BigBlood/)**
- [Sunvale II — historical Ink & Wash concept art only](https://tonyler.github.io/BigBlood/v2/)

Sunvale is live on GitHub Pages. **The main demo is the sole development focus and visual baseline.** It uses Blood/WebAssembly and WebGL2, including round cartoon paws, crouching and game audio. V2 is a historical concept-art experiment using a different presentation of the same world, not a second playable product to develop, merge or maintain for parity. See [Sunvale run instructions and evidence](docs/sunvale/README.md) for the actual controls, differences and limitations.

![Main Sunvale landscape](docs/sunvale/trail.png)

## Direction from here

The owner retired low-poly as an art direction on 27 December 2026. Redesign the entire main world with Three.js, retaining the welcoming cartoon indie-style aesthetic while aiming for richer visual detail and expressive character presentation. Do not substitute V2's hand-drawn concept-art style. Optimize geometry, textures and effects without targeting a visibly low-polygon look. [graphics.md](graphics.md) is the authoritative art brief; [DEMO.md](DEMO.md) describes the shipped baseline and next verification priorities. The full planned game still includes items, cooperative puzzles and traversal, vehicles, social spaces and mini-games; [gameplay.md](gameplay.md) records those plans and sequencing. The [open community MCP proposal](docs/community-mcp.md) describes how anyone could eventually create original assets and place original objects directly with their own agent using simple JSON descriptions, automatic validation and deterministic construction in Three.js.

Run locally from the repository root with `python3 -m http.server 8000`, then open http://localhost:8000/site/. The historical concept route is `/site/v2/`, not the active development target. Build with `sh build.sh` using the pinned toolchain. The static release is the `site/` directory, served under the Pages project subpath.

## Start here (human or AI)

1. [AGENTS.md](AGENTS.md) — binding scope, boundaries, and verification.
2. [VISION.md](VISION.md), [graphics.md](graphics.md), [world.md](world.md), [characters.md](characters.md), [gameplay.md](gameplay.md) — product, art and roadmap.
3. [DEMO.md](DEMO.md), [milestones](docs/milestones.md) — delivered baseline, next gates.
4. [Blood toolchain](docs/toolchain.md), [language field guide](docs/blood-language.md), [official upstream skill](docs/upstream/blood/SKILL.md) — read before authoring Blood.
5. [Browser architecture](docs/browser-architecture.md), [renderer brief](docs/renderer.md), [ecosystem shortlist](docs/ecosystem.md) — architecture and tooling.

**New technical direction:** Three.js is the selected graphics renderer for the entire redesign; Blood owns only game logic (movement, collision, items, authoritative layout, and future multiplayer/proximity rules). Browser-native WebRTC/audio remains browser-host work. The currently deployed main still uses the original custom WebGL2 renderer; the redesign is not implemented yet. Blender is optional for offline assets. Systole and Basalt remain technical references, not dependencies. Browser-native APIs may require a host adapter; do not move game logic into it.

Pinned upstream: [Blood v0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), source `f3fc22cb0beab5bef698feaf274a7d472deb61af`. Pre-alpha; updates require review and repeatable tests.
