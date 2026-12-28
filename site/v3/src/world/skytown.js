import { DECK, SKY } from './lands.js'
import { ground } from './terrain.js'
import { GROUND } from './course.js'
import { planks } from './jungle.js'
import { arc, bell, cloud, balloon, holds, island, loft, rnd, shore, smooth } from './skyland.js'
import { bed, bench, bone, chair, counter, flowers, mug, pendant, plant, plate, ring, rug, shelf, sofa, table } from './furniture.js'
import { tidy } from '../character/looks.js'
import { BINOCULARS, PARACHUTE } from '../game/kinds.js'

// A village on islands that float in the sky, at the place SKY in lands.js. This is their plan;
// skyland.js has the shapes. x and z are seen from the middle of the big island, height 0 is its grass;
// north is negative z, east is x. What moves is MOVERS: it goes by the clock and game/course.js moves it.
const { sin, cos, PI, min, max, hypot, atan, ceil, round } = Math
const [SX, SZ, , SY] = SKY, TAU = 2 * PI
const CREAM = 'fff3df', OAK = 'planks b57a45', DARK = 'planks 7d5233', GOLD = 'metal f2b632', STONE = 'slabs e2d2b4', WATER = 'wet 6cc8e0', FOAM = 'plaster ffffff'
const RED = 'f0604a', TEAL = '35b0a4', SUN = 'ffc53a', PLUM = '9a6ad0', PINK = 'f58ab0', BLUE = '4a9fe0', LEAF = '6cc04a'
const RAINBOW = ['f0584a', 'ff9a3c', 'ffd83e', '6ccb58', '48b4e8', '8f74e0']

// ---- The islands and where they touch ----------------------------------------------------------
export const MAIN = { x: 0, y: 0, z: 0, r: 21, seed: 1.2, wavy: 0.55, deep: 19, hole: 6.2 }
export const STRIP = { x: DECK.x - SX, y: -1, z: DECK.z - SZ, r: 11, long: 2.9, seed: 4, wavy: 0.5, deep: 9 }
export const HOP = { x: 6, y: 0, z: -38, r: 5.6, seed: 2.2, wavy: 0.4, deep: 7 }
export const MILL = { x: -16, y: 3, z: -35, r: 7.5, seed: 5.1, deep: 9.5 }
export const LOOK = { x: 40, y: 7, z: 16, r: 5.6, seed: 0.4, deep: 7.5 }
const SOUTH = shore(MAIN, 8, 0, 0, 1)[1]
export const STONES = { x: 8, y: 0, z: SOUTH + 3.7, r: 2, seed: 3, wavy: 0.4, deep: 3.2 }
export const SHROOM = [8, 0, STONES.z + 4.9]
export const HIGH = { x: 8, y: 3.5, z: SHROOM[2] + 4.5, r: 2.2, seed: 1, wavy: 0.4, deep: 3.4 }
export const WEST = { x: -5.6, y: 3.5, z: HIGH.z, r: 2, seed: 2, wavy: 0.4, deep: 3.2 }
export const PRIZE = { x: -24.5, y: 8, z: HIGH.z + 3, r: 5, seed: 6.3, deep: 7 }
const ISLES = [MAIN, STRIP, HOP, MILL, LOOK, STONES, HIGH, WEST, PRIZE, { x: -36, y: 11, z: -30, r: 3.2, seed: 7, deep: 5 }, { x: 31, y: -9, z: -36, r: 3.6, seed: 8, deep: 6 }, { x: 29, y: -7, z: 44, r: 3, seed: 9, deep: 5 }]
const E = shore(MAIN, 0, 0, 1, 0)[0], LIP = 22.1, REACH = 25.12 // the pier to the lift, from the grass to its end, and how far its gangway gets
const BOW = { z: 12, a: shore(MAIN, 0, 12, 1, 0)[0] - 0.7, b: shore(LOOK, 40, 12, -1, 0)[0] + 0.5, wide: 2.4 }
const bow = t => LOOK.y * t * (2 - t)
export const STEPS = [[-12.9, 7.35], [-16.1, 7.7]]                // mushrooms before the prize

// ---- What moves --------------------------------------------------------------------------------
// The lift: a balloon that goes straight up from the woods, waits, and comes down again.
const ROUND = 60, WAIT = 8, FLY = 22, LX = SX + 27, HALF = 1.7
let low = -99
for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) low = max(low, ground(LX + a * HALF, SZ + b * HALF))
low += 0.1
export const LIFT = { x: LX, z: SZ, low, high: SY, round: ROUND, wait: WAIT, fly: FLY }
const high = t => { const q = t % ROUND; return q < WAIT ? 0 : q < WAIT + FLY ? smooth((q - WAIT) / FLY) : q < 2 * WAIT + FLY ? 1 : 1 - smooth((q - 2 * WAIT - FLY) / FLY) }
const open = (t, from) => { const q = t % ROUND - from; return smooth(min(q / 0.8, (WAIT - q) / 0.8)) }
const rise = t => (SY - low) * high(t), TALL = 1.5, SINK = 1.55
const still = () => [0, 0, 0], mover = (kind, x, y, z, w, d, path, more) => ({ kind, at: [x, y - GROUND, z], size: [w, d], path, reach: [0.2, 0.2], ...more })
const lift = (kind, x, y, z, w, d, path, more) => mover(kind, LX + x, low + y, SZ + z, w, d, path, { most: Infinity, ...more })
const rail = { thick: TALL + 0.2, bounce: 0.01 }            // higher than one can jump, and the tiny bounce: nobody climbs over by mistake
// The gangway reaches out to the balloon while it is up there, and leaves room for the cloth before and after.
const DOCK = WAIT + FLY, gang = t => { const q = t % ROUND - DOCK; return smooth(min(q + 1.2, (WAIT + 1.7 - q) / 1.5)) }, shut = t => { const q = t % ROUND - DOCK; return smooth(min(q / 0.8, (WAIT + 2.6 - q) / 0.8)) }
const raft = (x, y, z, colour, path, reach) => mover('raft', SX + x, SY + y, SZ + z, 2, 2, path, { reach, colour })
const SHIP = { r: 47, y: 26, time: 128 }
const round_ = off => t => { const a = (t % SHIP.time) / SHIP.time * TAU + off / SHIP.r; return [SHIP.r * cos(a), 0, SHIP.r * sin(a)] }
export const MOVERS = [
  lift('lift', 0, 0, 0, 2 * HALF, 2 * HALF, t => [0, rise(t), 0], { thick: 0.3 }),
  ...[-1, 1].map(s => lift('rim', 0, TALL, s * (HALF - 0.06), 2 * HALF, 0.12, t => [0, rise(t), 0], rail)),
  lift('gate', HALF - 0.06, TALL, 0, 0.12, 2 * HALF - 0.24, t => [0, rise(t) - SINK * open(t, 0), 0], rail),
  lift('gate', 0.06 - HALF, TALL, 0, 0.12, 2 * HALF - 0.24, t => [0, rise(t) - SINK * open(t, DOCK), 0], rail),
  mover('gate', SX + LIP - 0.1, SY + TALL, SZ, 0.12, 2 * HALF - 0.24, t => [0, -SINK * shut(t), 0], { ...rail, most: Infinity }),
  mover('gang', SX + (LIP + REACH) / 2 - 0.05, SY - 0.12, SZ, REACH - LIP + 0.1, 3, t => [(LIP - REACH) * (1 - gang(t)), 0, 0], { thick: 0.16, reach: [3.2, 0.2], most: Infinity }),
  lift('cloth', 0, 11.6, 0, 6.4, 6.4, t => [0, rise(t), 0], { thick: 6.6 }),
  raft(3.35, HIGH.y, HIGH.z, RED, t => [1.25 * cos(t * 0.8), 0, 0], [1.3, 0.2]),
  raft(-1.1, HIGH.y, HIGH.z, TEAL, t => [-0.95 * cos(t * 0.8), 0, 0], [1, 0.2]),
  raft(-9.75, HIGH.y, HIGH.z, SUN, t => [0, 1.75 - 1.75 * cos(t * 0.6), 0], [0.2, 0.2]),
  ...[-4.3, 0, 4.3].map(off => mover('ship', SX, SY + SHIP.y + 2, SZ, 4.4, 4.4, round_(off), { thick: 4.2, reach: [SHIP.r, SHIP.r], most: 4 }))
]
export const AIRSHIP = { ...SHIP, turn: t => (t % SHIP.time) / SHIP.time * TAU }
// The hub of the windmill in the valley, and where its sails look.
export const SAILS = { at: [SX + MILL.x + 1.75, SY + MILL.y + 7.35, SZ + MILL.z - 1.35], turn: 128, long: 4.5 }
// Where water falls: [x, y, z, how far], for the foam that runs down with it.
export const FALLS = []

