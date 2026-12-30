# Roadmap

| Stage | Status / deliverable |
|---|---|
| 0 | Delivered: original Blood/WebGL2 Sunvale, now kept at `/v1/`. |
| 1 | Delivered: JavaScript + Three.js Sunvale (V3), now the main game at `/BigBlood/`. Open: speed on real graphics cards and phones. |
| 2 | Partly delivered: snowy mountain, lake and village around the valley, without streaming. Open: coast and other approved regions. |
| 3 | Delivered browser to browser: valleys for up to 10 with names, shared movement, items and vehicles, opt-in nearby voice. Open: text chat, a relay for strict networks. The referee server (`v3/server/`) decides everything that counts in the live game; still open there: accounts, recordings, an outside attack test. |
| 4 | Shared items, optional puzzles, stacking, mountain/tree climbing and cooperative traversal. |
| 5 | Partly delivered: steel truck with passengers, plane, 15 houses and venues. Open: two-person driving, other vehicles. |
| 6 | Optional mini-games: parkour, kart racing, arena FPS, survival-style competitions. |
| 7 | Community JSON/MCP creator, personal plots and simple creative construction. Prototype JSON generation early if useful to graphics. Automatic validated placement, no further AI or manual review. |
| 8 | Deferred possible in-game venue licensing/rental economy and on-chain integration; separate decisions required. |

The Director assigns one useful slice at a time. V3 is the main game, see [acceptance](../DEMO.md); V1 and V2 are history. Every stage must have real desktop/mobile tests and maintain performance. No unapproved WASM language switch, backend, blockchain or financial features. See [gameplay](../gameplay.md), [world](../world.md), [graphics](../graphics.md) and [MCP](community-mcp.md) for details.
