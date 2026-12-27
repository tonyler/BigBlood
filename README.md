# Big Blood

A browser-first, lightweight, original low-poly social exploration game, built around **Blood** and WebAssembly. A playful first-person 3D world where upright Chihuahua avatars can roam, discover distinctive landscapes, and eventually hang out with friends. Read the [product vision](VISION.md) first.

## Current assignment

[DEMO.md](DEMO.md): first-person walking only in a painterly 3D browser landscape. The current renderer is a small custom Blood/WASM + WebGL2 one; see [renderer brief](docs/renderer.md). Systole and Basalt are references, not runtime dependencies. All further gameplay is deferred until owner review. Deployment target is GitHub Pages; static build and relative asset paths required. The expected standard repository Pages URL is https://tonyler.github.io/BigBlood/ for the published demo.

## Project status

[Sunvale](docs/sunvale/README.md) is the playable walking slice. Run `python3 -m http.server 8000` from this checkout and open http://localhost:8000/site/ or generate a single file with `python3 standalone.py > Sunvale.html`.

![Sunvale meadow](docs/sunvale/start.png)

## Start here (human or AI)

1. [AGENTS.md](AGENTS.md) — binding project scope and agent workflow.
2. [Blood toolchain](docs/toolchain.md) — pinned release and reproducible setup.
3. [Blood language field guide](docs/blood-language.md) — practical syntax and mistakes to avoid.
4. [Browser architecture](docs/browser-architecture.md) — WASM boundary, rendering, networking and performance.
5. [Milestones](docs/milestones.md) — what to prove before broad development.
6. [Blood ecosystem shortlist](docs/ecosystem.md) — Systole and Basalt references, modeling, physics, world tools and agent discovery.
7. [Official upstream skill snapshot](docs/upstream/blood/SKILL.md) — read before authoring `.blood`; load references selectively.

Project target: owner decision, 27 Dec 2026: Three.js and Blender are allowed for graphics. Blood keeps walking, collisions, items, world layout and other non-graphic logic. The custom WebGL2 renderer stays until it is replaced. Browser-native APIs (HTML, GPU, input, audio, WebRTC) may require a narrow generated or hand-written host adapter; do not move game logic into it or install a full game engine to bypass the experiment. No claim that a browser build is already working.

Pinned upstream: [Blood v0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), source `f3fc22cb0beab5bef698feaf274a7d472deb61af` (2026-12-25). Pre-alpha; updates require review and repeatable tests.
