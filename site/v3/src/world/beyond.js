import { clamp, ground, pathway, road, shore, slope, snow } from './terrain.js'
import { claimed, way } from './lands.js'
import { KIND, barriers, limbs } from './plants.js'
import { finish } from './kit.js'
import { GREEN, earth, housed, paving, runway, street } from './plan.js'

// What grows outside the old meadow: firs up the mountain, trees around the village, grass in the vale.
const { sin, cos, abs, hypot } = Math
const CELL = 7.25

// Trees that stood where the road, the path or the village now runs are taken away, and stones where houses stand.
function cleared(v) {
  const out = new Float32Array(v.length)
  let n = 0, felled = false
  for (let a = 0; a < v.length; a += 8) {
    const k = v[a + 6], x = v[a], z = v[a + 2]
    if (k === KIND.trunk) felled = z > 56 || z < -56 && pathway(x, z)[0] < 4.5
    else if (![KIND.crown, KIND.limb, KIND.root].includes(k)) felled = false
    if (z > 56 && k === KIND.rock && housed(x, z) < v[a + 3]) continue
    if (felled || k === KIND.spray || k === KIND.shrubSpray) continue
    out.set(v.subarray(a, a + 8), n); n += 8
  }
  return out.subarray(0, n)
}

// Takes the meadow's records and returns those of the whole land, with the shade the new trees throw.
// It takes a while: `growing` says in between how far it is, so that the page can move, see loading.js.
export const grow = meadow => finish(growing(meadow))
export function* growing(meadow) {
  const mid = meadow.findIndex((k, i) => i % 8 === 6 && k === KIND.cell) - 6
  const old = cleared(meadow.subarray(0, mid)), cells = meadow.slice(mid)
  const more = [], shade = [], place = (...record) => more.push(...record)
  let seed = 4211
  const roll = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  // Whatever grows around the village has dice of its own, so a new house takes away what stood in
  // its place and moves nothing else.
  const dice = (bed, a) => { seed = Math.imul(bed * 4096 + a + 1, 2654435761) >>> 0; roll(); roll() }
  const tree = (x, z, s, t, near = true, paved = false) => {
    const y = ground(x, z), before = more.length
    place(x, y + 1.4 * s, z, 0.33 * s, 2.35 * s, 0.33 * s, KIND.trunk, t)
    limbs(place, roll, x, y, z, s, t, false, near)
    // Building land and the market stay clear. The dice are thrown all the same, for what follows.
    if (claimed(x, z, 2.5) || !paved && paving(x, z) < 0.6) { more.length = before; return }
    shade.push([x, z, 1.2 * s, 200], [x - 2.65 * s, z + 1.5 * s, 3.6 * s, 120])
  }
  const stone = (x, z, r) => place(x, ground(x, z) + 0.1 * r, z, 1.1 * r, r * (0.6 + 0.7 * roll()), r, KIND.rock, roll())

  // Firs climb the mountain and grow thinner towards the top.
  for (let a = 0; a < 330; a++) {
    const x = roll() * 124 - 62, z = -59 - roll() * 48, s = 0.55 + roll() * 0.6, high = ground(x, z), t = roll() * 0.15
    const [u, w] = slope(x, z)
    if (roll() < high / 25 || hypot(u, w) > 1.3 || pathway(x, z)[0] < 3.4 || abs(x) > 60) continue
    tree(x, z, s, t, false)
  }
  for (let a = 0; a < 60; a++) {
    const x = roll() * 100 - 50, z = -58 - roll() * 50, r = 0.35 + roll() * 0.9
    if (pathway(x, z)[0] > 2.2 + r) stone(x, z, r)
  }
  yield 0.15
  // Around the village: a ring of mixed woods below the hills, single trees in the gardens.
  for (let a = 0; a < 420; a++) {
    dice(1, a)
    const x = roll() * 150 - 75, z = 60 + roll() * 116, rim = Math.max(abs(x) - 62, z - 168, abs(x) > 20 ? 66 - z : -9)
    const s = 0.5 + roll() * 0.55, t = roll()
    if (rim < 0 && a % 13 || a % 3 === 0 && rim < 0 && a % 13 || shore(x, z) < 2 || street(x, z) < 3.4 || housed(x, z) < 3.2 || runway(x, z) < 9 || abs(x - road(z)) < 5 || way(x, z)[0] < 5) continue
    tree(x, z, s, t, abs(x) < 66 && rim < 2)
  }
  yield 0.35
  // A row of poplars leads into the village.
  for (const z of [64.5, 68.5]) for (const side of [-1, 1]) tree(road(z) + side * 5.6, z, 0.8, 0.22)
  // The big tree on the market, and two along the quarter's streets.
  dice(2, 0)
  for (const [x, z, s, t] of [[...GREEN, 1.15, 0.52], [18.2, 100, 0.7, 0.5], [59, 69.4, 0.8, 0.4]]) tree(x, z, s, t, true, true)
  for (let a = 0; a < 26; a++) {
    dice(3, a)
    const turn = a * 2.4, x = -47 + (24 + 3 * roll()) * sin(turn), z = 88 + (19.5 + 3 * roll()) * cos(turn)
    if (shore(x, z) > 1 && street(x, z) > 1 && x < -24.5) { const r = 0.2 + roll() * 0.5; if (housed(x, z) > r + 0.6) stone(x, z, r) }
  }
  // Reeds and bushes on the far shore.
  for (let a = 0; a < 40; a++) {
    dice(4, a)
    const x = -72 + roll() * 144, z = 62 + roll() * 108, r = 0.4 + roll() * 0.4
    if (shore(x, z) < 1.3 || street(x, z) < 2.9 || housed(x, z) < 1.4 || runway(x, z) < 7 || abs(x - road(z)) < 3 || way(x, z)[0] < 3) continue
    const before = more.length
    for (let f = 0; f < 4; f++) {
      const angle = a + f * 2.4, span = f ? r * 0.6 : 0, u = x + span * sin(angle), w = z + span * cos(angle), size = r * (f ? 0.6 : 0.8)
      place(u, ground(u, w) + size * 0.6, w, size, size * 0.87, size * 0.94, KIND.shrub, 0.3 + 0.3 * roll())
    }
    if (claimed(x, z, 1)) more.length = before
  }

  // Grass, in cells like the meadow's own.
  const blades = []
  dice(5, 0)
  const sown = function* (from, to, rows, start, many) {
    for (let row = 0; row < rows; row++) for (let col = from; col < to; col++) {
      if (col === from) yield 0.4 + 0.5 * row / rows
      const cx = (col + 0.5) * CELL, cz = start + (row + 0.5) * CELL, header = blades.length, at = blades.length
      blades.push(cx, 0, cz, 0, 0, 0, KIND.cell, 0)
      for (let a = 0; a < many; a++) {
        const x = cx + (roll() - 0.5) * CELL, z = cz + (roll() - 0.5) * CELL, t = roll(), r = roll()
        if (abs(z) < 58 && abs(x) < 58 || shore(x, z) < 1.4 || street(x, z) < 0.1 || paving(x, z) < 0.05 || housed(x, z) < 0.2 || earth(x, z) < t * 0.6) continue
        if (z < 0 && (snow(x, z) > 0.05 || r < snow(x, z))) continue
        let h = 0.18 + 0.235 * t
        if (shore(x, z) < 1.8) h *= 1.9
        if (runway(x, z) < 8) h *= 0.55
        blades.push(x, ground(x, z) - 0.045, z, 13 + 18 * r * r, h, 0.08, KIND.grass, t)
      }
      if (blades.length === at + 8) blades.length = at
      else blades[header + 3] = blades.length
    }
  }
  yield* sown(-10, 10, 16, 58, 380)
  yield* sown(-9, 9, 3, -58 - 3 * CELL, 380)

  yield 0.92
  const all = new Float32Array(old.length + more.length + cells.length + blades.length)
  all.set(old); all.set(more, old.length)
  let base = old.length + more.length
  for (const part of [cells, blades]) {
    all.set(part, base)
    const shift = base - (part === cells ? mid : 0)
    for (let i = base; i < base + part.length;) {
      if (all[i + 6] !== KIND.cell) throw Error('A cell of grass is out of step')
      all[i + 3] += shift
      i = all[i + 3]
    }
    base += part.length
  }
  return { records: all, shade, walls: barriers(all, 190) }
}
