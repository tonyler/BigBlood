import { PLOTS } from './plots.js'
import { perlin2 } from './noise.js'
import { CAMP, RIM, ROAD, SUMMIT, TRACK, horn } from './mountain.js'
import { CLIFFS, COURSES, laid } from './courses.js'

// The land has the shape of a paw. Its pad carries the valley with the village, the woods over the caves
// and a small desert at its heel; its four toes are lands of their own behind narrow straits: jungle, mountains,
// the red woods, and the warm coast. Whoever flies high enough finds out whose world this is. All of it is a
// formula, so nothing is loaded and everybody walks on the same ground.
const { abs, floor, hypot, max, min, sin, sqrt } = Math
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const smooth = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x) }

export const SEA = 0                   // the one height of all water outside the valley
// The world is a ball: ROUND metres in any of the four directions and one is back where one was. Nobody
// is told: it is all open sea out there, with a fog in which one passes from one side to the other
// (see round.js). REACH: half of it, so far everything lies from the valley.
export const ROUND = 3200, REACH = ROUND / 2
export const wrap = v => v > REACH ? v - ROUND : v < -REACH ? v + ROUND : v
// The nearest of all the places that are the same as `v`, seen from `me`.
export const nearest = (v, me) => v + ROUND * Math.round((me - v) / ROUND)
const DEEP = -22

// The pad and the toes, each of one ellipse or a few that melt together: x, z, half as wide, half as long, turned by degrees.
const PAD = [[-50, 140, 540, 490, 0], [230, -130, 240, 230, 0], [-40, -150, 330, 275, 0], [-290, 520, 330, 330, 0], [290, 500, 330, 330, 0], [30, 680, 420, 290, 0]]
export const TOES = [
  { name: 'jungle', x: -855, z: 60, parts: [[-850, -60, 250, 350, 0], [-805, 285, 195, 165, 0]] },
  { name: 'alps', x: -360, z: -790, parts: [[-360, -808, 266, 312, -8]] },
  { name: 'woods', x: 360, z: -790, parts: [[360, -808, 266, 312, 8]] },
  { name: 'coast', x: 885, z: -90, parts: [[885, -90, 255, 345, 0]] }
]
// Islands, x, z, how wide, how high: four of them are the claws, the others lie in the straits and in the open sea.
export const CLAWS = [[-1235, -200, 46, 40, 8, 36], [-430, -1235, 46, 46, 8, 42], [430, -1235, 46, 46, 8, 42], [1260, -300, 46, 40, 8, 36]]
export const ISLANDS = [
  ...CLAWS, [520, 40, 24, 4], [530, -70, 26, 2.6], [0, -590, 26, 9], [0, -900, 30, 16], [0, -1200, 78, 24, 14, 19], [590, -400, 46, 9], [-640, -420, 40, 12],
  [-1240, 420, 80, 15], [-760, 700, 92, 18, 13, 13], [-420, 1080, 72, 12], [40, 1190, 96, 22, 23, 17], [470, 1060, 70, 13, 16, 9.5], [930, 480, 88, 16, 12, 16], [1080, 860, 100, 26, 12, 18], [1290, 180, 66, 11, 14, 9], [860, -640, 90, 20, 14, 18], [-880, -660, 84, 24, 15, 16]
]
// Level places for what is built out there: x, z, how wide, how high. Three pyramids, the temple, the camp in the trees.
export const SITES = [[60, 640, 84, 5], [-95, 712, 58, 6], [202, 735, 50, 6], [-760, -150, 52, 9], [-462, -12, 20, 10],
  // Hamlets, one on each toe: in the woods, by the sea, in the mountains, on the jungle river.
  [330, -690, 34, 10], [1066, -130, 32, 2.8], [-330, -690, 32, 24], [-905, 146, 32, 2],
  // The farm among the fields, see farm.js and hamlets.js.
  [205, 480, 29, 7.6]]
