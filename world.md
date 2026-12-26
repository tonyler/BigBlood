# World — Big Blood

Owner-approved world direction, 27 December 2026.

The game takes place in one connected original landscape with a central valley that links multiple distinct biomes. The first playable is still free walking and exploration, not quests, crafting, combat, economy or a full multiplayer game.

## Approved landscape roster

| Region | Landscape and mood | Phase |
|---|---|---|
| Golden meadows / central valley | Rolling olive-green hills, gold grass, paths, scattered trees and a distant landmark. The welcoming starting region. | 1 |
| Woodland | Mixed dense green trees, streams, clearings, shafts of color and quieter paths. | 1 |
| Mediterranean-inspired coast | Warm pale rock, beaches, coastal cliffs and calm blue/turquoise water. | 1 |
| Alpine highlands | Rising rocky slopes and snowfields, cool/lavender shadows, panoramic view down onto the rest of the world. | Later |
| Red-rock canyons | Warm terracotta and red rock formations, winding passages, expansive cliffs, sparse vegetation. | Later |
| Enchanted woodland | An unusual deeper region with luminous mushrooms, atmospheric forest silhouettes and subtle, inexpensive magical light motifs. | Later |

The exact geography, names, map size and placement of landmarks remain open. No loading screen between adjoining regions in the intended world. Do not mix six disconnected art styles: the entire landscape follows the same painterly 3D environmental language in [graphics.md](graphics.md), with distinct biome palettes and shapes.

## First playable staging

1. Prove a modest meadow slice, location/camera movement and stable browser renderer.
2. Add woodland and coast as adjacent, reachable landscape regions. Paths and elevations steer gently, without quest markers or forced routes.
3. Test streaming boundaries, consistent scales and color blending on desktop and a representative older Android device.
4. Only after the Director accepts the performance/visual proof expand toward the other three biomes.

Use deterministic world seeds and continuous terrain/biome fields; maintain nearby geometry/interaction state, cull and simplify distance, and avoid dense props where they cannot be seen. Preserve the illusion of a large world with silhouettes and atmosphere rather than large map downloads. No promise of a fixed acreage or FPS before measurement.

Lead: World / environment-art, with Graphics/Engine responsible for rendering/streaming, Character/Interface for locomotion integration and Testing for profiling and traversal checks. Director coordinates assignments. See [VISION.md](VISION.md), [graphics.md](graphics.md), and [milestones](docs/milestones.md).
