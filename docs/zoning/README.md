# Land plots of Sunvale

![Map of the plots](sunvale.svg)

26 plots: 15 for homes, 7 for businesses and entertainment, 4 for community headquarters of teams, validators or DAOs. Together 16,700 m², 0.17 % of the planet. **Everything else stays public, and nobody may build there.**

The game sells and lets these plots for play tokens, in the land office Home Turf in the village and at the plots themselves. There is no real money in it, and nobody can build on a plot yet: that comes with the Studio.

| Where | Homes | Businesses | Community | What it is like |
| --- | --- | --- | --- | --- |
| Village | 2 | | | the last free level corners of the village: one between the cinema and the Zoomie Run, one in the west, up to 6 m high like the houses there |
| East Gate | 8 | 4 | 2 | where the east road leaves the hills, before the beach |
| West Gate | 5 | 3 | 2 | where the west road leaves the hills, before the rope bridge |

## The four kinds of land

Every piece of land is one of these, and the referee can say at any moment which:

| | Land | Where a program finds it |
| --- | --- | --- |
| A | belongs to everybody, never for sale or rent | everything in no plot of `sunvale.json`; `spot()` in `v3/src/landmap.js` tells which plot a point is in, if any |
| B | offered by the game | kind `B` in the book |
| C | offered by a player, to buy, to rent or both | kind `C` |
| D | owned or rented by a player and not offered | kind `D` |

- **`sunvale.json` is the ground:** where a plot lies, how high one may build, its price from the game. `v3/src/world/plots.js` is made from it, for the page and the referee.
- **The book** (`Book` in `v3/src/game/land.js`) is what happens on it: who owns, who rents until when, who offers for how much, everybody's tokens, and the last 500 deals. Rules and book are one file without any drawing or network in it, so the same rules run in tests, on the page and in the referee.
- **Only the referee writes** (`v3/server/land.js`). A page asks, the answer is the book as that player may see it. `/health` counts the plots of each kind.

Rules: everybody starts with 1000 tokens. A plot costs what its zone and size say, or that much for a day. One rents for 1 to 30 days; the owner cannot sell it over the head of whoever rents it. What a player sells or lets, the player is paid for. When the days are over the plot goes back by itself.

**A trial, and what that means:** whoever has no wallet yet is known by a secret their browser keeps, so another browser is another person with another 1000 tokens. The referee keeps the book in memory and carries it over when it is updated; until it is given a folder to write in, a crash or a restart of the computer forgets the deals since the last update.

## With a wallet, on the Chihuahua test network

Nobody needs a wallet to play, nor to buy land with play tokens. Whoever signs in with Keplr has their land on every device, and may pay with test HUAHUA of `woofnet-6`, a network whose coins are free and worth nothing. One play token is 10,000 test HUAHUA.

1. **Signing in** (`src/wallet.js`): the wallet signs a letter with the number and the time of this browser's visit. The referee checks the signature itself (`server/chain.js`); what the browser had so far goes along to the wallet, once.
2. **Paying**: the referee writes an order (plot, exact sum, who, a code) and keeps the plot for three minutes. The page has the wallet send that sum with the code as its note. The referee looks the payment up on the network, by itself, and only then writes the deed, with the number of the payment in it. Each payment counts once.
3. **Who is paid**: for land of the game an address nobody has a key to, for a player's land that player's wallet.
4. **When something goes wrong**: a payment that comes too late is worth its sum in play tokens. A page that was closed in between asks for its payment the next time.

The referee needs a way to the network for it, `CHAIN=<address of a REST node>`; without one, signing in works and paying is with play tokens only. The page says nothing about test HUAHUA then. `node check/wallet.mjs` buys a plot on the real test network, with a stand-in for the wallet.

**No real money:** only `woofnet-6` is accepted. Another network needs the word of the owner first.

## How the land was chosen

- **The village is nearly full.** Its valley floor is level, but houses, streets, runway, lake, meadow and the obstacle course take it up. Steep hills stand all round, up to about 300 m out. The first level land by a road is outside them, at the two gates, a walk of about 330 m from the square. So most plots lie outside the study rectangle of the [atlas](../atlas/README.md).
- **Measured on the game's own ground**, not on the drawing: height and slope every half metre, buildings, animals, seats, wares, parked rides, burrow holes, water, caves and trees. No plot is steeper than 20 %, and none has a building in it. 79 trees stand in the plots and may be cleared.
- **Kept free:** 8 m on each side of the middle of a road, 20 m to water, at least 25 m to landmarks, at least 4 m of public ground between plots. The south and the north have no plots.
- **Given up:** Village 1 and Village 2 (`sunvale-r-001`, `-002`) became the market quarter in December 2026, before anybody had bought them. They stay in the file as `retired`, and nobody gets their numbers again.
- **Reached on foot:** a walker with the game's collisions goes from the village square to every gate, into the plot and out again.

## Files

- `planets.json`: the list of planets, each with its own file.
- `sunvale.json`: the registry, the only source of truth: rules, zones, plots, protected areas.
- `sunvale.svg`: the map, drawn from the registry. Never edit it by hand.
- `registry.mjs`: reads a registry: `problems()` finds what is wrong, `mayEdit()` answers whether a member may build in a box.
- `build.mjs`: surveys the plots, checks the registry, draws the map, writes `v3/src/world/plots.js`.

After a change, or when the ground of the game changes, at the top of the repository (after `npm ci` in `v3/`):

```
node docs/zoning/build.mjs
cd v3 && node --test tests/zoning.test.js tests/land.test.js
```

## Rules

1. **An ID is for ever.** `sunvale-r-001` is planet, kind (`r` home, `c` business, `h` community headquarters) and number. It is never changed or used again. A plot that is given up stays in the file as `retired`; its land may come back under a new ID.
2. **A new planet is a new file** and a new line in `planets.json`. No existing plot changes.
3. **Boundaries are rectangles in metres**, x east and z south, like the game's walls. Everything built must lie inside, also its roof and steps.
4. **Height** counts from `heightDatumY`, a fixed number: the highest ground of the plot when it was measured. Nothing may rise above `highestY` or go below `lowestY`, 1 m under the lowest ground.
5. **Protected areas are there to be explicit.** Land that is in no plot is public even if no protected area names it.

## Owners and members

In this file all plots are `available`, with `ownership: null` and no `permissions`: who has a plot now is in the book. For a plot that is given away for good, by a commit:

```json
"status": "held",
"ownership": { "type": "group", "id": "<group>", "tenure": "rent", "until": "2030-01-31" },
"permissions": [{ "member": "<wallet>", "role": "builder", "until": "2030-01-15" }]
```

`type` is `wallet` or `group`, `tenure` is `rent` or `own`; `until` is the last day and may be left out. A wallet that owns a plot may build. A group builds only through its members in `permissions`, as `manager` or `builder`. Owning and building are separate: a builder owns nothing.

The Studio should ask `mayEdit(registry, member, { min: [x, y, z], max: [x, y, z] })` **on a server**, for every box of every change, after it has proved who the member is. The answer is the plot, or `null`: then nothing may be built. `mayEdit` checks place, height, day and member. It does not check whether a building suits `allowedUses`.

## Not decided

- How many plots one owner may have.
- How a building may look, and how much it may weigh: it must still fit the speed rules in [AGENTS.md](../../AGENTS.md).
