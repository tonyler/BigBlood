import { Vector3 } from '../../vendor/three.core.js'
import { paint } from '../world/kit.js'
import { both, paw, slab } from './truck.js'

// The drawing of the dune buggy: a small tub between four big tyres, pipes round the two seats, and
// its engine out in the open. Built looking along z with its left at x, like the truck.
const { sin, cos, PI, min, max } = Math
const DARK = 'dirty 34343c', BLACK = '26262d', IRON = 'metal 8a8f98', PIPE = 'metal d5d9dc', CREAM = 'dirty f4e8cc', SEAT = 'cloth 5a4638', ORANGE = 'f28a2e', YELLOW = 'f2b632'
const F = 1.22, R = -1.14                // the axles
export const FLAG = [-0.42, 0.98, -1.3]  // where the whip with the little flag is fastened

// `board`: it carries a surfboard on top.
export const buggy = (coat, board = false) => k => { tub(k, 'dirty ' + coat); cage(k, coat, board); motor(k); legs(k); inside(k) }

// A smooth skin over `rings` of points, each ring as long as the next; seen from its front they go round anticlockwise as z falls.
function skin(k, rings, colour) {
  const p = paint(colour), n = rings.length, m = rings[0].length, ids = []
  const less = (a, b) => a.map((v, i) => v - b[i]), cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d]
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) ids.push(k.corner(...rings[i][j], ...cross(less(rings[min(n - 1, i + 1)][j], rings[max(0, i - 1)][j]), less(rings[i][min(m - 1, j + 1)], rings[i][max(0, j - 1)])), p))
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j; k.index.push(ids[a], ids[a + m], ids[a + 1], ids[a + 1], ids[a + m], ids[a + m + 1]) }
}
// A thin round wire through `points`, all of one piece.
function wire(k, points, r, colour, sides) {
  const dir = new Vector3(), one = new Vector3(), two = new Vector3(), n = points.length
  skin(k, points.map((p, i) => {
    dir.fromArray(points[min(n - 1, i + 1)]).sub(one.fromArray(points[max(0, i - 1)])).normalize(); one.set(-dir.z, 0, dir.x).normalize(); two.crossVectors(one, dir)
    return Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * 2 * PI, c = cos(a) * r, d = sin(a) * r; return [p[0] + one.x * c + two.x * d, p[1] + one.y * c + two.y * d, p[2] + one.z * c + two.z * d] })
  }), colour)
}
const ease = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
// The tub from above: half as wide as this. And its highest line, along the nose and along the sides.
const wide = z => z > 0.6 ? 0.6 - (z - 0.6) * 0.21 - max(0, z - 1.1) ** 2 * 0.22 : z < -0.75 ? 0.6 - (-0.75 - z) * 0.16 : 0.6
const nose = z => 0.86 - 0.235 * max(0, (z - 0.42) / 1.2) ** 1.5, floor = z => 0.33 + 0.09 * ease((z - 0.6) / 1)
const rim = z => 0.8 - 0.14 * ease((0.5 - z) / 0.36) + 0.2 * ease((-0.46 - z) / 0.34) - 0.13 * ease((-0.84 - z) / 0.7)

