import { THEMES, placeOf } from './arenas.js'
import { block, board, poster, ramp, stairs, tree } from './fields.js'

// The courts of the dodgeball hall: small, so that nobody can hide for long, with low things to
// duck behind and walls that give the balls back. A court is a map like a field of paintball,
// see fields.js; where that has gifts, here the balls lie at the start.
//   bounce  how much of its speed a ball keeps when it hits something, 0.62 if not said
const { sin, cos, PI, floor } = Math
export const FIRST = 44                                       // its places come after those of the fields
const pick = (list, r) => list[floor(r() * list.length) % list.length]
const both = (k, draw) => { for (const s of [1, -1]) k.within(0, 0, 0, s > 0 ? 0 : 180, k => draw(k, s)) }
// Both ends get the same: where dogs begin, and where they come back.
const ends = (set, list) => { for (const [x, z, y] of list) { set.start(x, z, y); set.start(-x, -z, y) } }
const row = (set, zs, x = 0, y = 0) => { for (const z of zs) set.gift(x, z, y) }
const RED = 'cloth e2483f', BLUE = 'cloth 3f7fd0', SUN = 'cloth ffc93a', CREAM = 'fff8ea'
const ring = (k, x, y, z, r, w, colour) => k.lathe(x, y, z, [[r + w / 2, 0], [r + w / 2, 0.006], [r - w / 2, 0.006]], colour, { sides: 44 })

// A sports hall much bigger than anybody needs, for the court of the first map.
THEMES.gym = {
  sky: ['8cc0e6', 'f6ecd8', 'fff6e4'], sun: 0.5, clouds: 0.5, shade: 'a698c0', day: 'fffaf0', mist: 'efe4d0', thick: 0.0075, ground: ['boards', 'd09a5c', 'a8703a'], deep: 9,
  hits: { a: 'cloth 3f7fd0', b: 'cloth ffc93a', hub: 'fff8ea', ball: 'e2483f', post: 'metal b8bec6', glove: 'e2483f' }, flag: 'e2483f',
  props: [
    // Rows of seats, somebody's lost shoe, whistles, cups and skittles as big as houses.
    [7, 9, (k, rnd, down) => k.within(0, -down, 0, 90 * floor(rnd() * 4), k => { for (let i = 0; i < 7; i++) { k.box(0, 0, i * 1.5 - 5, 13, 1 + i * 1.1, 1.5, 'planks b8824a', { bevel: 0 }); for (let j = 0; j < 9; j++) k.box(-5.6 + j * 1.4, 1 + i * 1.1, i * 1.5 - 4.9, 0.9, 0.5, 0.7, ['e2483f', '3f7fd0', 'ffc93a'][(i + j) % 3], { bevel: 0.05 }) } })],
    [6, 6, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { k.lathe(0, 0, 0, [[2, 0], [2, 0.8], [0.7, 1.2], [0.5, 3], [2.4, 4.6], [2.9, 8], [2.7, 8], [0, 5]], 'metal f0b830', { sides: 24, smooth: true }); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * PI, b = (i + 1) / 8 * PI; k.bar([s * (2.6 + 1.5 * sin(a)), 6.4 + 1.3 * cos(a), 0], [s * (2.6 + 1.5 * sin(b)), 6.4 + 1.3 * cos(b), 0], 0.22, 'metal f0b830', 8) } })],
    [9, 4, (k, rnd, down) => k.lathe(0, -down, 0, [[0.8, 0], [1.3, 1.6], [1.2, 3], [0.55, 4.6], [0.5, 5], [0.8, 5.9], [0.6, 6.7], [0, 7]], CREAM, { sides: 20, smooth: true }).lathe(0, -down + 4.55, 0, [[0.62, 0], [0.56, 0.5]], 'e2483f', { sides: 20 })],
    [8, 5, (k, rnd, down) => { const r = 1.6 + rnd() * 1.4, c = pick(['e2483f', 'f08a3a', '3f7fd0', '4cb35c'], rnd); k.ball(0, -down + r, 0, r, c, { sides: 26 }); for (const t of [0, 90]) k.within(0, -down + r, 0, t + rnd() * 40, k => k.lathe(0, -0.05, 0, [[r * 1.006, 0], [r * 1.006, 0.1]], '2b2735', { sides: 40, tip: 90 })) }],
    [5, 5, (k, rnd, down) => k.within(0, -down, 0, rnd() * 360, k => { for (const s of [-1, 1]) k.box(s * 3.4, 0, 0, 0.4, 13, 0.4, 'grain b8824a', { bevel: 0 }); for (let i = 0; i < 16; i++) k.bar([-3.4, 0.7 + i * 0.78, 0], [3.4, 0.7 + i * 0.78, 0], 0.13, 'grain d8a86a', 8) })],
    [6, 5, (k, rnd) => k.within(0, rnd() * 5, 0, rnd() * 360, k => { k.drum(0, -0.7, 0, 1.6, 1.4, 'metal d0d4da', { sides: 26, bevel: 0.1, tip: 90 }).box(1.9, 0.55, 0, 2.6, 0.9, 1.3, 'metal d0d4da', { bevel: 0.08 }).box(0.6, 1.2, 0, 0.9, 0.5, 0.9, '2b2735', { bevel: 0 }).ball(0, 0, 0, 0.7, 'f08a3a', { sides: 12 }) })]
  ]
}

