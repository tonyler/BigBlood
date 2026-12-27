# Big Blood — agent instructions

## Product direction (owner decision)
**Current assignment: [DEMO.md](DEMO.md) is the owner-approved, walking-only browser demo. It takes precedence over future design ideas.**
Playable avatar direction: upright anthropomorphic Chihuahua dogs. Models, Graphics and Interface agents must read [characters.md](characters.md); avatars stand roughly half adult human height; first-person camera is approved. Exact mesh design remains pending.
Read [VISION.md](VISION.md) for the canonical product brief. Graphics and World/Art agents must also read [graphics.md](graphics.md) for the owner-selected painterly 3D environmental direction and mobile rendering constraints.
- Browser-first, desktop and Android, potentially installable PWA later. First demo must be a static GitHub Pages-compatible build with project-subpath-safe asset/WASM URLs; see DEMO.md. Original playful, stylized low-poly exploration and cooperative social experiences.
- First playable scope: free walking/exploration and hanging out in an open world with distinct original biomes. The three initial and six eventual regions are specified in [world.md](world.md). No combat, puzzles, progression, economy or complex interactions in the first playable. Read [gameplay.md](gameplay.md) for the approved later cooperative car and other candidate activities; Director assigns implementation only after initial gates. Prove walking/camera/terrain first; no multiplayer dependency in the first slice.
- Read [ecosystem shortlist](docs/ecosystem.md) before inventing a renderer, math library, physics solution, or asset pipeline. The current renderer is a small custom WebGL2 one with Blood/WASM; see [docs/renderer.md](docs/renderer.md). Systole and Basalt are references only, not runtime dependencies. Prove a minimal GPU render first; raise blockers before changing the approved technology. See DEMO.md. No auto-installs or global agent plugins.
- Owner decision, 27 Dec 2026: Three.js and Blender are allowed for graphics. Blood keeps walking, collisions, items, world layout and other non-graphic logic. The custom WebGL2 renderer stays until it is replaced. Compile Blood to WebAssembly and keep browser glue minimal. Do **not** substitute Babylon, Unity, Godot, JS/TS gameplay, or another engine. A thin host adapter for APIs unavailable inside WASM is a boundary, not the game. Explain any unavoidable non-Blood code before adding it. Shader languages required by the GPU and HTML/CSS are platform data, not a second gameplay implementation.
- No blockchain/Chihuahua, tokens, wallet, NFT, marketplace, payments or earn mechanics in the current scope.
- Do not copy assets, characters, maps, music, or distinctive puzzles from other games. Use broad art principles and original designs.
- This repo is new and has no playable build. Don't report a prototype, test, FPS or integration as completed without evidence.

## New session checklist
1. Read this file, README and VISION.md; read the relevant spec in docs/ rather than every document.
2. Before editing Blood read [pinned upstream skill](docs/upstream/blood/SKILL.md) and [our field guide](docs/blood-language.md). Use the upstream reference sections on demand. **Don't invent Blood syntax or assume Rust semantics.**
3. Check compiler: `blood --version`; confirm 0.0.23, inspect `blood --help` and `blood guide list`. If unavailable use docs/toolchain.md; do not silently use newer releases.
4. Understand task, existing interfaces, relevant tests and git status. Use `blood map --sig <scope>`, `blood show --docs <symbol>`, `blood show --callers <symbol>` to obtain actual signatures before making a change.
5. Make the smallest coherent edit; include a failing/relevant deterministic test. Use targeted `blood test` while iterating. Fix first diagnostic, not cascades. Never replace compiler checks with assertions in a prompt.
6. Final gate: `blood check`, `blood lint`, `blood test`, target build, actual browser smoke (when browser work). Report commands, versions, exit codes, device/browser and known gaps. If a test selector matches zero tests, that's failure, not success.
7. No unattended dependency/toolchain upgrades, no force push, no merging another agent's branch. No secrets in repo or logs. Request Director decision for scope changes.

## Multi-agent working agreement
- Project Director controls task ownership, integration and stage gates; owner determines product. Only assigned agent edits its area, one feature per branch, clear PR acceptance checks. No autonomous spawning of specialist agents merely because proposed here.
- Proposed responsibility boundaries: compiler/toolchain and CI; renderer/graphics; simulation and game mechanics; world/art/assets; browser interface/input and accessibility; network/voice; testing/performance. Not an instruction to create all roles now. Director should start with the narrow first milestone.
- Changes across boundaries need a small explicit interface agreement first; do not duplicate systems. Do not copy CCR implementations in violation of Blood-first rule.

## Token efficiency
Prefer compiler-grounded targeted context over entire-repo dumps. Use map/show, narrow tests, short task briefs with exact files and acceptance criteria; preserve version and evidence in handoffs. Do not spend repeated turns guessing syntax. Use an upstream minimal reproducible example when diagnosing a possible compiler defect. Keep disposable caches per agent/worktree and retain warm caches between tests. Don't guarantee token savings; measure usage per accepted task.
