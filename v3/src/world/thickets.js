import { ground, soil } from './terrain.js'
import { lands, smooth } from './lands.js'
import { perlin2 } from './noise.js'
import { KIND, limbs } from './plants.js'
import { BED, BEDS, CROP, FIELDS, around, placed, trodden, turned } from './farm.js'
import { TINT, leafOf, lobes as far, tip } from './afar.js'

// The woods in the south and the jungle in the west: how thick they are at a place, where the
// small trails run through them, and what stands and creeps there. Trees and whatever else is
// solid come with the squares of flora.js; the low green comes apart, for it is only seen close by.
const { sin, cos, abs, hypot, max, min, sqrt, PI, floor } = Math

// How deep in the woods or in the jungle a place is, 0 to 1 each; between the stands lie glades.
// `autumn`: where the leaves have turned. The one object is used again and again.
const deep = { woods: 0, jungle: 0, autumn: 0 }
export function thick(x, z, share = lands(x, z)) {
  const far = smooth((max(abs(x), abs(z)) - 185) / 45), woods = far * smooth((share.woods - 0.42) / 0.25), jungle = far * smooth((share.jungle - 0.35) / 0.25)
  deep.woods = deep.jungle = deep.autumn = 0
  if (!woods && !jungle) return deep
  const open = perlin2(101, x * 0.0125, z * 0.0125)
  deep.woods = woods * smooth((open + 0.36) / 0.2); deep.jungle = jungle * smooth((open + 0.48) / 0.16)
  // On the toe of the red woods it is autumn all over, elsewhere here and there.
  if (woods) deep.autumn = x > 60 && z < -470 ? 1 : smooth((perlin2(102, x * 0.0068, z * 0.0068) - 0.14) / 0.16)
  return deep
}
// Metres to the middle of the nearest trail. Trails are level lines of two slow noises, so they
// wind, cross each other and never end.
const BEND = 0.0095
export const TRAIL = 1.7                // half as wide as they are kept free
export function track(x, z) {
  let best = 99
  for (const seed of [111, 112]) {
    const v = perlin2(seed, x * BEND, z * BEND)
    if (abs(v) < 0.14) best = min(best, abs(v) / max(0.005, hypot(perlin2(seed, (x + 1) * BEND, z * BEND) - v, perlin2(seed, x * BEND, (z + 1) * BEND) - v)))
  }
  return best
}

