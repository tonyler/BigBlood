import { CatmullRomCurve3, Vector3 } from '../../vendor/three.core.js'
import { Kit } from './kit.js'
import { THEMES, placeOf, seeded } from './arenas.js'

// The tracks of the kart shop. Each is a closed line through a few points, high above the lands
// like the maps of parkour, and the same line serves everybody: the drawing, the wheels, the
// drivers who find their own way, and the small map on the screen.
//
// A map: { key, name, theme, stars, about, par, wide, points, jumps, boosts, open, swings }
//   par     seconds a good driver needs for all laps
//   points  [x, z, height, half the width], x and z from the middle of its place
//   jumps   [where, how long the gap, how high the ramp]; `where` counts in points: 2.5 is halfway from 2 to 3
//   boosts  [where, how far to the right of the middle], stripes that push
//   open    [from, to], where nothing keeps one from falling off
//   swings  [where, how late], balls on ropes that swing across
const { sin, cos, PI, min, max, abs, hypot, floor, ceil, round, sqrt } = Math
export const LAPS = 3, FIRST = 24                              // its places come after those of parkour
export const THICK = 0.6, RAIL = 0.62, EDGE = 0.34             // the road, and how high and wide its rails are

export const MAPS = [
  { key: 'sugar', name: 'Sugar Rush Hour', theme: 'candy', stars: 1, par: 54, wide: 5, about: 'A wide and friendly loop. The traffic is sweet, the dentist is waiting.',
    points: [[-70, 0], [-68, -40], [-40, -66], [0, -56, 1], [38, -68, 2], [70, -44, 2], [70, 0, 1], [44, 22, 1], [32, 56, 2], [-8, 66, 2], [-52, 58, 1], [-70, 30]], boosts: [[2.5, 0], [6, 1.5], [9.4, -1]] },
  { key: 'bedroom', name: 'Bedroom Grand Prix', theme: 'toys', stars: 1, par: 55.5, wide: 4.8, about: 'An eight with a bridge. Someone is going to step on it barefoot.',
    points: [[-52, -34, 0], [0, 0, 0], [44, 34, 0], [74, 30, 1], [80, -2, 3], [66, -34, 5], [36, -34, 7], [0, 0, 8], [-40, 38, 6], [-70, 34, 4], [-82, 2, 2], [-74, -32, 0.4]], boosts: [[0.5, 0], [5.6, 0], [8.2, 1]] },
  { key: 'aisle', name: 'Spill on Aisle 4', theme: 'kitchen', stars: 2, par: 80.5, wide: 4.4, about: 'Down one aisle, up the next. Somebody dropped the olive oil.',
    points: [[-72, 20], [-72, -30], [-64, -66], [-44, -66], [-36, -34], [-36, 18, 1], [-22, 46, 1], [-4, 34, 1], [-2, -20, 1], [6, -58, 2], [28, -66, 2], [40, -40, 2], [40, 6, 1], [58, 26, 1], [74, 48], [56, 72], [10, 70], [-48, 72], [-70, 56]], boosts: [[4.6, 0], [8, 1.2], [11.6, 0], [16.5, -1]], jumps: [[7.7, 9, 0.9]] },
  { key: 'nap', name: 'Neon Nap', theme: 'neon', stars: 2, par: 72, wide: 4.4, about: 'The city never sleeps. The racers do, right before each corner.',
    points: [[0, 70], [-50, 70], [-72, 52], [-70, 18, 1], [-40, 6, 2], [-32, -22, 3], [-58, -40, 4], [-50, -68, 4], [-10, -70, 3], [6, -44, 2], [14, -8, 2], [40, 0, 2], [52, -30, 2], [66, -52, 1], [84, -32, 1], [80, 20], [70, 62], [42, 72]], boosts: [[0.5, 0], [7.5, 0], [10, -1], [14.8, 0]], open: [[14.4, 15.4]] },
  { key: 'volcano', name: 'Mild Concern Volcano', theme: 'lava', stars: 3, par: 67, wide: 4.4, about: 'Experts say it is probably fine. The experts have left.',
    points: [[70, 30], [70, -20], [54, -58, 1], [18, -70, 2], [-4, -44, 3], [-24, -20, 4], [-52, -34, 5], [-76, -16, 5], [-74, 24, 4], [-46, 40, 3], [-22, 22, 3], [6, 8, 3], [24, 30, 2], [6, 58, 1], [22, 78, 0], [58, 70, 0]], boosts: [[2.5, 0], [7.2, 1], [15.5, 0]], jumps: [[0.55, 12, 1.2], [7.6, 10, 1]], open: [[2.6, 3.4], [10.2, 11]] },
  { key: 'arr', name: 'Arrr-1', theme: 'pirate', stars: 3, par: 77.5, wide: 4.4, about: 'All planks, few railings. The pit crew has three legs between them.',
    points: [[-20, 72], [-60, 66], [-78, 38, 1], [-62, 10, 2], [-74, -22, 2], [-62, -58, 2], [-28, -70, 3], [0, -50, 3], [28, -64, 2], [64, -62, 1], [80, -34, 1], [58, -10, 2], [30, -14, 3], [14, 12, 3], [38, 30, 2], [74, 28, 1], [78, 58], [48, 74], [14, 72]], boosts: [[5.6, 0], [9, 1], [17.4, 0]], jumps: [[8.45, 10, 1.1]], open: [[2.5, 4.4], [10.2, 11.5], [14.2, 15]], swings: [[6.5, 0], [12.5, 0.4]] },
  { key: 'cold', name: 'Cold Start', theme: 'frost', stars: 3, par: 71.5, wide: 5.6, ice: 0.42, about: 'Ice all the way round. Steer now, turn later.',
    points: [[0, -72], [44, -72], [76, -54, 1], [78, -16, 2], [50, 4, 3], [44, 36, 4], [66, 58, 3], [44, 78, 2], [6, 66, 2], [-14, 34, 2], [-46, 28, 1], [-58, 58, 1], [-82, 44], [-80, 0], [-56, -26], [-66, -58], [-36, -72]], boosts: [[0.5, 0], [7.8, 0], [12.6, 0]] },
  { key: 'rumble', name: 'Rumble in the Shrubs', theme: 'jungle', stars: 3, par: 76, wide: 4.2, about: 'Up and down through the treetops. The lianas started it.',
    points: [[-74, -10, 2], [-74, -48, 4], [-46, -70, 7], [-10, -60, 4], [4, -30, 1], [34, -26, 3], [44, -58, 7], [72, -64, 8], [82, -28, 5], [68, 6, 1], [76, 42, 3], [52, 70, 6], [20, 56, 3], [12, 26, 0], [-18, 18, 1], [-30, 48, 4], [-54, 66, 4], [-76, 40, 2]], boosts: [[3.2, 0], [8.4, 1], [12.4, 0]], jumps: [[9.4, 9, 0.8]], swings: [[1.5, 0], [13.5, 0.3]] },
  { key: 'giant', name: 'One Giant Lap', theme: 'moon', stars: 4, par: 73, wide: 5, about: 'One small jump for a dog. Seven seconds later: a landing.',
    points: [[-76, 20, 0], [-76, -34, 0], [-52, -66, 1], [-14, -64, 2], [14, -34, 3], [46, -40, 4], [74, -62, 4], [86, -24, 3], [84, 32, 1], [56, 60, 1], [22, 40, 2], [-6, 14, 3], [-32, 26, 2], [-28, 60, 1], [-56, 78, 0], [-76, 56, 0]], boosts: [[0.2, 0], [7.2, 0], [10.3, 0]], jumps: [[0.6, 18, 1], [7.7, 20, 1.2]], open: [[2.4, 3.4], [10.6, 11.4]] },
  { key: 'quiet', name: 'Quiet Please', theme: 'library', stars: 4, par: 100, wide: 4, about: 'Hairpins between the shelves. Engines on whisper, thank you.',
    points: [[-20, -74], [40, -74], [70, -68, 1], [74, -48, 2], [52, -38, 3], [4, -40, 4], [-20, -28, 5], [-8, -12, 5], [40, -12, 4], [70, -4, 4], [70, 18, 4], [40, 24, 5], [-8, 22, 6], [-26, 36, 6], [-10, 50, 5], [44, 50, 4], [66, 62, 3], [48, 78, 2], [-20, 78, 1], [-66, 70, 0], [-80, 34, 0], [-78, -36, 0], [-60, -70, 0]], boosts: [[5, 0], [11.6, 0], [18.5, 0], [20.6, 1]], swings: [[8.4, 0], [15.2, 0.5]] },
  { key: 'tiles', name: 'Tiles and Tribulations', theme: 'roofs', stars: 5, par: 77, wide: 4.2, about: 'From roof to roof to roof. The neighbours have written letters.',
    points: [[78, 10, 1], [76, -34, 2], [54, -66, 3], [10, -66, 3], [-18, -46, 4], [-22, -10, 4], [-46, 4, 5], [-72, -14, 6], [-84, 18, 5], [-68, 52, 3], [-30, 60, 3], [2, 48, 3], [12, 14, 3], [38, 6, 3], [46, 38, 2], [34, 66, 1], [58, 78, 0], [80, 56, 0]], boosts: [[0.1, 0], [2.4, 0], [9.6, 0]], jumps: [[0.5, 12, 1.2], [2.7, 13, 1.2], [9.85, 12, 1.1]], open: [[3.4, 4.6], [6, 7], [8.2, 9.2], [13.5, 14.8]] },
  { key: 'overtime', name: 'Overtime', theme: 'clock', stars: 5, par: 89.5, wide: 4.2, about: 'Inside the great clock. You are late, and so are the pendulums.',
    points: [[-10, 76], [-54, 74, 0], [-78, 50, 1], [-60, 24, 2], [-20, 28, 3], [4, 10, 4], [-18, -12, 5], [-58, -10, 6], [-80, -34, 6], [-60, -64, 5], [-20, -60, 4], [6, -78, 3], [48, -76, 2], [74, -54, 2], [50, -32, 3], [28, -14, 3], [48, 8, 2], [78, 6, 1], [82, 42, 0], [60, 72, 0], [30, 76]], boosts: [[3.4, 0], [6.4, 0], [11.7, 0]], jumps: [[12.1, 10, 1]], open: [[7.2, 8.4], [15.2, 16]], swings: [[4.2, 0], [10.4, 0.35], [18.3, 0.7]] }
]
MAPS.forEach((m, i) => { m.at = placeOf(FIRST + i); m.laps = LAPS })

