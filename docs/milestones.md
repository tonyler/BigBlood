# Development milestones (proposed)

Owner has approved the Blood-first browser direction, free open-world walking with distinct biomes, and deferred blockchain. Owner has also approved first-person perspective and a later shared-control vehicle concept in [gameplay.md](../gameplay.md). First playable is walking and hanging out; no vehicles or complex interactions in gates 1–3. Everything below is an ordered technical proposal, not existing code or assignments.

| Gate | Deliverable | Acceptance evidence |
|---|---|---|
| 0 Documentation | Agent onboarding, pinned source references and responsibilities | Review repo docs; public repository contains no secret material |
| 1 Compiler/ABI | Minimal pinned Blood package, test, native smoke and WASM export exposed in a minimal HTML host | Clean checkout steps; check/lint/test/build logs, actual browser call and correct value/trap handling. No silent version drift. |
| 2 Render slice | Original low-poly terrain slice, walkable ground and a controllable first-person character/camera, GPU WebGL rendering, keyboard + touch, visible primitive meshes and simple light | Live browser screenshot/console, mobile and desktop controls, performance baseline and memory. No game engine/Three.js. |
| 3 World scale | Seamless exploration across the three approved prototype regions: golden meadows, woodland and Mediterranean-inspired coast (see [world.md](../world.md)), chunk streaming, culling, LOD, batching and props; no loading screen between regions | Fixed route comparing off/on, same scene quality, cold size and sustained FPS on older device |
| 4 Small co-op | Room of initially 2–4, authoritative player position, shared presence/walking and reconnect; shared physics and vehicle interactions deferred to later gate | Two independent browsers, latency tests and disconnect handling, consistent player state, no duplicate presence |
| 5 Social polish | Original art/audio, opt-in proximity voice/text accessibility, free co-op walking/hanging out; prototype shared-control car in a later gameplay gate after working small co-op; other mechanics only after owner chooses them | Two-person playtest and permission/mute/reconnect checks; no copy of another title |
| 6 Release prep | Performance/memory caps, PWA review if helpful, security audit, accessible menu | Real device matrix and documented limitations; owner approval before public deployment |

Start at gate 1. Gates 1–3 are the first playable walking objective. Gates 4+ are later proposals, not current work. See [ecosystem references](ecosystem.md) before choosing dependencies. Do not build every system at once. If a Blood compiler or browser constraint blocks a gate, isolate it with a reproducible minimal example and take it to the Director. Do not disguise a JS implementation as a Blood success. Scope decisions (puzzle design, monetization, larger player counts) stay with owner. First-person is the approved perspective; the later vehicle prototype has its own acceptance tests in gameplay.md. No blockchain work until separately approved.

## Agent comparison experiment
Run the same minimal Blood task on two candidate coding models with the same pinned skill, exact input files and test criteria. Compare accepted implementation quality, compiler/test success, runtime evidence, total token use including retries, wall time and number of repairs. Start each from clean identical branch. This is more useful than assuming "AI-written language" automatically uses fewer tokens.