// Level too, for the ground opens there: the way down into the wood of mushrooms.
const EVEN = [[258, 392, 20, 8.7]]
// Places with a soul, see places.js: a giant asleep, a bus, stones that wait, a picnic, a drive-in, a castle of sand, a very small village.
export const SPOTS = [[-810, -330, 26, 10.5], [-900, 360, 16, 10.6], [-380, 420, 20, 7.9], [880, 175, 26, 3.6], [900, -290, 28, 5.7], [60, 950, 24, 1.9], [250, -960, 17, 8.8], [-905, -224, 11, 2.4, 5],
  // A chewed tree, a fence without sides, a library: see isles.js.
  [-1025, -50, 12, 13.8], [475, 725, 12, 3.1], [-375, 650, 13, 7.6],
  // Hot springs, a swimming club, a court, a contest, a lift, a hall, a kite, a field, a shed, a museum, a queue: see souls.js.
  [-664, 317, 13, 2.4], [365, 411, 15, 9.3], [335, 240, 13, 3.3], [-264, -676, 14, 24], [-213, -239, 16, 29.9], [-537, -889, 14, 26.1], [550, 450, 12, 2.9], [-136, 325, 13, 8.7], [361, -251, 15, 2.6], [-672, 206, 14, 4.6], [527, -736, 15, 10.2]]
// Not the castle, which stands on the beach on a shelf of sand, nor the houses between the pools.
// The farm too, though a hill begins right behind it.
const BUILT = [...SPOTS, [...SITES[9], 21]]
const LEVELS = [...SITES, ...EVEN, ...SPOTS.filter(p => p[3] > 2 && !p[4])]
// Hills like all the others, with grass, trees and snow on them: x, z, how wide the foot, how high it
// lies, how much the top rises over it, from how far out, and over how many metres. Under the second
// and the third there is a cave, see under.js.
export const HILLS = [[300, 470, 46, 9, 6.5, 43, 40], [-805, 295, 64, 9, 15, 67, 40], [-458, -870, 64, 24, 18, 67, 40]]
// The Top of the Top, x, z, how high, how wide its top and its foot: see mountain.js.
export { SUMMIT }
// Level places at the bottom of the bay, where a city went under: x, z, how wide, how high.
export const SUNK = [[725, 335, 78, -15], [745, 560, 44, -11]]
// What floats in the sky: x, z, how wide, how high.
export const SKY = [-40, 330, 70, 96]
// The runway up there, along z: its middle, how high its planks are, how wide and how long.
export const DECK = { x: SKY[0] - 53, z: SKY[1] + 4, y: SKY[3] - 0.93, wide: 9, long: 58 }
// How far a place is from the clearing in the woods below it, with the balloon and the path to it.
export const lift = (x, z) => min(hypot(x - SKY[0] - 27, z - SKY[1]) - 3.3, hypot(x + 4, z - 322) - 2.2, hypot(x - max(-10, min(12, x)), z - SKY[1]) - 1.2, hypot(x + 4, z - max(322, min(330, z))) - 0.8)
// Where the rope bridge stands: nothing may grow there.
export const cleared = (x, z) => abs(z + 20) < 4.5 && x > -640 && x < -522
export const OASIS = { x: -120, z: 520, r: 21 }
// Still water, joined to the sea under the ground: the oasis, a lagoon that is a bone for whoever flies over it,
// a lake with an island in the red woods, and the pools of the swamp. Lines: from x, z to x, z, how wide; the last number is an island in it.
const LAGOON = [[815, 40, 935, 72, 15], [806, 22, 806, 22, 24], [799, 56, 799, 56, 24], [951, 57, 951, 57, 24], [944, 92, 944, 92, 24]]
export const MIRES = [[-905, -190, 17], [-868, -222, 13], [-938, -232, 15], [-900, -262, 19], [-850, -262, 9], [-955, -180, 9]]
export const LAKES = [[OASIS.x, OASIS.z, OASIS.x, OASIS.z, OASIS.r], ...LAGOON, [430, -905, 452, -880, 58], ...MIRES.map(([x, z, r]) => [x, z, x, z, r])]
export const ISLE = [440, -892, 21, 3.4]
// The river of the jungle, from the strait right through the toe to the western sea.
export const RIVER = [[-606, 50], [-660, 84], [-740, 130], [-900, 90], [-1060, 20], [-1200, 30]]
// The ways out of the valley, and on beyond the river, bend by bend: x, z and height; without one the way lies as the land does.
const WAYS = [
  [[62, 106, 1], [82, 106, 1], [104, 110, 2.6], [150, 114, 6], [205, 110, 7.5], [262, 122], [330, 108], [398, 112]],
  [[20, 167, 1], [22, 184, 1.6], [16, 206, 4], [6, 262, 7], [14, 330], [44, 440], [56, 540]],
  [[-25, 106, 1], [-36, 114, 1], [-52, 121, 1], [-78, 122, 1.2], [-120, 130, 4], [-205, 124, 7], [-300, 132], [-420, 96], [-470, 24], [-500, -8], [-531, -20]],
  [[-634, -20], [-672, -52], [-704, -112], [-738, -150]],
  // To the hamlets: over a neck of sand each, in the woods, by the sea, in the mountains, on the jungle river.
  [[330, 108], [342, 40], [342, -40], [326, -130], [296, -210], [280, -290], [284, -350, 2.4], [304, -420, 1.9], [330, -490, 2.6], [372, -570], [404, -650], [396, -712], [357, -711], [342, -698]],
  [[342, -40], [400, -62], [470, -72, 1.6], [530, -74, 2.2], [600, -76, 1.6], [680, -86], [780, -104], [880, -108], [980, -84], [1060, -80], [1082, -94], [1089, -126]],
  [[-445, 60, 11], [-400, 20], [-350, -60], [-306, -150], [-276, -230], [-270, -300], [-280, -350, 2.4], [-304, -410, 1.9], [-340, -480, 2.6], [-384, -560, 16], [-424, -640, 24], [-400, -678, 25], [-352, -687, 24]],
  [[-470, 24], [-540, 60, 3], [-604, 112, 1.6], [-700, 175], [-760, 165], [-860, 150], [-900, 153]],
  // On to the caves in the hills.
  [[-748, 167], [-712, 220], [-706, 290], [-737, 306]], [[-400, -678, 25], [-452, -740, 24], [-452, -792, 21], [-447, -802, 20.6], [-424, -803, 21], [-400, -808, 20.5]],
  // The cart track of the farmland: past the farm, between the fields, round behind the pyramids.
  [[44, 440], [74, 441, 6.4], [110, 447, 6.8], [146, 464, 7.2], [168, 482, 7.5], [176, 520, 7.4], [180, 580, 7], [172, 640, 6.6], [150, 706, 6.2], [130, 762, 5.8], [98, 802, 5.4], [30, 818, 5], [-40, 812, 4.8], [-74, 806, 4.8]],
  // Into its yard.
  [[169, 484, 7.5], [184, 480, 7.6], [204, 480, 7.6]]
]

