import { perlin2 } from './noise.js'

// The lands around the valley, two and a half kilometres across: the coast in the east with its bay and
// islands, woods in the south with a small desert in their midst, jungle in the west, snowy
// mountains in the north. All of it is a formula, so nothing is loaded and everybody walks on the same ground.
const { abs, hypot, max, min, sqrt } = Math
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
const DEEP = -22, COAST = 1150

// Where the land rises out of the bay: x, z, how wide, how high.
export const ISLANDS = [
  [520, -30, 24, 2.6], [560, 150, 34, 5], [650, 60, 72, 13], [700, -330, 62, 9], [830, -160, 112, 36],
  [880, 240, 88, 11], [1090, 40, 150, 27], [1120, 420, 110, 19], [1130, -330, 96, 14], [960, -30, 40, 8]
]
// Level places for what is built out there: x, z, how wide, how high.
export const SITES = [[60, 640, 84, 5], [-110, 790, 58, 6], [215, 800, 50, 6], [-760, -150, 52, 9], [-462, -12, 20, 10],
  // Hamlets: in the woods, by the sea, in the mountains, on the jungle river.
  [-262, 420, 34, 10], [340, -228, 32, 2.8], [-250, -330, 32, 24], [-905, 146, 32, 2]]
// Hills like all the others, with grass, trees and snow on them: x, z, how wide the foot, how high it
// lies, how much the top rises over it, from how far out, and over how many metres. Under the second
// and the third there is a cave, see under.js.
export const HILLS = [[300, 470, 46, 9, 6.5, 43, 40], [-620, 300, 64, 9, 15, 67, 40], [240, -420, 64, 24, 18, 67, 40]]
// Level places at the bottom of the bay, where a city went under: x, z, how wide, how high.
export const SUNK = [[800, 105, 78, -15], [598, -168, 44, -11]]
// What floats in the sky: x, z, how wide, how high.
export const SKY = [-40, 330, 70, 96]
// The runway up there, along z: its middle, how high its planks are, how wide and how long.
export const DECK = { x: SKY[0] - 53, z: SKY[1] + 4, y: SKY[3] - 0.93, wide: 9, long: 58 }
// How far a place is from the clearing in the woods below it, with the balloon and the path to it.
export const lift = (x, z) => min(hypot(x - SKY[0] - 27, z - SKY[1]) - 3.3, hypot(x + 4, z - 322) - 2.2, hypot(x - max(-10, min(12, x)), z - SKY[1]) - 1.2, hypot(x + 4, z - max(322, min(330, z))) - 0.8)
// Where the rope bridge stands: nothing may grow there.
export const cleared = (x, z) => abs(z + 20) < 4.5 && x > -640 && x < -522
export const OASIS = { x: -120, z: 520, r: 21 }
// The river of the jungle, from the foot of the mountains to the western sea.
export const RIVER = [[-420, -430], [-470, -260], [-540, -110], [-600, 40], [-740, 130], [-900, 90], [-1060, 20], [-1230, 90], [-1420, 160], [-1600, 90], [-1900, 130]]
// The ways out of the valley, and on beyond the river, bend by bend: x, z and height; without one the way lies as the land does.
const WAYS = [
  [[62, 106, 1], [82, 106, 1], [104, 110, 2.6], [150, 114, 6], [205, 110, 7.5], [262, 122], [330, 108], [398, 112]],
  [[20, 167, 1], [22, 184, 1.6], [16, 206, 4], [6, 262, 7], [14, 330], [44, 440], [56, 540]],
  [[-25, 106, 1], [-36, 114, 1], [-52, 121, 1], [-78, 122, 1.2], [-120, 130, 4], [-205, 124, 7], [-300, 132], [-420, 96], [-470, 24], [-500, -8], [-531, -20]],
  [[-634, -20], [-672, -52], [-704, -112], [-738, -150]],
  // To the hamlets: in the woods, by the sea, in the mountains, on the jungle river.
  [[14, 330], [-60, 336], [-140, 336], [-200, 350], [-236, 400], [-250, 412]],
  [[330, 108], [342, 40], [342, -40], [344, -120], [356, -190], [363, -224]],
  [[-445, 60, 11], [-400, 20], [-372, -40], [-372, -140], [-384, -220], [-370, -290], [-320, -318], [-272, -327]],
  [[-470, 24], [-540, 60], [-600, 110], [-700, 175], [-760, 165], [-860, 150], [-900, 153]]
]

