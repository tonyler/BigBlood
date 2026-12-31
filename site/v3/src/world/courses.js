// The races through open country: which way each one goes over the land. There is nothing up in the air here. The road
// is part of the ground, so anybody may walk or drive it any time (lands.js lays it), and a race (race.js) takes the same line.
// Plain numbers only, for the land, the referee and the page read the same.
//
// A course is a round of places it comes past: x, z, and how high the road lies there where it does not simply follow the land.
//   half     half as wide as the road; `verge` so many metres beside it one can still drive, only slower
//   cliffs   [x, z, how high, how far to each side it runs, over how many metres the land climbs up to it, and over how many it comes
//            down again]: the ground breaks off there across the road; with the last number it is only a bank or a dune. The nearest
//            place of the road is meant, and it falls away in the way the race goes.
//   start    so many metres along the round is the line where a race begins: it is straight and even there
//   leaps    [x, z]: there the road itself ends, high up, and goes on far below
// Every course may cross the older ways, and share a piece of one.
const { abs, hypot, max, min, round, sqrt } = Math
export const COURSES = [
  // Right through what grows there: wheat, lavender, maize and sunflowers; past the maze in the corn and the farm.
  { key: 'harvest', name: 'Harvest Run', theme: 'fields', half: 4.6, verge: 4, laps: 2, start: 660,
    points: [[62, 446], [24, 434], [-14, 446], [-41, 466], [-53, 496], [-57, 530], [-74, 553], [-98, 567], [-124, 584], [-156, 606], [-196, 634], [-226, 680], [-214, 748], [-160, 792], [-90, 822], [-30, 846], [40, 862], [100, 850], [152, 824], [210, 796], [262, 752], [272, 700], [252, 654], [232, 614], [208, 576], [190, 546], [156, 534], [122, 512], [100, 476]],
    cliffs: [[-226, 690, 2.6, 16, 26, 9], [200, 801, 2.6, 16, 26, 9], [264, 678, 2.2, 16, 24, 9]] },
  { key: 'pyramid', name: 'Pyramid Dash', theme: 'sands', half: 4.8, verge: 4, laps: 2, start: 16,
    points: [[-20, 554], [16, 552], [84, 556], [140, 580], [150, 640], [134, 692], [160, 736], [160, 780], [110, 796], [50, 760], [0, 720], [-36, 744], [-60, 790], [-120, 790], [-166, 750], [-164, 690], [-134, 636], [-124, 586], [-98, 567], [-62, 558]],
    cliffs: [[150, 640, 8, 34, 50], [48, 556, 3.4, 26, 30, 12], [150, 716, 3.6, 24, 28, 12], [70, 772, 4, 30, 30, 12], [22, 736, 3, 24, 26, 12], [-90, 795, 4, 30, 30, 12], [-168, 720, 4.6, 30, 34, 13], [-146, 662, 3.6, 24, 28, 12]] },
  { key: 'redleaf', name: 'Red Leaf Rally', theme: 'redwoods', half: 4.2, verge: 2.8, laps: 2, start: 224,
    points: [[236, -700], [196, -740], [176, -810], [196, -880], [206, -960], [250, -1020], [330, -1044], [420, -1030], [504, -1010], [566, -950], [580, -870], [556, -796], [490, -770], [420, -766], [350, -776], [290, -800], [256, -770], [286, -650], [240, -640]],
    cliffs: [[350, -776, 13, 40, 90], [186, -846, 2.8, 18, 24, 10], [290, -1036, 2.6, 18, 24, 10], [576, -905, 2.8, 18, 24, 10], [272, -712, 2.4, 14, 20, 10]] },
  // Round the Top of the Top on the road to the camp, past the camp on its western shoulder, and off it.
  { key: 'howlhorn', name: 'Howlhorn Drop', theme: 'snow', half: 4.2, verge: 2.6, laps: 2, start: 466,
    points: [[-166, -690], [-160, -738, 25], [-157, -788, 32], [-150, -835, 39.5], [-142, -863, 44], [-140, -894, 48.3], [-147, -923, 52.7], [-162, -947, 57], [-183, -965, 61.4], [-206, -976, 65.7], [-231, -978, 70], [-256, -978, 73], [-282, -972, 73], [-306, -954, 72], [-321, -924, 72], [-326, -896, 72], [-328, -872, 72], [-349, -816, 27], [-350, -790, 31], [-341, -764, 36], [-326, -740, 30], [-296, -716], [-252, -702], [-222, -652], [-196, -622], [-174, -646]],
    cliffs: [[-328, -872, 14, 24, 40]], leaps: [[-328, -872]] }
]