function tub(k, paint) {
  // The nose, all of one piece: round at its shoulders, a little higher in the middle, with a rolled lip before the seats.
  const across = (z, less) => {
    const w = wide(z) + 0.05 - less, top = nose(z) - less, low = floor(z) + less * 0.7, r = 0.085, ring = [[w - 0.09, low], [w - 0.055, low + 0.012], [w - 0.035, low + 0.05]]
    for (let a = 0; a <= 4; a++) ring.push([w - r + r * cos(a * PI / 8) - 0.006 * (4 - a) / 4, top - r + r * sin(a * PI / 8)])
    for (const t of [0.75, 0.5, 0.25]) ring.push([(w - r) * t, top + 0.035 * (1 - t * t)])
    return [...ring.map(([x, y]) => [x, y, z]), [0, top + 0.035, z], ...ring.map(([x, y]) => [-x, y, z]).reverse()]
  }
  const line = [[0.47, 0.05], [0.43, 0.04], [0.408, 0.022], [0.405, 0.008], [0.42, 0]]; for (let z = 0.52; z < 1.55; z += 0.1) line.push([z, 0]); for (let a = 0; a <= 5; a++) line.push([1.56 + 0.075 * sin(a * PI / 10), 0.075 * (1 - cos(a * PI / 10))])
  const rings = line.map(([z, less]) => across(z, less)).reverse(), mid = [0, 0.52, rings[0][0][2] + 0.012]
  skin(k, [rings[0].map(q => q.map((v, i) => mid[i] + (v - mid[i]) * 0.02)), rings[0].map(q => q.map((v, i) => i === 2 ? v + 0.008 : mid[i] + (v - mid[i]) * 0.6)), ...rings], paint)
  // The sides swing down where one gets in and up again behind the seats; their edge is as thick as a paw.
  both(s => {
    const list = []
    for (let i = 0; i <= 30; i++) {
      const z = 0.56 - i * 2.06 / 30, end = min(1, (30 - i) / 2.2), shut = (1 - end) ** 2, w = wide(z) + (rim(z) - 0.33) * 0.11, top = rim(z) - 0.12 * shut, low = 0.33 + 0.09 * ease((-0.75 - z) / 0.7) + 0.06 * shut, t = 0.026
      const ring = [[w - 0.09, low], [w - 0.03, low + 0.006], [w - 0.004, low + 0.04], [w + 0.014, low + (top - low) * 0.45], [w + 0.004, top - t]]
      for (let a = 1; a <= 5; a++) ring.push([w + 0.004 - t + t * cos(a * PI / 5), top - t + t * sin(a * PI / 5)])
      ring.push([w - 0.05, low + (top - low) * 0.5], [w - 0.09, low + 0.02])
      list.push(ring.map(([x, y]) => [s * (x - (i === 30 ? (x - w + 0.03) * 0.9 : 0)), y, z]))
    }
    skin(k, s > 0 ? list : list.map(r => r.toReversed()), paint)
    // A cream line follows the edge, and rivets hold the step.
    const line = Array.from({ length: 27 }, (_, i) => { const z = 0.4 - i * 0.07, x = wide(z) + (rim(z) - 0.33) * 0.11, y = rim(z) - 0.07; return [[s * (x + 0.002), y - 0.01, z], [s * (x + 0.0195), y, z], [s * (x + 0.002), y + 0.01, z]] })
    skin(k, s > 0 ? line : line.map(r => r.toReversed()), CREAM)
    for (let i = 0; i < 6; i++) k.ball(s * (wide(0) + 0.022), 0.4, 0.38 - i * 0.18, 0.011, IRON, { sides: 6 })
  })
  slab(k, [[0.5, 0.42, 1.6], [-0.5, 0.42, 1.6], [-0.6, 0.33, 0.55], [0.6, 0.33, 0.55]], 0.03, DARK, [0, -1, 0])
  slab(k, [[0.62, 0.84, -0.75], [-0.62, 0.84, -0.75], [-0.57, 0.34, -0.79], [0.57, 0.34, -0.79]], 0.035, DARK, [0, 0, -1])
  k.box(0, 0.3, -0.12, 1.16, 0.05, 1.5, DARK); k.box(0, 0.36, -1.15, 0.5, 0.07, 0.8, BLACK)
  // A cream stripe over the nose, and the paw on it.
  const ribbon = (x0, x1, up, colour) => skin(k, Array.from({ length: 13 }, (_, i) => { const z = 1.55 - i * 0.085; return [x0, x1].map(x => [x * (1 - 0.16 * (z - 0.5)), nose(z) + 0.035 * (1 - (x / wide(z)) ** 2) + up, z]) }), colour)
  ribbon(0.15, -0.15, 0.005, CREAM); ribbon(0.195, 0.175, 0.005, CREAM); ribbon(-0.175, -0.195, 0.005, CREAM)
  k.within(0, nose(1.05) + 0.042, 1.05, 0, () => paw(k, 0.13, YELLOW, '4a3420'), { tip: 11.5 })
  // Straps of leather keep the lid down; a plate with a bone, for the police.
  both(s => { k.box(s * 0.4, nose(0.72) - 0.012, 0.72, 0.045, 0.045, 0.13, 'cloth 7a4a2c', { bevel: 0.012, tip: 7 }); k.box(s * 0.4, nose(0.72) + 0.028, 0.74, 0.052, 0.012, 0.035, PIPE, { bevel: 0.004, tip: 7 }) })
  k.box(0, 0.47, 1.642, 0.3, 0.1, 0.014, CREAM, { bevel: 0.005 }); k.box(0, 0.51, 1.651, 0.11, 0.022, 0.006, BLACK, { bevel: 0 }); both(s => both(t => k.ball(s * 0.056, 0.521 + t * 0.012, 1.651, 0.0155, BLACK, { sides: 8 })))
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
    const high = z > 0 ? 0.68 : 0.76
    k.bar([s * 0.6, 0.42, z], [s * 0.44, high, z], 0.018, IRON, 6)
    wire(k, Array.from({ length: 41 }, (_, i) => { const t = i / 40, a = t * 4.5 * 2 * PI; return [s * (0.6 - 0.16 * t) + 0.05 * cos(a), 0.42 + (high - 0.42) * t, z + 0.05 * sin(a)] }), 0.012, ORANGE, 5)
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

// One block of the tread, looking along x: a little narrower at its top, and open below, where it grows out of the tyre.
const block = (k, [x, y, z], h, d, { turn = 0, roll = 0 }) => k.within(x, y, z, turn, () => {
  const loop = (x, less) => [[x, less - h, less - d], [x, h - less, less - d], [x, h - less, d - less], [x, less - h, d - less]], low = loop(-0.017, 0), top = loop(0.016, 0.007)
  k.face(...top, 'dirty 232329'); for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; k.face(low[i], low[n], top[n], top[i], 'dirty 232329') }
}, { roll })

