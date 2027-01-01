import { COURSES } from './courses.js'
import { land } from './terrain.js'
import { HIGH } from './arenas.js'
import { benches } from './wayside.js'

// The races through open country: farmland, desert, forest and mountain. Their road is the land itself, laid along the courses of
// courses.js, so there are no rails and no floor far below: whoever leaves the road drives on through grass and corn, slower, and
// where the ground breaks off one flies until there is ground again.
// A race of it counts HIGH metres above the land, as all mini games do: nobody down there is ever in the way of one. Only
// the pictures are let down to where the land lies, see `lowly` in game/race.js.
const { abs, floor, hypot, max, round } = Math
const STEP = 1.5, WHEEL = 0.9, SIDE = 0.6, STEEP = 1.1
// What the shop says of each; the rest is in its course. `ice` is how much less the wheels hold than on a dry road.
const ABOUT = {
  harvest: { stars: 1, par: 119, ice: 0.05, about: 'Wheat, lavender, corn taller than you. The farmer has stopped counting.' },
  pyramid: { stars: 2, par: 90.5, ice: 0.12, about: 'Off the ledge and between the pyramids. The dunes move, so should you.' },
  redleaf: { stars: 3, par: 120.5, ice: 0.08, about: 'Round the lake under the old giants. One of the bends is a cliff.' },
  howlhorn: { stars: 4, par: 77.5, ice: 0.2, about: 'Up the mountain the long way. Down the short way.' }
}
export const WILD = COURSES.map(c => {
  const xs = c.line.map(p => p[0]), zs = c.line.map(p => p[1]), mid = v => round((Math.min(...v) + Math.max(...v)) / 2)
  return { key: c.key, name: c.name, theme: c.theme, wide: c.half, laps: c.laps, wild: true, course: c, at: [mid(xs), HIGH, mid(zs)], ...ABOUT[c.key] }
})

// The line of a race, in the same words as the tracks of race.js have it: a step every STEP metres, the start where the course says.
export function drive(map) {
  const { course: c } = map, n = c.line.length, xs = c.line.map(p => p[0]), zs = c.line.map(p => p[1])
  const on = k => { const i = floor(k), t = k - i, a = (i % n + n) % n, b = (a + 1) % n; return [a, b, t] }
  let long = 0
  for (let i = 0; i < n; i++) { const b = (i + 1) % n; long += hypot(xs[b] - xs[i], zs[b] - zs[i]) }
  const many = round(long / STEP), step = long / many, first = c.start / long * n
  const list = Array.from({ length: many }, (_, i) => {
    const [a, b, t] = on(first + i / many * n), y = HIGH + (abs(c.high[b] - c.high[a]) > 1.5 ? c.high[t < 0.5 ? a : b] : c.high[a] + (c.high[b] - c.high[a]) * t)
    return { i, open: 0, x: xs[a] + (xs[b] - xs[a]) * t, y, z: zs[a] + (zs[b] - zs[a]) * t, half: c.half, rail: false, gap: false, bank: 0, ramp: 0, lean: 0, top: y }
  }), go = i => list[(i % many + many) % many]
  list.forEach((s, i) => { const a = go(i - 1), b = go(i + 1), l = hypot(b.x - a.x, b.z - a.z); s.fx = (b.x - a.x) / l; s.fz = (b.z - a.z) / l })
  list.forEach((s, i) => { const a = go(i - 2), b = go(i + 2); s.bend = (a.fx * b.fz - a.fz * b.fx) / (4 * step) })
  const ys = list.map(s => s.y), size = v => Math.max(...v) - Math.min(...v)
  // Where the ground breaks off, for drivers and for those who watch.
  const edges = c.cliffs.filter(f => f.fall < 5).map(f => ((f.i - first) / n * many % many + many) % many)
  const way = { wild: true, under, verge: c.verge, forks: [], list, step, long, many, jumps: [], map, middle: [map.at[0], (Math.min(...ys) + Math.max(...ys)) / 2, map.at[2]], size: [size(xs), size(zs)], floor: Math.min(...ys) - 1, belts: [], flags: [], floats: [], boosts: [], over: [], cross: [], swings: [], stands: [], roads: list, edges }
  way.stands = benches(way)
  return way
}
// How the land lies under four wheels: how high, how it climbs the way the road goes, and how it leans across.
// At an edge what is beyond it does not count: a kart does not bow before it goes over.
const rise = (back, here, on, far) => { const a = (here - back) / far, b = (on - here) / far; return abs(a - b) > STEEP ? (abs(a) < abs(b) ? a : b) : (a + b) / 2 }
export function under(out, x, z) {
  const { fx, fz } = out, c = land(x, z), f = land(x + fx * WHEEL, z + fz * WHEEL), b = land(x - fx * WHEEL, z - fz * WHEEL), r = land(x - fz * SIDE, z + fx * SIDE), l = land(x + fz * SIDE, z - fx * SIDE)
  out.y = HIGH + max(c, (f + b + r + l) / 4)
  out.slope = rise(b, c, f, WHEEL); out.lean = -rise(l, c, r, SIDE)
  return out
}