// ---- Gym Class Zero ---------------------------------------------------------------------------
function gym(k, set, rnd) {
  k.box(0, -0.4, 0, 26, 0.4, 16, 'planks dba866', { solid: true, bevel: 0 })
  // Lines for four games at once, and nobody knows which are ours.
  k.box(0, 0, 0, 0.1, 0.008, 16, CREAM, { bevel: 0 }); ring(k, 0, 0, 0, 2.4, 0.1, CREAM); ring(k, 0, 0.001, 0, 0.5, 0.1, 'e2483f')
  both(k, k => {
    k.box(4.2, 0, 0, 0.08, 0.007, 16, '3f7fd0', { bevel: 0 }).box(11.7, 0, 0, 0.1, 0.007, 15, CREAM, { bevel: 0 }).box(6, 0, 7.5, 12, 0.007, 0.1, CREAM, { bevel: 0 }); ring(k, 9.4, 0.001, 0, 1.6, 0.08, 'e2483f')
    // The vaulting box, a pile of mats, soft blocks, one mat on its edge.
    k.within(3.6, 0, 3.1, 24, k => { for (let i = 0; i < 4; i++) k.box(0, i * 0.24, 0, 1.7 - i * 0.05, 0.225, 0.76 - i * 0.06, 'planks c8965a', { bevel: 0.015 }).box(0, i * 0.24 + 0.08, 0.39 - i * 0.03, 0.34, 0.06, 0.02, '4a3428', { bevel: 0 }); k.box(0, 0.95, 0, 1.6, 0.13, 0.6, 'cloth c86a3a', { bevel: 0.05 }) }).solid(2.8, 2.6, 4.4, 3.6, 0, 1.06)
    block(k, 7.6, -4.4, 8.8, -3.2, 0, 1.15, RED, 0.06); block(k, 8.8, -4.3, 9.7, -3.4, 0, 0.62, SUN, 0.06); block(k, 7.7, -3.2, 8.4, -2.5, 0, 0.62, BLUE, 0.06)
    for (let i = 0; i < 3; i++) k.box(10.7 + 0.04 * (i % 2), i * 0.17, 4.8, 1.8, 0.16, 2.6, i % 2 ? RED : BLUE, { bevel: 0.04 }); k.solid(9.8, 3.5, 11.6, 6.1, 0, 0.51)
    block(k, 6.7, 1.5, 6.95, 4.3, 0, 1.25, BLUE, 0.05); for (const z of [2, 3.8]) k.box(6.82, 0, z, 0.7, 0.07, 0.07, 'metal b8bec6', { bevel: 0 })
    // A bench, and a trolley without balls: those are all over the place.
    k.box(4.6, 0.36, -6.4, 3.2, 0.07, 0.34, 'grain c8965a', { bevel: 0.015 }).solid(3, -6.57, 6.2, -6.23, 0, 0.43); for (const x of [3.3, 5.9]) k.box(x, 0, -6.4, 0.08, 0.36, 0.3, 'metal 8a8f98', { bevel: 0 })
    k.within(12.1, 0, -0.1, 0, k => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.4, 0.1, b * 0.8, 0.05, 0.95, 0.05, 'metal c0c6ce', { bevel: 0 }).ball(a * 0.4, 0.06, b * 0.8, 0.06, '2b2735', { sides: 8 }); for (const y of [0.2, 0.6, 1]) for (const a of [-1, 1]) k.box(a * 0.4, y, 0, 0.04, 0.04, 1.6, 'metal c0c6ce', { bevel: 0 }).box(0, y, a * 0.8, 0.8, 0.04, 0.04, 'metal c0c6ce', { bevel: 0 }) }).solid(11.65, -0.95, 12.55, 0.75, 0, 1.04)
    // The basket nobody ever hits.
    k.within(12.98, 0, 0, 90, k => { k.box(0, 0, 0.12, 0.16, 3.1, 0.14, 'metal 8a8f98', { bevel: 0 }).box(0, 2.35, 0, 1.7, 1.1, 0.06, CREAM, { bevel: 0.02 }).box(0, 2.55, -0.035, 0.62, 0.46, 0.012, 'e2483f', { bevel: 0 }).box(0, 2.6, -0.042, 0.52, 0.36, 0.012, CREAM, { bevel: 0 }).lathe(0, 2.5, -0.36, [[0.27, 0], [0.31, 0.02], [0.27, 0.04]], 'f08a3a', { sides: 22 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; k.bar([0.28 * sin(a), 2.5, -0.36 + 0.28 * cos(a)], [0.17 * sin(a + 0.3), 2.14, -0.36 + 0.17 * cos(a + 0.3)], 0.012, CREAM, 4) } })
    poster(k, 8, 1.75, -7.98, 0, 3, 0.66, 'NO RUNNING.\nEXCEPT NOW.'); poster(k, -8, 1.75, -7.98, 0, 3, 0.66, 'Forgot your kit?\nPlay in your fur.', { paper: '#3f7fd0', ink: '#fff8ea' })
  })
  // The pommel horse stands in the middle and helps nobody.
  k.box(0, 0.62, 0, 0.5, 0.42, 1.7, 'cloth a8543a', { bevel: 0.12 }); for (const s of [-1, 1]) { k.box(0, 0, s * 0.6, 0.62, 0.66, 0.1, 'grain 8a6240', { bevel: 0.01 }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI, b = (i + 1) / 6 * PI; k.bar([0.16 * cos(a), 1.03 + 0.14 * sin(a), s * 0.24], [0.16 * cos(b), 1.03 + 0.14 * sin(b), s * 0.24], 0.025, CREAM, 6) } } k.solid(-0.27, -0.85, 0.27, 0.85, 0, 1.03)
  board(k, 0, -7.86, 0, 4.2, 1.3, 'HOME 00 · AWAY 00\nLUNCH in 0:45', { up: 1.6, paper: '#2b2735', ink: '#ffb43a', post: 'metal 8a8f98' })
  ends(set, [[11, 6.8], [11, 2], [11, -2.4], [11, -6.8], [7, 6.8], [7.4, -6.9]])
  row(set, [-6.4, -4.2, -2.4, 2.4, 4.2, 6.4])
}

