import { HIGH } from './arenas.js'

// The runs of Avalanche Run: one mountain side each, high above the lands like every mini game. A run is a way in the same words
// as the tracks of race.js have it, so the same drivers, the same referee and the same small map serve it; only it does not close:
// it begins at its gate and ends in a village. What lies under the runners is land, not a road: a bed as wide as the run says, a
// verge of deep snow, a wall of it, and a wooded hillside or a drop beyond. The drawing (snowfield.js), the sleds and the
// referee all ask `ground` here, and it is sums only, so all three get the same answer.
//
// A map: { key, name, theme, stars, about, par, legs, kicks, ices, things, forks }
//   par     seconds a good driver needs from the gate to the goal
//   snow    how many seconds behind that the avalanche comes: after its start, past the middle, and at the end
//   legs    [metres, where it heads in degrees, how far it falls on 100 m, half the width, land on the left, land on the right]
//           the last two: how much higher or lower the hillside is where the wood ends; what follows upon each other is rounded off
//   kicks   [where, up, how long, half the width, to the right], a ramp of snow; `where` counts metres from the gate, as everywhere here
//   ledges  [where, up, how long], where the whole run breaks off
//   ices    [from, to, to the right, how far it winds], a frozen stream
//   things  [where, to the right, what], what stands in the way
//   boards  [where, 1 on the right or -1 on the left, what is written on it]
//   forks   { from, to, out, wide, rise, jump }, a way of its own `out` metres to the right that comes back: rise: how much higher it
//           runs; jump: [how far along it, 0 to 1, up, how long]
const { sin, cos, PI, min, max, abs, hypot, floor, ceil, round, sign } = Math
const STEP = 1.5, CELL = 2, ROUND = 60, EVEN = 26                // metres: between stations, in the net, and over how much a bend and a fall are rounded off
export const GATE = 90, OUT = 72                                 // what lies above the gate, for the avalanche, and behind the goal, to come to a stand
export const VERGE = 3.6, CREST = 46                              // deep snow beside the run, and where the hillside ends
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
// What stands in the way: how thick, how high, so that one may fly over it.
export const THINGS = { rock: { size: 1.25, high: 1.5 }, tree: { size: 0.75, high: 9 }, snowman: { size: 0.8, high: 2 }, stump: { size: 0.75, high: 0.75 } }

