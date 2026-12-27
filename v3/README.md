# BigBlood: Sunvale in Three.js

The Sunvale valley walk, moved from Blood and hand-written WebGL to plain JavaScript and Three.js.
This is the main BigBlood, live at https://tonyler.github.io/BigBlood/. The `/v3/` address plays the same files.
The original Blood game is kept at https://tonyler.github.io/BigBlood/v1/.

## Run it

```sh
cd v3
npm install      # Three.js, the only dependency
npm test         # compares the port with the original walk.wasm
npm run build    # copies the game and Three.js into ../site/v3, and the page to ../site/index.html
npm run dev      # serves ../site; open http://localhost:8000/
```

There is no bundler. `build.mjs` copies files, and GitHub Pages serves `site/` as it is.
Edit `v3/`, run the build, and commit both.

## What came over, what is new

| Part | Status |
| --- | --- |
| Recorded sounds, sound code, credits | reused as they were |
| Page, on-screen texts, touch buttons, controls | reused, small edits |
| Paint recipes for water, sky, mountains, paws, items, ink lines | reused, extended |
| Valley shape, planting seed, sizes, speeds, throw strength, sockets | same numbers, rewritten from Blood in JavaScript |
| Walking, jumping, wading, collisions, plant springs, items, paw poses | same rules, rewritten from Blood in JavaScript |
| Leaves, needles, ferns, grass, bark, stone, earth and moss | new in v3, drawn by code when the page starts, no downloaded art |
| Crowns, bushes, trunks, boulders, tufts, flowers | new shapes in the original places and sizes |
| Phones and tablets: sideways only, upright shows how to turn | new in v3 |
| Drawing: scenes, instancing, pond mirror, outlines, paper pass | rebuilt on Three.js |
| Real sun shadows, smooth ground light, sun in the sky, smoother edges, automatic resolution | new in v3 |

## Where things are

- `src/world/`: noise, land, planting
- `src/game/`: walker, items, plant springs
- `src/character/`: paw and item shapes, paw poses
- `src/graphics/`: `valley.js` scenery and shadows, `small.js` paws and items, `view.js` the camera and paper pass, `textures.js` the drawn leaves and surfaces, `models.js` the plant and rock shapes, `*.glsl.js` the paint
- `src/main.js`: input, on-screen texts, sound, the frame loop
- `tests/`: same input on both versions, results compared

Add `?quality=high` or `?quality=low` to the address to fix the picture quality. Without it, desktops
start on high and touch screens on low, and the picture gets less sharp when frames arrive late.
In the browser console, `sunvale.report()` shows frame times and `sunvale.stand(x, z, yaw, pitch)` moves you.

## Limits

- Sunvale is a walking game. It has no wall-running, mid-air boost or launch momentum, and neither does the original.
- A page can turn the screen by itself only where the browser allows it (Android). iPhones show the request to turn.
- Checked in Chrome with software drawing. Speed on real graphics cards and phones is not measured yet.
