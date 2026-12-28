import * as shapes from '../character/goods.js'

// The small things of the village: everything that stands on a shelf, a table or a counter.
// They are kinds like any other, only shorter to write down, for they all share two grips:
// the fist round what is upright, as for corn, and the flat paw behind what is broad and thin.
//
// name    what the screen and a question can call it
// half    half its width, height and depth, in metres
// lies    its turn round x once it has been thrown; `even` when both sides will do
// radius  how high it lies then. Set down gently it stands on its foot again (`stands`)
// thick   how fat it is where the toes go round it; `low` how far below its middle that is, both in paw sizes
// colour  its own colour, unless the place where it waits gives it another one
export const fist = { toes: [-0.32, 0.33, -0.88], back: [0.92, 0.12, -0.28], elbow: [0.40, -0.40, -0.06], fan: 0.1 }
const flat = { toes: [-0.66, 0.6, -0.45], back: [0.42, -0.02, -0.91], elbow: [0.37, -0.5, -0.24], bend: 0.2, fan: 0.1, thumb: [-0.98, -0.98, 0.28] }
const QUARTER = Math.PI / 2

// Upright in the fist: `turn` shows its best side.
const upright = (name, half, thick, { low = 0, turn = 1.2, laid = false, colour = 'ffffff', ...more } = {}) => ({
  name, places: [], shape: shapes[more.shape ?? name.toLowerCase()], half, colour, goods: true, stands: !laid, radius: laid ? half[1] : Math.min(half[0], half[2]), lies: laid ? 0 : QUARTER, even: laid,
  hold: { at: [0.23, -0.15 - low * 0.02, -0.51], ...fist, thick }, seat: [-low, 0, 0], turn: laid ? [turn, 0, 0] : [0, turn, QUARTER], size: 1, ...more, ...typeof more.shape === 'string' && { shape: shapes[more.shape] }
})
// In front of the flat paw, its face to the eye. `face` turns it there, `out` is how thick it is.
const broad = (name, half, { out = half[2], lies = QUARTER, face = lies ? [QUARTER, 0, 0] : [Math.PI, 0, 0], colour = 'ffffff', aside = [0, 0], ...more } = {}) => ({
  name, places: [], half, colour, goods: true, radius: Math.max(0.012, lies ? half[2] : half[1]), lies, even: true,
  hold: { at: [0.215, -0.17, -0.5], ...flat }, seat: [aside[0], -0.98 - out / 0.064, -0.62 + aside[1]], turn: face, size: 1, ...more, shape: shapes[more.shape ?? name.toLowerCase()]
})
const round = { stands: false, lies: 0, even: false }