// ---- Sand Trap ----------------------------------------------------------------------------------
const SAND = 'plaster f0d49a', WET = 'plaster dcb878'
function castle(k, x, z, r, high, flag) {
  k.lathe(x, 0, z, [[r * 1.14, 0], [r, 0.2], [r * 0.9, high], [r * 1.02, high + 0.06], [r * 1.02, high + 0.16], [0, high + 0.16]], WET, { sides: 14 }).solid(x - r * 0.88, z - r * 0.88, x + r * 0.88, z + r * 0.88, 0, high + 0.16)
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; k.box(x + sin(a) * r * 0.86, high + 0.14, z + cos(a) * r * 0.86, r * 0.42, 0.16, r * 0.26, WET, { turn: a * 180 / PI, bevel: 0.02 }) }
  if (flag) k.bar([x, high + 0.1, z], [x, high + 0.95, z], 0.018, 'grain c8a070', 6).within(x, high + 0.6, z, 20, k => k.board([[0, 0], [0.42, 0.16], [0, 0.32]], -0.01, 0.01, flag))
}
const shade = (k, x, z, a, b, lean = 8) => { k.within(x, 0, z, lean * 9, k => { k.drum(0, 0, 0, 0.045, 2.5, CREAM, { sides: 8, bevel: 0 }); for (let i = 0; i < 10; i++) k.within(0, 0, 0, i * 36, k => k.board([[-0.44, 0], [0.44, 0], [0, 0.42]], 0, 0.02, i % 2 ? a : b), {}); k.lathe(0, 2.02, 0, [[1.5, 0], [0.8, 0.34], [0, 0.5]], a, { sides: 10 }).lathe(0, 2.05, 0, [[1.02, 0.18], [0.5, 0.4], [0, 0.52]], b, { sides: 10 }) }, { roll: lean }); k.solid(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0, 2) }
function sand(k, set, rnd) {
  k.box(0, -0.4, 0, 26, 0.4, 17, SAND, { solid: true, bevel: 0 })
  // The hill in the middle, up and down again; who stands on it sees all and is seen by all.
  block(k, -1.6, -2.4, 1.6, 2.4, 0, 0.9, SAND); ramp(k, -4.4, 0, 0, 0, 2.8, 4.8, 0.9, SAND); ramp(k, 4.4, 0, 0, 180, 2.8, 4.8, 0.9, SAND)
  k.drum(0, 0.9, 0, 0.16, 0.012, '3a2c2a', { sides: 14, bevel: 0 }).bar([0, 0.9, 0], [0, 2.7, 0], 0.022, CREAM, 6).within(0, 2.2, 0, 0, k => k.board([[0, 0], [0.75, 0.24], [0, 0.48]], -0.012, 0.012, 'e2483f')).solid(-0.05, -0.05, 0.05, 0.05, 0.9, 2.7)
  both(k, (k, s) => {
    castle(k, 5.4, 4.9, 0.75, 1, 'e2483f'); castle(k, 8, 4.9, 0.6, 0.82, '3f8fe0'); block(k, 5.9, 4.7, 7.6, 5.1, 0, 0.82, WET, 0.03); for (let i = 0; i < 4; i++) k.box(6.2 + i * 0.36, 0.8, 4.9, 0.2, 0.13, 0.4, WET, { bevel: 0.02 })
    castle(k, 8.6, -3.2, 0.7, 0.9, 'ffc93a'); block(k, 8.4, -2.6, 8.8, -0.7, 0, 0.8, WET, 0.03)
    // A bucket upside down, with the castle it was too good for, and its spade.
    k.lathe(4.6, 0, -5.6, [[0.72, 0], [0.76, 0.06], [0.56, 1.05], [0, 1.05]], 'wet ' + (s > 0 ? 'e2483f' : '3f7fd0'), { sides: 22 }).solid(4, -6.2, 5.2, -5, 0, 1.05)
    k.within(6.3, 0, -6.2, 30, k => k.box(0, 0.3, 0, 0.12, 1.2, 0.08, 'wet ffc93a', { bevel: 0.02, tip: 16 }).box(0, 1.44, 0.34, 0.42, 0.1, 0.1, 'wet ffc93a', { bevel: 0.02 }).box(0, 0, -0.1, 0.5, 0.42, 0.06, 'wet ffc93a', { bevel: 0.02, tip: 16 }))
    // Loungers with towels: somebody was here first, of course.
    for (const z of [-6.7, -5.2]) k.within(10.4, 0, z, 90, k => k.box(0, 0.24, 0, 0.7, 0.08, 1.7, 'grain c8965a', { bevel: 0.01 }).box(0, 0.32, 0.12, 0.62, 0.03, 1.2, z < -6 ? RED : BLUE, { bevel: 0 }).box(0, 0.36, -0.72, 0.7, 0.55, 0.07, 'grain c8965a', { bevel: 0.01, tip: -34 }).solid(-0.35, -0.85, 0.35, 0.85, 0, 0.34))
    shade(k, 11.4, -5.9, 'cloth ' + (s > 0 ? 'e2483f' : '3f7fd0'), 'cloth fff8ea'); shade(k, 7, 7, 'cloth ffc93a', 'cloth fff8ea', -6)
    for (let i = 0; i < 3; i++) k.within(11.2, 0, 1 + i * 0.62, -80, k => k.lathe(0, 0, 0, [[0.05, 0], [0.24, 0.35], [0.28, 0.95], [0.18, 1.6], [0, 1.9]], ['wet 4cb35c', 'wet ffc93a', 'wet e2483f'][i], { sides: 14, smooth: true })); k.solid(10.95, 0.7, 11.45, 2.6, 0, 1.85)
    for (let i = 0; i < 9; i++) k.ball(rnd() * 11 + 1, 0.01, rnd() * 15 - 7.5, 0.05, pick(['fff8ea', 'f2a0b0', 'd8b48a'], rnd), { sides: 7, tall: 0.5 })
  })
  board(k, 2.4, -8.1, 0, 3.4, 1.2, 'HOLE 19\nplease rake your ball', { up: 1.1 }); board(k, -3, 8.1, 180, 3.6, 1.2, 'SHARKS: friendly\nBALLS: not', { up: 1.1, paper: '#3f8fc4', ink: '#fff8ea' })
  ends(set, [[11.9, 6.6], [11.9, 3.6], [11.9, -1.6], [9.4, -7.6], [6.6, 2.4], [8.4, 7.4]])
  row(set, [-1.6, 1.6], 0, 0.9); row(set, [-6.8, -4.4, 4.4, 6.8])
}

