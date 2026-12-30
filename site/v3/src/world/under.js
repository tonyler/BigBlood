import { perlin2 } from './noise.js'
import { land } from './terrain.js'
import { HILLS } from './lands.js'
import { SUMMIT } from './mountain.js'

// The dark under the hills south of the village. Like the land above it, it is asked for metre by
// metre, but every place has a floor and a ceiling: feet, wheels, wings and the picture all read the
// same numbers, so whatever fits through a passage may go through it. Heights are the world's own.
//   ROOMS  [x, z, half as wide, half as long, floor, how high]
//   WAYS   a passage: [x, z, floor, half as wide, how high] at each bend. Where its ceiling is over the land it is open to the sky.
//   POSTS  [x, z, r]                pillars left standing
//   SHAFTS [x, z, r]                holes that go up to the sky
//   MERES  [x, z, rx, rz, level, how deep]
const { sin, cos, abs, min, max, hypot, floor, ceil, exp, log, sqrt, PI } = Math
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
export const CITY = [-118, 393, 48, 37, -21, 21], HOLLOW = [-26, 446, 34, 24, -26, 24], MINE = [152, 400, 24, 15, -28, 13], GROVE = [238, 318, 32, 24, -18, 15]
export const BONES = [78, 470, 20, 13, -36, 14], TEMPLE = [-74, 486, 17, 13, -34, 13], CRYSTAL = [236, 436, 18, 14, -32, 12], HOARD = [-160, 351, 8, 7, -18.5, 6], VEIN = [153, 365, 8, 6.5, -31, 5.5], NOOK = [91, 305, 5, 4.5, -15, 4]
// Under two hills of lands.js: an old shrine in the jungle, and where the ice never melts. Planes go through both.
const [, [JX, JZ, , JY], [SX, SZ, , SY]] = HILLS
export const SHRINE = [JX, JZ, 25, 18, 3, 14], GEMS = [JX + 26, JZ - 29, 10.5, 8, 4, 8], ROOTS = [JX + 9, JZ + 32, 9.5, 8, 3, 7]
export const ICE = [SX + 8, SZ - 2, 21, 16, 18, 14.5], DEN = [SX - 27, SZ + 18, 7, 6, 33, 4.6]
// In the heart of the highest mountain: where the hole at its top ends, two nooks for two dogs, the hall, and what is behind it.
const [MX, MZ] = SUMMIT
export const LANDING = [MX, MZ - 50, 11, 9, 36, 11], NOOKS = [-1, 1].map(s => [MX + s * 8, MZ - 30.5, 2.6, 2.6, 36, 5.2])
export const THRONE = [MX, MZ - 6, 20, 16, 31, 15], VAULT = [MX, MZ + 36, 16, 12, 27, 10]
export const ROOMS = [CITY, HOLLOW, MINE, GROVE, BONES, TEMPLE, CRYSTAL, HOARD, VEIN, NOOK, SHRINE, GEMS, ROOTS, ICE, DEN, LANDING, ...NOOKS, THRONE, VAULT]
export const WAYS = [
  // Down from the way to the south, wide enough for a truck, or for a pilot with a steady paw.
  [[18, 374, 10.4, 6, 8], [6, 375, 8, 6.2, 8], [-14, 377, 2, 6.4, 8], [-34, 382, -4.5, 6.4, 8], [-54, 388, -11.5, 6.4, 8.5], [-74, 392, -18.6, 7, 9.5], [-88, 393, -21, 7.5, 11]],
  // Down from the edge of the desert: here a plane fits with room to spare.
  [[118, 556, 5.4, 10, 13], [92, 534, -1, 10.5, 13], [66, 512, -8, 10.5, 12.5], [42, 492, -14, 10.5, 12.5], [20, 474, -20, 10.5, 13], [-4, 456, -26, 11, 14]],
  [[-48, 440, -26, 8.5, 13], [-66, 424, -24.4, 8.5, 12.5], [-86, 408, -21, 9, 13]],
  // Down from the woods, on foot.
  [[259, 402, 9.6, 4.4, 6], [256, 386, 5, 4.6, 6], [252, 368, -2, 4.4, 5.6], [248, 351, -9, 4.4, 5.6], [243, 336, -16, 4.8, 6], [240, 327, -18, 5, 7]],
  // The Deep Road.
  [[0, 440, -26, 4.4, 6.5], [36, 429, -27, 3.8, 5.4], [70, 419, -27.6, 3.8, 5.2], [104, 408, -28, 3.8, 5.2], [136, 402, -28, 4.4, 6]],
  // The mine and its galleries.
  [[168, 393, -28, 2.7, 3.9], [192, 377, -26, 2.6, 3.7], [206, 352, -21.6, 2.6, 3.7], [218, 334, -18, 3.2, 4.6]],
  [[150, 390, -28, 2.6, 3.8], [150, 377, -30, 2.5, 3.6], [153, 365, -31, 2.8, 4]],
  [[170, 405, -28, 2.6, 3.8], [198, 413, -30, 2.4, 3.5]], [[198, 413, -30, 1.7, 2.4], [209, 424, -31.4, 1.35, 1.85], [221, 432, -32, 1.8, 2.6]],
  // The Tangle, from the city under the valley to the grove.
  [[-102, 364, -21, 3, 4.6], [-85, 344, -17.4, 2.4, 3.6], [-58, 336, -15, 2.3, 3.4], [-34, 346, -16, 2.5, 3.6], [-10, 334, -18, 2.5, 3.8], [16, 344, -20, 2.3, 3.4], [44, 334, -21, 2.6, 3.9], [72, 346, -22, 2.4, 3.5], [100, 336, -20.6, 2.6, 4], [128, 344, -19.4, 2.3, 3.5], [160, 326, -18.4, 2.5, 3.8], [188, 322, -18, 2.4, 3.6], [212, 318, -18, 3.2, 5]],
  [[-10, 334, -18, 2.2, 3.2], [-7, 316, -15, 2, 3], [18, 305, -14, 2.3, 3.4], [43, 313, -18, 2.1, 3], [44, 334, -21, 2.2, 3.2]],
  [[72, 346, -22, 2, 3], [85, 366, -25.6, 2.1, 3.2], [92, 386, -28, 2, 3], [100, 408, -28, 2.4, 3.6]],
  [[100, 336, -20.6, 1.9, 2.8], [105, 319, -17, 1.8, 2.6], [94, 307, -15, 2, 3]],
  [[70, 419, -27.6, 2.2, 3.2], [65, 437, -32, 2.1, 3], [71, 458, -36, 2.6, 4]],
  // Not everybody finds these.
  [[-38, 464, -26, 1.5, 2.1], [-49, 474, -30.4, 1.3, 1.85], [-60, 481, -34, 1.7, 2.6]],
  [[-146, 368, -21, 1.5, 2.1], [-153, 359, -19.2, 1.35, 1.9], [-158, 354, -18.5, 1.8, 2.6]]
]
// The passages in the hills, told from the middle of each hill and the height of the land around it.
const from = (x, z, y, way) => way.map(([a, b, h, ...more]) => [x + a, z + b, y + h, ...more])
// Behind the den the floor is ice all the way out: there one slides, wanted or not.
export const CHUTE = from(SX, SZ, SY, [[-24, 21, 8.9, 2, 3.2], [-13, 36, 4.4, 2.1, 3.3], [0, 48, 1.4, 2.2, 3.4], [7, 58.5, -2.1, 2.5, 3.8], [9.5, 64, -3.4, 3, 4.5]])
export const HILLWAYS = [
  from(JX, JZ, JY, [[70, 12, 0.3, 10.5, 13], [44, 8, -5.4, 10, 13], [20, 4, -6, 10.5, 13.5]]),
  from(JX, JZ, JY, [[-20, 3, -6, 10.5, 13.5], [-44, -1, -5.4, 10, 13], [-70, -7, 0.7, 10.5, 13]]),
  from(JX, JZ, JY, [[14, -10, -6, 2.8, 4], [21, -21, -5.2, 2.8, 4]]), from(JX, JZ, JY, [[5, 13, -6, 2.6, 3.8], [8, 25, -6, 2.8, 4]]),
  from(SX, SZ, SY, [[50, 54, -3.5, 10.5, 13], [30, 32, -5, 10, 13], [14, 8, -6, 10.5, 13.5]]),
  from(SX, SZ, SY, [[4, -10, -6, 10.5, 13.5], [-24, -31, -5, 10, 13], [-50, -53, 1.8, 10.5, 13]]),
  from(SX, SZ, SY, [[-8, -1, -6, 2.6, 3.8], [-27, -8, -1.8, 2.3, 3.4], [-41, 1, 3, 2.2, 3.2], [-38, 13, 6.6, 2.2, 3.2], [-30, 18, 8.8, 2.4, 3.4]]),
  CHUTE,
  // Through the mountain: past the door, from the hall to the vault, out at the foot, and to each nook its own long way round.
  from(MX, MZ, 0, [[0, -44, 36, 2.4, 4.4], [0, -36, 34.4, 2, 4], [0, -26, 32.4, 2, 4], [0, -19, 31, 3, 5]]),
  from(MX, MZ, 0, [[0, 7, 31, 3.4, 6], [0, 17, 29, 3.6, 6], [0, 27, 27, 4.6, 7]]),
  from(MX, MZ, 0, [[0, 45, 27, 4.6, 7], [-3, 64, 27, 4.6, 7], [-3, 84, 26.6, 4.6, 7], [-6, 104, 26.2, 4.6, 6.4], [-8, 116, 26, 4.8, 6], [-9, 125, 26, 5.2, 6]]),
  ...[-1, 1].map(s => from(MX, MZ, 0, [[s * 8, -47, 36, 1.9, 3.4], [s * 16, -40, 36, 1.7, 3], [s * 15, -31.5, 36, 1.7, 3], [s * 9, -30.5, 36, 1.9, 3.4]]))
]
export const [LOCK, NECK, ROAR, ...DETOURS] = HILLWAYS.slice(8)
for (const way of [LOCK, NECK, ROAR, ...DETOURS]) way.dark = true      // nothing glows there: whoever wants to see brings a light
// Where planes come through both hills: from one mouth to the other nothing may stand in the way.
export const LANES = [HILLWAYS[0].concat(HILLWAYS[1]), HILLWAYS[4].concat(HILLWAYS[5])]
for (const way of [...LANES, ...[0, 1, 4, 5].map(n => HILLWAYS[n])]) way.wings = true
export const POSTS = [[-140, 382, 2.4], [-96, 414, 2.1], [-128, 419, 1.8], [-36, 436, 2.2], [-14, 455, 2.5], [-44, 452, 1.5], [146, 407, 1.4], [159, 394, 1.2], [250, 310, 1.7], [233, 332, 1.3], [230, 429, 1.1], [243, 441, 1.3], [SX + 22, SZ - 11, 2.4]]
export const SHAFTS = [[221, 311, 5.6], [JX - 2, JZ - 9, 4.4]]
export const MERES = [[222, 312, 14, 12, -18.55, 4.2], [-6, 436, 9, 6.5, -26.45, 3], [JX - 15, JZ + 12, 6.5, 4, 2.7, 2]]
// Who digs so much ends up somewhere: the square of the map that has caves under it, and one for each
// of the hills. On the maps below they lie side by side; `col` is where a square begins, `cap` is higher than all of it.
export const REALM = [-180, 286, 288, 572]
const square = (x, z, far, col, cap) => ({ x0: x - far, z0: z - far, x1: x + far, z1: z + far, col, cap })
export const PLACES = [{ x0: REALM[0], z0: REALM[1], x1: REALM[2], z1: REALM[3], col: 0, cap: 16 }, square(JX, JZ, 84, 480, 31), square(SX, SZ, 84, 672, 50), { x0: MX - 37, z0: MZ - 78, x1: MX + 37, z1: MZ + 130, col: 864, cap: 50 }]
export const W = 864 + 75, D = REALM[3] - REALM[1] + 1
// Which of them a place is in, and which one a column of the maps belongs to.
export function realm(x, z) { for (let n = 0; n < PLACES.length; n++) { const p = PLACES[n]; if (x >= p.x0 && z >= p.z0 && x < p.x1 && z < p.z1) return p } return null }
export const owner = i => PLACES.findLast(p => i >= p.col)
// At each metre: how far from the wall, floor, ceiling, how far inside a shaft, the land above.
export const open = new Float32Array(W * D), low = new Float32Array(W * D), over = new Float32Array(W * D), shaft = new Float32Array(W * D), top = new Float32Array(W * D)
const T = 16, TW = ceil(W / T), TD = ceil(D / T), done = new Uint8Array(TW * TD)
const SOLID = -9, NARROW = 1.15           // lower than this nobody gets in

