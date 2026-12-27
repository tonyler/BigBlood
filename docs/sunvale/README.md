# Sunvale

From the repository root, serve the committed build with `python3 -m http.server 8000` and visit http://localhost:8000/site/. Alternatively run `python3 standalone.py > Sunvale.html` and open that file in a WebGL2 browser. No external runtime assets.

Walk with WASD, click for mouse look and press Escape to release. Drag if pointer lock is unavailable. On touchscreens, drag from the left 45% to move and the right to look. Lift to stop. The meadow is bounded to 108 × 108 metres. Trees and rocks are scenery you can walk through.

## Rebuild

Use the [verified Blood 0.0.23 archive](../toolchain.md), its adjacent std-store, Clang and wasm-ld on PATH. We used Linux x86_64 with Clang and LLD 23.1.8. Run `sh build.sh`. Commit the updated site directory alongside source. The build fetches pinned math and noise packages, initializes the workspace, checks, lints, tests and builds the frozen WASM target.

In repository Settings → Pages select GitHub Actions. Run Publish Sunvale on main after enabling Pages. Subsequent pushes changing site files trigger deployment. Check https://tonyler.github.io/BigBlood/ and verify walking after release.

## Implementation and evidence

Blood builds the ridges, branches, ground shadows, grass and flower patches. The camera follows the rendered terrain triangles at a fixed 60 Hz simulation step. Blood filters instances by distance and view, thinning grass beyond 10 m and dropping forks beyond 30 m. Four WebGL2 draws fill a color and depth buffer. A fifth draw uses depth differences to ink silhouettes. GLSL also adds foliage cutouts, warm and cool snow planes, cloud ribbons and wind. Bloodshot GLB export remains an option for authored props. The current build needs no model loader.

[Opening view](start.png) · [After six seconds walking](trail.png) · [390 × 800 portrait emulation](touch.png)

Clean staged checkout, Blood 0.0.23 with BLOOD_NO_VERDICT_CACHE=1 sh build.sh. Check, lint, three tests and frozen WASM build exited 0. WASM matched byte for byte. Static payload 37,555 bytes, about 15.4 KB summed gzip. WASM memory 13,500,416 bytes excludes browser and GPU memory.

Linux Chrome 156 in OpenBot, Radeon RX 9060 XT, 1080 × 570, local nested HTTP path. First draw submitted at 75 ms. Spawn submitted 567,611 triangles including the ink pass. Holding W for six seconds from spawn moved 15.1 m. Across 496 browser frame intervals the mean rate was 79.9 FPS, median 16.5 ms, p95 16.7 ms. WebGL error 0. At rest, separate 210-interval samples with ink and with the scene drawn directly to screen both averaged 60 FPS with p95 25.1 ms. Browser scheduling varies and these samples cannot isolate GPU cost. This is a short smoke test, not a sustained benchmark.

Standalone HTML loaded with WebGL error 0. Simulated simultaneous touch pointers moved and turned the camera and stopped on release. Physical Android, sustained five-minute performance, public cold load and GPU memory remain unmeasured. Distant grass transitions and fine outlines can shimmer.
