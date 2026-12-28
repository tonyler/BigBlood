import { both, paw, slab } from './truck.js'

// The drawings of the jet ski and the motorboat. Built looking along z with their left at x, like
// the cars. A hull is a row of ribs from the stern to the bow, with sheets laid from rib to rib.
const DARK = '34343c', BLACK = '26262d', IRON = 'metal 8a8f98', PIPE = 'metal d5d9dc', CREAM = 'f8ecd2', SEAT = 'cloth 5a4638', ORANGE = 'f28a2e', YELLOW = 'f2b632', WOOD = 'planks a8713f', LIGHT = 'planks c69255'

// A sheet over many ribs: `a` and `b` give both of its edges at each of them.
const laid = (k, ribs, a, b, colour, out, thick = 0.03) => both(s => {
  const side = ([x, y, z]) => [s * x, y, z], way = [s * out[0], out[1], out[2]]
  for (let i = 0; i + 1 < ribs.length; i++) {
    const p = side(a(ribs[i])), q = side(a(ribs[i + 1])), r = side(b(ribs[i + 1])), t = side(b(ribs[i]))
    slab(k, [p, q, r], thick, colour, way); slab(k, [p, r, t], thick, colour, way)
  }
})
const across = (k, ribs, at, colour, out, thick = 0.03) => { for (let i = 0; i + 1 < ribs.length; i++) { const [x, y, z] = at(ribs[i]), [u, v, w] = at(ribs[i + 1]); slab(k, [[x, y, z], [-x, y, z], [-u, v, w], [u, v, w]], thick, colour, out) } }
const rail = (k, ribs, at, r, colour) => both(s => { for (let i = 0; i + 1 < ribs.length; i++) { const [x, y, z] = at(ribs[i]), [u, v, w] = at(ribs[i + 1]); k.bar([s * x, y, z], [s * u, v, w], r, colour, 7) } })

