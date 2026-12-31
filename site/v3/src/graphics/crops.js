import { Vector3 } from '../../vendor/three.core.js'
import { KIND } from '../world/plants.js'
import { SUN } from './paint.js'
import { dice } from './textures.js'
import { Shape, mixed } from './models.js'

// What grows in the fields, a bed of 2.4 by 2.4 metres each, one colour a corner: `fine` close by, plain
// further off. Every corner also knows where its plant is rooted, so that a stem gives way as a whole to
// whoever walks through, see CROP in valley.glsl.js. Rows run along z.
const { sin, cos, PI, sqrt, max, pow, atan2 } = Math
const at = (x, y, z) => new Vector3(x, y, z)
const near = (roll, c, much = 0.1) => c.map(v => v * (1 - much + 2 * much * roll()))

class Bed extends Shape {
  constructor(seed) { super(); this.foot = []; this.root = [0, 0]; this.roll = dice(seed) }
  dot(p, c, sway) { this.foot.push(...this.root); return super.dot(p, c, sway) }
  make() { const g = super.make(), Kind = g.attributes.sway.constructor; g.setAttribute('foot', new Kind(new Float32Array(this.foot), 2)); return g }
  tri(a, b, c, ca, cb, cc, sway) { const n = [this.dot(a, ca, sway), this.dot(b, cb, sway), this.dot(c, cc, sway)]; this.index.push(...n) }
  // A leaf in `rows` parts that ends in a tip: `spine(t)` its middle, `wide` metres to each side where it is widest.
  leaf(spine, side, wide, rows, dark, pale, from, to, peak = 0.35) {
    let last
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, p = spine(t), sway = from + (to - from) * t
      if (k === rows) { const tip = this.dot(p, pale, sway); this.index.push(last[0], last[1], tip); break }
      const w = wide * (t < peak ? 0.45 + 0.55 * t / peak : 1 - 0.75 * pow((t - peak) / (1 - peak), 1.4)), row = [this.dot(p.clone().addScaledVector(side, w), dark, sway), this.dot(p.clone().addScaledVector(side, -w), mixed(dark, pale, 0.45), sway)]
      if (last) this.index.push(last[0], last[1], row[0], row[0], last[1], row[1])
      last = row
    }
  }
  // A lump of `sides` with ribs, [half as wide, high] from below to above.
  lump(x, z, rows, sides, colour, rib = 0) {
    this.sweep(rows.map(([, y]) => at(x, y, z)), sides, (t, k) => rows[Math.round(t * (rows.length - 1))][0] * (1 - rib * (k % 2)), (t, k) => colour(t, k))
  }
}
const across = a => at(cos(a), 0, -sin(a))
const arch = (x, y, z, a, long, rise, fall) => t => at(x + long * t * sin(a), y + rise * t - fall * t * t, z + long * t * cos(a))

