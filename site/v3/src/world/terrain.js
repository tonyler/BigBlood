import { perlin2 } from './noise.js'
import { level } from './air.js'
import { below, bottom, mere } from './under.js'
import { SEA, SNOWLINE, SPOTS, carried, clamp, cold, inland, lands, smooth, way, wild, wrap } from './lands.js'

// The land: a 400 m square of metre cells. The meadow in the middle is the first Sunvale's;
// north of it a trail climbs the first mountain, south of it lies the village. What lies beyond
// that square is in lands.js; heights, water and snow of both are asked for here.
export const SIZE = 401, HALF = 200, BOUND = 54
export const POOLS = [{ x: -12, z: -15, y: -2.46 }, { x: 28, z: 24, y: 0.6 }]
// The lake beside the village has the shape of a pool, `k` times as wide, and is deep enough to swim.
export const LAKE = { x: -47, z: 88, y: 0.35, k: 3.2, deep: 3.1 }
export const PONDS = [...POOLS, LAKE]
export const FIELDS = [{ x: 8, z: -20 }, { x: -24, z: 14 }]
export { clamp, smooth }
const outland = (x, z) => x < -HALF || z < -HALF || x >= HALF || z >= HALF

export const trail = z => 4.8 * Math.sin(z * 0.145) + 1.5 * Math.sin(z * 0.31)

// The same trail, straightened where it becomes the village's main street.
export const road = z => trail(z) * (1 - smooth((z - 54) / 14))

// Shared shoreline field for the shallow pools and their reed beds. Below 1 is water.
// `y`: how high whoever asks is, for there are caves under the hills, with water of their own.
export const shore = (x, z, y) => !outland(x, z) ? brim(x, z) : below(x, z, y) ? clamp(1 + 1.7 * (ground(x, z, y) - (mere(x, z) ?? -99)), 0, 4) : clamp(1 + 1.7 * (land(x, z) - SEA), 0, 4)
function brim(x, z) {
  if (z > 50) {
    const a = (x - LAKE.x) / LAKE.k, b = (z - LAKE.z) / LAKE.k, c = a + 0.58 * Math.sin(b * 0.86)
    return Math.abs(a) > 10 || Math.abs(b) > 10 ? 4 : c * c * 0.024 + b * b * 0.038
  }
  const dx = x < 0 ? x + 12 : x - 28, dz = x < 0 ? z + 15 : z - 24
  if (Math.abs(dx) > 10 || Math.abs(dz) > 10) return 4
  const u = dx + 0.58 * Math.sin(dz * 0.86)
  return (u * u * 0.024 + dz * dz * 0.038) * (1 + 0.12 * Math.sin(x * 1.14 + z * 0.44))
}
// How high the water stands. Who says how high it is itself, `y`, is told of the air at the bottom of the sea as well.
export const pool = (x, z = 0, y = SEA + 1) => outland(x, z) ? below(x, z, y) ? mere(x, z) ?? -99 : level(x, z, y) : z > 50 ? LAKE.y : x < 0 ? -2.46 : 0.6
export const crops = (x, z) =>
  (Math.abs(x - 8) < 6 && Math.abs(z + 20) < 5.5) || (Math.abs(x + 24) < 6 && Math.abs(z - 14) < 5.5)

// The way up the mountain: x, z and height at each bend. It ends on the higher summit.
export const CLIMB = [[-3.5, -57, -1.5], [14, -64, 2.6], [33, -72, 6.6], [20, -81, 10.4], [-2, -84.5, 15], [-26, -87, 20.6], [-41, -94, 25.2], [-33, -102, 29.6], [-19, -104, 34]]
// How far a place is from that path, and how high the path runs there.
export function pathway(x, z) {
  let best = 1e9, high = 0
  if (z < -50 && z > -116) for (let k = 1; k < CLIMB.length; k++) {
    const [ax, az, ah] = CLIMB[k - 1], [bx, bz, bh] = CLIMB[k], u = bx - ax, w = bz - az
    const t = clamp(((x - ax) * u + (z - az) * w) / (u * u + w * w), 0, 1), d = Math.hypot(x - ax - u * t, z - az - w * t)
    if (d < best) { best = d; high = ah + (bh - ah) * t }
  }
  return [best, high]
}
// Flat ground for the village: how far outside of it a place is.
const VALE = { x: 70, from: 40, to: 173, y: 1 }
const outside = (x, z) => Math.max(Math.abs(x) - VALE.x, VALE.from - z, z - VALE.to)

