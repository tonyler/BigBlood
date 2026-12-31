import { HUES, STEEL, WHITE, side, turned } from './furniture.js'
import { FLAT, GOLD, INK, shade } from './craft.js'

// What makes a shop a shop: a trolley of wire, a chest full of ice, a rail with clothes on hangers.
const WIRE = 'metal cfd4d9', DARKER = '8a6a24', both = make => { make(1); make(-1) }

// A trolley as high as a dog's paws. One pushes it from behind, towards +z.
export const trolley = turned((k, { grip = 'd9483f', of = [] }) => {
  // The basket is wider at the top than below, and longer: a corner of it at height t, from 0 to 1.
  const corner = (sx, sz, t) => [sx * (0.15 + 0.045 * t), 0.19 + 0.21 * t, sz > 0 ? 0.19 + 0.1 * t : -0.2 - 0.03 * t]
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), wire = (a, b, r = 0.0035) => k.bar(a, b, r, WIRE, 4)
  for (const t of [0, 0.3, 0.62, 1]) for (const [a, b] of [[[1, 1], [1, -1]], [[-1, 1], [-1, -1]], [[1, 1], [-1, 1]], [[1, -1], [-1, -1]]]) wire(corner(...a, t), corner(...b, t), t === 1 ? 0.009 : 0.0045)
  for (let i = 0; i <= 10; i++) both(s => wire(mix(corner(s, 1, 0), corner(s, -1, 0), i / 10), mix(corner(s, 1, 1), corner(s, -1, 1), i / 10)))
  for (let i = 1; i < 7; i++) { both(s => wire(mix(corner(1, s, 0), corner(-1, s, 0), i / 7), mix(corner(1, s, 1), corner(-1, s, 1), i / 7))); wire(mix(corner(1, 1, 0), corner(-1, 1, 0), i / 7), mix(corner(1, -1, 0), corner(-1, -1, 0), i / 7)) }
  // The frame below, the grip behind, and four small wheels in their forks.
  both(s => {
    k.bar([s * 0.17, 0.075, 0.24], [s * 0.17, 0.085, -0.22], 0.011, STEEL).bar([s * 0.17, 0.085, -0.22], [s * 0.18, 0.4, -0.27], 0.011, STEEL).bar([s * 0.17, 0.08, 0.02], [s * 0.15, 0.19, 0.1], 0.009, STEEL)
    k.ball(s * 0.18, 0.4, -0.275, 0.015, INK, { sides: 8 })
    for (const z of [0.22, -0.2]) k.box(s * 0.17, 0.028, z, 0.034, 0.045, 0.022, STEEL, { bevel: 0.005 }).drum(s * 0.17 - 0.0125, 0.03, z, 0.03, 0.025, INK, { roll: -90, sides: 14, bevel: 0.006 }).drum(s * 0.17 - 0.0135, 0.03, z, 0.013, 0.027, STEEL, { roll: -90, sides: 8, ...FLAT })
  })
  for (const z of [0.24, -0.22]) k.bar([-0.17, 0.078, z], [0.17, 0.078, z], 0.009, STEEL)
  k.bar([-0.165, 0.4, -0.275], [0.165, 0.4, -0.275], 0.016, grip, 10)
  // A board with a bone on it in front, and what is in the basket already.
  k.box(0, 0.27, 0.262, 0.15, 0.08, 0.008, grip, { bevel: 0.003 }).box(0, 0.302, 0.267, 0.06, 0.016, 0.006, WHITE, FLAT); both(s => both(t => k.ball(s * 0.03, 0.31 + t * 0.009, 0.268, 0.0125, WHITE, { sides: 7 })))
  of.forEach(([kind, x, z, o]) => k.ware(kind, x, 0.198, z, o))
  k.solid(-0.22, -0.3, 0.22, 0.3, 0, 0.42)
})

