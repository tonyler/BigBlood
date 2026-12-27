# V3 redesign — agent roster

Goal: recreate the main Sunvale experience in JavaScript + Three.js with richer cartoon graphics. Ship at `/BigBlood/v3/`; root and V2 remain untouched. Read [DEMO.md](DEMO.md) for acceptance. This roster is a division of work, not permission to start future mechanics.

## Small team

| Agent | Exclusive responsibility / deliverable | Proposed source ownership under `v3/` |
|---|---|---|
| **Director / Integrator** | Set up pinned Three.js project, shared world coordinates, game state/input/render interfaces, deterministic test scaffolding and integration branch. Assign tasks, merge reviewed changes, build static V3 artifact, get owner approval before publication. No feature duplication. | Manifest/lock, build config, main entry, shared contracts, integration and `site/v3/` output |
| **Graphics & World** | Build the whole Sunvale-equivalent terrain and visually richer cartoon environment: paths, trees, foliage/crops, rocks, fences, ponds, sky/mountains, lighting and optimized geometry/materials. Shared scene resources; no movement or gameplay rules. Read [graphics](graphics.md) and [world](world.md). | `world/`, `graphics/`, environment assets |
| **Gameplay & Physics** | Reimplement first-person movement, sprint/jump/crouch, terrain/solid collision, wading, reactive scenery state and existing rock/corn actions, including storage, throw, eat and drop. Own authoritative simulation and deterministic tests. No rendering, UI or new mechanics. Read [legacy behavior](docs/sunvale/README.md). | `game/`, `physics/`, game tests |
| **Character, Input & Audio** | Recreate approved rounded Chihuahua paws and held-item presentation, contextual HUD, mouse/touch controls, reduced motion, browser sound/mute using original/credited assets. Translate input to agreed actions; visualize existing game events. No duplicate simulation, network voice or full avatar customization yet. Read [characters](characters.md). | `character/`, `ui/`, `input/`, `audio/` |
| **Testing & Performance** | Independent integration checks on desktop and real Android if available; exercise the original controls/items, fixed walk route, screenshots, FPS/frame time/memory/cold payload, nested `/BigBlood/v3/` asset paths. Report blockers with evidence; do not silently rewrite other agents' features. | `tests/browser/`, performance scripts/reports |

## Sequence and coordination

1. **Director first:** establish minimal rendered scene, pinned dependencies and shared contract (Y-up/metres, world origin, input actions, fixed-step state, render data, terrain height/collision agreement, item events and asset IDs). Agree module/folder boundaries before parallel edits. Existing main is a reference, not a build input requirement.
2. **Work in parallel:** Graphics & World, Gameplay & Physics, and Character/Input/Audio can implement their separate modules against the agreed contract. Use distinct feature branches/worktrees; no writing to another agent's owned modules. Mock interfaces locally if necessary. Any contract change goes through Director first.
3. **Integration:** merge only reviewed slices; wire scene, simulation, controls and audio. Test after each join, keep a working branch. Do not have multiple agents edit the main entry or final build output.
4. **QA:** Testing/Performance verifies the integrated scene on real local browser/GPU, checks mobile, reports regressions to their owner; Director integrates fixes and produces `site/v3/`. No independent deployment or merge to root without review.

For each assignment send only required files, concrete result, acceptance checks and ownership. Each agent returns changed files, tests run, evidence, limitations and branch/commit. Escalate a blocker instead of duplicating work. Use one agent per role only as useful; combine roles if quota is tight. No automatic schedules, extra agents or unrequested tasks.

**Out of scope for V3:** actual multiplayer/proximity voice, full avatar customization, new biomes, vehicles, puzzles, mini-games, MCP server, plots or economy. These are all preserved in the [roadmap](docs/milestones.md). Do not assign them during the rewrite.

## OpenBot setup (optional)

[Dr. Eggbot / Agent Designer](https://openbot.run/marketplace/skills/agent-designer) can help create focused persistent agents from this roster; [pstack](https://openbot.run/marketplace/skills/pstack) is a task workflow skill. Use installed equivalents only if already authorized; no installation or new persistent agents implied by this file. The same assignments also work with Claude Code, Codex or a single Director distributing work.
