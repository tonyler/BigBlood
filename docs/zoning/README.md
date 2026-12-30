# Land plots of Sunvale

![Map of the plots](sunvale.svg)

27 plots, all free: 16 for homes, 7 for businesses and entertainment, 4 for community headquarters of teams, validators or DAOs. Together 17,000 m², 0.17 % of the planet. **Everything else stays public, and nobody may build there.**

This is data only. Nothing in the game shows a plot, asks for it or stops anybody yet, and there is no rent, price, payment, token or Studio in it.

| Where | Homes | Businesses | Community | What it is like |
| --- | --- | --- | --- | --- |
| Village | 3 | | | the last free level corners of the village, 16 × 16 m, up to 6 m high like the houses there |
| East Gate | 8 | 4 | 2 | where the east road leaves the hills, before the beach |
| West Gate | 5 | 3 | 2 | where the west road leaves the hills, before the rope bridge |

## How the land was chosen

- **The village is nearly full.** Its valley floor is level, but houses, streets, runway, lake, meadow and the obstacle course take it up. Steep hills stand all round, up to about 300 m out. The first level land by a road is outside them, at the two gates, a walk of about 330 m from the square. So most plots lie outside the study rectangle of the [atlas](../atlas/README.md).
- **Measured on the game's own ground**, not on the drawing: height and slope every half metre, buildings, animals, seats, wares, parked rides, burrow holes, water, caves and trees. No plot is steeper than 20 %, and none has a building in it. 79 trees stand in the plots and may be cleared.
- **Kept free:** 8 m on each side of the middle of a road, 20 m to water, at least 25 m to landmarks, at least 4 m of public ground between plots. The south and the north have no plots.
- **Reached on foot:** a walker with the game's collisions goes from the village square to every gate, into the plot and out again.

## Files

- `planets.json`: the list of planets, each with its own file.
- `sunvale.json`: the registry, the only source of truth: rules, zones, plots, protected areas.
- `sunvale.svg`: the map, drawn from the registry. Never edit it by hand.
- `registry.mjs`: reads a registry: `problems()` finds what is wrong, `mayEdit()` answers whether a member may build in a box.
- `build.mjs`: surveys the plots, checks the registry, draws the map.

After a change, or when the ground of the game changes, at the top of the repository (after `npm ci` in `v3/`):

```
node docs/zoning/build.mjs
cd v3 && node --test tests/zoning.test.js
```

## Rules

1. **An ID is for ever.** `sunvale-r-001` is planet, kind (`r` home, `c` business, `h` community headquarters) and number. It is never changed or used again. A plot that is given up stays in the file as `retired`; its land may come back under a new ID.
2. **A new planet is a new file** and a new line in `planets.json`. No existing plot changes.
3. **Boundaries are rectangles in metres**, x east and z south, like the game's walls. Everything built must lie inside, also its roof and steps.
4. **Height** counts from `heightDatumY`, a fixed number: the highest ground of the plot when it was measured. Nothing may rise above `highestY` or go below `lowestY`, 1 m under the lowest ground.
5. **Protected areas are there to be explicit.** Land that is in no plot is public even if no protected area names it.

## Owners and members

All plots are `available`, with `ownership: null` and no `permissions`. When one is given to somebody:

```json
"status": "held",
"ownership": { "type": "group", "id": "<group>", "tenure": "rent", "until": "2030-01-31" },
"permissions": [{ "member": "<wallet>", "role": "builder", "until": "2030-01-15" }]
```

`type` is `wallet` or `group`, `tenure` is `rent` or `own`; `until` is the last day and may be left out. A wallet that owns a plot may build. A group builds only through its members in `permissions`, as `manager` or `builder`. Owning and building are separate: a builder owns nothing.

The Studio should ask `mayEdit(registry, member, { min: [x, y, z], max: [x, y, z] })` **on a server**, for every box of every change, after it has proved who the member is. The answer is the plot, or `null`: then nothing may be built. `mayEdit` checks place, height, day and member. It does not check whether a building suits `allowedUses`.

## Not decided

- Prices, length of rent, how many plots one owner may have, and who gives plots out.
- Where owners are stored later. This file is public and changes by commit, which suits few changes, not daily ones.
- How a building may look, and how much it may weigh: it must still fit the speed rules in [AGENTS.md](../../AGENTS.md).
- Whether the game shows borders and signs at the plots.
