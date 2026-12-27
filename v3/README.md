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
| Walking, jumping, wading, collisions, plant springs, rock and corn | same rules, rewritten from Blood in JavaScript |
| Legs that push off, brake and keep their way in a leap | new in v3; tests that compare with the original switch it off (`walker.momentum`) |
| Head shake, sway, lean and landing dip in one's own eyes | new in v3, off on devices that ask for less motion |
| Paw poses and movements | new in v3 |
| The Huahua, its wardrobe and the view from behind | new in v3, drawn by code after the logo of HUAHUA, as the owner asked |
| Binoculars, radio, lighter, rope | new in v3, drawn by code |
| Leaves, needles, ferns, grass, bark, stone, earth and moss | new in v3, drawn by code when the page starts, no downloaded art |
| Crowns, bushes, trunks, boulders, tufts, flowers | new shapes in the original places and sizes |
| Phones and tablets: sideways only, upright shows how to turn | new in v3 |
| Drawing: scenes, instancing, pond mirror, outlines, paper pass | rebuilt on Three.js |
| Real sun shadows, smooth ground light, sun in the sky, smoother edges, automatic resolution | new in v3 |

## Where things are

- `src/world/`: noise, land, planting
- `src/game/`: walker, plant springs, `kinds.js` the list of items, `items.js` picking up, using and throwing, `rope.js` the thrown rope, `watch.js` where the camera stands and how the running body shakes it
- `src/character/`: `shapes.js` paws and first items, `gear.js` the newer items and the kit to draw more, `paws.js` paw poses, `huahua.js` the dog's body, `looks.js` everything one can choose, `wardrobe.js` hair, faces and clothes, `moves.js` how it moves, `limbs.js` its skeleton and poses, `carry.js` how it holds each item
- `src/closet.js`: the screen for dressing the Huahua; `src/bag.js`: the backpack's bar
- `src/graphics/`: `valley.js` scenery and shadows, `small.js` paws and items, `dogs.js` draws a Huahua, `icons.js` the little pictures in the backpack's bar, `view.js` the camera and paper pass, `textures.js` the drawn leaves and surfaces, `models.js` the plant and rock shapes, `*.glsl.js` the paint
- `src/main.js`: input, on-screen texts, sound, the frame loop
- `tests/`: same input on both versions, results compared

Add `?quality=high` or `?quality=low` to the address to fix the picture quality. Without it, desktops
start on high and touch screens on low, and the picture gets less sharp when frames arrive late.
In the browser console, `sunvale.report()` shows frame times and `sunvale.stand(x, z, yaw, pitch)` moves you.

## Items and keys

| Item | Held with | Use it (F, or its button) |
| --- | --- | --- |
| Rock | one paw | throw it, or put it on the stone pile |
| Corn | one paw | eat it, throw it, or put it in the basket |
| Binoculars | two paws | F looks closer, F again lowers them |
| Radio | one paw | hold F to talk |
| Lighter | one paw | F lights it; it lights what you point at |
| Rope | one paw, two when thrown | throw one end at a tree or a tall boulder; E climbs, W and S go up and down; hold F to pull it back |

| Backpack | worn on the back | E puts it on; B, or its button in the bar, takes it off with everything inside |

E picks up, holding the mouse button throws, Q drops. All of them wait along the trail near the start.

Without the backpack you carry one thing. With it you carry five, shown in a bar at the bottom of the screen: keys 1 to 5,
the mouse wheel or a tap choose which one is in the paw. The bar paints its pictures from the items' own shapes, so a new
item needs none. Leaving the page drops what the bare paw holds; with the backpack on, nothing falls.

## Your Huahua

H, or the round dog button, opens the wardrobe: colour, hair, face, clothes and weight. Drag to turn the dog.
V shows it from behind while you walk, and the pond mirrors it. The look is kept in the browser.
In your own eyes the paws wear the coat's colour.

Every choice is one line in `CHOICES` in `src/character/looks.js`; buttons, saving and "Surprise me" follow from it.
A colour needs no more than that. A new shape, for example a hat called `fez`, also needs a drawing under the same
word in `PIECES.hat` in `src/character/wardrobe.js`. `npm test` fails when one is missing.

A look is a small plain object of words and one number, ready to send to other players later.
`new Dog(scene, valley)`, `dog.wear(look)`, `dog.stand(...)` and `dog.update(...)` put any Huahua anywhere.

## Add an item

One entry in `KINDS` in `src/game/kinds.js` is enough. The rules, paws, on-screen words, touch buttons
and sounds read it. A whistle, for example:

```js
{
  name: 'Whistle', places: [[-5.2, 0.6]],      // metres along the trail, metres to its side
  shape: whistle, radius: 0.02, lies: 0,       // `whistle` draws it, see below
  hold: { at: [0.2, -0.175, -0.48], ...fist, thick: 0.3 }, // palm towards you, toes round it
  seat: [-1.35, 0, 0], turn: [0, 0, 0], size: 1,
  use: { does: 'hold', word: 'Blow', sound: 'beep' }
}
```

`thick` is how far the toes close: half the thing's thickness divided by 0.064. Add `paws: 2` to hold it with both.

1. Draw it in `src/character/gear.js` with `box`, `ball`, `turned` (a profile spun round, like on a lathe) and
   `tube`: `export const whistle = mesh => ball(mesh, 0.02, [0.9, 0.7, 0.3])`.
2. Add the entry at the end of `KINDS`. The top of that file explains every field, and `zoom`, `light` and `line`
   give an item what the binoculars, the lighter and the rope do.
3. Run `npm test`. It checks every item in the list: complete, not on top of another, on the screen with its paws,
   and clear of the touch buttons. Then `npm run build` and look at it.

Something no other item does needs code as well: rules in `items.js`, and movements in `paws.js` if the poses are not enough.

## Limits

- Nobody else sees your Huahua yet, because there is no second player. You throw, climb and pull the rope alone, and the radio gives only static.
  `line.climbable()` in `rope.js` returns the rope's place as plain numbers, ready to send to another player later.
- There is no voice chat. The Huahua can already move its mouth (`acting.talk`), listen (`acting.listen`) and turn an ear
  to a voice (`acting.hear = [left, down]`), and waits for a voice to be connected.
- Night and caves are not built. The lighter shows best in the shade.

- Sunvale is a walking game. It has no wall-running, mid-air boost or launch momentum, and neither does the original.
- A page can turn the screen by itself only where the browser allows it (Android). iPhones show the request to turn.
- Checked in Chrome with software drawing. Speed on real graphics cards and phones is not measured yet.