// Behind the market's houses a bank goes down from the old meadow at once, elsewhere it takes its time.
function vale(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z)), quarter = smooth((x - 12) / 8) * smooth((78 - x) / 8), vale = smooth((z - 57) / (15 - 11.5 * quarter))
  let meadow = 2.8 * Math.sin(x * 0.095 + 0.2) + 1.53 * Math.sin(z * 0.136 + 0.45) + 2.5 * perlin2(754, x * 0.04, z * 0.04)
  if (vale > 0) meadow += (VALE.y - meadow) * vale
  const bank = brim(x, z)
  if (bank < 2.2) {
    const blend = clamp((bank - 1.42) / 0.78, 0, 1), under = Math.max(0, 1 - bank)
    return meadow * blend + (1 - blend) * ((z > 50 ? LAKE.y : pool(x)) + 0.58 * (bank - 1) - (z > 50 ? LAKE.deep * under * under : 0))
  }
  const south = outside(x, z), far = Math.min(edge - 61, south)
  if (far <= 0) return meadow
  const ridge = clamp(far * (south < edge - 61 ? 0.045 : 0.024), 0, 1)
  // Broken spurs below a pair of taller summits on the north rim. The mountain with the path is smoother.
  const mild = z < 0 ? smooth(1.6 - Math.hypot((x + 4) / 46, (z + 88) / 30)) : 0
  const spurs = (Math.abs(perlin2(754, x * 0.077, z * 0.049)) * 9 + perlin2(754, z * 0.18, x * 0.22) * 2.7) * (1 - 0.72 * mild)
  const peaks = 16 + 17 * perlin2(754, x * 0.025, z * 0.026) + Math.max(0, edge - 150) * 0.35
  const twin = Math.max(34 - Math.abs(x + 18) * 0.94, 30 - Math.abs(x - 3) * 0.81) - Math.abs(z + 103) * 0.72
  const east = 27 - Math.abs(x - 51) * 0.68 - Math.abs(z + 98) * 0.75
  const rock = meadow * (1 - ridge) + ridge * (Math.max(peaks, Math.max(twin, east)) - spurs)
  const path = pathway(x, z), near = path[0], high = path[1], beside = 1 - smooth((near - 1.8) / 6)
  return beside > 0 ? rock + (Math.max(meadow, high) - rock) * beside : rock
}
const RIM = SPOTS.filter(([x, z, r]) => Math.max(Math.abs(x), Math.abs(z)) - r < 320)
// The valley's rim goes over into the lands behind it, and three ways lead out through it.
export function hill(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z)), far = smooth((edge - 150) / 170)
  let high = far < 1 ? vale(x, z) : 0
  if (far > 0) high += (wild(x, z) - high) * far
  // No water in the hills themselves.
  if (edge > 150 && Math.hypot(x, z) < 345) high = Math.max(high, 1.5 - 30 * (1 - smooth((edge - 150) / 40)))
  // What stands in these hills stands level: what lies further out is made so in lands.js.
  if (far > 0 && far < 1) for (const [a, b, r, h] of RIM) { const d = Math.hypot(x - a, z - b); if (d < r + 24) high += (h - high) * (1 - smooth((d - r) / 24)) }
  return carried(x, z, high)
}

