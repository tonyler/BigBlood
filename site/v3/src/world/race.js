import { CatmullRomCurve3, Vector3 } from '../../vendor/three.core.js'
import { Kit } from './kit.js'
import { THEMES, placeOf, seeded } from './arenas.js'
import { ARCHES, STAND, crossing, stand } from './raceway.js'
import { WILD, drive } from './wild.js'
import { wayside } from './wayside.js'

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
//   cross   [where, how late], somebody who wants to get to the other side, see raceway.js
//   over    [from, to], where the road runs through a tunnel or under arches
//   forks   { from, to, via, wide, jump, boosts }, a way of its own that leaves the road and comes back:
//           via like `points`; jump [how far along it, 0 to 1, gap, up]; boosts [how far along it, to the right]
const { sin, cos, PI, min, max, abs, hypot, floor, ceil, round, sqrt } = Math
export const LAPS = 3, FIRST = 24                              // its places come after those of parkour
export const THICK = 0.6, RAIL = 0.62, EDGE = 0.34             // the road, and how high and wide its rails are

export const MAPS = [
  { key: 'sugar', name: 'Sugar Rush Hour', theme: 'candy', stars: 1, par: 54, wide: 5, about: 'A wide and friendly loop. The traffic is sweet, the dentist is waiting.',
    points: [[-70, 0], [-68, -40], [-40, -66], [0, -56, 1], [38, -68, 2], [70, -44, 2], [70, 0, 1], [44, 22, 1], [32, 56, 2], [-8, 66, 2], [-52, 58, 1], [-70, 30]], boosts: [[2.5, 0], [6, 1.5], [9.4, -1]],
    cross: [[9.5, 0]], over: [[4.2, 5]], forks: [{ from: 5, to: 7.6, via: [[52, -20, 2], [44, 4, 1.6]], boosts: [[0.3, 0], [0.62, 0]] }] },
  { key: 'bedroom', name: 'Bedroom Grand Prix', theme: 'toys', stars: 1, par: 55.5, wide: 4.8, about: 'An eight with a bridge. Someone is going to step on it barefoot.',
    points: [[-52, -34, 0], [0, 0, 0], [44, 34, 0], [74, 30, 1], [80, -2, 3], [66, -34, 5], [36, -34, 7], [0, 0, 8], [-40, 38, 6], [-70, 34, 4], [-82, 2, 2], [-74, -32, 0.4]], boosts: [[0.5, 0], [5.6, 0], [8.2, 1]],
    cross: [[10.2, 0], [4.2, 0.5]], over: [[1.5, 2.3]], forks: [{ from: 7.8, to: 11.7, via: [[-54, 18, 3.6], [-59, -10, 2]], boosts: [[0.35, 0], [0.62, 0]] }] },
  { key: 'aisle', name: 'Spill on Aisle 4', theme: 'kitchen', stars: 2, par: 80.5, wide: 4.4, about: 'Down one aisle, up the next. Somebody dropped the olive oil.',
    points: [[-72, 20], [-72, -30], [-64, -66], [-44, -66], [-36, -34], [-36, 18, 1], [-22, 46, 1], [-4, 34, 1], [-2, -20, 1], [6, -58, 2], [28, -66, 2], [40, -40, 2], [40, 6, 1], [58, 26, 1], [74, 48], [56, 72], [10, 70], [-48, 72], [-70, 56]], boosts: [[4.6, 0], [8, 1.2], [11.6, 0], [16.5, -1]], jumps: [[7.7, 9, 0.9]],
    cross: [[1, 0], [11.4, 0.4], [16.3, 0.7]], over: [[3.5, 4.4]], forks: [{ from: 12.4, to: 15.7, via: [[45, 30, 1], [40, 50, 0.6]] }] },
  { key: 'nap', name: 'Neon Nap', theme: 'neon', stars: 2, par: 72, wide: 4.4, about: 'The city never sleeps. The racers do, right before each corner.',
    points: [[0, 70], [-50, 70], [-72, 52], [-70, 18, 1], [-40, 6, 2], [-32, -22, 3], [-58, -40, 4], [-50, -68, 4], [-10, -70, 3], [6, -44, 2], [14, -8, 2], [40, 0, 2], [52, -30, 2], [66, -52, 1], [84, -32, 1], [80, 20], [70, 62], [42, 72]], boosts: [[0.5, 0], [7.5, 0], [10, -1], [14.8, 0]], open: [[14.4, 15.4]],
    cross: [[1.3, 0], [8.6, 0.5]], over: [[6.8, 7.9]], forks: [{ from: 2.6, to: 6.7, via: [[-72, -2, 2.2], [-73, -30, 3.4]], jump: [0.45, 9, 0.9] }] },
  { key: 'volcano', name: 'Mild Concern Volcano', theme: 'lava', stars: 3, par: 67, wide: 4.4, about: 'Experts say it is probably fine. The experts have left.',
    points: [[70, 30], [70, -20], [54, -58, 1], [18, -70, 2], [-4, -44, 3], [-24, -20, 4], [-52, -34, 5], [-76, -16, 5], [-74, 24, 4], [-46, 40, 3], [-22, 22, 3], [6, 8, 3], [24, 30, 2], [6, 58, 1], [22, 78, 0], [58, 70, 0]], boosts: [[2.5, 0], [7.2, 1], [15.5, 0]], jumps: [[0.55, 12, 1.2], [7.6, 10, 1]], open: [[2.6, 3.4], [10.2, 11]],
    cross: [[4.1, 0], [13.2, 0.5]], over: [[8.9, 9.9]], forks: [{ from: 5.3, to: 8.9, via: [[-46, -10, 4.4], [-55, 10, 4]], jump: [0.5, 9, 0.9] }] },
  { key: 'arr', name: 'Arrr-1', theme: 'pirate', stars: 3, par: 77.5, wide: 4.4, about: 'All planks, few railings. The pit crew has three legs between them.',
    points: [[-20, 72], [-60, 66], [-78, 38, 1], [-62, 10, 2], [-74, -22, 2], [-62, -58, 2], [-28, -70, 3], [0, -50, 3], [28, -64, 2], [64, -62, 1], [80, -34, 1], [58, -10, 2], [30, -14, 3], [14, 12, 3], [38, 30, 2], [74, 28, 1], [78, 58], [48, 74], [14, 72]], boosts: [[5.6, 0], [9, 1], [17.4, 0]], jumps: [[8.45, 10, 1.1]], open: [[2.5, 4.4], [10.2, 11.5], [14.2, 15]], swings: [[6.5, 0], [12.5, 0.4]],
    cross: [[7.7, 0], [16.4, 0.3]], over: [[5.1, 6.2]], forks: [{ from: 2, to: 4.2, via: [[-74, 7, 2.4], [-73, -10, 2.4]], jump: [0.5, 9, 1], boosts: [[0.24, 0]] }] },
  { key: 'cold', name: 'Cold Start', theme: 'frost', stars: 3, par: 71.5, wide: 5.6, ice: 0.42, about: 'Ice all the way round. Steer now, turn later.',
    points: [[0, -72], [44, -72], [76, -54, 1], [78, -16, 2], [50, 4, 3], [44, 36, 4], [66, 58, 3], [44, 78, 2], [6, 66, 2], [-14, 34, 2], [-46, 28, 1], [-58, 58, 1], [-82, 44], [-80, 0], [-56, -26], [-66, -58], [-36, -72]], boosts: [[0.5, 0], [7.8, 0], [12.6, 0]],
    cross: [[8.2, 0], [13.2, 0.5]], over: [[0.8, 1.7]], forks: [{ from: 2.4, to: 6.4, via: [[78, 4, 2.8], [78, 34, 3.2]], wide: 3 }] },
  { key: 'rumble', name: 'Rumble in the Shrubs', theme: 'jungle', stars: 3, par: 76, wide: 4.2, about: 'Up and down through the treetops. The lianas started it.',
    points: [[-74, -10, 2], [-74, -48, 4], [-46, -70, 7], [-10, -60, 4], [4, -30, 1], [34, -26, 3], [44, -58, 7], [72, -64, 8], [82, -28, 5], [68, 6, 1], [76, 42, 3], [52, 70, 6], [20, 56, 3], [12, 26, 0], [-18, 18, 1], [-30, 48, 4], [-54, 66, 4], [-76, 40, 2]], boosts: [[3.2, 0], [8.4, 1], [12.4, 0]], jumps: [[9.4, 9, 0.8]], swings: [[1.5, 0], [13.5, 0.3]],
    cross: [[6.4, 0], [17.5, 0.4]], over: [[10.3, 11.4]], forks: [{ from: 14.9, to: 17.9, via: [[-45, 53, 5], [-62, 23, 4]] }] },
  { key: 'giant', name: 'One Giant Lap', theme: 'moon', stars: 4, par: 73, wide: 5, about: 'One small jump for a dog. Seven seconds later: a landing.',
    points: [[-76, 20, 0], [-76, -34, 0], [-52, -66, 1], [-14, -64, 2], [14, -34, 3], [46, -40, 4], [74, -62, 4], [86, -24, 3], [84, 32, 1], [56, 60, 1], [22, 40, 2], [-6, 14, 3], [-32, 26, 2], [-28, 60, 1], [-56, 78, 0], [-76, 56, 0]], boosts: [[0.2, 0], [7.2, 0], [10.3, 0]], jumps: [[0.6, 18, 1], [7.7, 20, 1.2]], open: [[2.4, 3.4], [10.6, 11.4]],
    cross: [[4.6, 0], [9.7, 0.5]], over: [[5.3, 6.5]], forks: [{ from: 11.9, to: 15.9, via: [[-46, 37, 1.6], [-52, 46, 1]], jump: [0.5, 14, 1] }] },
  { key: 'quiet', name: 'Quiet Please', theme: 'library', stars: 4, par: 100, wide: 4, about: 'Hairpins between the shelves. Engines on whisper, thank you.',
    points: [[-20, -74], [40, -74], [70, -68, 1], [74, -48, 2], [52, -38, 3], [4, -40, 4], [-20, -28, 5], [-8, -12, 5], [40, -12, 4], [70, -4, 4], [70, 18, 4], [40, 24, 5], [-8, 22, 6], [-26, 36, 6], [-10, 50, 5], [44, 50, 4], [66, 62, 3], [48, 78, 2], [-20, 78, 1], [-66, 70, 0], [-80, 34, 0], [-78, -36, 0], [-60, -70, 0]], boosts: [[5, 0], [11.6, 0], [18.5, 0], [20.6, 1]], swings: [[8.4, 0], [15.2, 0.5]],
    cross: [[2.6, 0.3], [11.3, 0], [20.3, 0.2]], over: [[3.4, 4.7], [21.1, 21.9]], forks: [{ from: 14.35, to: 17.5, via: [[30, 53, 4.4], [39, 64, 3.6], [30, 75, 2.8]], wide: 2.4 }] },
  { key: 'tiles', name: 'Tiles and Tribulations', theme: 'roofs', stars: 5, par: 77, wide: 4.2, about: 'From roof to roof to roof. The neighbours have written letters.',
    points: [[78, 10, 1], [76, -34, 2], [54, -66, 3], [10, -66, 3], [-18, -46, 4], [-22, -10, 4], [-46, 4, 5], [-72, -14, 6], [-84, 18, 5], [-68, 52, 3], [-30, 60, 3], [2, 48, 3], [12, 14, 3], [38, 6, 3], [46, 38, 2], [34, 66, 1], [58, 78, 0], [80, 56, 0]], boosts: [[0.1, 0], [2.4, 0], [9.6, 0]], jumps: [[0.5, 12, 1.2], [2.7, 13, 1.2], [9.85, 12, 1.1]], open: [[3.4, 4.6], [6, 7], [8.2, 9.2], [13.5, 14.8]],
    cross: [[12.2, 0], [16.6, 0.5]], over: [[11, 12]], forks: [{ from: 5.8, to: 9, via: [[-61, 17, 4.8], [-65, 39, 4]], jump: [0.5, 9, 1] }] },
  { key: 'overtime', name: 'Overtime', theme: 'clock', stars: 5, par: 89.5, wide: 4.2, about: 'Inside the great clock. You are late, and so are the pendulums.',
    points: [[-10, 76], [-54, 74, 0], [-78, 50, 1], [-60, 24, 2], [-20, 28, 3], [4, 10, 4], [-18, -12, 5], [-58, -10, 6], [-80, -34, 6], [-60, -64, 5], [-20, -60, 4], [6, -78, 3], [48, -76, 2], [74, -54, 2], [50, -32, 3], [28, -14, 3], [48, 8, 2], [78, 6, 1], [82, 42, 0], [60, 72, 0], [30, 76]], boosts: [[3.4, 0], [6.4, 0], [11.7, 0]], jumps: [[12.1, 10, 1]], open: [[7.2, 8.4], [15.2, 16]], swings: [[4.2, 0], [10.4, 0.35], [18.3, 0.7]],
    cross: [[2.6, 0], [19.5, 0.5]], over: [[1.1, 2], [9.2, 9.9]], forks: [{ from: 12.8, to: 17.5, via: [[77, -38, 2.2], [80, -17, 1.6]], jump: [0.5, 10, 1] }] },
  { key: 'bump', name: 'Speed Bump Ahead', theme: 'burbs', stars: 2, par: 91, wide: 4.8, about: 'A quiet street, until now. The lawn mowers have opinions.',
    points: [[-30, 80], [-70, 74], [-86, 40], [-84, -6], [-80, -50, 1], [-54, -76, 2], [-22, -70, 3], [-14, -38, 3], [-40, -20, 2], [-54, 6, 1], [-32, 28, 1], [10, 26, 1], [50, 28, 3], [80, 8, 5], [80, -36, 6], [50, -64, 7], [18, -54, 7], [12, -18, 7], [14, 24, 6.5], [6, 62, 3]], boosts: [[2.5, 0], [11.3, 0], [17.4, 0]],
    cross: [[3.6, 0], [8.4, 0.5], [16.4, 0.2]], over: [[1.8, 3], [9.5, 10.5]], forks: [{ from: 12.4, to: 16, via: [[60, -7, 5.6], [52, -32, 6.8]], boosts: [[0.5, 0]] }] },
  { key: 'sand', name: 'Sand Trap', theme: 'dunes', stars: 3, par: 90, wide: 4.6, about: 'Up a dune, down a dune. The tumbleweed has right of way.',
    points: [[-84, 30], [-84, -16, 1], [-68, -58, 4], [-30, -74, 1], [6, -66, 4], [40, -76, 1], [78, -62, 3], [84, -24, 5], [56, -10, 3], [26, -26, 1], [-8, -22, 3], [-22, 8, 5], [6, 26, 3], [44, 20, 1], [78, 30, 2], [80, 66, 4], [46, 80, 1], [8, 66, 3], [-30, 80], [-68, 70]], boosts: [[0.6, 0], [3.4, 0], [13.2, 0], [16.3, 1]], jumps: [[17.4, 10, 0.9]],
    cross: [[1.5, 0], [9.6, 0.4], [14.3, 0.7]], over: [[2.4, 3.4], [12.2, 13]], forks: [{ from: 5, to: 8.5, via: [[55, -50, 3.4], [63, -29, 5.4]] }] },
  { key: 'dock', name: 'Dock Around the Clock', theme: 'harbour', stars: 4, par: 101.5, wide: 4.3, about: 'Between the containers and over the pier. Anything that falls off is a seagull\'s.',
    points: [[80, 20], [82, -24], [70, -64, 1], [34, -78, 2], [20, -46, 3], [46, -26, 4], [42, 8, 5], [8, 10, 5], [-6, -24, 4], [-14, -64, 3], [-50, -78, 2], [-82, -58, 1], [-74, -24, 1], [-42, -14, 2], [-38, 20, 3], [-72, 34, 2], [-84, 64, 1], [-52, 82], [-16, 64, 1], [-6, 40, 2], [24, 38, 2], [36, 66, 1], [66, 74]], boosts: [[0.6, 0], [8.2, 0], [22.4, 0]], jumps: [[8.5, 10, 1]], open: [[4.4, 5.6], [15.2, 16.4]], swings: [[6.5, 0], [19.6, 0.4]],
    cross: [[2.5, 0.2], [12.4, 0]], over: [[0.8, 1.7], [9.2, 9.9]], forks: [{ from: 9.6, to: 13.6, via: [[-48, -53, 2], [-46, -33, 2]], wide: 2.4 }, { from: 17.2, to: 21.9, via: [[-22, 83, 0.6], [8, 86, 0.8], [38, 84, 0.6]], jump: [0.5, 14, 1.2], boosts: [[0.36, 0]] }] },
  { key: 'allnight', name: 'The All-Nighter', theme: 'neon', stars: 5, par: 111.5, wide: 4.4, about: 'Twice around the tower, once through it, and down. Breakfast is at the finish.',
    points: [[0, 84], [-50, 78], [-82, 46, 1], [-84, 0, 2], [-76, -48, 3], [-40, -78, 4], [8, -82, 5], [54, -72, 6], [82, -36, 7], [78, 8, 8], [52, 38, 9], [10, 46, 10], [-32, 36, 11], [-50, 0, 12], [-30, -36, 13], [12, -40, 13], [34, -14, 12], [22, 10, 10], [4, 20, 8.5], [4, 44, 6], [28, 62, 4], [60, 64, 2.5], [74, 78, 1], [50, 90]], boosts: [[2.4, 0], [6.5, 0], [11.4, 0], [19.6, 0]], jumps: [[9.5, 12, 1.2], [14.4, 11, 1]], open: [[12, 13.4], [17.2, 18.5]],
    cross: [[1.4, 0], [5.3, 0.4], [8.4, 0.8]], over: [[2.6, 3.7], [6.8, 7.7], [10.4, 11.2]], forks: [{ from: 12.5, to: 16, via: [[-30, -2, 12.8], [-1, -15, 13]], jump: [0.5, 9, 0.9], wide: 2.4 }] }
]
MAPS.forEach((m, i) => { m.at = placeOf(i < 12 ? FIRST + i : 38 + i); m.laps = LAPS })
MAPS.sort((a, b) => a.stars - b.stars)                       // each keeps its place
// Before them all, those that go through open country.
MAPS.unshift(...WILD)