// A fat tyre for sand, with paddles, on a deep bright rim.
export const tyre = k => k.within(0, 0, 0, 0, () => {
  k.lathe(0, 0, 0, [[0.18, -0.12], [0.2, -0.142], [0.26, -0.156], [0.32, -0.152], [0.362, -0.128], [0.381, -0.09], [0.385, 0], [0.381, 0.09], [0.362, 0.128], [0.32, 0.152], [0.26, 0.156], [0.2, 0.142], [0.18, 0.12]], 'dirty 2b2b31', { sides: 30, smooth: true })
  // Paddles in the middle, blocks over the shoulders, a thin line round the wall.
  for (let i = 0; i < 18; i++) k.within(0, 0, 0, i * 20, () => { for (const s of [-1, 1]) { block(k, [0.387, s * 0.052, s * 0.012], 0.045, 0.0225, { turn: s * 16 }); block(k, [0.366, s * 0.122, 0.06 + s * 0.012], 0.025, 0.025, { roll: -s * 28 }) } })
  for (const s of [-1, 1]) k.lathe(0, 0, 0, s > 0 ? [[0.308, 0.15], [0.3, 0.158], [0.292, 0.152]] : [[0.292, -0.152], [0.3, -0.158], [0.308, -0.15]], 'dirty 3c3c44', { sides: 30 })
  for (const s of [-1, 1]) {
    const dish = [[0.17, s * 0.03], [0.175, s * 0.12], [0.195, s * 0.152], [0.22, s * 0.163], [0.246, s * 0.15]]; k.lathe(0, 0, 0, s > 0 ? dish.reverse() : dish, CREAM, { sides: 30 })
    k.drum(0, s > 0 ? 0.03 : -0.045, 0, 0.18, 0.015, IRON, { sides: 18, bevel: 0 }); k.drum(0, s > 0 ? 0.045 : -0.095, 0, 0.055, 0.05, YELLOW, { sides: 10, bevel: 0.008 })
    for (let i = 0; i < 5; i++) k.within(0, 0, 0, i * 72, () => k.drum(0.11, s > 0 ? 0.045 : -0.055, 0, 0.022, 0.01, BLACK, { sides: 8, bevel: 0 }))
  }
}, { roll: 90 })