// Every tree is written as: a header, its trunk, the few lobes it has from afar, its whole crown.
function trees(put, roll, note) {
  let lobes, crown
  // The lobes it has from afar, by the table in afar.js; `r` and `h` are what its tints come from.
  const bulk = (sort, x, y, z, s, r, h = 0) => {
    note(sort, x, y, z, s, r, h)
    for (const [a, b, c, u, v, w] of far(sort, r)) lobes.push(x + a * s, y + b * s, z + c * s, u * s, v * s, w * s, KIND.bulk, leafOf(sort, r, h))
  }
  const leaves = (...r) => crown.push(...r.slice(0, 6), KIND.crown, r[6])
  const part = (...r) => crown.push(...r)
  // `wide` and `high` are for the eye only: whether any of it is in view.
  const tree = (x, y, z, wide, high, trunk, grow) => {
    lobes = []; crown = []
    grow()
    put(x, y + high * 0.55, z, max(wide, high * 0.55), lobes.length / 8, crown.length / 8, KIND.tree, 0)
    put(...trunk); put(...lobes); put(...crown)
  }
  const bough = (x, y, z, a, out, up, t) => part(x + out * sin(a), y, z + out * cos(a), out * sin(a), up, out * cos(a), KIND.limb, t)
  const roots = (x, y, z, s, t, n = 4) => {
    for (let k = 0; k < n; k++) {
      const a = t * 9 + k * 2 * PI / n, dx = 0.56 * s * sin(a), dz = 0.56 * s * cos(a), foot = y - 0.3 * s, top = y + 0.65 * s
      part(x + dx, (top + foot) / 2, z + dz, dx, (top - foot) / 2, dz, KIND.root, t)
    }
  }
  return {
    oak(x, y, z, s) {
      const r = roll(), t = TINT.oak(r)
      tree(x, y, z, 4.4 * s, 7.4 * s, [x, y + 1.4 * s, z, 0.33 * s, 2.35 * s, 0.33 * s, KIND.trunk, t], () => {
        limbs(part, roll, x, y, z, s, t, true, true)
        bulk('oak', x, y, z, s, r)
      })
    },
    // Slender white stems, a light crown that hangs a little.
    birch(x, y, z, s) {
      const g = roll(), t = TINT.birch(g), lean = tip(3.9 * s, t)
      tree(x, y, z, 2.2 * s, 9.6 * s, [x, y + 3.6 * s, z, 0.125 * s, 3.9 * s, 0.125 * s, KIND.trunk, t], () => {
        for (let k = 0; k < 3; k++) bough(x, y + (3.6 + 0.9 * k) * s, z, t * 30 + k * 2.2, 0.5 * s, 0.62 * s, t)
        for (let k = 0; k < 7; k++) {
          const a = k * 2.4 + t * 50, out = (k === 6 ? 0 : 0.45 + 0.65 * roll()) * s, r = (k === 6 ? 0.8 : 0.85 + 0.45 * roll()) * s
          leaves(x + lean * k / 6 + out * sin(a), y + (3.9 + 0.82 * k + 0.4 * roll()) * s, z + out * cos(a), r, r * 0.95, r, t)
        }
        bulk('birch', x, y, z, s, g)
      })
    },
    // Tall, orange higher up, with flat clouds of needles at the very top.
    pine(x, y, z, s) {
      const g = roll(), t = TINT.pine(g), lean = tip(5.6 * s, t)
      tree(x, y, z, 3.2 * s, 12.6 * s, [x, y + 5.3 * s, z, 0.23 * s, 5.6 * s, 0.23 * s, KIND.trunk, t], () => {
        const u = x + lean
        for (let k = 0; k < 5; k++) bough(u - lean * (0.5 - 0.1 * k), y + (6.2 + 0.9 * k) * s, z, t * 20 + k * 2.4, (0.95 - 0.09 * k) * s, 0.36 * s, t)
        for (let k = 0; k < 7; k++) {
          const a = k * 2.4 + t * 20, out = (k > 5 ? 0 : 1.75 - 0.17 * k + 0.4 * roll()) * s, r = (1.15 + 0.5 * roll()) * s
          leaves(u + out * sin(a), y + (7.6 + 0.62 * k) * s, z + out * cos(a), r * 1.15, r * 0.5, r, t)
        }
        bulk('pine', x, y, z, s, g)
      })
    },
    // Dark tiers down to the ground.
    fir(x, y, z, s) {
      const g = roll(), t = TINT.fir(g), h = roll(), dark = leafOf('fir', g, h)
      tree(x, y, z, 2.6 * s, 11 * s, [x, y + 3.4 * s, z, 0.25 * s, 4 * s, 0.25 * s, KIND.trunk, t], () => {
        for (let k = 0; k < 7; k++) { const r = (2.35 - 0.31 * k) * s; leaves(x + 0.12 * s * sin(k * 2), y + (2.05 + 1.28 * k) * s, z, r, 1.75 * s, r, dark) }
        bulk('fir', x, y, z, s, g, h)
      })
    },
    // Round and burning red or gold.
    maple(x, y, z, s) {
      const g = roll(), t = TINT.maple(g)
      tree(x, y, z, 3.4 * s, 8.4 * s, [x, y + 1.9 * s, z, 0.25 * s, 2.7 * s, 0.25 * s, KIND.trunk, t], () => {
        roots(x, y, z, 0.8 * s, t)
        for (let k = 0; k < 4; k++) bough(x, y + (2.9 + 0.3 * k) * s, z, t * 30 + k * 1.6, 0.9 * s, 0.95 * s, t)
        for (let k = 0; k < 10; k++) {
          const u = 1 - 2 * (k + 0.5) / 10, a = k * 2.4 + t * 60, out = 1.75 * sqrt(1 - u * u) * s, r = (1.1 + 0.4 * roll()) * s
          leaves(x + out * sin(a), y + (5.3 + 1.75 * u) * s, z + out * cos(a), r, r * 0.85, r, t)
        }
        bulk('maple', x, y, z, s, g)
      })
    },
    // Its twigs hang down to the grass, all around.
    willow(x, y, z, s) {
      const t = roll(), pale = 0.62 + 0.2 * t
      tree(x, y, z, 4 * s, 7.4 * s, [x, y + 1.5 * s, z, 0.42 * s, 2.3 * s, 0.42 * s, KIND.trunk, t], () => {
        roots(x, y, z, s, t, 5)
        for (let k = 0; k < 4; k++) bough(x, y + 3.2 * s, z, t * 30 + k * 1.57, 0.95 * s, 1.05 * s, t)
        for (let k = 0; k < 8; k++) { const a = k * 2.4 + t * 40, out = k ? (1.5 + 0.5 * roll()) * s : 0, r = (k ? 1.3 : 1.8) * s; leaves(x + out * sin(a), y + (k ? 5.1 : 5.9) * s, z + out * cos(a), r, r * 0.72, r, pale) }
        part(x, y, z, s, s, s, KIND.willow, t)
        bulk('willow', x, y, z, s, t)
      })
    },
    // The giants of the jungle: a tall trunk, and leaves spread out in storeys.
    giant(x, y, z, s) {
      const g = roll(), t = TINT.giant(g), h = roll(), green = 10 + h
      tree(x, y, z, 4.6 * s, 9.6 * s, [x, y + 3.4 * s, z, 0.42 * s, 4.3 * s, 0.42 * s, KIND.trunk, t], () => {
        roots(x, y, z, 1.35 * s, t)
        for (let k = 0; k < 8; k++) {
          const a = k * 2.4 + t * 60, out = k ? (1.3 + 1.5 * roll()) * s : 0, r = (1.7 + 0.8 * roll()) * s
          leaves(x + out * sin(a), y + (7.9 - (k > 5 ? 2.6 : 0) - 0.35 * out / s + 0.7 * roll()) * s, z + out * cos(a), r, r * 0.55, r, green)
          if (k > 3) part(x + out * 1.2 * sin(a), y + (k > 5 ? 5.3 : 7) * s, z + out * 1.2 * cos(a), 0.8, (2 + 2.6 * roll()) * s, 0.8, KIND.vines, roll())
        }
        bulk('giant', x, y, z, s, g, h)
      })
    },
    // Kapok: higher than all others, on root walls taller than a dog.
    kapok(x, y, z, s) {
      const t = roll(), h = roll(), green = 10 + h
      tree(x, y, z, 6.4 * s, 16.5 * s, [x, y, z, s, s, s, KIND.kapok, t], () => {
        for (let k = 0; k < 10; k++) {
          const a = k * 2.4 + t * 60, out = (k ? 2.1 + 2.1 * roll() : 0) * s, r = (2.1 + 0.8 * roll()) * s
          leaves(x + out * sin(a), y + (14.4 - 0.3 * out / s + 0.9 * roll()) * s, z + out * cos(a), r, r * 0.52, r, green)
          if (k > 4) part(x + out * 1.1 * sin(a), y + 13 * s, z + out * 1.1 * cos(a), 1, (4 + 5 * roll()) * s, 1, KIND.vines, roll())
        }
        bulk('kapok', x, y, z, s, t, h)
      })
    },
    // A fig that has strangled the tree it once climbed.
    fig(x, y, z, s) {
      const t = roll(), h = roll(), green = 10 + h
      tree(x, y, z, 5 * s, 10 * s, [x, y, z, s, s, s, KIND.fig, t], () => {
        for (let k = 0; k < 9; k++) {
          const a = k * 2.4 + t * 60, out = (k ? 1.9 + 1.5 * roll() : 0) * s, r = (1.8 + 0.6 * roll()) * s
          leaves(x + out * sin(a), y + (7.7 - 0.4 * out / s + 0.8 * roll()) * s, z + out * cos(a), r, r * 0.6, r, green)
          if (k > 5) part(x + out * 1.2 * sin(a), y + 6.4 * s, z + out * 1.2 * cos(a), 0.9, (3 + 2 * roll()) * s, 0.9, KIND.vines, roll())
        }
        bulk('fig', x, y, z, s, t, h)
      })
    }
  }
}