const parts = [...ROOMS.map(o => ({ o, box: [o[0] - o[2], o[1] - o[3], o[0] + o[2], o[1] + o[3]] })),
  ...[...WAYS, ...HILLWAYS].flatMap(way => way.slice(1).map((b, i) => { const a = way[i], r = max(a[3], b[3]); return { a, b, box: [min(a[0], b[0]) - r, min(a[1], b[1]) - r, max(a[0], b[0]) + r, max(a[1], b[1]) + r] } }))]
const wave = (seed, x, z, s) => perlin2(seed, x * s, z * s)
function dig(tile) {
  done[tile] = 1
  const i0 = floor(tile / TD) * T, j0 = tile % TD * T, i1 = min(W, i0 + T), j1 = min(D, j0 + T), pad = 9
  const own = owner(i0), X0 = own.x0 - own.col, Z0 = own.z0
  const near = parts.filter(({ box: [a, b, c, d] }) => a - pad < X0 + i1 && c + pad > X0 + i0 && b - pad < Z0 + j1 && d + pad > Z0 + j0)
  if (!near.length) { for (let i = i0; i < i1; i++) open.fill(SOLID, i * D + j0, i * D + j1); return }
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
    const k = i * D + j, x = X0 + i, z = Z0 + j, h = top[k] = land(x, z)
    open[k] = SOLID; low[k] = h; over[k] = h; shaft[k] = SOLID
    let sum = 0, f = 0, up = 0, rough = 0
    for (const { o, a, b } of near) {
      let s, y, high, much
      if (o) { const u = (x - o[0]) / o[2], w = (z - o[1]) / o[3], r = hypot(u, w); s = r < 0.02 ? min(o[2], o[3]) : r * (1 - r) / hypot(u / o[2], w / o[3]); s = min(s, min(o[2], o[3])); y = o[4]; high = o[5]; much = min(1.5, o[3] * 0.12) } else {
        const u = b[0] - a[0], w = b[1] - a[1], t = clamp(((x - a[0]) * u + (z - a[1]) * w) / (u * u + w * w), 0, 1), r = mix(a[3], b[3], t)
        s = r - hypot(x - a[0] - u * t, z - a[1] - w * t); y = mix(a[2], b[2], t); high = mix(a[4], b[4], t); much = min(1, r * 0.13)
      }
      const e = exp(clamp(1.3 * s, -40, 40))
      sum += e; f += e * y; up += e * high; rough += e * much
    }
    f /= sum; up /= sum; rough /= sum
    let w = log(sum) / 1.3 + rough * (wave(311, x, z, 0.13) * 1.1 + wave(312, x, z, 0.31) * 0.6)
    for (const [a, b, r] of POSTS) { const d = hypot(x - a, z - b); if (d < r + 9) w = min(w, d - r * (1 + 0.5 * wave(313, x, z, 0.4))) }
    if (w < -7) continue
    // Streets are level; what nobody ever swept is not.
    f += min(0.16, rough * 0.3) * wave(314, x, z, 0.27)
    for (const [a, b, rx, rz, , deep] of MERES) { const d = hypot((x - a) / rx, (z - b) / rz); if (d < 1) f -= deep * smooth(1.7 * (1 - d)) }
    const t = clamp(w / (up * 0.8), 0, 1)
    open[k] = max(SOLID, w); low[k] = f
    over[k] = min(h + 8, f + up * (0.3 + 0.7 * sqrt(1 - (1 - t) ** 2)) * (1 + 0.1 * smooth(up / 8) * wave(315, x, z, 0.16)))
    for (const [a, b, r] of SHAFTS) { const d = hypot(x - a, z - b); if (d < r + 8) shaft[k] = max(shaft[k], r - d + 0.9 * wave(316, x, z, 0.35)) }
  }
}
// All of it, a bit at a time: false once there is nothing left to dig.
let next = 0
export function digging(many = 1) { for (; many > 0 && next < done.length; next++) if (!done[next]) { dig(next); many-- } return next < done.length }

