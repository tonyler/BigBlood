# Browser architecture and technical guardrails

Status: proposed, to be verified in the renderer spike. No implementation or measured FPS yet. First playable: first-person free movement in an original seamless open world with contrasting biomes, no imposed quests or puzzles. See [renderer brief](renderer.md) for the approved custom renderer approach and [ecosystem shortlist](ecosystem.md) for reference candidates. Systole and Basalt are reference only, not dependencies.

## Why WASM, not a JavaScript game engine
Blood emits WebAssembly, including the freestanding browser target wasm32-unknown-unknown; use the GPU for rasterization, not a CPU software renderer as the production plan. WebAssembly does not by itself expose WebGL, WebGPU, DOM, Web Audio, WebSockets or WebRTC. The official UI adapter in 0.0.23 is evidence of a working WASM/browser bridge pattern, not a complete 3D engine. Its JavaScript host reads a Blood-produced frame snapshot. Don't confuse native ui GPU backend with browser 3D support.

### Boundary
- Blood: world/scene objects, procedural terrain, geometry, material parameters, animation, camera, physics, culling, simulation, input state, audio event decisions, network protocol and game rules. Design independent of browser adapter. Prefer original minimal renderer.
- Browser host: load module and memory, frame scheduling, translate input, resize, WebGL context and calls, optional audio/RTC/socket API calls. Thin adapter only, immutable commands crossing the boundary in batches. No gameplay branching, asset generators, math or second engine in host. HTML/PWA metadata and shader source are platform necessities; keep them as small data or Blood-generated assets. If an all-Blood binding becomes available, use it after verifying version and mobile behavior.
- GPU shader programs are GPU-specific GLSL ES (WebGL2) or WGSL (WebGPU); Blood prepares parameters and geometry, GPU executes shaders. Do not promise Blood directly replaces shader languages.
- Baseline target: WebGL2; do not make WebGPU required or assume it works on old Android or iOS. Handle context loss gracefully, device pixel ratio/resolution, touch and keyboard controls, zoom and safe-area insets. Use WebGPU only as a separate optional experiment later.

## Wasm boundary reference
The pinned [FFI guide](upstream/blood/docs/guide/ffi.md), [target guide](upstream/blood/docs/targets.md) and [upstream browser adapter](upstream/blood/pkg/ui/web/README.md) are the sources of truth. Example build shape from the guide:
```sh
blood build <entry> --target wasm32-unknown-unknown --emit cdylib --export-memory -o <output.wasm>
```
Replace placeholders with real declared entry and path, confirm actual help and flags, serve via HTTP with correct .wasm content type. Export a small stable ABI, explicit allocations and lengths, validate imports/exports rather than assuming native layout. u64/i64 across JS are BigInt, wasm memory views must be refreshed after memory growth; initialize constructors when exported, use documented allocator pair. Keep host/imports explicit and reviewed. Test missing GPU feature, unavailable media permission and context recovery. Inspect browser console and real frames; successful compilation alone is insufficient.

## Art direction / rendering
Original simplified silhouettes, broad color areas, soft atmosphere, rolling terrain, playful props and character animation. No proprietary assets copied. Prefer handcrafted shapes and baked or cheap ambient/light effects; avoid per-light shadows, expensive post effects, large textures and transparency overdraw. Try modest vertex-color terrain and procedural foliage.
- Spatial chunks around player and camera: load ahead asynchronously, unload at hysteresis radius, retain active shared entities. Hills, trees, buildings can conceal boundaries; fog optional only if consistent with art.
- Do frustum and distance rejection before submission; use coarse occlusion only when profiling justifies it. Instancing and geometry batching for repeated props; avoid per-object JS/WASM calls.
- Screen-space LOD and stable transitions; select inexpensive distant geometry. Cap particles, lights and shadow passes, lower dynamic resolution on weak devices.
- Separate simulation relevance from rendering; never remove a gameplay interaction just because it is off-screen. Bound CPU/GPU memory and frame allocations.

### World generation direction
Start with a small walkable patch, then extend through chunked terrain. Seeded continuous height/moisture/temperature fields determine shapes and biome boundaries independently of chunk load order; use smooth blending rather than hard grids. The first approved biome set is golden meadows, woodland and Mediterranean-inspired coast; see [world.md](../world.md) for full roster. Exact geography remains open. Place original landmarks and rest spots as navigation aids, not quest gates. Use seam tests, reasonable walkable slopes, collision with solid props, recover safely if player falls out of the world. The goal is pleasant walking, not massive map area or procedural complexity. No combat or progression systems.

## Multiplayer and voice later
First prove a single player. Then authoritative server-state, small rooms (2–4 as initial test target), fixed simulation tick, state snapshots/interpolation, simple reconnect and shared presence; later physical interactions and shared car controls are described in [gameplay.md](../gameplay.md). Keep shared vehicle state authoritative with per-control ownership; no vehicle implementation before the walking and co-op gates. Use transport browser permits, e.g. WebSocket with external reviewed TLS termination for eventual production (not unaudited Blood TLS). Voice optional once movement works: browser WebRTC secure context and consent; supports proximity attenuation, push-to-talk/mute, no hidden recording. Need test relay and NAT failure; transport feasibility and hosting not yet chosen.
No wallets, on-chain rewards or economic mechanics at this milestone. Keep architecture separable without stubbing speculative financial features.

## Historical streaming precedent (engineering only)

[Unite 2008 conference notes on FusionFall](https://tirania.org/blog/archive/2008/Oct.html) describe a 16×16 world grid with region loading near player boundaries. This supports our existing location-based chunk approach: prefetch neighboring content, retain only the necessary working set and test border traversal. Its native browser plug-in was not WebGL and its historical package size is not a target for this game. This reference is strictly for streaming design, not visual style, gameplay, engine choice or MMO scope.

## Performance gates, not marketing promises
Report browser, device/GPU, resolution, quality tier, transfer size (compressed cold load), startup, p50/p95 frame time, draw calls, CPU vs GPU when measurable, memory and context recovery. Target >=30 FPS on a representative older Android device under specified test load (p95 <=33.3ms as initial goal), 60 FPS desktop where supported. Baseline a repeatable camera/walk route, 5 minutes mobile sustained; record stutter and battery/thermal caveats. Use identical scene, camera and inputs when comparing Blood vs optional external benchmark; no non-Blood renderer in production repo. WASM size and fast compile times do not guarantee runtime FPS or lighter token usage.
