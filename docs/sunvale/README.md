# Sunvale

From the repository root, serve the committed build with `python3 -m http.server 8000` and visit http://localhost:8000/site/. Alternatively run `python3 standalone.py > Sunvale.html` and open that file in a WebGL2 browser. No external runtime assets.

Walk with WASD, click for mouse look and press Escape to release. Drag if pointer lock is unavailable. On touchscreens, drag from the left 45% to move and the right to look. Lift to stop. The meadow is bounded to 108 × 108 metres. Trees and rocks are scenery you can walk through.

## Rebuild

Use the [verified Blood 0.0.23 archive](../toolchain.md), its adjacent std-store, Clang and wasm-ld on PATH. We used Linux x86_64 with Clang and LLD 23.1.8. Run `sh build.sh`. Commit the updated site directory alongside source. The build fetches pinned math and noise packages, initializes the workspace, checks, lints, tests and builds the frozen WASM target.

In repository Settings → Pages select GitHub Actions. Run Publish Sunvale on main after enabling Pages. Subsequent pushes changing site files trigger deployment. Check https://tonyler.github.io/BigBlood/ and verify walking after release.

## Implementation and evidence

Blood builds the ridges, branches, ground shadows, grass and flower patches. The camera follows the rendered terrain triangles at a fixed 60 Hz simulation step. Blood filters instances by distance and view, thinning grass beyond 10 m and dropping forks beyond 30 m. Four WebGL2 draws fill a color and depth buffer. A fifth draw uses depth differences to ink silhouettes. GLSL also adds foliage cutouts, warm and cool snow planes, cloud ribbons and wind. Bloodshot GLB export remains an option for authored props. The current build needs no model loader.

[Starting hill](start.png) · [Pond](pond.png) · [Cornfield](corn.png)

Head downhill to the left for the shallow lily pond or follow the path uphill to the fenced corn rows. The other pool lies southeast and the other plot southwest. Water follows a fixed level over a sculpted basin. Walk through shallows, crops and props freely. No swimming or farming systems.

Blood 0.0.23 check, lint, four uncached tests and frozen WASM build passed. Linux Chrome 156 in OpenBot, Radeon RX 9060 XT, 1080 × 570, local HTTP. Spawn submitted 429,397 triangles in five draws and first submitted at 137 ms. Turn left 0.376 radians and walk toward the first pond. Across 191 frame intervals including stalls the approach averaged 28.3 FPS with p95 25.1 ms. The next 1.8 seconds entering water averaged 40 FPS. Turning right toward the cornfield averaged 60 FPS over 199 frames with p95 16.7 ms. WebGL error 0. Browser scheduling varies. Sustained performance and physical Android remain unverified. Small props can pop into view and grass can shimmer.