// ---- The jet ski -------------------------------------------------------------------------
// [z, keel, chine out, chine up, edge out, edge up]
const SKI = [[-1.12, 0.03, 0.36, 0.22, 0.42, 0.38], [-0.5, 0, 0.4, 0.22, 0.46, 0.39], [0.1, 0, 0.4, 0.24, 0.46, 0.41], [0.55, 0.05, 0.33, 0.28, 0.41, 0.45], [0.9, 0.16, 0.2, 0.36, 0.28, 0.5], [1.18, 0.38, 0.03, 0.47, 0.08, 0.56]]
export const jet = coat => k => {
  const paint = coat, z = r => r[0], keel = r => [0, r[1], z(r)], chine = r => [r[2], r[3], z(r)], edge = r => [r[4], r[5], z(r)]
  laid(k, SKI, keel, chine, CREAM, [0.4, -1, 0]); laid(k, SKI, chine, edge, paint, [1, 0, 0])
  across(k, [SKI[0], [-1.121, 0.03, 0, 0, 0, 0]], r => [r[4], r[5], z(r)], paint, [0, 1, 0], 0.001)
  slab(k, [[0, 0.03, -1.12], [0.36, 0.22, -1.12], [0.42, 0.38, -1.12], [-0.42, 0.38, -1.12], [-0.36, 0.22, -1.12]], 0.03, DARK, [0, 0, -1])
  rail(k, SKI, r => [r[4] + 0.004, r[5], z(r)], 0.03, BLACK)
  k.ball(0, 0.528, 1.19, 0.05, BLACK, { sides: 9 })
  // The deck is low where the feet stand, with a rubber mat.
  const deck = SKI.slice(0, 5)
  across(k, deck, r => [r[4] - 0.01, r[5] - 0.01, z(r)], paint, [0, 1, 0])
  both(s => slab(k, [[s * 0.42, 0.392, -0.45], [s * 0.42, 0.41, 0.1], [s * 0.16, 0.41, 0.1], [s * 0.16, 0.392, -0.45]], 0.008, DARK, [0, 1, 0]))
  slab(k, [[0.36, 0.388, -1.08], [-0.36, 0.388, -1.08], [-0.38, 0.394, -0.8], [0.38, 0.394, -0.8]], 0.008, DARK, [0, 1, 0])
  // The saddle: a long cushion on a narrow hump, a step up for the second one.
  const hump = [[-0.82, 0.15, 0.55, 0.19], [-0.45, 0.13, 0.55, 0.17], [0.0, 0.115, 0.53, 0.15], [0.24, 0.14, 0.56, 0.2]]
  laid(k, hump, r => [r[3], 0.385, r[0]], r => [r[1], r[2], r[0]], paint, [1, 0.2, 0])
  slab(k, [[0.19, 0.38, -0.82], [0.15, 0.55, -0.82], [-0.15, 0.55, -0.82], [-0.19, 0.38, -0.82]], 0.02, paint, [0, 0, -1])
  k.box(0, 0.5, -0.14, 0.255, 0.085, 0.5, SEAT, { bevel: 0.04, tip: -1.5 }).box(0, 0.515, -0.58, 0.29, 0.09, 0.46, SEAT, { bevel: 0.042 })
  k.box(0, 0.605, -0.375, 0.24, 0.028, 0.045, ORANGE, { bevel: 0.012 }).box(0, 0.6, -0.8, 0.26, 0.05, 0.05, ORANGE, { bevel: 0.02 })
  // Something to hold on to behind it.
  both(s => { k.bar([s * 0.15, 0.5, -0.8], [s * 0.15, 0.62, -0.95], 0.016, PIPE, 7); k.ball(s * 0.15, 0.606, -0.95, 0.016, PIPE, { sides: 7 }) }); k.bar([-0.15, 0.62, -0.95], [0.15, 0.62, -0.95], 0.016, PIPE, 7)
  // The hood, from the bars down to the nose.
  const hood = [[0.2, 0.2, 0.74, 0.3], [0.42, 0.22, 0.78, 0.36], [0.7, 0.19, 0.7, 0.32], [0.95, 0.11, 0.6, 0.22], [1.16, 0.03, 0.545, 0.06]], foot = r => 0.4 + 0.12 * Math.max(0, r[0] - 0.2)
  laid(k, hood, r => [r[3], foot(r), r[0]], r => [r[1], r[2], r[0]], paint, [1, 0.4, 0]); across(k, hood, r => [r[1], r[2], r[0]], paint, [0, 1, 0.1])
  slab(k, [[0.3, 0.4, 0.2], [0.2, 0.74, 0.2], [-0.2, 0.74, 0.2], [-0.3, 0.4, 0.2]], 0.02, DARK, [0, 0, -1])
  // A cream stripe, the paw, and two eyes that shine.
  const on = (a, b) => slab(k, [[0.055, a[1] + 0.008, a[0]], [-0.055, a[1] + 0.008, a[0]], [-0.05, b[1] + 0.008, b[0]], [0.05, b[1] + 0.008, b[0]]], 0.012, CREAM, [0, 1, 0.1])
  on([0.42, 0.78], [0.7, 0.7]); on([0.7, 0.7], [0.95, 0.6])
  k.within(0, 0.752, 0.56, 0, () => paw(k, 0.1, YELLOW, '4a3420'), { tip: 16 })
  both(s => {
    k.within(s * 0.2, 0.6, 0.86, s * 26, () => { k.lathe(0, 0, 0, [[0, -0.06], [0.05, -0.04], [0.062, 0.02], [0.052, 0.02]], BLACK, { sides: 14, smooth: true }); k.drum(0, 0.008, 0, 0.05, 0.014, 'glow fff3c4', { sides: 14 }) }, { tip: 84 })
    // Mirrors like ears.
    k.bar([s * 0.2, 0.74, 0.46], [s * 0.3, 0.86, 0.44], 0.012, BLACK, 6); k.within(s * 0.33, 0.9, 0.44, 0, () => { k.box(0, -0.045, 0, 0.115, 0.09, 0.04, paint, { bevel: 0.02 }); k.box(0, -0.032, -0.022, 0.09, 0.065, 0.006, 'metal dfe8ee', { bevel: 0 }) })
    k.box(s * 0.462, 0.31, -0.2, 0.012, 0.045, 0.7, YELLOW, { bevel: 0, roll: -s * 19 })
  })
  slab(k, [[0.17, 0.775, 0.43], [-0.17, 0.775, 0.43], [-0.13, 0.9, 0.33], [0.13, 0.9, 0.33]], 0.012, DARK, [0, 1, 1])
  k.within(0, 0.775, 0.315, 0, () => { k.drum(0, 0, 0, 0.055, 0.016, BLACK, { sides: 16 }); k.drum(0, 0.012, 0, 0.043, 0.01, CREAM, { sides: 14, bevel: 0 }) }, { tip: -38 })
  // Where the water comes out.
  k.within(0, 0.15, -1.1, 0, () => { k.lathe(0, 0, 0, [[0.05, 0.02], [0.095, 0], [0.085, -0.13], [0.06, -0.13]], IRON, { sides: 14 }) }, { tip: 90 })
}
// The bars turn by themselves, about the post they stand on.
export const bars = k => {
  k.bar([0, -0.26, 0.1], [0, -0.01, 0], 0.034, BLACK, 9); k.box(0, -0.035, 0.005, 0.15, 0.06, 0.075, ORANGE, { bevel: 0.025 })
  k.bar([-0.24, 0, 0], [0.24, 0, 0], 0.013, PIPE, 7)
  both(s => { k.bar([s * 0.135, 0, 0], [s * 0.25, 0, 0], 0.021, BLACK, 9); k.bar([s * 0.12, 0, 0.012], [s * 0.225, 0.004, 0.05], 0.006, PIPE, 5) })
}