// Or somebody else has dug it all: the maps as they are, see graphics/carver.js.
export const maps = () => ({ open, low, over, shaft, top })
export function dug(all) { for (const [k, map] of Object.entries(maps())) map.set(all[k]); done.fill(1); next = done.length }

// What the last asked place is like.
export const at = { w: SOLID, f: 0, c: 0, v: SOLID }
export function cave(x, z) {
  const own = realm(x, z)
  if (!own) return at.w = SOLID
  const X0 = own.x0 - own.col, Z0 = own.z0, i = floor(x) - X0, j = floor(z) - Z0
  if (!done[floor(i / T) * TD + floor(j / T)]) dig(floor(i / T) * TD + floor(j / T))
  if ((i + 1) % T === 0 || (j + 1) % T === 0) for (const [a, b] of [[1, 0], [0, 1], [1, 1]]) { const t = floor((i + a) / T) * TD + floor((j + b) / T); if (!done[t]) dig(t) }
  const k = i * D + j
  if (open[k] <= -7 && open[k + D + 1] <= -7) return at.w = SOLID
  const u = x - X0 - i, w = z - Z0 - j, a = (1 - u) * (1 - w), b = (1 - u) * w, c = u * (1 - w), d = u * w
  at.w = open[k] * a + open[k + 1] * b + open[k + D] * c + open[k + D + 1] * d
  at.c = over[k] * a + over[k + 1] * b + over[k + D] * c + over[k + D + 1] * d
  at.v = shaft[k] * a + shaft[k + 1] * b + shaft[k + D] * c + shaft[k + D + 1] * d
  // The floor is drawn in the same two triangles.
  at.f = u + w < 1 ? low[k] * (1 - u - w) + low[k + D] * u + low[k + 1] * w : low[k + D + 1] * (u + w - 1) + low[k + D] * (1 - w) + low[k + 1] * (1 - u)
  return at.w
}
// Which height carries whoever is at a height of `y`, where the land lies at `h`. Who does not say
// how high it is stands on the land, or on the floor where the cave is open to the sky.
export function bottom(x, z, h, y) {
  if (cave(x, z) <= -3 || at.f >= h) return h
  if (at.w > 0) return at.v > 0 || at.c >= h || y < (at.c + h) / 2 ? at.f : h
  return h - at.f > 0.4 && y < max(h - 1.5, (at.f + h) / 2) ? at.f : h
}
// Whether a place is in the cave and not on the land above it. Without a height: whether the sky looks in there.
export function below(x, z, y = -1e9) {
  const own = realm(x, z)
  if (!own || y > own.cap) return false
  const h = land(x, z)
  return bottom(x, z, h, y === -1e9 ? undefined : y) < h - 0.3 && y < h - 0.3
}
// How high the ceiling hangs there; the sky is far.
export function roof(x, z, y) { if (!(y < 50) || cave(x, z) <= 0) return 1e9; const h = land(x, z), { v, c, f } = at; return v > 0 || c >= h || f >= h || y > (c + h) / 2 ? 1e9 : c }
// Still water down there: its height, or null.
export function mere(x, z) { for (const [a, b, rx, rz, level] of MERES) if (hypot((x - a) / rx, (z - b) / rz) < 1.1) return level; return null }
// How deep the hole in the land is there: above 0 there is none of it.
export function hole(x, z) { if (cave(x, z) < -2) return -9; const h = land(x, z), { w, c, v, f } = at; return min(w, max(c - h, v), (h - f) * 2) }

