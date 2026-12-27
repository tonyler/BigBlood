# Sunvale — released demo and next iteration

**Status: first playable is live.** The owner reviewed the initial direction and on 27 December 2026 requested that project docs reflect the built game and preserve the wider roadmap. The active baseline is existing Sunvale, not a new walking-only prototype. Work on the next feature only when the Director assigns it; do not restart the engine or make every future feature a demo requirement.

## Play and inspect

- Main: https://tonyler.github.io/BigBlood/ (Valley 05 / Undergrowth).
- [V2 — Ink & Wash](https://tonyler.github.io/BigBlood/v2/) is a visual experiment using the same Blood simulation. Its illustrated treatment is useful art evidence, not a competing product or a requirement to use its specific billboarding technique everywhere.
- [Implementation, local build and historical measurement notes](docs/sunvale/README.md). Code-level baseline audited at [4d72127](https://github.com/tonyler/BigBlood/commit/4d7212716b21f40b960388c39c36e5d3efbfea3e); [Pages run 17](https://github.com/tonyler/BigBlood/actions/runs/52114928241) succeeded. Deployment does not establish all device support.

## What exists

| System | Current implementation |
|---|---|
| World | Bounded 108 × 108 m Sunvale valley: rolling hills, path, trees and windfalls, corn plots, two shallow lily ponds and distant mountain scenery. The future full biome world does not exist yet. |
| Movement | First-person walk, mouse/touch look, sprint, jump, grounded terrain, solid trunks/rocks/rails/logs, collision sliding, shallow-water buoyancy and drag; vegetation springs react to nearby player. |
| Main-only presentation | Round cartoon cream paws appear when holding, sprinting or crouching, hidden while walking empty-handed; reduced-motion support. Crouch lowers the eye and prevents stepping off large ledges. Paws, crouch UI and audio are not in the current V2 host. |
| Items (both variants) | Rock and corn pickup/hold/drop/charged throw, corn eating (three bites), basket and cairn storage; physical trajectories, collision, sinking/floating and interaction feedback. These are existing primitives, not a finished inventory or puzzle system. |
| Sound (main) | Surface-specific steps/jump/landing, birds/leaves/water, quiet original sampled piano phrases, item cues, M/mute. Receiver-side proximity voice mixing helpers exist but there is no multiplayer or working microphone/voice transport yet. |
| Graphics | Blood-generated world, custom WebGL2 host and GLSL; main stylized meshes and water reflection, V2 illustrated textures and camera-facing plant/rock/item cards on spatial 3D terrain. Low-poly is no longer the target aesthetic; use [graphics.md](graphics.md). |

## Controls

| Action | Desktop | Touch |
|---|---|---|
| Walk/look | WASD, click for mouse look; Escape releases; drag fallback | Drag left 45% to move, right to look |
| Sprint / jump | Hold Shift / Space | Sprint / Jump |
| Crouch (main) | Hold C | Hold Crouch |
| Pick up / put in / take back | E | Contextual Pick up / Put in |
| Throw | Hold and release left click | Hold and release Throw |
| Eat corn | F or right-click | Eat |
| Drop / cancel throw | Q | Drop |
| Game sound (main) | M | Sound button |

## Technical constraints

- Blood v0.0.23 + pinned math/noise; compile to WASM. Blood owns movement, collision, items, world layout and non-graphic game rules. Maintain a reviewed ABI and existing tests.
- Three.js and Blender **allowed for graphics** per owner decision on 27 December; not currently used by Sunvale. The existing WebGL2 renderer remains until a Director-approved, measured replacement. No JS/TS gameplay migration or general-purpose native engine substitution. Systole and Basalt remain references only.
- Static entry point and relative assets under `/BigBlood/` on GitHub Pages; no backend needed for this solo demo. Preserve working root and V2 routes when making changes. No repo rename without owner approval. Future multiplayer may require a separate backend, not a fake static implementation.

## Next priorities (not an automatic assignment)

1. Establish the exact approved visual baseline in screenshots: illustrated/painterly world, consistent assets, materials and cartoon character presentation; preserve the warm friendly landscape rather than forcing faceted geometry or converting to photorealism.
2. Harden existing walking and item interaction, touch/desktop controls and accessibility; fix regressions before adding systems. Profile both variants, choose or unify the rendering path only after owner/Director review.
3. Validate real older Android and capable desktop at realistic scene quality, measure p95 frame time, cold compressed payload, startup, CPU/GPU memory and sustained thermal performance. Targets: 30 FPS phone / 60 FPS desktop; previous short V2 desktop run averaged 40 FPS, not a pass. No physical Android evidence yet.
4. After stability, extend to contiguous woodland/coast and room-based shared presence, proximity communication, then cooperative activities. See [roadmap](docs/milestones.md) and [gameplay](gameplay.md).

## Scope

All items, optional puzzles, mini-games, cooperative climbing/stacking, vehicles, social venues and longer-term creative building are still planned. They are **not implemented in Sunvale simply because they are in the roadmap**. No forced campaign, combat in the shared world, crafting, blockchain, real-money payment or economy implementation now. Future optional arena games, in-game economy and the [open community MCP asset/scene contribution interface](docs/community-mcp.md) stay in their respective later phases. The owner/Director decides when each is assigned.

Director coordinates the existing Engine, World/Graphics, Gameplay, Interface, Network/Audio and Testing responsibilities; no duplicate implementation or unauthorized task expansion.
