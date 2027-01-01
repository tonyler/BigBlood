import { WICK, backpack, binoculars, coil, lighter, parachute, radio } from '../character/gear.js'
import { GOODS, colourOf, fist } from './goods.js'
import { dodgeball, marker, rod } from '../character/goods.js'

// Every thing a paw can pick up, one entry each. To add an item, add an entry here: the
// rules, paws, words, buttons and sounds all read it. See "Add an item" in v3/README.md.
//
// name     what the screen calls it
// places   where it waits: [along the trail, to its side], in metres
// shape    a function that draws it with the kit in character/gear.js, or a carved shape
// radius   how high it lies above the ground; it rolls and flies as a ball this big
// lies     its turn round x when at rest; `even` when both sides will do
// floats   stays on top of the ponds
// stores   the socket that takes it: 0 the basket, 1 the stone pile
// paws     1, or 2 to hold it with both
// hold     where the right paw goes, in the eye's space (right, up, back): `at`, where its
//          toes and its back point, the elbow, how far the toes close (bend) and spread (fan).
//          With two paws the left one mirrors it.
//          `thick` instead of bend: the toes close round something this thick, from its
//          middle to its skin, in paw sizes (0.064 m). `...fist`, from goods.js, is the grip for upright things.
// seat     the thing itself: one paw, against the palm in paw sizes, or with `thick` from the middle
//          of the grip (-1 up); two paws, in the eye's space
// turn     how it is turned there, round x, y and z
// use      what F does. does: 'eat', 'toggle' or 'hold'; word: the button; sounds; `pose`: the paw meanwhile
// zoom     how much closer the world looks while in use
// light    a light while in use: colour, strength and reach in metres
// line     it is a rope: throwing sends out one end
// worn     it goes on the back, so it needs no hold, seat or turn: 'pack' or 'chute'. There is one
//          back, so one thing at a time: putting another on puts the first one down
// carries  worn, and with this many slots for other things
//
// The small things of the village follow at the end. They are written down in goods.js.
export const ROCK = 0, CORN = 1, BINOCULARS = 2, RADIO = 3, LIGHTER = 4, ROPE = 5, PARACHUTE = 7

// Round the grip of something that points ahead: toes in front of it, thumb behind.
const grips = { toes: [-0.2, 0.05, -0.98], back: [0.96, 0.1, -0.2], elbow: [0.34, -0.5, -0.1], fan: 0.02 }