// The places in front of the mouths [x, z, r], and whether nothing may grow at a place because of them.
export const DOORS = [[20, 374, 11], [120, 558, 15], [260, 405, 8], [JX + 66, JZ + 11, 14], [JX - 66, JZ - 7, 14], [SX + 47, SZ + 52, 14], [SX - 47, SZ - 50, 14], [SX + 8, SZ + 61, 6], [MX - 8.5, MZ + 119, 8]]
// The mouths as passages from outside to inside, and where in each of them the sky ends: there is the
// broken edge of the land (see mouths.js). Where: x, z, the way out as a unit u, w, how wide, how high the land lies.
export const MOUTHS = [WAYS[0], WAYS[1], WAYS[3], HILLWAYS[0], [...HILLWAYS[1]].reverse(), HILLWAYS[4], [...HILLWAYS[5]].reverse(), [...CHUTE].reverse(), [...ROAR].reverse()]
let all = null
export const lips = () => all ??= MOUTHS.map(way => {
  for (let k = 1; k < way.length; k++) {
    const [ax, az, , r] = way[k - 1], [bx, bz, , q] = way[k], l = hypot(bx - ax, bz - az), u = (ax - bx) / l, w = (az - bz) / l
    for (let d = 0; d < l; d += 0.5) { const x = ax - u * d, z = az - w * d; if (cave(x, z) < 0.5) continue; const { c, f } = at, h = land(x, z); if (f < h - 2 && c < h - 0.05) return { x, z, u, w, r: mix(r, q, d / l), y: h, f } }
  }
})
// Whether the floor is ice there, for whoever stands on it at a height of `y`.
export function slick(x, z, y) {
  if (z > SZ + 80 || z < SZ + 16 || x < SX - 30 || x > SX + 22 || !below(x, z, y)) return false
  for (let i = 1; i < CHUTE.length; i++) { const [ax, az] = CHUTE[i - 1], [bx, bz] = CHUTE[i], u = bx - ax, w = bz - az, t = clamp(((x - ax) * u + (z - az) * w) / (u * u + w * w), i > 1 ? 0 : 0.18, 1); if (hypot(x - ax - u * t, z - az - w * t) < 5) return true }
  return false
}
export function mouth(x, z, room = 0) {
  if (!PLACES.some(p => x > p.x0 - 9 && z > p.z0 - 9 && x < p.x1 + 9 && z < p.z1 + 9)) return false
  if (DOORS.some(([a, b, r]) => hypot(x - a, z - b) < r + room)) return true
  const r = room + 0.7
  for (let i = 0; i < 9; i++) if (hole(x + (i ? r * sin(i * PI / 4) : 0), z + (i ? r * cos(i * PI / 4) : 0)) > -0.25) return true
  return false
}