// Up to the camp on the Top of the Top, and once round its horn. Its sides are steep, so they are cut in only a little.
WAYS.push(Object.assign(ROAD, { side: 9 }), Object.assign(TRACK, { side: 6, half: 2.4 }))

// The nearest point of a line through many bends: how far, and in `level` how high there.
// It runs for every square metre: plain numbers by their index, no new lists.
let level = 0
function along(line, x, z) {
  let best = 1e18
  for (let k = 1; k < line.length; k++) {
    const p = line[k - 1], q = line[k], ax = p[0], az = p[1], u = q[0] - ax, w = q[1] - az
    let t = ((x - ax) * u + (z - az) * w) / (u * u + w * w)
    t = t > 0 ? t < 1 ? t : 1 : 0
    const dx = x - ax - u * t, dz = z - az - w * t, d = dx * dx + dz * dz
    if (d < best) { best = d; level = p[2] + (q[2] - p[2]) * t }
  }
  return sqrt(best)
}
const box = (line, pad) => [min(...line.map(p => p[0])) - pad, min(...line.map(p => p[1])) - pad, max(...line.map(p => p[0])) + pad, max(...line.map(p => p[1])) + pad]
const inside = (b, x, z) => x > b[0] && z > b[1] && x < b[2] && z < b[3]