// Where the stalks of a bed stand; the ones close by, which are drawn one by one like the corn of the valley,
// stand in the same places.
export const STALKS = (() => { const roll = dice(311), all = []; for (const x of [-0.8, 0, 0.8]) for (let k = 0; k < 5; k++) all.push([x + 0.1 * (roll() - 0.5), 0.48 * (k - 2) + 0.12 * (roll() - 0.5), roll()]); return all })()
function maize() {
  const s = new Bed(312), { roll } = s
  for (const [x, z, t] of STALKS) {
    s.root = [x, z]
    const h = 1.36 + 0.5 * t, turn = t * 41
    const foot = [0.13, 0.22, 0.065], mid = [0.36, 0.46, 0.13], tip = [0.72, 0.70, 0.22]
    s.leaf(k => at(x, h * k, z), across(turn), 0.026, 1, foot, mid, 0, 0.7, 0.9)
    for (let f = 0; f < 5; f++) {
      const u = f / 5, a = turn + f * 2.39996, spread = 0.66 - 0.28 * u
      s.leaf(arch(x, h * (0.12 + 0.62 * u), z, a, spread, 0.62 + 0.2 * u, 0.42 - 0.1 * u), across(a), 0.062, 2, mixed(foot, mid, 0.3 + 0.7 * u), mixed(mid, tip, 0.25 + 0.75 * u), 0.2 + 0.5 * u, 0.7 + 0.5 * u)
    }
    for (let f = 0; f < 3; f++) { const a = turn + f * 2.1; s.leaf(arch(x, h * 0.93, z, a, 0.13, 0.28, 0.02), across(a), 0.02, 1, [0.80, 0.62, 0.28], [0.98, 0.78, 0.38], 0.9, 1.2) }
    if (roll() < 0.5) s.leaf(arch(x, h * 0.52, z, turn + 1, 0.09, 0.26, 0), across(turn + 1), 0.05, 1, [0.86, 0.60, 0.16], [0.97, 0.78, 0.30], 0.4, 0.5)
  }
  return s.make()
}
// Stems so close that only their ears show; each blade is a few of them far away.
function wheat(fine) {
  const s = new Bed(321), { roll } = s, n = fine ? 14 : 9
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const x = 2.4 * ((i + 0.5 + 0.7 * (roll() - 0.5)) / n - 0.5), z = 2.4 * ((k + 0.5 + 0.7 * (roll() - 0.5)) / n - 0.5), a = roll() * 6.3, h = 0.52 + 0.16 * roll(), lean = 0.05 + 0.1 * roll()
    s.root = [x, z]
    const straw = near(roll, [0.66, 0.50, 0.20]), gold = near(roll, [0.97, 0.76, 0.34]), stem = arch(x, 0, z, a, lean, h, 0), side = across(a), top = stem(1)
    const w = fine ? 0.006 : 0.024, foot = [s.dot(at(x, 0, z).addScaledVector(side, w * 2), [0.40, 0.30, 0.13], 0), s.dot(at(x, 0, z).addScaledVector(side, -w * 2), [0.44, 0.33, 0.14], 0)], neck = s.dot(top, straw, 0.6)
    s.index.push(foot[0], foot[1], neck)
    // The ear nods a little: grains on both sides of it, one above the other, and a beard.
    const out = at(sin(a), 0, cos(a)), ear = arch(top.x, top.y, top.z, a, 0.08, 0.2, 0.05), rust = mixed(gold, [0.62, 0.38, 0.12], 0.62), pale = mixed(gold, [1, 0.93, 0.64], 0.6)
    if (!fine) {
      const mid = ear(0.42), m = [s.dot(mid.clone().addScaledVector(side, 0.042), gold, 0.7), s.dot(mid.clone().addScaledVector(side, -0.042), rust, 0.7), s.dot(ear(1), pale, 0.8)]
      s.index.push(neck, m[0], m[1], m[0], m[1], m[2])
      continue
    }
    s.leaf(ear, side, 0.017, 2, rust, gold, 0.65, 0.8, 0.45)
    for (let g = 0; g < 5; g++) {
      const e = g % 2 ? -1 : 1, t = 0.1 + g * 0.15
      s.index.push(s.dot(ear(t), rust, 0.7), s.dot(ear(t + 0.17).addScaledVector(side, e * (0.034 - 0.003 * g)), g % 2 ? gold : pale, 0.75), s.dot(ear(t + 0.24), gold, 0.75))
    }
    if (k % 3 === 0) s.leaf(arch(x, h * 0.3, z, a + 2, 0.16, 0.2, 0.2), across(a + 2), 0.01, 1, [0.52, 0.46, 0.18], straw, 0.3, 0.6)
  }
  return s.make()
}
// They all look the same way, to where the sun stands: a bed is never turned round, see `beds` in thickets.js.
function sunflower(fine) {
  const s = new Bed(331), { roll } = s
  for (const x of [-0.8, 0, 0.8]) for (let k = 0; k < 4; k++) {
    const u = x + 0.12 * (roll() - 0.5), z = 0.6 * (k - 1.5) + 0.14 * (roll() - 0.5), h = 1.16 + 0.32 * roll(), turn = roll() * 6.3
    s.root = [u, z]
    const green = near(roll, [0.24, 0.40, 0.12]), pale = near(roll, [0.52, 0.64, 0.20])
    s.leaf(t => at(u, h * t, z + 0.05 * t * t), at(1, 0, 0), 0.02, 1, [0.22, 0.30, 0.10], green, 0, 0.7, 0.9)
    if (fine) s.leaf(t => at(u, h * t, z + 0.05 * t * t), at(0, 0, 1), 0.02, 1, [0.22, 0.30, 0.10], green, 0, 0.7, 0.9)
    for (let f = 0; f < (fine ? 6 : 3); f++) { const a = turn + f * 2.39996, v = f / (fine ? 6 : 3); s.leaf(arch(u, h * (0.2 + 0.6 * v), z, a, 0.38 - 0.12 * v, 0.24, 0.32), across(a), 0.12 - 0.03 * v, 2, green, pale, 0.2 + 0.4 * v, 0.6 + 0.3 * v, 0.4) }
    // Its head: a brown middle in a wheel of petals, tipped up a little.
    const a = 0.22 * (roll() - 0.5) + HEAD, up = 0.30, out = at(sin(a) * cos(up), sin(up), cos(a) * cos(up)), side = across(a), top = side.clone().cross(out).multiplyScalar(-1), hub = at(u, h + 0.02, z + 0.05).addScaledVector(out, 0.06), r = 0.13 + 0.035 * roll(), many = fine ? 13 : 7
    const spot = (b, w, d) => hub.clone().addScaledVector(side, w * sin(b)).addScaledVector(top, w * cos(b)).addScaledVector(out, d), dark = [0.27, 0.15, 0.08], rust = [0.52, 0.29, 0.10], mid = s.dot(hub.clone().addScaledVector(out, 0.025), dark, 0.8)
    const rim = Array.from({ length: many }, (_, p) => s.dot(spot(p / many * 2 * PI, r * 0.62, 0.01), rust, 0.8))
    for (let p = 0; p < many; p++) {
      const b = p / many * 2 * PI, e = PI / many, gold = near(roll, [1, 0.74, 0.10], 0.06), next = rim[(p + 1) % many]
      s.index.push(mid, rim[p], next)
      if (!fine) { s.index.push(rim[p], s.dot(spot(b + e, r * 1.6, -0.02), gold, 0.9), next); continue }
      const tip = s.dot(spot(b + e, r * (1.62 + 0.2 * roll()), -0.02), mixed(gold, [1, 0.9, 0.4], 0.5), 0.9), w = [s.dot(spot(b - e * 0.1, r * 1.12, 0), gold, 0.85), s.dot(spot(b + e * 2.1, r * 1.12, 0), gold, 0.85)]
      s.index.push(rim[p], w[0], tip, rim[p], tip, next, next, tip, w[1])
    }
  }
  return s.make()
}
// Which way they look before the bed is turned: rows run one of two ways, so this is half between.
const HEAD = atan2(SUN[0], SUN[2]) - 0.14 - PI / 4

