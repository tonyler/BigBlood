import { HALF, TILE, clamp, ground, pathway, slope, snow, soil } from './terrain.js'
import { open } from './burrows.js'
import { claimed, cleared, ponds, ISLANDS, SITES, SPOTS, inland, lands, lift, river, offway, way } from './lands.js'
import { mouth } from './under.js'
import { CAMP, sheer } from './mountain.js'
import { KIND, barriers, limbs } from './plants.js'
import { CROP, FIELDS, around, fences, field, placed, roofed } from './farm.js'
import { BRUSH, beds, facing, low, stand, thick, track, TRAIL } from './thickets.js'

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
  get.put = (i, j, one) => { all.set(i * 4096 + j, one) }
  return get
}
const BUILT = [...SITES, ...SPOTS, [CAMP[0], CAMP[1], CAMP[2] + 7], ...ISLANDS.filter(p => p[4]).map(([x, z, , , r, h]) => [x, z, r + 5, h])]
// Room that nothing may grow into: building land, ways, the places of the ruins, the mouths of the caves, the river, the sea.
const free = (x, z, room) => !cleared(x, z + (z < -20 ? room : -room)) && lift(x, z) > 2 + room && offway(x, z, room) && BUILT.every(([a, b, r]) => hypot(x - a, z - b) > r - 6 + room) && river(x, z) > room * 0.5 && ponds(x, z) > room * 0.5 && open(x, z, room) && !mouth(x, z, room) && field(x, z, 0.6 + room * 0.5) < 0 && !claimed(x, z, room + 1)