// Metres from the shore of an ellipse, and of several that melt together; negative out in the sea.
const oval = (p, x, z) => {
  let u = x - p[0], w = z - p[1]
  const r = p[2], q = p[3]
  if (p[4]) { const c = p[5] ??= Math.cos(p[4] * Math.PI / 180), s = p[6] ??= sin(p[4] * Math.PI / 180), v = u * c - w * s; w = u * s + w * c; u = v }
  const a = u / r, b = w / q, d = sqrt(a * a + b * b)
  return d < 0.05 ? min(r, q) : d * (1 - d) / sqrt(a * a / r / r + b * b / q / q)
}
const melt = (parts, x, z) => {
  let far = oval(parts[0], x, z)
  for (let k = 1; k < parts.length; k++) { const one = oval(parts[k], x, z), near = max(0, 1 - abs(far - one) / MELT); far = max(far, one) + near * near * MELT / 4 }
  return far
}
const MELT = 90
// East of the village the pad ends where the harbour lies.
const cape = z => 420 + 1180 * smooth((abs(z - 30) - 250) / 520)
// Which toe a place belongs to, if any, and how far it is from the shore of it.
export const toe = { of: null, far: 0 }
let lastX = 1e9, lastZ = 0, heel = 0
// The same place is asked for several times in a row, so the last one is kept.
function stand(x, z) {
  lastX = x; lastZ = z
  toe.of = null; toe.far = -1e9
  if (hypot(x, z - 100) > 420) for (let k = 0; k < 4; k++) { const t = TOES[k]; if (abs(x - t.x) < 620 && abs(z - t.z) < 720) { const far = melt(t.parts, x, z); if (far > toe.far) { toe.far = far; toe.of = t } } }
  heel = toe.far > 150 ? -150 : melt(PAD, x, z)
  // Near that shore it is metres as one walks; further in it does not matter, so there is no step where one becomes the other.
  if (x >= 200) { const east = cape(z) - x; if (east < heel + 180) heel = min(heel, east / hypot(1, (cape(z + 4) - cape(z - 4)) / 8 * (1 - smooth((east - 60) / 120)))) }
}
export function footing(x, z) { if (x !== lastX || z !== lastZ) stand(x, z); return toe }
const pad = (x, z) => { if (x !== lastX || z !== lastZ) stand(x, z); return heel }

// The desert lies around the pyramids and the oasis; how far it reaches from its middle.
const DESERT = { x: 48, z: 660, r: 205 }
// Of all that dry land only what lies round the pyramids, the oasis and the end of the way is still sand: x, z, how wide.
// The rest has been watered for so long that it is the best farmland there is.
const SAND = [[60, 640, 106], [-95, 712, 84], [202, 735, 66], [-120, 520, 52], [56, 545, 48]]
// How much of a place belongs to each land; together 1.
export const lot = { coast: 0, desert: 0, farm: 0, woods: 0, jungle: 0, alps: 0 }
export function lands(x, z) {
  const { of, far } = footing(x, z)
  // A toe is one land from shore to shore. Between it and the pad lies water.
  if (of && far > -30 && far > pad(x, z)) { lot.coast = lot.desert = lot.farm = lot.woods = lot.jungle = lot.alps = 0; lot[of.name] = 1; return lot }
  const u = x + 70 * perlin2(41, x * 0.0045, z * 0.0045), w = z + 70 * perlin2(42, x * 0.0045, z * 0.0045)
  const share = (s, a, b, c) => smooth((s - max(a, b, c)) / 220 + 0.5)
  const e = share(u, -u, w, -w), s = share(w, -w, u, -u), j = share(-u, u, w, -w), n = share(-w, w, u, -u), all = e + s + j + n || 1
  lot.coast = e / all; lot.jungle = j / all; lot.alps = n / all
  // The knoll stands in the woods, whatever the desert does.
  const dry = s && smooth((DESERT.r - hypot(u - DESERT.x, w - DESERT.z)) / 90 + 0.5) * smooth(hypot(x - HILLS[0][0], z - HILLS[0][1]) / 60 - 0.9)
  let bare = 0
  if (dry) {
    // The rims of these circles waver, and where two meet they grow together.
    const rim = 13 * perlin2(65, x * 0.017, z * 0.017)
    for (let k = 0; k < SAND.length; k++) { const p = SAND[k]; bare = max(bare, smooth((p[2] + rim - hypot(x - p[0], z - p[1])) / 44 + 0.5)) }
  }
  lot.desert = s / all * dry * bare; lot.farm = s / all * dry * (1 - bare); lot.woods = s / all * (1 - dry)
  return lot
}

