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

## With a wallet

Nobody needs a wallet to play, nor to buy land with play tokens. Whoever connects a Solana wallet has their land, name, looks and last place on every device.

1. **Connecting** (`src/wallet.js`, `src/account.js`): every common Solana wallet works. They introduce themselves through the [Wallet Standard](https://github.com/wallet-standard/wallet-standard), two events that `src/wallet.js` speaks by itself; Phantom is also found the old way. With several the player chooses, and the one used last comes first. Who has none is told where to get one, or on a phone how to open the game in the wallet's own browser. Name and picture come from the wallet, so they are only ever shown as text and as a picture.
2. **The letter** follows "Sign in with Solana", for wallets warn of any other form. It names the page, the time, and a number the referee has drawn for this one browser and this one letter (`Numbers` in `server/chain.js`). The number lives ten minutes and is used up by the first letter that brings it, good or bad, in whichever valley. The referee checks the signature itself and takes letters only for its own pages. On the title, where there is no line to a valley yet, the page asks for the number over a short line of its own (`/valley/letter`, `server/serve.js`). What the browser had so far goes along to the wallet, once. No payment can come of it.
3. **What is kept** (`server/saves.js`): name, looks and the last place, written by the referee from what it saw, never from what a page says. It goes back only to its owner. Where something was built in the meantime, one comes back right beside it (`server/places.js`).
4. **Going home**: the list of one's land in the menu brings one to the gate of each plot, though not out of a running game.

`node check/wallet.mjs` goes through all of it with stand-ins for wallets that sign for real.

## Land on Solana, behind a switch

`LAND` tells the referee where land is kept. Without it everything is as above.

| `LAND` | |
| --- | --- |
| `tokens` | in the book, for play tokens; the page does not even fetch what the others need |
| `watch` | the same, and `/health` also tells how well Solana answers |
| `chain` | in the [contract](../../contracts/land/README.md) on Solana's Devnet, for test SOL: 1 token of the list is 0.001 SOL. What is built, and what building costs, stays in the book |

`RPC` is the address of whoever answers for Devnet, if not its own public server.

1. **The page asks for a paper**, `server/deeds.js` makes it, and `src/deedsheet.js` compares it with what was clicked, to the last digit, before the wallet ever sees it. `agrees()` in `src/wallet.js` has it signed, for Devnet and nothing else. What comes back is compared once more, here and by the referee: a wallet may add how much work it can be and a tip of at most 0.0001 SOL (`tip` in `src/game/chain.js`), and nothing else.
2. **The referee sends it**, with `server/solana.js`: its one line to Solana, without a key, which says for certain whether something happened. So no page talks to Solana itself. Every deed shows the sheet "Solana is writing it down", also after the page was loaded anew.
3. **Whose land it is** the referee reads every 15 seconds (`server/registry.js`), all plots in one question. Rents end by the clock of the chain. Only what is settled for good is written down (`deeds.json`).
4. **When Solana is silent** everybody plays on. After a minute no land changes hands, after ten nothing new is built, and nothing that stands is packed away.
5. **A pause** of the contract stops buying and renting, staying longer too; the sheet says so.
6. **Land from the time of the tokens** is handed over by the admin with `contracts/land/early.mjs`, by hand. So long the book counts, and whoever rents with tokens stays to the last day.

`node check/land.mjs` goes through all of it with two pages, on a made-up Devnet or a validator on this computer.

**No real money.** Another network needs the word of the owner first.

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
