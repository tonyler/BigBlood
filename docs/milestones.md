# Development milestones (proposed)

Owner has approved the Blood-first browser direction and deferred blockchain. Everything below is an ordered technical proposal, not existing code or assignments.

| Gate | Deliverable | Acceptance evidence |
|---|---|---|
| 0 Documentation | Agent onboarding, pinned source references and responsibilities | Review repo docs; public repository contains no secret material |
| 1 Compiler/ABI | Minimal pinned Blood package, test, native smoke and WASM export exposed in a minimal HTML host | Clean checkout steps; check/lint/test/build logs, actual browser call and correct value/trap handling. No silent version drift. |
| 2 Render slice | Original low-poly island and basic player/camera, GPU WebGL rendering, touch + keyboard, visible primitive meshes and simple light | Live browser screenshot/console, mobile and desktop controls, performance baseline and memory. No game engine/Three.js. |
| 3 World scale | Chunk streaming, frustum/distance culling, LOD, batching, original palette and simple environmental props | Fixed route comparing off/on, same scene quality, cold size and sustained FPS on older device |
| 4 Small co-op | Room of initially 2–4, authoritative player position, sync a simple shared object and puzzle, reconnect | Two independent browsers, latency tests and disconnect handling, no duplicate puzzle results |
| 5 Social polish | Original art/audio, opt-in proximity voice/text accessibility, one fun co-op exploration loop | Two-person playtest and permission/mute/reconnect checks; no copy of another title |
| 6 Release prep | Performance/memory caps, PWA review if helpful, security audit, accessible menu | Real device matrix and documented limitations; owner approval before public deployment |

Start at gate 1. Do not build every system at once. If a Blood compiler or browser constraint blocks a gate, isolate it with a reproducible minimal example and take it to the Director. Do not disguise a JS implementation as a Blood success. Scope decisions (camera, perspective, puzzle design, monetization, larger player counts) stay with owner. No blockchain work until separately approved.

## Agent comparison experiment
Run the same minimal Blood task on two candidate coding models with the same pinned skill, exact input files and test criteria. Compare accepted implementation quality, compiler/test success, runtime evidence, total token use including retries, wall time and number of repairs. Start each from clean identical branch. This is more useful than assuming "AI-written language" automatically uses fewer tokens.