// What stands in and between the fields: fences, fruit trees in rows, poplars and hedges on the borders,
// bales where the corn has been cut, and scarecrows. Never of the dice of the square, for the rest of it stays as it is.
function farmed(place, tree, bush, note, x0, z0) {
  const here = (x, z) => x >= x0 && z >= z0 && x < x0 + TILE && z < z0 + TILE
  for (const f of around(x0, z0, x0 + TILE, z0 + TILE, 4)) {
    const [a, b, c, d, crop] = FIELDS[f], roll = dice(f, 3, 1213)
    const fence = fences(f)
    fence.forEach(([x, z, p, q], k) => {
      const y = ground(x, z), h = ground(p, q), post = (x, y, z) => { if (here(x, z)) place(x, y + 0.38, z, 0.089, 0.61, 0.089, KIND.post, 0) }
      post(x, y, z)
      const next = fence[k + 1]
      if (!next || hypot(next[0] - p, next[1] - q) > 0.1) post(p, h, q)
      if (here((x + p) / 2, (z + q) / 2)) for (const rail of [0.34, 0.76]) place((x + p) / 2, (y + h) / 2 + rail, (z + q) / 2, 0.052, Math.atan2(p - x, q - z), hypot(p - x, q - z) / 2 + 0.06, KIND.log, (h - y) / 2)
    })
    if (crop === CROP.orchard) {
      const n = max(2, Math.round((c - a) / 6.2)), m = max(2, Math.round((d - b) / 6.2))
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const [x, z] = placed(a + (i + 0.5) * (c - a) / n + roll() - 0.5, b + (j + 0.5) * (d - b) / m + roll() - 0.5), size = 0.5 + 0.12 * roll(), t = 0.34 + 0.2 * roll()
        if (here(x, z) && open(x, z, 1) && offway(x, z, 0)) {
          tree(x, z, size, t)
          // Apples, on the outside of its crown and a few in the grass.
          for (let k = 0; k < 3; k++) { const e = k * 2.1 + t * 40, r = 1.25 * size; place(x + r * sin(e), ground(x, z) + 4.1 * size, z + r * cos(e), 1.9 * size, 1.5 * size, 1.9 * size, KIND.berries, (e % 1 + 1) % 1) }
        }
      }
    } else if (crop === CROP.straw) {
      const wide = c - a, deep = d - b, many = Math.round(wide * deep / 95)
      for (let k = 0; k < many; k++) {
        // In the lines the reaper took, each turned a little as it rolled off.
        const [x, z] = placed(a + 3.4 + (wide - 6.8) * ((k * 0.618) % 1), b + 3.4 + (deep - 6.8) * (k + 0.5) / many), t = facing(x, 0.3 * sin(k * 2.4) + (k % 2 ? 0 : 0.5))
        if (here(x, z) && open(x, z, 1.4) && offway(x, z, 0)) place(x, ground(x, z) - 0.05, z, 1, 1, 1, KIND.bale, t)
      }
    } else if (crop === CROP.pumpkin || crop === CROP.cabbage) {
      const [x, z] = placed((a + c) / 2 + 1.2, (b + d) / 2 + 1.2)
      if (here(x, z) && open(x, z, 1) && offway(x, z, 0)) place(x, ground(x, z) - 0.05, z, 1, 1, 1, KIND.scarecrow, facing(x, f * 2.4))
    }
    // On the border behind it: poplars in a line, a hedge, or nothing at all.
    const kind = (f * 5) % 7, n = Math.round((c - a) / (kind === 1 ? 5.5 : 3.2))
    if (kind < 3) for (let k = 0; k <= n; k++) {
      const [x, z] = placed(a + (c - a) * k / n + 0.8 * (roll() - 0.5), b - 2), size = roll(), t = roll()
      if (!here(x, z) || !offway(x, z, 2.3) || !BUILT.every(([p, q, r]) => hypot(x - p, z - q) > r - 3) || !open(x, z, 1) || field(x, z, 0.9) >= 0 || lands(x, z).farm < 0.4) continue
      if (kind === 1) tree(x, z, 0.85 + 0.35 * size, 0.17 + 0.13 * t)
      else if (size > 0.16) bush(x, z, 0.55 + 0.4 * size, 0.2 + 0.2 * t)
    }
  }
}
// `trees`: what of it shows from far away, for woods.bin.
export function plot(i, j, trees = []) {
  const note = (...tree) => trees.push(tree)
  const v = [], roll = dice(i, j, 77), place = (...record) => v.push(...record)
  const stone = (x, z, r, t = roll()) => place(x, ground(x, z) + 0.1 * r, z, 1.1 * r, r * (0.6 + 0.7 * roll()), r, KIND.rock, t)
  const bush = (x, z, r, t) => {
    for (let f = 0; f < 4; f++) {
      const angle = t * 40 + f * 2.4, span = f ? r * 0.6 : 0, u = x + span * sin(angle), w = z + span * cos(angle), size = r * (f ? 0.6 : 0.8)
      place(u, ground(u, w) + size * 0.6, w, size, size * 0.87, size * 0.94, KIND.shrub, t)
    }
  }
  const tree = (x, z, s, t) => { const y = ground(x, z); place(x, y + 1.4 * s, z, 0.33 * s, 2.35 * s, 0.33 * s, KIND.trunk, t); limbs(place, roll, x, y, z, s, t, false, true); note(t < 0.16 ? 'firlet' : t < 0.31 ? 'poplar' : 'oakling', x, y, z, s, t < 0.16 ? t / 0.16 : t < 0.31 ? (t - 0.16) / 0.15 : (t - 0.31) / 0.69) }
  // A bare trunk that leans a little, and a tuft of long leaves where it ends.
  const palm = (x, z, s) => {
    const t = 2 + roll(), y = ground(x, z), half = 2.7 * s, r = 0.165 * s   // from 2 on: the bark of a palm
    place(x, y + half - 0.3, z, r, half, r, KIND.trunk, t)
    place(x + half * 0.105 * sin(33 * t) + 0.084 * half * sin(17 * t), y + 2 * half - 0.42, z, 2.5 * s, 2.1 * s, 2.5 * s, KIND.palm, t)
    note('palm', x, y, z, s, t - 2)
  }
  const leafy = (x, z, s) => { const t = roll(); place(x, ground(x, z) - 0.05, z, s, s * (0.8 + 0.4 * roll()), s, KIND.leafy, t) }

  const x0 = i * TILE, z0 = j * TILE
  stand(place, roll, free, x0, z0, TILE, note)
  for (let n = 0; n < 64; n++) {
    const x = x0 + roll() * TILE, z = z0 + roll() * TILE, luck = roll(), kind = roll(), size = roll()
    if (max(abs(x), abs(z)) < INNER) continue
    const share = lands(x, z), { desert, jungle, alps } = share, shade = thick(x, z, share)
    // The woods and the jungle have been planted above; what else grows there keeps off the trails.
    if (shade.woods > 0.35 && desert < 0.3 || max(shade.woods, shade.jungle) > 0.35 && track(x, z) < TRAIL + 1.8) continue
    const high = ground(x, z)
    if (high < 0.35 || jungle > 0.4 && high > 3.1) continue
    const [u, w] = slope(x, z), steep = hypot(u, w)
    if (steep > 1.1) continue
    const { sand } = soil(x, z, high), sea = inland(x, z), wet = ponds(x, z)
    if (wet > 0 && wet < 34 && luck < 0.55 && desert > 0.4) { if (free(x, z, 1)) kind < 0.5 ? palm(x, z, 0.85 + 0.5 * size) : kind < 0.8 ? leafy(x, z, 0.6 + 0.6 * size) : bush(x, z, 0.4 + 0.4 * size, 0.25); continue }
    if (desert > 0.55) {
      if (luck < 0.035 && free(x, z, 1)) { const t = roll(); place(x, high - 0.05, z, 0.9 + 0.5 * size, 1.7 + 1.7 * size, 0.9 + 0.5 * size, KIND.cactus, t); note('cactus', x, high, z, size, t) } else if (luck > 0.965 && free(x, z, 1.5)) stone(x, z, 0.4 + 1.3 * size * size)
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
    if (jungle > 0.4) continue
    if (alps > 0.45) {
      if (sheer(x, z, high)) continue      // nothing holds on to the horn, and nobody finds a hold on it
      if (luck < 0.36 - high / 260 && steep < 0.85) { if (free(x, z, 1.4)) tree(x, z, 0.65 + 0.75 * size, roll() * 0.15) }
      else if (luck > 0.9 && luck < 0.94 && high < 70) { if (free(x, z, 1)) bush(x, z, 0.35 + 0.45 * size, 0.2 + 0.3 * kind) } else if (luck > 0.94 && free(x, z, 1.5)) stone(x, z, 0.4 + 1.5 * size * size)
      continue
    }
    // Open hills above the coast: groves, bushes and stones.
    const grove = sin(x * 0.031 + 1) + sin(z * 0.037) + sin((x + z) * 0.017)
    if (steep > 0.8) continue
    if (luck < (grove > 0.9 ? 0.2 : 0.035)) { if (free(x, z, 2)) tree(x, z, 0.6 + 0.55 * size, roll()) }
    else if (luck > 0.93) { if (free(x, z, 1)) kind < 0.6 ? bush(x, z, 0.4 + 0.5 * size, 0.2 + 0.35 * kind) : stone(x, z, 0.3 + 0.9 * size * size) }
    else if (sea < 60 && luck > 0.9 && free(x, z, 1)) palm(x, z, 0.8 + 0.5 * size)
  }
  farmed(place, tree, bush, note, x0, z0)
  const records = new Float32Array(v)
  return { v: records, walls: barriers(records, 1e9), x: x0 + TILE / 2, z: z0 + TILE / 2, y: ground(x0 + TILE / 2, z0 + TILE / 2) }
}
export const flora = kept(420, (i, j) => plot(i, j))

// Grass, in small squares that grow when somebody comes near.
export const TURF = 7.25
export const turf = kept(320, (i, j) => {
  const v = [], roll = dice(i, j, 5051), cx = (i + 0.5) * TURF, cz = (j + 0.5) * TURF
  // In the valley the meadow has its own; on the mountain north of it this is what there is.
  const climb = max(abs(cx), abs(cz)) < INNER - 8
  if (climb && cz > -79.75) return new Float32Array(0)
  const share = lands(cx, cz), { jungle, desert, alps } = share, shade = thick(cx, cz, share), dark = max(shade.woods, shade.jungle), wild = share.woods + jungle > 0.5
  if (desert > 0.62 && ponds(cx, cz) > 40) return new Float32Array(0)
  const tilled = share.farm > 0.2
  // Under the trees grass is thin.
  const many = 250 - 130 * shade.woods - 60 * shade.jungle, icy = alps > 0.2
  for (let n = 0; n < many; n++) {
    const x = cx + (roll() - 0.5) * TURF, z = cz + (roll() - 0.5) * TURF, t = roll(), r = roll()
    if (tilled) { const f = field(x, z, 0.12); if (f >= 0 && FIELDS[f][4] !== CROP.orchard) continue }
    if (roofed(x, z)) continue
    const high = ground(x, z)
    if (high < 0.5) continue
    const bare = soil(x, z, high).sand
    if (bare > 0.12 + 0.5 * r || (climb ? pathway(x, z)[0] - 0.4 : way(x, z)[0]) < 1.7 + 0.5 * t || wild && track(x, z) < TRAIL * (0.55 + 0.6 * t)) continue
    if (hypot(...slope(x, z)) > 0.72 || icy && snow(x, z) > 0.05) continue
    if (cleared(x, z) && ground(x, z) > 1.2 && abs(z + 20) < 2.2 || lift(x, z) < 0) continue
    if (BUILT.some(([a, b, far]) => hypot(x - a, z - b) < far * 0.55) || mouth(x, z)) continue
    v.push(x, high - 0.045, z, 13 + 18 * r * r, (0.18 + 0.235 * t) * (1 + 0.5 * jungle), 0.08 + clamp(max(jungle, 0.75 * dark, 0.4 * share.woods), 0, 1), KIND.grass, t)
  }
  return new Float32Array(v)
})

// The low green of the woods and the jungle, for the eyes only.
export const brush = kept(140, (i, j) => {
  const v = []
  let tilt
  if (max(abs(i + 0.5), abs(j + 0.5)) * BRUSH > 190) { tilt = beds((...record) => v.push(...record), i * BRUSH, j * BRUSH); low((...record) => v.push(...record), dice(i, j, 907), free, i * BRUSH, j * BRUSH) }
  const all = new Float32Array(v)
  if (tilt?.length) all.tilt = tilt
  return all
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
    walls.grown = (walls.grown ?? 0) + 1
    let k = this.from
    const near = []
    if (max(abs(x), abs(z)) > HALF - 80) for (let i = floor((x - far) / TILE); i <= floor((x + far) / TILE); i++) for (let j = floor((z - far) / TILE); j <= floor((z + far) / TILE); j++) {
      const all = flora(i, j).walls
      for (let a = 0; a < all.length; a += 7) { const d = max(abs(all[a] - x), abs(all[a + 1] - z)); if (d < far) near.push([d, all, a]) }
    }
    // Where it is so thick that not all find a place, the far ones have to wait.
    if (near.length > SPARE) near.sort((a, b) => a[0] - b[0])
    for (const [, all, a] of near.slice(0, SPARE)) { walls.set(all.subarray(a, a + 7), k); k += 7 }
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
