import { both, paw, slab } from './truck.js'

// The drawing of the dune buggy: a small tub between four big tyres, pipes round the two seats, and
// its engine out in the open. Built looking along z with its left at x, like the truck.
const { sin, cos, PI } = Math
const DARK = 'dirty 34343c', BLACK = '26262d', IRON = 'metal 8a8f98', PIPE = 'metal d5d9dc', CREAM = 'dirty f4e8cc', SEAT = 'cloth 5a4638', ORANGE = 'f28a2e', YELLOW = 'f2b632'
const F = 1.22, R = -1.14                // the axles
export const FLAG = [-0.42, 0.98, -1.3]  // where the whip with the little flag is fastened

// `board`: it carries a surfboard on top.
export const buggy = (coat, board = false) => k => { tub(k, 'dirty ' + coat); cage(k, coat, board); motor(k); legs(k); inside(k) }

function tub(k, paint) {
  // One side, seen from outside, as corners z, y; it leans out towards the top.
  const w = (z, y) => (z > 0.6 ? 0.6 - (z - 0.6) * 0.27 : z < -0.75 ? 0.6 - (-0.75 - z) * 0.16 : 0.6) + (y - 0.33) * 0.12
  const side = (list, colour, thick = 0.035) => both(s => slab(k, list.map(([z, y]) => [s * w(z, y), y, z]), thick, colour, [s, 0, 0]))
  side([[0.6, 0.33], [0.6, 0.84], [0.42, 0.86], [0.16, 0.66], [-0.52, 0.66], [-0.75, 0.86], [-0.75, 0.33]], paint)
  side([[1.62, 0.42], [1.6, 0.62], [0.6, 0.84], [0.6, 0.33]], paint)
  side([[-0.75, 0.33], [-0.75, 0.86], [-1.5, 0.74], [-1.5, 0.42]], paint)
  const across = (a, b, colour, out, thick = 0.035) => slab(k, [[1, a], [-1, a], [-1, b], [1, b]].map(([s, [z, y]]) => [s * w(z, y), y, z]), thick, colour, out)
  across([0.42, 0.86], [0.6, 0.84], paint, [0, 1, 0]); across([0.6, 0.84], [1.6, 0.62], paint, [0, 1, 0.2]); across([1.6, 0.62], [1.62, 0.42], paint, [0, 0, 1]); across([1.62, 0.42], [0.6, 0.33], DARK, [0, -1, 0])
  across([-0.75, 0.86], [-0.79, 0.34], DARK, [0, 0, -1])
  k.box(0, 0.3, -0.12, 1.16, 0.05, 1.5, DARK); k.box(0, 0.36, -1.15, 0.5, 0.07, 0.8, BLACK)
  // A cream stripe over the nose, and the paw on it.
  slab(k, [[0.13, 0.845, 0.62], [-0.13, 0.845, 0.62], [-0.1, 0.636, 1.57], [0.1, 0.636, 1.57]], 0.012, CREAM, [0, 1, 0.2])
  k.within(0, 0.742, 1.13, 0, () => paw(k, 0.13, YELLOW, '4a3420'), { tip: 12.4 })
  both(s => {
    // Round lamps on stalks, like a frog's eyes, and a bent pipe in front.
    k.bar([s * 0.27, 0.62, 1.42], [s * 0.29, 0.78, 1.44], 0.02, IRON, 6)
    k.within(s * 0.29, 0.86, 1.4, 0, () => { k.lathe(0, 0, 0, [[0, -0.09], [0.07, -0.08], [0.115, 0], [0.12, 0.05], [0.1, 0.05]], PIPE, { sides: 18, smooth: true }); k.drum(0, 0.035, 0, 0.1, 0.02, 'glow fff3c4', { sides: 18 }) }, { tip: 90 })
    k.bar([s * 0.3, 0.42, 1.6], [s * 0.34, 0.44, 1.76], 0.024, PIPE, 7); k.bar([s * 0.34, 0.44, 1.76], [s * 0.2, 0.62, 1.74], 0.024, PIPE, 7)
    k.bar([s * 0.62, 0.36, 0.55], [s * 0.72, 0.36, 0.4], 0.024, PIPE, 7); k.bar([s * 0.72, 0.36, 0.4], [s * 0.72, 0.36, -0.55], 0.03, PIPE, 7); k.bar([s * 0.72, 0.36, -0.55], [s * 0.62, 0.36, -0.7], 0.024, PIPE, 7)
  })
  k.bar([-0.2, 0.62, 1.74], [0.2, 0.62, 1.74], 0.024, PIPE, 7); k.bar([-0.34, 0.44, 1.76], [0.34, 0.44, 1.76], 0.024, PIPE, 7)
}