// ---- Neon Dodger ----------------------------------------------------------------------------------
function neon(k, set, rnd) {
  const dark = '46397c', glow = ['36e8ff 0.1', 'ff4fc0 0.4', '7dff6a 0.7', 'ffb03a 0.2'].map(c => 'neon ' + c)
  k.box(0, -0.4, 0, 25, 0.4, 16, '241d42', { solid: true, bevel: 0 })
  for (let x = -12; x <= 12; x += 2) k.box(x, 0, 0, 0.035, 0.006, 16, x ? '5a4a98' : glow[1], { bevel: 0 }); for (let z = -7; z <= 7; z += 2) k.box(0, 0, z, 25, 0.005, 0.035, '5a4a98', { bevel: 0 })
  ring(k, 0, 0.001, 0, 3, 0.12, glow[0])
  // A block of night with lit edges.
  const lit = (k, x0, z0, x1, z1, top, c, low = 0) => {
    block(k, x0, z0, x1, z1, low, top, dark); const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0
    for (const s of [-1, 1]) k.box(x + s * w / 2, top - 0.05, z, 0.06, 0.07, d + 0.06, c, { bevel: 0 }).box(x, top - 0.05, z + s * d / 2, w + 0.06, 0.07, 0.06, c, { bevel: 0 })
  }
  lit(k, -1.5, -1.5, 1.5, 1.5, 1, glow[1]); for (const s of [-1, 1]) { ramp(k, 0, 0, s * 3.9, s * 90, 2.4, 1.8, 1, dark); for (const q of [-1, 1]) k.bar([q * 0.9, 0.02, s * 3.9], [q * 0.9, 1.02, s * 1.5], 0.03, glow[0], 6) }
  both(k, (k, s) => {
    lit(k, 4, 2.6, 4.5, 5.6, 1.2, glow[0]); lit(k, 4, -5.4, 6.2, -4.9, 0.85, glow[2]); lit(k, 7.4, -1.8, 7.9, 1, 1.5, glow[3]); lit(k, 8.8, 4, 10.4, 4.5, 0.85, glow[1]); lit(k, 9.4, -5.8, 10.4, -4.8, 1, glow[0])
    for (const [x, z, c] of [[5.6, -1.4, 0], [6.6, 6.2, 2]]) { k.drum(x, 0, z, 0.28, 3, dark, { sides: 18, bevel: 0 }).solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, 3); for (let i = 0; i < 5; i++) k.drum(x, 0.3 + i * 0.62, z, 0.3, 0.06, glow[(c + i) % 4], { sides: 18, bevel: 0 }) }
    for (const [z, t, i] of [[-4.6, 'DODGE', 0], [4.6, 'DUCK', 2]]) k.within(12.42, 2.1, z, -90, k => k.sign(0, 0, 0, 3.4, 1, t, { as: 'tube', paper: '#1b1435', ink: ['#7df9ff', '#ff7ad8', '#b7ff7a'][s > 0 ? i : 1], glow: true }))
  })
  for (const s of [-1, 1]) k.within(0, 2.2, s * 7.94, s > 0 ? 180 : 0, k => k.sign(0, 0, 0, 5.4, 1, s > 0 ? 'NO CAPES' : 'HIT ME BABY\nNO MORE TIMES', { as: 'tube', paper: '#1b1435', ink: s > 0 ? '#ffd05a' : '#ff7ad8', glow: true }))
  ends(set, [[11.3, 6.6], [11.3, 1.6], [11.3, -2.4], [11.3, -6.9], [7.8, -6.8], [8.6, 2.6]])
  row(set, [-6.9, -5.2, 5.2, 6.9]); row(set, [-0.8, 0.8], 0, 1)
}

