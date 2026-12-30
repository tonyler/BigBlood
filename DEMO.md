# Sunvale — current release

[Play](https://tonyler.github.io/BigBlood/) · [Source, build and known limits](v3/README.md) · [Original v1 evidence](docs/sunvale/README.md)

**Live:** V3, in JavaScript + Three.js, is the canonical BigBlood. Up to 10 players join with a name and hear each other nearby. The world is a little over three kilometres across without loading screens: around the valley lie a sea with islands and two sunken cities, thick woods with a small desert and three pyramids to climb and enter, a jungle with a river, a hanging bridge, a camp in the trees and an overgrown temple, and high mountains; four hamlets, three caves and a village in the sky wait on the way. The middle has the original valley with a snowy mountain, a lake to swim in, a village with 15 detailed houses to enter, where some 4000 small things can be picked up and thrown, trucks and a buggy, an airfield with six planes to fly over the map, buggies on the beach and in the desert, a jetty with a motorboat and jet skis and a ramp to jump from, loose bouncy driving, a boosting and rolling plane with crash damage, jumping out at speed with a comic tumble, skydiving out of the plane with a splat at the end, hills, trail, groves, crops, ponds, reactive foliage, rock/corn interactions, walk/sprint/jump/crouch, collision, wading, round cartoon paws, binoculars, radio, lighter and a rope to throw, climb and pull back, keyboard and mouse, controller and touch controls with a menu that lists them all, a lock to keep running or driving, and sound. Phones play in landscape only; where the screen will not turn, a tap turns the page.

**History:** the original Blood/WASM + WebGL2 demo stays playable at [`/v1/`](https://tonyler.github.io/BigBlood/v1/). V2 Ink & Wash was only concept art.

**Still to measure:** acceptance item 4 on real graphics cards and a real Android phone. Checks so far used Chrome with software drawing and phone emulation.

## Working on it

- Edit `v3/`, run `npm test` and `npm run build` there, and commit the source with its output in `site/v3/` and `site/index.html`. Do not run or modify the legacy Blood `build.sh` for this.
- Pin Three.js and any reviewed dependencies. Keep the output self-contained with relative asset paths. No backend of our own, cloud AI generator or proprietary asset dependency for this slice.
- Use a real local browser/GPU for screenshots and profiling where available. Do not present software drawing or phone emulation as real device performance. Test the original [control and item behaviors](docs/sunvale/README.md).
- Do not start further roadmap biomes, MCP or a game server without an assignment.

## Acceptance:
1. One Three.js renderer draws the complete main scene, with no permanent second renderer.
2. First-person movement, collisions, existing item actions, paws, audio and desktop/touch controls work as expected.
3. The original's friendly, stylized cartoon visual identity is preserved and improved; no V2 visual migration.
4. Actual browser tests, fixed route profiling, measured payload/memory/frame time. Aim for 30 FPS older supported Android and 60 FPS capable desktop; report limitations.
5. Static solo build deployable on GitHub Pages with relative asset paths. No backend required for this slice.

[Graphics](graphics.md) · [Renderer](docs/renderer.md) · [Roadmap](docs/milestones.md)

A game server, climbing another player's rope, night, further items, puzzles, more vehicles, mini-games, creative plots and JSON/MCP remain in the roadmap, not part of this demo.