// ---- The way up by clouds ----------------------------------------------------------------------
const PAD = [36, -8], HOPS = 6, foot = ground(SX + PAD[0], SZ + PAD[1]) + 0.4 - SY, STEP = -foot / HOPS
// High enough for the next one and 4.5 metres over it: whoever holds "forward" on the way up comes down on it.
export const CHAIN = Array.from({ length: HOPS }, (_, i) => [PAD[0] - 4.67 * i, foot + STEP * i, PAD[1] - 4.67 * i])
const THROW = Math.sqrt(24 * (STEP + 4.5))

// ---- Small things ------------------------------------------------------------------------------
function tree(k, x, z, size, colours, seed = x) {
  k.within(x, 0, z, seed * 70, k => {
    k.lathe(0, -0.05, 0, [[0.34 * size, 0], [0.2 * size, 0.25 * size], [0.15 * size, 1.3 * size], [0.1 * size, 2 * size]], 'grain 8a5c3c', { sides: 8, smooth: true })
    ;[[0, 2.15, 0, 0.95], [0.5, 1.75, 0.25, 0.62], [-0.48, 1.85, -0.2, 0.66], [0.05, 2.85, -0.1, 0.62]].forEach(([a, y, b, r], i) => k.ball(a * size, y * size, b * size, r * size, 'leaf ' + colours[i % colours.length], { sides: 10, tall: 0.88 }))
  })
  k.solid(x - 0.16 * size, z - 0.16 * size, x + 0.16 * size, z + 0.16 * size, 0, 2.4 * size)
}
// Like a tree of the fir kind: three bells on a stem.
function fir(k, x, z, size, colour) {
  k.drum(x, 0, z, 0.13 * size, 0.7 * size, 'grain 8a5c3c', { sides: 7, bevel: 0 })
  for (let i = 0; i < 3; i++) k.lathe(x, (0.5 + i * 0.75) * size, z, [[0, 0.06 * size], [(0.95 - i * 0.24) * size, 0], [(0.62 - i * 0.18) * size, 0.42 * size], [(0.1 - i * 0.05) * size, 1.15 * size]], 'leaf ' + colour, { sides: 9, turn: i * 20 })
  k.solid(x - 0.14 * size, z - 0.14 * size, x + 0.14 * size, z + 0.14 * size, 0, 2.6 * size)
}
function rock(k, x, z, r, colour = 'b59a94') { k.lathe(x, -0.12, z, [[r, 0], [r * 1.05, r * 0.4], [r * 0.7, r * 0.9], [0, r * 1.05]], colour, { sides: 6, turn: x * 50 }).solid(x - r * 0.75, z - r * 0.75, x + r * 0.75, z + r * 0.75, -0.1, r * 0.85) }
function toadstool(k, x, y, z, r, tall, colour, bounce) {
  k.within(x, y, z, 0, k => {
    k.lathe(0, -tall, 0, [[r * 0.42, 0], [r * 0.3, tall * 0.4], [r * 0.34, tall - r * 0.2]], 'plaster fff0d6', { sides: 12, smooth: true })
    k.lathe(0, -r * 0.34, 0, [[r * 0.3, 0.02], [r * 0.96, -r * 0.08], [r * 1.12, r * 0.02], [r * 1.08, r * 0.17], [r * 0.8, r * 0.31], [r * 0.4, r * 0.345], [0, r * 0.35]], colour, { sides: 20, smooth: true })
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4; k.ball(cos(a) * r * 0.76, -r * 0.05, sin(a) * r * 0.76, r * 0.17, CREAM, { sides: 8, tall: 0.4 }) }
    k.ball(0, 0, 0, r * 0.24, CREAM, { sides: 9, tall: 0.12 })
    k.solid(-r * 0.86, -r * 0.86, r * 0.86, r * 0.86, -r * 0.4, 0); if (bounce) k.solids[k.solids.length - 1].bounce = bounce
    k.solid(-r * 0.3, -r * 0.3, r * 0.3, r * 0.3, -tall, -r * 0.4)
  })
}
// A fence of round posts and two rails through these places; it is not climbed by mistake.
function fence(k, points, colour = CREAM) {
  points.forEach(([x, z], i) => {
    k.drum(x, -0.1, z, 0.085, 0.85, colour, { sides: 8 }).ball(x, 0.8, z, 0.11, SUN, { sides: 8 })
    if (!i) return
    const [a, b] = points[i - 1], n = max(1, ceil(min(Math.abs(x - a), Math.abs(z - b)) / 0.25))
    for (const y of [0.3, 0.58]) k.bar([a, y, b], [x, y, z], 0.045, colour, 6)
    for (let j = 0; j < n; j++) { const at = q => [a + (x - a) * q, b + (z - b) * q], [p, q] = at(j / n), [u, w] = at((j + 1) / n); k.solid(min(p, u) - 0.06, min(q, w) - 0.06, max(p, u) + 0.06, max(q, w) + 0.06, -0.2, 0.8); k.solids[k.solids.length - 1].bounce = 0.01 }
  })
}
const brink = (s, a, b, n, back = 0.75) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * PI / 180, [x, z] = shore(s, s.x, s.z, sin(t), cos(t)); return [x - s.x - back * sin(t), z - s.z - back * cos(t)] })
// Water that leaves the island at x, z towards [u, w] and falls for `far` metres.
function fall(k, s, x, z, u, w, far, wide) {
  const turn = Math.atan2(u, w) * 180 / PI
  k.within(x, s.y, z, turn, k => {
    for (const [side, part, out, l] of [[0, 1, 0, 1], [-0.42, 0.5, 0.12, 0.72], [0.45, 0.45, 0.1, 0.58]]) {
      const line = Array.from({ length: 9 }, (_, i) => { const q = i / 8; return [0.5 + out + 1.1 * Math.sqrt(q) + 0.2 * q, 0.05 - 0.02 * (side ? 1 : 0) - far * l * q ** 1.6, wide * part * (0.5 + 0.12 * sin(i * 2 + side) - 0.3 * q * q)] })
      line.unshift([-0.9, 0.05, wide * part * 0.5])
      for (let i = 0; i + 1 < line.length; i++) { const [a, y, m] = line[i], [b, h, n] = line[i + 1], c = side * wide; k.face([c - n, h, b], [c + n, h, b], [c + m, y, a], [c - m, y, a], WATER); if (i) k.face([c + n, h, b - 0.06], [c - n, h, b - 0.06], [c - m, y, a - 0.06], [c + m, y, a - 0.06], WATER) }
    }
    for (let i = 0; i < 7; i++) { const a = i * 0.9; k.ball(cos(a) * wide * 0.55, -far + 0.5 * sin(i * 3), 1.7 + sin(a) * 0.5, 0.35 + 0.22 * rnd(i, far), FOAM, { sides: 8, tall: 0.8 }) }
    for (const t of [-1, 1]) k.ball(t * wide * 0.62, 0, 0.35, 0.28, 'b59a94', { sides: 6 })
    const [px, py, pz] = k.spot(0, 0, 1.4); FALLS.push([px, py, pz, far])
  })
}
// Stones to walk on, through these places; only drawn from near.
function stones(k, points, wide = 0.75) {
  const was = k.indoor; k.indoor = 0
  points.slice(1).forEach(([x, z], i) => {
    const [a, b] = points[i], l = hypot(x - a, z - b), n = round(l / 0.78)
    for (let j = 0; j < n; j++) for (const s of [-1, 1]) {
      const q = (j + (s > 0 ? 0.3 : 0.75)) / n, r = 0.3 + 0.1 * rnd(j + i * 9, s + x), o = s * wide / 2 + 0.1 * (rnd(j, s) - 0.5)
      k.lathe(a + (x - a) * q - (z - b) / l * o, 0, b + (z - b) * q + (x - a) / l * o, [[r, -0.02], [r * 0.9, 0.045], [0, 0.05]], ['e6d3b0', 'd9c3a4', 'eeddc0'][(j * 2 + i + (s > 0)) % 3], { sides: 7, turn: j * 40 + s * 15 })
    }
  })
  k.indoor = was
}