export const KINDS = [
  {
    name: 'Rock', places: [[-2, 0.45], [-2.7, -0.4], [-5.6, 0.45], [-9, -0.4]],
    shape: 'rock', radius: 0.07, lies: 0, stores: 1, lands: 'thud',
    hold: { at: [0.2, -0.2, -0.5], toes: [-0.3, 0.3, -0.9], back: [0.12, -0.92, -0.32], elbow: [0.36, -0.5, -0.2], bend: 0.55, fan: 0.12 },
    seat: [0, -1.62, -0.42], turn: [1.35, 0.6, 0], size: 1.05
  },
  {
    name: 'Corn', empty: 'Corn cob', places: [[-1.4, 0.45], [-3.9, -0.4], [-6.5, 0.45], [-12.5, -0.4]],
    shape: 'corn', radius: 0.045, lies: Math.PI / 2, even: true, floats: true, stores: 0, lands: 'grass',
    hold: { at: [0.23, -0.15, -0.51], ...fist, thick: 0.66 }, seat: [-0.5, 0, 0], turn: [0, 1.2, Math.PI / 2], size: 1.02,
    use: { does: 'eat', word: 'Eat', bites: 3, sound: 'bite', done: 'All eaten', pose: { at: [0.1, -0.12, -0.36], ...fist, elbow: [0.32, -0.45, -0.16], thick: 0.6 } }
  },
  {
    name: 'Binoculars', places: [[-0.6, 0.1]],
    shape: binoculars, radius: 0.04, lies: 0, paws: 2,
    hold: { at: [0.13, -0.15, -0.52], toes: [-0.8, 0.5, 0.3], back: [0.45, 0.8, 0.4], elbow: [0.34, -0.5, -0.18], bend: 0.5, fan: 0.16 },
    seat: [0, -0.165, -0.475], turn: [0.16, 0, 0], size: 1.05,
    use: { does: 'toggle', word: 'Look', stop: 'Lower', sound: 'pickup', pose: { at: [0.115, 0.04, -0.34], toes: [-0.8, 0.5, 0.3], back: [0.45, 0.8, 0.4], elbow: [0.38, -0.36, -0.12], bend: 0.5, fan: 0.16 } },
    zoom: 3.4
  },
  {
    name: 'Radio', places: [[-2.4, 0.95]],
    shape: radio, radius: 0.032, lies: -Math.PI / 2, lands: 'thud',
    hold: { at: [0.205, -0.135, -0.5], toes: [-0.8, 0.52, 0.02], back: [0.3, 0.06, -0.95], elbow: [0.37, -0.5, -0.24], bend: 0.9, fan: 0.02 },
    seat: [-0.35, -1.28, -0.35], turn: [0, Math.PI, Math.PI / 2], size: 0.98,
    use: { does: 'hold', word: 'Talk', sound: 'hiss', ends: 'beep', note: 'Only static. Nobody else is on the air', pose: { at: [0.125, -0.12, -0.36], toes: [-0.75, 0.62, 0.05], back: [0.36, 0.0, -0.93], elbow: [0.33, -0.46, -0.18], bend: 0.9, fan: 0.02 } }
  },
  {
    name: 'Lighter', places: [[-3.3, 0.35]],
    shape: lighter, radius: 0.026, lies: -Math.PI / 2,
    hold: { at: [0.215, -0.15, -0.5], ...fist, thick: 0.34 }, seat: [-1.15, 0, 0], turn: [0, 0.6, Math.PI / 2], size: 1.25,
    use: { does: 'toggle', word: 'Light', stop: 'Put out', sound: 'strike', ends: 'click', pose: { at: [0.17, -0.115, -0.54], ...fist, thick: 0.34 } },
    light: { at: WICK, colour: [1, 0.66, 0.28], strength: 1.5, reach: 5.5 }
  },
  {
    name: 'Rope', places: [[-4.7, -0.15]],
    shape: coil, radius: 0.05, lies: -Math.PI / 2,
    hold: { at: [0.23, -0.07, -0.53], ...fist, thick: 0.36 },
    seat: [0, 0, 0], turn: [0, 0, 0], hangs: true, size: 1.05, line: true,
    use: { does: 'hold', word: 'Pull', sound: 'creak' }
  },
  { name: 'Backpack', places: [[-1.7, -0.62]], shape: backpack, radius: 0.15, lies: 0, size: 1, lands: 'thud', worn: 'pack', carries: 5 },
  { name: 'Parachute', places: [[-2.0, -0.62]], shape: parachute, radius: 0.13, lies: 0, size: 1, lands: 'thud', worn: 'chute' },
  ...GOODS,
  // Only in the paintball place, where everybody has one in the paw: see game/paintball.js.
  {
    name: 'Paint marker', places: [], game: true, shape: marker, radius: 0.05, lies: Math.PI / 2, colour: 'ff5d3a',
    hold: { at: [0.17, -0.19, -0.44], ...grips, thick: 0.4 }, seat: [0, 0, 0], turn: [-0.051, -0.201, 1.48], size: 1.15,
    use: { does: 'hold', word: 'Aim', pose: { at: [0.17, -0.19, -0.44], ...grips, thick: 0.4 } }
  },
  // Only on the courts of the dodgeball hall: see game/dodgeball.js.
  {
    name: 'Dodgeball', places: [], game: true, shape: dodgeball, radius: 0.115, lies: 0, colour: 'e2483f', lands: 'bounce',
    hold: { at: [0.26, -0.255, -0.62], toes: [-0.3, 0.3, -0.9], back: [0.12, -0.92, -0.32], elbow: [0.36, -0.5, -0.2], bend: 0.4, fan: 0.16 },
    seat: [0, -1.63, -0.38], turn: [0.5, 0.4, 0.3], size: 0.7
  },
  // Wherever there is water: see game/fishing.js. Its middle is the grip, from there it is a good metre to the tip.
  {
    name: 'Fishing rod', places: [], shape: rod, half: [0.03, 0.25, 0.03], goods: true, colour: 'd9483f', radius: 0.05, lies: Math.PI / 2, even: true, floats: true, lands: 'grass',
    hold: { at: [0.23, -0.2, -0.5], toes: [-0.24, -0.78, -0.57], back: [0.97, -0.13, -0.22], elbow: [0.4, -0.42, -0.06], fan: 0.1, thick: 0.34 }, seat: [0, 0, 0], turn: [0, 1.2, Math.PI / 2], size: 1,
    use: { does: 'hold', word: 'Cast', pose: { at: [0.2, -0.13, -0.46], toes: [-0.29, -0.31, -0.91], back: [0.95, -0.01, -0.3], elbow: [0.4, -0.4, -0.06], fan: 0.1, thick: 0.34 } }
  }
]
export const nameOf = o => { const k = KINDS[o.kind]; return k.empty && o.bites >= k.use.bites ? k.empty : k.name }
// The number of a kind by its name.
const NUMBERS = new Map(KINDS.map((k, n) => [k.name, n]))
export const kindOf = name => { const n = NUMBERS.get(name); if (n === undefined) throw Error('No such thing: ' + name); return n }
// What a question can ask about: { name: 'Book', colour: 'red' }.
export const about = o => ({ name: nameOf(o), colour: KINDS[o.kind].goods ? colourOf(o.hue) : '' })
