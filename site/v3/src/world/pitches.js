import { placeOf } from './arenas.js'
import { poster, tree } from './fields.js'

// The pitches of the Fetch Club: football with one big tennis ball, on paws or in buggies. A pitch is drawn like a court
// of the dodgeball hall, see courts.js and `build` in fields.js. What the ball itself runs into is `pitch`, in a few
// numbers that tennis.js explains; `lay` draws exactly those and makes the same of them for the dogs.
// Blue keeps the goal at -x and plays towards +x.
const { ceil, SQRT2 } = Math
const FIRST = 65                                              // its places come after those of the climbing courses
const BLUE = '3f8fe0', ORANGE = 'f5813a', CREAM = 'fff8ea'
const both = (k, draw) => { for (const s of [1, -1]) k.within(0, 0, 0, s > 0 ? 0 : 180, k => draw(k, s)) }
const ring = (k, x, z, r, w, colour, y = 0.006) => k.lathe(x, y, z, [[r + w / 2, 0], [r + w / 2, 0.005], [r - w / 2, 0.005]], colour, { sides: 44 })

// The ground, its lines, the boards around it, two goals, and whatever stands in the way: for the eye and for the paws.
function lay(k, { long: L, wide: W, corner: C, goal: [gw, gh, gd], posts, boxes }, { floor: F, other = F, line = CREAM, board: B = CREAM, rows = 'planks b8824a', net = CREAM }) {
  const thick = 0.1, T = 0.008, n = 2 * ceil(L / 2.4), step = 2 * L / n, big = gw > 4
  k.solid(-L - gd - 1, -W - 1, L + gd + 1, W + 1, -1.5, 0)
  for (let i = 0; i < n; i++) k.box(-L + (i + 0.5) * step, -0.4, 0, step, 0.4, W * 2, i % 2 ? F : other, { bevel: 0 })
  // Lines: the middle, its circle, the box in front of each goal.
  const w = big ? 0.16 : 0.09
  k.box(0, 0, 0, w, T, W * 2, line, { bevel: 0 }); ring(k, 0, 0, gw * 0.9, w, line); ring(k, 0, 0, w * 1.4, w * 2, line)
  both(k, (k, s) => {
    const own = s > 0 ? ORANGE : BLUE, bx = gw * 1.25, bz = gw * 1.5
    k.box(L - bx, 0, 0, w, T, bz * 2, line, { bevel: 0 }); for (const q of [-1, 1]) k.box(L - bx / 2, 0, q * bz, bx, T, w, line, { bevel: 0 })
    k.box(L - w / 2, 0, 0, w, T, gw * 2, line, { bevel: 0 }).box(L + gd / 2, -0.4, 0, gd, 0.405, gw * 2, own, { bevel: 0 })
    // The goal: posts, a bar, and a net one sees through.
    const t = big ? 0.13 : 0.08
    for (const q of [-1, 1]) { k.drum(L, 0, q * gw, t, gh + t, own, { sides: 12, bevel: 0 }).bar([L, gh, q * gw], [L + gd, gh, q * gw], t * 0.5, own, 6).bar([L + gd - 0.05, 0, q * gw], [L + gd - 0.05, gh, q * gw], t * 0.5, own, 6) }
    k.bar([L, gh, -gw], [L, gh, gw], t, own, 12).bar([L + gd - 0.05, gh, -gw], [L + gd - 0.05, gh, gw], t * 0.5, own, 6)
    const mesh = big ? 0.55 : 0.32, r = 0.012
    for (let z = -gw + mesh; z < gw - 0.1; z += mesh) k.bar([L + gd - 0.05, 0, z], [L + gd - 0.05, gh, z], r, net, 4).bar([L, gh, z], [L + gd - 0.05, gh, z], r, net, 4)
    for (let y = mesh; y < gh - 0.05; y += mesh) { k.bar([L + gd - 0.05, y, -gw], [L + gd - 0.05, y, gw], r, net, 4); for (const q of [-1, 1]) k.bar([L, y, q * gw], [L + gd, y, q * gw], r, net, 4) }
    for (let x = L + mesh; x < L + gd - 0.1; x += mesh) { k.bar([x, gh, -gw], [x, gh, gw], r, net, 4); for (const q of [-1, 1]) k.bar([x, 0, q * gw], [x, gh, q * gw], r, net, 4) }
    k.solid(L, -gw, L + gd, gw, gh, 14)
    // Beside the goals: a board, and steps to sit on behind it.
    for (const q of [-1, 1]) {
      const z0 = gw + t, z1 = W - C, long = z1 - z0, mid = q * (z0 + z1) / 2
      k.solid(L, q > 0 ? gw : -W - 1, L + gd + 1, q > 0 ? W + 1 : -gw, -22, 14)
      if (long > 0.2) k.box(L + thick / 2, 0, mid, thick, 0.8, long, B, { bevel: 0.02 }).box(L + thick / 2, 0.8, mid, thick + 0.05, 0.05, long, own, { bevel: 0 })
      for (let i = 0; i < 3; i++) k.box(L + 0.35 + (i + 0.5) * (gd - 0.35) / 3, 0, q * (gw + 0.1 + (W - gw) / 2), (gd - 0.35) / 3, 0.35 + i * 0.32, W - gw - 0.2, rows, { bevel: 0 })
      // The corner is cut off: one board for the eye, little steps for the paws.
      const cx = L - C / 2, cz = q * (W - C / 2)
      k.box(cx + 0.035, 0, cz + q * 0.035, C * SQRT2, 0.8, thick, B, { turn: q * 45, bevel: 0.02 }).box(cx + 0.035, 0.8, cz + q * 0.035, C * SQRT2, 0.05, thick + 0.05, own, { turn: q * 45, bevel: 0 })
      const m = ceil(C / 0.3); for (let i = 0; i < m; i++) { const x0 = L - C + i * C / m, z = W - (i + 0.5) * C / m; k.solid(x0, q > 0 ? z : -W - 1, x0 + C / m, q > 0 ? W + 1 : -z, -22, 14) }
    }
  })
  for (const [x, z, r, h] of posts) { const a = r * 0.86; k.solid(x - a, z - a, x + a, z + a, 0, h) }
  for (const [x, z, a, b, h] of boxes) k.solid(x - a, z - b, x + a, z + b, 0, h)
}
// Where it says who plays, and the places to come in.
const begins = (set, { long, wide }) => { for (const s of [-1, 1]) for (const [a, b] of [[0.24, 0.1], [0.42, -0.5], [0.5, 0.52], [0.84, 0]]) set.start(s * a * long, -s * b * wide * -1) }