// ---- Houses ------------------------------------------------------------------------------------
// A chunky house: walls with round corners, windows without glass, and a bell of a roof that leans.
// Its door looks along +z before it is turned (only by quarters: its walls are to bump into).
function house(shell, inside, x, z, turn, o, stuff) {
  const { w = 2.3, d = 2.2, p = 6, h = 2.15, wall, roof, high = 3.2, lean = [0.5, 0], trim = CREAM, twist = 0, windows = [90, -90], leaf = 'planks 4f8fc0', shutter = roof[0], chimney } = o, s = { w, d, p }
  shell.within(x, 0, z, turn, k => {
    const A = atan(0.52 / w), gaps = [{ t: 0, a: A, y0: 0, y1: 1.36 }, ...windows.map(t => ({ t: (t + 360) % 360 * PI / 180, a: atan(0.44 / (t % 180 ? d : w)), y0: 0.78, y1: 1.46 }))].sort((a, b) => a.t - b.t)
    gaps.forEach((g, i) => {
      const next = gaps[i + 1] ?? { t: TAU, a: A }, { t, a, y0, y1 } = g, side = (from, to, l, m, inn, out, colour) => arc(k, s, from, to, l, m, inn, out, colour)
      arc(k, s, t + a, next.t - next.a, -0.1, h, -0.22, 0, wall, 'plaster fff1da')
      arc(k, s, t - a, t + a, y1, h, -0.22, 0, wall, 'plaster fff1da')
      side(t + a, next.t - next.a, -0.1, 0.3, 0, 0.09, 'blocks c9b09a .5 .3')
      const r = 0.085 / (t % PI ? d : w)
      side(t - a - r, t + a + r, y1, y1 + 0.13, -0.06, 0.1, trim)
      for (const m of [-1, 1]) side(min(t + m * a, t + m * (a + r)), max(t + m * a, t + m * (a + r)), y0 && y0 - 0.12, y1, -0.06, 0.1, trim)
      if (i) {
        arc(k, s, t - a, t + a, -0.1, y0, -0.22, 0, wall, 'plaster fff1da'); side(t - a, t + a, -0.1, 0.3, 0, 0.09, 'blocks c9b09a .5 .3')
        side(t - a - r, t + a + r, y0 - 0.13, y0, -0.24, 0.13, trim); side(t - r / 4, t + r / 4, y0, y1, -0.14, -0.09, trim); side(t - a, t + a, 1.1, 1.15, -0.14, -0.09, trim)
        for (const m of [-1, 1]) { const b = m * (a + r * 1.3), c = m * (a + r * 1.3 + 0.34 / d); side(t + min(b, c), t + max(b, c), y0 - 0.05, y1 + 0.05, 0, 0.06, 'planks ' + shutter) }
      }
    })
    // The door stands open, flat against the wall.
    arc(k, s, A * 1.25, A * 1.25 + 0.95 / w, 0.05, 1.3, 0.09, 0.16, leaf); const [bx, bz] = [w * 0.72, d + 0.2]; k.ball(min(bx, w * 0.8), 0.66, bz * (p > 3 ? 1 : 0.86), 0.045, GOLD, { sides: 7 })
    arc(k, s, 0, TAU, h - 0.2, h, 0, 0.07, trim)
    k.indoor = 1; loft(k, [{ w: 0.01, d: 0.01, p, y: h - 0.02 }, { ...s, y: h - 0.02 }], 'planks d8a468'); k.indoor = 0
    bell(k, s, h, high, lean, roof, { turn: twist * PI / 180 })
    k.ball(lean[0], h + high + 0.1, lean[1], 0.16, SUN, { sides: 9 })
    if (chimney) {
      const [a, b] = chimney
      k.box(a, h + 0.3, b, 0.46, high * 0.55, 0.46, 'brick d98a6a', { bevel: 0.03 }).box(a + 0.06, h + 0.3 + high * 0.55, b, 0.6, 0.16, 0.6, CREAM, { roll: -6 }).box(a + 0.08, h + 0.42 + high * 0.55, b, 0.34, 0.24, 0.34, 'brick c97a5c', { roll: -8 })
      k.smoke?.(a + 0.1, h + 0.8 + high * 0.55, b)
    }
    if (p > 3) {
      for (const m of [-1, 1]) { k.solid(m > 0 ? w - 0.24 : -w, -d * 0.93, m > 0 ? w : 0.24 - w, d * 0.93, -0.2, h); k.solid(m > 0 ? 0.5 : -w * 0.93, d - 0.24, m > 0 ? w * 0.93 : -0.5, d, -0.2, h) }
      k.solid(-w * 0.93, -d, w * 0.93, 0.24 - d, -0.2, h)
    } else for (let i = 0, n = round(w * TAU / 0.42); i < n; i++) { const t = (i + 0.5) / n * TAU, a = (w - 0.12) * sin(t), b = (d - 0.12) * cos(t); if (Math.abs(a) < 0.72 && b > 0) continue; k.solid(a - 0.2, b - 0.2, a + 0.2, b + 0.2, -0.2, h) }
    k.solid(-0.5, d - 0.24, 0.5, d, 1.36, h)
  })
  inside.within(x, 0, z, turn, k => { loft(k, [{ w: w - 0.1, d: d - 0.1, p, y: 0.03 }, { w: 0.01, d: 0.01, p, y: 0.03 }], 'planks c98f58'); k.within(0, 0.035, 0, 0, stuff) })
}