// The nearest point of a line through many bends: [how far, how high there].
function along(line, x, z) {
  let best = 1e9, high = 0
  for (let k = 1; k < line.length; k++) {
    const [ax, az, ah] = line[k - 1], [bx, bz, bh] = line[k], u = bx - ax, w = bz - az
    const t = clamp(((x - ax) * u + (z - az) * w) / (u * u + w * w), 0, 1), d = (x - ax - u * t) ** 2 + (z - az - w * t) ** 2
    if (d < best) { best = d; high = ah + (bh - ah) * t }
  }
  return [sqrt(best), high]
}
const box = (line, pad) => [min(...line.map(p => p[0])) - pad, min(...line.map(p => p[1])) - pad, max(...line.map(p => p[0])) + pad, max(...line.map(p => p[1])) + pad]
const inside = (b, x, z) => x > b[0] && z > b[1] && x < b[2] && z < b[3]

// The desert lies around the pyramids and the oasis; how far it reaches from its middle.
const DESERT = { x: 45, z: 690, r: 285 }
// How much of a place belongs to each land; together 1.
export const lot = { coast: 0, desert: 0, woods: 0, jungle: 0, alps: 0 }
export function lands(x, z) {
  const u = x + 70 * perlin2(41, x * 0.0045, z * 0.0045), w = z + 70 * perlin2(42, x * 0.0045, z * 0.0045)
  const share = (s, a, b, c) => smooth((s - max(a, b, c)) / 220 + 0.5)
  const e = share(u, -u, w, -w), s = share(w, -w, u, -u), j = share(-u, u, w, -w), n = share(-w, w, u, -u), all = e + s + j + n || 1
  lot.coast = e / all; lot.jungle = j / all; lot.alps = n / all
  // The knoll stands in the woods, whatever the desert does.
  const dry = s && smooth((DESERT.r - hypot(u - DESERT.x, w - DESERT.z)) / 90 + 0.5) * smooth(hypot(x - HILLS[0][0], z - HILLS[0][1]) / 60 - 0.9)
  lot.desert = s / all * dry; lot.woods = s / all * (1 - dry)
  return lot
}

// Metres from the sea, negative out in it, without the islands.
const cape = z => 420 + 1180 * smooth((abs(z - 30) - 250) / 520)
export function inland(x, z) {
  const out = max(abs(x), abs(z))
  // Where the two sides meet the sea is deep everywhere.
  const round = COAST - (x ** 4 + z ** 4) ** 0.25 + 60 * perlin2(43, x * 0.003, z * 0.003) - 200 * smooth((out - REACH + 140) / 80)
  if (x < 200) return round
  const bend = (cape(z + 4) - cape(z - 4)) / 8
  return min(round, (cape(z) - x + 34 * perlin2(44, x * 0.007, z * 0.007) + 9 * perlin2(45, x * 0.03, z * 0.03)) / hypot(1, bend))
}
const banks = box(RIVER, 90)
// Metres from the river's edge, negative in it.
export function river(x, z) {
  if (!inside(banks, x, z)) return 90
  return along(RIVER, x + 14 * perlin2(46, x * 0.012, z * 0.012), z + 14 * perlin2(47, x * 0.012, z * 0.012))[0] - 11
}

function dunes(x, z) {
  // Long crests that the west wind pushed up, and small ones across them.
  const a = 1 - min(1, abs(perlin2(51, x * 0.0085 + z * 0.002, z * 0.0048)) * 2), b = 1 - min(1, abs(perlin2(52, x * 0.021, z * 0.013 + x * 0.004)) * 2)
  return 4 + 5 * perlin2(53, x * 0.0022, z * 0.0022) + 13 * a * a * (0.55 + 0.6 * perlin2(54, x * 0.004, z * 0.004)) + 2.4 * b * b
}
function peaks(x, z) {
  const a = 1 - min(1, abs(perlin2(61, x * 0.0036, z * 0.0036)) * 1.9), b = 1 - min(1, abs(perlin2(62, x * 0.011, z * 0.011)) * 1.9), far = smooth((-z - 180) / 500)
  return 12 + 26 * far + (30 + 62 * far) * a * a * (0.7 + 0.5 * perlin2(63, x * 0.002, z * 0.002)) + 13 * b * b * a + 3 * perlin2(64, x * 0.05, z * 0.05)
}
const hills = (x, z) => 6 + 5 * perlin2(71, x * 0.006, z * 0.006) + 2.2 * perlin2(72, x * 0.019, z * 0.019)
const wood = (x, z) => 9 + 11 * perlin2(81, x * 0.0048, z * 0.0048) + 5 * perlin2(82, x * 0.014, z * 0.014) + 1.1 * perlin2(83, x * 0.05, z * 0.05)

