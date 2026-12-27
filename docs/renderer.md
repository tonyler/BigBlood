# Renderer implementation brief — current owner decision (27 Dec 2026)

**Owner decision, 27 Dec 2026: Three.js and Blender are allowed for graphics. Blood keeps walking, collisions, items, world layout and other non-graphic logic. The custom WebGL2 renderer stays until it is replaced.** This brief describes that current renderer.

A minimal original GPU renderer for BigBlood, implemented in Blood and compiled to WASM. WebGL2 is the browser target, especially for modest Android hardware. This replaces the earlier Systole port idea. No general-purpose external game engine, native CPU renderer or second gameplay implementation.

## Read these sources first

| Source | Takeaway |
|---|---|
| [Blood v0.0.23 release](https://github.com/anomalyco/blood/releases/tag/v0.0.23) and [pinned Wasm FFI guide](https://github.com/anomalyco/blood/blob/v0.0.23/docs/guide/ffi.md) | Build and inspect actual WASM exports/imports, explicit memory boundary; use repository-local pinned skill and target guide. |
| [Blood ui.web adapter](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/ui/web) | Working pattern for Blood-to-browser host communication. Not a 3D GPU engine. |
| [Blood math](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/math) and [noise](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/noise) | Camera vectors, matrices, quaternions, seeded terrain heights; inspect actual versioned signatures and test WASM subset before use. |
| [Blood gpu](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/gpu), [shader](https://github.com/anomalyco/blood/tree/v0.0.23/pkg/shader) | Low-level concepts and test patterns only; neither is a shipping browser GPU backend. |
| [WebGL 2 specification](https://registry.khronos.org/webgl/specs/latest/2.0/) and [WebGL guide](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API) | Browser GPU commands, buffers, VAOs, shaders, textures, depth, instanced rendering; use GLSL ES 3.00 and check actual capabilities. |
| [Bloodshot](https://github.com/anomalyco/bloodshot) | Evaluate offline original low-poly mesh generation and GLB export. Use modest mesh sizes; simplify assets and do not ship the native/path-tracing renderer. |
| [Systole README](https://github.com/gensprite-org/systole) and [design](https://github.com/gensprite-org/systole/blob/main/DESIGN.md) | Agent-oriented scenes, fixed ticks and command-based tests. No browser backend today; planned WebGPU, not our WebGL2 solution. Reference only. |
| [Basalt](https://github.com/osfv/basalt), [architecture](https://github.com/osfv/basalt/blob/main/docs/architecture.md) | Original seeded terrain, continuous chunk boundaries, LOD and landscape composition. Native CPU/Windows engine, not a suitable runtime. Reference only; respect MIT code license and excluded art/branding. |
| [graphics.md](../graphics.md), [world.md](../world.md), [DEMO.md](../DEMO.md) | Canonical visual style, world scope and acceptance. |

Existing browser game [Formula Blood](https://formula-blood.vercel.app/) is evidence of community experimentation, not a verified reusable engine or performance benchmark. Do not import its assets or code without checking origin and license.

## Ordered implementation

1. **Proof of browser ABI and GPU draw:** From clean checkout compile the pinned Blood version to wasm32-unknown-unknown, expose a small tested API, load in an HTTP-served HTML page, initialize WebGL2 through minimal host adapter and draw one depth-tested 3D mesh with real camera transforms. Check console, imports/exports, shader diagnostics and context loss. Stop and report reproducible blockers, not pretend a CPU-rendered or native screenshot is a browser GPU success.
2. **Walking slice:** Generate simple seeded heightfield mesh in Blood, camera view/projection, WASD + mouse look, equivalent mobile touch, ground collision and bounded movement. Use modest fixed-step simulation. Host transports input, scheduling and GPU API calls only; keep scene logic, matrices, geometry, culling, simulation and rendering decisions in Blood.
3. **Visual identity:** One meadow with rolling hills, path, tree clusters, rocks, painted-looking distant mountains, stylized sky and cheap sun/ambient lighting. Use original assets, vertex colors/simple materials; batch repeated geometry, frustum/distance cull, modest LOD and grass instancing. Quality and real mobile tests before additional regions or effects. No heavy postprocessing or full game-engine feature set.
4. **Verification:** screenshot and play a fixed route in actual desktop and Android browsers; record browser/device, quality and resolution, p95 frame time, draw calls, compressed cold payload, load time and known issues. Target 30 FPS older supported phone, 60 FPS capable desktop; measured outcome, never guarantee. See [browser architecture](browser-architecture.md).

## Static hosting acceptance

Generate a self-contained static output with index.html at its root, WASM, minimal host adapter and all assets. Use relative or base-aware fetch URLs; test from a nested local HTTP path, not only localhost root. Use a standard Pages artifact workflow or documented source-branch publishing with no runtime backend. [GitHub Pages source configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Verify the real deployed URL before declaring live success. Do not require server-only WASM features or cross-origin isolation headers unavailable on default Pages; alternative requirements must be raised to the Director. No repository rename or custom URL changes without owner approval.

## Agent budget and handoff

One Engine lead starts the ABI/GPU proof. Do not launch many agents or spend tokens on unrelated mechanics before the first actual render. Once proof is reproducible, Director can assign Graphics/World Art and Interface tasks with explicit API/file ownership; Testing validates actual browser behavior. Obtain owner review after walking and visual slice before expanding. No claim that a 5-hour quota is guaranteed to complete this work. Keep briefs short and compiler-grounded, use targeted checks, record measurements, and stop early on blockers.
