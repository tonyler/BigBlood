# BigBlood

A light 3D world in the browser, full of small upright cartoon Huahuas.

**[Play Sunvale](https://tonyler.github.io/BigBlood/)**. A name is all it takes. On phones it plays sideways.

![Sunvale valley](docs/v3/valley.jpg)

| Read | For |
| --- | --- |
| [v3/README.md](v3/README.md) | the game: how to run it, where things are, all keys |
| [AGENTS.md](AGENTS.md) | the rules for everybody who changes something, people and AI alike |
| [docs/design.md](docs/design.md) | what it is, how it looks, what comes next |
| [docs/multiplayer-limits.md](docs/multiplayer-limits.md) | the referee server and its limits |
| [docs/zoning](docs/zoning/README.md), [docs/atlas](docs/atlas/README.md) | the plots of land and the map as data |
| [docs/studio.md](docs/studio.md) | how players build on their land with Claude |
| [docs/phone-test.md](docs/phone-test.md) | the round to play on real phones |

The folder `site/` is what the web page serves; `npm run build` in `v3/` writes it. The [first version](https://tonyler.github.io/BigBlood/v1/),
in Blood and WebGL2, lives on in [`walk/`](walk/README.md): the tests compare the game with it.