// ---- The line -------------------------------------------------------------------
const STEP = 1.5, SOFT = 5.5, TIGHT = 11.5
const known = new Map()
export function layOut(map) {
  if (known.has(map)) return known.get(map)
  const [ox, oy, oz] = map.at, { points, wide } = map, n = points.length
  // Drawn through the points in fine steps, then rounded off: no turn is so sharp that a kart cannot take it.
  const curve = new CatmullRomCurve3(points.map(([x, z, y = 0]) => new Vector3(ox + x, oy + y, oz + z)), true, 'centripetal'), fine = 1200
  let line = Array.from({ length: fine }, (_, i) => { const u = curve.getUtoTmapping(i / fine), p = curve.getPoint(u); return [p.x, p.y, p.z, u * n] })
  const passes = round((SOFT / (curve.getLength() / fine)) ** 2 * 2)
  for (let r = 0; r < passes; r++) line = line.map((p, i) => { const a = line[(i + fine - 1) % fine], b = line[(i + 1) % fine]; return [(a[0] + b[0]) / 4 + p[0] / 2, (a[1] + b[1]) / 4 + p[1] / 2, (a[2] + b[2]) / 4 + p[2] / 2, p[3]] })
  // Where it is still too tight it gives way, a little at a time, until the bend is wide enough.
  for (let r = 0, w = 6; r < 1500; r++) {
    const pull = line.map((p, i) => { const a = line[(i + fine - w) % fine], b = line[(i + w) % fine], ux = p[0] - a[0], uz = p[2] - a[2], vx = b[0] - p[0], vz = b[2] - p[2], l = hypot(ux, uz) || 1e-6, m = hypot(vx, vz) || 1e-6; return max(0, min(1, (abs(ux * vz - uz * vx) / (l * m) / ((l + m) / 2) * TIGHT - 1) * 6)) })
    if (!pull.some(p => p > 0.15)) break
    line = line.map((p, i) => { let k = 0; for (let q = -8; q <= 8; q += 4) k = max(k, pull[(i + q + fine) % fine] * (1 - abs(q) / 12)); if (!k) return p; const a = line[(i + fine - 4) % fine], b = line[(i + 4) % fine]; return [p[0] + ((a[0] + b[0]) / 2 - p[0]) * k * 0.5, p[1], p[2] + ((a[2] + b[2]) / 2 - p[2]) * k * 0.5, p[3]] })
  }
  line.push([line[0][0], line[0][1], line[0][2], n])
  const lengths = [0]
  for (let i = 1; i <= fine; i++) lengths.push(lengths[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]))
  const long = lengths[fine], many = round(long / STEP), list = []
  // Where something is that counts in points.
  const spot = w => { w = (w % n + n) % n; let i = 0; while (line[i + 1][3] < w) i++; return (lengths[i] + (lengths[i + 1] - lengths[i]) * (w - line[i][3]) / (line[i + 1][3] - line[i][3])) / long * many }
  for (let i = 0, m = 0; i < many; i++) {
    const l = i / many * long
    while (lengths[m + 1] < l) m++
    const k = (l - lengths[m]) / (lengths[m + 1] - lengths[m]), [x, y, z, at] = line[m].map((v, q) => v + (line[m + 1][q] - v) * k), j = floor(at) % n, f = at - floor(at), w = k => points[(k + n) % n][3] ?? wide
    list.push({ i, x, y, z, half: w(j) + (w(j + 1) - w(j)) * f * f * (3 - 2 * f), rail: true, gap: false, bank: 0, ramp: 0 })
  }
  const go = i => list[(i % many + many) % many], step = long / many
  for (const [from, to] of map.open ?? []) for (let i = ceil(spot(from)); i !== floor(spot(to)) + 1; i = (i + 1) % many) list[i % many].rail = false
  // A ramp grows towards its edge; behind it is nothing for a while.
  const jumps = (map.jumps ?? []).map(([w, gap, up]) => {
    const edge = round(spot(w)), run = 7, wide = round(gap / step)
    for (let i = 0; i <= run; i++) go(edge - run + i).ramp = up * (i / run) ** 2
    for (let i = 1; i < wide; i++) go(edge + i).gap = true
    return { edge, land: (edge + wide) % many, gap, up }
  })
  // Which way it goes, how it climbs and how sharply it turns.
  list.forEach((s, i) => {
    const a = go(i - 1), b = go(i + 1), l = hypot(b.x - a.x, b.z - a.z)
    s.fx = (b.x - a.x) / l; s.fz = (b.z - a.z) / l
  })
  list.forEach((s, i) => { const a = go(i - 1), b = go(i + 1); s.bend = (a.fx * b.fz - a.fz * b.fx) / (2 * step) })     // to the right is more than 0
  // It leans into its turns.
  list.forEach((s, i) => { let sum = 0; for (let q = -5; q <= 5; q++) sum += go(i + q).bend; s.lean = max(-0.13, min(0.13, sum / 11 * 3.2)) })
  // The middle of the road with its ramps; to the right it goes down by `lean` for each metre.
  list.forEach(s => { s.top = s.y + s.ramp })
  const xs = list.map(s => s.x), ys = list.map(s => s.y), zs = list.map(s => s.z), box = [min(...xs), min(...ys), min(...zs), max(...xs), max(...ys), max(...zs)], T = THEMES[map.theme]
  const way = {
    list, step, long, many, jumps, map,
    middle: [ox, (box[1] + box[4]) / 2, oz], size: [box[3] - box[0], box[5] - box[2]], floor: oy - T.deep, belts: [], flags: [], floats: [],
    boosts: (map.boosts ?? []).map(([w, q]) => ({ s: spot(w), q, half: 1.25, long: 4 })),
    swings: (map.swings ?? []).map(([w, late]) => {
      const s = list[round(spot(w)) % many], up = 7, long = 5.7, most = 0.62, fast = sqrt(9.8 / long) * 0.95
      const angle = t => most * sin(t * fast + late * 2 * PI)
      return { i: s.i, f: [s.fx, s.fz], r: [-s.fz, s.fx], at: [s.x, s.top + up, s.z], up, long, ball: 0.85, deck: { w: 2 * (s.half + EDGE - 1.35) }, angle, speed: t => most * fast * cos(t * fast + late * 2 * PI) * long }
    })
  }
  known.set(map, way)
  return way
}
// Where on the track a place is. `from` is where it was a moment ago, in metres along the line:
// it is looked for only near by, so bridges and loops do not mix.
//   s along, q to the right of the middle, y how high the road is there, slope up ahead, gap: no road
export function find(way, x, z, from, out = {}, reach = 5) {
  const { list, many, step } = way, at = round(from / step)
  let best = 1e9, i = 0
  for (let k = -reach; k <= reach; k++) { const s = list[((at + k) % many + many) % many], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < best) { best = d; i = at + k } }
  let a = list[(i % many + many) % many], t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / step
  if (t < 0) { i--; a = list[(i % many + many) % many]; t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / step }
  t = max(0, min(1, t))
  const b = list[((i + 1) % many + many) % many], mix = (u, v) => u + (v - u) * t, fx = mix(a.fx, b.fx), fz = mix(a.fz, b.fz), l = hypot(fx, fz) || 1
  out.fx = fx / l; out.fz = fz / l
  out.q = (x - mix(a.x, b.x)) * -out.fz + (z - mix(a.z, b.z)) * out.fx
  out.s = (i + t) * step; out.i = a.i
  out.half = mix(a.half, b.half); out.lean = mix(a.lean, b.lean); out.bend = mix(a.bend, b.bend)
  out.gap = a.gap || b.gap; out.rail = a.rail && b.rail && !out.gap
  // Off the edge of a ramp there is nothing, not a slope down.
  out.y = mix(a.top, b.top) - out.lean * out.q
  out.slope = (b.top - a.top) / step
  return out
}
// The other way round: a place so far along and to the right.
export function place(way, s, q = 0) {
  const { list, many, step } = way, n = ((s / step) % many + many) % many, i = floor(n), t = n - i, a = list[i % many], b = list[(i + 1) % many], mix = (u, v) => u + (v - u) * t
  const fx = mix(a.fx, b.fx), fz = mix(a.fz, b.fz), l = hypot(fx, fz)
  return { x: mix(a.x, b.x) - fz / l * q, y: mix(a.top, b.top) - mix(a.lean, b.lean) * q, z: mix(a.z, b.z) + fx / l * q, yaw: Math.atan2(fx, -fz), half: mix(a.half, b.half), gap: a.gap || b.gap, rail: a.rail && b.rail, bend: mix(a.bend, b.bend) }
}