function cage(k, coat, board) {
  const P = 0.027, pipe = (a, b) => k.bar(a, b, P, PIPE, 8), top = 1.6
  both(s => {
    pipe([s * 0.6, 0.84, 0.5], [s * 0.5, top, 0.02]); pipe([s * 0.5, top, 0.02], [s * 0.5, top, -0.6])
    pipe([s * 0.5, top, -0.6], [s * 0.62, 0.8, -0.76]); pipe([s * 0.5, top, -0.6], [s * 0.42, 0.8, -1.46])
    pipe([s * 0.555, 1.2, -0.68], [s * 0.45, 1.2, -1.04])
    for (const p of [[0.5, top, 0.02], [0.5, top, -0.6]]) k.ball(s * p[0], p[1] - 0.034, p[2], 0.034, PIPE, { sides: 8 })
  })
  for (const [y, z, x] of [[top, 0.02, 0.5], [top, -0.6, 0.5], [1.2, -0.68, 0.555]]) pipe([-x, y, z], [x, y, z])
  // A sheet against the sun, tied to the pipes, in two colours.
  for (let i = 0; i < 6; i++) k.box((i - 2.5) * 0.15, top + 0.022, -0.29, 0.15, 0.014, 0.56, 'cloth ' + (i % 2 ? 'fff3dc' : coat), { bevel: 0 })
  // Two lamps to look far with.
  if (!board) both(s => k.within(s * 0.26, top + 0.1, 0.03, 0, () => { k.lathe(0, 0, 0, [[0, -0.07], [0.05, -0.06], [0.08, 0.03], [0.07, 0.03]], BLACK, { sides: 14, smooth: true }); k.drum(0, 0.018, 0, 0.068, 0.014, 'glow ffe2a0', { sides: 14 }) }, { tip: 90 }))
  else {
    const line = [[0, -1.15], [0.17, -0.98], [0.24, -0.5], [0.25, 0.1], [0.2, 0.62], [0.1, 0.98], [0, 1.1]], shape = [...line, ...line.slice(1, -1).reverse().map(([x, z]) => [-x, z])]
    k.within(0.04, top + 0.075, -0.3, 3, () => {
      slab(k, shape.map(([x, z]) => [x, 0.03, z]), 0.05, 'wet f6ead0', [0, 1, 0])
      slab(k, [[0.045, 0.034, -1.0], [-0.045, 0.034, -1.0], [-0.045, 0.034, 0.95], [0.045, 0.034, 0.95]], 0, 'e8574a', [0, 1, 0]); slab(k, [[0.235, 0.038, 0.12], [-0.235, 0.038, 0.12], [-0.215, 0.038, 0.36], [0.215, 0.038, 0.36]], 0, YELLOW, [0, 1, 0])
      k.within(0, -0.02, -0.92, 0, () => slab(k, [[0, 0, 0.12], [0, 0, -0.08], [0, -0.16, -0.14]], 0.012, BLACK, [1, 0, 0]))
    })
    for (const z of [-0.02, -0.58]) k.bar([-0.24, top + 0.112, z], [0.32, top + 0.112, z], 0.012, 'cloth 7a4a2c', 5)
  }
}

function motor(k) {
  k.box(0, 0.44, -1.14, 0.42, 0.3, 0.5, 'metal 9aa0a8', { bevel: 0.04 }); k.box(0, 0.74, -1.14, 0.3, 0.1, 0.34, BLACK, { bevel: 0.03 })
  // Fins on either side, a big fan at the back with a belt, two pipes that turn up.
  both(s => {
    for (let i = 0; i < 6; i++) k.box(s * 0.31, 0.47 + i * 0.042, -1.14, 0.2, 0.016, 0.4, IRON, { bevel: 0 })
    k.box(s * 0.31, 0.46, -1.14, 0.12, 0.24, 0.32, DARK)
    k.bar([s * 0.3, 0.46, -1.3], [s * 0.3, 0.42, -1.66], 0.035, PIPE, 9); k.bar([s * 0.3, 0.42, -1.66], [s * 0.3, 0.78, -1.86], 0.04, PIPE, 9); k.within(s * 0.3, 0.78, -1.86, 0, () => k.drum(0, 0, 0, 0.03, 0.012, BLACK, { sides: 9, bevel: 0 }), { tip: -29 })
    k.box(s * 0.44, 0.58, -1.53, 0.12, 0.12, 0.05, BLACK, { bevel: 0.02 }); k.box(s * 0.44, 0.605, -1.55, 0.085, 0.07, 0.03, 'glow b32a22')
  })
  k.within(0, 0.66, -1.42, 180, () => { k.lathe(0, 0, 0, [[0.2, -0.05], [0.2, 0.04], [0.17, 0.04], [0.17, -0.05]], ORANGE, { sides: 20 }); k.drum(0, -0.03, 0, 0.17, 0.02, BLACK, { sides: 18 }); for (let i = 0; i < 6; i++) k.within(0, 0, 0, i * 60, () => k.box(0.09, -0.005, 0, 0.13, 0.012, 0.05, IRON, { roll: 14, bevel: 0 })); k.drum(0, 0, 0, 0.035, 0.05, ORANGE, { sides: 10 }) }, { tip: 90 })
  k.lathe(0, 0.84, -1.1, [[0.05, 0], [0.05, 0.05], [0.13, 0.07], [0.13, 0.15], [0, 0.17]], PIPE, { sides: 16 })
  k.bar([-0.62, 0.52, -1.56], [0.62, 0.52, -1.56], 0.028, PIPE, 8); both(s => k.bar([s * 0.45, 0.5, -1.2], [s * 0.45, 0.52, -1.56], 0.022, PIPE, 7))
  k.bar([FLAG[0], 0.54, -1.52], [FLAG[0], FLAG[1], FLAG[2]], 0.014, IRON, 6)
}