// A chest open at the top, full of ice. `fill(k)` puts things in: y = 0 is on the ice.
export const freezer = turned((k, { w = 1, d = 2.4, h = 0.62, stripe = '4f9fd0', fill }) => {
  const x = w / 2, z = d / 2, t = 0.085, ice = h - 0.17
  k.box(0, 0, 0, w - 0.12, 0.08, d - 0.12, INK, FLAT)
  // Four thick walls with a rubber rim, and the ice inside with rime along its edges.
  both(s => {
    k.box(s * (x - t / 2), 0.06, 0, t, h - 0.08, d, 'fbfcfa', { bevel: 0.03 }).box(0, 0.06, s * (z - t / 2), w - 0.03, h - 0.08, t, 'fbfcfa', { bevel: 0.03 })
    k.box(s * (x - t / 2), h - 0.03, 0, t + 0.012, 0.03, d + 0.012, STEEL, { bevel: 0.01 }).box(0, h - 0.03, s * (z - t / 2), w - 0.08, 0.029, t + 0.012, STEEL, { bevel: 0.01 })
    k.box(s * (x + 0.001), 0.2, 0, 0.012, 0.13, d - 0.1, stripe, { bevel: 0.004 }).box(s * (x + 0.002), 0.17, 0, 0.012, 0.018, d - 0.1, 'f6c945', { bevel: 0.004 })
    k.box(0, 0.2, s * (z + 0.001), w - 0.1, 0.13, 0.012, stripe, { bevel: 0.004 }).box(0, 0.17, s * (z + 0.002), w - 0.1, 0.018, 0.012, 'f6c945', { bevel: 0.004 })
  })
  k.box(0, 0.1, 0, w - t, ice - 0.1, d - t, 'dcecf4', FLAT)
  for (let i = 0, n = Math.round(d / 0.1); i < n; i++) both(s => k.ball(s * (x - t - 0.012 + 0.014 * Math.sin(i * 2.3 + s)), ice - 0.004, (i + 0.5 - n / 2) * (d - 0.2) / n, 0.045 + 0.014 * Math.sin(i * 3.7), 'f4fafc', { sides: 8, tall: 0.6 }))
  // Snowflakes on the stripe, a grille for the motor, a dial for how cold it is.
  const flake = (r, colour) => { for (let i = 0; i < 3; i++) k.within(0, 0, 0, 0, k => { k.box(0, -r, 0, r * 0.2, r * 2, 0.004, colour, FLAT); both(s => both(q => k.box(q * r * 0.2, s * r * 0.62 - r * 0.07, 0, r * 0.44, r * 0.15, 0.004, colour, { ...FLAT, roll: q * s * 32 }))) }, { roll: i * 60 }) }
  both(s => {
    for (let a = -z + 0.35; a < z - 0.2; a += 0.55) k.within(s * (x + 0.009), 0.265, a, s * 90, () => flake(0.047, WHITE))
    k.within(0, 0.265, s * (z + 0.009), s > 0 ? 0 : 180, () => flake(0.047, WHITE))
  })
  k.within(0, 0, z, 0, k => { for (let i = 0; i < 5; i++) k.box(-w * 0.22, 0.085 + i * 0.014, 0.002, w * 0.36, 0.007, 0.01, '7f8a94', FLAT); k.drum(w * 0.3, 0.115, 0, 0.026, 0.012, WHITE, { tip: 90, sides: 14, bevel: 0.004 }).box(w * 0.3, 0.115, 0.013, 0.004, 0.02, 0.003, 'd9483f', { ...FLAT, roll: -40 }) })
  // Its glass lid is pushed to one end.
  k.within(0, h + 0.004, -z + 0.33, 0, k => { k.box(0, 0, 0, w - 0.05, 0.014, 0.56, 'glass bfe0ea', { bevel: 0.004 }); both(s => k.box(0, -0.002, s * 0.28, w - 0.03, 0.022, 0.024, STEEL, { bevel: 0.006 }).box(s * (w / 2 - 0.025), -0.002, 0, 0.022, 0.022, 0.56, STEEL, { bevel: 0.006 })); k.box(0, 0.018, 0.255, 0.2, 0.018, 0.026, stripe, { bevel: 0.006 }) })
  if (fill) k.within(0, ice, 0, 0, fill)
  k.solid(-x, -z, x, z, 0, h)
})

