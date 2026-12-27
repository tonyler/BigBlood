# Big Blood

A browser-first, lightweight, original low-poly social exploration game, built around **Blood** and WebAssembly. A playful first-person 3D world where upright Chihuahua avatars can roam, discover distinctive landscapes, and eventually hang out with friends. Read the [product vision](VISION.md) first.

## Current assignment

[DEMO.md](DEMO.md): first-person walking only in a painterly 3D browser landscape. Build a small custom Blood/WASM + WebGL2 renderer; see [renderer brief](docs/renderer.md). Systole and Basalt are references, not runtime dependencies. All further gameplay is deferred until owner review. Deployment target is GitHub Pages; static build and relative asset paths required. The expected standard repository Pages URL is https://tonyler.github.io/BigBlood/ once enabled (not a confirmed live demo).

## Project status

Documentation and agent onboarding; no playable build yet. We are deliberately testing Blood as the principal implementation language, without Three.js or a JS game engine. The first playable milestone is simply walking and relaxing in an original open world with distinct biomes. Start with a small GPU-rendered slice that runs smoothly on desktop and older Android browsers; expand it seamlessly only after we have measured it. No quests, combat, crafting, puzzles or vehicle interactions are required in the first playable. Later, the owner-approved [cooperative driving concept](gameplay.md) uses shared controls and small avatars to create playful teamwork. No blockchain, wallet, token, or economy integration at this stage.

## Start here (human or AI)

1. [AGENTS.md](AGENTS.md) — binding project scope and agent workflow.
2. [Blood toolchain](docs/toolchain.md) — pinned release and reproducible setup.
3. [Blood language field guide](docs/blood-language.md) — practical syntax and mistakes to avoid.
4. [Browser architecture](docs/browser-architecture.md) — WASM boundary, rendering, networking and performance.
5. [Milestones](docs/milestones.md) — what to prove before broad development.
6. [Blood ecosystem shortlist](docs/ecosystem.md) — Systole and Basalt references, modeling, physics, world tools and agent discovery.
7. [Official upstream skill snapshot](docs/upstream/blood/SKILL.md) — read before authoring `.blood`; load references selectively.

Project target: application/gameplay/rendering logic in Blood. Browser-native APIs (HTML, GPU, input, audio, WebRTC) may require a narrow generated or hand-written host adapter; do not move game logic into it or install another game engine to bypass the experiment. No claim that a browser build is already working.

Pinned upstream: [Blood v0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), source `f3fc22cb0beab5bef698feaf274a7d472deb61af` (2026-12-25). Pre-alpha; updates require review and repeatable tests.