function straw(fine) {
  const s = new Bed(341), { roll } = s
  for (const x of [-0.8, 0, 0.8]) for (let k = 0; k < (fine ? 34 : 15); k++) {
    const z = 2.4 * ((k + roll()) / (fine ? 34 : 15) - 0.5), u = x + 0.16 * (roll() - 0.5), a = roll() * 6.3, h = 0.07 + 0.1 * roll()
    s.root = [u, z]
    s.leaf(arch(u, 0, z, a, 0.05, h, 0), across(a), fine ? 0.009 : 0.022, 1, near(roll, [0.60, 0.44, 0.19]), near(roll, [0.98, 0.80, 0.42]), 0, 0.12)
  }
  // Some of it lies about.
  if (fine) for (let k = 0; k < 16; k++) { const a = roll() * 6.3, x = 2.3 * (roll() - 0.5), z = 2.3 * (roll() - 0.5); s.root = [x, z]; s.leaf(t => at(x + 0.24 * t * sin(a), 0.045 + 0.02 * roll(), z + 0.24 * t * cos(a)), across(a), 0.008, 1, [0.80, 0.62, 0.28], [0.96, 0.80, 0.44], 0, 0) }
  return s.make()
}
function pumpkin(fine) {
  const s = new Bed(351), { roll } = s, spots = [[-0.62, -0.55, 0.27], [0.5, 0.42, 0.33], [0.78, -0.8, 0.2], [-0.45, 0.85, 0.22]]
  for (const [x, z, r] of spots) {
    s.root = [x, z]
    const orange = near(roll, [0.93, 0.47, 0.10], 0.08), dark = mixed(orange, [0.55, 0.20, 0.06], 0.6), rows = fine ? [[0.45, 0], [0.92, 0.18], [1, 0.42], [0.82, 0.68], [0.42, 0.80], [0.12, 0.74]] : [[0.6, 0], [1, 0.36], [0.62, 0.74], [0.05, 0.76]]
    s.lump(x, z, rows.map(([w, y]) => [w * r, y * r * 1.02 - 0.02]), fine ? 14 : 7, (t, k) => mixed(k % 2 && fine ? dark : orange, dark, max(0, 0.55 - 1.4 * t)), fine ? 0.13 : 0)
    s.sweep([at(x, r * 0.72, z), at(x + 0.02, r * 0.95, z), at(x + 0.07, r * 1.1, z + 0.03)], fine ? 5 : 3, t => 0.034 - 0.012 * t, () => [0.42, 0.44, 0.18])
  }
  // Vines run along the row, with a broad leaf on every turn.
  for (let k = 0; k < (fine ? 26 : 13); k++) {
    const row = [-0.6, 0.6][k % 2], z = 2.4 * ((k + 0.5) / (fine ? 26 : 13) - 0.5), x = row + 0.42 * sin(k * 1.7), a = roll() * 6.3, h = 0.13 + 0.13 * roll(), size = 0.15 + 0.07 * roll()
    s.root = [x, z]
    const green = near(roll, [0.20, 0.38, 0.12]), pale = near(roll, [0.50, 0.64, 0.20]), hub = s.dot(at(x, h, z), pale, 0.3), five = fine ? 7 : 5
    const rim = Array.from({ length: five }, (_, p) => { const b = a + p / five * 2 * PI; return s.dot(at(x + size * (p % 2 && fine ? 0.78 : 1.05) * sin(b), h - 0.03 - 0.05 * roll(), z + size * (p % 2 && fine ? 0.78 : 1.05) * cos(b)), green, 0.35) })
    for (let p = 0; p < five; p++) s.index.push(hub, rim[p], rim[(p + 1) % five])
    if (fine) s.leaf(t => at(x, h * t, z), across(a), 0.01, 1, green, pale, 0, 0.3, 0.9)
  }
  return s.make()
}
function cabbage(fine) {
  const s = new Bed(361), { roll } = s
  for (const x of [-0.8, 0, 0.8]) for (let k = 0; k < 4; k++) {
    const u = x + 0.07 * (roll() - 0.5), z = 0.6 * (k - 1.5) + 0.07 * (roll() - 0.5), r = 0.15 + 0.03 * roll(), red = k === 3 && x === 0
    s.root = [u, z]
    const heart = red ? [0.56, 0.34, 0.52] : near(roll, [0.70, 0.80, 0.42]), dark = red ? [0.36, 0.22, 0.40] : near(roll, [0.26, 0.46, 0.26]), pale = red ? [0.62, 0.46, 0.60] : near(roll, [0.62, 0.76, 0.46])
    s.lump(u, z, (fine ? [[0.6, 0.02], [1, 0.4], [0.86, 0.9], [0.4, 1.2], [0.03, 1.28]] : [[0.9, 0.02], [0.9, 0.75], [0.05, 1.24]]).map(([w, y]) => [w * r, y * r]), fine ? 8 : 4, (t, j) => mixed(dark, heart, 0.3 + 0.7 * t - 0.12 * (j % 2)))
    for (let f = 0; f < (fine ? 8 : 5); f++) {
      const a = roll() + f * 2.39996, v = f / 8, long = (0.27 - 0.07 * v) * (fine ? 1 : 1.1)
      s.leaf(arch(u, 0.02, z, a, long, 0.24 + 0.14 * v, 0.17), across(a), (fine ? 0.1 : 0.17) - 0.02 * v, fine ? 3 : 1, mixed(dark, pale, 0.3 * v), pale, 0.05, 0.25, 0.6)
    }
  }
  return s.make()
}
function lavender(fine) {
  const s = new Bed(371), { roll } = s, many = fine ? 50 : 18
  for (const x of [-0.8, 0, 0.8]) {
    for (let k = 0; k < many; k++) {
      // Cushions side by side, their spikes leaning outward.
      const z = 2.4 * ((k + 0.5) / many - 0.5), clump = (z + 1.2) / 0.6 % 1 - 0.5, side = 0.44 * (roll() - 0.5), a = atan2(side, clump * 0.4) + 0.4 * (roll() - 0.5), h = 0.33 + 0.13 * roll() - 0.12 * Math.abs(clump)
      s.root = [x, z]
      const stem = arch(x + side * 0.4, 0, z, a, 0.17 * sqrt(side * side * 14 + clump * clump * 1.4), h, 0), top = stem(1), e = across(a + 1.2 * roll()), violet = mixed(near(roll, [0.47, 0.34, 0.72]), [0.72, 0.50, 0.86], 0.6 * roll()), dark = mixed(violet, [0.27, 0.17, 0.40], 0.5), pale = mixed(violet, [0.92, 0.80, 1], 0.5)
      s.leaf(stem, e, fine ? 0.008 : 0.03, 1, [0.27, 0.34, 0.20], near(roll, [0.48, 0.56, 0.34]), 0, 0.5, 0.2)
      if (!fine) { const n = [[0, -0.03, dark], [0.043, 0.05, violet], [-0.043, 0.05, violet], [0, 0.17, pale]].map(([w, y, c]) => s.dot(top.clone().addScaledVector(e, w).add(at(0, y, 0)), c, 0.6)); s.index.push(n[0], n[1], n[2], n[2], n[1], n[3]); continue }
      // Whorls of flowers, one above the other and a gap below the last ones.
      for (const [y, w] of [[-0.075, 0.017], [0, 0.026], [0.045, 0.024], [0.09, 0.018]]) {
        const p = y => top.clone().add(at(0, y, 0)), n = [s.dot(p(y), dark, 0.55), s.dot(p(y + 0.034).addScaledVector(e, w), violet, 0.6), s.dot(p(y + 0.03).addScaledVector(e, -w), mixed(violet, dark, 0.35), 0.6), s.dot(p(y + 0.072), pale, 0.65)]
        s.index.push(n[0], n[1], n[2], n[2], n[1], n[3])
      }
    }
    // The cushions themselves: narrow silvery leaves.
    for (let c = 0; c < 4; c++) for (let f = 0; f < (fine ? 15 : 5); f++) {
      const z = 0.6 * (c - 1.5), a = f * 2.39996 + c, v = (f % 5) / 5
      s.root = [x, z]
      s.leaf(arch(x + 0.05 * sin(a), 0, z + 0.08 * cos(a), a, 0.27 - 0.17 * v, 0.17 + 0.13 * v, 0.06), across(a), fine ? 0.012 : 0.045, 1, [0.22, 0.29, 0.19], near(roll, [0.55, 0.64, 0.45]), 0, 0.35)
    }
  }
  return s.make()
}
// A round bale of straw on its side: 1.3 metres high, 1.2 long, rolled up tight.
function bale(fine) {
  const s = new Shape(), roll = dice(381), sides = fine ? 20 : 10, r = 0.66
  const gold = [0.93, 0.72, 0.34], dark = [0.68, 0.47, 0.19]
  let last
  for (const [x, w] of [[-0.6, 0.94], [-0.52, 1], [0.52, 1], [0.6, 0.94]]) {
    const ring = Array.from({ length: sides + 1 }, (_, k) => { const a = k % sides / sides * 2 * PI; return s.dot(at(x, r + r * w * (1 + 0.018 * (k % 2 ? -1 : 1)) * cos(a), r * w * sin(a)), mixed(gold, dark, (k % 3 === 0 ? 0.42 : 0.08) + 0.35 * max(0, -cos(a))), 0) })
    if (last) for (let k = 0; k < sides; k++) s.index.push(last[k], ring[k], last[k + 1], last[k + 1], ring[k], ring[k + 1])
    last = ring
  }
  // Its ends show how it was rolled: rings of light and dark.
  for (const e of [-1, 1]) {
    const rows = fine ? 6 : 3
    let before
    for (let j = 0; j <= rows; j++) {
      const ring = Array.from({ length: sides + 1 }, (_, k) => { const a = k % sides / sides * 2 * PI, w = r * 0.94 * (1 - j / rows); return s.dot(at(e * (0.6 + 0.03 * sin(j * 2)), r + w * cos(a), w * sin(a)), mixed(j % 2 ? [0.62, 0.42, 0.17] : [0.98, 0.80, 0.44], dark, 0.25 * roll()), 0) })
      if (before) for (let k = 0; k < sides; k++) s.index.push(before[k], ring[k], before[k + 1], before[k + 1], ring[k], ring[k + 1])
      before = ring
    }
  }
  return s.make()
}
// Two sticks, an old shirt, a sack for a head and a hat with a hole in it.
function scarecrow() {
  const s = new Shape(), wood = [0.46, 0.31, 0.19], sack = [0.90, 0.74, 0.48], shirt = k => k % 4 < 2 ? [0.78, 0.23, 0.18] : [0.93, 0.80, 0.62], hat = [0.55, 0.36, 0.17]
  s.sweep([at(0, -0.3, 0), at(0.02, 0.8, 0), at(0, 1.72, 0)], 6, () => 0.045, (t, k) => k % 2 ? wood : [0.60, 0.42, 0.26])
  s.sweep([at(-0.92, 1.26, 0), at(0, 1.34, 0.01), at(0.92, 1.24, 0)], 6, () => 0.035, (t, k) => k % 2 ? wood : [0.60, 0.42, 0.26])
  // The shirt: a bell round the post and two sleeves with straw in them.
  s.sweep([[0.30, 0.62], [0.27, 0.8], [0.24, 1.0], [0.25, 1.2], [0.17, 1.38], [0.06, 1.42]].map(([, y]) => at(0, y, 0)), 12, (t, k) => [0.30, 0.27, 0.24, 0.25, 0.17, 0.06][Math.round(t * 5)] * (1 + (t < 0.1 ? 0.14 * (k % 2) : 0)), (t, k) => shirt(k + Math.round(t * 5) * 2))
  for (const e of [-1, 1]) {
    s.sweep([0.14, 0.36, 0.58, 0.72].map((x, k) => at(e * x, 1.34 - 0.03 * k, 0)), 8, t => 0.13 - 0.02 * t, (t, k) => shirt(k + Math.round(t * 3) * 2))
    for (let k = 0; k < 9; k++) { const a = k * 2.4, p = at(e * 0.70, 1.25, 0), tip = at(e * (0.88 + 0.06 * (k % 3)), 1.23 + 0.11 * sin(a), 0.11 * cos(a)), n = [s.dot(p.clone().add(at(0, 0.02, 0)), [0.82, 0.62, 0.27], 0), s.dot(p.clone().add(at(0, -0.03, 0.03)), [0.82, 0.62, 0.27], 0), s.dot(tip, [1, 0.84, 0.46], 0)]; s.index.push(...n) }
  }
  s.sweep([[0.08, 1.44], [0.17, 1.52], [0.20, 1.64], [0.17, 1.77], [0.08, 1.83]].map(([, y]) => at(0, y, 0)), 12, t => [0.08, 0.17, 0.20, 0.17, 0.08][Math.round(t * 4)], (t, k) => mixed(sack, [0.72, 0.54, 0.32], k % 3 ? 0.1 : 0.4))
  // Button eyes and a stitched smile, towards z.
  const face = (x, y, w, h, c) => { const z = sqrt(max(0, 0.0420 - x * x - (y - 1.64) ** 2 * 0.8)) + 0.012, n = [[-w, -h], [w, -h], [-w, h], [w, h]].map(([a, b]) => s.dot(at(x + a, y + b, z), c, 0)); s.index.push(n[0], n[1], n[2], n[2], n[1], n[3]) }
  for (const x of [-0.07, 0.07]) face(x, 1.68, 0.021, 0.026, [0.16, 0.12, 0.15])
  for (let k = -2; k <= 2; k++) face(k * 0.034, 1.575 + 0.006 * k * k, 0.012, 0.012, [0.38, 0.20, 0.16])
  s.sweep([[0.36, 1.765], [0.33, 1.80], [0.17, 1.80], [0.15, 1.94], [0.11, 2.05], [0.01, 2.06]].map(([, y], k) => at(0.012 * k, y, 0)), 14, (t, k) => [0.36, 0.33, 0.17, 0.15, 0.11, 0.01][Math.round(t * 5)] * (1 + 0.05 * sin(k * 2.7)), (t, k) => { const row = Math.round(t * 5); return row === 2 ? [0.72, 0.22, 0.16] : mixed(hat, [0.78, 0.56, 0.28], k % 2 ? 0.55 : 0.2) })
  return s.make()
}

// Like GREENS in greenery.js. `crop`: gives way to whoever walks through.
export const CROPS = {
  [KIND.maize]: { build: () => maize(), room: [1900], crop: true, shade: true },
  [KIND.wheat]: { build: wheat, plain: 10, room: [160, 1500], crop: true }, [KIND.sunflower]: { build: sunflower, plain: 11, room: [160, 1500], crop: true, shade: true },
  [KIND.straw]: { build: straw, plain: 9, end: 34, room: [130, 500], crop: true }, [KIND.pumpkin]: { build: pumpkin, plain: 10, room: [150, 900], crop: true },
  [KIND.cabbage]: { build: cabbage, plain: 9, room: [130, 900], crop: true }, [KIND.lavender]: { build: lavender, plain: 9, room: [130, 1300], crop: true },
  [KIND.bale]: { build: bale, plain: 22, room: [40, 220], shade: true }, [KIND.scarecrow]: { build: scarecrow, room: [24], shade: true }
}