// Heights at the metre corners, worked out once and shared by the mesh and the feet.
export const heights = new Float32Array(SIZE * SIZE)
for (let a = 0; a < SIZE; a++) for (let b = 0; b < SIZE; b++) heights[a * SIZE + b] = hill(a - HALF, b - HALF)
// The two meadow pools were ankle deep. This digs out their middles, so one can swim there too.
export function dig() {
  for (const p of POOLS) for (let x = p.x - 9; x <= p.x + 9; x++) for (let z = p.z - 9; z <= p.z + 9; z++) {
    const under = 1 - shore(x, z)
    if (under > 0) heights[(x + HALF) * SIZE + z + HALF] = hill(x, z) - 1.35 * under * under
  }
}
// Outside it is worked out when somebody comes near, in squares of 50 m with a corner every other metre.
export const TILE = 50, STEP = 2
const ROW = TILE / STEP + 1, MANY = 900, tiles = new Map()
let last = null
function tile(i, j) {
  if (last && last.i === i && last.j === j) return last.high
  const key = i * 4096 + j
  let t = tiles.get(key)
  if (!t) {
    t = { i, j, high: new Float32Array(ROW * ROW) }
    for (let a = 0, k = 0; a < ROW; a++) for (let b = 0; b < ROW; b++) t.high[k++] = hill(i * TILE + a * STEP, j * TILE + b * STEP)
    // The oldest go when there are many.
    if (tiles.size >= MANY) for (const old of tiles.keys()) { tiles.delete(old); if (tiles.size < MANY * 0.8) break }
    tiles.set(key, t)
  }
  last = t
  return t.high
}
const node = (x, z) => heights[clamp(x + HALF, 0, SIZE - 1) * SIZE + clamp(z + HALF, 0, SIZE - 1)]

// What carries one there. Whoever is under the land says how high it is, `y`, and gets the floor of the cave.
export function ground(x, z, y) {
  const h = land(x, z)
  return outland(x, z) ? bottom(x, z, h, y) : h
}
// The land itself. Match the two triangles of each square.
export function land(x, z) {
  if (outland(x, z)) {
    x = wrap(x); z = wrap(z)
    const i = Math.floor(x / TILE), j = Math.floor(z / TILE), high = tile(i, j), p = (x - i * TILE) / STEP, q = (z - j * TILE) / STEP
    const a = Math.min(ROW - 2, Math.floor(p)), b = Math.min(ROW - 2, Math.floor(q)), u = p - a, w = q - b, k = a * ROW + b
    return u + w < 1 ? high[k] * (1 - u - w) + high[k + ROW] * u + high[k + 1] * w : high[k + ROW + 1] * (u + w - 1) + high[k + ROW] * (1 - w) + high[k + 1] * (1 - u)
  }
  const a = Math.floor(x), b = Math.floor(z), u = x - a, w = z - b
  const l = node(a + 1, b), r = node(a, b + 1)
  return u + w < 1
    ? node(a, b) * (1 - u - w) + l * u + r * w
    : node(a + 1, b + 1) * (u + w - 1) + l * (1 - w) + r * (1 - u)
}

// Which way the ground rises, in metres per metre.
export const slope = (x, z, y) => [(ground(x + 0.5, z, y) - ground(x - 0.5, z, y)), (ground(x, z + 0.5, y) - ground(x, z - 0.5, y))]
// How deep the snow lies, 0 to 1. Trodden snow is firm. Only the mountains of the north-west are high enough.
export function snow(x, z) {
  if (z > -450 || x > 0 || x < -700) return 0
  const near = cold(x, z), y = ground(x, z)
  if (y < SNOWLINE - 6 && !near) return 0
  const [u, w] = slope(x, z)
  return Math.max(near, smooth((y + 5 / Math.sqrt(1 + u * u + w * w) - SNOWLINE - 2) / 5)) * (0.3 + 0.7 * smooth((way(x, z)[0] - 1.2) / 1.2))
}
// What lies outside: how much of each land, and how sandy. Beaches, river banks and the desert are sand.
export function soil(x, z, high = land(x, z)) {
  const { desert, jungle } = lands(x, z), near = smooth((3.1 - high) / 1.3) * smooth((Math.max(Math.abs(x), Math.abs(z)) - 190) / 60)
  return { desert, jungle, sand: Math.max(smooth((desert - 0.42) / 0.16), near * (inland(x, z) < 190 ? 1 : 0.8)) }
}
