# BigBlood — agent instructions

## Binding decisions (27 Dec 2026)

- **V3 is the canonical BigBlood.** The JavaScript + Three.js game in `v3/` is the main game and the base for all new work. JavaScript implements gameplay and server logic; Three.js renders the entire world. No Blood/WASM or Rust requirement. Consider native/WASM optimizations only if profiling proves a real need and the owner approves. The original Blood demo (v1) is a behavior/art reference, not the architecture.
- **Sunvale in `v3/`** is the sole game and art reference. V2 Ink & Wash was concept art only. Leave it historical; no development, parity or migration.
- Routes: **`/BigBlood/`** plays V3 and is the only address to hand out; `/BigBlood/v3/` forwards to it. The game picks its own graphics for the device, so never hand out `?quality` or `?speed` links. Both come from `npm run build` in `v3/`, which writes `site/v3/` and `site/index.html`; do not edit those by hand. `/BigBlood/v1/` keeps the original Blood demo, whose files stay at the top of `site/` because V2 and the V3 tests use them. Do not change V1 or V2. Work on an assigned branch; no destructive rewrite of main or unreviewed deployment. Browser-first desktop and mobile, no required native app.
- One active task per agent; Director coordinates scope, integration and review, owns remote Git pushes, and may push verified work without owner approval for every commit. Use existing behavior/tests as acceptance evidence. Do not start every roadmap feature at once.
- Use original or license-reviewed assets. Never store secrets or private references in the public repo. No blockchain, wallet, real-money economy or external communication without separate authorization.

## Read only the relevant spec

- [VISION.md](VISION.md): product goal.
- [DEMO.md](DEMO.md): **start here for the current game, local GPU checks and acceptance.**
- [roster.md](roster.md): role ownership, parallel work and integration sequence.
- [graphics.md](graphics.md): art and performance.
- [characters.md](characters.md), [world.md](world.md), [gameplay.md](gameplay.md): feature design.
- [docs/renderer.md](docs/renderer.md): architecture.
- [docs/multiplayer-limits.md](docs/multiplayer-limits.md): playing together without a server, what was tested, where it ends.
- [docs/community-mcp.md](docs/community-mcp.md): JSON object creator.
- [docs/milestones.md](docs/milestones.md): order.

For every change: inspect current code and tests, make a focused edit, run relevant automated checks and an actual browser smoke test, document measured device/browser and known gaps. Pin reviewed dependencies and avoid unnecessary tools or context. Legacy Blood run/build references are in [Sunvale notes](docs/sunvale/README.md) and [toolchain](docs/toolchain.md); new agents do not need to study Blood to work on the game.