// Metres from the sea, negative out in it, without the islands.
export function inland(x, z) {
  const out = max(abs(x), abs(z)), rough = 17 * perlin2(43, x * 0.0085, z * 0.0085) + 7 * perlin2(45, x * 0.03, z * 0.03)
  // Where the two sides meet the sea is deep everywhere.
  return max(pad(x, z), footing(x, z).far) + rough - 300 * smooth((out - REACH + 240) / 160)
}
const banks = box(RIVER, 90)
// Metres from the river's edge, negative in it.
export function river(x, z) {
  if (!inside(banks, x, z)) return 90
  return along(RIVER, x + 14 * perlin2(46, x * 0.012, z * 0.012), z + 14 * perlin2(47, x * 0.012, z * 0.012)) - 11
}

// And from the edge of the nearest lake. They lie in four places.
const WET = [LAKES.slice(0, 1), LAGOON, LAKES.slice(6, 7), LAKES.slice(7)].map(some => box(some.flatMap(([a, b, c, d, r]) => [[a - r, b - r], [c + r, d + r]]), 95))
export function ponds(x, z) {
  let best = 90
  if (!inside(WET[0], x, z) && !inside(WET[1], x, z) && !inside(WET[2], x, z) && !inside(WET[3], x, z)) return best
  for (let k = 0; k < LAKES.length; k++) {
    const p = LAKES[k], a = p[0], b = p[1], u = p[2] - a, w = p[3] - b, t = u || w ? clamp(((x - a) * u + (z - b) * w) / (u * u + w * w), 0, 1) : 0
    best = min(best, hypot(x - a - u * t, z - b - w * t) - p[4])
  }
  return best < 90 ? best + 3 * perlin2(48, x * 0.05, z * 0.05) : 90
}

function dunes(x, z) {
  // Long crests that the west wind pushed up, and small ones across them.
  const a = 1 - min(1, abs(perlin2(51, x * 0.0085 + z * 0.002, z * 0.0048)) * 2), b = 1 - min(1, abs(perlin2(52, x * 0.021, z * 0.013 + x * 0.004)) * 2)
  return 4 + 5 * perlin2(53, x * 0.0022, z * 0.0022) + 13 * a * a * (0.55 + 0.6 * perlin2(54, x * 0.004, z * 0.004)) + 2.4 * b * b
}
// Fields lie almost level: a dog can run through all of them, and rows stand straight.
const acres = (x, z) => 6.2 + 2.6 * perlin2(66, x * 0.0052, z * 0.0052)
function peaks(x, z) {
  const a = 1 - min(1, abs(perlin2(61, x * 0.0036, z * 0.0036)) * 1.9), b = 1 - min(1, abs(perlin2(62, x * 0.011, z * 0.011)) * 1.9), far = 0.62 * smooth((-z - 180) / 500)
  return 12 + 26 * far + (30 + 62 * far) * a * a * (0.7 + 0.5 * perlin2(63, x * 0.002, z * 0.002)) + 13 * b * b * a + 3 * perlin2(64, x * 0.05, z * 0.05)
}
const hills = (x, z) => 6 + 5 * perlin2(71, x * 0.006, z * 0.006) + 2.2 * perlin2(72, x * 0.019, z * 0.019)
const wood = (x, z) => 9 + 11 * perlin2(81, x * 0.0048, z * 0.0048) + 5 * perlin2(82, x * 0.014, z * 0.014) + 1.1 * perlin2(83, x * 0.05, z * 0.05)

const groves = (x, z) => 9 + 9 * perlin2(91, x * 0.0052, z * 0.0052) + 3.6 * perlin2(92, x * 0.016, z * 0.016) + 0.7 * perlin2(93, x * 0.06, z * 0.06)