// ---- Clothes on hangers. The hook is at 0, 0, 0; each hangs down and is seen best from the side, along x.
const hanger = (k, wide) => { k.bar([0, 0, 0.012], [0, 0.012, 0], 0.004, STEEL, 5).bar([0, 0, 0.012], [0, -0.045, 0], 0.004, STEEL, 5); both(s => k.bar([0, -0.045, 0], [0, -0.085, s * wide], 0.009, 'grain dcb27c', 6)) }
const buttons = (k, x, from, to, colour) => { for (let y = from; y > to; y -= 0.055) k.ball(x, y, 0, 0.0065, colour, { sides: 6 }) }
const garments = {
  shirt: (k, c) => {
    side(k, [[0.125, -0.42], [0.13, -0.17], [0.15, -0.085], [0.05, -0.05], [-0.05, -0.05], [-0.15, -0.085], [-0.13, -0.17], [-0.125, -0.42]], 0.032, 0.014, c)
    both(s => k.within(0, -0.095, s * 0.142, 0, k => side(k, [[0.045, -0.15], [0.04, 0], [-0.03, 0.01], [-0.035, -0.15]], 0.026, 0.011, c), { tip: -s * 13 }))
    side(k, [[0.055, -0.075], [0.05, -0.035], [-0.05, -0.035], [-0.055, -0.075]], 0.025, 0.008, shade(c, 1.25))
    both(s => { k.box(s * 0.0315, -0.42, 0, 0.004, 0.35, 0.026, shade(c, 0.86), FLAT); buttons(k, s * 0.033, -0.12, -0.4, WHITE) })
  },
  dress: (k, c) => {
    side(k, [[0.1, -0.27], [0.115, -0.15], [0.1, -0.07], [-0.1, -0.07], [-0.115, -0.15], [-0.1, -0.27]], 0.027, 0.012, c)
    // The skirt widens, in folds.
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.04, b = (i - 2) * 0.066; side(k, [[b + 0.037, -0.6], [a + 0.022, -0.27], [a - 0.022, -0.27], [b - 0.037, -0.6]], i % 2 ? 0.026 : 0.036, 0.011, i % 2 ? shade(c, 0.88) : c) }
    k.box(0, -0.285, 0, 0.064, 0.03, 0.212, WHITE, { bevel: 0.008 })
  },
  coat: (k, c) => {
    side(k, [[0.16, -0.58], [0.14, -0.2], [0.15, -0.09], [0.05, -0.05], [-0.05, -0.05], [-0.15, -0.09], [-0.14, -0.2], [-0.16, -0.58]], 0.036, 0.015, c)
    both(s => k.within(0, -0.095, s * 0.15, 0, k => side(k, [[0.036, -0.34], [0.042, 0], [-0.03, 0.01], [-0.03, -0.34]], 0.03, 0.012, shade(c, 0.94)).box(0, -0.35, 0.003, 0.066, 0.045, 0.074, shade(c, 0.75), { bevel: 0.01 }), { tip: -s * 6 }))
    side(k, [[0.085, -0.13], [0.06, -0.035], [-0.06, -0.035], [-0.085, -0.13]], 0.04, 0.01, shade(c, 0.75))
    both(s => { buttons(k, s * 0.0385, -0.18, -0.42, GOLD); both(t => k.box(s * 0.037, -0.42, t * 0.09, 0.008, 0.055, 0.075, shade(c, 0.85), { bevel: 0.003 })) })
  },
  trousers: (k, c) => {
    // Folded over the hanger: one leg in front, the other behind it.
    k.bar([0, -0.085, -0.13], [0, -0.085, 0.13], 0.007, 'grain dcb27c', 6)
    both(s => k.within(s * 0.014, 0, 0, 0, k => side(k, [[0.1, -0.47 + s * 0.02], [0.115, -0.075], [-0.095, -0.075], [-0.09, -0.47 + s * 0.02]], 0.013, 0.008, s > 0 ? c : shade(c, 0.88))))
  }
}
// A rail on wheels, hung full: `first` says where in the colours it begins.
export const rail = turned((k, { first = 0, of = ['shirt', 'dress', 'shirt', 'coat', 'dress', 'shirt', 'trousers', 'coat'] }) => {
  both(s => {
    k.bar([s * 0.8, 0.07, 0], [s * 0.8, 1.05, 0], 0.018, WIRE).bar([s * 0.8, 0.075, -0.21], [s * 0.8, 0.075, 0.21], 0.016, WIRE).ball(s * 0.8, 1.055, 0, 0.026, GOLD, { sides: 10 })
    both(t => k.box(s * 0.8, 0.045, t * 0.2, 0.03, 0.03, 0.024, STEEL, { bevel: 0.006 }).drum(s * 0.8 - 0.012, 0.03, t * 0.2, 0.03, 0.024, INK, { roll: -90, sides: 12, bevel: 0.006 }))
    both(t => k.bar([s * 0.8, 0.2, 0], [s * 0.8, 0.08, t * 0.12], 0.009, WIRE, 6))
  })
  k.bar([-0.8, 1.01, 0], [0.8, 1.01, 0], 0.014, WIRE).bar([-0.8, 0.2, 0], [0.8, 0.2, 0], 0.012, WIRE)
  for (let i = 0; i < 13; i++) k.within(-0.69 + i * 0.115, 1.015, 0, 4 * Math.sin(i * 2.1 + first), k => { hanger(k, 0.13); garments[of[(i + first) % of.length]](k, 'cloth ' + HUES[(first + i * 4) % 9]) })
  k.solid(-0.85, -0.2, 0.85, 0.2, 0, 1.05)
})

