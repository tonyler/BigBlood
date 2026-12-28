import { Kit } from './kit.js'
import { SITES } from './lands.js'
import { flight, mound } from './mounds.js'
import { trampoline } from './course.js'
import { tidy } from '../character/looks.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, ROPE } from '../game/kinds.js'

// What somebody built out there long ago: three pyramids in the desert. This file is their plan;
// mounds.js piles up the stones. In a pyramid's own square north is negative z, and height 0 is the sand.
const { sin, cos, PI, max, abs } = Math
const SAND = 'blocks e0b878 1.7 1', WARM = 'blocks d0a468 1.5 1', PALE = 'slabs d8b47c', GOLD = 'metal f2bc3c', TORCH = [1, 0.62, 0.26]

// ---- Things that stand in them ---------------------------------------------------------
// A burning torch on a wall that looks along +z here.
function torch(k, x, y, z, turn = 0) {
  k.within(x, y, z, turn, k => {
    k.bar([0, -0.32, 0.03], [0, 0.05, 0.16], 0.035, 'grain 6a4428', 8).lathe(0, 0.03, 0.17, [[0.03, 0], [0.1, 0.1], [0.085, 0.13], [0, 0.13]], 'metal 8a6a3a', { sides: 10 })
    k.ball(0, 0.24, 0.17, 0.075, 'glow ffb040', { tall: 1.7, sides: 9 }).ball(0, 0.21, 0.17, 0.045, 'glow fff2c0', { tall: 1.6, sides: 8 })
  })
}
// A pointed stone, tall and thin, with a golden tip.
function needle(k, x, z, high) {
  const r = high * 0.085
  k.lathe(x, -0.5, z, [[r * 1.9, 0], [r * 1.9, 0.9], [r * 1.6, 1.0], [0, 1.0]], SAND, { sides: 4, turn: 45 }).lathe(x, 0.45, z, [[r * 1.3, 0], [r * 0.85, high]], 'e6c48c', { sides: 4, turn: 45 }).lathe(x, 0.45 + high, z, [[r * 0.85, 0], [0, r * 1.7]], GOLD, { sides: 4, turn: 45 })
  k.solid(x - r * 1.3, z - r * 1.3, x + r * 1.3, z + r * 1.3, 0, 0.5).solid(x - r * 0.85, z - r * 0.85, x + r * 0.85, z + r * 0.85, 0.5, high)
}
// A Huahua of stone that lies before the gate and watches who comes. It looks along +z.
function watcher(k, x, z, turn, size) {
  const S = 'blocks dcb274 1.5 .8', M = 'dcb274'
  k.within(x, 0, z, turn, k => {
    k.box(0, -0.6, -0.4, 2.1, 1.0, 5.4, SAND, { bevel: 0.06 }).solid(-1.05, -3.1, 1.05, 2.3, -1, 0.4)
    k.box(0, 0.4, -1.1, 1.3, 1.05, 3.2, S, { bevel: 0.32 }).box(0, 0.4, 0.3, 1.05, 1.5, 1.0, S, { bevel: 0.3 }).solid(-0.65, -2.7, 0.65, 0.75, 0.4, 1.45)
    for (const s of [-1, 1]) {
      k.box(s * 0.42, 0.4, 1.15, 0.34, 0.32, 1.9, M, { bevel: 0.12 }).box(s * 0.62, 0.4, -2.1, 0.42, 0.75, 1.0, M, { bevel: 0.18 })
      k.within(s * 0.42, 2.72, 0.35, 0, k => k.board([[-0.3, 0], [0.3, 0], [s * 0.34, 1.0], [s * 0.12, 1.12]], -0.09, 0.09, M), { roll: -s * 20 })
      k.ball(s * 0.25, 2.32, 1.02, 0.12, '8a6236', { sides: 10 })
    }
    k.ball(0, 2.25, 0.45, 0.68, M, { sides: 16, tall: 0.95 }).ball(0, 2.05, 1.05, 0.28, 'e6c088', { sides: 12, tall: 0.8 }).ball(0, 2.16, 1.32, 0.085, '6a4a2c', { sides: 8 })
    // The cloth on its head, striped, down to the shoulders.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(s * (0.62 + i * 0.045), 2.2 - i * 0.27, 0.3, 0.2, 0.27, 0.6 - i * 0.05, i % 2 ? 'e8c890' : '4f7f96', { bevel: 0.05 })
    k.box(0, 2.72, 0.42, 1.0, 0.14, 0.75, '4f7f96', { bevel: 0.05 }).solid(-0.6, -0.2, 0.6, 1.1, 1.45, 2.9)
  }, { size })
}
// The frame of a door in the north side; z is the wall it stands in.
function gate(k, z, y, wide, high) {
  for (const s of [-1, 1]) k.box(s * (wide / 2 + 0.32), y, z + 0.35, 0.64, high, 1.7, SAND, { bevel: 0.06, solid: true }).box(s * (wide / 2 + 0.3), y, z - 0.56, 0.5, high * 0.96, 0.14, 'c99a5c', { bevel: 0.03 })
  k.box(0, y + high, z + 0.35, wide + 1.8, 0.62, 1.9, SAND, { bevel: 0.08, solid: true })
  // A sun with wings.
  k.within(0, y + high + 0.31, z - 0.62, 180, k => { k.lathe(0, 0, 0, [[0, 0], [0.2, 0], [0.2, 0.06], [0, 0.1]], GOLD, { tip: 90, sides: 18 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(s * (0.52 + i * 0.05), -0.13 + i * 0.1, 0.02, 0.62 + i * 0.16, 0.075, 0.05, ['4f7f96', 'e0a13c', 'b8503a'][i], { bevel: 0.012 }) })
}
const heap = (k, x, y, z, r, salt = 1) => { for (let i = 0; i < 26; i++) { const a = i * 2.4 + salt, d = r * Math.sqrt(i / 26), s = 0.07 + 0.05 * abs(sin(i * 7.7 + salt)); i % 5 ? k.drum(x + d * sin(a), y + (r - d) * 0.42, z + d * cos(a), s, 0.028, GOLD, { sides: 10, bevel: 0, tip: 26 * sin(i * 3.1), roll: 24 * cos(i * 5.3) }) : k.ball(x + d * sin(a), y + 0.05 + (r - d) * 0.42, z + d * cos(a), 0.065, ['c8385a', '3f9fd0', '46b878'][i % 3], { sides: 6 }) } k.lathe(x, y, z, [[r, 0], [r * 0.5, r * 0.26], [0, r * 0.4]], GOLD, { sides: 12, smooth: true }) }
const jar = (k, x, y, z, s, colour = 'c8794a') => k.lathe(x, y, z, [[0, 0], [0.13 * s, 0], [0.24 * s, 0.22 * s], [0.2 * s, 0.42 * s], [0.1 * s, 0.5 * s], [0.13 * s, 0.58 * s], [0, 0.56 * s]], colour, { sides: 12, smooth: true }).solid(x - 0.18 * s, z - 0.18 * s, x + 0.18 * s, z + 0.18 * s, y, y + 0.56 * s)
// Stones that came down.
const fallen = (k, spots) => spots.forEach(([x, z, s], i) => { k.box(x, -0.25 * s, z, 1.5 * s, 0.95 * s, 1.1 * s, SAND, { bevel: 0.1, turn: i * 53, tip: 9 * sin(i * 3), roll: 8 * cos(i * 5) }).solid(x - 0.55 * s, z - 0.55 * s, x + 0.55 * s, z + 0.55 * s, -1, 0.66 * s) })
const crown = (k, y, r, h) => { k.box(0, y, 0, r * 2.1, 0.3, r * 2.1, SAND, { bevel: 0.05 }).lathe(0, y + 0.3, 0, [[r * 1.3, 0], [0, h]], GOLD, { sides: 4, turn: 45 }); k.solid(-r * 1.05, -r * 1.05, r * 1.05, r * 1.05, y, y + 0.3).solid(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6, y + 0.3, y + 0.3 + h * 0.4) }

// ---- The great pyramid -------------------------------------------------------------------
const GREAT = { half: 33, step: 1.2, tiers: 25 }
// Its rooms: the passage in, the hall, and the way out near the top.
const HALL = [[-1.1, -31, 1.1, -6, 3, 5], [-6, -6, 6, 6, 3, 11], [-1.1, 6, 1.1, 24, 9, 11]]
function great(shell, inside, blind) {
  const { half, step, tiers } = GREAT, top = half - step * (tiers - 1)
  mound(shell, inside, { ...GREAT, rooms: HALL, stone: SAND, walls: WARM, floor: PALE })
  // Up to the door, and on the west side all the way to the top.
  shell.within(0, 0, -(half - 2 * step) - 7.5, 0, k => flight(k, 3, 3, 7.5, 'blocks e6c48c 1.5 .25'))
  shell.within(-(half + step), 0, 0, 90, k => flight(k, 2.6, tiers, half + step - top, 'blocks e6c48c 1.3 .25'))
  gate(shell, -(half - 3 * step), 3, 2.2, 2); shell.within(0, 0, 0, 180, k => gate(k, -(half - 9 * step), 9, 2.2, 2))
  blind.box(0, 3, -(half - 3 * step) + 0.7, 2.2, 2, 0.05, '2c2030', { bevel: 0 }).box(0, 9, half - 9 * step - 0.7, 2.2, 2, 0.05, '2c2030', { bevel: 0 })
  crown(shell, tiers, 1.25, 2.6)
  for (const [x, z] of [[-3.1, -3.1], [3.1, -3.1], [3.1, 3.1]]) shell.ware(PARACHUTE, x, tiers + 0.14, z)
  shell.ware(BINOCULARS, -3.1, tiers + 0.05, 3.1)
  // Before the gate.
  for (const s of [-1, 1]) { watcher(shell, s * 6.6, -46, 180, 1.5); needle(shell, s * 3.6, -54, 7.5) }
  fallen(shell, [[17, -36, 1.2], [21, -37.5, 0.8], [-19, -35.6, 1], [36, 12, 1.3], [37.5, 15, 0.8], [35.8, -20, 0.9], [-9, 36, 1.2], [14, 37, 1], [-37, 22, 0.9]])
  // The passage: torches, and pictures in the hall.
  for (const [x, z, turn] of [[-1.1, -24, 90], [1.1, -17, -90], [-1.1, -10, 90]]) torch(inside, x, 4.35, z, turn)
  for (const s of [-1, 1]) {
    inside.within(s * 5.985, 5.6, 0, -s * 90, k => { k.sign(0, 0, 0, 8.6, 1.9, s > 0 ? 'hunt' : 'sun', { draw: 'glyphs' }); for (const t of [-1, 1]) k.box(0, t * 1.0 - 0.06, 0.02, 8.9, 0.12, 0.09, '4f7f96', { bevel: 0.02 }) })
    for (const z of [-3.4, 3.4]) {
      // Pillars that open like a flower.
      inside.lathe(s * 3.4, 3, z, [[0, 0], [0.75, 0], [0.75, 0.25], [0.52, 0.35], [0.46, 6.4], [0.62, 6.7], [0.95, 7.5], [0.95, 8], [0, 8]], 'd8b078', { sides: 14 }).solid(s * 3.4 - 0.45, z - 0.45, s * 3.4 + 0.45, z + 0.45, 3, 11)
      for (const [y, colour] of [[3.9, '4f7f96'], [8.6, 'b8503a'], [8.85, 'e0a13c']]) inside.drum(s * 3.4, y, z, 0.53, 0.16, colour, { sides: 16 })
    }
    torch(inside, s * 1.9, 5.0, -6, 0)
  }
  // In the middle lies the first Pharaoh, under a lid of gold.
  inside.box(0, 3, 0.4, 3.4, 0.3, 4.6, PALE, { solid: true }).box(0, 3.3, 0.4, 2.6, 0.3, 3.8, PALE, { solid: true })
  inside.box(0, 3.6, 0.4, 1.3, 0.62, 2.7, '4f7f96', { bevel: 0.07 }).box(0, 4.22, 0.4, 1.4, 0.14, 2.8, GOLD, { bevel: 0.05 }).solid(-0.7, -1, 0.7, 1.8, 3.6, 4.6)
  for (let i = 0; i < 5; i++) inside.box(0, 3.62, -0.72 + i * 0.56, 1.34, 0.56, 0.12, i % 2 ? 'e0a13c' : 'b8503a', { bevel: 0.02 })
  // On the lid the Pharaoh in gold, chin up, looking at whoever comes in.
  inside.box(0, 4.3, 0.75, 0.86, 0.36, 1.9, GOLD, { bevel: 0.16 })
  inside.within(0, 4.36, -0.42, 180, k => {
    k.ball(0, 0.42, 0, 0.42, GOLD, { sides: 18, tall: 0.95 }).ball(0, 0.3, 0.36, 0.17, GOLD, { sides: 12, tall: 0.8 }).ball(0, 0.37, 0.52, 0.055, '2c2440', { sides: 8 })
    for (const s of [-1, 1]) {
      k.ball(s * 0.16, 0.47, 0.34, 0.075, '2c2440', { sides: 10 }).within(s * 0.24, 0.72, -0.04, 0, k => k.board([[-0.17, 0], [0.17, 0], [s * 0.2, 0.55], [s * 0.08, 0.62]], -0.05, 0.05, GOLD), { roll: -s * 18 })
      for (let i = 0; i < 5; i++) k.box(s * (0.41 + i * 0.035), 0.5 - i * 0.13, -0.06, 0.13, 0.13, 0.42 - i * 0.03, i % 2 ? 'f2bc3c' : '3f78a8', { bevel: 0.025 })
    }
    k.box(0, 0.74, 0.02, 0.62, 0.09, 0.56, '3f78a8', { bevel: 0.03 }).box(0, -0.02, 0.3, 0.1, 0.2, 0.1, '3f78a8', { bevel: 0.02 })
  })
  heap(inside, -2.6, 3, 4.6, 0.8, 1); heap(inside, 2.4, 3, 4.9, 0.7, 4); heap(inside, 4.9, 3, -0.6, 0.9, 7)
  jar(inside, 5.3, 3, -4.9, 1.4); jar(inside, 4.7, 3, -5.3, 1.0, '4f7f96'); jar(inside, 5.4, 3, 4.9, 1.5, 'b8503a'); jar(inside, -2.2, 3, -5.4, 1.1)
  inside.box(5.2, 3, 2.4, 0.9, 0.42, 1.5, 'planks 8a5a34').solid(4.75, 1.65, 5.65, 3.15, 3, 3.42).ware(PARACHUTE, 5.2, 3.44, 2.0).ware(LIGHTER, 5.2, 3.44, 2.7)
  inside.dog(3.3, 0.6, -90, { name: 'Pharaoh', statue: true, house: 'tomb', look: tidy({ coat: 'gold', marks: 'plain', hat: 'band', hatColour: 'sun' }), doing: { calm: true }, lines: ['HUAHUA THE FIRST. Lord of the ball, finder of the bone.', 'The steps along the wall lead back to the light.'] }, 3)
  // Steps along the wall, up to the passage that leads out again.
  for (const [x, z, y] of [[-5.1, -4.6, 1], [-5.1, -2.9, 2], [-5.1, -1.2, 3], [-5.1, 0.5, 4], [-5.1, 2.2, 5], [-5.1, 4.6, 5.6]]) inside.box(x, 3, z, 1.7, y, z > 4 ? 2.6 : 1.6, WARM, { bevel: 0.05, solid: true })
  inside.box(-1.4, 8.2, 5.1, 5.2, 0.8, 1.7, WARM, { bevel: 0.05, solid: true })
  for (const z of [12, 18]) torch(inside, -1.1, 10.35, z, 90)
}

// ---- The labyrinth -----------------------------------------------------------------------
const FLAT = { half: 20, step: 1.25, tiers: 12 }
const PITCH = 2.3, MANY = 7, WIDE = 1.7, spot = i => (i - (MANY - 1) / 2) * PITCH
// Its passages, always the same: a walk that goes on wherever it has not been, and a few short cuts.
export const PATHS = (() => {
  let seed = 20
  const roll = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const heart = (i, j) => abs(i - 3) < 2 && abs(j - 3) < 2, seen = new Set(['3 0']), links = [], trail = [[3, 0]]
  while (trail.length) {
    const [i, j] = trail[trail.length - 1], ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < MANY && b < MANY && !heart(a, b) && !seen.has(a + ' ' + b))
    if (!ways.length) { trail.pop(); continue }
    const next = ways[Math.floor(roll() * ways.length)]
    links.push([i, j, ...next]); seen.add(next.join(' ')); trail.push(next)
  }
  return links
})()
const box = (i, j, a, b) => [spot(Math.min(i, a)) - WIDE / 2, spot(Math.min(j, b)) - WIDE / 2, spot(max(i, a)) + WIDE / 2, spot(max(j, b)) + WIDE / 2, 2, 4]
// In: from the north. The heart opens to the south only, and a shaft leads from it to the sky.
export const MAZE = [[-WIDE / 2, -19, WIDE / 2, spot(0), 2, 4], ...PATHS.map(l => box(...l)), [-3, -3, 3, 3, 2, 5], [-WIDE / 2, 2, WIDE / 2, spot(5) + WIDE / 2, 2, 4], [-1.3, -1.3, 1.3, 1.3, 5, 12]]
function labyrinth(shell, inside, blind) {
  const { half, step, tiers } = FLAT
  mound(shell, inside, { ...FLAT, rooms: MAZE, stone: 'blocks d8a868 1.6 1', walls: 'blocks c89a60 1.2 .5', floor: PALE })
  shell.within(0, 0, -(half - step) - 5, 0, k => flight(k, 2.6, 2, 5, 'blocks e6c48c 1.3 .25'))
  gate(shell, -(half - 2 * step), 2, WIDE, 2)
  blind.box(0, 2, -(half - 2 * step) + 0.7, WIDE, 2, 0.05, '2c2030', { bevel: 0 }).box(0, tiers - 0.3, 0, 2.6, 0.05, 2.6, '2c2030', { bevel: 0 })
  for (const s of [-1, 1]) { needle(shell, s * 3.2, -28, 5); for (const [a, b] of [[s * 1.55, 0], [0, s * 1.55]]) shell.box(a, tiers, b, a ? 0.4 : 3.5, 0.22, a ? 2.7 : 0.4, 'e6c48c', { bevel: 0.04, solid: true }) }
  shell.ware(PARACHUTE, 5, tiers + 0.14, 5).ware(PARACHUTE, -5, tiers + 0.14, 5)
  fallen(shell, [[-22, -9, 1], [22.6, 4, 1.2], [8, 22, 0.9]])
  // A torch at every other corner; whoever counts them does not get lost.
  PATHS.forEach(([i, j], n) => { if ((i + j) % 2 === 0 && n % 2 === 0) for (const [a, b, turn] of [[-1, 0, 90], [1, 0, -90], [0, -1, 0], [0, 1, 180]]) { const u = i + a, w = j + b; if (!PATHS.some(l => l.join() === [i, j, u, w].join() || l.join() === [u, w, i, j].join()) && !(i === 3 && j === 0 && b < 0) && !(i === 3 && j === 5)) { torch(inside, spot(i) + a * WIDE / 2, 3.3, spot(j) + b * WIDE / 2, turn); break } } })
  trampoline(inside, 0, 2, 0, 2.2, 2.2, 17, 0.3)
  heap(inside, -2.2, 2, -2.2, 0.7, 2); heap(inside, 2.2, 2, -2.2, 0.75, 5); jar(inside, -2.5, 2, 1.9, 1.2); jar(inside, -2.6, 2, 0.9, 0.9, '4f7f96')
  inside.box(2.45, 2, 1.2, 0.7, 0.42, 1.6, 'planks 8a5a34', { solid: true }).ware(PARACHUTE, 2.45, 2.44, 0.8).ware(ROPE, 2.45, 2.44, 1.6)
  for (const [x, z, turn] of [[-3, -1, 90], [3, -1, -90]]) torch(inside, x, 3.5, z, turn)
  inside.sign(0, 4.4, -2.985, 4.6, 0.8, 'way', { draw: 'glyphs' })
}

// ---- The small one, whose tip is still whole -----------------------------------------------
const SMALL = { half: 17, step: 1.05, tiers: 15 }
function small(shell) {
  mound(shell, null, { ...SMALL, stone: 'blocks e8c488 1.5 1' })
  crown(shell, SMALL.tiers, 1.05, 2)
  shell.ware(PARACHUTE, 1.8, SMALL.tiers + 0.14, 0).ware(CORN, -1.8, SMALL.tiers + 0.07, 0)
  fallen(shell, [[-20, 3, 1.1], [6, -20, 0.8], [19.4, -8, 1]])
}

// ---- All of it -----------------------------------------------------------------------------
const [ONE, TWO, THREE] = SITES
const PLANS = [
  { name: 'great', site: ONE, build: great, rooms: HALL, lamps: [[-2, 5.3, -5.6, 9.5, TORCH], [2, 5.3, -5.4, 9.5, TORCH], [0, 5.6, 4.4, 9, [0.95, 0.66, 0.36]], [0, 4.6, -17, 13, TORCH]] },
  { name: 'labyrinth', site: TWO, build: labyrinth, rooms: MAZE, lamps: [[0, 3.8, -1, 7, TORCH], [-6, 3.5, -5, 8, TORCH], [6, 3.5, -5, 8, TORCH], [0, 3.5, 7, 9, TORCH]] },
  { name: 'small', site: THREE, build: small, rooms: [], lamps: [] }
]
// Whether a place lies in a room of the ruins, where no daylight comes.
export const vault = (x, z, y) => PLANS.some(({ site: [a, b, r, high], rooms }) => abs(x - a) < r && abs(z - b) < r && rooms.some(v => x - a > v[0] && x - a < v[2] && z - b > v[1] && z - b < v[3] && y - high > v[4] - 0.3 && y - high < v[5]))
// `kit` makes an empty kit for the pictures; walls, wares and signs go where it says.
export function ruins(kit = () => new Kit()) {
  return PLANS.map(({ name, site: [x, z, , y], build, lamps }) => {
    const kits = [kit(), kit(), kit()]
    kits[1].indoor = 0.27
    for (const k of kits) k.matrix.makeTranslation(x, y, z)
    build(...kits)
    const [shell, inside, blind] = kits
    return { name, at: [x, z, { great: 34, labyrinth: 21, small: 18 }[name]], shell, inside, blind, lamps: lamps.map(([a, b, c, r, tint]) => [x + a, y + b, z + c, r, tint]) }
  })
}
