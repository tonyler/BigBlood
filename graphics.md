# Graphics — Big Blood

## Ownership and scope

**Lead: Graphics / Engine agent.** World & Art collaborates on original terrain, palettes and assets; Testing owns reproducible performance checks; Director approves scope and integration. Owner decision, 27 December 2026: the initial live demo has evolved away from the original visual brief. The new direction is **hand-drawn/illustrated, painterly real-time 3D**, not a low-poly look. This is the single visual target; efficiency is a renderer requirement, not an instruction to make models visibly faceted. Do not copy reference-game assets, characters, geography, UI or proprietary material. See [characters.md](characters.md) for the approved round Chihuahua character style.

## Current reference: Sunvale

- [Current main demo](https://tonyler.github.io/BigBlood/) — a stylized 3D valley with rolling terrain, branching trees, golden meadow, ponds, winding path, corn fields, grass reacting to the player, and cartoon paws/held objects. It contains some earlier geometric artwork; that is the shipped baseline, not a continuing low-poly art mandate.
- [Ink & Wash variant](https://tonyler.github.io/BigBlood/v2/) — illustrated sky/horizon, textured ground/timber/water and hand-drawn camera-facing vegetation/rocks/items, projected within the same spatial Blood world. The mountains in the panorama are a background, not traversable geometry. Some strokes repeat/stretch and card silhouettes can look flat close up.
- Repository captures: [illustrated hill](docs/sunvale/ink-hill.png), [pond](docs/sunvale/ink-pond.png), [hand-drawn item interaction](docs/sunvale/ink-basket.png), [main meadow trail](docs/sunvale/trail.png). Captures are historical evidence of the iterations, not a claim that every shown asset exactly matches today's build.

![Ink & Wash landscape](docs/sunvale/ink-hill.png)

The future art should keep the painterly richness and natural atmosphere of these experiments, with the current expressive cartoon character/interaction language. Neither variant is an instruction to clone its technical approach for every future asset. Aim to converge on one visual identity after the owner reviews comparative captures.

## Target art language

- **Richly illustrated forms:** soft shapes, intentional brush/ink treatment, restrained expressive lines, organic silhouettes and painted surfaces. Use higher detail where it contributes to an inviting image. Meshes, hand-painted textures, illustrations, billboards and distant scenery can coexist when they look coherent; no blanket rule requiring one asset technique.
- **Land:** undulating olive-green meadows, wide golden grasslands, softly curving paths, red poppies and other original accents. Natural patches and drifts rather than uniform grass density. Make nearby surfaces readable when walking in first person.
- **Trees:** clusters of varied irregular broad crowns, distinct trunks and dark-green shadows, avoiding repeated obvious cones or cutout edges. Give the player real collision where a tree/rock is meant to be solid, regardless of render representation.
- **Distance:** dramatic ivory/warm stone mountains with cool lavender-grey shadows, muted blue sky and cream-white painterly clouds; foreground/middle distance/backdrop depth and aerial perspective. Keep the world expansive without misrepresenting an unreachable backdrop as climbable.
- **Water:** quiet turquoise ponds and coast, painterly shoreline, ripples, lilies, restrained reflections. Simplify reflection passes or distant water detail on mobile while preserving color and readability.
- **Props and characters:** original chunky rounded expressive shapes and cartoon-friendly color. Props that are picked up or operated must read clearly from relevant viewpoints, fit actual geometry and feel natural beside the dog paws. Future cozy buildings and whimsical vehicles inherit the same illustrated treatment and believable human scale.

Avoid conspicuously faceted geometric art, hyperrealism, neon candy palettes, gritty horror, inconsistent materials and unrelated visual styles. Do not sacrifice quality for triangle count alone or introduce costly detail without profiling.

## References and asset policy

The owner's supplied environmental reference images remain private; the repository screenshots and the written target above are the shareable guides. Previous external references are study-only: [Paper Sky](https://store.steampowered.com/app/1617230/Paper_Sky/) for brush-like surface treatment, [Amiko Legends](https://amikolegends.com/) for vegetation/biome palettes, [Europa](https://press.futurefriendsgames.com/Europa-5b11cc08be044cc6b9f92bc7501c8268), [Zelda](https://zelda.nintendo.com/features/), [Eastshade](https://eastshade.com/eastshade-game/) and [Caravan SandWitch](https://store.steampowered.com/app/1582650/Caravan_Sandwitch/) for isolated composition, lighting and regional color principles only. Do not average these styles or use them as competing targets. Sunvale and the owner's written direction take precedence.

The future [open community MCP](docs/community-mcp.md) will allow anyone to create and submit compatible original assets through an open, validated workflow. Provide reference assets, clear style and performance budgets, preview and review for accepted contributions, and authorized placement. All new assets must be original or individually license-reviewed, including AI-generated art, texture atlases, meshes, sound recordings and fonts. Keep credits and source records. Do not publish private references.

## Renderer and asset workflow

Blood/WebAssembly owns non-graphic game logic. The shipping renderer is custom WebGL2 + shaders and a browser adapter. Three.js and Blender are approved for graphics/asset creation; they are not current required dependencies. Bloodshot is an optional offline asset tool. Do not change the renderer simply to enforce a style label. Measure a representative scene before proposing a renderer replacement; preserve the Blood simulation contract.

Current V2 uses authored texture atlases and camera-facing illustrated cards for scenery/items; `art.py` and `items.py` build visual assets offline, `paper.py` stamps V2. Main uses meshes and shader-driven surfaces, `walk/paw.blood` supplies paw shapes/poses. See [Sunvale notes](docs/sunvale/README.md) and [renderer brief](docs/renderer.md).

### Terrain, vegetation and lighting
- Continuous deterministic terrain with coherent height and macro-color; retain current close geometry and collision agreement. Use fewer triangles at distance, but prioritize natural contours and visible quality; distant painted scenery is allowed when genuinely unreachable. Preserve seeds, silhouettes and continuity as chunks stream.
- Original trunk/canopy archetypes, varied scale and rotations; use instancing, batching, cutout/mesh LOD where visually appropriate. No visible card flips, severe shimmer, obvious texture tiling or hard popping near the walker. Keep ground shadows coherent.
- For grass, near-field readable tapered blades/tufts and painted details, anchored roots and coherent wind. Middle distance reduce density and simplify; far distance use the terrain surface. Simulate only nearby interactive plant springs; cheap shader animation elsewhere. Use alpha test and draw budgets to reduce overdraw. [GDC grass talk](https://gdcvault.com/play/1027214/) and [Quick_Grass](https://github.com/simondevyoutube/Quick_Grass) are technical references, not engine dependencies; [wind/VFX explanation](https://blog.playstation.com/2021/01/12/how-stunning-visual-effects-bring-ghost-of-tsushima-to-life/) informs atmospheric cues.
- Prefer efficient light/shadow and painted color separation; reflection, shadow and post-processing passes are optional cost decisions. Use texture atlases/compression and mipmaps, avoid large wasteful textures, unnecessary material changes and expensive transparency. Do not force flat vertex colors if a lightweight painted texture better matches the target.

### Performance contract
- Keep the art identity consistent across quality tiers: first adjust resolution, shadow/reflection budget, grass density/reach, texture mip levels and distant LOD rather than deleting landmarks or changing the palette.
- Before scaling the map, use a repeatable 5-minute route through Sunvale and camera sweeps on desktop and a representative older Android device. Record p50/p95 frame time, draw calls, triangle/instance counts, memory (CPU/WASM and GPU if available), compressed cold-load size, startup, quality, resolution, device and browser. Target p95 ≤33.3ms on modest supported phones and ≤16.7ms on capable desktop.
- Earlier short V2 desktop captures averaged 40 FPS after reducing its render cap; real Android and sustained desktop performance remain unverified. Do not equate small WASM with low GPU cost.
- Test new features against identical camera, resolution and scene. Preserve asset quality where players actually see it; use measured budgets before increasing distant detail.

## Next graphics deliverable

Show side-by-side captures and measured profiles of the existing main and V2 routes (same positions where possible). Define a coherent illustrated art baseline against the owner's direction, fix inconsistent close-up foliage/stone/water/props as assigned, preserve interaction cues and the approved paws, and protect mobile controls. Do not expand all biomes or add complex effects before the current scene meets agreed visual/performance gates. Director sequences further region, vehicle and mini-game art with the relevant feature owners.
