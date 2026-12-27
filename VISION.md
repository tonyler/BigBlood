# Big Blood — product vision

**A lightweight, real-time 3D open-world social sandbox for the browser, built around Blood/WebAssembly. Wander, climb, discover, play with objects and share silly adventures with friends in a beautiful stylized cartoon 3D world.**

The first playable, Sunvale, is live. [DEMO.md](DEMO.md) defines the implemented baseline and next verification priorities; [gameplay.md](gameplay.md) describes the retained future mechanics. This product vision is not an order to implement all of them at once. The owner and Director approve scope, sequence and assignments.

## The experience

Open a link on a laptop or phone and enter a welcoming, expansive landscape. Rolling hills, trails, forests, cliffs, rock formations, open beaches and water encourage spontaneous exploration. Walk toward a curious landmark, climb to a viewpoint, discover a puzzle with a friend, throw a rock into a pond, drive a ridiculous oversized vehicle together, or just hang out at a social space. The world does not constantly tell you what to do. Free exploration and company are the main experience; optional activities are opportunities rather than compulsory quests.

The game is **fully spatial 3D**: perspective, depth, real-time movement, collision and responsive first-person camera. Artistic textures and efficient rendering techniques can enhance the existing spatial landscape without converting the game to a static illustration. A modest realm can feel large through sightlines, paths, changing elevation, landmarks and seamless biome transitions.

## Visual identity

The owner retired low-poly as the visual direction on 27 December 2026. [graphics.md](graphics.md) is authoritative: redesign the main Sunvale demo's entire world in Three.js, with more detailed stylized cartoon 3D, expressive silhouettes, natural rolling terrain, deliberate vegetation and warm/cool lighting. **Main Sunvale is the sole game and art baseline. V2 Ink & Wash was concept art only, not a target to merge, match or develop.** No requirement for visibly faceted geometry or flat geometric assets. Keep the warm, playful atmosphere, not photorealistic military art, horror or random asset-store mixtures. Optimize mesh complexity, LOD, atlases, lighting and resolution while preserving the look.

- Open views alternate with intimate wooded paths, interesting crests and hidden alcoves. Distinct landmarks invite exploration without requiring quest markers.
- Characters: original upright bipedal anthropomorphic Chihuahua dogs, half adult human height, recognizable expressive ears and tails, round cartoon paws. See [characters.md](characters.md). The main demo has contextual first-person paws, not a finished visible full-body avatar.
- Preserve the original and appropriately licensed asset rule. No borrowed character artwork, maps, music, brand, or distinctive level designs.

## Camera, interactions and social play

First-person perspective for walking, object interaction and vehicles. Desktop keyboard/mouse plus mobile touch. Sunvale already has walk, sprint, jump, grounded collision, wading, reactive plants, rock and corn interaction; the main variant also has crouch, paws and ambient sound. Maintain comfortable movement, accessible controls and reduced-motion behavior.

The longer-term plans are retained:
- Physical items to pick up, carry, drop, throw, use and place; useful tools including walkie-talkie, flashlight, rope and binoculars.
- Optional original cooperative puzzles, climbing, ledge assistance, rope and shoulder stacking; challenge through physical cooperation rather than a compulsory campaign.
- Human-sized vehicles and small Chihuahua bodies make cooperation funny: two players share a manual car's controls; skilled solo driving uses position switching. Add other whimsical vehicles later.
- Chill with friends, proximity voice/text, karaoke, stage/Spaces, camp and arcade venues. Optional parkour, kart racing, arena FPS and survival-style mini-games are distinct activities, not a conversion of the open world into a combat game.
- Deferred creative building mode with personal plots and player-run venues; a possible in-game licensing/rental economy and long-term on-chain integration are future discussions, not active implementation. An open community MCP should let anyone send simple JSON descriptions of original assets using their own agent; our deterministic Three.js builder generates visuals and the server automatically validates and places them where permitted, without further AI or manual review. See [community MCP](docs/community-mcp.md). No blockchain, token or real-money system authorized now.

Detailed mechanics, candidate interfaces and scope distinctions are in [gameplay.md](gameplay.md).

## World and biomes

One connected open world. The initial Sunvale valley already provides hills, trees, paths, corn plots, lily ponds and distant scenery. Extend it to woodland and Mediterranean-inspired coast first, then alpine highlands, red-rock canyons and enchanted woodland. The six approved regional concepts are in [world.md](world.md). Distant mountains in the demo are scenery, not traversable alpine terrain yet. Gradually change terrain, foliage and lighting across transitions. Add regions after renderer, traversal and chunk boundaries are stable; scale is decided by experience and measured performance.

The world should feel alive even without activities: shifting foliage, water, sky, wildlife sounds, gentle original music, and the freedom to rest without timers or pressure.

## Browser-first, performance-first

- Runs directly from a URL on desktop and Android browsers. Static solo demo is live on GitHub Pages; no account or external backend required for it. Future multiplayer uses separate reviewed services. PWA may be considered later.
- Blood owns game logic only: authoritative world layout, movement, collision, items, and shared rules. Three.js is the selected single renderer for all redesigned graphics. Current deployed legacy runtime remains Blood/WASM + custom WebGL2 until the replacement passes review; Blender optional offline. Proximity voice uses host audio/RTC APIs and Blood-owned player state. No substitute JS game logic.
- Stream nearby terrain/props instead of drawing the full world. Use view/distance culling, chunk management, instancing/batching, LOD, optimized texture formats, quality tiers and adaptive resolution. Preserve original art identity across quality tiers.
- Target 30 sustained FPS on representative older Android and 60 on capable desktop. These are goals, not verified support: measure actual frames, compressed cold payload, startup, memory and context recovery. Historical V2 concept measurements do not establish main's performance; real older Android and sustained runs of the main demo remain unverified.

## Development priorities

First playable exists. Next: polish the main art baseline, harden and measure the actual demo, establish scalable world/streaming, then shared presence and cooperative activities in independently verified steps. See [milestones](docs/milestones.md). Do not build every planned system at once.

## Definition of success

Opening the game feels effortless. Exploring is fun on its own. The world looks intentional, inviting and distinctly three-dimensional, with a coherent cartoon indie-style art identity. Its physical interactions and goofy cooperation make players want to send a friend a URL and say, "Come walk around with me."
