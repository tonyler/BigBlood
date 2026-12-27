# World

One connected original landscape, starting in a central valley. Main Sunvale is the reference.

| Region | Landscape | Order |
|---|---|---|
| Golden meadows / valley | Rolling olive-green hills, gold grass, paths, scattered trees and landmarks | First |
| Woodland | Mixed dense green trees, streams, clearings, quieter paths | First expansion |
| Mediterranean coast | Warm pale rock, beaches, cliffs, blue/turquoise water | First expansion |
| Alpine highlands | Rocky slopes, snowfields, cool shadows, panoramic views and climbing | Later |
| Red-rock canyons | Terracotta cliffs, winding passages, sparse vegetation | Later |
| Enchanted woodland | Luminous mushrooms and subtle magical motifs | Later |

Exact geography, names, size and landmarks remain open. No arbitrary loading screens between adjoining regions. Same cartoon 3D style, distinct biome palettes. Use continuous seeded terrain, chunk streaming and measured visual budgets. Preserve playable collision and state independently from render culling. Add optional puzzle/climbing routes, vehicle paths, social venues and community plots when assigned.

## Shared world coordinates

Use metres with Three.js's Y-up convention: X/Z are the horizontal map, Y is height. Keep a fixed world origin and put Sunvale's initial region around it; do not reset global coordinates when new regions load. Use fixed-size chunk indices (floor division, including negative positions); chunk size is an implementation choice. Store objects as stable IDs with their world position and yaw/rotation rather than relative to the camera. Maintain the object index from placed objects, not a pre-drawn map of the entire world.

For ground placement, the player selects a point with the camera or cursor/touch ray, previews the object, and the server derives/validates ground height, allowed plot, footprint/clearance and orientation from authoritative world data. Optional grid snapping. Convert local model coordinates into world placement; never trust a client-selected Y value blindly. A nearby-object search can later use the indexed positions, but the first version requires an exact player-selected point.

See [graphics](graphics.md) for visual rules and [roadmap](docs/milestones.md) for sequencing.