// ---- The big island ----------------------------------------------------------------------------
export const HOMES = [[-4, -14, 2.4], [15.2, -7.6, 2.6], [15, 5.6, 2.4], [0.4, 14.6, 2.4], [-7.8, 12.6, 2.5], [-15, -5, 2.4]]
const POND = [9.6, -12.6], SPOUT = shore(MAIN, 10.6, -12, 0, -1)
function town(shell, inside) {
  // The square, paved in rings round the old blossom tree.
  for (const [a, b, colour] of [[6.3, 4.6, STONE], [4.6, 4.3, 'slabs e0a878'], [4.3, 2.6, 'slabs ecdfc6'], [2.6, 0.5, 'slabs e0a878']]) loft(shell, [{ w: a, d: a, y: 0.02 }, { w: b, d: b, y: 0.02 }], colour, 48)
  loft(shell, [{ w: 6.42, d: 6.42, y: -0.1 }, { w: 6.42, d: 6.42, y: 0.05 }, { w: 6.2, d: 6.2, y: 0.05 }, { w: 6.2, d: 6.2, y: -0.1 }], 'slabs cdb595', 48)
  shell.lathe(0, 0, 0, [[1.75, 0], [1.7, 0.42], [1.35, 0.42], [1.35, 0.3], [0, 0.34]], 'slabs d8c0a0', { sides: 24 }).solid(-1.55, -1.55, 1.55, 1.55, 0, 0.42)
  shell.lathe(0, 0.42, 0, [[1.38, 0], [1.8, 0], [1.8, 0.06], [1.38, 0.06]], OAK, { sides: 24 })
  for (const a of [35, 125, 215, 305]) { const t = a * PI / 180; shell.seat(sin(t) * 1.6, 0.48, cos(t) * 1.6, a) }
  loft(shell, [[0.95, 0.3, 0, 0], [0.62, 0.7, 0.03, 0], [0.5, 1.8, 0.12, 0.05], [0.46, 3.4, 0.38, 0.1], [0.44, 5, 0.3, -0.1], [0.34, 6.6, 0, -0.2]].map(([w, y, a, b]) => ({ w, d: w, y, x: a, z: b })), 'grain 7f5440', 12)
  for (const [x, y, z] of [[2.9, 7.2, 1.2], [-2.8, 7.4, -1], [0.6, 7.6, -2.9], [-0.8, 7, 2.9]]) shell.bar([0.25, 4.6, 0], [x, y, z], 0.2, 'grain 7f5440', 7)
  ;[[0, 9.6, 0, 3.4], [3.3, 7.8, 1.3, 2.3], [-3.2, 8, -1.1, 2.4], [0.7, 8.1, -3.3, 2.3], [-0.9, 7.6, 3.3, 2.2], [2.6, 9.6, -2, 2], [-2.4, 9.8, 1.8, 2.1], [0.3, 12, 0.2, 2.2]].forEach(([x, y, z, r], i) => shell.ball(x, y, z, r, 'leaf ' + ['f7a3c4', 'fbbad2', 'f08cb4'][i % 3], { sides: 14, tall: 0.8 }))
  shell.solid(-0.5, -0.5, 0.7, 0.5, 0.3, 6.6)
  // Its fallen petals.
  for (let i = 0; i < 70; i++) { const t = i * 2.4, r = 1.9 + 5.5 * rnd(i, 2); inside.lathe(sin(t) * r, 0.062, cos(t) * r, [[0.07, 0], [0, 0.012]], i % 3 ? 'fbbad2' : 'f58ab0', { sides: 4 }) }
  // A low wall round it, open where the ways go out.
  const gates = [-12, 22, 62, 90, 116, 154, 186, 215, 262, 292].map(a => a * PI / 180), gap = 0.2, disc = { w: 8.3, d: 8.3 }
  gates.forEach((a, i) => {
    const b = (gates[i + 1] ?? gates[0] + TAU) - gap, from = a + gap; if (b - from < 0.12) return
    arc(shell, disc, from, b, -0.1, 0.36, -0.36, 0, 'blocks e0c8a8 .6 .3'); arc(shell, disc, from - 0.012, b + 0.012, 0.36, 0.46, -0.42, 0.06, 'slabs f2e4cc')
    for (let n = ceil((b - from) * 8.1 / 0.55), j = 0; j <= n; j++) { const t = from + (b - from) * j / n; shell.solid(sin(t) * 8.12 - 0.24, cos(t) * 8.12 - 0.24, sin(t) * 8.12 + 0.24, cos(t) * 8.12 + 0.24, -0.1, 0.46) }
    if (b - from > 0.35) for (const t of [from, b]) shell.lathe(sin(t) * 8.12, 0.46, cos(t) * 8.12, [[0.14, 0], [0.26, 0.24], [0.2, 0.26], [0, 0.26]], 'e0885c', { sides: 10 }).ball(sin(t) * 8.12, 0.84, cos(t) * 8.12, 0.26, 'leaf ' + (t === b ? 'f7a3c4' : 'ffd24a'), { sides: 8, tall: 0.8 })
  })
  // The houses: a bakery, the balloon maker, two homes, the reading tower and the tea house.
  const lamp = (k, colour, x = 0, z = 0) => pendant(k, x, z, { from: 2.1, h: 0.42, colour })
  inside.indoor = 1
  house(shell, inside, -4, -14, 0, { wall: 'plaster ffd98a', roof: ['tiles ee6a4c', 'tiles f58256'], shutter: 'ee6a4c', lean: [0.9, 0.2], twist: 7, chimney: [-1.2, -0.9] }, k => {
    counter(k, 0.35, -0.75, 0, { w: 2.2, h: 0.52 }); shelf(k, 0, -1.75, 0, { w: 1.6, of: ['jars'] })
    for (let i = 0; i < 5; i++) k.ball(-0.4 + i * 0.36, 0.6, -0.72, 0.1, i % 2 ? 'd98a4a' : 'e8b060', { sides: 9, tall: 0.7 })
    ring(k, 0, 0.75, 0.75, 'cloth f7c0a0'); lamp(k, RED)
  })
  house(shell, inside, 15.2, -7.6, -90, { w: 2.5, d: 2.5, p: 2, wall: 'plaster 9fd8e8', roof: ['tiles 8a62c8', 'tiles 9f78da'], shutter: '8a62c8', high: 4, lean: [-0.8, 0.5], leaf: 'planks e8a03c' }, k => {
    table(k, 0, -0.9, 0, { w: 1.3, d: 0.7 })
    ;[RED, SUN, TEAL, PINK].forEach((c, i) => k.bar([-0.5 + i * 0.32, 0.55, -1.15], [-0.42 + i * 0.32, 0.55, -0.7], 0.09, 'cloth ' + c, 8))
    balloon(k, -1.3, 1.3, 0.2, 0.42, ['cloth ' + RED, 'cloth ' + CREAM], { gores: 8, fine: 1 }); k.bar([-1.3, 0.1, 0.2], [-1.3, 0.8, 0.2], 0.012, CREAM, 4).box(-1.3, 0, 0.2, 0.2, 0.14, 0.2, OAK)
    chair(k, 0.9, -0.3, -120, { pad: PINK }); ring(k, 0.1, 0.5, 0.8, 'cloth ffd98a'); lamp(k, SUN)
  })
  house(shell, inside, 15, 5.6, -90, { wall: 'plaster ffb8a0', roof: ['tiles 2fa79c', 'tiles 48bcae'], shutter: '2fa79c', lean: [-0.4, 0.7], twist: -8, leaf: 'planks f0c04a', chimney: [1.2, -0.8] }, k => {
    bed(k, -1.3, -1.1, 0, { quilt: 'cloth ' + SUN }); bed(k, 0.1, -1.1, 0, { quilt: 'cloth ' + PINK }); shelf(k, 1.75, 0, -90, { w: 1.1 })
    rug(k, -0.4, 0.6, 1.8, 1.1, 'cloth ' + TEAL); lamp(k, TEAL)
  })
  house(shell, inside, 0.4, 14.6, 180, { wall: 'plaster c4e39a', roof: ['tiles f0a02e', 'tiles f7b64a'], shutter: 'e87f3a', lean: [0.6, -0.4], twist: 9, leaf: 'planks e0604a' }, k => {
    sofa(k, 0, -1.4, 0, { colour: 'cloth 7a9fe0', cushions: 'cloth ffd98a' }); table(k, 0, -0.4, 0, { w: 0.9, round: true, h: 0.36 }); mug(k, 0.15, 0.36, -0.35, RED); mug(k, -0.2, 0.36, -0.5, SUN)
    plant(k, -1.6, -1.5, 0); shelf(k, 1.8, -0.4, -90, { w: 1.1 }); ring(k, 0, 0.6, 0.8, 'cloth f0a02e'); lamp(k, PLUM)
  })
  house(shell, inside, -7.8, 12.6, 180, { w: 2.4, d: 2.4, p: 2, h: 3, wall: 'plaster f7c4dc', roof: ['tiles 4a8fd8', 'tiles 62a5ea'], shutter: '4a8fd8', high: 3.6, lean: [0.7, 0.6], leaf: 'planks 6cc04a' }, k => {
    for (const a of [-52, 180, 52]) { const t = a * PI / 180; shelf(k, sin(t) * 1.8, a === 180 ? -1.85 : cos(t) * -1.55, a === 180 ? 0 : -a, { w: 1.1, h: 1.5 }) }
    chair(k, 0.5, -0.3, -30, { pad: BLUE }); table(k, -0.3, -0.7, 0, { w: 0.7, d: 0.5 }); ring(k, 0, 0.5, 0.9, 'cloth 4a8fd8'); pendant(k, 0, 0, { from: 2.95, h: 0.9, colour: BLUE })
  })
  house(shell, inside, -15, -5, 90, { wall: 'plaster fff0c8', roof: ['tiles e85a8a', 'tiles f27aa2'], shutter: 'e85a8a', lean: [-0.8, -0.2], twist: -6, leaf: 'planks 48b4a0', chimney: [1.1, -0.9] }, k => {
    for (const x of [-1.1, 1.1]) { table(k, x, -0.8, 0, { w: 0.8, round: true, cloth: 'cloth ' + (x > 0 ? TEAL : RED) }); chair(k, x, -1.5, 0, { pad: SUN }); chair(k, x * 0.95, -0.12, 180, { pad: SUN }); mug(k, x, 0.48, -0.75); plate(k, x + 0.2, 0.48, -0.95, x > 0 ? 'Cupcake' : 'Donut') }
    ring(k, 0, 0.8, 0.7, 'cloth e85a8a'); lamp(k, PINK)
  })
  inside.indoor = 0
  // The pond and its stream, that leaves over the edge.
  const [px, pz] = POND
  shell.lathe(px, 0, pz, [[2.5, -0.1], [2.45, 0.2], [2.2, 0.24], [2, 0.1], [1.95, -0.2]], 'slabs c9b2a4', { sides: 18 }).drum(px, -0.1, pz, 2.1, 0.2, WATER, { sides: 20, bevel: 0 })
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU + 0.15; if (cos(t) < -0.8) continue; shell.solid(px + sin(t) * 2.2 - 0.3, pz + cos(t) * 2.2 - 0.3, px + sin(t) * 2.2 + 0.3, pz + cos(t) * 2.2 + 0.3, -0.1, 0.22) }
  const [ex, ez] = SPOUT, bend = Array.from({ length: 6 }, (_, i) => { const q = i / 5; return [px + (ex - px) * q + 0.35 * sin(q * 5), pz - 1.7 + (ez + 0.6 - pz + 1.7) * q] })
  bend.slice(1).forEach(([x, z], i) => { const [a, b] = bend[i]; shell.face([a - 0.62, 0.05, b], [a + 0.62, 0.05, b], [x + 0.62, 0.05, z], [x - 0.62, 0.05, z], WATER); for (const s of [-1, 1]) shell.lathe(x + s * 0.72, -0.06, z + 0.2, [[0.24, 0], [0.2, 0.16], [0, 0.2]], i % 2 ? 'c9b2a4' : 'd8c4b0', { sides: 6, turn: i * 25 }) })
  fall(shell, MAIN, ex + 0.35 * sin(5), ez + 0.55, 0, -1, 15, 1.3)
  const [gx, gz] = shore(MAIN, 0, 0, -0.93, 0.36); fall(shell, MAIN, gx + 0.4, gz - 0.15, -0.93, 0.36, 9, 0.8)
  // Ways of stone from the square to everywhere.
  const ways = [[[-0.4, -6.4], [-2.4, -9.5], [-3.8, -11.7]], [[2.4, -6], [4, -11], [4, -18]], [[6.4, -0.6], [E - 0.5, 0]], [[5.8, -3], [11, -6.6], [12.4, -7.5]], [[5.8, 2.6], [10.6, 5.2], [12.5, 5.5]], [[4.6, 4.4], [10, 11], [BOW.a, 12]], [[3, 5.8], [7.6, 13], [8, SOUTH - 0.6]], [[0.2, 6.4], [0.4, 12.2]], [[-3.6, 5.4], [-7.4, 9.9]], [[-6.2, 1.8], [-14, 3.8], [-20, 4]], [[-6.2, -1.4], [-12.4, -4.8]], [[-4.6, -4.6], [-11, -11], [-13, -15.5]]]
  for (const w of ways) stones(inside, w)
  // Trees at the back of the houses, bushes, stones and fences where somebody could back off the edge.
  const green = ['5fb04a', '78c455', '4f9f4c']
  for (const [x, z, s, c] of [[-9, -15.6, 1.35, green], [0.8, -17.2, 1.1, ['f2b84a', 'f7c862', 'eaa23c']], [18, 0.4 - 3.6, 0.95, green], [10.6, 8.6, 1, ['f7a3c4', 'fbbad2']], [-3.6, 17, 1.25, green], [12.6, 14, 1.2, ['8ccf5a', '6fb84a']], [-17.4, -0.4, 1.1, ['f2b84a', 'f7c862']], [-10.6, 1.6 - 3.4, 0.8, ['f7a3c4', 'fbbad2']]]) tree(shell, x, z, s, c)
  for (const [x, z, s, c] of [[-1, -17.8, 0.9, '3f9a68'], [-7.6, -17.2, 1.2, '4aa870'], [17.6, -3.2 - 8.4, 1.1, '3f9a68'], [18.3, 8.6, 1.2, '4aa870'], [-11.2, 9.4 + 6.6, 1.1, '3f9a68'], [4.2, 17.6, 1, '4aa870'], [-17.8, -8, 1.2, '3f9a68'], [-18.6, 6.6, 0.9, '4aa870']]) if (holds(MAIN, x, z, 0.8)) fir(shell, x, z, s, c)
  for (const [x, z, r] of [[-14.6, 11.4, 0.55], [12.9, -13.6, 0.6], [18.4, 3.2, 0.4], [-11.5, -13, 0.45], [5.6, 16.2, 0.4]]) rock(shell, x, z, r)
  fence(shell, brink(MAIN, 63, 81, 4)); fence(shell, brink(MAIN, 98, 122, 4)); fence(shell, brink(MAIN, 236, 260, 4)); fence(shell, brink(MAIN, 336, 354, 3))
  // The pier to the lift, with rails.
  const a = E - 0.7
  shell.box((a + LIP) / 2, -0.3, 0, LIP - a, 0.12, 3.6, DARK, { bevel: 0 }); for (let x = a + 0.2; x < LIP - 0.05; x += 0.4) shell.box(x, -0.18, 0.04 * sin(x * 9), 0.37, 0.2, 3.7, OAK, { bevel: 0.02 })
  shell.solid(a, -1.85, LIP, 1.85, -0.35, 0.02)
  for (const s of [-1, 1]) { fence(shell, [[a + 0.3, s * 1.72], [(a + LIP) / 2, s * 1.72], [LIP - 0.12, s * 1.72]]); shell.bar([a + 0.3, -2.2, s * 1.4], [LIP - 0.3, -0.25, s * 1.4], 0.1, DARK, 7) }
  for (const s of [-1, 1]) shell.bar([a + 0.1, 0, s * 1.9], [a + 0.1, 3, s * 1.9], 0.07, CREAM, 8).solid(a, s * 1.9 - 0.07, a + 0.2, s * 1.9 + 0.07, 0, 3)
  for (let i = 0; i < 7; i++) { const q = (i + 0.5) / 7; shell.within(a + 0.1, 2.9 - 0.9 * 4 * q * (1 - q) * 0.45, -1.9 + 3.8 * q, 90, k => k.board([[-0.19, 0], [0, -0.36], [0.19, 0]], -0.01, 0.01, RAINBOW[i % 6])) }
  // Two balloons on ropes, for show.
  for (const [x, z, y, r, c] of [[-11.6, -8.4, 7.4, 1.5, [RED, CREAM]], [11.4, 1.8 + 7.6, 9, 1.7, [BLUE, SUN]]]) {
    shell.bar([x, 0, z], [x + 0.4, y - r * 2, z], 0.02, CREAM, 4); balloon(shell, x + 0.4, y, z, r, c.map(v => 'cloth ' + v), { gores: 10, fine: 1 }); shell.lathe(x + 0.4, y - r * 2, z, [[0, 0], [0.26, 0.02], [0.34, 0.36], [0.28, 0.36], [0.24, 0.1]], OAK, { sides: 9 })
    for (const s of [-1, 1]) for (const t of [-1, 1]) shell.bar([x + 0.4 + s * 0.2, y - r * 2 + 0.34, z + t * 0.2], [x + 0.4 + s * 0.24, y - r * 1.2, z + t * 0.24], 0.012, CREAM, 4)
    shell.lathe(x, -0.02, z, [[0.24, 0], [0.18, 0.2], [0, 0.24]], 'b59a94', { sides: 6 })
  }
  // A crate with parachutes: the quick way down.
  shell.box(E - 2.4, 0, -2.6, 1.7, 0.4, 0.6, OAK, { solid: true }); for (const x of [-0.55, 0, 0.55]) shell.ware(PARACHUTE, E - 2.4 + x, 0.42, -2.6)
  shell.within(E - 2.4, 0.95, -2.92, 180, k => k.box(0, -0.16, -0.03, 1.5, 0.32, 0.05, 'planks 48b4e8')); for (const s of [-1, 1]) shell.bar([E - 2.4 + s * 0.6, 0, -2.9], [E - 2.4 + s * 0.6, 1.1, -2.9], 0.03, OAK, 6)
  shell.sign(E - 2.4, 0.95, -2.86, 1.46, 0.28, 'JUMP? TAKE ONE', { paper: '#48b4e8', ink: '#fff8ea', font: 'round' })
}