// ---- The drawing ----------------------------------------------------------------
//   road and its other shade, two colours of the kerb, rails, what glows on the stripes that push
export const LOOKS = {
  candy: { road: 'a86f86', kerb: ['fff8ea', 'f2688f'], rail: ['fff8ea', 'e8483f'], line: 'ffe9f2', side: 'd98aa8', push: 'neon ffe14a' },
  toys: { road: '5b6570', kerb: ['fff8ea', '3f8fe0'], rail: ['ffc93a', 'e8483f'], line: 'fff8ea', side: 'grain c99a62', push: 'neon ffc93a' },
  kitchen: { road: 'grain c79a62', kerb: ['fff8ea', 'e8584a'], rail: ['metal c0c6ce', 'fff8ea'], line: 'fff3dc', side: 'grain a87a48', push: 'neon ff9a4a' },
  neon: { road: '3d3562', kerb: ['neon ff3fa8 0.2', '3a3358'], rail: ['3a3358', 'neon 4affd8 0.1'], line: 'neon 6a5cff 0.3', side: '1a1630', push: 'neon ffe14a' },
  lava: { road: '5e525c', kerb: ['glow ff8a30', '2c262c'], rail: ['metal 6a6068', 'metal 4a4450'], line: 'c89a7a', side: '2c262c', push: 'neon ffd24a' },
  pirate: { road: 'planks b0824e', kerb: ['fff8ea', 'grain 6b4526'], rail: ['grain 9a6a3c', 'grain 7d5430'], line: 'fff3dc', side: 'grain 7d5430', push: 'neon ffd24a' },
  frost: { road: 'wet a9cdea', kerb: ['fdfdff', 'e2574a'], rail: ['f4f8ff', 'd5e4f6'], line: 'ffffff', side: '8fb4da', push: 'neon ff8a5a' },
  jungle: { road: 'planks 9c7a4c', kerb: ['fff3c8', 'leaf 6aa03c'], rail: ['grain 7a5a34', 'leaf 6aa03c'], line: 'fff3c8', side: 'grain 5f452a', push: 'neon ffd24a' },
  moon: { road: '6d6f86', kerb: ['f4f4fa', 'f5a03a'], rail: ['f4f4fa', 'metal b8bccb'], line: 'f4f4fa', side: 'metal 8a8ea2', push: 'neon 6ad8ff' },
  library: { road: 'cloth 8e3a42', kerb: ['f0dcb0', 'metal d8a840'], rail: ['grain 7a4a2a', 'grain 93603a'], line: 'e8c98a', side: 'grain 5c361f', push: 'neon ffd98a' },
  roofs: { road: 'tiles c4694a', kerb: ['fff8ea', '2b2735'], rail: ['e8a020', '2b2735'], line: 'fff3dc', side: 'brick a5583f', push: 'neon 6affc8' },
  clock: { road: 'metal 8c6a42', kerb: ['f0dcb0', '5a3a24'], rail: ['metal c8923a', 'metal 7a5a34'], line: 'f0dcb0', side: '5a3a24', push: 'neon 6affe0' }
}
export function build(map) {
  const way = layOut(map), k = new Kit(), { list, many, step } = way, L = LOOKS[map.theme], T = THEMES[map.theme], C = T.hits, rnd = seeded('race' + map.key)
  const go = i => list[(i % many + many) % many]
  // A corner of the road: `q` to the right of the middle, `up` above it.
  const at = (s, q, up) => [s.x - s.fz * q, s.top - s.lean * q + up, s.z + s.fx * q]
  const quad = (a, b, q0, u0, q1, u1, colour) => k.face(at(a, q0, u0), at(a, q1, u1), at(b, q1, u1), at(b, q0, u0), colour)
  for (let i = 0; i < many; i++) {
    const a = list[i], b = go(i + 1)
    if (a.gap || b.gap) continue
    const two = floor(i / 2) % 2, h = min(a.half, b.half) > 0 ? null : 0, e = 0.62
    const strip = (qa, ua, qb, ub, colour) => k.face(at(a, qa * a.half + ua[0], ua[1]), at(a, qb * a.half + ub[0], ub[1]), at(b, qb * b.half + ub[0], ub[1]), at(b, qa * b.half + ua[0], ua[1]), colour)
    strip(-1, [e, 0], 1, [-e, 0], L.road)
    strip(-1, [0, 0], -1, [e, 0], L.kerb[two]); strip(1, [-e, 0], 1, [0, 0], L.kerb[two])
    // Rails on both sides, or a bare edge.
    for (const s of [-1, 1]) {
      const wall = (u, v, colour) => s > 0 ? strip(s, u, s, v, colour) : strip(s, [-v[0], v[1]], s, [-u[0], u[1]], colour)
      if (a.rail && b.rail) {
        const c = L.rail[floor(i / 4) % 2]
        wall([0, 0], [0.04, RAIL], c); wall([0.04, RAIL], [EDGE, RAIL], c); wall([EDGE, RAIL], [EDGE, -THICK], L.side)
      } else wall([0, 0], [0, -THICK], L.side)
      // Where rails begin and end.
      for (const [on, off, ends] of [[a, go(i - 1), 1], [b, go(i + 2), -1]]) {
        const open = off.gap || !off.rail || (ends > 0 ? !go(i - 1).rail : false)
        if (a.rail && b.rail && open) { const p = [[0, 0], [EDGE, 0], [EDGE, RAIL], [0.04, RAIL]].map(([q, u]) => at(on, s * (on.half + q), u)); k.face(...(s * ends > 0 ? p : p.reverse()), L.rail[0]) }
      }
    }
    const x = a.rail && b.rail ? EDGE : 0
    strip(1, [x, -THICK], -1, [-x, -THICK], L.side)
    // The cut at a jump: a warning in stripes.
    if (go(i + 2).gap && !b.gap || go(i - 1).gap) {
      const s = go(i - 1).gap ? a : b, o = go(i - 1).gap ? 1 : -1
      for (let n = 0; n < 8; n++) { const q0 = -s.half + s.half * n / 4, q1 = q0 + s.half / 4, p = [at(s, q0, -THICK), at(s, q1, -THICK), at(s, q1, 0), at(s, q0, 0)]; k.face(...(o > 0 ? p : p.reverse()), n % 2 ? 'ffc93a' : '2b2735') }
    }
    if (i % 6 < 2 && !a.ramp && !b.ramp) { const w = 0.07; quad(a, b, -w, 0.012, w, 0.012, L.line) }
    // Up a ramp the road has teeth of light.
    if (a.ramp && b.ramp && i % 2) for (const s of [-1, 1]) k.face(...(p => s > 0 ? p : p)([at(a, s > 0 ? 0 : -1.9, 0.015), at(a, s > 0 ? 1.9 : 0, 0.015), at(b, s > 0 ? 0.6 : -0.6, 0.015), at(b, s > 0 ? 0 : -0.6, 0.015)]), 'ffc93a')
  }
  // The start: a chequered band, places to stand, an arch.
  const s0 = list[0], turn = s => Math.atan2(-s.fx, -s.fz) * 180 / PI
  for (let r = 0; r < 3; r++) for (let n = 0; n < 12; n++) { const q0 = (n / 6 - 1) * (s0.half - 0.62), q1 = ((n + 1) / 6 - 1) * (s0.half - 0.62), p = u => { const w = place(way, u * 0.55 - 0.8), o = list[0]; return q => [w.x - o.fz * q, w.y - o.lean * q + 0.016, w.z + o.fx * q] }, a = p(r), b = p(r + 1); k.face(a(q0), a(q1), b(q1), b(q0), (r + n) % 2 ? 'fff8ea' : '2b2735') }
  for (let n = 0; n < 10; n++) { const g = grid(way, n), a = turn(list[((round(g.s / step)) % many + many) % many]); k.within(g.x, g.y + 0.014, g.z, a, k => { k.box(0, 0, -1.15, 1.7, 0.012, 0.1, L.line, { bevel: 0 }); for (const s of [-1, 1]) k.box(s * 0.8, 0, -0.75, 0.1, 0.012, 0.8, L.line, { bevel: 0 }) }) }
  gate(k, s0, turn(s0), map, T, L)
  // Stripes that push, one arrow behind the other.
  for (const b of way.boosts) for (let n = 0; n < 4; n++) {
    const s = b.s * step - b.long / 2 + n, p = (d, q) => { const w = place(way, s + d, b.q + q); return [w.x, w.y + 0.02, w.z] }
    k.face(p(0, -1.2), p(0.55, 0), p(1.05, 0), p(0.5, -1.2), L.push); k.face(p(0.55, 0), p(0, 1.2), p(0.5, 1.2), p(1.05, 0), L.push)
  }
  // Boards with arrows on the outside of what turns sharply.
  for (let i = 0; i < many; i += 1) {
    const s = list[i], b = abs(s.bend)
    if (b < 1 / 23 || s.gap || i % 5 || !free(way, s, -Math.sign(s.bend) * (s.half + 1.3), 0)) continue
    const o = -Math.sign(s.bend), [x, y, z] = at(s, o * (s.half + 0.75), 0.25)
    k.within(x, y, z, Math.atan2(o * s.fz - s.fx * 0.6, -o * s.fx - s.fz * 0.6) * 180 / PI, k => {
      k.box(0, 0.45, 0, 1.7, 0.95, 0.1, '2b2735', { bevel: 0.04 }); k.box(0, -0.9, -0.06, 0.12, 1.4, 0.1, C.post, { bevel: 0.02 })
      for (const n of [-0.38, 0.38]) for (const u of [-1, 1]) k.box(n, 0.92 + u * 0.16 - 0.09, 0.06, 0.52, 0.18, 0.03, T.stars ? L.push : 'ffc93a', { bevel: 0, roll: u * o * 42 })
    })
  }
  // Legs down to the floor, wherever no other road is below.
  for (let i = 8; i < many - 6; i += 15) {
    const s = list[i]
    if (s.gap || list.some(o => abs(o.i - i) > 8 && abs(o.i - i) < many - 8 && o.y < s.y - 1 && hypot(o.x - s.x, o.z - s.z) < o.half + 2.4)) continue
    const down = s.y - way.floor, a = turn(s)
    k.within(s.x, s.y - THICK, s.z, a, k => { k.box(0, -0.5, 0, s.half * 1.5, 0.5, 0.7, C.post, { bevel: 0.06 }).box(0, -1.1, 0, s.half * 0.9, 0.62, 0.6, C.post, { bevel: 0.06 }); k.drum(0, -down, 0, 0.62, down - 1.1, C.post, { sides: 12, top: 0.72, bevel: 0 }); k.drum(0, -2.6, 0, 0.8, 0.3, C.hub, { sides: 12, bevel: 0.05 }) })
  }
  // Everything the parkour maps have standing around, and more of it.
  const [ox, , oz] = way.middle, put = []
  for (const [n, r, draw] of T.props) for (let i = 0, tries = 0; i < n * 1.8 && tries < n * 80; tries++) {
    const big = r > 30, a = rnd() * 2 * PI, x = big ? ox + sin(a) * 125 : ox + (rnd() - 0.5) * 210, z = big ? oz + cos(a) * 125 : oz + (rnd() - 0.5) * 210
    let l = list[0], d = 1e9
    for (const s of list) { const e = hypot(s.x - x, s.z - z); if (e < d) { d = e; l = s } }
    if (!big && d < l.half + r + 2.2 || put.some(p => hypot(p[0] - x, p[1] - z) < (p[2] + r) * (big ? 1 : 0.7))) continue
    put.push([x, z, r]); i++
    const base = l.y - 0.5
    k.within(x, base, z, 0, k => draw(k, rnd, base - way.floor))
  }
  return k
}
// Whether nothing else of the track passes there.
const free = (way, s, q, up) => { const x = s.x - s.fz * q, z = s.z + s.fx * q; return way.list.every(o => hypot(o.x - x, o.z - z) > o.half + 0.3 || abs(o.y - s.y) > 5) }
// Two by two behind the line, the first one ahead.
export function grid(way, n) { const s = -3.2 - n * 2.6, q = n % 2 ? 1.7 : -1.7; return { ...place(way, s, q), s, q } }