// Long arms out to the wheels, and a spring on each.
const legs = k => {
  for (const z of [F, R]) both(s => {
    for (const d of [-0.2, 0.2]) { k.bar([s * 0.34, 0.4, z + d], [s * 0.72, 0.4, z], 0.022, PIPE, 6); k.bar([s * 0.36, 0.55, z + d * 0.8], [s * 0.7, 0.47, z], 0.017, IRON, 6) }
    let was = null
    const high = z > 0 ? 0.68 : 0.76
    k.bar([s * 0.6, 0.42, z], [s * 0.44, high, z], 0.018, IRON, 6)
    for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * 4.5 * 2 * PI, p = [s * (0.6 - 0.16 * t) + 0.05 * cos(a), 0.42 + (high - 0.42) * t, z + 0.05 * sin(a)]; if (was) k.bar(was, p, 0.012, ORANGE, 5); was = p }
  })
}

function inside(k) {
  both(s => {
    const x = s * 0.31
    k.box(x, 0.35, -0.24, 0.44, 0.105, 0.46, SEAT, { bevel: 0.04 }); k.box(x, 0.39, -0.55, 0.44, 0.56, 0.1, SEAT, { bevel: 0.04, tip: -10 })
    both(t => k.box(x + t * 0.1, 0.42, -0.488, 0.05, 0.5, 0.02, ORANGE, { tip: -10 }))
    k.within(x * 1.05, 0.78, 0.375, 0, () => { k.drum(0, 0, 0, 0.055, 0.02, BLACK, { sides: 16 }); k.drum(0, 0.012, 0, 0.045, 0.01, s > 0 ? 'f8e8c4' : YELLOW, { sides: 14, bevel: 0 }) }, { tip: -80 })
  })
  k.box(0, 0.7, 0.42, 1.18, 0.15, 0.07, BLACK, { bevel: 0.02 }); k.bar([0.31, 0.78, 0.4], [0.31, 0.89, 0.1], 0.024, BLACK, 7)
  k.bar([0, 0.35, 0.08], [0.02, 0.62, 0.02], 0.012, IRON, 6); k.ball(0.02, 0.6, 0.02, 0.034, 'f8e8c4', { sides: 10 })
  // To hold on to, for whoever rides along.
  k.bar([-0.42, 0.86, 0.36], [-0.2, 0.86, 0.36], 0.014, PIPE, 6); for (const x of [-0.42, -0.2]) k.bar([x, 0.8, 0.4], [x, 0.86, 0.36], 0.014, PIPE, 6)
}
// The lights that go on when it brakes.
export const stopping = k => both(s => k.box(s * 0.44, 0.6, -1.562, 0.095, 0.08, 0.03, 'glow ff5c48'))

// A fat tyre for sand, with paddles, on a deep bright rim.
export const tyre = k => k.within(0, 0, 0, 0, () => {
  k.lathe(0, 0, 0, [[0.18, -0.13], [0.27, -0.155], [0.35, -0.14], [0.385, -0.09], [0.385, 0.09], [0.35, 0.14], [0.27, 0.155], [0.18, 0.13]], 'dirty 2b2b31', { sides: 24 })
  for (let i = 0; i < 16; i++) k.within(0, 0, 0, i * 22.5, () => { for (const s of [-1, 1]) k.box(0.385, s * 0.062 - 0.055, s * 0.012, 0.034, 0.11, 0.045, 'dirty 232329', { bevel: 0, turn: s * 16 }) })
  for (const s of [-1, 1]) {
    k.lathe(0, 0, 0, [[0.17, s * 0.03], [0.19, s * 0.125], [0.225, s * 0.145], [0.235, s * 0.12]], CREAM, { sides: 20 })
    k.drum(0, s > 0 ? 0.03 : -0.045, 0, 0.18, 0.015, IRON, { sides: 18, bevel: 0 }); k.drum(0, s > 0 ? 0.045 : -0.095, 0, 0.055, 0.05, YELLOW, { sides: 10, bevel: 0.008 })
    for (let i = 0; i < 5; i++) k.within(0, 0, 0, i * 72, () => k.drum(0.11, s > 0 ? 0.045 : -0.055, 0, 0.022, 0.01, BLACK, { sides: 8, bevel: 0 }))
  }
}, { roll: 90 })