// ---- Snowballs Not Included -------------------------------------------------------------------------
const SNOW = 'plaster f4f8ff', ICE = 'glass 9ad4f2'
function snow(k, set, rnd) {
  k.box(0, -0.4, 0, 26, 0.4, 17, SNOW, { solid: true, bevel: 0 }); k.drum(0, 0, 0, 3.6, 0.008, ICE, { sides: 40, bevel: 0 })
  // Forts built in blocks, by somebody with a plan and cold paws.
  const wall = (k, x, z, turn, n, rows) => k.within(x, 0, z, turn, k => {
    for (let r = 0; r < rows; r++) for (let i = 0; i < n + (r % 2 ? 1 : 0); i++) { const x = (i - (n - 1) / 2 - (r % 2 ? 0.5 : 0)) * 0.62, half = r % 2 && (i === 0 || i === n); k.box(half ? x + (i ? -0.15 : 0.15) : x, r * 0.31, 0, half ? 0.3 : 0.6, 0.3, 0.46, (r + i) % 3 ? SNOW : 'plaster e4eefc', { bevel: 0.05 }) }
    k.solid(-n * 0.31, -0.23, n * 0.31, 0.23, 0, rows * 0.31)
  })
  both(k, (k, s) => {
    wall(k, 5, 1.4, 90, 5, 4); wall(k, 6.6, 3.2, 0, 4, 3); wall(k, 8.6, -4.4, 0, 5, 4); wall(k, 6.6, -5.6, 90, 3, 2); wall(k, 10, 0.4, 90, 3, 3)
    // A fir with snow on it, a sledge, a block of ice with a boot in it.
    k.drum(3.6, 0, 6.6, 0.16, 0.6, 'grain 6b4a30', { sides: 8 }).solid(3.35, 6.35, 3.85, 6.85, 0, 2.4); for (let i = 0; i < 3; i++) { const r = 1 - i * 0.24; k.lathe(3.6, 0.5 + i * 0.62, 6.6, [[r, 0], [r * 0.2, 0.95]], 'leaf 3f7a5a', { sides: 10 }).lathe(3.6, 0.76 + i * 0.62, 6.6, [[r * 0.76, 0], [r * 0.18, 0.71]], SNOW, { sides: 10 }) }
    k.within(10.6, 0, 5.8, 65, k => { k.box(0, 0.26, 0, 1.6, 0.06, 0.6, 'planks c8743a', { bevel: 0.01 }); for (const t of [-1, 1]) k.bar([-0.85, 0.05, t * 0.24], [0.85, 0.05, t * 0.24], 0.03, 'metal 8a8f98', 6).bar([0.85, 0.05, t * 0.24], [1.05, 0.3, t * 0.24], 0.03, 'metal 8a8f98', 6) }).solid(10.1, 5.1, 11.1, 6.5, 0, 0.32)
    k.box(3.4, 0, -3.4, 1.1, 1.1, 1.1, ICE, { bevel: 0.06, solid: true }).within(3.4, 0.35, -3.4, 30, k => k.box(0, 0, 0, 0.2, 0.36, 0.2, 'cloth e2483f', { bevel: 0.03 }).box(0.1, 0, 0, 0.4, 0.14, 0.2, 'cloth e2483f', { bevel: 0.03 }))
    for (let i = 0; i < 7; i++) k.ball(11.9 + 0.3 * rnd(), 0, -7 + i * 2.3, 0.4 + 0.25 * rnd(), SNOW, { sides: 11, tall: 0.6 })
  })
  // The referee. Nothing moves him.
  k.ball(0, 0.5, 0, 0.62, SNOW, { sides: 18 }).ball(0, 1.32, 0, 0.44, SNOW, { sides: 18 }).ball(0, 1.95, 0, 0.31, SNOW, { sides: 16 }).lathe(0, 1.95, 0.28, [[0.055, 0], [0, 0.34]], 'f5813a', { sides: 8, tip: 90 }).lathe(0, 1.62, 0, [[0.36, 0], [0.38, 0.07], [0.32, 0.14]], 'cloth e2483f', { sides: 16 }).drum(0, 2.18, 0, 0.36, 0.04, '2b2735', { sides: 18 }).drum(0, 2.2, 0, 0.24, 0.34, '2b2735', { sides: 18 }).solid(-0.52, -0.52, 0.52, 0.52, 0, 1.7)
  for (const s of [-1, 1]) k.ball(s * 0.11, 2.02, 0.27, 0.035, '2b2030', { sides: 8 }).bar([s * 0.4, 1.4, 0], [s * 0.95, 1.75, 0.15], 0.03, 'grain 6b4a30', 5); for (let i = 0; i < 3; i++) k.ball(0, 1.14 + i * 0.17, 0.41, 0.032, '2b2030', { sides: 7 }); k.within(0, 1.2, 0.47, 0, k => k.sign(0, -0.26, 0.06, 0.4, 0.2, 'REF'))
  board(k, 3, -8.1, 0, 3.8, 1.2, 'SNOWBALLS\nnot included', { up: 1.1, paper: '#e2574a', ink: '#fff8ea' }); board(k, -3, 8.1, 180, 3.8, 1.2, 'YELLOW SNOW\nis a penalty', { up: 1.1 })
  ends(set, [[11.7, 7.6], [11.6, 2.8], [11.6, -2.2], [11.4, -7.4], [7.4, 6.4], [7.8, -7.2]])
  row(set, [-7.2, -5, -2.4, 2.4, 5, 7.2])
}