// ---- The islands around ------------------------------------------------------------------------
function around(shell, inside) {
  const on = (s, make) => shell.within(s.x, s.y, s.z, 0, make), by = (s, z0) => shore(s, s.x, s.z, 0, z0)[1]
  // Bridges of planks: to the landing strip, to the clouds and to the mill.
  planks(shell, [shore(MAIN, 0, 4, -1, 0)[0] + 0.5, 4, 0], [shore(STRIP, STRIP.x, 4, 1, 0)[0] - 0.5, 4, STRIP.y], 1.9, 0.9)
  planks(shell, [4, shore(MAIN, 4, 0, 0, -1)[1] + 0.5, 0], [4, shore(HOP, 4, HOP.z, 0, 1)[1] - 0.5, 0], 1.7, 0.7)
  planks(shell, [-13, shore(MAIN, -13, 0, 0, -1)[1] + 0.5, 0], [-13, shore(MILL, -13, MILL.z, 0, 1)[1] - 0.5, MILL.y], 1.7, 0.4)

  on(STRIP, k => {
    // Planks to land on, along z: the red plane fits, wings and all.
    const l = DECK.long, w = DECK.wide
    k.box(0, -0.2, 0, w + 0.3, 0.24, l + 0.3, DARK, { bevel: 0 }); for (let i = 0; i < l; i++) k.box(0, 0, -l / 2 + 0.5 + i, w, 0.07, 0.96, i % 2 ? 'planks d8a468' : 'planks cc9658', { bevel: 0 })
    k.solid(-w / 2, -l / 2, w / 2, l / 2, -0.2, 0.07)
    for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) k.box(-3.3 + i * 1.1, 0.075, s * (l / 2 - 2.4), 0.55, 0.012, 2.8, CREAM, { bevel: 0 }); for (let i = 0; i < 20; i++) k.ball(s * (w / 2 + 0.4), 0.1, (i - 9.5) * 3, 0.16, RAINBOW[i % 6], { sides: 8 }) }
    for (let i = 0; i < 11; i++) k.box(0, 0.075, -20 + i * 4, 0.35, 0.012, 1.8, CREAM, { bevel: 0 })
    // A windsock, crates and barrels.
    k.bar([-8.6, 0, -12], [-8.6, 3.6, -12], 0.06, CREAM).solid(-8.7, -12.1, -8.5, -11.9, 0, 3.6)
    for (let i = 0; i < 5; i++) k.within(-8.6, 3.4, -12, 60, k => k.lathe(0, 0, 0.1 + i * 0.42, [[0.3 - i * 0.045, 0], [0.265 - i * 0.045, 0.42]], i % 2 ? CREAM : RED, { sides: 10, tip: 90 + i * 4 }))
    for (const [x, z, y] of [[8.5, 10.6, 0], [9.3, 10.3, 0], [8.8, 11.3, 0]]) k.drum(x, y, z, 0.32, 0.8, 'planks e0604a', { sides: 12 }).drum(x, y + 0.2, z, 0.335, 0.07, 'metal c9d2d8', { sides: 12, bevel: 0 }).solid(x - 0.28, z - 0.28, x + 0.28, z + 0.28, y, y + 0.8)
    k.box(9, 0, -6.4, 1.5, 0.42, 0.7, OAK, { solid: true }).ware(PARACHUTE, 8.6, 0.44, -6.4).ware(PARACHUTE, 9.2, 0.44, -6.4)
    k.dog(8.2, -4.4, -90, { name: 'Propello', look: tidy({ coat: 'ginger', hat: 'cap', hatColour: 'coral', glasses: 'shades', top: 'vest', topColour: 'sun' }), doing: { wave: 1 }, lines: ['Red plane? Come in from the north or the south and let go of the gas. The wind up here does the rest.', 'To take off just roll off the end. The falling part turns into flying. Mostly.', 'I have landed here forty times. Once on purpose.'] })
    bench(k, -8.6, 3, 90); fir(k, -8.9, 11, 1.1, '4aa870'); tree(k, 8.9, 16, 0.9, ['f2b84a', 'f7c862']); fir(k, 8.8, -15, 0.8, '3f9a68'); rock(k, -8.8, -4, 0.45)
  })
  on(HOP, k => { tree(k, 2.4, -2.6, 1.15, ['f7a3c4', 'fbbad2']); rock(k, -3.2, 1.2, 0.45); fir(k, -2.6, -2.4, 1, '3f9a68'); bench(k, -0.6, -3.6, 0) })
  on(MILL, k => {
    // The windmill; its sails turn, so graphics/skytown.js draws them.
    const body = [[2.25, -0.1], [2.2, 0.4], [1.95, 0.45], [1.75, 3], [1.5, 6.4]].map(([w, y]) => ({ w, d: w, p: 3, y }))
    loft(k, body.slice(0, 3), 'blocks c9b09a .5 .3', 20); loft(k, body.slice(2), 'plaster fff0d2', 20)
    for (const [y, w] of [[2.3, 1.86], [4.6, 1.68]]) loft(k, [{ w, d: w, p: 3, y }, { w: w + 0.08, d: w + 0.08, p: 3, y: y + 0.02 }, { w: w + 0.06, d: w + 0.06, p: 3, y: y + 0.22 }, { w: w - 0.08, d: w - 0.08, p: 3, y: y + 0.24 }], 'ee6a4c', 20)
    bell(k, { w: 1.5, d: 1.5, p: 3 }, 6.4, 2.6, [0.1, 0.2], ['tiles ee6a4c', 'tiles f58256'], { over: 0.42, rows: 4 }); k.ball(0.1, 9.1, 0.2, 0.15, SUN, { sides: 9 })
    // The axle, a door and round windows.
    const t = SAILS.turn * PI / 180; k.bar([0, 7.35, 0], [sin(t) * 2.1, 7.35, cos(t) * 2.1], 0.2, DARK, 9)
    k.within(0, 0, 0, 90, k => { k.box(0, 0, 2.08, 1.1, 1.5, 0.16, CREAM, { tip: -2 }).box(0, 0, 2.14, 0.86, 1.34, 0.14, 'planks 48b4a0', { tip: -2 }).ball(0.3, 0.7, 2.24, 0.05, GOLD, { sides: 7 }) })
    for (const [a, y, r] of [[90, 3.5, 1.72], [0, 3.6, 1.72], [180, 5.4, 1.58]]) k.within(0, y, 0, a, k => k.lathe(0, 0, r - 0.08, [[0, 0.14], [0.34, 0.14], [0.36, 0.2], [0.5, 0.2], [0.5, 0]].reverse(), CREAM, { sides: 14, tip: 90 }).lathe(0, 0, r - 0.05, [[0.36, 0.13], [0, 0.15]], 'glass 7fc4e0', { sides: 14, tip: 90 }))
    k.solid(-2.05, -2.05, 2.05, 2.05, 0, 0.45).solid(-1.75, -1.75, 1.75, 1.75, 0, 6.4)
    // Sacks of flour, and a field of corn-yellow flowers.
    for (const [x, z] of [[2.7, 1.5], [3.1, 2], [2.6, 2.3]]) k.ball(x, 0.28, z, 0.32, 'cloth f3e4c4', { sides: 9, tall: 0.95 }).ball(x, 0.6, z, 0.09, 'cloth e0604a', { sides: 6 }).solid(x - 0.24, z - 0.24, x + 0.24, z + 0.24, 0, 0.5)
    tree(k, -4.6, 2.4, 1.1, ['5fb04a', '78c455']); fir(k, -4.2, -3.4, 1.2, '3f9a68'); rock(k, 4.6, -2.4, 0.5)
  })
  fall(shell, MILL, ...((a, b) => [a + 0.5, b + 0.2])(...shore(MILL, MILL.x, MILL.z, -0.8, -0.6)), -0.8, -0.6, 8, 0.7)

  on(LOOK, k => {
    // The lookout, at the end of the rainbow: a telescope that points at the valley.
    k.lathe(0.6, 0, -1.2, [[1.5, -0.05], [1.5, 0.14], [1.4, 0.18], [0, 0.18]], 'slabs ecdfc6', { sides: 18 }).solid(-0.6, -2.4, 1.8, 0, -0.1, 0.18)
    k.within(0.6, 0.18, -1.2, 20, k => {
      for (const a of [0, 120, 240]) { const t = a * PI / 180; k.bar([sin(t) * 0.42, 0, cos(t) * 0.42], [0, 0.72, 0], 0.035, OAK, 7) }
      k.ball(0, 0.76, 0, 0.09, GOLD, { sides: 9 }).lathe(0, 0.84, 0.42, [[0.07, 0], [0.09, 0.02], [0.09, 0.45], [0.12, 0.47], [0.12, 0.86], [0.16, 0.9], [0.16, 1.06], [0.13, 1.06], [0.12, 1]], GOLD, { sides: 12, tip: -80 }).solid(-0.2, -0.2, 0.2, 0.2, 0, 0.9)
    })
    k.box(-1.9, 0, -3.1, 0.8, 0.45, 0.6, OAK, { solid: true }).ware(BINOCULARS, -1.9, 0.47, -3.1)
    bench(k, 2.8, 1.6, -120); tree(k, 1.6, 3.4, 1.15, ['f2b84a', 'f7c862', 'eaa23c']); fir(k, 3.9, -0.8, 0.9, '4aa870'); rock(k, -2.2, 3.2, 0.4)
    fence(k, brink(LOOK, 130, 215, 5, 0.55))
    k.dog(-1.4, 0.4, -110, { name: 'Peekaboo', look: tidy({ coat: 'mint', hat: 'beanie', hatColour: 'plum', glasses: 'round', top: 'scarf' }), doing: { wave: 0.6 }, lines: ['From here I see your whole valley. And what you had for lunch.', 'Under a rainbow there is a pot of gold, they say. On top of ours there is only me.', 'Try the stones in the south. At their end stands a golden bone. Nobody may chew it.'] })
  })
  // The rainbow: six bands side by side, that carry.
  for (let i = 0, n = 20; i < n; i++) {
    const p = i / n, q = (i + 1) / n, x0 = BOW.a + (BOW.b - BOW.a) * p, x1 = BOW.a + (BOW.b - BOW.a) * q, y0 = bow(p), y1 = bow(q), wide = BOW.wide / 6
    for (let j = 0; j < 6; j++) { const z0 = BOW.z - BOW.wide / 2 + j * wide, z1 = z0 + wide; shell.face([x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0], RAINBOW[j]).face([x0, y0 - 0.3, z0], [x1, y1 - 0.3, z0], [x1, y1 - 0.3, z1], [x0, y0 - 0.3, z1], RAINBOW[j]) }
    for (const [s, c] of [[1, RAINBOW[5]], [-1, RAINBOW[0]]]) { const z = BOW.z + s * BOW.wide / 2, f = [[x0, y0 - 0.3, z], [x1, y1 - 0.3, z], [x1, y1, z], [x0, y0, z]]; shell.face(...(s > 0 ? f : f.reverse()), c) }
    shell.solid(x0, BOW.z - BOW.wide / 2, x1, BOW.z + BOW.wide / 2, y0 - 0.4, y0, y1 - y0)
  }
  for (const [x, y, z] of [[BOW.a - 0.1, 0, 1], [BOW.a - 0.1, 0, -1], [BOW.b + 0.2, LOOK.y, 1], [BOW.b + 0.2, LOOK.y, -1]]) cloud(shell, x, y + 0.3, BOW.z + z * 1.6, 1.3, 1.1, { solid: false })
  for (const s of ISLES) island(shell, s)
  for (const s of ISLES.slice(-3)) on(s, k => { tree(k, 0.3, 0.2, 1.3, s.y > 0 ? ['f7a3c4', 'fbbad2'] : ['5fb04a', '78c455']); fir(k, -1.4, -0.8, 0.8, '3f9a68'); rock(k, 1.5, -0.9, 0.4) })
  // Clouds that only hang there.
  for (const [x, y, z, w, d] of [[-30, -7, 20, 9, 5], [22, -12, 27, 7, 4.5], [-32, -9, -14, 7, 5], [20, 7, -30, 6, 4], [52, 2, -4, 6, 4], [-58, 9, 38, 7, 4], [-6, -16, -26, 8, 5]]) cloud(shell, x, y, z, w, d, { solid: false })
}

