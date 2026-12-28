import { HALF, TILE, clamp, ground, slope, snow, soil } from './terrain.js'
import { cleared, OASIS, SITES, inland, lands, river, way } from './lands.js'
import { KIND, barriers, limbs } from './plants.js'

// What grows and lies in the lands outside, square by square of 50 m. Nothing is stored: the
// same square always grows the same plants, for the eyes, for the feet and for every player.
// Records are the eight numbers of plants.js.
const { sin, cos, abs, floor, hypot, max } = Math
const INNER = 172                      // the valley's own plants end before this
const dice = (i, j, salt) => {
  let seed = (Math.imul(i + 911, 73856093) ^ Math.imul(j + 353, 19349663) ^ salt) >>> 0
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
}
// The oldest go when there are many.
function kept(most, grow) {
  const all = new Map()
  const get = (i, j) => {
    const key = i * 4096 + j
    let one = all.get(key)
    if (!one) {
      one = grow(i, j)
      if (all.size >= most) for (const k of all.keys()) { all.delete(k); if (all.size < most * 0.8) break }
      all.set(key, one)
    }
    return one
  }
  get.has = (i, j) => all.has(i * 4096 + j)
  return get
}
// Room that nothing may grow into: ways, the places of the ruins, the river, the sea.
const free = (x, z, room) => !cleared(x, z + (z < -20 ? room : -room)) && way(x, z)[0] > 2.2 + room && SITES.every(([a, b, r]) => hypot(x - a, z - b) > r - 6 + room) && river(x, z) > room * 0.5