// ---- Court of Appeals ---------------------------------------------------------------------------------
function appeals(k, set, rnd) {
  const wood = 'grain 7a4a2a', dark = 'grain 5a3420', gold = 'metal e0b040', green = 'cloth 2f5a4a'
  k.box(0, -0.4, 0, 26, 0.4, 17, 'checks e8d8bc 1', { solid: true, bevel: 0 }).box(0.5, 0, 0, 14, 0.012, 2.2, 'cloth 8e2f3c', { bevel: 0 }); for (const s of [-1, 1]) k.box(0.5, 0, s * 1.02, 14, 0.016, 0.08, 'metal e0b850', { bevel: 0 })
  // The bench, high up, with steps on both sides; whoever sits there is right.
  block(k, -12.6, -3.2, -9.4, 3.2, 0, 0.84, dark); block(k, -9.75, -3.2, -9.4, 3.2, 0.84, 1.5, wood, 0.02); k.box(-9.6, 1.5, 0, 0.62, 0.07, 6.5, dark, { bevel: 0.02 })
  for (const s of [-1, 1]) { stairs(k, -11.4, 0, s * 5, s * 90, 1.8, 1.8, 0.84, wood, gold); for (let i = 0; i < 3; i++) k.box(-9.38, 0.2, s * (0.6 + i * 1) , 0.04, 1.1, 0.7, wood, { bevel: 0.02 }) }
  k.within(-9.36, 0.78, 0, 90, k => { k.drum(0, 0, 0, 0.42, 0.05, gold, { sides: 24, tip: 90 }).sign(0, 0, 0.054, 0.6, 0.3, 'BONE\nVOYAGE', { paper: '#e0b040' }) })
  k.within(-11.9, 0.84, 0, 90, k => { k.box(0, 0, 0, 1.1, 0.5, 0.8, 'cloth 8e2f3c', { bevel: 0.06 }).box(0, 0.4, -0.34, 1.1, 1.3, 0.16, 'cloth 8e2f3c', { bevel: 0.07 }).box(0, 1.6, -0.34, 1.24, 0.16, 0.22, gold, { bevel: 0.03 }).solid(-0.55, -0.42, 0.55, 0.4, 0, 0.5) })
  k.within(-9.6, 1.57, 1.7, 40, k => k.drum(0, 0, 0, 0.16, 0.05, dark, { sides: 16 }).drum(0, 0.06, 0, 0.09, 0.26, wood, { sides: 14, tip: 90 }).bar([0, 0.06, 0.1], [0.5, 0.1, 0.1], 0.025, wood, 7))
  // The witness has a box of its own, and it is not big enough to hide in.
  k.within(-5.8, 0, -5.4, 0, k => { block(k, -0.8, -0.8, 0.8, 0.8, 0, 0.24, dark); block(k, 0.7, -0.8, 0.8, 0.8, 0.24, 1.05, wood); block(k, -0.8, -0.8, 0.8, -0.7, 0.24, 1.05, wood); block(k, -0.8, 0.7, 0.8, 0.8, 0.24, 1.05, wood) })
  // Twelve seats for the jury in two rows. They left early.
  for (const r of [0, 1]) { block(k, -6.4, 5.2 + r * 1.5, 0.4, 6.7 + r * 1.5, 0, r ? 0.42 : 0.02, dark); for (let i = 0; i < 6; i++) k.box(-5.8 + i * 1.12, r ? 0.42 : 0.02, 6.1 + r * 1.5, 0.7, 0.36, 0.6, green, { bevel: 0.05 }).box(-5.8 + i * 1.12, r ? 0.7 : 0.3, 6.4 + r * 1.5, 0.7, 0.55, 0.12, green, { bevel: 0.05 }); k.solid(-6.2, 5.85 + r * 1.5, 0.2, 6.46 + r * 1.5, 0, r ? 0.8 : 0.38) }
  block(k, -6.4, 4.4, -3.6, 4.5, 0, 0.8, wood, 0.01); block(k, -2.4, 4.4, 0.4, 4.5, 0, 0.8, wood, 0.01)
  // Two tables for two sides of the story, and paper, paper, paper.
  for (const [z, t] of [[-3, 'YES'], [3, 'NO']]) { block(k, 0.8, z - 0.9, 2, z + 0.9, 0, 0.78, wood, 0.02); k.box(1.4, 0.78, z, 1.36, 0.05, 1.96, dark, { bevel: 0.015 }).box(1.3, 0.83, z + 0.4, 0.3, 0.16, 0.24, CREAM, { bevel: 0, turn: 12 }).box(1.5, 0.83, z - 0.4, 0.3, 0.05, 0.24, CREAM, { bevel: 0, turn: -20 }); poster(k, 0.77, 0.42, z, -90, 0.7, 0.36, t) }
  // The public: benches, a bar with a gate, columns.
  for (const s of [-1, 1]) { block(k, 4.6, s > 0 ? 1.5 : -7, 4.72, s > 0 ? 7 : -1.5, 0, 0.85, wood, 0.01); for (const x of [7, 9]) { block(k, x - 0.3, s > 0 ? 1.7 : -6.4, x + 0.3, s > 0 ? 6.4 : -1.7, 0, 0.4, wood, 0.02); block(k, x + 0.2, s > 0 ? 1.7 : -6.4, x + 0.32, s > 0 ? 6.4 : -1.7, 0.4, 0.95, wood, 0.02) } }
  for (const [x, z] of [[-8, 7.6], [-8, -7.6], [3, 7.6], [3, -7.6], [11, 7.6], [11, -7.6]]) k.box(x, 0, z, 0.86, 0.2, 0.86, CREAM, { bevel: 0.03, solid: true }).drum(x, 0.2, z, 0.34, 3.4, 'plaster f4ead4', { sides: 18, solid: true }).box(x, 3.6, z, 0.86, 0.2, 0.86, CREAM, { bevel: 0.03 })
  // Justice: a big pair of scales, a bone on one side and nothing on the other.
  k.within(-2.6, 0, -1.1, 0, k => { k.drum(0, 0, 0, 0.5, 0.18, dark, { sides: 20, solid: true }).drum(0, 0.18, 0, 0.07, 1.9, gold, { sides: 10, bevel: 0 }).bar([-0.8, 1.85, 0], [0.8, 2.15, 0], 0.04, gold, 8); for (const [s, y] of [[-1, 1.05], [1, 1.35]]) { for (const q of [-1, 1]) k.bar([s * 0.8, y + 0.8, 0], [s * 0.8 + q * 0.26, y, 0], 0.01, gold, 4); k.lathe(s * 0.8, y - 0.08, 0, [[0, 0], [0.24, 0.02], [0.32, 0.1], [0, 0.05]], gold, { sides: 18 }) } k.bar([-0.95, 1.1, 0], [-0.65, 1.1, 0], 0.04, CREAM, 8).solid(-0.1, -0.1, 0.1, 0.1, 0.18, 2) })
  poster(k, 12.96, 1.9, 0, -90, 3.4, 0.8, 'COURT OF APPEALS\nit appeals to nobody'); poster(k, -12.96, 2.7, 0, 90, 3, 0.7, 'ORDER!\n(two coffees)', { paper: '#8e2f3c', ink: '#fff8ea' })
  poster(k, -2, 1.9, -8.48, 0, 3, 0.7, 'OBJECTIONS\nthrown here'); poster(k, 7, 1.9, 8.48, 180, 3, 0.7, 'Guilty until\nproven wet')
  for (const [x, z, y] of [[-11, 2.2, 0.84], [-11, -2.2, 0.84], [-8.2, -6.2], [-8.4, 4.8], [-3, 5], [-3.4, -7.4], [2.9, 0.2], [6, 7.6], [6, -7.6], [11.9, 3], [11.9, -3], [8, 0]]) set.start(x, z, y)
  row(set, [-6, -3.6, 0, 3.2], -0.4); row(set, [-6.6, 6.6], 5.8); set.gift(-7.4, 0)
}