// Where a course falls off the land: it climbs up to an edge and breaks off there, and to both sides that evens out.
// How much higher that makes it at a place. Straight across the road the edge is straight, beside it it wavers.
const FALLS = CLIFFS.map(c => ({ ...c, far: hypot(max(c.reach, c.fall), c.wide) + 6 }))
function cliffs(x, z) {
  let up = 0
  for (let k = 0; k < FALLS.length; k++) {
    const c = FALLS[k], dx = x - c.x, dz = z - c.z
    if (abs(dx) > c.far || abs(dz) > c.far) continue
    const v = abs(dz * c.f[0] - dx * c.f[1]), aside = 1 - smooth((v - c.wide * 0.4) / (c.wide * 0.6))
    if (!aside) continue
    const u = dx * c.f[0] + dz * c.f[1] + 5 * perlin2(121, x * 0.07, z * 0.07) * smooth((v - 6) / 8)
    up = max(up, c.high * aside * (u < 0 ? 1 - smooth(-u / c.reach) : u < c.fall ? (1 - u / c.fall) : 0))
  }
  return up
}

// The height of the land out there, without the ways.
export function wild(x, z) {
  const far = inland(x, z)
  let h = DEEP
  if (far > -520) {
    if (far < 0) h = max(DEEP, far * 0.052 - 0.5 * smooth(-far / 6))
    else {
      const { coast, desert, farm, woods, jungle, alps } = lands(x, z)
      // Sand lies wide in the warm lands; jungle, woods and mountains stand almost in the sea.
      const flat = 34 - 26 * jungle - 24 * alps - 14 * woods, rise = 120 - 74 * jungle - 40 * alps - 40 * woods
      let land = 0
      if (coast > 0) land += coast * hills(x, z)
      if (desert > 0) land += desert * dunes(x, z)
      if (farm > 0) land += farm * acres(x, z)
      if (woods > 0) land += woods * groves(x, z)
      if (jungle > 0) land += jungle * wood(x, z)
      if (alps > 0) land += alps * peaks(x, z)
      for (let k = 0; k < LEVELS.length; k++) { const p = LEVELS[k], u = x - p[0], w = z - p[1], r = p[2]; if (u * u + w * w < (r + 60) * (r + 60)) land += (p[3] - land) * (1 - smooth((sqrt(u * u + w * w) - r) / 60)) }
      for (let k = 0; k < HILLS.length; k++) {
        const p = HILLS[k], u = x - p[0], w = z - p[1], r = p[2]
        if (u * u + w * w > (r + 60) * (r + 60)) continue
        const high = p[3], more = p[4], foot = p[5], steep = p[6], d = sqrt(u * u + w * w)
        // No two sides of it are the same.
        const out = foot - d + smooth(d / 20) * smooth((foot - d) / 8) * 11 * perlin2(55, u * 0.035 + 7, w * 0.035), up = smooth(out / steep)
        land += (high - land) * (1 - smooth((d - r) / 60)) + up * (more + more * 0.2 * perlin2(56, u * 0.05, w * 0.05) + 0.8 * perlin2(57, u * 0.16, w * 0.16))
      }
      if (alps === 1 && abs(x - SUMMIT[0]) < SUMMIT[4] + 50 && hypot(x - SUMMIT[0], z - SUMMIT[1]) < SUMMIT[4] + 50) {
        const [a, b, , , foot] = SUMMIT, d = hypot(x - a, z - b)
        let cone = horn(d, perlin2(58, x * 0.021, z * 0.021), perlin2(59, x * 0.06, z * 0.06))
        if (d > RIM - 9 && d < RIM + 30) cone += (CAMP[3] - cone) * (1 - smooth((hypot(x - CAMP[0], z - CAMP[1]) - CAMP[2]) / 9))
        land += (cone - land) * smooth((foot + 50 - d) / 60) * smooth((hypot(x - HILLS[2][0], z - HILLS[2][1]) - HILLS[2][2] - 4) / 36)
      }
      land += cliffs(x, z)
      // A flat beach first, then the land.
      h = min(far * 0.055, 2.2)
      h += (max(2.2, land) - h) * smooth((far - flat) / rise)
      const wet = river(x, z)
      if (wet < 70) h = wet < 0 ? -2.3 * smooth(-wet / 8) : min(wet * 0.16, 1) + (h - min(wet * 0.16, 1)) * smooth((wet - 4) / 62)
      const pond = ponds(x, z)
      if (pond < 60) {
        // Round the oasis and the lagoon lies sand, in the woods and the jungle green comes down to the water.
        const bank = 14 + 38 * max(coast, desert, farm), low = min(pond * 0.12, 1.4)
        h = pond < 0 ? -2.4 * smooth(-pond / 9) : low + (h - low) * smooth((pond - bank * 0.11) / bank)
        const rim = ISLE[2] + 4 * perlin2(49, x * 0.05, z * 0.05) - hypot(x - ISLE[0], z - ISLE[1])
        if (rim > -20) h = max(h, rim < 0 ? rim * 0.13 : ISLE[3] * smooth(rim / 16))
      }
    }
  }
  // What is built stands level, on the shore too, where the land has not yet risen to its height.
  if (far > -40) for (let k = 0; k < BUILT.length; k++) { const p = BUILT[k], u = x - p[0], w = z - p[1], r = p[2], side = p[4] ?? 24; if (u * u + w * w < (r + side) * (r + side)) h += (p[3] - h) * (1 - smooth((sqrt(u * u + w * w) - r) / side)) }
  if (far < 20) for (let k = 0; k < ISLANDS.length; k++) {
    const p = ISLANDS[k], a = p[0], b = p[1], r = p[2], u = x - a, w = z - b, wide = r * 1.3 + 100
    if (u * u + w * w > wide * wide) continue
    const d = sqrt(u * u + w * w), high = p[3]
    const rim = r * (1 + 0.24 * perlin2(49, a + u * 0.9 / r * 1.4, b + w * 0.9 / r * 1.4)) - d
    h = max(h, rim < 0 ? rim * 0.13 - 0.4 * smooth(-rim / 4) : min(rim * 0.09, 1.7) + max(0, high - 1.7) * smooth((rim - 8) / (r * 0.8)) * (0.8 + 0.45 * perlin2(50, x * 0.03, z * 0.03)))
    // Flat where something is built on it.
    if (p[4] && d < p[4] + 14) h += (p[5] - h) * (1 - smooth((d - p[4]) / 14))
  }
  if (far < 0) for (let k = 0; k < SUNK.length; k++) { const p = SUNK[k], d = hypot(x - p[0], z - p[1]); if (d < p[2] + 50) h += (p[3] - h) * (1 - smooth((d - p[2]) / 50)) }
  return h
}

