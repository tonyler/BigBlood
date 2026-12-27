# Graphics — Big Blood

## Ownership and scope

**Lead: Graphics / Engine agent.** World & Art collaborates on original terrain, palettes and assets; Testing owns reproducible performance checks; Director approves scope and integration. Owner decision, 27 December 2026: the initial live demo has evolved away from the original visual brief. **The main Sunvale demo is the sole active visual and development baseline:** stylized, playful cartoon indie-style real-time 3D with natural landscapes, rich color, expressive rounded forms and readable materials. Low-poly is not the aesthetic target. V2 Ink & Wash was concept art only; do not merge its hand-drawn treatment into main, further develop V2 or pursue feature/style parity. Efficiency is a renderer requirement, not an instruction to make models visibly faceted. Do not copy reference-game assets, characters, geography, UI or proprietary material. See [characters.md](characters.md) for the approved round Chihuahua character style.

## Primary reference: main Sunvale

- [Current main demo](https://tonyler.github.io/BigBlood/) — a stylized 3D valley with rolling terrain, branching trees, golden meadow, ponds, winding path, corn fields, grass reacting to the player, and cartoon paws/held objects. It contains some earlier geometric artwork; that is the shipped baseline, not a continuing low-poly art mandate.
- [Ink & Wash / V2](https://tonyler.github.io/BigBlood/v2/) — archived visual concept experiment only. Its painted textures and camera-facing cutouts are not the current art brief, production renderer or a required technique.
- Primary repository captures: [main meadow trail](docs/sunvale/trail.png), [starting hill](docs/sunvale/start.png), [pond](docs/sunvale/pond.png), [cornfield](docs/sunvale/corn.png). Historical screenshots show actual iterations, not necessarily every latest asset.

![Main Sunvale landscape](docs/sunvale/trail.png)

Polish and extend the existing main demo's expressive cartoon look, landscape composition, color, vegetation and tactile interaction. Do not use the historical V2 as a comparative target or a path to converge toward. Redesign every visual element in Three.js, including terrain, plants, buildings, water, sky, items and character models. Aim for more detailed and polished original cartoon art, while remaining browser-friendly. Main is not required to remain visually faceted.

## Target art language

- **Stylized 3D forms:** soft organic shapes, expressive silhouettes, cohesive surface color/shading and intentional detail. Use higher detail where it contributes to an inviting image. Real 3D models and materials define the main demo; optimized textures, LODs, impostors and distant scenery are implementation options when consistent with main's look, not a mandate to use hand-drawn concept-art cutouts.
- **Land:** undulating olive-green meadows, wide golden grasslands, softly curving paths, red poppies and other original accents. Natural patches and drifts rather than uniform grass density. Make nearby surfaces readable when walking in first person.
- **Trees:** clusters of varied irregular broad crowns, distinct trunks and dark-green shadows, avoiding repeated obvious cones or cutout edges. Give the player real collision where a tree/rock is meant to be solid, regardless of render representation.
- **Distance:** dramatic ivory/warm stone mountains with cool lavender-grey shadows, muted blue sky and cream-white painterly clouds; foreground/middle distance/backdrop depth and aerial perspective. Keep the world expansive without misrepresenting an unreachable backdrop as climbable.
- **Water:** quiet turquoise ponds and coast, painterly shoreline, ripples, lilies, restrained reflections. Simplify reflection passes or distant water detail on mobile while preserving color and readability.
- **Props and characters:** original chunky rounded expressive shapes and cartoon-friendly color. Props that are picked up or operated must read clearly from relevant viewpoints, fit actual geometry and feel natural beside the dog paws. Future cozy buildings and whimsical vehicles inherit the same stylized cartoon treatment and believable human scale.

Avoid conspicuously faceted geometric art, hyperrealism, neon candy palettes, gritty horror, inconsistent materials and unrelated visual styles. Do not sacrifice quality for triangle count alone or introduce costly detail without profiling.

## References and asset policy

The owner's supplied environmental reference images remain private; the repository screenshots and the written target above are the shareable guides. Previous external references are study-only: [Paper Sky](https://store.steampowered.com/app/1617230/Paper_Sky/) for brush-like surface treatment, [Amiko Legends](https://amikolegends.com/) for vegetation/biome palettes, [Europa](https://press.futurefriendsgames.com/Europa-5b11cc08be044cc6b9f92bc7501c8268), [Zelda](https://zelda.nintendo.com/features/), [Eastshade](https://eastshade.com/eastshade-game/) and [Caravan SandWitch](https://store.steampowered.com/app/1582650/Caravan_Sandwitch/) for isolated composition, lighting and regional color principles only. Do not average these styles or use them as competing targets. Main Sunvale and the owner's written direction take precedence. V2's concept art is not a target.

The future [open community MCP](docs/community-mcp.md) will allow anyone to describe original objects as simple JSON. Three.js constructs the visuals from allowed shapes/materials, and valid submissions are placed automatically. Provide public examples, style-aligned material options and automatic performance/placement validation, not a human review queue. All new assets must be original or individually license-reviewed, including AI-generated art, texture atlases, meshes, sound recordings and fonts. Keep credits and source records. Do not publish private references.

## Renderer and asset workflow

**Three.js is the required single graphics renderer for the redesign.** Use it for all visual geometry, materials, lights, shadows, animation presentation, terrain, water and visual effects. Blender and Bloodshot may be evaluated for offline art. Blood/WebAssembly owns non-graphic rules, movement, collision shapes and authoritative game state, not graphics. The shipping main still uses the legacy WebGL2 renderer; keep it playable until the replacement passes quality/performance review. No permanent dual-renderer arrangement.

Main uses meshes and shader-driven surfaces, `walk/paw.blood` supplies paw shapes/poses. V2 uses authored atlases and camera-facing cards; its offline scripts and release stamp are historical experimentation, not a production workload. See [Sunvale notes](docs/sunvale/README.md) and [renderer brief](docs/renderer.md).

### Terrain, vegetation and lighting
- Continuous deterministic terrain with coherent height and macro-color; retain current close geometry and collision agreement. Use fewer triangles at distance, but prioritize natural contours and visible quality; distant painted scenery is allowed when genuinely unreachable. Preserve seeds, silhouettes and continuity as chunks stream.
- Original trunk/canopy archetypes, varied scale and rotations; use instancing, batching, cutout/mesh LOD where visually appropriate. No visible card flips, severe shimmer, obvious texture tiling or hard popping near the walker. Keep ground shadows coherent.
- For grass, near-field readable tapered blades/tufts and painted details, anchored roots and coherent wind. Middle distance reduce density and simplify; far distance use the terrain surface. Simulate only nearby interactive plant springs; cheap shader animation elsewhere. Use alpha test and draw budgets to reduce overdraw. [GDC grass talk](https://gdcvault.com/play/1027214/) and [Quick_Grass](https://github.com/simondevyoutube/Quick_Grass) are technical references, not engine dependencies; [wind/VFX explanation](https://blog.playstation.com/2021/01/12/how-stunning-visual-effects-bring-ghost-of-tsushima-to-life/) informs atmospheric cues.
- Prefer efficient light/shadow and painted color separation; reflection, shadow and post-processing passes are optional cost decisions. Use texture atlases/compression and mipmaps, avoid large wasteful textures, unnecessary material changes and expensive transparency. Do not force flat vertex colors if a lightweight painted texture better matches the target.

### Performance contract
- Keep the art identity consistent across quality tiers: first adjust resolution, shadow/reflection budget, grass density/reach, texture mip levels and distant LOD rather than deleting landmarks or changing the palette.
- Before scaling the map, use a repeatable 5-minute route through Sunvale and camera sweeps on desktop and a representative older Android device. Record p50/p95 frame time, draw calls, triangle/instance counts, memory (CPU/WASM and GPU if available), compressed cold-load size, startup, quality, resolution, device and browser. Target p95 ≤33.3ms on modest supported phones and ≤16.7ms on capable desktop.
- Earlier short V2 desktop captures are concept-only measurements, not main's performance baseline; real Android and sustained desktop performance of main remain unverified. Do not equate small WASM with low GPU cost.
- Test new features against identical camera, resolution and scene. Preserve asset quality where players actually see it; use measured budgets before increasing distant detail.

## Next graphics deliverable

Show the redesigned Three.js scene against actual main Sunvale captures and measured desktop/mobile profiles. Rebuild terrain, foliage, stone, water, props and character presentation coherently with richer cartoon detail; preserve interaction cues and the approved paws, and protect mobile controls. Do not spend tasks or tokens implementing, profiling or merging V2. Compare equal scene, viewport and resolution against the existing main. Three.js does not automatically improve quality or make the game prohibitively heavy: geometry, fill, materials, shadow/reflection passes and asset transfer must be measured. Do not expand all biomes or add complex effects before the current scene meets agreed visual/performance gates. Director sequences further region, vehicle and mini-game art with the relevant feature owners.
