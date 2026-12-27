# Sunvale

From the repository root, serve the committed build with `python3 -m http.server 8000` and visit http://localhost:8000/site/. Alternatively run `python3 standalone.py > Sunvale.html` and open that file in a WebGL2 browser. No external runtime assets.

Walk with WASD, hold Shift to sprint, tap Space to jump, click for mouse look and press Escape to release. Drag if pointer lock is unavailable. On touchscreens, drag from the left 45% to move and the right to look. Lift to stop. Hold Sprint or tap Jump on touchscreens. The meadow is bounded to 108 × 108 metres. Tree trunks, boulders, fence rails, posts and logs are solid. Approach the gate or jump over low obstacles.

## Rebuild

Use the [verified Blood 0.0.23 archive](../toolchain.md), its adjacent std-store, Clang and wasm-ld on PATH. We used Linux x86_64 with Clang and LLD 23.1.8. Run `sh build.sh`. Commit the updated site directory alongside source. The build fetches pinned math and noise packages, initializes the workspace, checks, lints, tests and builds the frozen WASM target.

In repository Settings → Pages select GitHub Actions. Run Publish Sunvale on main after enabling Pages. Subsequent pushes changing site files trigger deployment. The owner checks https://tonyler.github.io/BigBlood/ after release; agents test locally only.

## Implementation and evidence

Blood builds the ridges, branches, ground shadows, grass and flower patches. The camera follows the rendered terrain triangles at a fixed 60 Hz simulation step. Blood filters instances by distance and view, thinning grass beyond 10 m and dropping forks beyond 30 m. Four WebGL2 draws fill color and depth buffers. Selected surfaces receive silhouette ink in a fifth draw. Nearby ponds add three reflection draws. GLSL also adds foliage cutouts, warm and cool snow planes, cloud ribbons and wind. Bloodshot GLB export remains an option for authored props. The current build needs no model loader.

[Starting hill](start.png) · [Pond](pond.png) · [Cornfield](corn.png)

Head downhill to the left for the shallow lily pond or follow the path uphill to the fenced corn rows. The other pool lies southeast and the other plot southwest. Water follows a fixed level over a sculpted basin. Walk through shallows, crops and bushes freely. No swimming or farming systems.

## Valley 05 · Undergrowth and Ink & Wash

The original lives at /BigBlood/ and the illustrated first-person variant at [/BigBlood/v2/](https://tonyler.github.io/BigBlood/v2/). Serve the whole site directory together. Locally visit http://localhost:8000/site/v2/. Standalone.py packages the original only. Build with Python 3 available. The V2 shaders and host in site/v2 are maintained by hand; paper.py only stamps their release. Plants, rocks and lilies are upright drawings that always turn toward the walker (leaning back when seen from above), so their edges are never visible. Ground, path, water and timber textures are drawn by art.py (Pillow), which also cleans the cutout sheet; rerun it only when the art changes.

[Illustrated hill](ink-hill.png) · [Pond from the shallows](ink-pond.png)

Both use the same Blood world, camera, fixed-step motion and 959 static collision shapes. Rounded segments approximate the solid footprints, with heights for landing and sloped logs. Side contact permits sliding. Collisions exclude branches, decorative roots and loose chips. Uneven stone tops can differ from their collision surface. Stalks, ears, grass and bushes have damped springs keyed by plant index within four metres of the player. The water still uses shallow buoyancy, drag, contact rings and a mirrored scene.

V2 uses original AI-generated ink and watercolor illustrations. The atlas supplies plant and rock details, the valley painting supplies small ground swatches and the sky panorama wraps the horizon. Surface projection, reflections, movement and lighting still use WebGL2 shaders. The distant mountain panorama has no walkable geometry. Some strokes repeat or stretch up close.

OpenBot desktop browser on Linux with Radeon RX 9060 XT, 1920 × 995 viewport. In V2 from spawn, face yaw -1.054 and pitch -0.07 radians and sprint for three seconds. The oak stopped the walker at (-6.205, -4.804). The 120 frame intervals averaged 40 FPS after reducing the render cap to 1.78 million pixels and simplifying surface work. Turning toward the pond and sprinting another 1.19 seconds yielded 48 intervals at 40 FPS. No WebGL errors. The 60 FPS goal, physical Android and sustained performance remain unverified.

## Items in v2

Four small rocks and four ears of corn lie along the first bend of the path, beside a basket and a cairn. The rules live in walk/item.blood; the host only passes input and draws the cards. The original version has no items.

| Action | Desktop | Touch |
| --- | --- | --- |
| Pick up, put in, take back | E | Pick up, Put in |
| Throw, harder the longer you hold | Hold left click, release | Hold Throw, release |
| Eat corn, three bites | F or right click | Eat |
| Drop, or cancel a throw | Q | Drop |

Reach is 1.5 metres from the eye. The basket takes three ears of corn and the cairn three rocks; neither triggers anything else yet. Throws leave at 3 to 9 m/s. Corn floats and rocks sink. Losing focus drops the held item. items.py (Pillow) draws site/v2/items.png; rerun it only when the art changes.

[Corn in the basket](ink-basket.png)