export const SLOPES = [
  { key: 'puppy', name: 'Puppy Slope', theme: 'alpine', stars: 1, par: 68, snow: [4.5, 7, 11], about: 'Wide, sunny and mostly downhill. The avalanche is a beginner too.',
    legs: [[130, 0, 12, 9.5, 9, 9], [90, 30, 17, 9.5, 10, -16], [130, -34, 17, 9, 11, 9], [120, 26, 21, 9, 8, 12], [70, 4, 14, 10, -18, 12], [150, -40, 18, 9, 10, 9], [150, 44, 17, 9, 9, 11], [100, -4, 23, 9, 12, -16], [120, -30, 17, 9.5, 9, 10], [110, 16, 16, 9.5, 10, 9], [170, 0, 10, 11, 7, 7]],
    kicks: [[205, 1.1, 8, 3, -3.6], [500, 1.3, 8, 4, 0], [880, 1.2, 8, 3, 3], [1130, 1.3, 8, 3.4, -2]], ledges: [[640, 1.5, 26]], ices: [[330, 425, -1, 3]],
    things: [[262, 3.5, 'snowman'], [560, -4, 'rock'], [728, 4, 'tree'], [1022, -3.5, 'stump'], [1078, 4, 'snowman']],
    boards: [[34, 1, 'MIND THE SNOW\nbehind you'], [738, -1, 'SHORT CUT\non the left'], [1330, 1, 'SOUP\nstraight on']],
    forks: [{ from: 762, to: 992, out: -28, wide: 4.2, rise: 2, jump: [0.55, 1.4, 9] }] },
  { key: 'treeline', name: 'Treeline Trouble', theme: 'dusk', stars: 3, par: 68, snow: [3.2, 4.2, 7.5], about: 'Down through the wood while the light goes. Every tree was here before you.',
    legs: [[110, 0, 14, 8.5, 9, 9], [80, 42, 20, 8, 9, 12], [110, -44, 20, 8, 12, 8], [110, 46, 18, 8, 9, 12], [150, -40, 24, 8, 12, -18], [80, 0, 13, 8, 10, 10], [140, 46, 20, 8, 10, 12], [110, -46, 21, 8, 12, 9], [90, 10, 28, 8, -18, 10], [140, 36, 19, 8, 9, 12], [120, -38, 20, 8, 12, 9], [170, 0, 11, 10, 7, 7]],
    kicks: [[176, 1.3, 8, 3, 3], [474, 1.5, 9, 3.4, -3], [1010, 1.4, 9, 3.2, 2.6]], ledges: [[330, 1.8, 24], [838, 2.4, 28]], ices: [[590, 690, 1, 3.4]],
    things: [[142, -3, 'tree'], [232, 3.5, 'tree'], [276, -3.4, 'stump'], [412, 3, 'rock'], [548, -3.6, 'tree'], [722, 3.4, 'tree'], [776, -4.4, 'tree'], [900, 3.6, 'rock'], [1044, 3.4, 'tree'], [1130, 3, 'snowman'], [1172, -4, 'stump']],
    boards: [[40, -1, 'THE TREES\nWERE HERE FIRST'], [474, 1, 'SHORT CUT\nLONG FACE'], [1036, -1, 'SHORTER.\nNOT EASIER']],
    forks: [{ from: 498, to: 698, out: 28, wide: 3.8, rise: 3, jump: [0.56, 1.6, 10] }, { from: 1062, to: 1232, out: -22, wide: 3.8, rise: 4, jump: [0.4, 1.4, 9] }] },
  { key: 'long', name: 'The Long Way Down', theme: 'moonlit', stars: 5, par: 73, snow: [2.7, 3.4, 7], about: 'Steep, narrow and by moonlight. There is a hot soup at the bottom. Hurry.',
    legs: [[110, 0, 17, 8, 10, 10], [90, -46, 25, 7.6, 12, -20], [120, 48, 23, 7.6, 9, 12], [100, -30, 30, 7.4, 12, 10], [80, 12, 16, 8, -20, 12], [140, 48, 24, 7.6, 10, 12], [120, -48, 23, 7.6, 12, 9], [110, 30, 30, 7.4, -20, 12], [110, -36, 20, 7.6, 11, 9], [150, 48, 23, 7.6, 9, 12], [150, -46, 25, 7.6, 12, -20], [110, 6, 30, 7.6, 11, 10], [90, 30, 20, 7.6, 9, 11], [170, 0, 11, 10, 7, 7]],
    kicks: [[140, 1.4, 8, 3, -2.6], [610, 1.6, 9, 3.2, 2.6], [930, 1.5, 9, 3, -2.8], [1290, 1.7, 10, 3.4, 0]], ledges: [[340, 2.4, 26], [742, 2.6, 28], [1186, 2.8, 28]], ices: [[430, 528, 0, 3.4], [1010, 1100, 1, 3]],
    things: [[196, 3.2, 'rock'], [262, -3, 'tree'], [296, 3, 'rock'], [402, -3.2, 'stump'], [576, -3, 'rock'], [668, 3.2, 'tree'], [806, -3.2, 'rock'], [872, 3, 'tree'], [984, 3.4, 'rock'], [1138, -4.3, 'tree'], [1158, 3.2, 'rock'], [1262, -3.2, 'stump'], [1352, 3, 'tree']],
    boards: [[24, 1, 'SOUP\n1650 metres'], [330, 1, 'SHORT CUT\n(goats only)'], [900, -1, 'SOUP\n750 metres'], [1180, 1, 'SHORT CUT\n(the goats left)']],
    forks: [{ from: 354, to: 554, out: 28, wide: 3.7, rise: 4, jump: [0.55, 1.8, 10] }, { from: 1206, to: 1436, out: 28, wide: 3.7, rise: 3, jump: [0.52, 1.8, 10] }] }
]
SLOPES.forEach((m, i) => { m.downhill = true; m.laps = 1; m.at = [2600 + i * 700, HIGH - 60, 700] })

