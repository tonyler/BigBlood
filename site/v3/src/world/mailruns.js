import { CatmullRomCurve3, Vector3 } from '../../vendor/three.core.js'
import { land, pool, shore } from './terrain.js'
import { HIGH } from './arenas.js'
import { GROUND } from './mailground.js'
import { bunting } from './craft.js'
import { Kit } from './kit.js'
import { DARK, LOOKS, PLANK, POST, CREAM, gate, turnOf, turned } from './wayside.js'

// Where the post flies: three rounds in a small plane, low over the land as it is, each from a strip of grass and back to it.
// A round counts HIGH metres above the land, as all mini games do, so nobody down there is ever in the way; only the pictures
// are let down to where the land lies, see `lowly` in game/race.js. How high the houses and the trees are along the way was
// measured once by scripts/mailground.mjs and is written down in mailground.js, so a plane needs to ask for nothing but a number.
const { hypot, max, min, floor, round, abs, atan2, sin, cos, PI } = Math
export const STEP = 1.5, ROW = 12, COLS = 5                     // metres between two places of the line; between two rows of what was measured; how many of those side by side
export const DISC = 5                                          // half a place where parcels are awaited
export const LANE = 5.5                                        // half of what is free beside the line where it starts and lands: houses stand there
export const ROOM = 20                                         // metres one may fly above the lowest way through
const AWAY = [22, 90], BACK = [10, 100]                       // metres from the line: where it leaves the ground and where it may go anywhere; and the same before it lands

// `points`: the line. `spots`: where somebody waits, on what (a wooden deck, a raft or a net over a roof) and who. `wind`: what it does to a parcel that falls. `marks`: points for a medal.
export const RUNS = [
  { key: 'village', name: 'Sunvale Express', theme: 'fields', stars: 1, half: 17, marks: [300, 520, 720], wind: [0, 0],
    about: 'Once round the village. Mind the town hall, it was there first.',
    points: [[0, 161], [-25, 161], [-50, 160], [-80, 142], [-85, 113], [-61, 91], [-30, 84], [2, 68], [24, 42], [27, 12], [16, -22], [-6, -48], [-36, -50], [-54, -24], [-46, 8], [-24, 34], [8, 56], [40, 74], [66, 82], [82, 102], [81, 128], [66, 148], [48, 159], [24, 161]],
    spots: [[-47, 86, 'raft', 'DUCK POST'], [3, 72, 'roof', 'TOP FLOOR'], [28, 24, 'raft', 'FROG, ESQ.'], [7, -20, 'deck', 'MOLE & SONS'], [-30, -42, 'deck', 'AUNT OLGA'], [-42, 12, 'deck', 'NOBODY HOME'], [22, 58, 'roof', 'THE PIGEONS'], [84, 109, 'deck', 'LAST HOUSE']] },
  { key: 'farm', name: 'Farm Fresh', theme: 'fields', stars: 2, half: 19, marks: [280, 500, 700], wind: [1.1, 0.5],
    about: 'Corn, a barn, and a pyramid that did order something. A little wind from the left.',
    points: [[6, 672], [6, 630], [7, 580], [16, 535], [42, 496], [80, 474], [122, 478], [165, 478], [204, 476], [231, 498], [227, 536], [198, 564], [166, 576], [136, 587], [102, 604], [74, 632], [72, 672], [69, 708], [40, 732], [11, 716]],
    spots: [[18, 560, 'deck', 'SCARECROW'], [50, 482, 'deck', 'CORN DEPT.'], [98, 486, 'deck', 'COW NO. 14'], [219, 478, 'roof', 'BARN OWLS'], [214, 556, 'deck', 'BROKEN TRACTOR'], [160, 590, 'deck', 'THE GOAT'], [112, 592, 'deck', 'ALSO THE GOAT'], [61, 640, 'roof', 'PHARAOH']] },
  { key: 'coast', name: 'Salty Delivery', theme: 'sands', stars: 3, half: 20, marks: [260, 470, 660], wind: [-2.2, 1],
    about: 'A jetty, an island and a raft that will not hold still. The sea wind carries parcels off.',
    points: [[422, 214], [424, 192], [430, 162], [430, 130], [423, 104], [421, 78], [432, 52], [462, 36], [500, 36], [534, 62], [522, 98], [486, 113], [454, 128], [450, 162], [476, 187], [514, 188], [546, 208], [542, 244], [510, 266], [474, 280], [448, 282], [429, 264], [421, 239]],
    spots: [[408, 90, 'deck', 'BEACH CLUB'], [430, 42, 'deck', 'THE CAPTAIN'], [466, 22, 'raft', 'A GULL'], [520, 42, 'deck', 'HERMIT'], [498, 100, 'raft', 'ANOTHER GULL'], [448, 120, 'raft', 'MERMAID'], [500, 196, 'raft', 'FRIENDLY SHARK'], [516, 250, 'raft', 'BUOY BAND'], [474, 272, 'raft', 'LIGHT SLEEPER']] }
].map(m => {
  const xs = m.points.map(p => p[0]), zs = m.points.map(p => p[1]), mid = v => round((min(...v) + max(...v)) / 2)
  return { ...m, mail: true, wild: true, laps: 1, wide: m.half, ice: 0, at: [mid(xs), HIGH, mid(zs)], crowd: false }
})
export const MOST = 9                                          // spots of one round

