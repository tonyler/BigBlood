# Renderer redesign — owner decision, 27 Dec 2026

**Three.js is selected for all graphics, with Blood remaining the current game-logic language.** Rebuild the entire main Sunvale visual world with more detailed, cohesive cartoon 3D: terrain, vegetation, water, sky, character/paws, props, items, buildings, vehicles, lighting, shadows and effects. Use one Three.js scene/renderer, not a permanent mixture of independent renderers. Preserve the existing main demo until the replacement is verified; V2 is concept art only. [graphics.md](../graphics.md) is the art brief.

Three.js controls visual meshes, materials, lights, GPU resources, visual animations, render culling and draw submission. Blood controls authoritative movement, sprint, jump, crouch, collisions, gameplay item usage, layout and shared simulation. JavaScript bridges inputs/state and browser-native audio/RTC APIs. Never move authoritative rules into the renderer without an owner decision. WebGL2 remains the minimum GPU target; see [Three.js documentation](https://threejs.org/docs/). Blender optional offline.

## Redesign gates

1. Build a separate development version of main with a single Three.js WebGLRenderer and the existing Blood simulation contract. Make terrain and gameplay collision surfaces agree.
2. Redesign all main assets and effects to the new visual target. Use solid mesh shapes, authored materials, lighting and animations within measured budgets. Use instancing, batching, distance culling, quality tiers and capped reflection/shadow work; no mandatory WebGPU.
3. Preserve movement, collision, wading, crouch, item, paw interaction and input behavior. Audio/voice playback via browser APIs; proximity decisions from shared player state.
4. Compare the same camera routes, resolution and comparable visuals to legacy main; quantify CPU simulation time, GPU frame time, p95, memory, cold download and sustained Android/desktop performance. More detail is welcome if budgets allow. Three.js adds library overhead but does not inherently make the game too heavy or improve quality automatically. Never claim language alone determines FPS.
5. The owner is evaluating whether Blood, Rust/WASM or JavaScript is the best long-term simulation choice. Before committing to any change, run equivalent simulation workloads (same collision cases, movement/item rules, object counts and input sequence), including actual JS↔WASM transfer overhead, identical rendering, on desktop and older Android. No direct Blood-versus-JS game benchmark established; the [official WASM suite](https://github.com/anomalyco/blood/blob/dev/bench/wasm/README.md) compares Blood with Rust on text/hash kernels, not game logic, and omits current speed numbers. Retain the current Blood logic until owner chooses after evidence; no replacement authorized.
6. Plan for deterministic JSON-based [community MCP](community-mcp.md) object creation: Three.js generates geometry from allowed declarative shapes/materials, Blood validates/consumes collision and placement state, server stores and distributes validated descriptions. No server GPU or further AI after submission.

## Read these sources first

| Source | Takeaway |
|---|---|
| [Blood v0.0.23 release](https://github.com/anomalyco/blood/releases/tag/v0.0.23) and [pinned Wasm FFI guide](https://github.com/anomalyco/blood/blob/v0.0.23/docs/guide/ffi.md) | Build and inspect actual WASM exports/imports, explicit memory boundary; use repository-local pinned skill and target guide. |
| [Blood ui.web adapter](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/ui/web) | Working pattern for Blood-to-browser host communication. Not a 3D GPU engine. |
| [Blood math](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/math) and [noise](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/noise) | Camera vectors, matrices, quaternions, seeded terrain heights; inspect actual versioned signatures and test WASM subset before use. |
| [Blood gpu](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/gpu), [shader](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/shader) | Low-level concepts and test patterns only; neither is a shipping browser GPU backend. |
| [WebGL 2 specification](https://registry.khronos.org/webgl/specs/latest/2.0/) and [WebGL guide](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API) | Browser GPU commands, buffers, VAOs, shaders, textures, depth, instanced rendering; use GLSL ES 3.00 and check actual capabilities. |
| [Bloodshot](https://github.com/anomalyco/bloodshot) | Evaluate original expressive mesh generation and offline GLB export. Optimize geometry to measured visual/performance budgets; do not ship the native/path-tracing renderer. Blender is also approved for offline graphics. |
| [Systole README](https://github.com/gensprite-org/systole) and [design](https://github.com/gensprite-org/systole/blob/main/DESIGN.md) | Agent-oriented scenes, fixed ticks and command-based tests. No browser backend today; planned WebGPU, not our WebGL2 solution. Reference only. |
| [Basalt](https://github.com/osfv/basalt), [architecture](https://github.com/osfv/basalt/blob/main/docs/architecture.md) | Original seeded terrain, continuous chunk boundaries, LOD and landscape composition. Native CPU/Windows engine, not a suitable runtime. Reference only; respect MIT code license and excluded art/branding. |
| [graphics.md](../graphics.md), [world.md](../world.md), [DEMO.md](../DEMO.md) | Canonical visual style, world scope and acceptance. |

Existing browser game [Formula Blood](https://formula-blood.vercel.app/) is evidence of community experimentation, not a verified reusable engine or performance benchmark. Do not import its assets or code without checking origin and license.

## Existing legacy implementation (historical before redesign)

1. **Delivered ABI and GPU draw:** `walk/package.blood` pins Blood and math/noise; `build.sh` checks, lints, tests, builds WASM and stamps main/V2 assets. `site/host.js` and `site/v2/host.js` load the same `site/walk.wasm`. Do not replace the proven baseline with another spike.
2. **Delivered spatial world and simulation:** `walk/walk.blood` generates terrain/vegetation, camera, fixed-step motion, scenery collisions, culling and reactive plants. `walk/item.blood` handles stock, item rules, collision, use and cues. `walk/paw.blood` provides main paw mesh/pose state. GLSL and host render passes present this data. Verify actual source and ABI when editing.
3. **Main presentation (active):** main uses meshes, shader-driven terrain/vegetation, shadows, outline/reflection passes, paw rendering and Web Audio. V2 uses illustrated textures and cards, but was concept art only. It is not a production renderer, migration/merge target or active feature workload. The build's `stamp.py` / `paper.py` set release versions. Offline `art.py` / `items.py` generate graphics assets when needed. No current Three.js runtime or complete asset loader. See [Sunvale notes](sunvale/README.md).
4. **Successor:** follow the Three.js redesign gates above; roll out only after verifying main gameplay and performance.
5. **Verification:** actual desktop and Android browser, identical scene/inputs when comparing the Three.js redesign against main, p95 frame time, draw calls, compressed cold payload, load time and known issues. V2 concept measurements are not evidence of main performance. Maintain 30 FPS older supported phone / 60 FPS capable desktop targets; no untested promises.

## Static hosting acceptance

The shipping workflow publishes `site/` to GitHub Pages. Maintain a self-contained static output with index.html at its root, WASM, minimal host adapter and all assets. Use relative or base-aware fetch URLs; test from a nested local HTTP path, not only localhost root. Use a standard Pages artifact workflow or documented source-branch publishing with no runtime backend. [GitHub Pages source configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Verify the real deployed URL before declaring live success. Do not require server-only WASM features or cross-origin isolation headers unavailable on default Pages; alternative requirements must be raised to the Director. No repository rename or custom URL changes without owner approval.

## Agent budget and handoff

Director assigns narrow Engine, Graphics/World Art, gameplay and Interface work against the existing release with explicit API/file ownership; Testing validates actual browser behavior. Obtain owner review of visual baseline and performance before world expansion. Keep planned puzzles, vehicles and mini-games in the roadmap rather than rendering all of them now. No claim that a 5-hour quota is guaranteed to complete this work. Keep briefs short and compiler-grounded, use targeted checks, record measurements, and stop early on blockers.