const P = more => ({ long: 15, wide: 9.5, corner: 2.2, goal: [2.3, 2.05, 1.7], r: 0.43, g: 12, hop: 0.66, drag: 0.55, posts: [], boxes: [], ...more })
const B = more => P({ long: 27, wide: 17, corner: 5, goal: [4.6, 3.7, 3], r: 0.95, hop: 0.7, drag: 0.32, ...more })

// ---- Central Bark ---------------------------------------------------------------------------------
function park(k, set, rnd, { pitch }) {
  lay(k, pitch, { floor: '7cc256', other: '70b54c', board: CREAM }); begins(set, pitch)
  const { long: L, wide: W, goal } = pitch
  both(k, (k, s) => {
    for (const z of [-1, 1]) for (const a of [0.45, 0.8]) tree(k, L + 1.05, z * (goal[0] + (W - goal[0]) * a), rnd, 2.4)
    poster(k, 0, 1.5, -W - 0.02, 0, 4.6, 0.9, s > 0 ? 'CENTRAL BARK\nno cats on the grass' : 'DROP IT!\n(the ball. please.)', { paper: s > 0 ? '#3f8fe0' : '#f5813a', ink: '#fff8ea' })
    poster(k, -8, 1.3, -W - 0.02, 0, 3.4, 0.7, s > 0 ? 'Good boys: 11\nBad boys: 0' : 'Lost: one stick.\nVery good stick.'); poster(k, 8, 1.3, -W - 0.02, 0, 3.4, 0.7, s > 0 ? 'Dig here' : 'Please do not dig here', { paper: '#ffe7a8' })
  })
}
// ---- Sand in the Snout ---------------------------------------------------------------------------
function beach(k, set, rnd, { pitch }) {
  lay(k, pitch, { floor: 'f0d9a0', other: 'ead092', line: '4fa8c8', board: 'planks 7dd0b0', rows: 'planks fff8ea' }); begins(set, pitch)
  const { wide: W } = pitch
  for (const [i, [x, z, r]] of pitch.posts.entries()) {
    const c = i ? ORANGE : BLUE
    k.drum(x, 0, z, r, 2.5, CREAM, { sides: 10, bevel: 0 }).lathe(x, 2.3, z, [[1.9, 0], [1.3, 0.34], [0.6, 0.56], [0, 0.64]], 'cloth ' + c, { sides: 14 }).drum(x, 2.92, z, 0.07, 0.16, CREAM, { sides: 8, bevel: 0 })
    k.drum(x, 0, z, 0.42, 0.06, 'd8bb78', { sides: 14, top: 0.25, bevel: 0 })
  }
  both(k, (k, s) => {
    for (let i = 0; i < 9; i++) k.ball((rnd() * 2 - 1) * 12, 0.005, (rnd() * 2 - 1) * (W - 1.5), 0.3 + rnd() * 0.5, 'e4c98a', { sides: 8, tall: 0.05 })
    poster(k, 0, 1.45, -W - 0.02, 0, 5, 0.9, s > 0 ? 'SAND IN THE SNOUT\nsince this morning' : 'The tide is out.\nSo is the goalkeeper.', { paper: '#4fa8c8', ink: '#fff8ea' })
    poster(k, s * 9, 1.3, -W - 0.02, 0, 3.2, 0.7, s > 0 ? 'Ice cream: sold out' : 'Seagulls: also players', { paper: '#ffe7a8' })
  })
}
// ---- Slippery When Wagging ------------------------------------------------------------------------
function rink(k, set, rnd, { pitch }) {
  lay(k, pitch, { floor: 'glass cfeafa', other: 'glass c4e3f6', line: 'e2483f', board: CREAM, rows: 'planks 8fb8d8' }); begins(set, pitch)
  const { wide: W } = pitch
  // Two snowmen who never move, and are always in the way.
  for (const [x, z, r] of pitch.posts) k.within(x, 0, z, z > 0 ? 180 : 0, k => {
    k.ball(0, 0.45, 0, r, 'f6fbff', { sides: 18 }).ball(0, 1.12, 0, r * 0.72, 'f6fbff', { sides: 16 }).ball(0, 1.62, 0, r * 0.5, 'f6fbff', { sides: 14 })
    k.bar([0, 1.62, 0.2], [0, 1.58, 0.56], 0.045, 'f08a3a', 6).drum(0, 1.84, 0, 0.27, 0.03, '3a3a44', { sides: 14, bevel: 0 }).drum(0, 1.87, 0, 0.18, 0.26, '3a3a44', { sides: 14, bevel: 0 })
    for (const s of [-1, 1]) k.ball(s * 0.1, 1.7, 0.25, 0.03, '2a2a30', { sides: 6 }).bar([s * 0.35, 1.2, 0], [s * 0.85, 1.5, 0.1], 0.025, '7a5236', 5)
  })
  both(k, (k, s) => {
    poster(k, 0, 1.45, -W - 0.02, 0, 5, 0.9, s > 0 ? 'SLIPPERY\nWHEN WAGGING' : 'Snowmen are\npart of the game', { paper: '#e2483f', ink: '#fff8ea' })
    poster(k, s * 9, 1.3, -W - 0.02, 0, 3.4, 0.7, s > 0 ? 'Do not lick the ice' : 'Who licked the ice?', { paper: '#cfeafa' })
  })
}
// ---- Toy Box Derby ------------------------------------------------------------------------------------
function toybox(k, set, rnd, { pitch }) {
  lay(k, pitch, { floor: 'planks e0b070', other: 'planks d8a662', line: CREAM, board: 'ffc93a', rows: '4cb35c' }); begins(set, pitch)
  const { long: L, wide: W, corner: C } = pitch
  // Blocks with letters in the corners, where nobody can drive.
  both(k, (k, s) => {
    for (const q of [-1, 1]) for (const [i, [a, b, h]] of [[0.95, 0.5, 1.6], [0.4, 1.0, 1.3]].entries()) { const x = L - C * 0.22 * a * 2, z = q * (W - C * 0.22 * b * 2 + 0.4); k.box(x + 0.5, 0, z, h, h, h, ['e8483f', '3f8fe0', '4cb35c', 'f5813a'][(i + (q > 0 ? 2 : 0) + (s > 0 ? 1 : 0)) % 4], { bevel: 0.1, turn: 20 * q + i * 30 }) }
    poster(k, 0, 2.1, -W - 0.02, 0, 9, 1.5, s > 0 ? 'TOY BOX DERBY' : 'Batteries not included', { paper: '#e8483f', ink: '#fff8ea' })
    poster(k, s * 15, 1.8, -W - 0.02, 0, 5.4, 1.1, s > 0 ? 'Ages 3 to 103' : 'Tidy up afterwards!\nMum', { paper: '#ffe7a8' })
  })
}
// ---- Level Five, Bay Nine ----------------------------------------------------------------------------
function garage(k, set, rnd, { pitch }) {
  lay(k, pitch, { floor: 'slabs 8f95a0', other: 'slabs 868c98', line: 'ffc93a', board: 'f0f0ea', rows: 'slabs a8aeb8' }); begins(set, pitch)
  const { wide: W } = pitch
  // Two columns somebody has driven into before, and bays nobody parks in.
  for (const [x, z, a, b, h] of pitch.boxes) { k.box(x, 0, z, a * 2, h, b * 2, 'plaster d8dce2', { bevel: 0.04 }); for (let i = 0; i < 3; i++) k.box(x, 0.2 + i * 0.44, z, a * 2 + 0.05, 0.22, b * 2 + 0.05, i % 2 ? '2f333c' : 'ffc93a', { bevel: 0.02 }); k.box(x, h, z, a * 2 + 0.3, 0.12, b * 2 + 0.3, '5a606c', { bevel: 0.03 }) }
  both(k, (k, s) => {
    for (let i = 0; i < 6; i++) k.box(-12.5 + i * 5, 0, -W + 2.3, 0.14, 0.008, 4.6, CREAM, { bevel: 0 })
    poster(k, 0, 2.1, -W - 0.02, 0, 9, 1.5, s > 0 ? 'LEVEL 5, BAY 9' : 'You parked on 4.', { paper: '#2f333c', ink: '#ffc93a' })
    poster(k, s * 15, 1.8, -W - 0.02, 0, 5.4, 1.1, s > 0 ? 'Max. height:\none ball' : 'Ticket lost?\nSo is the match.', { paper: '#ffe7a8' })
  })
}
// ---- One Giant Bounce --------------------------------------------------------------------------------
function moon(k, set, rnd, { pitch }) {
  lay(k, pitch, { floor: 'rock b8b4c4', other: 'rock aeaabc', line: 'glow 8fe8ff', board: 'metal d8dce6', rows: 'metal 8a90a4', net: 'glow 8fe8ff' }); begins(set, pitch)
  const { wide: W } = pitch
  both(k, (k, s) => {
    for (let i = 0; i < 7; i++) { const x = (rnd() * 2 - 1) * 23, z = -2 - rnd() * (W - 5), r = 0.8 + rnd() * 1.6; ring(k, x, z, r, 0.28, 'c8c4d4', 0.002) }
    poster(k, 0, 2.1, -W - 0.02, 0, 9, 1.5, s > 0 ? 'ONE GIANT BOUNCE' : 'In space, no one\nhears the whistle', { paper: '#2a2a4a', ink: '#8fe8ff' })
    poster(k, s * 15, 1.8, -W - 0.02, 0, 5.4, 1.1, s > 0 ? 'Return ball to Earth' : 'Oxygen: bring own', { paper: '#ffe7a8' })
  })
}