// ---- The line -------------------------------------------------------------------
const STEP = 1.5, SOFT = 5.5, TIGHT = 11.5
// The same road for all who hold on to it. When nobody does any more, its memory is free again.
const known = new Map()
export function layOut(map) {
  const there = known.get(map)?.deref()
  if (there) return there
  if (map.wild) { const way = drive(map); known.set(map, new WeakRef(way)); return way }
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
    list.push({ i, open: 0, x, y, z, half: w(j) + (w(j + 1) - w(j)) * f * f * (3 - 2 * f), rail: true, gap: false, bank: 0, ramp: 0 })
  }
  const go = i => list[(i % many + many) % many], step = long / many
  for (const [from, to] of map.open ?? []) for (let i = ceil(spot(from)); i !== floor(spot(to)) + 1; i = (i + 1) % many) list[i % many].rail = false
  // A ramp grows towards its edge; behind it is nothing for a while.
  const ramp = (go, edge, gap, up) => {
    const run = 7, wide = round(gap / step)
    for (let i = 0; i <= run; i++) go(edge - run + i).ramp = up * (i / run) ** 2
    for (let i = 1; i < wide; i++) go(edge + i).gap = true
    return edge + wide
  }
  const jumps = (map.jumps ?? []).map(([w, gap, up]) => { const edge = round(spot(w)); return { edge, land: ramp(go, edge, gap, up) % many, gap, up } })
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
  const boosts = (map.boosts ?? []).map(([w, q]) => ({ s: spot(w), q, half: 1.25, long: 4, fork: null }))
  const way = {
    forks: [], list, step, long, many, jumps, map,
    middle: [ox, (box[1] + box[4]) / 2, oz], size: [box[3] - box[0], box[5] - box[2]], floor: oy - T.deep, belts: [], flags: [], floats: [],
    boosts, over: (map.over ?? []).map(([a, b]) => [ceil(spot(a)), floor(spot(b))]),
    cross: (map.cross ?? []).map(([w, late]) => { const s = list[round(spot(w)) % many]; return crossing(map.theme, s, late) }),
    swings: (map.swings ?? []).map(([w, late]) => {
      const s = list[round(spot(w)) % many], up = 7, long = 5.7, most = 0.62, fast = sqrt(9.8 / long) * 0.95
      const angle = t => most * sin(t * fast + late * 2 * PI)
      return { i: s.i, f: [s.fx, s.fz], r: [-s.fz, s.fx], at: [s.x, s.top + up, s.z], up, long, ball: 0.85, deck: { w: 2 * (s.half + EDGE - 1.35) }, angle, speed: t => most * fast * cos(t * fast + late * 2 * PI) * long }
    })
  }
  for (const f of map.forks ?? []) { const fork = branch(way, f, spot(f.from), spot(f.to), ramp); way.forks.push(fork); for (const [k, q] of f.boosts ?? []) boosts.push({ s: k * (fork.list.length - 1), q, half: 1.25, long: 4, fork }) }
  way.roads = [...list, ...way.forks.flatMap(f => f.list)]
  // Where people can stand and watch: beside the start, on whichever side there is room.
  way.stands = [-1, 1].flatMap(side => [-7, 9].flatMap(d => {
    const p = place(way, d), out = p.half + EDGE + 1.1, q = side * out, b = place(way, d, q), fx = sin(p.yaw), fz = -cos(p.yaw), at = (l, o) => [p.x - fz * side * (out + o) + fx * l, p.z + fx * side * (out + o) + fz * l]
    const room = [-1, -0.5, 0, 0.5, 1].every(l => [0, 0.5, 1].every(o => { const [x, z] = at(l * STAND.long / 2, o * STAND.deep - 0.4); return way.roads.every(r => hypot(r.x - x, r.z - z) > r.half + EDGE + 0.25 || r.y < b.y - 5) }))
    return room ? [{ x: b.x, y: p.y + 0.1, z: b.z, turn: Math.atan2(fz * side, -fx * side) * 180 / PI }] : []
  })).slice(0, 2)
  known.set(map, new WeakRef(way))
  return way
}
// A way that leaves the road and comes back to it. Where both still are one, it lies on the road exactly; there
// each knows on which side the other one is (`open`), and nothing keeps a kart from changing over.
function branch(way, f, a, b, ramp) {
  const { list, step, map } = way, [ox, oy, oz] = map.at, s0 = a * step, s1 = b * step, wide = f.wide ?? 2.7, via = f.via.map(([x, z, y = 0]) => new Vector3(ox + x, oy + y, oz + z)), LEAD = 6
  // Which side of the road it leaves on, and which it comes back on: seen from the piece of road closest by.
  const side = v => { let o = null, least = Infinity; for (let i = round(a); i <= (b > a ? b : b + list.length); i++) { const s = list[i % list.length], d = hypot(v.x - s.x, v.z - s.z); if (d < least) { least = d; o = s } } return Math.sign((v.z - o.z) * o.fx - (v.x - o.x) * o.fz) || 1 }
  const out = side(via[0]), back = side(via.at(-1))
  const on = (s, side) => { const p = place(way, s, side * (place(way, s).half - wide - 0.15)); return new Vector3(p.x, p.y, p.z) }
  const curve = new CatmullRomCurve3([on(s0, out), on(s0 + LEAD, out), ...via, on(s1 - LEAD, back), on(s1, back)], false, 'centripetal'), long = curve.getLength()
  let line = curve.getSpacedPoints(round(long / step))
  for (let r = 0; r < 24; r++) line = line.map((p, i) => i < 3 || i > line.length - 4 ? p : p.clone().multiplyScalar(2).add(line[i - 1]).add(line[i + 1]).divideScalar(4))
  const n = line.length, own = line.map((p, i) => ({ i, x: p.x, y: p.y, z: p.z, half: wide, rail: true, gap: false, bank: 0, ramp: 0, open: 0, shown: true })), go = i => own[max(0, min(n - 1, i))]
  const fork = { list: own, s0, s1, long: (n - 1) * step, from: 0, to: n - 1 }
  own.forEach((s, i) => { const a = go(i - 1), b = go(i + 1), l = hypot(b.x - a.x, b.z - a.z); s.fx = (b.x - a.x) / l; s.fz = (b.z - a.z) / l })
  own.forEach((s, i) => { const a = go(i - 1), b = go(i + 1); s.bend = (a.fx * b.fz - a.fz * b.fx) / ((min(n - 1, i + 1) - max(0, i - 1)) * step) })
  own.forEach((s, i) => { let sum = 0; for (let q = -5; q <= 5; q++) sum += go(i + q).bend; s.lean = max(-0.13, min(0.13, sum / 11 * 3.2)) })
  if (f.jump) { const [k, gap, up] = f.jump; ramp(go, round(k * (n - 1)), gap, up) }
  // At both ends: how it lies on the road, and from where on it is by itself.
  for (const [first, by, s, side] of [[0, 1, s0, out], [n - 1, -1, s1, back]]) {
    const at = { s }, soft = 9; let i = first, last = null
    for (; i >= 0 && i < n; i += by) {
      const o = own[i]; find(way, o.x, o.z, at.s, at)
      const q = at.q * side
      if (q > at.half + wide + 0.2) break
      o.y = at.y; o.lean = at.lean; last = i
      o.shown = q + wide > at.half - 0.05
      if (o.shown && q - wide < at.half + 0.1) { o.open = -side; for (const k of [0, 1]) list[(at.i + k) % list.length].open = side }
    }
    if (by > 0) fork.from = last; else fork.to = last
    const l = own[last], lift = l.y - line[last].y
    for (let k = 1; k <= soft; k++) { const o = go(last + by * k), w = 1 - k / (soft + 1), m = w * w * (3 - 2 * w); o.y += lift * m; o.lean += (l.lean - o.lean) * m }
  }
  own.forEach(s => { s.top = s.y + s.ramp; s.lift = s.open || s.i <= fork.from || s.i >= fork.to ? 0.013 : 0 })
  return fork
}
// Where `s`, counted along the road, is on a fork: how many steps from its beginning, and how many rounds before.
const along = (way, s, f) => { const base = round((s - (f.s0 + f.s1) / 2) / way.long) * way.long; return [(s - base - f.s0) / (f.s1 - f.s0) * (f.list.length - 1), base] }
// Where on the track a place is. `from` is where it was a moment ago, in metres along the line:
// it is looked for only near by, so bridges and loops do not mix.
//   s along, q to the right of the middle, y how high the road is there, slope up ahead, gap: no road
//   open: on which side a fork begins or ends, 0 for none; `fork`: look there and not on the road, `s` still counts along the road
export function find(way, x, z, from, out = {}, reach = 5, fork = null) {
  if (fork) return seek(way, x, z, from, out, reach, fork)
  const { list, many, step } = way, at = round(from / step)
  let best = 1e9, i = 0
  for (let k = -reach; k <= reach; k++) { const s = list[((at + k) % many + many) % many], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < best) { best = d; i = at + k } }
  let a = list[(i % many + many) % many], t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / step
  if (t < 0) { i--; a = list[(i % many + many) % many]; t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / step }
  t = max(0, min(1, t))
  tells(out, x, z, a, list[((i + 1) % many + many) % many], t, step, (i + t) * step, best)
  return way.under ? way.under(out, x, z) : out
}
function seek(way, x, z, from, out, reach, fork) {
  const { list } = fork, n = list.length, [near, base] = along(way, from, fork), at = round(near)
  let best = 1e9, i = 0
  for (let k = max(0, at - reach); k <= min(n - 1, max(0, at) + reach); k++) { const s = list[k], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < best) { best = d; i = k } }
  let a = list[i], t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / way.step
  if (i && (t < 0 || i === n - 1)) { a = list[--i]; t = ((x - a.x) * a.fx + (z - a.z) * a.fz) / way.step }
  t = max(0, min(1, t))
  tells(out, x, z, a, list[i + 1], t, way.step, base + fork.s0 + (i + t) / (n - 1) * (fork.s1 - fork.s0), best)
  return way.under ? way.under(out, x, z) : out
}
function tells(out, x, z, a, b, t, step, s, best) {
  const mix = (u, v) => u + (v - u) * t, fx = mix(a.fx, b.fx), fz = mix(a.fz, b.fz), l = hypot(fx, fz) || 1
  out.fx = fx / l; out.fz = fz / l
  out.q = (x - mix(a.x, b.x)) * -out.fz + (z - mix(a.z, b.z)) * out.fx
  out.s = s; out.i = a.i; out.off = sqrt(best); out.open = a.open || b.open || 0
  out.half = mix(a.half, b.half); out.lean = mix(a.lean, b.lean); out.bend = mix(a.bend, b.bend)
  out.gap = a.gap || b.gap; out.rail = a.rail && b.rail && !out.gap
  // Off the edge of a ramp there is nothing, not a slope down.
  out.y = mix(a.top, b.top) - out.lean * out.q
  out.slope = (b.top - a.top) / step
  return out
}
// The other way round: a place so far along and to the right.
// On a fork `ahead` counts in metres from there, and beyond its ends goes on along the road.
export function place(way, s, q = 0, fork = null, ahead = 0) {
  if (fork) {
    const n = fork.list.length, k = along(way, s, fork)[0] + ahead / way.step
    if (k >= 0 && k < n - 1) return between(fork.list[floor(k)], fork.list[floor(k) + 1], k - floor(k), q)
    s = k < 0 ? fork.s0 + k * way.step : fork.s1 + (k - n + 1) * way.step
  } else s += ahead
  const { list, many, step } = way, n = ((s / step) % many + many) % many, i = floor(n)
  return between(list[i % many], list[(i + 1) % many], n - i, q)
}
// How sharply it turns there, and nothing else: drivers ask that all the time.
export function turns(way, s, fork = null, ahead = 0) {
  let a, b, t
  if (fork) {
    const n = fork.list.length, k = along(way, s, fork)[0] + ahead / way.step
    if (k >= 0 && k < n - 1) { a = fork.list[floor(k)]; b = fork.list[floor(k) + 1]; t = k - floor(k); return a.bend + (b.bend - a.bend) * t }
    s = k < 0 ? fork.s0 + k * way.step : fork.s1 + (k - n + 1) * way.step
  } else s += ahead
  const { list, many, step } = way, n = ((s / step) % many + many) % many, i = floor(n)
  a = list[i % many]; b = list[(i + 1) % many]; t = n - i
  return a.bend + (b.bend - a.bend) * t
}
function between(a, b, t, q) {
  const mix = (u, v) => u + (v - u) * t
  const fx = mix(a.fx, b.fx), fz = mix(a.fz, b.fz), l = hypot(fx, fz)
  return { x: mix(a.x, b.x) - fz / l * q, y: mix(a.top, b.top) - mix(a.lean, b.lean) * q, z: mix(a.z, b.z) + fx / l * q, yaw: Math.atan2(fx, -fz), half: mix(a.half, b.half), gap: a.gap || b.gap, rail: a.rail && b.rail, bend: mix(a.bend, b.bend) }
}

