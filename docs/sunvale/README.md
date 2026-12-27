# Sunvale

From the repository root, serve the committed build with `python3 -m http.server 8000` and visit http://localhost:8000/site/. Alternatively run `python3 standalone.py > Sunvale.html` and open that file in a WebGL2 browser. No external runtime assets.

Walk with WASD, hold Shift to sprint, tap Space to jump, click for mouse look and press Escape to release. Drag if pointer lock is unavailable. On touchscreens, drag from the left 45% to move and the right to look. Lift to stop. Hold Sprint or tap Jump on touchscreens. The meadow is bounded to 108 × 108 metres. Trees and rocks are scenery you can walk through.

## Rebuild

Use the [verified Blood 0.0.23 archive](../toolchain.md), its adjacent std-store, Clang and wasm-ld on PATH. We used Linux x86_64 with Clang and LLD 23.1.8. Run `sh build.sh`. Commit the updated site directory alongside source. The build fetches pinned math and noise packages, initializes the workspace, checks, lints, tests and builds the frozen WASM target.

In repository Settings → Pages select GitHub Actions. Run Publish Sunvale on main after enabling Pages. Subsequent pushes changing site files trigger deployment. Check https://tonyler.github.io/BigBlood/ and verify walking after release.

## Implementation and evidence

Blood builds the ridges, branches, ground shadows, grass and flower patches. The camera follows the rendered terrain triangles at a fixed 60 Hz simulation step. Blood filters instances by distance and view, thinning grass beyond 10 m and dropping forks beyond 30 m. Four WebGL2 draws fill color and depth buffers. Selected surfaces receive silhouette ink in a fifth draw. Nearby ponds add three reflection draws. GLSL also adds foliage cutouts, warm and cool snow planes, cloud ribbons and wind. Bloodshot GLB export remains an option for authored props. The current build needs no model loader.

[Starting hill](start.png) · [Pond](pond.png) · [Cornfield](corn.png)

Head downhill to the left for the shallow lily pond or follow the path uphill to the fenced corn rows. The other pool lies southeast and the other plot southwest. Water follows a fixed level over a sculpted basin. Walk through shallows, crops and props freely. No swimming or farming systems.

## Valley 04 · Wildgrass

Use Python 3 for the final build step. After shader-only changes run `python3 stamp.py` before committing. Open the published URL with `?v=` followed by the printed release to request fresh HTML. The module carries the same version through all six asset requests.

Blood simulates gravity, buoyancy and drag at 60 Hz. Six recent foot contacts drive grass recovery and expanding water rings. The closest visible pool within 27 m uses a 768 × 512 mirrored view of terrain, sky and solids. The mirrored view omits grass and corn stalks and fades into a sky tint at distance. The water surface is a shader effect over a fixed basin. Props still have no collision. Grass fades by tuft and stays anchored. Fine leaf edges may shimmer in motion.

[Path edge close-up](grass.png) · Each tuft has 20 curved blades with seven triangles per blade. Roots sample the rendered terrain mesh and growth tapers toward the trail. The model updates include curved corn leaves, kernels and tassels, wood grain, fuller crowns, stone seams and layered lilies.

Local Chrome 156 in OpenBot on Linux, Radeon RX 9060 XT, 1080 × 570 viewport and 1890 × 998 render target. First submission at 83.9 ms with 2,168,141 triangles including reflections. From spawn face yaw -0.592 and pitch -0.191 radians. Walk forward for 5.76 seconds toward the pond. The 347 frame intervals averaged 60.2 FPS with a 95th percentile of 25.1 ms. Turn to yaw 1.104 and pitch 0.269 and walk 2.51 seconds to the corn. The 200 intervals averaged 80 FPS. No WebGL errors on either leg. Standalone HTML also rendered. Physical Android, sustained performance and GPU memory remain unmeasured.
