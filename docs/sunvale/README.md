# Sunvale v1 — original Blood implementation and evidence

> **Historical.** V3 in JavaScript + Three.js is now the main BigBlood at https://tonyler.github.io/BigBlood/ ([source](../../v3/README.md)). The Blood version described here is played at https://tonyler.github.io/BigBlood/v1/. Below, "main" means this original version.

Current baseline audited at [4d72127](https://github.com/tonyler/BigBlood/commit/4d7212716b21f40b960388c39c36e5d3efbfea3e), 27 December 2026. [Pages run 17](https://github.com/tonyler/BigBlood/actions/runs/52114928241) succeeded. **At that commit, main Sunvale (`site/`) was the sole active playable game and visual baseline. V2 was concept art only, not a second playable product to develop, merge or maintain for parity.** See [DEMO.md](../../DEMO.md) for active scope and [graphics.md](../../graphics.md) for main's updated cartoon 3D direction.

## Play / build

- [Original Sunvale](https://tonyler.github.io/BigBlood/v1/) — Valley 05 / Undergrowth, current full demo presentation.
- [Sunvale II: Ink & Wash](https://tonyler.github.io/BigBlood/v2/) — archived visual concept only.
- From the repository root, serve the committed build with `python3 -m http.server 8000`, then visit http://localhost:8000/site/v1/ (main). Historical V2 concept remains at http://localhost:8000/site/v2/. Alternatively `python3 standalone.py > Sunvale.html` packages the **main only**, including its audio assets, for a WebGL2-capable browser. No external runtime asset service or backend needed for either route.

Use the [verified Blood 0.0.23 archive](../toolchain.md), its adjacent std-store, Clang and wasm-ld on PATH. The original build used Linux x86_64 with Clang and LLD 23.1.8. Run `sh build.sh`; fetch locked packages, initialize/check/lint/test, build frozen WASM, stamp main and V2. Commit updated deployable outputs alongside source changes; don't hand-edit the WASM. `art.py` and `items.py` (Pillow) generate illustrated assets offline when the art changes; `paper.py` stamps V2 and `stamp.py` stamps main. In GitHub Pages settings use GitHub Actions; pushes changing `site/**` or the workflow trigger Publish Sunvale. Test nested paths and main after deployment. Preserve the existing concept assets/route without requiring V2 feature parity.

## Implemented systems

Blood builds terrain, ridges, branches, ground shadows, grass and flower patches; camera follows rendered terrain triangles at a fixed 60 Hz simulation step. Blood filters instances by distance/view, thins far grass and removes distant forks. Main uses WebGL2 meshes, GLSL surface lighting, grass wind, silhouette ink and a nearby mirrored pond pass. The original renderer remains deployed at this baseline; no Three.js runtime here. The owner has since selected a full JavaScript + Three.js redesign, documented in [renderer plan](../renderer.md). Keep this page as evidence of the current demo, not a requirement to keep legacy graphics code. V2 uses illustrated camera-facing plant/rock/lily/item cards, painted ground/timber/water and panoramic sky/horizon with WebGL2 projection. Some cards and strokes repeat or stretch up close; distant V2 mountains are not walkable geometry.

The meadow is bounded to 108 × 108 metres. Follow the path toward two corn plots or down toward a shallow lily pond; the other pool lies southeast and second plot southwest. Terrain and solid tree trunks, boulders, fence rails/posts and logs block motion. Rounded collision footprints permit sliding and landing on surfaces; decorative roots, branches and loose chips are excluded. Uneven stone tops can differ from their collision surface. Stalks, ears, grass and bushes have damped springs near the player. Shallow-water buoyancy, drag, expanding contact rings and mirrored scene are implemented, not swimming or farming systems.

[Starting hill](start.png) · [Pond](pond.png) · [Cornfield](corn.png) · [Main trail](trail.png) · [Illustrated hill](ink-hill.png) · [Illustrated pond](ink-pond.png)

### Object interaction (main)

Four small rocks and four ears of corn lie along the first bend of the path near a basket/cairn. Rules live in `walk/item.blood`. Reach is 1.5 m from the eye. Basket takes three ears of corn and cairn three rocks; no further puzzle or quest triggers yet. Charged throws leave at 3–9 m/s. Corn floats, rocks sink, losing focus drops the held item. Items can pass below solids that are open beneath them. Main uses 3D meshes/gripped paw pose, V2 uses illustrated item cards.

[Illustrated basket](ink-basket.png)

| Action | Desktop | Touch |
| --- | --- | --- |
| Move/look | WASD, click mouse look / Esc release or drag | Drag left 45% to move / right to look |
| Sprint / jump | Hold Shift / Space | Sprint / Jump |
| Crouch (main only) | Hold C | Hold Crouch |
| Pick up, put in, take back | E | Pick up / Put in |
| Throw | Hold left click, release | Hold Throw, release |
| Eat corn (three bites) | F or right click | Eat |
| Drop / cancel throw | Q | Drop |
| Game sound (main only) | M | Sound button |

### Main presentation

Round puffy cartoon paws, three cream toes and smooth arm without claws. Empty-handed ordinary walking hides them. Right paw while holding an item, both while sprinting/crouching; crouch lowers the camera and stops at larger ledges, with collision sliding. Reduced-motion mode dampens animation; mobile layout keeps paws clear of controls. Shapes, poses and tests live in `walk/paw.blood`; drawing uses `site/paw.vert` and `site/paw.frag`.

`site/sound.js` plays surface footsteps, jump/landing, item cues, birds/leaves/pond ambience and original quiet piano phrases with silent gaps. The mute setting is persistent; audio starts after a user gesture. See [sound credits](../../site/audio/CREDITS.md). Receiver-side proximity voice mixing/ducking helpers are present, but no actual microphones, multiplayer connections or live voice chat exist. V2 does not currently load main audio, crouch or paw rendering.

## Historical measurements and current gaps

OpenBot reported a short V2 desktop run on Linux with Radeon RX 9060 XT and 1920 × 995 viewport: sprint from spawn toward the oak for three seconds (yaw -1.054, pitch -0.07), collision stopped walker at (-6.205, -4.804); 120 intervals averaged 40 FPS after reducing render cap to 1.78 million pixels and simplifying surface work. Turn toward pond and sprint another 1.19 seconds: 48 intervals averaged 40 FPS, no WebGL errors reported. These are archived concept-art measurements, not main release performance evidence. No physical older Android, sustained performance, real public cold network or GPU memory measurement established here. Earlier 60 FPS goal is not verified for today's release.

Current audited tracked WASM is 140,298 bytes. Historical V2 concept PNG textures alone total 8,851,435 bytes on disk; main static files excluding V2 and credits total 692,255 bytes. These are repository file sizes, not actual transfer or memory measurements; browser caching, compression and decode costs differ. Measure real main load size and optimize images/overdraw/geometry/optional reflections without reverting the art direction; do not prioritize V2 optimization.

Source contains deterministic tests for movement, terrain, collisions, foliage, crouch, items and paw behavior. Agents must rerun the real compiler/test/build and browser gates when changing code; do not claim new runtime test results from docs inspection or successful deployment alone. 