// The line of a round, in the same words as the roads of race.js have it.
export function line(map) {
  const curve = new CatmullRomCurve3(map.points.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal'), fine = 1600
  curve.arcLengthDivisions = fine
  let dots = Array.from({ length: fine }, (_, i) => { const p = curve.getPointAt(i / fine); return [p.x, p.z] })
  // Rounded off, so that no bend begins all at once.
  const w = round(13 / (curve.getLength() / fine))
  for (let r = 0; r < 3; r++) { let x = 0, z = 0; const go = i => dots[(i % fine + fine) % fine]; for (let i = -w; i <= w; i++) { x += go(i)[0]; z += go(i)[1] } dots = dots.map((_, i) => { const now = [x / (2 * w + 1), z / (2 * w + 1)]; x += go(i + w + 1)[0] - go(i - w)[0]; z += go(i + w + 1)[1] - go(i - w)[1]; return now }) }
  const sums = [0]; for (let i = 0; i < fine; i++) { const a = dots[i], b = dots[(i + 1) % fine]; sums.push(sums[i] + hypot(b[0] - a[0], b[1] - a[1])) }
  const long = sums[fine], many = round(long / STEP), step = long / many
  let j = 0
  const list = Array.from({ length: many }, (_, i) => { const s = i * step; while (sums[j + 1] < s) j++; const a = dots[j], b = dots[(j + 1) % fine], t = (s - sums[j]) / (sums[j + 1] - sums[j]); return { i, open: 0, x: a[0] + (b[0] - a[0]) * t, y: 0, z: a[1] + (b[1] - a[1]) * t, half: map.half, rail: false, gap: false, bank: 0, ramp: 0, lean: 0, top: 0 } }), go = i => list[(i % many + many) % many]
  list.forEach((s, i) => { const a = go(i - 1), b = go(i + 1), l = hypot(b.x - a.x, b.z - a.z); s.fx = (b.x - a.x) / l; s.fz = (b.z - a.z) / l })
  list.forEach((s, i) => { const a = go(i - 3), b = go(i + 3); s.bend = (a.fx * b.fz - a.fz * b.fx) / (6 * step) })
  return { list, long, many, step }
}
// What was measured: [a number of every ten centimetres, two signs each], row by row.
const unpack = text => Float32Array.from({ length: text.length / 2 }, (_, i) => parseInt(text.slice(i * 2, i * 2 + 2), 36) / 10 - 5)

const SET = []
// The lowest a plane goes at a place of the line. Between what was measured it is drawn out softly.
export function lowest({ ground, rows, long, half }, s, q) {
  const k = ((s / long * rows) % rows + rows) % rows, i = floor(k), t = k - i, c = max(0, min(COLS - 1.001, (q / half + 1) / 2 * (COLS - 1))), a = floor(c), m = c - a
  SET[0] = (1 - t) ** 3 / 6; SET[1] = (3 * t * t * t - 6 * t * t + 4) / 6; SET[2] = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6; SET[3] = t * t * t / 6
  let y = 0
  for (let n = 0; n < 4; n++) { const r = (i + n - 1 + rows) % rows * COLS + a; y += SET[n] * (ground[r] + (ground[r + 1] - ground[r]) * m) }
  return y
}
const soft = v => { v = max(0, min(1, v)); return v * v * (3 - 2 * v) }
// How far above that it may go there: nowhere at all on the strip.
export const room = ({ long }, s) => ROOM * soft((s - AWAY[0]) / AWAY[1]) * soft((long - BACK[0] - s) / BACK[1])

// How far to either side one may be: between the houses at the strip only a little.
export const side = ({ long, half }, s) => LANE + (half - LANE) * soft((s - 34) / 50) * soft((long - 34 - s) / 50)

// All there is to know of a round.
export function route(map) {
  const way = line(map), { list, long } = way, known = GROUND[map.key], ground = unpack(known.floor), rows = ground.length / COLS
  Object.assign(way, { wild: true, mail: true, ground, rows, half: map.half, verge: 0, forks: [], jumps: [], map, belts: [], flags: [], floats: [], boosts: [], over: [], cross: [], swings: [], stands: [], edges: [], roads: list })
  for (const s of list) s.y = s.top = HIGH + lowest(way, s.i * way.step, 0)
  const ys = list.map(s => s.y), xs = list.map(s => s.x), zs = list.map(s => s.z), size = v => max(...v) - min(...v)
  way.spots = known.spots.map(([x, z, s, q, y, ...feet], i) => ({ i, s, q, x, z, y: HIGH + y, feet, kind: map.spots[i][2], who: map.spots[i][3] }))
  // Two stamps before every spot: one somewhere on the way to it, one right where a good throw begins.
  let from = 60, side = 0
  way.stamps = way.spots.flatMap(({ s, q }, i) => { const a = from + (s - from) * 0.42, b = s - 34, o = side; from = s; side = q; const at = (s, q, h) => ({ s, q: max(-map.half + 2, min(map.half - 2, q)), h: min(h, room(way, s) * 0.8) }); return [at(a, o + (q - o) * 0.3 + (i % 2 ? 7 : -7), 5 + i * 5 % 11), ...b - a > 14 ? [at(b, q, 4 + i * 3 % 6)] : []] }).map((p, i) => ({ i, ...p }))
  way.middle = [map.at[0], (max(...ys) + min(...ys)) / 2, map.at[2]]; way.size = [size(xs), size(zs)]; way.floor = min(...ys) - 1
  way.under = (out) => { out.y = HIGH + lowest(way, out.s, out.q); out.slope = (lowest(way, out.s + 1.5, out.q) - lowest(way, out.s - 1.5, out.q)) / 3; out.lean = 0; return out }
  return way
}
const water = (x, z) => shore(x, z) < 1 ? max(land(x, z), pool(x, z)) : land(x, z)
// Where a parcel comes to rest: on what waits for it, or on the land and on the water around it.
export function rest({ spots }, x, z) {
  for (const p of spots) if (abs(p.x - x) < DISC && abs(p.z - z) < DISC && hypot(p.x - x, p.z - z) < DISC) return p.y
  return HIGH + water(x, z)
}
// How many points that far from the middle of it.
export const worth = d => d < 1.5 ? 100 : d > 12 ? 0 : 5 * round((12 - d) / 10.5 * 18)

// ---- What stands there while a round is on ---------------------------------------
const GATE = 8.3                                               // metres from the line to the trunks of the gate: wing tips pass
// A sock of cloth that shows where the wind goes, and hangs down where there is none.
function sock(k, x, y, z, high, [wx, wz], cloth) {
  const blows = min(1, hypot(wx, wz) / 1.6), a = atan2(-wx, -wz) * 180 / PI, parts = 5
  k.bar([x, y - 0.3, z], [x, y + high, z], 0.05, POST, 6).ball(x, y + high + 0.04, z, 0.08, 'metal d9b04a', { sides: 8 })
  k.within(x, y + high - 0.12, z, a, k => {
    let at = [0, 0, -0.08]
    for (let i = 0; i < parts; i++) {
      const down = (1 - blows) * 1.45 + blows * (0.08 + i * 0.1), to = [0, at[1] - sin(down) * 0.42, at[2] - cos(down) * 0.42]
      k.bar(at, to, 0.19 - i * 0.022, 'cloth ' + (i % 2 ? CREAM : cloth), 9); at = to
    }
  })
}
// The cloth one aims at: whatever lies in the middle of it was thrown well.
function target(k, cloth) { [[DISC - 0.12, 3.3, cloth], [3.3, 1.5, CREAM], [1.5, 0, 'e8b23c']].forEach(([a, b, c], i) => k.lathe(0, 0.012 + i * 0.006, 0, [[a, 0], [b, 0]], 'cloth ' + c, { sides: 28 })) }
function place(k, { feet, y, kind, who }, turn, L, wind) {
  const C = L.cloth, rim = (a, r = DISC) => [sin(a) * r, cos(a) * r], n = 14
  if (kind === 'raft') {
    // A ring full of air, in stripes, and planks within.
    k.drum(0, -0.14, 0, DISC - 0.3, 0.14, PLANK, { sides: 28, bevel: 0 })
    for (let i = 0; i < n * 2; i++) { const a = rim(i * PI / n, DISC + 0.05), b = rim((i + 1) * PI / n, DISC + 0.05); k.bar([a[0], -0.12, a[1]], [b[0], -0.12, b[1]], 0.36, i >> 1 & 1 ? CREAM : C, 9) }
  } else {
    k.drum(0, kind === 'roof' ? -0.05 : -0.2, 0, DISC, kind === 'roof' ? 0.05 : 0.2, kind === 'roof' ? 'cloth ' + CREAM : PLANK, { sides: 28, bevel: 0 })
    feet.forEach((foot, i) => {
      const x = 3.9 * cos(i * PI / 3), z = 3.9 * sin(i * PI / 3), low = foot + HIGH - y - 0.35
      k.bar([x, low, z], [x, -0.1, z], 0.12, POST, 7)
      // Where it stands on long legs, they hold each other.
      const j = (i + 1) % 6, next = [3.9 * cos(j * PI / 3), 3.9 * sin(j * PI / 3)], deep = -min(low, feet[j] + HIGH - y)
      if (deep > 1.6) k.bar([x, -deep * 0.8, z], [next[0], -0.3, next[1]], 0.06, POST, 5)
      k.bar([x, -0.26, z], [next[0], -0.26, next[1]], 0.08, POST, 5)
    })
    if (kind === 'roof') for (let i = 0; i < n * 2; i++) { const a = rim(i * PI / n), b = rim((i + 1) * PI / n); k.bar([a[0], 0, a[1]], [b[0], 0, b[1]], 0.07, POST, 6) }
  }
  target(k, C)
  // Who waits there, to be read by whoever comes flying, and which way the wind goes.
  k.within(0, 0, 0, turn, k => {
    for (const q of [-1.35, 1.35]) k.bar([q, -0.1, -DISC + 0.5], [q, 1.42, -DISC + 0.5], 0.06, POST, 6)
    k.box(0, 0.5, -DISC + 0.56, 3.3, 0.86, 0.07, PLANK, { bevel: 0.02 }).sign(0, 0.93, -DISC + 0.61, 3.1, 0.72, who, { as: 'burnt', font: L.font, paper: '#b98a55', ink: '#' + DARK })
    for (const q of [-1.75, 1.75]) k.ball(q, 0.16, -DISC + 0.9, 0.16, 'cloth ' + C, { sides: 10 })
  })
  const a = turn * PI / 180 + 2.2; sock(k, sin(a) * (DISC - 0.5), 0, cos(a) * (DISC - 0.5), 2.5, wind, C)
}
export function build(map) {
  const k = new Kit(), way = route(map), { list, many, step } = way, L = LOOKS[map.theme], C = L.cloth, at = d => list[(round(d / step) % many + many) % many], s0 = list[0], T = turnOf(s0), beside = (s, q) => [s.x - s.fz * q, s.z + s.fx * q]
  const top = max(...[-GATE, 0, GATE].map(q => land(...beside(s0, q)))) + 5.4
  k.within(s0.x, 0, s0.z, T, k => gate(k, { w: GATE, foot: (a, b) => land(...turned(s0, T, a, b)), top, cloth: C, font: L.font, name: map.name }))
  const chalk = (s, d, q0, q1, long, colour = 'f7f1e2') => { const p = (a, q) => { const x = s.x + s.fx * a - s.fz * q, z = s.z + s.fz * a + s.fx * q; return [x, land(x, z) + 0.05, z] }; k.face(p(d, q0), p(d, q1), p(d + long, q1), p(d + long, q0), colour) }
  // The line, the places behind it and the edges of the strip, in chalk.
  for (let r = 0; r < 2; r++) for (let n = 0; n < 12; n++) chalk(s0, r * 0.6 - 0.6, (n / 6 - 1) * LANE, ((n + 1) / 6 - 1) * LANE, 0.6, (n + r) % 2 ? DARK : 'f7f1e2')
  for (let n = 0; n < 6; n++) { const s = at(-6 - floor(n / 2) * 7.5 + 2.4), q = n % 2 ? 3.2 : -3.2; chalk(s, 0, q - 1.5, q + 1.5, 0.14); for (const o of [-1.5, 1.36]) chalk(s, -1, q + o, q + o + 0.14, 1) }
  const dry = s => shore(s.x, s.z) >= 3
  for (let d = -40; d < 34; d += 5) { const s = at(d); if (!dry(s)) continue; if (d > 2 || d < -26) chalk(s, 0, -0.1, 0.1, 2.4); if (map.key !== 'village') for (const q of [-LANE - 0.9, LANE + 0.7]) chalk(s, 0, q, q + 0.2, 3.2) }
  // Little flags on the way in, where nobody's house stands.
  if (map.key !== 'village') for (const o of [-1, 1]) {
    let last = null
    for (let n = 0; n < 5; n++) {
      const [x, z] = beside(at(-5 - n * 7), o * (GATE + 0.6)), y = land(x, z)
      k.bar([x, y - 0.3, z], [x, y + 2.4, z], 0.055, POST, 7).ball(x, y + 2.42, z, 0.075, 'cloth ' + C, { sides: 8 })
      if (last) bunting(k, last, [x, y + 2.3, z], { sag: 0.35, colours: [C, CREAM, 'e8b23c'] })
      last = [x, y + 2.3, z]
    }
  }
  const [x, z] = beside(at(5), GATE + 0.4); sock(k, x, land(x, z), z, 5, map.wind, C)
  for (const p of way.spots) k.within(p.x, p.y - HIGH, p.z, 0, k => place(k, p, turnOf(at(p.s)), L, map.wind))
  return k
}