// ---- The drawing ----------------------------------------------------------------
//   road and its other shade, two colours of the kerb, rails, what glows on the stripes that push
export const LOOKS = {
  burbs: { road: '6e7280', kerb: ['fff8ea', 'leaf 86bd5c'], rail: ['fff8ea', 'fff8ea'], line: 'ffd66b', side: 'dirty a8784a', push: 'neon ffe14a' },
  dunes: { road: 'plaster d8b07a', kerb: ['c8553f', 'fff3dc'], rail: ['grain a8703c', 'c8553f'], line: 'fff3dc', side: 'blocks c89a62 0.9 0.5', push: 'neon 4ae0d0' },
  harbour: { road: '5f6670', kerb: ['ffc93a', '2b2735'], rail: ['e0a030', 'metal 8a929c'], line: 'f4f1e6', side: 'metal 5a6470', push: 'neon ffd24a' },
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
  if (map.wild) return wayside(map, layOut(map), seeded('race' + map.key))
  const way = layOut(map), k = new Kit(), { list, many, step } = way, L = LOOKS[map.theme], T = THEMES[map.theme], C = T.hits, rnd = seeded('race' + map.key)
  // A corner of the road: `q` to the right of the middle, `up` above it.
  const at = (s, q, up) => [s.x - s.fz * q, s.top - s.lean * q + up + (s.lift ?? 0), s.z + s.fx * q]
  const quad = (a, b, q0, u0, q1, u1, colour) => k.face(at(a, q0, u0), at(a, q1, u1), at(b, q1, u1), at(b, q0, u0), colour)
  const pave = (go, i) => {
    const a = go(i), b = go(i + 1), before = go(i - 1), after = go(i + 2)
    if (a.gap || b.gap || a.shown === false || b.shown === false) return
    const two = floor(i / 2) % 2, e = 0.62, rails = (a, b, s) => a.rail && b.rail && a.open !== s && b.open !== s
    const strip = (qa, ua, qb, ub, colour) => k.face(at(a, qa * a.half + ua[0], ua[1]), at(a, qb * a.half + ub[0], ub[1]), at(b, qb * b.half + ub[0], ub[1]), at(b, qa * b.half + ua[0], ua[1]), colour)
    strip(-1, [e, 0], 1, [-e, 0], L.road)
    // Rails on both sides, or a bare edge; where a fork begins or ends there is neither.
    for (const s of [-1, 1]) {
      const meets = a.open === s || b.open === s, wall = (u, v, colour) => s > 0 ? strip(s, u, s, v, colour) : strip(s, [-v[0], v[1]], s, [-u[0], u[1]], colour)
      wall([-e, 0], [0, 0], meets ? L.road : L.kerb[two])
      if (rails(a, b, s)) {
        const c = L.rail[floor(i / 4) % 2]
        wall([0, 0], [0.04, RAIL], c); wall([0.04, RAIL], [EDGE, RAIL], c); wall([EDGE, RAIL], [EDGE, -THICK], L.side)
        // Where rails begin and end.
        for (const [on, off, ends] of [[a, before, 1], [b, after, -1]]) if (off.gap || off.shown === false || !off.rail || off.open === s) { const p = [[0, 0], [EDGE, 0], [EDGE, RAIL], [0.04, RAIL]].map(([q, u]) => at(on, s * (on.half + q), u)); k.face(...(s * ends > 0 ? p : p.reverse()), L.rail[0]) }
      } else wall([0, 0], [0, -THICK], L.side)
    }
    const x = a.rail && b.rail ? EDGE : 0
    strip(1, [x, -THICK], -1, [-x, -THICK], L.side)
    // The cut at a jump: a warning in stripes.
    if (after.gap && !b.gap || before.gap) {
      const s = before.gap ? a : b, o = before.gap ? 1 : -1
      for (let n = 0; n < 8; n++) { const q0 = -s.half + s.half * n / 4, q1 = q0 + s.half / 4, p = [at(s, q0, -THICK), at(s, q1, -THICK), at(s, q1, 0), at(s, q0, 0)]; k.face(...(o > 0 ? p : p.reverse()), n % 2 ? 'ffc93a' : '2b2735') }
    }
    if (i % 6 < 2 && !a.ramp && !b.ramp) { const w = 0.07; quad(a, b, -w, 0.012, w, 0.012, L.line) }
    // Up a ramp the road has teeth of light.
    if (a.ramp && b.ramp && i % 2) for (const s of [-1, 1]) k.face(at(a, s > 0 ? 0 : -1.9, 0.015), at(a, s > 0 ? 1.9 : 0, 0.015), at(b, s > 0 ? 0.6 : -0.6, 0.015), at(b, s > 0 ? 0 : -0.6, 0.015), 'ffc93a')
  }
  for (let i = 0; i < many; i++) pave(i => list[(i % many + many) % many], i)
  for (const { list: own } of way.forks) for (let i = 0; i + 1 < own.length; i++) pave(i => own[max(0, min(own.length - 1, i))], i)
  // The start: a chequered band, places to stand, an arch.
  const s0 = list[0], turn = s => Math.atan2(-s.fx, -s.fz) * 180 / PI
  for (let r = 0; r < 3; r++) for (let n = 0; n < 12; n++) { const q0 = (n / 6 - 1) * (s0.half - 0.62), q1 = ((n + 1) / 6 - 1) * (s0.half - 0.62), p = u => { const w = place(way, u * 0.55 - 0.8), o = list[0]; return q => [w.x - o.fz * q, w.y - o.lean * q + 0.016, w.z + o.fx * q] }, a = p(r), b = p(r + 1); k.face(a(q0), a(q1), b(q1), b(q0), (r + n) % 2 ? 'fff8ea' : '2b2735') }
  for (let n = 0; n < 10; n++) { const g = grid(way, n), a = turn(list[((round(g.s / step)) % many + many) % many]); k.within(g.x, g.y + 0.014, g.z, a, k => { k.box(0, 0, -1.15, 1.7, 0.012, 0.1, L.line, { bevel: 0 }); for (const s of [-1, 1]) k.box(s * 0.8, 0, -0.75, 0.1, 0.012, 0.8, L.line, { bevel: 0 }) }) }
  gate(k, s0, turn(s0), map, T, L)
  // Stripes that push, one arrow behind the other.
  for (const b of way.boosts) for (let n = 0; n < 4; n++) {
    const s = b.s * step - b.long / 2 + n, p = (d, q) => { const w = b.fork ? place(way, b.fork.s0, b.q + q, b.fork, s + d) : place(way, s + d, b.q + q); return [w.x, w.y + 0.02, w.z] }
    k.face(p(0, -1.2), p(0.55, 0), p(1.05, 0), p(0.5, -1.2), L.push); k.face(p(0.55, 0), p(0, 1.2), p(0.5, 1.2), p(1.05, 0), L.push)
  }
  // Boards with arrows on the outside of what turns sharply.
  for (const s of way.roads) {
    const { i } = s, b = abs(s.bend)
    if (b < 1 / 23 || s.gap || i % 5 || s.open || s.shown === false || !free(way, s, -Math.sign(s.bend) * (s.half + 1.3), 0)) continue
    const o = -Math.sign(s.bend), [x, y, z] = at(s, o * (s.half + 0.75), 0.25)
    k.within(x, y, z, Math.atan2(o * s.fz - s.fx * 0.6, -o * s.fx - s.fz * 0.6) * 180 / PI, k => {
      k.box(0, 0.45, 0, 1.7, 0.95, 0.1, '2b2735', { bevel: 0.04 }); k.box(0, -0.9, -0.06, 0.12, 1.4, 0.1, C.post, { bevel: 0.02 })
      for (const n of [-0.38, 0.38]) for (const u of [-1, 1]) k.box(n, 0.92 + u * 0.16 - 0.09, 0.06, 0.52, 0.18, 0.03, T.stars ? L.push : 'ffc93a', { bevel: 0, roll: u * o * 42 })
    })
  }
  // Legs down to the floor, wherever no other road is below.
  for (const s of way.roads) {
    if (s.i % 15 !== 8 || s.gap || s.shown === false || way.roads.some(o => o.y < s.y - 1 && hypot(o.x - s.x, o.z - s.z) < o.half + 2.4)) continue
    const down = s.y - way.floor, a = turn(s)
    k.within(s.x, s.y - THICK, s.z, a, k => { k.box(0, -0.5, 0, s.half * 1.5, 0.5, 0.7, C.post, { bevel: 0.06 }).box(0, -1.1, 0, s.half * 0.9, 0.62, 0.6, C.post, { bevel: 0.06 }); k.drum(0, -down, 0, 0.62, down - 1.1, C.post, { sides: 12, top: 0.72, bevel: 0 }); k.drum(0, -2.6, 0, 0.8, 0.3, C.hub, { sides: 12, bevel: 0.05 }) })
  }
  // Where two ways part, an arrow in front of the nose between them.
  for (const f of way.forks) { const s = f.list[f.from], o = s.open || f.list[f.from - 1]?.open || 1, [x, y, z] = at(s, o * (s.half + 0.35), RAIL); k.within(x, y, z, turn(s), k => { k.box(0, 0, 0, 0.16, 0.5, 0.16, C.post); k.ball(0, 0.75, 0, 0.32, T.stars ? L.push : 'ffc93a', { sides: 12 }) }) }
  // Arches, one behind the other; none where another road is in its way.
  for (const [a, b] of way.over) for (let i = a, n = 0; i <= b; i += 4, n++) {
    const s = list[(i % many + many) % many], w = s.half + EDGE + 0.55
    if (s.gap || s.open || way.roads.some(o => (abs(o.y - s.y) > 1.2 || o.i - s.i) && o.y > s.y - 2 && o.y < s.y + 7 && hypot(o.x - s.x, o.z - s.z) < o.half + w + 0.8 && !(o === list[o.i] && min(abs(o.i - s.i), many - abs(o.i - s.i)) * step < w + o.half + 4))) continue
    k.within(s.x, s.y, s.z, turn(s), k => ARCHES[map.theme](k, w, n))
  }
  for (const { x, y, z, turn } of way.stands) k.within(x, y, z, turn, k => stand(k, C, y - way.floor))
  // Everything the parkour maps have standing around, and more of it.
  const [ox, , oz] = way.middle, put = []
  for (const [n, r, draw] of T.props) for (let i = 0, tries = 0; i < n * 1.8 && tries < n * 80; tries++) {
    const big = r > 30, a = rnd() * 2 * PI, x = big ? ox + sin(a) * 125 : ox + (rnd() - 0.5) * 210, z = big ? oz + cos(a) * 125 : oz + (rnd() - 0.5) * 210
    let l = list[0], d = 1e9
    for (const s of way.roads) { const e = hypot(s.x - x, s.z - z); if (e < d) { d = e; l = s } }
    if (!big && (d < l.half + r + 2.2 || way.stands.some(s => hypot(s.x - x, s.z - z) < 9 + r)) || put.some(p => hypot(p[0] - x, p[1] - z) < (p[2] + r) * (big ? 1 : 0.7))) continue
    put.push([x, z, r]); i++
    const base = l.y - 0.5
    k.within(x, base, z, 0, k => draw(k, rnd, base - way.floor))
  }
  return k
}
// Whether nothing else of the track passes there.
const free = (way, s, q, up) => { const x = s.x - s.fz * q, z = s.z + s.fx * q; return way.roads.every(o => hypot(o.x - x, o.z - z) > o.half + 0.3 || abs(o.y - s.y) > 5) }
// Two by two behind the line, the first one ahead.
export function grid(way, n) { const s = -3.2 - n * 2.6, q = n % 2 ? 1.7 : -1.7; return { ...place(way, s, q), s, q } }

