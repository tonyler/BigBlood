# Claude project instructions

Read [AGENTS.md](AGENTS.md), [DEMO.md](DEMO.md) and the task-relevant product spec before editing. Sunvale is live; preserve its released behavior and the wider [roadmap](docs/milestones.md). [graphics.md](graphics.md) is the new painterly illustrated visual direction, not low-poly. [gameplay.md](gameplay.md) retains the future items, puzzles, vehicles, mini-games and other plans.

Before authoring Blood, read the local [version-matched upstream skill](docs/upstream/blood/SKILL.md), then look up only necessary references with `blood guide`, `blood map --sig`, and `blood show --docs`. Blood v0.0.23 remains pinned. Three.js and Blender are allowed for graphics, but the current WebGL2 renderer stays until an approved replacement. Blood owns movement, collisions, items, world layout and all non-graphic rules. Never move gameplay to JavaScript because a Blood API is unfamiliar. Follow the Director's task boundaries and verification gates.
