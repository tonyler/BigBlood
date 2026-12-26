# First playable demo — current owner priority

**This is the only active product deliverable.** Build a beautiful, lightweight original 3D demo world that opens in a browser and can be explored on foot from a first-person camera. Do not start the future gameplay backlog until the owner reviews this demo.

## Required technology

- Blood v0.0.23 pinned as specified in [AGENTS.md](AGENTS.md); game and rendering logic in Blood, WebAssembly browser target, thin unavoidable platform bindings only.
- **Systole is the preferred Blood-native engine candidate.** See [Systole](https://github.com/gensprite-org/systole) and [ecosystem findings](docs/ecosystem.md). As last checked, Systole does not ship a browser renderer; do not assume its native GPU backend works in WASM. The first Engine task is to inspect the version-matched source, prove a minimal Systole-based WebGL2 browser render, and narrowly adapt or port the platform/render boundary where feasible. Preserve the reusable scene, math, input and simulation architecture. Pin any dependency/fork and record the license and upstream commit.
- If the browser port is blocked or disproportionate, report concrete compiler/ABI/GPU evidence, a minimal repro and the smallest viable alternative to the Director/owner before changing engine direction. Do not secretly replace it with Three.js, native-only demos, or an unrelated JS engine. A native smoke test is helpful but does not pass the browser gate.

## What to build

- One coherent, original 3D landscape, beginning in golden grassy rolling hills with a winding path, clustered trees, distant layered mountains and a soft painterly sky. Follow [graphics.md](graphics.md) as the sole visual target. Make it feel beautiful even without gameplay. Add nearby woodland/coast only after the initial render is stable, as in [world.md](world.md); the full six-biome map is not an immediate requirement.
- First-person camera at approximately half human eye height, walk/look on PC with WASD and mouse, and touch move/look on mobile. Grounded terrain collision, stable frame rate, no falling through terrain. No third-person camera or full avatar art required for this first demo.
- Small original meshes, simple sunlight/shading, cheap grass wind where measured, instancing, frustum/distance culling and low-cost distant geometry. Prioritize a cohesive palette and beautiful vistas, not expensive shaders.
- Browser smoke test from a clean checkout, desktop and representative older Android device when available. Target sustained 30 FPS on modest mobile and 60 on capable desktop; measure p95 frame time, cold download, memory, startup, draw calls, resolution, device and browser. Report missing test devices honestly.

## Strict exclusions for now

No multiplayer, voice, items, jump/sprint/climb, stacking, vehicles, buildings editor, MCP server, mini-games, economy, blockchain, quests, combat, crafting or progression. Preserve future ideas in [gameplay.md](gameplay.md), not code, stubs, dependencies or active agent assignments. No login required for the demo.

## Handoff

Director assigns a single Engine lead for the Systole browser proof and integration; Graphics/World Art supplies the meadow visual slice after the rendering interface works; Interface handles first-person desktop/mobile input; Testing independently verifies real browser screenshots and measured performance. Roles are responsibilities, not an instruction to create several agents before the technical gate. Use the existing milestones in order and obtain owner review before progressing beyond the walking demo.
