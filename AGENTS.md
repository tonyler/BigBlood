# BigBlood — agent instructions

## Binding decisions (27 Dec 2026)

- **V3 is the canonical BigBlood.** The JavaScript + Three.js game in `v3/` is the main game and the base for all new work. JavaScript implements gameplay and server logic; Three.js renders the entire world. No Blood/WASM or Rust requirement. Consider native/WASM optimizations only if profiling proves a real need and the owner approves. The original Blood demo (v1) is a behavior/art reference, not the architecture.
- **Sunvale in `v3/`** is the sole game and art reference. V2 Ink & Wash was concept art only. Leave it historical; no development, parity or migration.
- Routes: **`/BigBlood/`** plays V3 and is the only address to hand out; `/BigBlood/v3/` forwards to it. The game picks its own graphics for the device, so never hand out `?quality` or `?speed` links. Both come from `npm run build` in `v3/`, which writes `site/v3/` and `site/index.html`; do not edit those by hand. `/BigBlood/v1/` keeps the original Blood demo, whose files stay at the top of `site/` because V2 and the V3 tests use them. Do not change V1 or V2. Work on an assigned branch; no destructive rewrite of main or unreviewed deployment. Browser-first desktop and mobile, no required native app.
- One active task per agent; Director coordinates scope, integration and review, owns remote Git pushes, and may push verified work without owner approval for every commit. Use existing behavior/tests as acceptance evidence. Do not start every roadmap feature at once.
- Use original or license-reviewed assets. Never store secrets or private references in the public repo. No blockchain, wallet, real-money economy or external communication without separate authorization.

## Speed rules (owner decision, 29 Dec 2026: binding for every addition, remake, update and upgrade)

A change that breaks one of these does not go live. `npm test` and `npm run check` in `v3/` prove most of them, and GitHub runs both before it publishes.

1. **Budgets are a ceiling.** `v3/check/budget.json` says what each place may cost in draw calls, triangles and memory. Whatever is added must fit; make room elsewhere if needed. Raising a number needs measurements before and after, and the owner's word.
2. **Never claim a gain without measuring** the same place, size and level before and after. Never lower how something looks without showing that it is needed. Software drawing and phone emulation say nothing about real frame rates.
3. **Nothing walks through all things every frame.** What is near is asked from the squares in `game/things.js`, and only what is awake is moved. New kinds of things use the same lists.
4. **What cannot be seen is not drawn.** Everything big registers with `graphics/cover.js`: its box (`behind`) and, if solid, what it hides (`veil`). It has a plainer shape for far away (`plainer.js`), where it is one shape and one call: a house with its dark boards, a car with its wheels and doors; it has a distance where it ends in the haze, and it is shared or instanced when there are many. Triangles without a size and what lies wholly in the ground are never made (`sunk` in `world/ruins.js`); snow lips, icicles and the like go into the `inside` part of an open place, which is only drawn near by.
5. **Nothing is unfolded before it is needed, and it is given back afterwards.** Shapes for houses, rooms and distant places go through `stowed.js`; lists are let go once the graphics chip has them. Whoever leaves a mini game or a region leaves nothing behind.
6. **No stop while playing.** Every paint (shader) is prepared at the start in `view.js`; work of more than a few milliseconds is spread over frames or goes to a worker.
7. **One address, one game.** The page picks the level for the device by itself and gets lighter by itself when a phone is hot (`view.pace`). New effects take part in that.
8. **Playing together stays small.** At most 10 players in a valley; only what changed is sent, and a thing has one owner at a time. The clients in `tests/company.test.js` must agree at the end. See [the limits](docs/multiplayer-limits.md).
9. **Five times as fast must not hurt.** `npm run race` in `v3/` rushes through the whole map at five times the speed, with jumps, throws, caves, flights and mini games. Nothing may come late, no paint may be made on the way, and memory stays level. That speed is for the test only: players keep the speeds in `tests/speeds.test.js`, which only the owner changes.
10. **The world is round, and nothing may give it away.** The land closes on itself every 3200 m (`wrap`, `nearest`, `image`); whatever stands or moves outside is carried across by `game/round.js`, and its paint places it with `project()` or `rounded()`, so that it bends with the ground when seen from high up. `tests/round.test.js` watches this.

## Read only the relevant spec

- [VISION.md](VISION.md): product goal.
- [DEMO.md](DEMO.md): **start here for the current game, local GPU checks and acceptance.**
- [roster.md](roster.md): role ownership, parallel work and integration sequence.
- [graphics.md](graphics.md): art and performance.
- [characters.md](characters.md), [world.md](world.md), [gameplay.md](gameplay.md): feature design.
- [docs/renderer.md](docs/renderer.md): architecture.
- [docs/multiplayer-limits.md](docs/multiplayer-limits.md): playing together, the referee server in `v3/server/` that decides everything that counts, what was tested and where it ends. **Read it before changing anything that moves, hits, scores or is carried**: page and referee must be the same version, so a change also goes to the server (`v3/server/update.sh`).
- [docs/phone-test.md](docs/phone-test.md): the round to play on real Android phones, and its results.
- [docs/community-mcp.md](docs/community-mcp.md): JSON object creator.
- [docs/zoning/README.md](docs/zoning/README.md): land plots and protected places. Whoever builds something new in the world runs `tests/zoning.test.js`.
- [docs/milestones.md](docs/milestones.md): order.

For every change: inspect current code and tests, keep the speed rules above, make a focused edit, run relevant automated checks and an actual browser smoke test, document measured device/browser and known gaps. Pin reviewed dependencies and avoid unnecessary tools or context. Legacy Blood run/build references are in [Sunvale notes](docs/sunvale/README.md) and [toolchain](docs/toolchain.md); new agents do not need to study Blood to work on the game.
