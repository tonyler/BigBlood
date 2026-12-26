# Graphics — Big Blood

## Ownership and scope

**Lead: Graphics / Engine agent.** World & Art collaborates on original terrain, palettes and assets; Testing owns reproducible performance checks; Director approves scope and integration. This is the owner-approved environment art direction, refining the broad low-poly brief in [VISION.md](VISION.md). It does not set character design, combat, HUD, quests, narrative or multiplayer mechanics. Do not copy any reference game's characters, models, world map, UI or proprietary assets.

## Target look: painterly stylized real-time 3D

The owner supplied two environmental screenshots on 27 December 2026. Take the landscape qualities only, ignoring the characters and game UI:

- Wide undulating olive-green meadows, broad golden grasslands and softly curved paths.
- Dense-looking stands of dark green trees set against open grass; varied rounded, irregular canopies rather than identical geometric cones.
- Dramatic mountain silhouettes on the horizon, ivory or warm stone highlights and cool lavender-grey planes in shadow.
- A quiet muted blue sky, cream-white painterly clouds in broad strokes and a subtle blue-grey aerial perspective with distance.
- Visible near-camera grass blades gently bending in the wind; broad patches of warm/cool grass colors rather than a noisy, photorealistic texture.
- Strong depth: detailed foreground, middle-distance silhouettes and distant mountainous forms. The world should feel inviting, expansive and gently fantastical, like a landscape painting brought into real-time 3D.

**Not** exaggerated flat geometric low-poly, realism, muddy/dark fantasy, neon candy colors or asset-store random meshes. Geometry can be low polygon count while its shading and composition feel painterly. This is an original game; the screenshots are private references, not shipped assets or evidence of mobile performance.

## Visual references (study only)

These are aesthetic examples, not required dependencies, codebases, IP to reuse, or performance promises.