// ---- The line -------------------------------------------------------------------
const even = (list, half) => { const n = list.length, sums = [0]; for (const v of list) sums.push(sums.at(-1) + v); return list.map((_, i) => { const a = max(0, i - half), b = min(n - 1, i + half); return (sums[b + 1] - sums[a]) / (b + 1 - a) }) }
// Which way each station looks, and how sharply the line turns there.
function looks(list) {
  const go = i => list[max(0, min(list.length - 1, i))]
  list.forEach((s, i) => { const a = go(i - 1), b = go(i + 1), l = hypot(b.x - a.x, b.z - a.z); s.fx = (b.x - a.x) / l; s.fz = (b.z - a.z) / l })
  list.forEach((s, i) => { const a = go(i - 2), b = go(i + 2); s.bend = (a.fx * b.fz - a.fz * b.fx) / (4 * STEP) })
  list.forEach(s => { s.top = s.y })
}
const station = (i, x, y, z, half) => ({ i, open: 0, x, y, z, half, rail: false, gap: false, bank: 0, ramp: 0, lean: 0 })
export function descend(map) {
  const { legs, at: [ox, oy, oz] } = map, goal = legs.reduce((sum, [l]) => sum + l, 0) + GATE, many = round((goal + OUT) / STEP)
  // Leg by leg, then rounded off: twice over half the distance, so that a bend begins and ends softly.
  const ends = legs.reduce((all, [l]) => [...all, (all.at(-1) ?? GATE) + l], []), leg = Array.from({ length: many }, (_, i) => legs[ends.findIndex(e => i * STEP < e)] ?? legs.at(-1))
  const rounded = (k, over) => { const h = round(over / 4 / STEP); return even(even(leg.map(l => l[k]), h), h) }
  const heads = rounded(1, ROUND), falls = rounded(2, EVEN).map((v, i) => i * STEP < GATE - 20 ? v + (GATE - 20 - i * STEP) * 0.35 : i * STEP > goal ? v * max(0, 1 - (i * STEP - goal) / 40) : v), half = rounded(3, ROUND), left = rounded(4, ROUND), right = rounded(5, ROUND)
  const list = []
  for (let i = 0, x = ox, y = oy, z = oz; i < many; i++) {
    const h = heads[i] * PI / 180
    list.push(Object.assign(station(i, x, y, z, half[i]), { left: left[i], right: right[i] }))
    x += sin(h) * STEP; z -= cos(h) * STEP; y -= falls[i] / 100 * STEP
  }
  // Every village lies equally high, so the longer run begins higher up.
  const lift = oy - list.at(-1).y; for (const s of list) s.y += lift
  looks(list)
  const xs = list.map(s => s.x), ys = list.map(s => s.y), zs = list.map(s => s.z), size = v => max(...v) - min(...v)
  const way = {
    downhill: true, verge: VERGE, gate: GATE, goal, list, step: STEP, long: many * STEP, many, map, forks: [], kicks: [], ices: [], things: [],
    middle: [(min(...xs) + max(...xs)) / 2, (ys[0] + ys.at(-1)) / 2, (min(...zs) + max(...zs)) / 2], size: [size(xs), size(zs)], floor: ys.at(-1) - 26, heights: [ys.at(-1) - 20, ys[0] + 40],
    jumps: [], belts: [], flags: [], floats: [], boosts: [], over: [], cross: [], swings: [], stands: []
  }
  for (const f of map.forks ?? []) way.forks.push(aside(way, f))
  way.roads = [...list, ...way.forks.flatMap(f => f.list)]
  // Ramps lie on the ground as it would be without them, square to the run.
  const ramp = (list, i, q, o) => { const s = list[i]; way.kicks.push({ ...o, x: s.x - s.fz * q, z: s.z + s.fx * q, fx: s.fx, fz: s.fz, i, q }) }
  for (const [w, up, long, half, q] of map.kicks ?? []) ramp(list, round((GATE + w) / STEP), q, { up, long, half, ledge: false, fork: null })
  for (const [w, up, long] of map.ledges ?? []) { const i = round((GATE + w) / STEP); ramp(list, i, 0, { up, long, half: list[i].half + VERGE + 1.2, ledge: true, fork: null }) }
  way.forks.forEach((f, n) => { const [k, up, long] = map.forks[n].jump; ramp(f.list, round(k * (f.list.length - 1)), 0, { up, long, half: f.list[0].half + VERGE + 1.2, ledge: true, fork: f }) })
  way.ices = (map.ices ?? []).map(([a, b, q, wave]) => ({ s0: GATE + a, s1: GATE + b, q, wave, half: 2.7 }))
  way.net = net(way)
  way.ground = (x, z, out) => ground(way, x, z, out)
  way.under = (out, x, z) => under(way, out, x, z)
  way.things = (map.things ?? []).map(([w, q, what]) => { const i = round((GATE + w) / STEP), s = list[i], x = s.x - s.fz * q, z = s.z + s.fx * q, { size, high } = THINGS[what]; return { still: true, i, s: i * STEP, at: q, q: () => q, what, size, high, x, z, y: way.ground(x, z, {}).y } })
  way.stands = benches(way)
  way.cross = way.things                                         // for the drivers: that is where they look for what stands in their way
  return way
}
// Benches for those who came to watch: two at the start, two at the goal and one below every place where the run breaks off, on the wall of
// snow beside it. Their front looks at the run.
const BENCH = { long: 13, deep: 3.6 }
function benches(way) {
  const { list, forks, kicks } = way, got = []
  const seek = (i, sides) => {
    for (let off = 0; off < 24; off++) for (const o of sides) {
      const s = list[min(list.length - 1, i + off)], q = o * (s.half + VERGE + 1.6), x = s.x - s.fz * q, z = s.z + s.fx * q, to = [s.fz * o, -s.fx * o]
      const ys = [-1, 0, 1].flatMap(a => [0, 1].map(b => { const { e, y } = lie(way, x - to[1] * a * BENCH.long / 2 - to[0] * b * BENCH.deep, z + to[0] * a * BENCH.long / 2 - to[1] * b * BENCH.deep, {}); return e < VERGE + 0.4 ? NaN : y })), high = max(...ys), low = min(...ys)
      if (!(high - low < 2.6) || got.some(g => hypot(g.x - x, g.z - z) < BENCH.long + 1)) continue
      return got.push({ x, y: high - 0.35, z, turn: Math.atan2(to[0], to[1]) * 180 / PI, down: high - low + 0.8 })
    }
  }
  for (const s of [GATE + 9, way.goal - 13]) for (const o of [-1, 1]) seek(round(s / STEP), [o])
  for (const k of kicks) if (k.ledge && !k.fork) seek(k.i + round(26 / STEP), [1, -1])
  return got
}
// A way of its own beside the run. It leaves it within its width and comes back so, and where both are one each knows on which side the
// other one is (`open`), as the forks of race.js do.
function aside(way, { from, to, out, wide, rise }) {
  const { list } = way, a = round((GATE + from) / STEP), b = round((GATE + to) / STEP), side = sign(out)
  let line = list.slice(a, b + 1).map((s, i) => {
    const t = i / (b - a), away = smooth(min(t, 1 - t) / 0.3), q = mix(side * (s.half - wide - 0.2), out, away)
    return [s.x - s.fz * q, s.y + rise * smooth(t / 0.45) * (1 - smooth((t - 0.62) / 0.3)), s.z + s.fx * q]
  })
  for (let r = 0; r < 60; r++) line = line.map((p, i) => i < 2 || i > line.length - 3 ? p : p.map((v, k) => (line[i - 1][k] + 2 * v + line[i + 1][k]) / 4))
  // In steps of the same length as the run's.
  const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]))
  const n = round(far.at(-1) / STEP) + 1
  const own = Array.from({ length: n }, (_, i) => { const l = i / (n - 1) * far.at(-1); let k = 0; while (k < far.length - 2 && far[k + 1] < l) k++; const t = (l - far[k]) / (far[k + 1] - far[k]); return station(i, ...[0, 1, 2].map(c => mix(line[k][c], line[k + 1][c], t)), wide) })
  // Beside the run it lies as high as the run does there, and only further off as it likes.
  const at = own.map((s, i) => { const m = near(list, s.x, s.z, round(a + (b - a) * i / (n - 1)), 24, {}); s.y = mix(m.y, s.y, smooth((m.q * side - m.half - wide) / 9)); return m })
  looks(own)
  const fork = { list: own, s0: a * STEP, s1: b * STEP, long: (n - 1) * STEP, from: 0, to: n - 1, side }
  for (const [first, by] of [[0, 1], [n - 1, -1]]) for (let i = first; i >= 0 && i < n; i += by) {
    const s = own[i], m = at[i], apart = m.q * side - m.half - wide
    if (apart > 0.8) break
    s.open = -side; for (const k of [-1, 0, 1, 2]) list[m.i + k].open = side
    if (by > 0) fork.from = i; else fork.to = i
  }
  return fork
}