// ---- The line ---------------------------------------------------------------------------------
// Drawn through the places and rounded off, a step every other metre: no bend is so sharp that a kart cannot take it.
const FINE = 2, SOFT = 7, TIGHT = 15
const centripetal = (a, b, c, d, t) => {
  const ab = max(1e-3, sqrt(hypot(b[0] - a[0], b[1] - a[1]))), bc = max(1e-3, sqrt(hypot(c[0] - b[0], c[1] - b[1]))), cd = max(1e-3, sqrt(hypot(d[0] - c[0], d[1] - c[1])))
  return [0, 1].map(k => {
    const m = ((b[k] - a[k]) / ab - (c[k] - a[k]) / (ab + bc) + (c[k] - b[k]) / bc) * bc, n = ((c[k] - b[k]) / bc - (d[k] - b[k]) / (bc + cd) + (d[k] - c[k]) / cd) * bc, p = 2 * b[k] - 2 * c[k] + m + n, q = 3 * c[k] - 3 * b[k] - 2 * m - n
    return ((p * t + q) * t + m) * t + b[k]
  })
}
// The same round, with its steps all equally long.
function even(line, step) {
  const n = line.length, lengths = [0]
  for (let i = 0; i < n; i++) { const a = line[i], b = line[(i + 1) % n]; lengths.push(lengths[i] + hypot(b[0] - a[0], b[1] - a[1])) }
  const many = round(lengths[n] / step), out = []
  for (let i = 0, m = 0; i < many; i++) {
    const l = i / many * lengths[n]
    while (lengths[m + 1] < l) m++
    const a = line[m], b = line[(m + 1) % n], t = (l - lengths[m]) / (lengths[m + 1] - lengths[m])
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return out
}
// How sharply a round bends at a step of it: 1 over the metres of the circle; to the right is more than 0.
export function bends(line, i, w = 3) {
  const n = line.length, a = line[(i + n - w) % n], p = line[i], b = line[(i + w) % n], ux = p[0] - a[0], uz = p[1] - a[1], vx = b[0] - p[0], vz = b[1] - p[1], l = hypot(ux, uz) || 1e-6, m = hypot(vx, vz) || 1e-6
  return (ux * vz - uz * vx) / (l * m) / ((l + m) / 2)
}
function rounded({ points }) {
  const n = points.length, at = k => points[(k + n) % n]
  let line = even(points.flatMap((p, k) => Array.from({ length: 40 }, (_, i) => centripetal(at(k - 1), p, at(k + 1), at(k + 2), i / 40))), FINE)
  const soft = () => { line = line.map((p, i) => { const m = line.length, a = line[(i + m - 1) % m], b = line[(i + 1) % m]; return [(a[0] + b[0]) / 4 + p[0] / 2, (a[1] + b[1]) / 4 + p[1] / 2] }) }
  for (let r = round((SOFT / FINE) ** 2 * 2); r > 0; r--) soft()
  // Where it is still too tight it gives way, a little at a time, until the bend is wide enough.
  for (let r = 0; r < 2000; r++) {
    const m = line.length, pull = line.map((_, i) => max(0, min(1, (abs(bends(line, i)) * TIGHT - 1) * 6)))
    if (!pull.some(p => p > 0.05)) break
    line = line.map((p, i) => { let k = 0; for (let q = -6; q <= 6; q += 2) k = max(k, pull[(i + q + m) % m] * (1 - abs(q) / 9)); if (!k) return p; const a = line[(i + m - 3) % m], b = line[(i + 3) % m]; return [p[0] + ((a[0] + b[0]) / 2 - p[0]) * k * 0.5, p[1] + ((a[1] + b[1]) / 2 - p[1]) * k * 0.5] })
  }
  return even(line, FINE)
}
// The step of a line that is nearest to a place.
export const nearby = (line, x, z) => line.reduce((best, p, i) => { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; return d < best[1] ? [i, d] : best }, [0, Infinity])[0]
const ahead = (line, i) => { const n = line.length, a = line[(i + n - 2) % n], b = line[(i + 2) % n], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }

for (const c of COURSES) {
  c.line = rounded(c)
  // Where the ground breaks off: the step of the line, and { x, z, f: which way the race goes, high, wide, reach, fall } for the land.
  c.cliffs = (c.cliffs ?? []).map(([x, z, high, wide, reach, fall = 2.2]) => { const i = nearby(c.line, x, z); return { i, x: c.line[i][0], z: c.line[i][1], f: ahead(c.line, i), high, wide, reach, fall } })
  c.leaps = (c.leaps ?? []).map(([x, z]) => nearby(c.line, x, z))
}
export const CLIFFS = COURSES.flatMap(c => c.cliffs)

// ---- How high it lies ---------------------------------------------------------------------------
// As high as the `land` under it, only evener; where its places say how high, so high. Over an edge nothing is evened out: before it the road lies on top and right behind it below.
// The answer is the road for lands.js, a bend every few metres: x, z and height.
const ROUGH = 8, DRY = 1.6
export function laid(c, land) {
  const { line } = c, n = line.length, high = line.map(([x, z]) => land(x, z)), said = c.points.map(([x, z, y]) => [nearby(line, x, z), y])
  // The heights that were said, straight from one to the next.
  said.forEach(([i, y], k) => {
    const [j, to] = said[(k + 1) % said.length], many = (j - i + n) % n
    if (y !== undefined && to !== undefined) for (let q = 0; q <= many; q++) if (!q || !c.leaps.includes((i + q) % n) || q < many) high[(i + q) % n] = y + (to - y) * q / many
  })
  // Whether the step behind this one lies over an edge.
  const edge = new Uint8Array(n)
  for (const f of c.cliffs) edge[f.i] = 1
  for (const i of c.leaps) edge[i] = 1
  // Evened out as far as the next edge, twice.
  for (let r = 0; r < 2; r++) {
    const old = [...high]
    for (let i = 0; i < n; i++) {
      let sum = old[i], many = 1
      for (const to of [1, -1]) for (let q = 1; q <= ROUGH / FINE; q++) {
        if (edge[(i + (to > 0 ? q - 1 : n - q)) % n]) break
        sum += old[(i + to * q + n) % n]; many++
      }
      high[i] = max(DRY, sum / many)
    }
  }
  c.high = high
  const road = []
  for (let i = 0; i < n; i++) {
    if (i % 3 && !edge[i] && !edge[(i + n - 1) % n]) continue
    road.push([...line[i], high[i]])
    if (edge[i]) { const [fx, fz] = ahead(line, i), j = (i + 1) % n; road.push([line[i][0] + fx * (FINE - 0.2), line[i][1] + fz * (FINE - 0.2), high[j]]) }
  }
  road.push([...road[0]])
  return road
}