export const GOODS = [
  // Fruit and vegetables.
  upright('Apple', [0.043, 0.038, 0.043], 0.66, { low: 0.6, colour: 'd9483f', floats: true, lands: 'grass', stands: true }),
  upright('Orange', [0.043, 0.043, 0.043], 0.67, { low: 0.6, ...round, floats: true, lands: 'grass', colour: 'ef8f2e' }),
  upright('Lemon', [0.036, 0.052, 0.036], 0.56, { low: 0.5, stands: false, even: true, floats: true, lands: 'grass', colour: 'f4d23c' }),
  upright('Pear', [0.042, 0.05, 0.042], 0.62, { floats: true, lands: 'grass', colour: 'c3cf4a', low: 0.6 }),
  upright('Tomato', [0.041, 0.035, 0.041], 0.64, { low: 0.6, floats: true, lands: 'grass', colour: 'dc4030' }),
  upright('Banana', [0.03, 0.085, 0.022], 0.34, { stands: false, even: true, floats: true, lands: 'grass', colour: 'f5cf3f', turn: 2.6, low: 0.3 }),
  upright('Carrot', [0.026, 0.09, 0.026], 0.38, { stands: false, floats: true, lands: 'grass', colour: 'ec7f2c', low: 0.1 }),
  // From the oven.
  upright('Loaf', [0.095, 0.048, 0.056], 0.85, { laid: true, floats: true, lands: 'grass', colour: 'd3923f', turn: 0.5 }),
  upright('Bun', [0.045, 0.028, 0.045], 0.6, { low: 0.7, floats: true, lands: 'grass', colour: 'dc9c4a' }),
  upright('Cupcake', [0.04, 0.05, 0.04], 0.55, { lands: 'grass', low: 0.95 }),
  broad('Donut', [0.05, 0.02, 0.05], { out: 0.02, lies: 0, floats: true, lands: 'grass', aside: [-0.2, -0.3] }),
  broad('Cookie', [0.043, 0.008, 0.043], { out: 0.008, lies: 0, floats: true, lands: 'grass', colour: 'd9a05a', aside: [-0.2, -0.3] }),
  // Kitchen and table.
  upright('Mug', [0.034, 0.036, 0.034], 0.53, { low: 0.8, turn: 2.5, lands: 'click' }),
  broad('Plate', [0.094, 0.009, 0.094], { out: 0.009, lies: 0, lands: 'click', colour: '6f9fd0' }),
  broad('Bowl', [0.07, 0.032, 0.07], { out: 0.032, lies: 0, even: false, lands: 'click' }),
  upright('Glass', [0.044, 0.07, 0.044], 0.2, { low: 0.75, lands: 'click' }),
  upright('Teapot', [0.056, 0.055, 0.056], 0.8, { low: 0.5, turn: 2.7, lands: 'click', shape: 'teapot' }),
  upright('Pan', [0.074, 0.018, 0.074], 0.2, { laid: true, even: false, seat: [-1.5, 0, 0], turn: 0.4 }),
  upright('Bottle', [0.034, 0.112, 0.034], 0.54, { low: 0.4, floats: true, lands: 'click' }),
  upright('Jar', [0.05, 0.075, 0.05], 0.79, { low: 0.5, lands: 'click' }),
  upright('Tin', [0.045, 0.06, 0.045], 0.72, { low: 0.5, lands: 'click' }),
  upright('Carton', [0.036, 0.09, 0.036], 0.64, { low: 0.35, shape: 'carton', colour: '3f7fbf', turn: 0.85 }),
  upright('Packet', [0.05, 0.085, 0.045], 0.86, { low: 0.4, turn: 0.9 }),
  upright('Vase', [0.042, 0.06, 0.042], 0.6, { low: 0.5, lands: 'click' }),
  upright('Flowers', [0.045, 0.095, 0.045], 0.2, { stands: false, low: 0.8, lands: 'grass' }),
  upright('Candle', [0.037, 0.06, 0.037], 0.3, { low: 1 }),
  // School, office and play.
  broad('Book', [0.0635, 0.085, 0.02], { face: [QUARTER, 0, -0.1], floats: true }),
  broad('Letter', [0.06, 0.08, 0.003], { face: [QUARTER, 0, -0.1], lands: 'grass', floats: true }),
  upright('Pencil', [0.009, 0.088, 0.009], 0.16, { stands: false, low: 0.9, floats: true, lands: 'click' }),
  upright('Brush', [0.013, 0.09, 0.013], 0.18, { stands: false, low: 0.7, floats: true, lands: 'click' }),
  upright('Paint', [0.037, 0.036, 0.037], 0.6, { low: 0.8 }),
  upright('Globe', [0.067, 0.1, 0.06], 0.94, { low: -0.3, lies: 0.9 }),
  upright('Ball', [0.062, 0.062, 0.062], 0.97, { low: 0.8, ...round, shape: 'toyball', floats: true, lands: 'bounce' }),
  upright('Teddy', [0.045, 0.085, 0.04], 0.68, { shape: 'bear', low: 0.7, lands: 'grass', colour: 'c08a55', turn: 0.75 }),
  upright('Trophy', [0.044, 0.105, 0.044], 0.2, { low: 0.75, turn: 1.8, colour: 'e8b53c', lands: 'click' }),
  // Workshop and wardrobe.
  upright('Hammer', [0.035, 0.105, 0.02], 0.2, { stands: false, low: 0.75, colour: 'c8443c' }),
  upright('Wrench', [0.022, 0.1, 0.007], 0.2, { stands: false, even: true, low: 0.8, colour: 'b4bcc6', lands: 'click' }),
  upright('Dumbbell', [0.094, 0.046, 0.046], 0.21, { laid: true, turn: 0.6, colour: '6f7683' }),
  broad('Cloth', [0.095, 0.022, 0.082], { out: 0.022, lies: 0, lands: 'grass' }),
  broad('Helmet', [0.13, 0.066, 0.14], { out: 0.05, lies: 0, even: false, aside: [0, 0.25], face: [Math.PI, 0, 0], colour: 'd9382f' }),
  broad('Hat', [0.108, 0.045, 0.108], { out: 0.045, lies: 0, even: false, lands: 'grass' }),
  // Treats.
  upright('Popcorn', [0.052, 0.075, 0.052], 0.72, { low: 0.35, lands: 'grass', colour: 'd9483f' }),
  upright('Bone', [0.036, 0.081, 0.021], 0.24, { low: 0.9, stands: false, even: true, lands: 'click', colour: 'f6edd8', turn: 2.2 }),
  upright('Fish', [0.1, 0.045, 0.02], 0.46, { low: 0.9, laid: true, lies: QUARTER, radius: 0.02, floats: true, lands: 'grass', colour: '7fa8c0', turn: 0.4 })
]

// Colours have names, so that a question can ask for the red book.
export const COLOURS = { red: 'd9483f', blue: '3f7fbf', yellow: 'e6b23a', green: '4f9a57', purple: '8a5fb0', orange: 'e0803a', teal: '3aa0a0', pink: 'd8708f', white: 'f4efe2', brown: '8a5f42', black: '3c3f49', grey: 'aab2ba' }
const parts = n => [n >> 16, n >> 8 & 255, n & 255]
export const colourOf = hue => {
  const a = parts(hue)
  let least = Infinity, best = ''
  for (const [name, value] of Object.entries(COLOURS)) { const d = parts(parseInt(value, 16)).reduce((s, v, i) => s + (v - a[i]) ** 2, 0); if (d < least) { least = d; best = name } }
  return best
}