// ---- The course in the south -------------------------------------------------------------------
function trail(shell, inside) {
  const gate = SOUTH - 1.4
  // The way in: two striped posts with a string of flags.
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) shell.drum(8 + s * 1.5, i * 0.42, gate, 0.13, 0.42, i % 2 ? CREAM : RED, { sides: 10, bevel: 0.02 }); shell.ball(8 + s * 1.5, 2.6, gate, 0.2, SUN, { sides: 9 }).solid(8 + s * 1.5 - 0.13, gate - 0.13, 8 + s * 1.5 + 0.13, gate + 0.13, 0, 2.6) }
  for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6; shell.board([[6.5 + 3 * q - 0.2, 2.45 - 1.6 * q * (1 - q)], [6.5 + 3 * q, 2.05 - 1.6 * q * (1 - q)], [6.5 + 3 * q + 0.2, 2.45 - 1.6 * q * (1 - q)]], gate - 0.01, gate + 0.01, RAINBOW[i]) }
  toadstool(shell, SHROOM[0], 0, SHROOM[2], 1.35, 2.6, RED, 10.4)
  for (const [x, y] of STEPS) toadstool(shell, x, y, HIGH.z + (x < -14 ? 1 : 0.4), 1.05, 2.2, x < -14 ? PLUM : TEAL)
  // Soft landing under the platforms, and the way back to the mushroom.
  const z = HIGH.z, y = -1.4
  cloud(shell, 5.5, y, z - 0.4, 8, 6.4); cloud(shell, -1.5, y, z, 8, 6.4); cloud(shell, 4.7, y / 2, SHROOM[2] + 0.4, 2, 2)
  cloud(shell, -13.6, 2, z + 0.4, 9.5, 6); cloud(shell, -6.6, 0.3, z + 0.2, 3.2, 3)
  // From the prize back home: clouds like stairs, only downwards.
  const from = shore(PRIZE, PRIZE.x, PRIZE.z, 0.42, -0.907), to = shore(MAIN, 0, 0, -0.66, 0.75), n = 5
  for (let i = 1; i <= n; i++) { const q = i / (n + 1); cloud(shell, from[0] + (to[0] - from[0]) * q, PRIZE.y * (1 - q), from[1] + (to[1] - from[1]) * q, 2.4, 2.4) }
  shell.within(PRIZE.x, PRIZE.y, PRIZE.z, 0, k => {
    k.lathe(-1, 0, 0.4, [[1.1, -0.05], [1.05, 0.22], [0.75, 0.22], [0.72, 0.5], [0.45, 0.5], [0.4, 1.1], [0.55, 1.15], [0, 1.2]], 'slabs f2e4cc', { sides: 16 }).solid(-1.9, -0.5, -0.1, 1.3, 0, 0.22).solid(-1.55, -0.15, -0.45, 0.95, 0, 0.5).solid(-1.45, -0.05, -0.55, 0.85, 0, 1.15)
    bone(k, -1, 1.62, 0.4, 0.95, GOLD, 70, 0)
    for (const [x, z, c] of [[1.2, 3.2, RED], [-3.4, -1.6, BLUE], [-1.6, 3.6, SUN]]) k.bar([x, 0, z], [x, 2.4, z], 0.035, CREAM, 6).within(x, 2, z, x * 40, k => k.board([[0, 0], [0.8, 0.2], [0, 0.4]], -0.012, 0.012, c))
    k.box(-3, 0, 1.4, 0.6, 0.4, 1.3, OAK, { solid: true }).ware(PARACHUTE, -3, 0.42, 1).ware(PARACHUTE, -3, 0.42, 1.7)
    tree(k, 1.4, -2.2, 1.1, ['8ccf5a', '6fb84a'])
  })
}

