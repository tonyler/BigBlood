# BigBlood — agent instructions

## Binding decisions

- **The game is `v3/`**, plain JavaScript and Three.js, and the base for all new work. No Blood, Rust or WASM without a measured need and the owner's word.
- **One address:** https://tonyler.github.io/BigBlood/. `/BigBlood/v3/` forwards to it. The game picks its graphics for the device, so never hand out `?quality` or `?speed` links. `npm run build` in `v3/` writes `site/v3/` and `site/index.html`; never edit those by hand.
- **`/BigBlood/v1/` is history**: `walk/` and the files at the top of `site/`. Do not change them, the tests in `v3/` compare with them.
- **Every finished feature is shipped by itself** and then checked on the live page. No force-push, no rewriting of history.
- Original or licence-checked work only. No secrets and no private data in this public repository.
- **Money** (owner, 2 January 2027): there are no play tokens. Everything that is owned, paid for or won runs on Solana's **Devnet** with test SOL: land, buildings, special clothes, prizes. Nothing with real money without a separate word from the owner. A name is enough to play; a wallet is only for owning land, entry fees, rewards and keeping one's progress.
- **The page runs only its own scripts** (`v3/scripts/guard.mjs`): the build writes that into it. Nothing in an `on…=""`, no `eval`; whoever needs a new address to talk to adds it there.

## Speed rules (owner decision, 29 Dec 2026: binding for every addition, remake, update and upgrade)

A change that breaks one of these does not go live. `npm test` and `npm run check` in `v3/` prove most of them, and GitHub runs both before it publishes.

1. **Budgets are a ceiling.** `v3/check/budget.json` says what each place may cost in draw calls, triangles and memory. Whatever is added must fit; make room elsewhere if needed. Raising a number needs measurements before and after, and the owner's word.
2. **Never claim a gain without measuring** the same place, size and level before and after. Never lower how something looks without showing that it is needed. Software drawing and phone emulation say nothing about real frame rates.
3. **Nothing walks through all things every frame.** What is near is asked from the squares in `game/things.js`, and only what is awake is moved. New kinds of things use the same lists.
4. **What cannot be seen is not drawn.** Everything big registers with `graphics/cover.js`: its box (`behind`) and, if solid, what it hides (`veil`). It has a plainer shape for far away (`plainer.js`), where it is one shape and one call: a house with its dark boards, a car with its wheels and doors; it has a distance where it ends in the haze, and it is shared or instanced when there are many. Triangles without a size and what lies wholly in the ground are never made (`sunk` in `world/ruins.js`); snow lips, icicles and the like go into the `inside` part of an open place, which is only drawn near by.
5. **Nothing is unfolded before it is needed, and it is given back afterwards.** Shapes for houses, rooms and distant places go through `stowed.js`; lists are let go once the graphics chip has them. Whoever leaves a mini game or a region leaves nothing behind.
6. **No stop while playing.** Every paint (shader) is prepared at the start in `view.js`; work of more than a few milliseconds is spread over frames or goes to a worker.
7. **One address, one game.** The page picks the level for the device by itself and gets lighter by itself when a phone is hot (`view.pace`). New effects take part in that.
8. **Playing together stays small.** At most 40 players in a valley, and about 50 for each core of the server (`check/crowd.mjs` measures it); only what changed is sent, and a thing has one owner at a time. The clients in `tests/company.test.js` must agree at the end. See [the limits](docs/multiplayer-limits.md).
9. **Five times as fast must not hurt.** `npm run race` in `v3/` rushes through the whole map at five times the speed, with jumps, throws, caves, flights and mini games. Nothing may come late, no paint may be made on the way, and memory stays level. That speed is for the test only: players keep the speeds in `tests/speeds.test.js`, which only the owner changes.
10. **The world is round, and nothing may give it away.** The land closes on itself every 3200 m (`wrap`, `nearest`, `image`); whatever stands or moves outside is carried across by `game/round.js`, and its paint places it with `project()` or `rounded()`, so that it bends with the ground when seen from high up. `tests/round.test.js` watches this.

## Read only what you need

- [v3/README.md](v3/README.md): **start here**: how to run it, where things are, how to add an item.
- [docs/design.md](docs/design.md): what the game is, its look, what comes next.
- [docs/multiplayer-limits.md](docs/multiplayer-limits.md): the referee in `v3/server/`, which decides everything that counts. **Read it before changing anything that moves, hits, scores or is carried**: page and referee must be the same version, so a change also goes to the server (`v3/server/update.sh`).
- [docs/zoning/README.md](docs/zoning/README.md): land plots and protected places. Whoever builds something new in the world runs `tests/zoning.test.js`.
- [docs/studio.md](docs/studio.md): what players build on their plots. It comes as data and only through `v3/src/game/works.js`, never as code.
- [docs/phone-test.md](docs/phone-test.md): the round to play on real Android phones, and its results.

For every change: read the code and tests it touches, keep the speed rules, make a focused edit, run the tests and a real browser, and write down what was measured and what was not.