// ---- The land -------------------------------------------------------------------
// The nearest place on a line: how far to the right of it, and what the line is like there. `at`: about where to look; `past`: it is one of its ends.
const NEAR = {}
function near(list, x, z, at, reach, out = NEAR) {
  const last = list.length - 2, far = i => { const s = list[i]; return (s.x - x) ** 2 + (s.z - z) ** 2 }
  let i = max(0, min(last, at)), best = far(i)
  for (let k = at - reach; k <= at + reach; k += 4) if (k >= 0 && k <= last) { const d = far(k); if (d < best) { best = d; i = k } }
  for (let k = max(0, i - 3), to = min(last, i + 3), from = i; k <= to; k++) if (k !== from) { const d = far(k); if (d < best) { best = d; i = k } }
  let a = list[i], t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / STEP
  if (t < 0 && i) { a = list[--i]; t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / STEP }
  out.past = t < 0 || t > 1; t = max(0, min(1, t))
  const b = list[i + 1], dx = x - mix(a.x, b.x, t), dz = z - mix(a.z, b.z, t), q = dx * -mix(a.fz, b.fz, t) + dz * mix(a.fx, b.fx, t)
  out.i = i; out.t = t; out.off = hypot(dx, dz); out.q = q; out.y = mix(a.y, b.y, t); out.half = mix(a.half, b.half, t)
  return out
}
// The run never turns back, so to every z belongs one place on it.
export function level(list, z) {
  let a = 0, b = list.length - 1
  while (b - a > 1) { const m = a + b >> 1; if (list[m].z > z) a = m; else b = m }
  return a + max(0, min(0.9999, (list[a].z - z) / (list[a].z - list[b].z)))
}
// Soft hills and hollows, the same for everybody.
const cell = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export function lumps(x, z) {
  const a = floor(x), b = floor(z), u = x - a, v = z - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v)
  return mix(mix(cell(a, b), cell(a + 1, b), s), mix(cell(a, b + 1), cell(a + 1, b + 1), s), t) * 2 - 1
}
const MAIN = {}, SIDE = {}
// How high the land is without its ramps, anywhere on the mountain. Near the run it lies as the run does; further off as the mountain does.
// `out.e`: metres from the edge of the nearest way, less than 0 on it.
export function lie(way, x, z, out = {}) {
  const { list, forks } = way, k = level(list, z), i = floor(k), m = near(list, x, z, i, 44, MAIN), high = mix(list[i].y, list[i + 1].y, k - i)
  let e = m.off - m.half, sum = 1 - smooth((e - 1.5) / 9), base = sum * m.y
  for (const f of forks) {
    const first = f.list[0].z, last = f.list.at(-1).z
    if (z > first + 40 || z < last - 40) continue
    const o = near(f.list, x, z, floor(level(f.list, z)), 32, SIDE), d = o.off - o.half, w = 1 - smooth((d - 1.5) / 9)
    e = min(e, d); if (!o.past) { sum += w; base += w * o.y }
  }
  base = sum > 1 ? base / sum : base + (1 - sum) * high
  const a = list[m.i], side = m.q < 0 ? a.left : a.right, low = side < 0 ? 1 : 0, off = max(0, e)
  // The verge, the wall the plough has left, the hillside, and the fall behind its crest.
  const wall = mix(1.75 + 0.55 * lumps(x / 13 + 7, z / 13), 0.75, low) * smooth((e - VERGE + 0.4) / 2.6), hill = side * smooth((e - 5) / (CREST - 5)), beyond = max(0, e - CREST)
  out.e = e; out.side = side
  out.y = base + 0.035 * min(off, VERGE) ** 2 + wall + hill - beyond * beyond / (beyond + 30) * 0.95 + 0.22 * lumps(x / 34, z / 34) + smooth((e - 4) / 8) * (1.1 * lumps(x / 21 + 3, z / 21) + 0.35 * lumps(x / 7, z / 7 + 5))
  return out
}
// The land near the run as a net of heights, CELL metres apart, row after row down the mountain: each row only as wide as somebody may get.
function net(way) {
  const { list, forks } = way, top = ceil(list[0].z / CELL) + 2, low = floor(list.at(-1).z / CELL) - 2, first = [], from = [], rows = []
  let n = 0
  for (let r = top; r >= low; r--) {
    const z = r * CELL; let a = 1e9, b = -1e9
    for (const l of [list, ...forks.map(f => f.list)]) {
      if (l !== list && (z > l[0].z + 6 || z < l.at(-1).z - 6)) continue
      const s = l[round(level(l, z))], reach = (s.half + VERGE) / max(0.5, -s.fz) + 9
      a = min(a, s.x - reach); b = max(b, s.x + reach)
    }
    const c = floor(a / CELL), many = ceil(b / CELL) - c + 1
    first.push(c); from.push(n); n += many
    for (let i = 0; i < many; i++) rows.push(lie(way, (c + i) * CELL, z).y)
  }
  return { top, first, from, high: Float32Array.from(rows), n }
}
// Its height somewhere, how it climbs along x and along z, read softly between nine knots; with the ramps on it.
const G = {}
export function ground(way, x, z, out = G) {
  const { top, first, from, high, n } = way.net, u = x / CELL, v = top - z / CELL, c = round(u), r = max(1, min(first.length - 2, round(v))), a = u - c, b = v - r
  const p = [(0.5 - a) ** 2 / 2, 0.75 - a * a, (0.5 + a) ** 2 / 2], q = [(0.5 - b) ** 2 / 2, 0.75 - b * b, (0.5 + b) ** 2 / 2], dp = [a - 0.5, -2 * a, a + 0.5], dq = [b - 0.5, -2 * b, b + 0.5]
  let y = 0, gx = 0, gz = 0
  for (let j = 0; j < 3; j++) {
    const row = r - 1 + j, start = from[row], end = (from[row + 1] ?? n) - 1, k = start + c - 1 - first[row]
    let l = 0, d = 0
    for (let i = 0; i < 3; i++) { const h = high[max(start, min(end, k + i))]; l += p[i] * h; d += dp[i] * h }
    y += q[j] * l; gx += q[j] * d; gz -= dq[j] * l
  }
  out.y = y; out.gx = gx / CELL; out.gz = gz / CELL
  for (const k of way.kicks) {
    const dx = x - k.x, dz = z - k.z, on = dx * k.fx + dz * k.fz, off = -dx * k.fz + dz * k.fx, t = 1 + on / k.long, room = (k.half - abs(off)) / SKIRT
    if (t <= 0 || t > 1 || room <= 0) continue
    // Its lip is its highest place, and there it ends.
    const w = min(1, room), h = k.up * (k.ledge ? t * t * (3 - 2 * t) : t ** 1.7), along = k.up * (k.ledge ? 6 * t * (1 - t) : 1.7 * t ** 0.7) / k.long * w, across = room < 1 ? -sign(off) * h / SKIRT : 0
    out.y += h * w; out.gx += along * k.fx - across * k.fz; out.gz += along * k.fz + across * k.fx
  }
  return out
}
export const SKIRT = 1.2                                         // how wide the sides of a ramp are
export const stream = (o, s) => o.q + o.wave * sin((s - o.s0) / 15)
// For `find` of race.js: how it lies under a sled that is on the way `out` tells of.
function under(way, out, x, z) {
  const { fx, fz } = out, g = ground(way, x, z)
  out.y = g.y; out.slope = g.gx * fx + g.gz * fz; out.lean = g.gx * fz - g.gz * fx; out.ice = 0
  for (const o of way.ices) if (out.s > o.s0 && out.s < o.s1) out.ice = smooth((o.half + 0.35 - abs(out.q - stream(o, out.s))) / 0.7) * smooth(min(out.s - o.s0, o.s1 - out.s) / 4)
  return out
}