const groves = (x, z) => 9 + 9 * perlin2(91, x * 0.0052, z * 0.0052) + 3.6 * perlin2(92, x * 0.016, z * 0.016) + 0.7 * perlin2(93, x * 0.06, z * 0.06)

// The height of the land out there, without the ways.
export function wild(x, z) {
  const far = inland(x, z)
  let h = DEEP
  if (far > -520) {
    if (far < 0) h = max(DEEP, far * 0.052 - 0.5 * smooth(-far / 6))
    else {
      const { coast, desert, woods, jungle, alps } = lands(x, z)
      let land = 0
      if (coast > 0) land += coast * hills(x, z)
      if (desert > 0) land += desert * dunes(x, z)
      if (woods > 0) land += woods * groves(x, z)
      if (jungle > 0) land += jungle * wood(x, z)
      if (alps > 0) land += alps * peaks(x, z)
      for (const [a, b, r, high] of SITES) { const d = hypot(x - a, z - b); if (d < r + 60) land += (high - land) * (1 - smooth((d - r) / 60)) }
      for (const [a, b, r, high, more, foot, steep] of HILLS) {
        const u = x - a, w = z - b, d = hypot(u, w)
        if (d > r + 60) continue
        // No two sides of it are the same.
        const out = foot - d + smooth(d / 20) * smooth((foot - d) / 8) * 11 * perlin2(55, u * 0.035 + 7, w * 0.035), up = smooth(out / steep)
        land += (high - land) * (1 - smooth((d - r) / 60)) + up * (more + more * 0.2 * perlin2(56, u * 0.05, w * 0.05) + 0.8 * perlin2(57, u * 0.16, w * 0.16))
      }
      // A flat beach first, then the land.
      h = min(far * 0.055, 2.2)
      h += (max(2.2, land) - h) * smooth((far - 34) / 130)
      const wet = river(x, z)
      if (wet < 70) h = wet < 0 ? -2.3 * smooth(-wet / 8) : min(wet * 0.16, 1) + (h - min(wet * 0.16, 1)) * smooth((wet - 4) / 62)
      const pond = hypot(x - OASIS.x, z - OASIS.z) - OASIS.r + 3 * perlin2(48, x * 0.05, z * 0.05)
      if (pond < 60) h = pond < 0 ? -2.4 * smooth(-pond / 9) : min(pond * 0.12, 1.4) + (h - min(pond * 0.12, 1.4)) * smooth((pond - 6) / 52)
    }
  }
  if (far < 20 && x > 440 && x < 1600 && abs(z) < 640) for (const [a, b, r, high] of ISLANDS) {
    const u = x - a, w = z - b, d = hypot(u, w)
    if (d > r + 170) continue
    const rim = r * (1 + 0.24 * perlin2(49, a + u * 0.9 / r * 1.4, b + w * 0.9 / r * 1.4)) - d
    h = max(h, rim < 0 ? rim * 0.13 - 0.4 * smooth(-rim / 4) : min(rim * 0.09, 1.7) + max(0, high - 1.7) * smooth((rim - 8) / (r * 0.8)) * (0.8 + 0.45 * perlin2(50, x * 0.03, z * 0.03)))
  }
  if (far < 0) for (const [a, b, r, high] of SUNK) { const d = hypot(x - a, z - b); if (d < r + 50) h += (high - h) * (1 - smooth((d - r) / 50)) }
  return h
}

for (const way of WAYS) for (const p of way) p[2] ??= wild(p[0], p[1])
const around = WAYS.map(way => box(way, 40))
// The nearest way out of the valley: how far it is, and how high it runs there.
const none = [1e9, 0]
export function way(x, z) {
  let best = none
  for (let k = 0; k < WAYS.length; k++) if (inside(around[k], x, z)) { const one = along(WAYS[k], x, z); if (one[0] < best[0]) best = one }
  return best
}
// 1 where snow may lie, low down as well: north of the valley, and not on its shoulders.
export const cold = (x, z) => smooth((-z - max(0, abs(x) - 90)) / 58)