// ---- The ways up -------------------------------------------------------------------------------
function ways(shell, inside) {
  CHAIN.forEach(([x, y, z], i) => cloud(shell, x, y, z, i ? 4 : 3.2, i ? 4 : 3.2, { bounce: THROW, seed: i }))
  // Down in the woods: stones from the road to the lift and to the first cloud, a sign, flags.
  const at = (x, z, make) => shell.within(x - SX, ground(x, z) - SY, z - SZ, 0, make), slab = (x, z, i) => at(x, z, k => k.lathe(0, 0, 0, [[0.62, -0.3], [0.6, 0.05], [0, 0.06]], ['c9bca4', 'bdb098', 'd4c8b0'][i % 3], { sides: 7, turn: i * 33 }))
  const door = LIFT.x + HALF
  for (let i = 0, x = 11.2; x > door + 0.6; x -= 1.15, i++) { slab(x, SZ + 0.42 * (i % 2 ? 1 : -1), i); slab(x - 0.4, SZ - 0.5 * (i % 2 ? 1 : -1), i + 1) }
  for (let i = 0; i < 6; i++) slab(SX + PAD[0] + 0.3 * (i % 2 ? 1 : -1), SZ + PAD[1] + 2 + i * 0.95, i)
  at(11.4, SZ + 2, k => {
    k.bar([0, 0, 0], [0, 2.1, 0], 0.06, OAK).solid(-0.08, -0.08, 0.08, 0.08, 0, 2.1); balloon(k, 0, 2.95, 0, 0.62, ['cloth ' + RED, 'cloth ' + CREAM], { gores: 8, fine: 1 })
    k.box(0, 1.35, 0, 0.15, 0.5, 1.7, 'planks 48b4e8'); for (const s of [-1, 1]) k.within(s * 0.08, 1.6, 0, s * 90, k => k.sign(0, 0, 0, 1.6, 0.42, 'LIFT TO THE SKY', { paper: '#48b4e8', ink: '#fff8ea', font: 'round' }))
  })
  shell.lathe(LIFT.x - SX, LIFT.low - SY, 0, [[3.1, -0.9], [3, -0.07], [2.4, -0.05]], 'slabs d8c8ac', { sides: 24 }).solid(LIFT.x - SX - 2.6, -2.6, LIFT.x - SX + 2.6, 2.6, LIFT.low - SY - 1, LIFT.low - SY - 0.06)
  for (const [a, c] of [[50, RED], [130, BLUE], [230, SUN], [310, PINK]]) { const t = a * PI / 180, x = LIFT.x + 4.4 * sin(t), z = SZ + 4.4 * cos(t); at(x, z, k => { k.bar([0, -0.2, 0], [0, 2.8, 0], 0.05, CREAM, 8).ball(0, 2.85, 0, 0.1, SUN, { sides: 8 }).solid(-0.06, -0.06, 0.06, 0.06, 0, 2.8).within(0, 2.2, 0, a, k => k.board([[0, 0], [0.9, 0.24], [0, 0.48]], -0.012, 0.012, c)) }) }
  const [cx, cz] = [LIFT.x + 3.4, SZ - 2.2]
  at(cx, cz, k => k.dog(0, 0, 70, { name: 'Captain Nimbo', look: tidy({ coat: 'silver', hat: 'cap', hatColour: 'navy', beard: 'moustache', top: 'vest', topColour: 'coral' }), doing: { wave: 1 }, lines: ['All aboard to the village in the sky! Step in, sit tight. The balloon leaves every minute.', 'No balloon here? Then it is up there. It always comes back, like a good ball.', 'In a hurry? Hop on the cloud over there, look where the clouds go, and never let go of forward.'] }))
}
// Grass and flowers wherever nothing else stands; only drawn from near.
function meadow(shell, inside, walls) {
  const heads = ['fff3df', 'ffd24a', 'f58ab0', '8f9cf0', 'f0705a']
  for (const s of ISLES) for (let i = 0, n = round(s.r * s.r * (s === MAIN ? 0.8 : 1.1) * (s.long ?? 1)); i < n; i++) {
    const t = i * 2.39996, q = s.r * 1.1 * Math.sqrt((i + 0.5) / n), x = q * sin(t), z = q * cos(t) * (s.long ?? 1)
    if (!holds(s, x, z, 0.5) || s === MAIN && hypot(x, z) < 9.2 || s === STRIP && Math.abs(x) < DECK.wide / 2 + 0.5) continue
    const [a, , b] = shell.spot(x + s.x, 0, z + s.z), y = s.y + SY
    if (walls.some(w => a > w[0] - 0.3 && a < w[2] + 0.3 && b > w[1] - 0.3 && b < w[3] + 0.3 && w[5] > y + 0.03 && w[4] < y + 1)) continue
    inside.within(x + s.x, s.y, z + s.z, i * 77, k => {
      const g = ['leaf 5fae40', 'leaf 86c94c', 'leaf 4f9f44'][i % 3]
      for (let j = 0; j < 4; j++) k.lathe(0.09 * sin(j * 1.7), -0.02, 0.09 * cos(j * 1.7), [[0.035, 0], [0, 0.2 + 0.16 * rnd(i, j)]], g, { sides: 3, tip: 24 * sin(j * 2 + i), roll: 24 * cos(j * 2 + i) })
      if (i % 3 === 0) for (let j = 0; j < 2; j++) { const u = 0.2 * sin(i + j * 3), w = 0.2 * cos(i + j * 3), l = 0.22 + 0.12 * rnd(j, i); k.lathe(u, 0, w, [[0.012, 0], [0.012, l]], g, { sides: 3 }).lathe(u, l - 0.01, w, [[0, 0], [0.085, 0.035], [0, 0.05]], heads[(i / 3 + s.seed * 2 | 0) % 5], { sides: 6 }).lathe(u, l + 0.032, w, [[0.03, 0], [0, 0.02]], SUN, { sides: 5 }) }
    })
  }
}