// ---- The motorboat ------------------------------------------------------------------------
const HULL = [[-2.2, 0.02, 0.74, 0.24, 0.86, 0.94], [-1.2, 0, 0.8, 0.24, 0.94, 0.95], [0, 0, 0.82, 0.26, 0.95, 0.98], [0.8, 0.02, 0.74, 0.32, 0.9, 1.02], [1.45, 0.12, 0.55, 0.42, 0.74, 1.08], [2.0, 0.32, 0.3, 0.56, 0.47, 1.14], [2.5, 0.72, 0.02, 0.86, 0.05, 1.21]]
const FLOOR = 0.52
export const boat = coat => k => {
  const paint = coat, z = r => r[0], chine = r => [r[2], r[3], z(r)], edge = r => [r[4], r[5], z(r)], part = (r, t) => [r[2] + (r[4] - r[2]) * t, r[3] + (r[5] - r[3]) * t, z(r)]
  laid(k, HULL, r => [0, r[1], z(r)], chine, CREAM, [0.4, -1, 0]); laid(k, HULL, chine, r => part(r, 0.72), paint, [1, 0, 0], 0.045); laid(k, HULL, r => part(r, 0.72), edge, CREAM, [1, 0, 0], 0.045)
  slab(k, [[0, 0.02, -2.2], [0.74, 0.24, -2.2], [0.86, 0.94, -2.2], [-0.86, 0.94, -2.2], [-0.74, 0.24, -2.2]], 0.05, paint, [0, 0, -1])
  // A rail of wood all the way round, and one of rubber below it.
  rail(k, HULL, r => [r[4], r[5] + 0.012, z(r)], 0.042, WOOD); k.bar([-0.86, 0.952, -2.2], [0.86, 0.952, -2.2], 0.042, WOOD, 7); k.ball(0, 1.17, 2.51, 0.055, 'metal d5d9dc', { sides: 10 })
  // The floor, inside the sheets of the hull.
  const at = (r, y) => { const t = (y - r[3]) / (r[5] - r[3]); return [r[2] + (r[4] - r[2]) * t - 0.05, y, z(r)] }
  across(k, [[-2.16, ...HULL[0].slice(1)], ...HULL.slice(1, 5)], r => at(r, FLOOR), LIGHT, [0, 1, 0], 0.03)
  // The deck in front: long boards, and a cream one down the middle.
  const front = [[0.66, 0, 0, 0, 0.905, 1.01], ...HULL.slice(3)], deck = r => [r[4] - 0.01, r[5], z(r)]
  across(k, front, deck, WOOD, [0, 1, 0], 0.03)
  for (let i = 0; i + 1 < front.length; i++) { const [a, b] = [front[i], front[i + 1]], w = i < front.length - 2 ? 0.07 : 0.03; slab(k, [[0.07, a[5] + 0.008, z(a)], [-0.07, a[5] + 0.008, z(a)], [-w, b[5] + 0.008, z(b)], [w, b[5] + 0.008, z(b)]], 0.012, CREAM, [0, 1, 0]) }
  k.within(0, 1.063, 1.12, 0, () => paw(k, 0.15, YELLOW, '4a3420'), { tip: -5 })
  // The board with the clocks; the wheel hangs in front of it.
  slab(k, [[0.86, FLOOR, 0.7], [0.88, 1.0, 0.66], [-0.88, 1.0, 0.66], [-0.86, FLOOR, 0.7]], 0.03, WOOD, [0, 0, -1])
  both(s => { for (const [x, r] of [[0.3, 0.05], [0.42, 0.065], [0.54, 0.05]]) k.within(s * x, 0.9, 0.655, 0, () => { k.drum(0, 0, 0, r, 0.016, BLACK, { sides: 16 }); k.drum(0, 0.012, 0, r * 0.8, 0.01, s > 0 ? CREAM : YELLOW, { sides: 14, bevel: 0 }) }, { tip: -86 }) })
  k.bar([0.4, 0.84, 0.66], [0.4, 1.15, 0.385], 0.022, BLACK, 7); k.box(0, 0.86, 0.6, 0.06, 0.13, 0.12, BLACK, { bevel: 0.02 }); k.bar([0, 0.98, 0.58], [0, 1.08, 0.53], 0.012, IRON, 6); k.ball(0, 1.065, 0.525, 0.03, 'e8574a', { sides: 10 })
  // The frame of the windscreen.
  const low = [[0.84, 1.02, 0.72], [0.3, 1.03, 0.98]], high = [[0.76, 1.27, 0.52], [0.28, 1.3, 0.76]]
  both(s => { const p = q => [s * q[0], q[1], q[2]]; k.bar(p(low[0]), p(high[0]), 0.018, PIPE, 7); k.bar(p(high[0]), p(high[1]), 0.016, PIPE, 7); k.bar(p(low[1]), p(high[1]), 0.013, PIPE, 7); k.bar(p(low[0]), p(low[1]), 0.016, PIPE, 7) })
  k.bar([-0.28, 1.3, 0.76], [0.28, 1.3, 0.76], 0.016, PIPE, 7); k.bar([-0.3, 1.03, 0.98], [0.3, 1.03, 0.98], 0.016, PIPE, 7)
  // Two seats in front, a bench behind, a locker over the stern.
  both(s => {
    k.box(s * 0.4, FLOOR, 0.07, 0.4, 0.1, 0.4, CREAM, { bevel: 0.02 }).box(s * 0.4, FLOOR + 0.095, 0.07, 0.46, 0.1, 0.46, SEAT, { bevel: 0.045 }).box(s * 0.4, FLOOR + 0.16, -0.235, 0.46, 0.5, 0.09, SEAT, { bevel: 0.04, tip: -9 }).box(s * 0.4, 1.1, -0.27, 0.4, 0.05, 0.1, ORANGE, { bevel: 0.02, tip: -9 })
    k.box(s * 0.4, FLOOR + 0.095, -0.97, 0.74, 0.1, 0.46, SEAT, { bevel: 0.045 }).box(s * 0.4, FLOOR + 0.16, -1.28, 0.74, 0.46, 0.09, SEAT, { bevel: 0.04, tip: -9 })
    // Cleats and two soft bumpers.
    for (const [x, y, z] of [[0.85, 1.0, -1.7], [0.6, 1.115, 1.6]]) { k.bar([s * x, y, z - 0.08], [s * x, y, z + 0.08], 0.014, PIPE, 6); k.box(s * x, y - 0.05, z, 0.03, 0.05, 0.05, PIPE, { bevel: 0.008 }) }
    for (const z of [-0.75, 0.45]) { k.lathe(s * 1.035, 0.4, z, [[0, 0], [0.06, 0.03], [0.075, 0.1], [0.075, 0.3], [0.05, 0.37], [0.02, 0.4]], 'fff6e2', { sides: 12, smooth: true }); k.bar([s * 1.03, 0.79, z], [s * 0.965, 1.0, z], 0.009, 'c9a86a', 5) }
  })
  k.box(0, FLOOR, -0.97, 1.5, 0.1, 0.4, CREAM, { bevel: 0.02 })
  k.box(0, FLOOR, -1.72, 1.6, 0.36, 0.7, CREAM, { bevel: 0.03 }); for (let i = 0; i < 5; i++) k.box((i - 2) * 0.315, 0.88, -1.72, 0.3, 0.03, 0.72, i % 2 ? WOOD : LIGHT, { bevel: 0.01 })
  k.lathe(0.42, 0.912, -1.7, [[0.17, 0], [0.19, 0.04], [0.17, 0.08], [0.09, 0.08], [0.075, 0.01]], 'e2cfa0', { sides: 14 })
  // Lamps: green to the right, red to the left, as on every ship.
  both(s => k.box(s * 0.3, 1.165, 2.02, 0.07, 0.05, 0.1, s > 0 ? 'glow ff5c48' : 'glow 5ce08a', { bevel: 0.02 }))
}
// What the engine hangs from turns with the wheel: it is drawn from there.
export const MOTOR = [0, 0.98, -2.33]
export const motor = coat => k => {
  k.box(0, -0.34, 0.06, 0.26, 0.36, 0.1, DARK, { bevel: 0.02 })
  k.box(0, -0.02, -0.12, 0.36, 0.34, 0.5, coat, { bevel: 0.09 }).box(0, 0.13, -0.12, 0.375, 0.05, 0.515, CREAM, { bevel: 0.02 }).box(0, -0.09, -0.12, 0.3, 0.09, 0.42, BLACK, { bevel: 0.03 })
  k.board([[-0.1, -0.1], [0.12, -0.1], [0.08, -0.8], [0.02, -1.22], [-0.05, -1.22], [-0.14, -0.8]].map(([a, b]) => [a, b]), -0.045, 0.045, DARK)
  k.box(0, -0.84, -0.13, 0.26, 0.02, 0.32, DARK, { bevel: 0.006 })
  k.within(0, -1.08, -0.1, 0, () => { k.lathe(0, 0, 0, [[0, 0.17], [0.05, 0.1], [0.06, 0], [0.045, -0.13], [0, -0.15]], DARK, { sides: 12, smooth: true }) }, { tip: 90 })
  for (let i = 0; i < 3; i++) k.within(0, -1.08, -0.2, 0, () => k.box(0, 0.03, 0, 0.09, 0.13, 0.014, 'metal d8a94a', { bevel: 0.005, turn: 24 }), { roll: i * 120 })
}
// The glass of the windscreen, in three pieces.
export const screen = k => {
  const pane = (p, out) => slab(k, p, 0, 'ffffff', out)
  pane([[0.29, 1.045, 0.975], [-0.29, 1.045, 0.975], [-0.27, 1.29, 0.765], [0.27, 1.29, 0.765]], [0, 0, 1])
  both(s => pane([[s * 0.31, 1.045, 0.965], [s * 0.82, 1.035, 0.725], [s * 0.75, 1.26, 0.53], [s * 0.29, 1.29, 0.755]], [s * 0.4, 0, 1]))
}
export const FLAG = [-0.7, 0.93, -2.1]
