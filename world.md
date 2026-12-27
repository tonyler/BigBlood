# World — Big Blood

Owner-approved world direction, 27 December 2026.

The game takes place in one connected original landscape with a central valley that links multiple distinct biomes. The first playable Sunvale is live: a bounded 108 × 108 m valley with hills, a winding path, mixed trees, logs, two shallow lily ponds and two corn plots, with rocks and corn to interact with. It is not yet a seamless multi-biome world. The larger region roster and optional cooperative activities remain planned.

## Approved landscape roster

| Region | Landscape and mood | Planned phase |
|---|---|---|
| Golden meadows / central valley | Rolling olive-green hills, gold grass, paths, scattered trees and a distant landmark. The welcoming starting region. | 1 |
| Woodland | Mixed dense green trees, streams, clearings, shafts of color and quieter paths. | 1 |
| Mediterranean-inspired coast | Warm pale rock, beaches, coastal cliffs and calm blue/turquoise water. | 1 |
| Alpine highlands | Rising rocky slopes and snowfields, cool/lavender shadows, panoramic view down onto the rest of the world. | Later |
| Red-rock canyons | Warm terracotta and red rock formations, winding passages, expansive cliffs, sparse vegetation. | Later |
| Enchanted woodland | An unusual deeper region with luminous mushrooms, atmospheric forest silhouettes and subtle, inexpensive magical light motifs. | Later |

The exact geography, names, map size and placement of landmarks remain open. No loading screen between adjoining regions in the intended world. Do not mix six disconnected art styles: the entire landscape follows the same richly illustrated, painterly 3D environmental language in [graphics.md](graphics.md), with distinct biome palettes and shapes.

## Staging from the released valley

1. Keep Sunvale as a reproducible visual and traversal baseline. Test actual current scenery collision, items, water, vegetation and mobile performance before scaling.
2. Add woodland and coast as adjacent, reachable regions after chunk/streaming work. Paths and elevation steer gently without quest markers or forced routes. Distant illustrated peaks in Sunvale do not count as a walkable alpine biome.
3. Test streaming boundaries, consistent scale, collision and painterly color blending on desktop and a representative older Android device.
4. After the Director accepts performance/visual proof, expand toward the other three biomes. Introduce optional climbing routes, puzzles, resting/social spaces, vehicle routes and mini-game venues when their gameplay gates are assigned, rather than forcing activities into the landscape.

Use deterministic world seeds and continuous terrain/biome fields; maintain nearby geometry/interaction state, cull and simplify distance, and avoid dense props where they cannot be seen. Preserve the illusion of a large world with silhouettes and atmosphere rather than large map downloads. No promise of a fixed acreage or FPS before measurement.

Lead: World / environment-art, with Graphics/Engine responsible for rendering/streaming, Character/Interface for locomotion integration and Testing for profiling and traversal checks. The longer-term [open community MCP](docs/community-mcp.md) will support adding validated original assets and authorized scene/plot placement, without allowing unrelated art styles or uncontrolled writes to the shared world. Director coordinates assignments. See [VISION.md](VISION.md), [graphics.md](graphics.md), and [milestones](docs/milestones.md).