function village(shell, inside) {
  const from = shell.solids.length
  town(shell, inside); around(shell, inside); trail(shell, inside); ways(shell, inside)
  shell.dog(2.9, 3.4, 30, { name: 'Flapjack', look: tidy({ coat: 'cream', hat: 'straw', top: 'tee', topColour: 'sky', bottom: 'shorts', bottomColour: 'coral' }), doing: { wave: 0.8 }, lines: ['Welcome to our village! Please do not throw balls. We never see them again.', 'East is the balloon, west the landing strip, north the mill. Down is everywhere else.', 'We had a fence round the whole island once. A cloud borrowed it.'] })
  shell.dog(6.2, SOUTH - 2.6, 20, { name: 'Boing', look: tidy({ coat: 'pink', hat: 'band', hatColour: 'sun', top: 'tee', topColour: 'leaf' }), doing: { dance: 0.5 }, lines: ['The course starts here! Hop, bounce, ride, and grab the prize. The soft clouds catch you.', 'Jump when the rafts meet. They like each other, so it does happen.', 'After the golden bone the clouds are stairs. Down only. We forgot the up part.'] })
  meadow(shell, inside, shell.solids.slice(from))
}
export const SKYTOWN = [{ name: 'skytown', site: SKY, build: village, rooms: [], lamps: [], wide: 30 }]