const GOALS = [1, 3, 5]
export const PITCHES = [
  { key: 'park', name: 'Central Bark', theme: 'burbs', stars: 1, pitch: P(), about: 'Grass, two goals, one ball everybody wants. On paws.', draw: park },
  { key: 'beach', name: 'Sand in the Snout', theme: 'pirate', stars: 2, pitch: P({ long: 15.5, wide: 10, drag: 1.5, hop: 0.46, posts: [[0, -5.6, 0.1, 2.5], [0, 5.6, 0.1, 2.5]] }), about: 'The ball stops dead, the parasols do not move. On paws.', draw: beach },
  { key: 'rink', name: 'Slippery When Wagging', theme: 'frost', stars: 3, pitch: P({ long: 16, wide: 10.5, drag: 0.1, hop: 0.55, corner: 3, posts: [[0, -4.6, 0.55, 1.8], [0, 4.6, 0.55, 1.8]] }), about: 'On ice the ball never stops. On paws, mostly.', draw: rink },
  { key: 'toybox', name: 'Toy Box Derby', theme: 'toys', stars: 2, buggies: true, pitch: B(), about: 'Football in buggies, with a ball bigger than you.', draw: toybox },
  { key: 'garage', name: 'Level Five, Bay Nine', theme: 'roofs', stars: 4, buggies: true, pitch: B({ wide: 16, boxes: [[0, -7, 0.55, 0.55, 2.6], [0, 7, 0.55, 0.55, 2.6]] }), about: 'In buggies on top of a car park. Mind the columns.', draw: garage },
  { key: 'moon', name: 'One Giant Bounce', theme: 'moon', stars: 5, buggies: true, pitch: B({ g: 4.8, hop: 0.76, drag: 0.2, drop: 4 }), about: 'In buggies on the moon. What goes up takes its time.', draw: moon }
]
PITCHES.forEach((m, i) => {
  const { long, wide, goal } = m.pitch
  m.at = placeOf(FIRST + i); m.field = m.court = m.grounds = true; m.goals = GOALS; m.size = [2 * (long + goal[2]), 2 * wide]; m.team = m.buggies ? 2 : 3
  const draw = m.draw; m.draw = (k, set, rnd) => draw(k, set, rnd, m)
})