function plot(i, j) {
  const v = [], roll = dice(i, j, 77), place = (...record) => v.push(...record)
  const stone = (x, z, r, t = roll()) => place(x, ground(x, z) + 0.1 * r, z, 1.1 * r, r * (0.6 + 0.7 * roll()), r, KIND.rock, t)
  const bush = (x, z, r, t) => {
    for (let f = 0; f < 4; f++) {
      const angle = t * 40 + f * 2.4, span = f ? r * 0.6 : 0, u = x + span * sin(angle), w = z + span * cos(angle), size = r * (f ? 0.6 : 0.8)
      place(u, ground(u, w) + size * 0.6, w, size, size * 0.87, size * 0.94, KIND.shrub, t)
    }
  }
  const tree = (x, z, s, t) => { const y = ground(x, z); place(x, y + 1.4 * s, z, 0.33 * s, 2.35 * s, 0.33 * s, KIND.trunk, t); limbs(place, roll, x, y, z, s, t, false, true) }
  // A bare trunk that leans a little, and a tuft of long leaves where it ends.
  const palm = (x, z, s) => {
    const t = 2 + roll(), y = ground(x, z), half = 2.7 * s, r = 0.165 * s   // from 2 on: the bark of a palm
    place(x, y + half - 0.3, z, r, half, r, KIND.trunk, t)
    place(x + half * 0.105 * sin(33 * t) + 0.084 * half * sin(17 * t), y + 2 * half - 0.42, z, 2.5 * s, 2.1 * s, 2.5 * s, KIND.palm, t)
  }
  // The giants of the jungle: a tall trunk, and leaves spread out in storeys.
  const giant = (x, z, s) => {
    const t = 0.02 + 0.2 * roll(), y = ground(x, z), half = 4.3 * s
    place(x, y + half - 0.9, z, 0.42 * s, half, 0.42 * s, KIND.trunk, t)
    for (let k = 0; k < 4; k++) {
      const a = t * 9 + k * 1.57, dx = 0.75 * s * sin(a), dz = 0.75 * s * cos(a), foot = ground(x + dx * 2, z + dz * 2) - 0.2, top = y + 1.1 * s
      place(x + dx, (top + foot) / 2, z + dz, dx, (top - foot) / 2, dz, KIND.root, t)
    }
    for (let k = 0; k < 8; k++) {
      const a = k * 2.4 + t * 60, out = k ? (1.3 + 1.5 * roll()) * s : 0, r = (1.7 + 0.8 * roll()) * s
      place(x + out * sin(a), y + (7.9 - (k > 5 ? 2.6 : 0) - 0.35 * out / s + 0.7 * roll()) * s, z + out * cos(a), r, r * 0.55, r, KIND.crown, t + 0.1 * roll())
    }
  }
  const leafy = (x, z, s) => { const t = roll(); place(x, ground(x, z) - 0.05, z, s, s * (0.8 + 0.4 * roll()), s, KIND.leafy, t) }

  const x0 = i * TILE, z0 = j * TILE
  for (let n = 0; n < 64; n++) {
    const x = x0 + roll() * TILE, z = z0 + roll() * TILE, luck = roll(), kind = roll(), size = roll()
    if (max(abs(x), abs(z)) < INNER) continue
    const high = ground(x, z)
    if (high < 0.35) continue
    const [u, w] = slope(x, z), steep = hypot(u, w)
    if (steep > 1.1) continue
    const { sand, desert, jungle } = soil(x, z, high), { alps } = lands(x, z), sea = inland(x, z), wet = hypot(x - OASIS.x, z - OASIS.z) - OASIS.r
    if (wet > 0 && wet < 34 && luck < 0.55) { if (free(x, z, 1)) kind < 0.5 ? palm(x, z, 0.85 + 0.5 * size) : kind < 0.8 ? leafy(x, z, 0.6 + 0.6 * size) : bush(x, z, 0.4 + 0.4 * size, 0.25); continue }
    if (desert > 0.55) {
      if (luck < 0.035 && free(x, z, 1)) { const t = roll(); place(x, high - 0.05, z, 0.9 + 0.5 * size, 1.7 + 1.7 * size, 0.9 + 0.5 * size, KIND.cactus, t) } else if (luck > 0.965 && free(x, z, 1.5)) stone(x, z, 0.4 + 1.3 * size * size)
      continue
    }
    if (sand > 0.4) {
      // Palms stand in groups along the beach.
      const group = sin(x * 0.05) + sin(z * 0.043 + 2)
      if (high > 0.8 && luck < (group > 0.2 ? 0.34 : 0.07) && free(x, z, 1)) palm(x, z, 0.8 + 0.6 * size)
      else if (luck > 0.93 && free(x, z, 1)) stone(x, z, 0.25 + 0.9 * size * size)
      else if (high > 1.6 && luck > 0.86 && free(x, z, 1)) leafy(x, z, 0.5 + 0.4 * size)
      continue
    }
    if (jungle > 0.4) {
      if (luck > jungle + 0.12) continue
      if (kind < 0.24) { if (free(x, z, 2.6)) giant(x, z, 0.85 + 0.65 * size) }
      else if (kind < 0.34) { if (free(x, z, 1.4)) palm(x, z, 0.8 + 0.7 * size) }
      else if (kind < 0.66) { if (free(x, z, 0.8)) leafy(x, z, 0.7 + 0.9 * size) }
      else if (kind < 0.84) { if (free(x, z, 0.9)) bush(x, z, 0.6 + 0.7 * size, 0.08 + 0.15 * roll()) }
      else if (kind > 0.95 && free(x, z, 1.5)) stone(x, z, 0.4 + 0.9 * size)
      continue
    }
    if (alps > 0.45) {
      if (luck < 0.3 - high / 170 && steep < 0.85) { if (free(x, z, 1.4)) tree(x, z, 0.65 + 0.75 * size, roll() * 0.15) }
      else if (luck > 0.94 && free(x, z, 1.5)) stone(x, z, 0.4 + 1.5 * size * size)
      continue
    }
    // Open hills above the coast: groves, bushes and stones.
    const grove = sin(x * 0.031 + 1) + sin(z * 0.037) + sin((x + z) * 0.017)
    if (steep > 0.8) continue
    if (luck < (grove > 0.9 ? 0.2 : 0.035)) { if (free(x, z, 2)) tree(x, z, 0.6 + 0.55 * size, roll()) }
    else if (luck > 0.93) { if (free(x, z, 1)) kind < 0.6 ? bush(x, z, 0.4 + 0.5 * size, 0.2 + 0.35 * kind) : stone(x, z, 0.3 + 0.9 * size * size) }
    else if (sea < 60 && luck > 0.9 && free(x, z, 1)) palm(x, z, 0.8 + 0.5 * size)
  }
  const records = new Float32Array(v)
  return { v: records, walls: barriers(records, 1e9), x: x0 + TILE / 2, z: z0 + TILE / 2, y: ground(x0 + TILE / 2, z0 + TILE / 2) }
}
export const flora = kept(260, plot)