// Which tree grows in the woods depends on the place: birches keep together, pines like it high,
// willows stand in the hollows, and every fifth tree does not care.
const MIXED = ['oak', 'birch', 'pine', 'fir', 'maple', 'oak']
function kindOf(x, z, high, luck, autumn) {
  if (luck < 0.2) return MIXED[floor(luck * 30)]
  const a = perlin2(103, x * 0.0085, z * 0.0085), b = perlin2(104, x * 0.0095, z * 0.0095)
  if (high < 6.5 && b < -0.05 && luck < 0.55) return 'willow'
  if (autumn > luck) return luck < 0.75 ? 'maple' : 'birch'
  if (a > 0.17) return 'fir'
  if (a < -0.17) return 'birch'
  return b > 0.1 || high > 15 ? 'pine' : 'oak'
}
// How much room each takes [between two trunks, how thick at the foot].
const ROOM = {
  oak: [5.6, 0.7], birch: [2.7, 0.3], pine: [3.7, 0.45], fir: [3.9, 0.5], maple: [4.9, 0.5], willow: [7, 0.8], snag: [6, 1.1], log: [6, 2.4], stump: [4, 0.6], stone: [5, 1.5],
  kapok: [11, 2.6], giant: [6.2, 0.9], fig: [8, 2.2], palm: [3, 0.3], fernTree: [3, 0.3], banana: [2.7, 0.3], bamboo: [3.6, 0.8]
}

