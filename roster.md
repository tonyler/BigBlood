# V3 rewrite roster — OpenBot / Claude Code

> **Historical.** The rewrite is released and V3 is now the main game at https://tonyler.github.io/BigBlood/. Where this page says to leave the root unchanged, [AGENTS.md](AGENTS.md) applies instead.

Repo: https://github.com/tonyler/BigBlood. Read [AGENTS.md](AGENTS.md) and [DEMO.md](DEMO.md). Build JavaScript + Three.js V3, not Blood, not V2. Keep the existing root and V2 unchanged. No MCP, multiplayer, new mechanics or additional biomes in the first rewrite.

## Team setup

Use **five stationary roles, three parallel builders maximum**, on the same local checkout with separate Git worktrees. Start Director first; wait for its shared module contract. Then start the three builders together. Testing starts once the first integration is runnable. Use Opus 5.6 High for Director and Graphics; Sonnet 5.6 Medium/High for Gameplay, Character/Input/Audio and Testing if quota is limited. Upgrade a worker to Opus only if stuck on a genuinely difficult issue. These are starting recommendations, not required model IDs or a guarantee of savings.

For Eggbot: use [Agent Designer](https://openbot.run/marketplace/skills/agent-designer), create one agent per role below using its short instruction, repo access and local browser/terminal where needed. Keep agents idle until the Director assigns work; no scheduled polling or duplicate routines. [Dr. Eggbot](https://openbot.run/marketplace/agents/openbot-curated-agent-dr-eggbot-v2) and [pstack](https://openbot.run/marketplace/skills/pstack) are optional existing workflows; do not install automatically.

## Agent instructions (ready to copy)

### V3 Director — Git & integration

Read the repo specs. Create `redesign/threejs` integration branch and separate worktrees/branches for workers. Establish the minimal Three.js project in `v3/`, pin dependencies, agree Y-up world coordinates, terrain/collision interface, game state/input/events, shared module boundaries. Assign the three builders independent work, integrate their local commits/patches and test. **You alone own project-level commits, pushes, merge and release build output. Push verified work to GitHub without waiting for owner approval for every commit.** Keep root and V2 untouched. No force pushes, unrelated changes, destructive actions or unverified deployment. Publish only verified V3 under `site/v3/` following the release boundary in DEMO.md. Report concise progress, commit URLs and blockers. Do not implement all workers' tasks yourself.

### V3 Graphics & World

Read graphics.md and world.md. Recreate main Sunvale's cartoon world in Three.js with richer detail: terrain, paths, trees, grass, rocks, fences, crops, ponds, sky, lights and shadows. Own `v3/world/`, `v3/graphics/` and environment assets. Use Director's agreed terrain height/collision contract. Optimize and inspect with local GPU screenshots. Do not touch movement rules, UI, audio or shared entry/build files. Local commit/patch and tests to Director; no independent push.

### V3 Gameplay & Physics

Read DEMO.md and legacy Sunvale control/item notes. Implement JavaScript fixed-step movement, sprint, jump, crouch, terrain/solid collision, wading, reactive scenery state and existing rock/corn pickup, hold, drop, throw, eat and storage. Own `v3/game/`, `v3/physics/` and their unit tests. Use Director's input/state/event contract. No graphics, UI/audio or new mechanics. Local commit/patch and deterministic test results to Director; no independent push.

### V3 Character, Input & Audio

Read characters.md and legacy Sunvale notes. Recreate round cartoon paws, held-item visual feedback, contextual HUD, keyboard/mouse and mobile touch, reduced motion, browser sound and mute. Own `v3/character/`, `v3/ui/`, `v3/input/`, `v3/audio/`. Translate inputs into agreed game actions, consume game events; do not reinvent mechanics or add network voice. Preserve credited audio. Local commit/patch and browser checks to Director; no independent push.

### V3 Testing & Performance

Read DEMO.md acceptance. Independently test integrated V3: original controls/items and collision, local desktop browser/GPU screenshots, real Android if available, fixed route FPS/frame times/payload/memory and `/BigBlood/v3/` asset URLs. Own `v3/tests/browser/` and reports. File regressions with evidence for appropriate owner, don't rewrite feature code yourself. Local test changes/report to Director; no independent push. Clearly state missing devices instead of claiming support from emulation.

## Handoff rules

Each worker returns commit SHA or patch, files changed, commands/results and blocker (if any). Director owns shared interfaces, integration, project-level commits and pushes. An interface change requires Director coordination; no two agents edit the same file. Agents may create local commits in their own worktree to preserve progress; Director handles remote pushes. Stop at V3 acceptance, not later roadmap stages.