// Grass, in small squares that grow when somebody comes near.
export const TURF = 7.25
export const turf = kept(320, (i, j) => {
  const v = [], roll = dice(i, j, 5051), cx = (i + 0.5) * TURF, cz = (j + 0.5) * TURF
  if (max(abs(cx), abs(cz)) < INNER - 8) return new Float32Array(0)
  const { jungle, desert, alps } = lands(cx, cz)
  if (desert > 0.62 && hypot(cx - OASIS.x, cz - OASIS.z) > OASIS.r + 40) return new Float32Array(0)
  const many = 250 + 80 * jungle, icy = alps > 0.2
  for (let n = 0; n < many; n++) {
    const x = cx + (roll() - 0.5) * TURF, z = cz + (roll() - 0.5) * TURF, t = roll(), r = roll()
    const high = ground(x, z)
    if (high < 0.5) continue
    const bare = soil(x, z, high).sand
    if (bare > 0.12 + 0.5 * r || way(x, z)[0] < 1.7 + 0.5 * t) continue
    if (hypot(...slope(x, z)) > 0.72 || icy && snow(x, z) > 0.05) continue
    if (cleared(x, z) && ground(x, z) > 1.2 && abs(z + 20) < 2.2) continue
    if (SITES.some(([a, b, far]) => hypot(x - a, z - b) < far * 0.55)) continue
    v.push(x, high - 0.045, z, 13 + 18 * r * r, (0.18 + 0.235 * t) * (1 + 0.5 * jungle), 0.08 + clamp(jungle, 0, 1), KIND.grass, t)
  }
  return new Float32Array(v)
})

// Trunks and stones near the walker, written into the free places at the end of the walls,
// so that whoever knows the walls bumps into these too.
export const SPARE = 260
export class Thicket {
  constructor(walls) {
    this.walls = walls; this.from = walls.length - SPARE * 7
    for (let k = this.from; k < walls.length; k += 7) walls.set([1e6, 1e6, 0, 0, 0, -99, 0], k)
    this.at = [1e9, 0]
  }
  update(x, z, far = 38) {
    if (hypot(x - this.at[0], z - this.at[1]) < 9) return
    this.at = [x, z]
    const { walls } = this
    let k = this.from
    if (max(abs(x), abs(z)) > HALF - 80) for (let i = floor((x - far) / TILE); i <= floor((x + far) / TILE); i++) for (let j = floor((z - far) / TILE); j <= floor((z + far) / TILE); j++) {
      const all = flora(i, j).walls
      for (let a = 0; a < all.length && k < walls.length; a += 7) if (abs(all[a] - x) < far && abs(all[a + 1] - z) < far) { walls.set(all.subarray(a, a + 7), k); k += 7 }
    }
    for (; k < walls.length; k += 7) { if (walls[k] === 1e6) break; walls.set([1e6, 1e6, 0, 0, 0, -99, 0], k) }
  }
}
// Whether a point is among the leaves out there.
export function leafy(x, y, z) {
  if (max(abs(x), abs(z)) < INNER - 5) return false
  for (let i = floor((x - 4) / TILE); i <= floor((x + 4) / TILE); i++) for (let j = floor((z - 4) / TILE); j <= floor((z + 4) / TILE); j++) {
    const { v } = flora(i, j)
    for (let a = 0; a < v.length; a += 8) if ((v[a + 6] === KIND.crown || v[a + 6] === KIND.palm) && abs(v[a] - x) < 4 && ((x - v[a]) / v[a + 3]) ** 2 + ((y - v[a + 1]) / (v[a + 6] === KIND.palm ? 0.8 : v[a + 4])) ** 2 + ((z - v[a + 2]) / v[a + 5]) ** 2 < 1) return true
  }
  return false
}