// The lift of a garage: two posts in rails, each with a carriage and two arms that reach under a car. `w` is from post to post.
export const lift = turned((k, { w = 4.6, h = 2.6, colour = 'e6b23a' }) => {
  both(s => k.within(s * w / 2, 0, 0, s > 0 ? -90 : 90, k => {
    // Seen from the car: a plate on four bolts, a post like a C, and the chain in it.
    k.box(0, 0, -0.02, 0.46, 0.028, 0.44, STEEL, { bevel: 0.008 }); both(a => both(b => k.drum(a * 0.185, 0.026, -0.02 + b * 0.175, 0.02, 0.02, INK, { sides: 6, ...FLAT })))
    k.box(0, 0.02, -0.075, 0.24, h - 0.02, 0.07, colour, { bevel: 0.012 }); both(a => k.box(a * 0.095, 0.02, 0.01, 0.05, h - 0.02, 0.15, colour, { bevel: 0.012 }).box(a * 0.062, 0.02, 0.078, 0.026, h - 0.02, 0.022, colour, { bevel: 0.006 }))
    k.box(0, 0.05, -0.034, 0.03, h - 0.15, 0.018, INK, FLAT).bar([0.045, 0.1, -0.01], [0.045, h - 0.1, -0.01], 0.012, WIRE, 6)
    for (let y = 0.25; y < h - 0.3; y += 0.12) k.box(0, y, -0.03, 0.09, 0.03, 0.03, DARKER, FLAT)
    // Hazard stripes at the foot, where bumpers come.
    both(a => { for (let i = 0; i < 5; i++) k.box(a * 0.1205, 0.12 + i * 0.13, 0.01, 0.004, 0.06, 0.13, INK, FLAT) })
    k.box(0, 0.09, 0.07, 0.17, 0.42, 0.11, 'd9483f', { bevel: 0.014 }).box(0, 0.12, 0.13, 0.22, 0.1, 0.07, 'd9483f', { bevel: 0.014 })
    both(a => k.within(a * 0.07, 0.1, 0.16, a * 38, k => {
      k.drum(0, -0.02, 0, 0.055, 0.14, STEEL, { sides: 14 }).box(0, 0.02, 0.24, 0.08, 0.06, 0.44, 'd9483f', { bevel: 0.012 }).box(0, 0.03, 0.55, 0.055, 0.042, 0.24, STEEL, { bevel: 0.008 })
      k.drum(0, 0.072, 0.63, 0.018, 0.03, STEEL, { sides: 10 }).drum(0, 0.1, 0.63, 0.062, 0.028, INK, { sides: 16, bevel: 0.008 })
    }))
  }))
  // A beam joins them over the car; one post carries the motor, its box of buttons and the hose.
  k.box(0, h - 0.05, 0, w + 0.24, 0.14, 0.2, colour, { bevel: 0.016 }).box(0, h - 0.075, 0, w - 0.4, 0.03, 0.1, INK, FLAT); both(s => k.box(s * (w / 2 - 0.2), h - 0.22, 0, 0.3, 0.05, 0.12, colour, { roll: s * -40, bevel: 0.01 }))
  k.within(w / 2 + 0.115, 0, 0, 90, k => {
    k.box(0, 1.0, 0.05, 0.19, 0.3, 0.12, '4a5a68', { bevel: 0.014 }).drum(0, 1.3, 0.055, 0.07, 0.24, '4a5a68', { sides: 16 }).drum(0, 1.52, 0.055, 0.076, 0.03, INK, { sides: 16, bevel: 0.006 }); for (let i = 0; i < 4; i++) k.drum(0, 1.34 + i * 0.045, 0.055, 0.074, 0.012, '5f7182', { sides: 16, ...FLAT })
    k.drum(-0.04, 1.2, 0.112, 0.022, 0.014, '4f9a57', { tip: 90, sides: 12 }).drum(0.04, 1.2, 0.112, 0.026, 0.018, 'd9483f', { tip: 90, sides: 12 }).box(0, 1.06, 0.112, 0.13, 0.05, 0.004, WHITE, FLAT).bar([0.07, 1.34, 0.02], [0.07, h, 0.02], 0.01, INK, 6)
  })
  both(s => k.solid(s * w / 2 - 0.11, -0.11, s * w / 2 + 0.11, 0.11, 0, h))
})
// What pumps the tyres up: a tank lying on two wheels, with a motor, a belt in its cage and a coil of hose.
export const compressor = turned((k, { colour = 'd9483f' }) => {
  k.lathe(-0.3, 0.32, 0, [[0, 0], [0.11, 0.015], [0.165, 0.06], [0.175, 0.1], [0.175, 0.5], [0.165, 0.54], [0.11, 0.585], [0, 0.6]], colour, { roll: -90, sides: 20, smooth: true })
  for (const x of [-0.16, 0.16]) k.lathe(x - 0.011, 0.32, 0, [[0.176, 0], [0.18, 0.004], [0.18, 0.018], [0.176, 0.022]], shade(colour, 0.7), { roll: -90, sides: 20 })
  both(s => k.drum(-0.17, 0.1, s * 0.17 - 0.025, 0.1, 0.05, INK, { tip: 90, sides: 18 }).drum(-0.17, 0.1, s * 0.17 - 0.028, 0.045, 0.056, STEEL, { tip: 90, sides: 12, bevel: 0.006 })); k.bar([-0.17, 0.1, -0.17], [-0.17, 0.1, 0.17], 0.014, STEEL).box(0.17, 0, 0, 0.05, 0.17, 0.05, INK)
  k.box(0, 0.485, 0, 0.42, 0.022, 0.2, STEEL, { bevel: 0.006 }).lathe(-0.2, 0.585, 0, [[0, 0], [0.07, 0], [0.078, 0.02], [0.078, 0.19], [0.06, 0.21], [0, 0.21]], '4a5a68', { roll: -90, sides: 14 }).box(0.13, 0.505, 0, 0.12, 0.1, 0.13, INK, { bevel: 0.014 }).box(0.13, 0.6, 0, 0.1, 0.1, 0.11, STEEL, { bevel: 0.01 }); for (let i = 0; i < 4; i++) k.box(0.13, 0.61 + i * 0.022, 0, 0.125, 0.008, 0.135, STEEL, FLAT)
  k.bar([0.24, 0.42, 0], [0.24, 0.6, 0.02], 0.008, GOLD, 6).drum(0.05, 0.5, 0.115, 0.035, 0.016, WHITE, { tip: 90, sides: 14, bevel: 0.004 }).box(0.05, 0.5, 0.132, 0.005, 0.026, 0.003, colour, { ...FLAT, roll: 40 })
  both(s => k.bar([-0.26, 0.4, s * 0.1], [-0.46, 0.62, s * 0.1], 0.012, INK, 6)); k.bar([-0.46, 0.62, -0.115], [-0.46, 0.62, 0.115], 0.016, colour, 8)
  k.solid(-0.32, -0.22, 0.34, 0.22, 0, 0.72)
})
