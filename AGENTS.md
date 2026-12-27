# BigBlood — agent instructions

## Binding decisions (27 Dec 2026)

- **Redesign in JavaScript + Three.js.** JavaScript implements gameplay and server logic; Three.js renders the entire world. No Blood/WASM or Rust requirement for the redesign. Consider native/WASM optimizations only if profiling proves a real need and the owner approves. The old Blood demo is a behavior/art reference, not the new architecture.
- **Main Sunvale** is the sole game and art reference. V2 Ink & Wash was concept art only. Leave it historical; no development, parity or migration.
- Keep the existing playable Pages root intact. The verified redesign ships as **`/BigBlood/v3/`**, static output `site/v3/`; no changes to the existing main or V2 routes. Work on an assigned branch; no destructive rewrite of main or unreviewed deployment. Browser-first desktop and mobile, no required native app.
- One active task per agent; Director coordinates scope, integration and review, owns remote Git pushes, and may push verified work without owner approval for every commit. Use existing behavior/tests as acceptance evidence. Do not start every roadmap feature at once.
- Use original or license-reviewed assets. Never store secrets or private references in the public repo. No blockchain, wallet, real-money economy or external communication without separate authorization.

## Read only the relevant spec

- [VISION.md](VISION.md): product goal.
- [DEMO.md](DEMO.md): **start here for the redesign assignment, branch/folder, local GPU checks and acceptance.**
- [roster.md](roster.md): role ownership, parallel work and integration sequence.
- [graphics.md](graphics.md): art and performance.
- [characters.md](characters.md), [world.md](world.md), [gameplay.md](gameplay.md): feature design.
- [docs/renderer.md](docs/renderer.md): architecture and redesign.
- [docs/community-mcp.md](docs/community-mcp.md): JSON object creator.
- [docs/milestones.md](docs/milestones.md): order.

For every change: inspect current code and tests, make a focused edit, run relevant automated checks and an actual browser smoke test, document measured device/browser and known gaps. Pin reviewed dependencies and avoid unnecessary tools or context. Legacy Blood run/build references are in [Sunvale notes](docs/sunvale/README.md) and [toolchain](docs/toolchain.md); new agents do not need to study Blood to implement the redesign.