function gate(k, s, turn, map, T, L) {
  const w = s.half + EDGE + 0.45, high = 5
  k.within(s.x, s.y, s.z, turn, k => {
    for (const q of [-1, 1]) { for (let i = 0; i < 10; i++) k.box(q * w, -1.4 + i * 0.68, 0, 0.5, 0.68, 0.5, i % 2 ? 'fff8ea' : '2b2735', { bevel: 0.03 }); k.ball(q * w, high + 0.75, 0, 0.36, T.hits.hub, { sides: 14 }) }
    k.box(0, high - 0.9, 0, w * 2 + 0.6, 1.25, 0.42, '2b2735', { bevel: 0.06 })
    for (const a of [0, 180]) k.within(0, high - 0.275, 0, a, k => k.sign(0, 0, 0.27, w * 2 - 0.4, 0.92, map.name, { paper: '#' + (T.stars ? '2a2440' : 'fff3dc'), ink: T.stars ? '#ffe14a' : '#2e1e1a', font: 'round' }))
    // Five lamps that count.
    for (let i = 0; i < 5; i++) k.drum((i - 2) * 0.8, high - 1.22, 0, 0.2, 0.3, '2b2735', { sides: 12 }).ball((i - 2) * 0.8, high - 1.22, 0, 0.15, 'glow ffc93a', { sides: 10 })
  })
}
