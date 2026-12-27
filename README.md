# BigBlood

A browser-first, lightweight cartoon 3D social sandbox starring small, upright Chihuahua travelers.

[Play the current Sunvale demo](https://tonyler.github.io/BigBlood/) · [Play V3 in Three.js](https://tonyler.github.io/BigBlood/v3/) · [Current demo details](DEMO.md)

![Main Sunvale landscape](docs/sunvale/trail.png)

## Next version — V3

Redesign the entire game in **JavaScript + Three.js** as V3, for the future URL `https://tonyler.github.io/BigBlood/v3/`. The existing root and V2 routes stay unchanged. Keep the existing main demo as the visual and gameplay reference, with richer cartoon graphics and the same lightweight mobile goal. The root demo still uses Blood/WebAssembly and custom WebGL2. The first V3 port of that demo is in [`v3/`](v3/README.md). V2 was concept art only.

Planned features include items, cooperative puzzles and vehicles, climbing, social spaces, mini-games, proximity chat and a community creator. Players will be able to ask their own AI agent to create an object via simple JSON sent through MCP; the game builds it with Three.js.

## Start here

- [Agent instructions](AGENTS.md)
- [Product vision](VISION.md)
- [Roadmap](docs/milestones.md)
- [Graphics](graphics.md)
- [Gameplay](gameplay.md)
- [Renderer/architecture](docs/renderer.md)
- [Community MCP](docs/community-mcp.md)

The released demo is preserved until the redesign passes review. Historical build instructions: [Sunvale](docs/sunvale/README.md).
