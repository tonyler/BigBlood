# Big Blood — product vision

**A lightweight, real-time 3D open-world game for the browser, built mainly in Blood/WebAssembly. Walk, explore, get pleasantly lost, and eventually hang out with friends in a colorful, playful world.**

The current owner-approved implementation priority is [DEMO.md](DEMO.md): beautiful first-person 3D walking only. All other concepts below are future design, not active assignments.

This is the product brief. It tells every agent what we are building, not just how to build it. Implementation and acceptance gates are in [docs/milestones.md](docs/milestones.md); engineering rules are in [AGENTS.md](AGENTS.md).

## The experience

Imagine opening a link on a laptop or phone and stepping into a quiet, expansive landscape. There are rolling green hills, winding paths, forests, cliffs, rock formations, open beaches and water. Explore at your own pace: walk toward a curious landmark, climb to a viewpoint, wander between contrasting environments, stop to admire the sunset, or just be silly with friends. The world encourages spontaneous exploration and company rather than constantly telling you what to do.

The game is **fully spatial 3D**, not a 2D platformer, isometric sprite game, menu-driven experience or static illustration. The world exists around the player in three dimensions, with perspective, depth, real-time movement, collision and a responsive camera. A modest realm can feel large through sightlines, paths, changing elevation, landmarks and seamless biome transitions.

The first build does not need a reason to do anything beyond enjoying movement and discovery. It does not need combat, enemies, quests, puzzles, currencies, inventory, crafting, character progression, or blockchain. Later social and playful interactions include the owner-approved cooperative vehicle concept in [gameplay.md](gameplay.md); other activities remain candidates, not requirements in the first version.

## Visual identity

The owner-selected painterly environment art direction is specified in [graphics.md](graphics.md). It refines the low-polygon target below: landscape composition and painterly shading are more important than conspicuously faceted geometry.

- **Stylized low-poly 3D:** broad, readable geometry; deliberately simplified terrain, rocks, trees, vegetation, water, structures and characters. Use expressive proportions, unusual silhouettes and carefully chosen shapes instead of photorealism.
- **Color and atmosphere:** cheerful, earthy natural palettes with bolder accents, soft sky gradients, readable horizon, subtle shadows and lighting, evocative differences in biome color and form. Aim for cozy outdoor adventure, not a generic flat prototype, realistic military game, horror aesthetic or asset-store collage.
- **World composition:** open views alternate with intimate wooded paths, interesting crests and hidden alcoves. Distinct landmarks invite exploration without requiring quest markers. Design vistas and recognizable shapes even with few polygons.
- **Characters:** original upright, anthropomorphic, bipedal Chihuahua avatars, approximately half adult human height, with expressive silhouettes and recognizable ears and tails. See [characters.md](characters.md) for the owner's selected character direction. Other players should be recognizable at a distance when multiplayer arrives. No borrowed character artwork, maps, music, brand, assets or distinctive level designs.
- **Rendering tradeoff:** vertex colors, simple materials, inexpensive ambient/sun lighting, procedural or baked details, modest water effects and small reusable meshes first. Quality comes from composition, palette and animation, not expensive realism, heavy textures, complex reflections or post-processing.

## Camera and movement

The owner has selected **first-person perspective** for walking, object interaction and vehicles. Freely look around, walk along terrain, turn and approach nearby objects in real time. Prototype precise keyboard/mouse controls on desktop (WASD, look, contextual interaction) and a mobile touch move/look layout that does not obscure the scene. Aim for low motion discomfort, predictable controls and sensible sensitivity. The avatars' small stature becomes a physical gameplay mechanic: two players can share the controls of a human-scale car, or one skilled player can switch between upper steering/shifting and lower pedal positions. See [gameplay.md](gameplay.md) for the later cooperative driving design. Do not make vehicles, physics toys or other mechanics required for the first milestone.

## World and biomes

One connected open world, initially a small well-designed area, then several distinct regions that are not separate arbitrary levels. Start with three owner-approved biome prototypes after the initial walking test: golden meadows/central valley, woodland, and Mediterranean-inspired coast. See [world.md](world.md) for all six approved regions; alpine highlands, red-rock canyons and enchanted woodland are later scope. Gradually change terrain, foliage and lighting across transitions. Add regions only after the renderer, traversal and chunk boundaries work. The eventual scale is decided by experience and measured performance, not arbitrary square kilometers.

The world should feel alive even without activities: an animated sky or gentle movement in foliage, distant landmarks, terrain variation and later subtle original ambient audio. Any optional visual detail must be cheap; do not add expensive dynamic effects merely to fill the screen. A player should be able to stop and look around without timers, pressure or forced tutorial tasks.

## Browser-first, performance-first

- Runs directly from a URL on desktop and Android browsers, without download or mandatory account for the first prototype. Design for touch as well as keyboard/mouse. PWA may be considered later. A native build is not the first target.
- Owner decision, 27 Dec 2026: Three.js and Blender are allowed for graphics. Blood keeps walking, collisions, items, world layout and other non-graphic logic. The custom WebGL2 renderer stays until it is replaced. WebGL2 GPU baseline with a minimal platform bridge. No game logic in JavaScript; no CPU-only renderer as the intended production path. The browser has ordinary host APIs, shaders and markup where necessary.
- Stream nearby terrain/props instead of drawing the entire open world. Use view/frustum/distance culling, chunk management, instancing/batching, screen-space LOD, reduced shadow/texture complexity, and adaptive resolution. Avoid pop-in within nearby view or visible unsafe terrain boundaries.
- Broad mobile support is a design goal, not a claim that every device works. Establish a modest representative older Android test device, target 30 sustained FPS there and 60 on capable desktop; measure p95 frame time, cold compressed payload, startup, memory and context recovery with actual browser traces. Keep download size small and make visual quality scale down gracefully. Document device/browser support and bottlenecks rather than promise numbers before testing.

## First playable acceptance (no feature creep)

1. Open a browser URL or local HTTP build and enter an original 3D test landscape.
2. Walk freely, look around and collide with terrain/solid boundaries. Ground and camera behavior are stable; mobile and desktop controls both work.
3. See a cohesive visual identity: land, sky, simple light, a handful of trees/rocks/landmarks, visible depth and original geometry rather than a bare cube demo.
4. After the small walk slice is validated, explore multiple distinct neighboring biome areas without a loading screen; chunk boundaries are seamless and objects do not disappear nearby.
5. Record a repeatable older-phone and desktop performance run, screenshots, browser logs and known limitations. No artificial claims of production support.

**After the first playable:** evaluate small-room multiplayer presence, shared walking, proximity voice/text and optional social props. Then prototype physical interactions and the shared-control car described in [gameplay.md](gameplay.md). Further activities remain subject to owner approval. Nothing involving real money, wallets, or economic mechanics is part of this phase.

## Definition of success

Opening the game feels effortless. Walking around is pleasant in itself. The world looks intentional, inviting and distinctly three-dimensional, with a coherent art identity, while staying light enough for reasonably modest hardware. It should make a player want to send a friend a URL and say, "Come walk around with me."