| Reference | Why it is relevant | What to study |
|---|---|---|
| [Europa (developer/publisher presskit)](https://press.futurefriendsgames.com/Europa-5b11cc08be044cc6b9f92bc7501c8268) | Closest overall mood: luminous stylized meadows, mountains, lakes and a peaceful landscape. | Broad colored forms, simple silhouettes, coherent lighting, vivid but restrained palette and large vistas. |
| [The Legend of Zelda: Breath of the Wild (Nintendo)](https://zelda.nintendo.com/features/) | Long views from rolling slopes, recognizable region shapes, forests and snow-covered mountains. | Environment composition, layered horizon, subdued warm/cool colors and grassy foreground. Not characters, puzzles, UI or specific geography. |
| [Eastshade (developer)](https://eastshade.com/eastshade-game/) | A tranquil first-person world whose landscapes are designed to feel like paintings. | The viewing experience: framed vistas, vegetation clustered in natural pockets, cozy paths, color harmony. Simplify the geometry and effects substantially. |
| [Caravan SandWitch (official store)](https://store.steampowered.com/app/1582650/Caravan_Sandwitch/) | Stylized warm, rocky Mediterranean-like terrain and wide open space. | Earthy dry-biome palette, readable rock formations and large landmarks; no sci-fi theme required. |
| [Ghost of Tsushima — developer GDC grass talk](https://gdcvault.com/play/1027214/) | Excellent illustration of large fields of wind-animated grass, with intentional rendering budgets. | Technical reference for field color, density, curved blades and LOD; not the visual realism target or an expectation of console-quality effects. |
| [Amiko Legends (Aurory)](https://amikolegends.com/) | Rich stylized foliage, lush turquoise streams, golden and green vegetation patches, forest shade and layered rocky terrain. | Coherent biome-specific plant palettes, chunked vegetation clumps and warm ground against cool shadows. Environment only; simplify foliage and water for mobile. |
| [Paper Sky (BRUTE FORCE)](https://store.steampowered.com/app/1617230/Paper_Sky/) | Expressive hand-painted-looking colors, warm stone, broad grass planes, graphic clouds and distinct region treatments. | Painterly materials and shadows, deliberately simplified shapes and broad color contrast. Strong reference for achieving visual character without photorealistic detail. |

Start with **the supplied landscapes + Europa and Paper Sky** for painterly composition and graphic materials; use **Amiko Legends** for vegetation layering and biome palette ideas. These are complementary environment references, not an instruction to copy art, characters or mechanics. None is a verified Big Blood browser performance benchmark. Do not simply average all the styles.

## Historical low-overhead MMO references (secondary)

These show how stylized 3D worlds could reach broad audiences even on modest older PCs. They are **not** our preferred painterly visual target, and native or plug-in-era benchmarks do not prove present-day WebGL performance.

- **[Wizard101 (KingsIsle)](https://store.steampowered.com/app/799960/Wizard101/)** (2008): colorful fantasy districts and differentiated worlds with recognizable silhouettes, modest material complexity and small social spaces. The publisher's current PC requirements allow integrated graphics; the [official listing](https://store.steampowered.com/app/799960/Wizard101/) notes that Steam moved to full upfront installation in 2024 while its independent client still used on-demand downloading at the time. Lesson: strong themed regions, landmarks and readable props; don't copy the art, layout or assume current browser support.
- **[Disney's Toontown Online (original developer overview)](https://joeshochet.com/toontown-online/)** (2003–2013): stylized 3D social world, oversized readable shapes and colorful town hubs. Its engine [Panda3D](https://docs.panda3d.org/1.10/cpp/introduction/index) combined compiled C++ with Python. The [original developer postmortem](https://www.gamedeveloper.com/business/postmortem-disney-online-s-toontown) reported a sub-30 MB compressed client and staged download allowing play after the initial few MB; social hubs and quick group formation were design strengths. Lesson for Big Blood: prioritize initial playable area, defer downloads for distant regions, create recognizable lightweight meeting places and eventually support effortless friend joining. Historical measurements are not a budget for our larger modern WebGL world. Do not fetch or port original game assets or reverse-engineered proprietary code.
- **[Cartoon Network Universe: FusionFall (2009 launch statement)](https://animesuperhero.com/pr-cartoon-network-launches-first-aaa-browser-based-mmog-for-kids/)** (2009–2013): cel/anime-inspired 3D, saturated color, geographically varied shared spaces and large silhouettes. Played through the old native Unity Web Player plug-in, not modern standards-based WebGL. [First-hand Unite 2008 conference notes](https://tirania.org/blog/archive/2008/Oct.html) from Miguel de Icaza describe Joachim Ante's technical talk: a 16-by-16 world grid, chunks brought in or released near boundaries, mesh/animation compression reducing the package from roughly 2 GB to 300 MB. Lesson: real historical precedent for location-based world streaming and staged delivery; maintain a deterministic chunk layout, prefetch adjacent visible paths, bound resident resources and avoid boundary stalls. Not permission to import Unity or copy its distinctive maps and characters.

**Practical takeaway:** use the cost discipline and social-space readability of these older worlds, not their dated low-polygon visual presentation. Preserve the chosen painterly landscape direction and Blood/WebAssembly + WebGL2 architecture. The first prototype remains walking-only; large persistent MMO rooms and activities are deferred until the owner decides.

## Implementation for a lightweight browser

Blood/WebAssembly owns the world and renderer orchestration. WebGL2 is the initial GPU target; browser host adapter stays thin; no Three.js as a production dependency. Prefer simple forward shading, one directional sun, broad ambient fill, vertex colors and small gradients. Add painterly color ramps and separated shadow colors instead of expensive PBR, volumetric clouds, screen-space reflections or real-time global illumination.

### Terrain and mountains
- Generate stable seeded terrain chunks with a continuous height/macro-color field. Moderate mesh detail near the player, coarser distances; horizon silhouettes can be simplified 3D or distant backdrop meshes. Keep cliffs, snow lines, shadows and rocky surfaces as broad shapes via elevation, slope and low-frequency noise, never random per-triangle color everywhere.
- Preserve silhouettes and consistent lighting as chunks change; no visible cracks, popping or mountains that vanish abruptly. Blend distant colors toward a cool atmospheric palette. Include recognizable original landmarks.
- Trees use a small number of original trunk/canopy archetypes, with seeded rotation, scale and coherent color variation; instanced geometry and simpler distant silhouettes or impostors. Separate canopy shadows from per-leaf expensive shadows.

### Grass, wind and sky
- For close grass use instanced tapered blades or small solid tufts: a few triangles each, base-to-tip color gradient, palette variation by clump, vertex-shader bend driven by time/position and simple wind. Keep roots anchored. Avoid entity/CPU updates for every blade.
- Middle distance: fewer and cheaper blades, gradual density reduction and simpler shadows. Far distance: painted-looking terrain color and noise representing fields with no individual blades. Avoid alpha overdraw, flicker, shimmering and hard grass rings. Reduce density/radius first when GPU budget is exceeded.
- [SimonDev Quick_Grass](https://github.com/simondevyoutube/Quick_Grass) is an MIT-licensed browser grass technical example based on the GDC talk; inspect concepts and license, translate only useful algorithmic ideas into our Blood + WebGL2 path, not its JS framework.
- [Sucker Punch developer wind/VFX explanation](https://blog.playstation.com/2021/01/12/how-stunning-visual-effects-bring-ghost-of-tsushima-to-life/) discusses coherent wind and visual cues. Start much cheaper with shader-driven noise/gusts. Simple painted sky/cloud layers or procedural flat silhouettes, no ray-marched volumetrics.

### Performance contract
- Keep the art direction consistent across low/mobile and desktop quality. Lower render resolution, grass density and reach, tree LOD, shadow distance/resolution and optional effects before deleting landmark silhouettes or changing the palette.
- Start with one authored meadow-to-ridge test scene; do not extend every biome or add gameplay until there is an actual browser render.
- Evaluate a reproducible 5-minute walk route plus downhill/uphill vista camera sweeps on desktop and a representative older Android device. Record p50/p95 frame time, draw calls, triangle counts, memory (CPU/WASM and GPU if available), compressed cold-load size and startup; report measured devices and resolution. Initial goals: p95 <=33.3ms on older supported phone, 16.7ms on capable desktop. These are targets, not verified claims.
- For each visual feature admit a measurable cost budget; verify on/off with identical camera, resolution and scene. Prioritize landscape silhouette, color coherence and nearby foliage movement if trade-offs are required.

## First Graphics deliverable

Show an actual running first-person 3D browser scene of a rolling meadow with a path, grouped trees, distinctive distant mountains, stylized sky and a modest wind-animated grass foreground. Include desktop and mobile captures of the same view at appropriate quality tiers plus measurements. Scene should feel beautiful without characters or UI. Director decides whether to approve art before additional biomes or more expensive effects are attempted.

Do not upload the owner's reference screenshots or reuse third-party artwork in this public repository. All shipped meshes, shaders, colors and textures must be original or individually license-reviewed.