// Everything solid of one square of flora.js; `free(x, z, room)` tells where nothing may stand, and
// `note` hears of every tree that is seen from far away.
// Between any two there is room for a dog to pass.
export function stand(put, roll, free, x0, z0, side, note = () => {}) {
  const all = [], grow = trees(put, roll, note), big = []
  for (let n = 0; n < 150; n++) {
    const u = roll(), w = roll(), luck = roll(), kind = roll(), size = roll()
    // Solid feet stay so far inside the square that those of the next one do not matter.
    let x = x0 + 1 + u * (side - 2), z = z0 + 1 + w * (side - 2)
    const share = lands(x, z), { woods, jungle, autumn } = thick(x, z, share), dry = share.desert
    if (luck > max(woods, jungle) || dry > 0.4) continue
    let what
    if (jungle > woods) what = kind < 0.09 ? 'kapok' : kind < 0.24 ? 'giant' : kind < 0.31 ? 'fig' : kind < 0.42 ? 'palm' : kind < 0.60 ? 'fernTree' : kind < 0.80 ? 'banana' : kind < 0.95 ? 'bamboo' : 'stone'
    else what = kind < 0.025 ? 'snag' : kind < 0.075 ? 'log' : kind < 0.11 ? 'stump' : kind < 0.16 ? 'stone' : ''
    const high = ground(x, z)
    if (high < 0.8) continue
    what ||= kindOf(x, z, high, (kind - 0.16) / 0.84, autumn)
    const [room, foot] = ROOM[what]
    x = min(max(x, x0 + foot + 0.7), x0 + side - foot - 0.7); z = min(max(z, z0 + foot + 0.7), z0 + side - foot - 0.7)
    if (track(x, z) < TRAIL + foot + 0.3 || !free(x, z, foot + 1)) continue
    if (all.some(([a, b, r, f]) => { const d = hypot(a - x, b - z); return d < (r + room) / 2 || d < f + foot + 1.3 })) continue
    const y = ground(x, z)
    if (high < 3.2 && soil(x, z, y).sand > 0.35) continue
    if (hypot(ground(x + 0.6, z) - ground(x - 0.6, z), ground(x, z + 0.6) - ground(x, z - 0.6)) > 1.1) continue
    all.push([x, z, room, foot])
    const t = roll()
    if (what === 'log') {
      const a = t * 2 * PI, l = 1.2 + 0.9 * size, r = 0.2 + 0.15 * size, dx = l * sin(a), dz = l * cos(a), low = ground(x - dx, z - dz), rise = ground(x + dx, z + dz) - low
      put(x, low + rise / 2 + r * 0.64, z, r, a, l, KIND.log, rise / 2)
    } else if (what === 'stump') put(x, y + 0.12, z, 0.24 + 0.16 * size, 0.34 + 0.12 * size, 0.24, KIND.trunk, t)
    else if (what === 'stone') { const r = 0.5 + 0.8 * size; put(x, y + 0.1 * r, z, 1.1 * r, r * (0.6 + 0.5 * t), r, KIND.rock, 2 + t) }
    else if (what === 'palm') {
      // A bare trunk that leans a little, and a tuft of long leaves where it ends.
      const s = 0.8 + 0.7 * size, half = 2.7 * s, k = 2 + t
      put(x, y + half - 0.3, z, 0.165 * s, half, 0.165 * s, KIND.trunk, k)
      put(x + half * 0.105 * sin(33 * k) + 0.084 * half * sin(17 * k), y + 2 * half - 0.42, z, 2.5 * s, 2.1 * s, 2.5 * s, KIND.palm, k)
      note('palm', x, y, z, s, t)
    } else if (grow[what]) {
      grow[what](x, y, z, ({ oak: 0.95, birch: 0.8, pine: 0.85, fir: 0.7, maple: 0.8, willow: 0.9 }[what] ?? 0.85) + (what === 'fir' ? 0.75 : 0.45) * size)
      if (jungle > woods) big.push([x, y, z])
    } else { const s = 0.8 + 0.45 * size; const r = roll(); put(x, y - 0.03, z, s, s * (0.9 + 0.25 * t), s, KIND[what], r); if (what === 'bamboo') note(what, x, y, z, s, r) }
  }
  // Lianas swing from one giant to the next.
  for (let a = 1; a < big.length; a++) for (let b = 0; b < a; b++) {
    const [x, y, z] = big[a], [u, v, w] = big[b], long = hypot(u - x, w - z)
    if (long > 17 || abs(y - v) > 2) continue
    const mx = (x + u) / 2, low = 5.2 + 1.8 * roll()
    put(mx, (y + v) / 2 + low, (z + w) / 2, long / 2, 1.3 + 1.4 * roll(), 1, KIND.liana, facing(mx, -Math.atan2(w - z, u - x)))
  }
}