function gate(k, s, turn, map, T, L) {
  const w = s.half + EDGE + 0.45, high = 5
  k.within(s.x, s.y, s.z, turn, k => {
    for (const q of [-1, 1]) { for (let i = 0; i < 10; i++) k.box(q * w, -1.4 + i * 0.68, 0, 0.5, 0.68, 0.5, i % 2 ? 'fff8ea' : '2b2735', { bevel: 0.03 }); k.ball(q * w, high + 0.75, 0, 0.36, T.hits.hub, { sides: 14 }) }
    k.box(0, high - 0.9, 0, w * 2 + 0.6, 1.25, 0.42, '2b2735', { bevel: 0.06 })
    for (const a of [0, 180]) k.within(0, high - 0.275, 0, a, k => k.sign(0, 0, 0.27, w * 2 - 0.4, 0.92, map.name, { as: 'cloth', font: 'block', paper: '#' + (T.stars ? '2a2440' : 'fff3dc'), ink: T.stars ? '#ffe14a' : '#2e1e1a' }))
    // Five lamps that count.
    for (let i = 0; i < 5; i++) k.drum((i - 2) * 0.8, high - 1.22, 0, 0.2, 0.3, '2b2735', { sides: 12 }).ball((i - 2) * 0.8, high - 1.22, 0, 0.15, 'glow ffc93a', { sides: 10 })
  })
}