for (const way of WAYS) for (const p of way) p[2] ??= wild(p[0], p[1])

// All ways, piece by piece, and for every square of 64 m which of them come nearer to it than NEAR: a place asks only those.
// A piece is six numbers: x, z, how far to its end along x and z, how high it is there and how much higher at its end.
const SQUARE = 64, NEAR = 42, squares = new Map()
const square = (i, j) => i * 4096 + j
function lay(line) {
  const l = { side: line.side ?? 30, half: line.half ?? 3, course: !!line.course }
  for (let k = 1; k < line.length; k++) {
    const [ax, az, ay] = line[k - 1], [bx, bz, by] = line[k]
    for (let i = floor((min(ax, bx) - NEAR) / SQUARE); i <= floor((max(ax, bx) + NEAR) / SQUARE); i++)
      for (let j = floor((min(az, bz) - NEAR) / SQUARE); j <= floor((max(az, bz) + NEAR) / SQUARE); j++) {
        const key = square(i, j)
        if (!squares.has(key)) squares.set(key, [])
        const here = squares.get(key)
        if (here.at(-1)?.line !== l) here.push({ line: l, all: [] })
        here.at(-1).all.push(ax, az, bx - ax, bz - az, ay, by - ay)
      }
  }
}
for (const line of WAYS) lay(line)
// The nearest way: how far it is, how high it runs there, over how many metres its sides go over into the land, and half as
// wide as what the first metres of it are level. Beyond NEAR metres it does not count. Then the same three of the nearest course,
// which lies on top of all the others: how far, how high, over how many metres. A course is wider than a way, and is as far as
// if it were just as wide. The first number is the nearer one of the two: that is all most of them ask for.
// The eighth is for the paint alone, and like the sixth beside the course: on it, it goes down evenly to -3 along the middle,
// and rounded there, for the land is painted from corner to corner and those lie two metres apart.
// The answer is always the same list, filled anew: read it before you ask again.
const road = [1e9, 0, 30, 3, 1e9, 1e9, 0, 1e9]
export function way(x, z) {
  road[0] = road[4] = road[5] = road[7] = 1e9; road[1] = road[6] = 0; road[2] = 30; road[3] = 3
  const some = squares.get(square(floor(x / SQUARE), floor(z / SQUARE)))
  if (!some) return road
  let near = 1e9
  for (let k = 0; k < some.length; k++) {
    const { all, line } = some[k]
    let best = 1e18, high = 0
    for (let q = 0; q < all.length; q += 6) {
      const u = all[q + 2], w = all[q + 3], dx = x - all[q], dz = z - all[q + 1]
      let t = (dx * u + dz * w) / (u * u + w * w)
      t = t > 0 ? t < 1 ? t : 1 : 0
      const a = dx - u * t, b = dz - w * t, d = a * a + b * b
      if (d < best) { best = d; high = all[q + 4] + all[q + 5] * t }
    }
    if (line.course) { const r = line.half, d = sqrt(best) - r + 3; if (d < near) { near = d; road[7] = d < 3 ? 6 * (sqrt(best + 1.44) - 1.2) / (sqrt(r * r + 1.44) - 1.2) - 3 : d; road[5] = max(0, d); road[6] = high } }
    else { const d = sqrt(best); if (d < road[4]) { road[4] = d; road[1] = high; road[2] = line.side; road[3] = line.half } }
  }
  road[0] = min(road[4], road[5])
  return road
}
// Whether a place is free of all ways, with `room` metres round it. Beside a course nothing solid stands so near that somebody
// who comes off it runs into it.
const ASIDE = 7
export function offway(x, z, room) { const r = way(x, z); return r[4] > 2.2 + room && r[5] > ASIDE + room }
// The land with the ways in it, where it is `high` without them. Right beside a course the older ways no longer count.
// The camp under the horn comes after both: its tents stand level, though a way leads up through it and a course runs by below.
const BANK = 10, LEDGE = 7
export function carried(x, z, high) {
  const r = way(x, z)
  if (r[4] < r[2] + 4) high += (r[1] - high) * (1 - smooth((r[4] - r[3]) / r[2]))
  if (r[5] < BANK + 4) high += (r[6] - high) * (1 - smooth((r[5] - 3) / BANK))
  const u = x - CAMP[0], w = z - CAMP[1], far = CAMP[2] + LEDGE
  return u * u + w * w < far * far ? high + (CAMP[3] - high) * (1 - smooth((sqrt(u * u + w * w) - CAMP[2]) / LEDGE)) : high
}
// The courses come last, for they lie as high as the land they go over with the ways that are in it.
for (const c of COURSES) {
  lay(Object.assign(laid(c, (x, z) => carried(x, z, wild(x, z))), { half: c.half, course: true }))
}
// Where snow lies: on whatever is higher than SNOWLINE, and round Howlhorn and its contest, because the dogs up
// there carry it down in buckets and will not hear a word against it. x, z, how far it is all white, how far at most.
// The owner's word: nowhere else. valley.glsl.js paints by the same numbers.
export const SNOWLINE = 78, WHITE = [-302, -688, 74, 100]
export const cold = (x, z) => 1 - smooth((hypot(x - WHITE[0], z - WHITE[1]) - WHITE[2]) / (WHITE[3] - WHITE[2]))
// Is a place on building land or on the last metres of the way to its gate, or nearer to it than `room` metres?
// Nothing grows there but grass.
const LANE = 18
const LANES = PLOTS.flatMap(({ at: [a, b, c, d], gate: [x, z] }) => [[a, b, c, d], x === a ? [a - LANE, z - 1, a, z + 1] : x === c ? [c, z - 1, c + LANE, z + 1] : z === b ? [x - 1, b - LANE, x + 1, b] : [x - 1, d, x + 1, d + LANE]])
export const claimed = (x, z, room = 0) => LANES.some(([a, b, c, d]) => x > a - room && x < c + room && z > b - room && z < d + room)
