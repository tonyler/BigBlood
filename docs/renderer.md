# Renderer and code direction

**Owner decision, 27 Dec 2026: JavaScript + Three.js for the entire game.** V3 is the main BigBlood. Use modern browser JavaScript modules; Three.js handles all world visuals. No mandatory Blood, Rust or WASM; evaluate compiled code only for a proven expensive workload, with explicit owner approval.

- One Three.js renderer for land, foliage, water, sky, props, models, lights, shadows, animation and effects. Build on its [geometry, materials and loader APIs](https://threejs.org/docs/). WebGL2 baseline for broad support. Blender optional offline.
- JavaScript owns state, fixed-step movement, collision, item and interaction rules, and future multiplayer/voice logic. Keep simulation/state separate from rendering so tests do not require graphics. Use browser-native Web Audio/WebRTC for sound and opt-in proximity chat.
- Preserve Sunvale's behavior. Do not add a second independent renderer or reuse V2. The original demo stays at `/v1/` as history.
- Use the same shapes/materials in the [JSON/MCP creator](community-mcp.md) and runtime. Automatic validated placement, no server GPU or further AI.
- Pin dependencies, use relative assets for GitHub Pages, no CDN-only requirement. Keep the site static; players connect browser to browser. A backend only later, for MCP or an authoritative server.
- Measure GPU and CPU cost with comparable scene, camera and resolution. A language or renderer is not automatically faster. Existing [Blood WASM benchmarks](https://github.com/anomalyco/blood/blob/dev/bench/wasm/README.md) compare text/hash workloads against Rust rather than JavaScript game physics. No direct comparison establishes a need for WASM in BigBlood. JavaScript is the simpler starting point.

See [graphics](../graphics.md) for visual targets, [DEMO](../DEMO.md) for acceptance and [browser architecture](browser-architecture.md) for server/client boundaries.
