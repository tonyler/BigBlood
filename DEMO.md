# First playable demo — current owner priority

**This is the only active product deliverable.** Build a beautiful, lightweight original 3D demo world that opens in a browser and can be explored on foot from a first-person camera. Do not start the future gameplay backlog until the owner reviews this demo.

## Required technology

- Blood v0.0.23 pinned as specified in [AGENTS.md](AGENTS.md); game logic in Blood, WebAssembly browser target, thin unavoidable platform bindings only.
- **Owner decision, 27 Dec 2026: Three.js and Blender are allowed for graphics. Blood keeps walking, collisions, items, world layout and other non-graphic logic. The custom WebGL2 renderer stays until it is replaced.** Do not port or install Systole as a runtime dependency. Systole and Basalt are technical references only; their shipping native backends do not match this browser goal. Use version-pinned official Blood math/noise libraries and evaluate Bloodshot for offline original assets. Read [renderer implementation brief](docs/renderer.md) for precise steps and source links.
- First prove the smallest actual browser GPU render, then first-person terrain walking, then polish the meadow. If Blood/WASM or a graphics API constraint blocks the gate, report a minimal reproduction and evidence before changing technology. No CPU renderer, native-only demo, or game logic in JavaScript.

## What to build

- One coherent, original 3D landscape, beginning in golden grassy rolling hills with a winding path, clustered trees, distant layered mountains and a soft painterly sky. Follow [graphics.md](graphics.md) as the sole visual target. Make it feel beautiful even without gameplay. Add nearby woodland/coast only after the initial render is stable, as in [world.md](world.md); the full six-biome map is not an immediate requirement.
- First-person camera at approximately half human eye height, walk/look on PC with WASD and mouse, and touch move/look on mobile. Grounded terrain collision, stable frame rate, no falling through terrain. Owner update for Valley 03 includes sprinting, jumping, responsive grass and shallow-water physics. No third-person camera or full avatar art required for this first demo.
- Small original meshes, simple sunlight/shading, cheap grass wind where measured, instancing, frustum/distance culling and low-cost distant geometry. Prioritize a cohesive palette and beautiful vistas, not expensive shaders.
- Browser smoke test from a clean checkout, desktop and representative older Android device when available. Target sustained 30 FPS on modest mobile and 60 on capable desktop; measure p95 frame time, cold download, memory, startup, draw calls, resolution, device and browser. Report missing test devices honestly.

## Deployment target — GitHub Pages

The owner intends to publish the walking demo on GitHub Pages from [tonyler/BigBlood](https://github.com/tonyler/BigBlood). The compiled static artifact must contain an entry index.html, WASM, browser adapter, shaders and required assets, with relative or dynamically resolved URLs that work under a project subpath rather than assuming root hosting. No backend, login, CDN-only dependency or development server required in production. Provide reproducible build and local HTTP smoke-test commands and a GitHub Pages deployment workflow or documented publishing steps. The owner tests the deployed site; agents test locally only and say what they have not checked live. The current standard project URL is https://tonyler.github.io/BigBlood/ once Pages is enabled; the owner also mentioned /bloodwalk, which is a desired naming/path to confirm separately. Do not rename the repository or alter a separate site without owner approval. [GitHub Pages publishing docs](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Strict exclusions for now

Owner update, 27 December 2026: v2 may hold, throw, use and insert items, starting with a small rock and an ear of corn. No other items yet.

The original demo has the same two items, held in a visible dog paw. Paws show only when needed: the right one while holding something, both while sprinting, and both reaching ahead while crouching. Empty-handed walking shows none.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Pick up, put in the basket or on the stone pile | E | Pick up / Put in |
| Throw | Hold and release left click | Hold and release Throw |
| Eat corn (three bites) | F or right click | Eat |
| Drop | Q | Drop |
| Crouch (slower, lower, stops at ledges) | Hold C | Hold Crouch |

Paw shapes, poses and motion live in `walk/paw.blood`, item rules in `walk/item.blood`, and the look in `site/paw.vert` and `site/paw.frag`. The system setting for reduced motion makes the paws move much less.

No multiplayer, voice, climbing, stacking, vehicles, buildings editor, MCP server, mini-games, economy, blockchain, quests, combat, crafting or progression. Preserve future ideas in [gameplay.md](gameplay.md), not code, stubs, dependencies or active agent assignments. No login required for the demo.

## Handoff

Director assigns a single Engine lead for the minimal custom browser renderer proof and integration; Graphics/World Art supplies the meadow visual slice after the rendering interface works; Interface handles first-person desktop/mobile input; Testing independently verifies real browser screenshots and measured performance. Roles are responsibilities, not an instruction to create several agents before the technical gate. Use the existing milestones in order and obtain owner review before progressing beyond the walking demo.