// The low green, in squares of its own; nothing of it is solid.
export const BRUSH = 25
// The tint that turns a plant which stands at `x` by an angle, see plantVert.
export const facing = (x, angle) => (((angle - x) % (2 * PI) + 2 * PI) % (2 * PI)) / 47
// The beds of the fields whose middles lie in a square. `tilt`: how the ground falls under each, so that a
// whole bed can lean with it.
const GROWN = [KIND.maize, KIND.wheat, KIND.sunflower, KIND.straw, KIND.pumpkin, KIND.cabbage, KIND.lavender]
export function beds(put, x0, z0) {
  const tilt = []
  for (const f of around(x0, z0, x0 + BRUSH, z0 + BRUSH)) {
    const [a, b, , , crop] = FIELDS[f], { n, m, wide, deep } = BEDS[f], angle = turned(f)
    if (crop === CROP.orchard) continue
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const u = a + (i + 0.5) * wide, w = b + (j + 0.5) * deep, [x, z] = placed(u, w)
      if (x < x0 || z < z0 || x >= x0 + BRUSH || z >= z0 + BRUSH || trodden(f, u, w) > 0) continue
      // Every other bed the other way round, so that no two next to each other look the same.
      const odd = (i * 7 + j * 13 + (i * j) % 3) % 2, y = ground(x, z), s = (wide + deep) / 2 / BED, high = 0.94 + 0.12 * ((i * 0.618 + j * 0.382) % 1)
      put(x, y - 0.03, z, s, high, s, GROWN[crop], facing(x, angle + (odd && crop !== CROP.sunflower ? PI : 0)))
      tilt.push((ground(x + 1.1, z) - ground(x - 1.1, z)) / 2.2, (ground(x, z + 1.1) - ground(x, z - 1.1)) / 2.2)
    }
  }
  return tilt
}
export function low(put, roll, free, x0, z0) {
  const bush = (x, y, z, r, t, berries) => {
    for (let f = 0; f < 3; f++) {
      const a = t * 40 + f * 2.4, span = f ? r * 0.6 : 0, size = r * (f ? 0.6 : 0.8), u = x + span * sin(a), w = z + span * cos(a), h = y + size * 0.6
      put(u, h, w, size, size * 0.87, size * 0.94, KIND.shrub, t)
      if (berries) put(u, h, w, size, size * 0.87, size * 0.94, KIND.berries, t)
    }
  }
  const mid = lands(x0 + BRUSH / 2, z0 + BRUSH / 2)
  if (mid.woods + mid.jungle < 0.3) return
  const many = mid.jungle > mid.woods ? 200 : 120
  for (let n = 0; n < many; n++) {
    const x = x0 + roll() * BRUSH, z = z0 + roll() * BRUSH, luck = roll(), kind = roll(), size = roll(), t = roll()
    const share = lands(x, z), { woods, jungle, autumn } = thick(x, z, share), here = max(woods, jungle), glade = share.woods > 0.6 && !jungle && max(abs(x), abs(z)) > 250
    if (luck > max(here, glade ? 0.22 : 0) || share.desert > 0.3) continue
    const y = ground(x, z)
    if (y < 0.7 || y < 3.2 && soil(x, z, y).sand > 0.25 || !free(x, z, 0.5)) continue
    const gap = track(x, z) - TRAIL
    if (gap < 0) continue
    if (jungle > woods) {
      // Lower beside the trails, so that one sees where they go.
      const s = (0.75 + 0.6 * size) * min(1, 0.6 + 0.2 * gap)
      if (kind < 0.30) put(x, y - 0.04, z, s * 1.15, s * 1.25, s * 1.15, KIND.taro, t)
      else if (kind < 0.52) put(x, y - 0.05, z, s * 1.25, s * (1 + 0.4 * t), s * 1.25, KIND.leafy, t)
      else if (kind < 0.74) put(x, y - 0.03, z, s * 1.1, s * 0.95, s * 1.1, KIND.fern, t)
      else if (kind < 0.87) put(x, y - 0.03, z, s, s * 1.15, s, KIND.torch, t)
      else bush(x, y, z, s * 0.8, 10 + 0.9 * t)
    } else {
      // Flowers in the glades and beside the trails, ferns and toadstools in the shade.
      const light = 1 - woods * min(1, gap / 3), s = 0.65 + 0.5 * size
      if (kind < 0.12 + 0.55 * light) put(x, y - 0.03, z, s * 0.8, s * (0.8 + 0.3 * t), s * 0.8, KIND.bells, t)
      else if (kind < 0.72) put(x, y - 0.03, z, s, s * 0.85, s, KIND.fern, autumn > 0.5 && t > 0.5 ? 1 + t : t)
      else if (kind < 0.86) put(x, y - 0.02, z, 0.6 + 0.5 * size, 0.6 + 0.5 * size, 0.6 + 0.5 * size, KIND.toads, t)
      else bush(x, y, z, 0.45 + 0.4 * size, 0.15 + 0.4 * t, kind < 0.95)
    }
  }
}
