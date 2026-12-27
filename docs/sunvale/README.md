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

## Valley 02 · Long View

Use Python 3 for the final build step. After shader-only changes run `python3 stamp.py` before committing. The build hashes the page, browser module, WASM and both shader pairs. Open the published URL with `?v=` followed by the printed release to request fresh HTML. The page carries that version through all six asset requests. Previously downloaded standalone files stay on their original release.

Blood groups grass into 256 cells. A cell can be skipped beyond 37 m because its half diagonal is 5.13 m and its longest tuft range is 31 m. Each tuft tapers continuously over the last 58% of its own range. The grass shader and the visibility check share the same end distance. The camera matrix clips offscreen instances with extra space for motion. Branches and small accents taper over 24–44 m. Tree crowns, trunks, rocks, fields and ponds remain eligible across the valley. Fine geometry may still shimmer at pixel scale.

Clean staged rebuild with Blood 0.0.23, check, lint, five uncached tests and WASM build passed. Local Chrome 156 in OpenBot, Linux, Radeon RX 9060 XT, 1080 × 570. First draw submitted at 79 ms with 421,855 triangles. Holding W for six seconds toward the [pond bank](trail.png) yielded 480 intervals, 80 FPS mean, p95 16.7 ms. No additional resource loads during movement or WebGL errors. Standalone HTML loaded without external requests. This short run does not establish sustained performance or physical Android results.
