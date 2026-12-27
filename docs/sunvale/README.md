# Sunvale

From the repository root, serve the committed build with `python3 -m http.server 8000` and visit http://localhost:8000/site/. Alternatively run `python3 standalone.py > Sunvale.html` and open that file in a WebGL2 browser. No external runtime assets.

Walk with WASD, click for mouse look and press Escape to release. Drag if pointer lock is unavailable. On touchscreens, drag from the left 45% to move and the right to look. Lift to stop. The meadow is bounded to 108 × 108 metres. Trees and rocks are scenery you can walk through.

## Rebuild

Use the [verified Blood 0.0.23 archive](../toolchain.md), its adjacent std-store, Clang and wasm-ld on PATH. We used Linux x86_64 with Clang and LLD 23.1.8. Run `sh build.sh`. Commit the updated site directory alongside source. The build fetches pinned math and noise packages, initializes the workspace, checks, lints, tests and builds the frozen WASM target.

In repository Settings → Pages select GitHub Actions. Run Publish Sunvale on main after enabling Pages. Subsequent pushes changing site files trigger deployment. Check https://tonyler.github.io/BigBlood/ and verify walking after release.

## Implementation and evidence

Blood generates indexed terrain, shade map and instance records, integrates motion at 60 Hz, interpolates the same ground triangles under the camera and filters instances by view and distance. Grass density drops after about 10 m. The host passes inputs and issues four WebGL2 draws for terrain, sky, solid instances and grass. GLSL handles wind and surface color. Bloodshot's offline GLB export could suit future authored props. This scene reuses one original procedural mesh and avoids a GLB loader.

Clean checkout on Linux, Chrome 156 via OpenBot, Radeon RX 9060 XT, 900 × 520. Hold W from spawn for six seconds. 225 intervals averaged 26.44 ms (37.8 FPS), p95 33.4 ms. First draw submission at 98 ms on localhost, WASM memory 13,500,416 bytes, excluding GPU buffers and browser overhead. About 31 KB of static files, 13 KB summed gzip estimate. No public cold network measurement. The 60 FPS desktop goal remains open. Browser scheduling and resolution affect results.

Blood check, lint, test (two tests), and WASM build exited 0. Clean rebuild matched committed WASM. WebGL error 0. Synthetic simultaneous touch pointers moved and turned the camera, with position stable after release. [Portrait capture](touch.png) uses desktop emulation. Real Android, its 30 FPS target and physical touch remain unverified.