// The stone, to bump into: posts half a metre wide wherever there is no room, up to just under the
// land, and low ceilings. Made when somebody comes near, for one square of blocks.js at a time.
export const CELL = 8
export function stones(i, j) {
  const x0 = i * CELL - 1, z0 = j * CELL - 1, M = (CELL + 2) * 2, kind = new Int16Array(M * M), deep = new Float32Array(M * M), out = []
  if (!PLACES.some(p => x0 <= p.x1 && z0 <= p.z1 && x0 + CELL + 2 >= p.x0 && z0 + CELL + 2 >= p.z0)) return out
  for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) {
    const x = x0 + (a + 0.5) / 2, z = z0 + (b + 0.5) / 2, w = cave(x, z)
    if (w < -2.6) continue
    const { f, c, v } = at, h = land(x, z), k = a * M + b
    if (f > h - 0.12) continue
    const sky = v > 0 || c >= h
    deep[k] = f
    if (w <= 0 || !sky && c - f < NARROW) kind[k] = 1
    else if (!sky && c - f < 3.4) kind[k] = 100 + floor((c + 60) * 4)
  }
  const shape = { at: (x, z) => land(x, z) - 0.06 }
  for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) {
    const own = kind[a * M + b]
    if (!own) continue
    let w = 1, d = 1
    while (b + w < M && kind[a * M + b + w] === own) w++
    grow: while (a + d < M) { for (let q = 0; q < w; q++) if (kind[(a + d) * M + b + q] !== own) break grow; d++ }
    let least = 1e9
    for (let p = 0; p < d; p++) for (let q = 0; q < w; q++) { const k = (a + p) * M + b + q; least = min(least, deep[k]); kind[k] = 0 }
    const box = [x0 + a / 2, z0 + b / 2, x0 + (a + d) / 2, z0 + (b + w) / 2, own === 1 ? least - 1 : (own - 100) / 4 - 60, 0, 0, 0, shape]
    box.rock = true                // nobody stands on it: over it lies the land
    out.push(box)
  }
  return out
}