// ---- No Diving ------------------------------------------------------------------------------------------
function pool(k, set, rnd) {
  const deep = 1.02, tile = 'tiles bfe6ee', deck = 'slabs e8d8c0', X = 7.6, Z = 4.4
  // The deck around a pool somebody let the water out of.
  block(k, -13, -8.5, 13, -Z, -1.5, 0, deck); block(k, -13, Z, 13, 8.5, -1.5, 0, deck); block(k, -13, -Z, -X, Z, -1.5, 0, deck); block(k, X, -Z, 13, Z, -1.5, 0, deck)
  block(k, -X, -Z, X, Z, -1.5, -deep, tile); for (const s of [-1, 1]) k.box(0, -deep, s * (Z - 0.012), X * 2, deep, 0.024, tile, { bevel: 0 }).box(s * (X - 0.012), -deep, 0, 0.024, deep, Z * 2, tile, { bevel: 0 }).box(0, -0.02, s * (Z + 0.2), X * 2 + 0.8, 0.05, 0.4, '4fa8c8', { bevel: 0.01 }).box(s * (X + 0.2), -0.02, 0, 0.4, 0.05, Z * 2, '4fa8c8', { bevel: 0.01 })
  for (const z of [-2.2, 0, 2.2]) k.box(1.4, -deep, z, X * 2 - 4, 0.006, 0.14, '3a6a9a', { bevel: 0 })
  // Shallow end, steps at the deep end, and what floats when there is water.
  ramp(k, -4.4, -deep, 0, 180, 3.2, Z * 2, deep, tile); for (const s of [-1, 1]) stairs(k, X - 1.9, -deep, s * (Z - 0.8), 0, 1.9, 1.5, deep, tile, '4fa8c8')
  k.lathe(-1.4, -deep, 1.5, [[0.5, 0], [0.95, 0.12], [1.05, 0.4], [0.95, 0.68], [0.5, 0.8], [0.4, 0.4]], 'wet f2688f', { sides: 26, smooth: true }).solid(-2.2, 0.7, -0.6, 2.3, -deep, -deep + 0.72)
  k.within(2.6, -deep, -1.3, 150, k => { k.ball(0, 0.5, 0, 0.72, 'wet ffc93a', { sides: 20, tall: 0.75 }).ball(0.55, 1.15, 0, 0.42, 'wet ffc93a', { sides: 18 }).ball(-0.7, 0.75, 0, 0.26, 'wet ffc93a', { sides: 12 }).box(0.98, 1.06, 0, 0.3, 0.1, 0.36, 'wet f5813a', { bevel: 0.04 }); for (const s of [-1, 1]) k.ball(0.8, 1.28, s * 0.22, 0.055, '2b2030', { sides: 8 }) }).solid(1.9, -2, 3.3, -0.6, -deep, 0.05)
  k.box(4.6, -deep, 2.2, 0.5, 0.9, 1.5, 'cloth 7dd0b0', { bevel: 0.08, solid: true }).box(-3, -deep, -2.7, 1.5, 0.75, 0.4, 'cloth ffb8a0', { bevel: 0.08, solid: true })
  // The board, which is why there is a rule.
  k.box(9.4, 0, 0, 0.6, 0.62, 0.8, CREAM, { solid: true, bevel: 0.02 }).box(8.2, 0.62, 0, 3.4, 0.07, 0.56, '4fa8c8', { bevel: 0.015 }).solid(6.5, -0.28, 9.9, 0.28, 0.6, 0.69); for (const s of [-1, 1]) k.bar([9, 0.6, s * 0.4], [9, 1.3, s * 0.4], 0.025, 'metal c8ccd0', 6).bar([9, 1.3, s * 0.4], [9.8, 1.3, s * 0.4], 0.025, 'metal c8ccd0', 6)
  for (const [x, z] of [[-3, Z], [3, -Z]]) for (const s of [-1, 1]) k.bar([x + s * 0.24, -0.8, z > 0 ? z - 0.06 : z + 0.06], [x + s * 0.24, 0.6, z > 0 ? z - 0.06 : z + 0.06], 0.025, 'metal c8ccd0', 6).bar([x + s * 0.24, 0.6, z > 0 ? z - 0.06 : z + 0.06], [x + s * 0.24, 0.6, z * 1.09], 0.025, 'metal c8ccd0', 6)
  // On the deck: loungers, a snack stand, whoever watches over it all.
  for (const [x, z, t, c] of [[-10.6, -6.6, 90, RED], [-10.6, -5.2, 90, SUN], [2, 6.9, 0, BLUE], [3.4, 6.9, 0, RED], [-1.6, -7, 180, SUN]]) k.within(x, 0, z, t, k => k.box(0, 0.24, 0, 0.7, 0.08, 1.7, CREAM, { bevel: 0.01 }).box(0, 0.32, 0.12, 0.62, 0.03, 1.2, c, { bevel: 0 }).box(0, 0.36, -0.72, 0.7, 0.55, 0.07, CREAM, { bevel: 0.01, tip: -34 }).solid(-0.35, -0.85, 0.35, 0.85, 0, 0.34))
  k.within(-10.4, 0, 6.2, 135, k => { block(k, -1.3, -0.35, 1.3, 0.35, 0, 0.95, 'planks 7dd0b0', 0.02); k.box(0, 0.95, 0, 2.8, 0.07, 0.9, CREAM, { bevel: 0.02 }); for (const s of [-1, 1]) k.box(s * 1.25, 0.95, -0.25, 0.07, 1.3, 0.07, CREAM, { bevel: 0 }); for (let i = 0; i < 7; i++) k.box(-1.2 + i * 0.4, 2.2, 0.05, 0.4, 0.06, 1.1, i % 2 ? 'cloth fff8ea' : RED, { bevel: 0, tip: 12 }); k.sign(0, 0.5, 0.362, 2, 0.5, 'ICE BONE · 2 BARKS', { as: 'card', font: 'diner', paper: '#fff8ea' }) })
  k.within(0, 0, -7.4, 0, k => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * 0.55, 0, b * 0.5], [a * 0.36, 1.7, b * 0.32], 0.05, 'wet e2483f', 8); k.box(0, 1.7, 0, 0.9, 0.08, 0.8, 'wet e2483f', { bevel: 0.02 }).box(0, 1.78, -0.36, 0.9, 0.7, 0.07, 'wet e2483f', { bevel: 0.02 }).sign(0, 1.2, 0.42, 0.6, 0.24, 'BARK\nWATCH').solid(-0.55, -0.5, 0.55, 0.5, 0, 1.78) })
  shade(k, -8.7, -6.9, 'cloth 3f7fd0', 'cloth fff8ea'); shade(k, 5.4, 6.9, 'cloth e2483f', 'cloth fff8ea', -7); block(k, 9.6, 4.6, 11.8, 5, 0, 1, 'cloth 7dd0b0', 0.06); block(k, 10.6, -5.6, 11, -3, 0, 1, 'cloth ffb8a0', 0.06); block(k, -9.6, -1, -9.2, 1.6, 0, 1, SUN, 0.06); tree(k, 11.9, 7.4, rnd, 1.8); tree(k, -12, -0.6, rnd, 1.7)
  board(k, 6.6, -8.1, 0, 3.6, 1.2, 'NO DIVING.\nNo water, look.', { up: 1.1, paper: '#3f8fc4', ink: '#fff8ea' }); board(k, -3.6, 8.1, 180, 3.6, 1.2, 'P in the pool:\nthere is none now.', { up: 1.1 })
  for (const [x, z, y] of [[-12, 3], [-12, -4], [-6.4, 7.2], [-5.4, -7], [0.2, 7.2], [8, 7], [12.2, 1], [12, -7], [3.4, -7], [5.4, 0, -deep], [-3.6, 3, -deep], [-10.6, -2.4]]) set.start(x, z, y)
  row(set, [-3.4, -0.4, 3.4], 0.6, -deep); set.gift(-6.4, -5.6); set.gift(-6.4, 5.6); set.gift(8.6, -5.6); set.gift(8, 5.6)
}

