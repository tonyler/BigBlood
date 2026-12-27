# Renderer implementation brief — current owner decision (27 Dec 2026)

**Owner decision, 27 Dec 2026: Three.js and Blender are allowed for graphics. Blood keeps walking, collisions, items, world layout and other non-graphic logic. The custom WebGL2 renderer stays until it is replaced.** This brief describes that current renderer.

The existing Sunvale renderer is real and deployed: Blood produces world geometry, scene data, simulation/culling and item/pose state in WASM, with WebGL2 draw calls and GLSL through the browser host. The owner retired low-poly as a visual direction; see [graphics.md](../graphics.md) for the illustrated/painterly target. WebGL2 remains the browser baseline, especially for modest Android hardware. No native CPU renderer or second gameplay implementation.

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

## Existing implementation and next work

1. **Delivered ABI and GPU draw:** `walk/package.blood` pins Blood and math/noise; `build.sh` checks, lints, tests, builds WASM and stamps main/V2 assets. `site/host.js` and `site/v2/host.js` load the same `site/walk.wasm`. Do not replace the proven baseline with another spike.
2. **Delivered spatial world and simulation:** `walk/walk.blood` generates terrain/vegetation, camera, fixed-step motion, scenery collisions, culling and reactive plants. `walk/item.blood` handles stock, item rules, collision, use and cues. `walk/paw.blood` provides main paw mesh/pose state. GLSL and host render passes present this data. Verify actual source and ABI when editing.
3. **Two presentation variants:** main uses meshes, shader-driven terrain/vegetation, shadows, outline/reflection passes, paw rendering and Web Audio. V2 uses illustrated terrain textures, atlas/cutout scenery and item cards with the same Blood world; its distant sky panorama is not walkable geometry. The build's `stamp.py` / `paper.py` set release versions. Offline `art.py` / `items.py` generate graphics assets when needed. No current Three.js runtime or complete asset loader. See [Sunvale notes](sunvale/README.md).
4. **Next:** profile existing passes and assets, preserve movement/item gameplay and current routes, align art materials and close/distant representation with the new [graphics brief](../graphics.md), then scope chunk streaming. Optimize alpha overdraw, triangle/instance density, texture transfer/memory, reflections and resolution by measured effect. Three.js can be evaluated specifically for graphics if assigned, not as a forced rewrite.
5. **Verification:** actual desktop and Android browser, identical scene/inputs when comparing variants, p95 frame time, draw calls, compressed cold payload, load time and known issues. Earlier V2 40 FPS desktop result is historical and not a verified 60 FPS pass. Maintain 30 FPS older supported phone / 60 FPS capable desktop targets; no untested promises.

## Static hosting acceptance

The shipping workflow publishes `site/` to GitHub Pages. Maintain a self-contained static output with index.html at its root, WASM, minimal host adapter and all assets. Use relative or base-aware fetch URLs; test from a nested local HTTP path, not only localhost root. Use a standard Pages artifact workflow or documented source-branch publishing with no runtime backend. [GitHub Pages source configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Verify the real deployed URL before declaring live success. Do not require server-only WASM features or cross-origin isolation headers unavailable on default Pages; alternative requirements must be raised to the Director. No repository rename or custom URL changes without owner approval.

## Agent budget and handoff

Director assigns narrow Engine, Graphics/World Art, gameplay and Interface work against the existing release with explicit API/file ownership; Testing validates actual browser behavior. Obtain owner review of visual baseline and performance before world expansion. Keep planned puzzles, vehicles and mini-games in the roadmap rather than rendering all of them now. No claim that a 5-hour quota is guaranteed to complete this work. Keep briefs short and compiler-grounded, use targeted checks, record measurements, and stop early on blockers.