export const DODGE = [
  { key: 'gym', goals: [5, 9, 14], name: 'Gym Class Zero', theme: 'gym', stars: 1, size: [26, 16], about: 'Everybody gets picked last here. Mind the pommel horse.', draw: gym },
  { key: 'sand', goals: [5, 9, 14], name: 'Sand Trap', theme: 'pirate', stars: 2, size: [26, 17], about: 'Castles to hide behind, one hill to regret.', draw: sand },
  { key: 'neon', goals: [5, 9, 14], name: 'Neon Dodger', theme: 'neon', stars: 3, size: [25, 16], bounce: 0.86, about: 'It is 1985, and the balls bounce like it.', draw: neon },
  { key: 'snow', goals: [5, 9, 14], name: 'Snowballs Not Included', theme: 'frost', stars: 3, size: [26, 17], bounce: 0.5, about: 'Two forts and a referee who saw nothing.', draw: snow },
  { key: 'appeals', goals: [5, 9, 14], name: 'Court of Appeals', theme: 'library', stars: 4, size: [26, 17], about: 'Every throw is an objection. Overruled!', draw: appeals },
  { key: 'pool', goals: [5, 9, 14], name: 'No Diving', theme: 'burbs', stars: 5, size: [26, 17], about: 'Somebody let the water out. The rubber duck stayed.', draw: pool }
]
DODGE.forEach((m, i) => { m.at = placeOf(FIRST + i); m.field = m.court = true })
