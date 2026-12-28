import { Vector3 } from 'three'
import { FINS, KIND, PROPS } from '../world/plants.js'
import { dice } from './textures.js'
import { Shape, mixed } from './models.js'

// Whole plants of the woods and the jungle, one colour a corner: `fine` close by, plain further
// off. In metres where world/plants.js says how solid they are, else about one wide.
const { sin, cos, PI, sqrt, max, min, pow, abs } = Math
const at = (x, y, z) => new Vector3(x, y, z)
const line = (list, n) => { const c = []; for (let k = 0; k <= n; k++) { const t = k / n * (list.length - 1), i = min(list.length - 2, Math.floor(t)); c.push(at(...list[i]).lerp(at(...list[i + 1]), t - i)) } return c }
const near = (roll, c, much = 0.12) => c.map(v => v * (1 - much + 2 * much * roll()))

// One folded blade: `spine(t)` is its middle, `wide(t)` half its width, `side` where that points.
function blade(s, spine, side, wide, rows, edge, rib, fold = 0.35, from = 0.05, to = 0.75) {
  let last
  for (let k = 0; k <= rows; k++) {
    const t = k / rows, p = spine(t), w = wide(t, k), sway = from + (to - from) * t, c = typeof edge === 'function' ? edge(t, k) : edge
    const row = [s.dot(p.clone().addScaledVector(side, w).setY(p.y + w * fold), c, sway), s.dot(p, rib, sway), s.dot(p.clone().addScaledVector(side, -w).setY(p.y + w * fold), c, sway)]
    if (last) for (const j of [0, 1]) s.index.push(last[j], last[j + 1], row[j], row[j], last[j + 1], row[j + 1])
    last = row
  }
}
const arch = (a, long, rise, fall, foot = at(0, 0, 0)) => t => at(foot.x + long * t * sin(a), foot.y + rise * t - fall * t * t, foot.z + long * t * cos(a))
const across = a => at(cos(a), 0, -sin(a))

// Fronds with leaflets on both sides; far away each is one blade.
function frond(s, roll, a, spine, long, wide, fine, pairs, dark, pale, sway = 0.7) {
  const side = across(a), out = at(sin(a), 0, cos(a)), shape = t => wide * pow(sin(PI * (0.14 + 0.84 * t)), 0.8)
  if (!fine) { blade(s, spine, side, t => 0.75 * shape(t), 4, dark, pale, -0.25, 0.05, sway); return }
  blade(s, spine, side, t => 0.014 * long * (1.2 - t), 5, pale, pale, 0, 0.05, sway)
  for (let k = 0; k < pairs; k++) for (const e of [-1, 1]) {
    const t = 0.08 + 0.92 * k / (pairs - 0.4), p = spine(t), q = spine(min(1, t + 0.085)), l = shape(t) * (0.9 + 0.2 * roll())
    const tip = p.clone().addScaledVector(side, e * l).addScaledVector(out, l * 0.45); tip.y -= l * 0.28
    const mid = q.clone().lerp(tip, 0.45).addScaledVector(out, l * 0.14), n = [s.dot(p, dark, sway * t), s.dot(q, pale, sway * t), s.dot(mid, pale, sway * t + 0.05), s.dot(tip, mixed(dark, pale, 0.6), sway * t + 0.1)]
    s.index.push(n[0], n[1], n[2], n[0], n[2], n[3])
  }
}
function fern(fine) {
  const s = new Shape(), roll = dice(101), many = fine ? 10 : 7
  for (let f = 0; f < many; f++) {
    const a = f * 2.39996, young = f / many, long = 0.95 - 0.35 * young + 0.12 * roll(), dark = near(roll, [0.15, 0.34, 0.12]), pale = mixed(near(roll, [0.44, 0.66, 0.20]), [0.70, 0.80, 0.30], 0.35 * young)
    frond(s, roll, a, arch(a, long, 1.2 + 0.7 * young, 1.12 + 0.2 * roll()), long, 0.27, fine, 9, dark, pale, 0.5)
  }
  return s.make()
}
function fernTree(fine) {
  const s = new Shape(), roll = dice(102), top = 3.1
  const trunk = line([[0, -0.3, 0], [0.06, 1, 0.03], [-0.04, 2.2, 0], [0, top, 0]], fine ? 12 : 3), n = trunk.length - 1
  s.sweep(trunk, fine ? 7 : 4, (t, k) => (0.21 - 0.08 * t) * (Math.round(t * n) % 2 ? 0.86 : 1.06), (t, k) => (Math.round(t * n) + k) % 2 ? [0.20, 0.13, 0.10] : [0.42, 0.28, 0.17])
  const many = fine ? 13 : 9
  for (let f = 0; f < many; f++) {
    const a = f * 2.39996, young = f / many, long = 2.5 - 1 * young, dark = near(roll, [0.13, 0.36, 0.14]), pale = mixed([0.40, 0.66, 0.20], [0.70, 0.82, 0.32], 0.5 * young)
    frond(s, roll, a, arch(a, long, 1.15 + 1.4 * young, 1.75 + 0.5 * roll(), at(0, top - 0.08, 0)), long, 0.62, fine, 12, dark, pale, 1.1)
  }
  // Old fronds hang down along the trunk, young ones are still rolled up.
  if (fine) for (let f = 0; f < 5; f++) { const a = f * 1.3 + 0.4; blade(s, t => at((0.13 + 0.34 * sin(PI * min(1, t * 0.8))) * sin(a), top - 0.1 - 1.15 * t, (0.13 + 0.34 * sin(PI * min(1, t * 0.8))) * cos(a)), across(a), t => 0.09 * sin(PI * (0.1 + 0.85 * t)), 4, [0.42, 0.29, 0.15], [0.60, 0.44, 0.22], 0.2) }
  return s.make()
}
// Paddles two metres long, torn by the wind, and a bunch of fruit with its dark red bud.
function banana(fine) {
  const s = new Shape(), roll = dice(103), top = 1.9
  s.sweep(line([[0, -0.2, 0], [0.04, 0.8, 0.02], [0, top + 0.25, 0]], fine ? 5 : 1), fine ? 8 : 5, t => 0.21 - 0.11 * t, (t, k) => k % 2 ? mixed([0.52, 0.56, 0.24], [0.44, 0.30, 0.16], 0.7 - t) : mixed([0.64, 0.66, 0.30], [0.55, 0.40, 0.22], 0.6 - 0.6 * t))
  for (let f = 0; f < (fine ? 8 : 7); f++) {
    const a = f * 2.39996 + 0.3 * roll(), young = f / 8, long = 1.75 - 0.75 * young, dark = near(roll, [0.18, 0.44, 0.14]), pale = mixed([0.58, 0.76, 0.26], [0.82, 0.88, 0.42], 0.4 * young)
    blade(s, arch(a, long, 1.7 + 1.5 * young, 2 - 0.4 * young + 0.4 * roll(), at(0, top - 0.1, 0)), across(a), (t, k) => t < 0.2 ? 0.03 : 0.33 * pow(sin(PI * min(1, 0.06 + (t - 0.2) * 1.17)), 0.55) * (fine && k % 3 === 2 ? 0.72 : 1), fine ? 13 : 4, (t, k) => k % 2 ? dark : mixed(dark, pale, 0.4), pale, 0.22, 0.05, 1)
  }
  if (fine) {
    const stem = arch(1.1, 0.62, 0.5, 1.15, at(0, top, 0)); let last
    s.sweep([0, 0.35, 0.7, 1].map(stem), 4, () => 0.025, () => [0.42, 0.50, 0.20])
    for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 7; k++) {
      const a = k / 7 * 2 * PI, p = stem(0.78 + 0.09 * ring).add(at(0.075 * sin(a), 0, 0.075 * cos(a)))
      s.sweep([p, p.clone().add(at(0.05 * sin(a), 0.05, 0.05 * cos(a))), p.clone().add(at(0.055 * sin(a), 0.15, 0.055 * cos(a)))], 3, t => 0.024 * (1.1 - t * 0.7), () => ring ? [0.90, 0.80, 0.24] : [0.72, 0.76, 0.26])
    }
    const bud = stem(1); last = bud.clone().add(at(0.02, -0.28, 0.01))
    s.sweep([bud, bud.clone().lerp(last, 0.4), last], 5, t => 0.07 * sin(PI * (0.2 + 0.76 * t)), () => [0.55, 0.13, 0.20])
  }
  return s.make()
}
function bamboo(fine) {
  const s = new Shape(), roll = dice(104), side = at(0, 0, 0)
  for (let c = 0; c < (fine ? 15 : 9); c++) {
    const a = c * 2.39996, r = 0.13 * sqrt(c + 0.4), high = (5.2 + 2.4 * roll()) * (1 - 0.02 * c), out = 0.5 + 1.3 * roll(), x = r * sin(a), z = r * cos(a)
    const path = t => at(x + sin(a) * out * t * t * 1.2, -0.15 + high * t * (1 - 0.13 * t * t), z + cos(a) * out * t * t * 1.2), rows = fine ? 8 : 2, green = mixed([0.46, 0.62, 0.20], [0.80, 0.74, 0.32], roll() * 0.75)
    s.sweep(Array.from({ length: rows + 1 }, (_, k) => path(k / rows)), fine ? 5 : 3, t => 0.052 * (1.1 - 0.85 * t), t => Math.round(t * rows) % 2 ? green : mixed(green, [0.22, 0.32, 0.12], 0.55))
    // Narrow leaves in tufts that droop from the joints.
    const tufts = fine ? 9 : 5
    for (let k = 0; k < tufts; k++) {
      const t = 0.34 + 0.66 * k / (tufts - 1), p = path(t), dark = near(roll, [0.24, 0.46, 0.14]), pale = near(roll, [0.66, 0.78, 0.28])
      for (let l = 0; l < (fine ? 4 : 2); l++) {
        const b = a + (l - 1.5) * 1.5 + k * 2.1, long = (fine ? 0.62 : 0.95) * (0.8 + 0.4 * roll()), w = fine ? 0.055 : 0.16
        side.copy(across(b))
        const m = arch(b, long, 0.12, 0.42 + 0.2 * roll(), p), n = [s.dot(m(0), dark, 0.3 + t), s.dot(m(0.4).addScaledVector(side, w), pale, 0.4 + t), s.dot(m(0.4).addScaledVector(side, -w), dark, 0.4 + t), s.dot(m(1), pale, 0.6 + t)]
        s.index.push(n[0], n[1], n[2], n[2], n[1], n[3])
      }
    }
  }
  return s.make()
}
// Leaves like the ears of an elephant on long stalks.
function taro(fine) {
  const s = new Shape(), roll = dice(105)
  for (let f = 0; f < (fine ? 8 : 6); f++) {
    const a = f * 2.39996 + 0.3 * roll(), young = f / 8, long = 0.5 - 0.3 * young + 0.1 * roll(), high = 0.62 + 0.38 * young, side = across(a), out = at(sin(a), 0, cos(a)), dark = near(roll, [0.11, 0.36, 0.17]), pale = near(roll, [0.48, 0.74, 0.32])
    const stalk = t => out.clone().multiplyScalar(long * t * t).setY(high * t * (1.25 - 0.25 * t)), tip = stalk(1)
    blade(s, stalk, side, () => 0.016, fine ? 3 : 1, [0.40, 0.54, 0.22], [0.52, 0.66, 0.30], 0, 0, 0.3)
    // Notched where the stalk meets it, then broad, then a drip tip; it hangs outward.
    const size = 0.56 - 0.2 * young, rows = fine ? 6 : 3
    blade(s, t => tip.clone().addScaledVector(out, size * (t - 0.24)).setY(tip.y + size * (0.06 + 0.10 * t - 0.62 * t * t)), side, (t, k) => size * 0.44 * (t === 0 ? 0.55 : pow(sin(PI * min(1, 0.27 + 0.73 * t)), 0.9) + 0.005), rows, (t, k) => k % 2 ? dark : mixed(dark, pale, 0.28), pale, fine ? 0.3 : 0.2, 0.35, 0.6)
  }
  return s.make()
}
// Upright leaves and burning red spikes between them.
function torch(fine) {
  const s = new Shape(), roll = dice(106)
  for (let f = 0; f < (fine ? 9 : 6); f++) {
    const a = f * 2.39996, long = 0.42 + 0.16 * roll(), foot = at(0.07 * sin(a), 0, 0.07 * cos(a)), dark = near(roll, [0.13, 0.36, 0.13]), pale = near(roll, [0.44, 0.66, 0.24])
    blade(s, arch(a, long, 1.35, 0.55 + 0.2 * roll(), foot), across(a), t => t < 0.25 ? 0.012 : 0.1 * pow(sin(PI * min(1, 0.05 + (t - 0.25) * 1.26)), 0.7), fine ? 8 : 3, dark, pale, 0.4, 0.02, 0.6)
  }
  for (let c = 0; c < 4; c++) {
    const a = c * 1.7 + 0.8, foot = at(0.12 * sin(a), 0, 0.12 * cos(a)), high = 0.62 + 0.2 * c / 3, stem = arch(a, 0.2, high, 0.02, foot), top = stem(1), red = mixed([0.86, 0.14, 0.12], [0.98, 0.46, 0.14], c / 3 * 0.8)
    blade(s, stem, across(a), () => 0.011, 1, [0.30, 0.42, 0.16], [0.40, 0.52, 0.2], 0, 0, 0.35)
    // Bracts to the left and to the right, smaller towards the top.
    const side = across(a + 0.7), many = fine ? 7 : 4
    for (let k = 0; k < many; k++) {
      const e = k % 2 ? 1 : -1, t = k / many, y = top.y - 0.06 + 0.34 * t, l = 0.17 * (1 - 0.6 * t) * (fine ? 1 : 1.3), n = [s.dot(at(top.x, y, top.z), red, 0.35), s.dot(at(top.x, y + 0.07, top.z), mixed(red, [1, 0.82, 0.25], 0.35), 0.36), s.dot(at(top.x, y + 0.075, top.z).addScaledVector(side, e * l), mixed(red, [1, 0.85, 0.3], 0.75), 0.4), s.dot(at(top.x + 0.035 * sin(a), y + 0.02, top.z + 0.035 * cos(a)).addScaledVector(side, e * l * 0.45), red, 0.38)]
      s.index.push(n[0], n[3], n[2], n[0], n[2], n[1])
    }
  }
  return s.make()
}
// Foxgloves: rows of bells, all to one side.
function bells(fine) {
  const s = new Shape(), roll = dice(107), green = [0.26, 0.44, 0.15]
  for (let f = 0; f < 6; f++) { const a = f * 1.05; blade(s, arch(a, 0.32, 0.42, 0.40), across(a), t => 0.065 * sin(PI * (0.1 + 0.87 * t)), fine ? 3 : 2, green, [0.52, 0.66, 0.26], 0.3, 0, 0.2) }
  for (let c = 0; c < (fine ? 5 : 4); c++) {
    const a = c * 2.4, foot = at(0.14 * sin(a) * (c ? 1 : 0), 0, 0.14 * cos(a) * (c ? 1 : 0)), high = 1.0 - 0.13 * c + 0.1 * roll(), stem = arch(a, 0.07, high, 0, foot), tone = [[0.88, 0.40, 0.66], [0.62, 0.42, 0.88], [0.97, 0.90, 0.86]][c % 3]
    blade(s, stem, across(a), t => 0.012 * (1.2 - t), 1, green, [0.46, 0.58, 0.24], 0, 0, 0.8)
    const many = fine ? 11 : 5
    for (let k = 0; k < many; k++) {
      const t = 0.36 + 0.6 * k / many, p = stem(t), b = a + 0.5 + (k % 3 - 1) * 1.1, l = 0.105 * (1.25 - 0.75 * t) * (fine ? 1 : 1.7), out = at(sin(b), 0, cos(b)), side = across(b)
      const mouth = p.clone().addScaledVector(out, l).setY(p.y - l * 0.75), top = s.dot(p, mixed(tone, [0.4, 0.3, 0.3], 0.25), 0.8 * t)
      const rim = [0, 1, 2, 3].map(q => s.dot(mouth.clone().addScaledVector(side, l * 0.42 * cos(q * PI / 2)).addScaledVector(out, l * 0.34 * sin(q * PI / 2)).setY(mouth.y + l * 0.22 * sin(q * PI / 2)), mixed(tone, [1, 0.95, 0.9], 0.3), 0.8 * t))
      for (let q = 0; q < 4; q++) s.index.push(top, rim[q], rim[(q + 1) % 4])
    }
  }
  return s.make()
}
// Toadstools: red caps with white flakes, and small brown ones around them.
function toads(fine) {
  const s = new Shape(), roll = dice(108), sides = fine ? 9 : 6
  for (const [x, z, high, r, red] of [[0, 0, 0.30, 0.17, 1], [0.24, 0.10, 0.19, 0.115, 1], [-0.15, 0.22, 0.13, 0.08, 1], [-0.24, -0.12, 0.12, 0.075, 0], [-0.34, -0.03, 0.09, 0.06, 0], [0.10, -0.26, 0.10, 0.065, 0]]) {
    const stem = [at(x, -0.03, z), at(x + 0.01, high * 0.5, z), at(x, high, z)], cream = [0.93, 0.86, 0.72], cap = red ? [0.86, 0.14, 0.08] : [0.66, 0.42, 0.22]
    s.sweep(stem, fine ? 6 : 4, t => r * (0.27 - 0.08 * t), () => cream)
    const rows = [[0.25, -0.02, 1], [1, 0, 1], [0.93, 0.28, 0], [0.62, 0.62, 0], [0, 0.80, 0]]
    s.sweep(rows.map(([, y]) => at(x, high + r * y, z)), sides, t => r * rows[Math.round(t * 4)][0], t => rows[Math.round(t * 4)][2] ? [0.88, 0.74, 0.60] : mixed(cap, [1, 0.5, 0.2], 0.25 * t))
    if (red && fine) for (let k = 0; k < 8; k++) {
      const a = k * 2.4 + x * 9, u = 0.14 + 0.72 * sqrt(k / 8), y = high + r * (0.80 - 0.60 * u * u), w = r * (0.075 + 0.04 * roll()), p = at(x + r * u * sin(a), y + 0.022 * r + 0.004, z + r * u * cos(a)), out = at(sin(a), -1.1 * u, cos(a)).normalize(), side = across(a)
      const n = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([b, c]) => s.dot(p.clone().addScaledVector(side, b * w).addScaledVector(out, c * w).add(at(0, 0.02 * r, 0)), [1, 0.96, 0.88], 0))
      s.index.push(n[0], n[1], n[2], n[0], n[2], n[3])
    }
  }
  return s.make()
}
// Red fruit on the ball that a bush is.
function berries(fine) {
  const s = new Shape(), roll = dice(109)
  for (let k = 0; k < (fine ? 22 : 12); k++) {
    const y = 0.95 - 1.2 * (k + 0.5) / (fine ? 22 : 12), a = k * 2.39996, r = sqrt(1 - y * y), p = at(r * sin(a), y, r * cos(a)).multiplyScalar(0.97 + 0.08 * roll()), w = (fine ? 0.055 : 0.075) * (0.8 + 0.4 * roll()), red = k % 4 ? [0.84, 0.08, 0.12] : [0.98, 0.36, 0.20], light = mixed(red, [1, 0.7, 0.6], 0.35)
    const n = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]].map(([u, v, q], j) => s.dot(p.clone().add(at(u * w, v * w, q * w)), j ? red : light, 0))
    for (let j = 1; j < 5; j++) { const b = j % 4 + 1; s.index.push(n[0], n[j], n[b], n[5], n[b], n[j]) }
  }
  return s.make()
}
// Hanging strands with leaves on them, from 0 down to -1. `tufts` of leaves along each.
function strand(s, roll, path, tufts, leaf, wide, dark, pale, cord, bloom) {
  for (let k = 0; k < tufts; k++) {
    const t = (k + 0.4) / tufts, p = path(t), a = k * 2.3 + p.x * 9, e = across(a), out = at(sin(a), 0, cos(a)), l = leaf * (0.75 + 0.5 * roll()), c = bloom && k % 4 === 3 ? bloom : null
    const n = [s.dot(p, c ?? dark, 0.2 + t), s.dot(p.clone().addScaledVector(e, l * wide).addScaledVector(out, l * 0.4).setY(p.y - l * 0.4), c ?? pale, 0.25 + t), s.dot(p.clone().addScaledVector(e, -l * wide).addScaledVector(out, l * 0.4).setY(p.y - l * 0.4), c ?? dark, 0.25 + t), s.dot(p.clone().addScaledVector(out, l * 0.55).setY(p.y - l), c ?? pale, 0.3 + t)]
    s.index.push(n[0], n[1], n[2], n[2], n[1], n[3])
  }
  if (cord) blade(s, path, at(1, 0, 0), () => cord, 5, dark, pale, 0, 0.1, 1.1)
}
function vines(fine) {
  const s = new Shape(), roll = dice(110)
  // Drawn four times as high as wide or more, so its leaves are flat here.
  for (let f = 0; f < 5; f++) {
    const a = f * 2.4, x = 0.42 * sqrt(f / 5) * sin(a), z = 0.42 * sqrt(f / 5) * cos(a), long = 1 - 0.14 * f * roll()
    const dark = near(roll, [0.15, 0.36, 0.12]), pale = near(roll, [0.50, 0.70, 0.24]), path = t => at(x + 0.07 * sin(t * 7 + f), -long * t, z + 0.07 * cos(t * 5 + f))
    for (let k = 0; k < (fine ? 15 : 7); k++) {
      const t = (k + 0.4) / (fine ? 15 : 7), p = path(t), b = k * 2.3 + f, e = across(b), l = fine ? 0.15 : 0.26, d = l * 0.32, c = f === 2 && k % 5 === 4 ? [0.98, 0.52, 0.62] : null
      const n = [s.dot(p, c ?? dark, 0.2 + t), s.dot(p.clone().addScaledVector(e, l * 0.6).setY(p.y - d * 0.45), c ?? pale, 0.2 + t), s.dot(p.clone().addScaledVector(e, -l * 0.6).setY(p.y - d * 0.45), c ?? dark, 0.2 + t), s.dot(p.clone().add(at(l * 0.5 * sin(b), -d, l * 0.5 * cos(b))), c ?? pale, 0.25 + t)]
      s.index.push(n[0], n[1], n[2], n[2], n[1], n[3])
    }
    blade(s, path, f % 2 ? at(1, 0, 0) : at(0, 0, 1), () => 0.018, fine ? 6 : 2, [0.26, 0.30, 0.12], [0.36, 0.40, 0.18], 0, 0.1, 1.1)
  }
  return s.make()
}
// From one tree to another: x -1 to 1, hanging down to -1.
function liana() {
  const s = new Shape(), roll = dice(111)
  for (const [low, w, z] of [[1, 0.055, 0], [0.62, 0.035, 0.18]]) {
    const path = t => at(2 * t - 1, -low * (1 - (2 * t - 1) ** 2), z * sin(PI * t))
    const first = s.sway.length
    // Two crossed ribbons make a rope.
    for (const side of [at(0, 1, 0), at(0, 0, 1)]) blade(s, path, side, () => w, 10, [0.32, 0.25, 0.15], [0.46, 0.38, 0.22], 0, 0, 0)
    for (let k = first; k < s.sway.length; k++) s.sway[k] = 0.4 * (1 - s.position[k * 3] ** 2) + 0.002
    for (let k = 0; k < 13; k++) {
      const t = (k + 0.6) / 13.5, p = path(t), l = 0.35 + 0.35 * roll(), a = k * 2.3, n = [s.dot(p, [0.18, 0.38, 0.12], 0.3), s.dot(at(p.x + 0.022, p.y - l * 0.35, p.z + 0.12 * sin(a)), [0.48, 0.68, 0.24], 0.5), s.dot(at(p.x - 0.022, p.y - l * 0.35, p.z - 0.12 * sin(a)), [0.22, 0.44, 0.15], 0.5), s.dot(at(p.x, p.y - l, p.z + 0.1 * cos(a)), [0.48, 0.68, 0.24], 0.7)]
      s.index.push(n[0], n[1], n[2], n[2], n[1], n[3])
    }
  }
  return s.make()
}
// The curtain of a willow, metres; its trunk and dome are drawn like those of other trees.
function willow(fine) {
  const s = new Shape(), roll = dice(112), many = fine ? 44 : 20
  for (let f = 0; f < many; f++) {
    const a = f * 2.39996, r = 1.7 + 1.35 * sqrt(f / many), top = 5.6 - 0.75 * (r - 1.7), end = 0.75 + 1.3 * roll() * roll() + (r < 2.2 ? 0.8 : 0), dark = near(roll, [0.32, 0.46, 0.15]), pale = near(roll, [0.72, 0.80, 0.32])
    const path = t => at((r + 0.42 * sin(PI * 0.5 * min(1, 2 * t))) * sin(a), top - (top - end) * t, (r + 0.42 * sin(PI * 0.5 * min(1, 2 * t))) * cos(a))
    if (fine) { strand(s, roll, path, 14, 0.42, 0.16, dark, pale, 0.012); strand(s, roll, t => path(t).add(at(0.12 * cos(a), 0.15, -0.12 * sin(a))), 12, 0.4, 0.17, dark, pale) } else blade(s, path, across(a), t => 0.2 * (1.1 - 0.75 * t), 3, dark, pale, 0, 0.1, 1.1)
  }
  return s.make()
}
// A dead oak that has become a tower: hollow, with a gate one can walk in by, towards x.
function snag() {
  const s = new Shape(), roll = dice(113), sides = 24, gate = PI / 4, rows = 7, bark = [0.42, 0.32, 0.26], inside = [0.24, 0.15, 0.11]
  const top = k => 4.4 + 0.9 * sin(k * 1.7) * sin(k * 0.9 + 1) - (k % 3 === 1 ? 0.55 : 0)
  const row = (r, high, colour) => Array.from({ length: sides + 1 }, (_, k) => {
    const a = k % sides / sides * 2 * PI, ridge = 1 + 0.045 * (k % 2 ? -1 : 1)
    return s.dot(at(r * ridge * cos(a), high(k % sides), r * ridge * sin(a)), colour(k % sides), 0)
  })
  for (const [out, colour] of [[1, bark], [0, inside]]) {
    let last
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, y = k => j === rows ? top(k) : j ? [0, 0.45, 1.0, 1.75, 2.3, 3, 3.7][j] : -0.35, r = (out ? 1 + 0.3 * pow(max(0, 1 - t * 3.2), 2) : 0.74) - 0.06 * t
      const moss = out && j < 3 ? 0.65 - 0.2 * j : 0
      const one = row(r, y, k => mixed(mixed(colour, k % 2 ? [0.66, 0.54, 0.42] : colour, out ? 0.75 : 0.3), [0.40, 0.50, 0.16], moss * (k % 3 ? 1 : 0.3)))
      if (last) for (let k = 0; k < sides; k++) {
        const a = (k + 0.5) / sides * 2 * PI, open = min(a, 2 * PI - a)
        // The gate is an arch.
        if (open < gate * 0.98 && j <= 3 || open < gate * 0.5 && j === 4) continue
        s.index.push(last[k], one[k], last[k + 1], last[k + 1], one[k], one[k + 1])
      }
      last = one
    }
    if (out) s.crown = last; else for (let k = 0; k < sides; k++) s.index.push(s.crown[k], last[k], s.crown[k + 1], s.crown[k + 1], last[k], last[k + 1])
  }
  // Its cheeks: between outside and inside, up both sides of the gate and over it.
  const cheek = (list, c) => { let last; for (const [a, y] of list) { const one = [0.74, 1.05].map(r => s.dot(at(r * cos(a), y, r * sin(a)), c, 0)); if (last) s.index.push(last[0], last[1], one[0], one[0], last[1], one[1]); last = one } }
  const side = 3 / sides * 2 * PI, half = 2 / sides * 2 * PI
  cheek([[-side, -0.3], [-side, 1.75], [-half, 1.78], [-half, 2.3], [half, 2.3], [half, 1.78], [side, 1.75], [side, -0.3]], [0.62, 0.46, 0.30])
  // Broken boughs.
  for (const [a, y, long, up] of [[2.3, 3.3, 1.5, 0.9], [4.1, 2.8, 1.1, 0.8], [0.5, 3.6, 1.2, 1.1]]) s.sweep([0.7, 1.2, 1.2 + long * 0.6, 1.2 + long].map((r, k) => at(r * cos(a), y + up * k / 3 + 0.1 * (k % 2), r * sin(a))), 6, t => 0.2 - 0.15 * t, (t, k) => k % 2 ? bark : [0.60, 0.49, 0.39])
  // Shelves of tinder fungus.
  for (const [a, y, r] of [[1.4, 1.5, 0.26], [1.75, 2.1, 0.2], [3.6, 1.2, 0.28], [5.0, 2.4, 0.2]]) {
    const p = at(0.98 * cos(a), y, 0.98 * sin(a)), hub = s.dot(p.clone().setY(y + 0.09), [0.72, 0.52, 0.32], 0), under = s.dot(p.clone().setY(y - 0.07), [0.90, 0.80, 0.62], 0)
    const rim = [0, 1, 2, 3, 4, 5].map(k => { const b = a - PI / 2 + PI * k / 5; return s.dot(at(p.x + r * cos(b), y, p.z + r * sin(b)), [0.95, 0.80, 0.55], 0) })
    for (let k = 0; k < 5; k++) s.index.push(hub, rim[k], rim[k + 1], under, rim[k + 1], rim[k])
  }
  return s.make()
}
// The trunk of a kapok with its root walls, metres.
function kapok() {
  const s = new Shape(), grey = [0.56, 0.53, 0.42], pale = [0.72, 0.68, 0.52], moss = [0.34, 0.46, 0.16]
  s.sweep(line([[0, -0.4, 0], [0, 3, 0], [0.1, 7, 0.05], [0, 12.6, 0]], 6), 10, t => 1.02 - 0.42 * t, (t, k) => mixed(k % 2 ? grey : pale, moss, max(0, 0.6 - 2.4 * t)))
  for (const [f, a] of FINS.entries()) {
    const out = at(cos(a), 0, sin(a)), side = at(-sin(a), 0, cos(a)), low = -0.5, rows = 6
    let last
    for (let k = 0; k <= rows; k++) {
      // Its back sweeps down from the trunk and runs out over the ground.
      const t = k / rows, r = 0.7 + 1.95 * t, y = 4.1 * pow(1 - t, 1.9) + 0.32 * (1 - t) + (k === rows ? -0.25 : 0.1), w = 0.13 + 0.10 * (1 - t), c = mixed(pale, moss, 0.15 + 0.4 * t)
      const p = out.clone().multiplyScalar(r).addScaledVector(side, 0.16 * sin(3 * t + f)), foot = mixed(grey, moss, 0.55)
      const one = [s.dot(p.clone().addScaledVector(side, w * 1.3).setY(low), foot, 0), s.dot(p.clone().addScaledVector(side, w).setY(y - 0.12), grey, 0), s.dot(p.clone().setY(y), c, 0), s.dot(p.clone().addScaledVector(side, -w).setY(y - 0.12), grey, 0), s.dot(p.clone().addScaledVector(side, -w * 1.3).setY(low), foot, 0)]
      if (last) for (let j = 0; j < 4; j++) s.index.push(last[j], last[j + 1], one[j], one[j], last[j + 1], one[j + 1])
      last = one
    }
  }
  for (let k = 0; k < 5; k++) { const a = k * 1.257 + 0.5; s.sweep([[0.2, 10.6], [1.6, 12.3], [3.4, 13.8]].map(([r, y]) => at(r * cos(a), y, r * sin(a))), 5, t => 0.3 - 0.18 * t, () => pale) }
  return s.make()
}
// Roots run down and around the tree inside until they have grown together; some reach the ground alone.
function fig() {
  const s = new Shape(), roll = dice(114), pale = [0.66, 0.56, 0.42], dark = [0.36, 0.27, 0.21]
  s.sweep(line([[0, -0.4, 0], [0, 6.8, 0]], 1), 8, () => 0.66, () => [0.20, 0.14, 0.12])
  for (let f = 0; f < 11; f++) {
    const a = f / 11 * 2 * PI, turn = (f % 2 ? 1 : -1) * (0.7 + 0.8 * roll()), path = []
    for (let k = 0; k <= 7; k++) { const t = k / 7, b = a + turn * t, r = 0.74 + 0.55 * pow(1 - t, 5) + 0.04 * sin(k * 2 + f); path.push(at(r * cos(b), -0.35 + 7.4 * t, r * sin(b))) }
    s.sweep(path, 5, t => 0.19 - 0.06 * t + 0.03 * sin(t * 9 + f), (t, k) => mixed(k % 5 < 2 ? dark : pale, [0.38, 0.48, 0.17], max(0, 0.45 - 1.8 * t)))
  }
  for (const [x, z] of PROPS) s.sweep([[x * 1.03, -0.35, z * 1.03], [x, 1.6, z], [x * 0.96, 3.6, z * 0.96], [x * 0.7, 6, z * 0.7]].map(p => at(...p)), 5, t => 0.13 - 0.05 * sin(PI * t), (t, k) => k % 5 < 2 ? dark : pale)
  for (let k = 0; k < 5; k++) { const a = k * 1.257; s.sweep([[0.4, 5.6], [1.6, 6.7], [3, 7.4]].map(([r, y]) => at(r * cos(a), y, r * sin(a))), 5, t => 0.24 - 0.14 * t, () => pale) }
  return s.make()
}

// For each kind: its shapes, from which distance on the plain one does, how far it is seen at all,
// how many there may be of each, and whether it throws a shadow.
export const GREENS = {
  [KIND.willow]: { build: willow, plain: 26, end: 60, room: [30, 60] }, [KIND.snag]: { build: snag, end: 170, room: [120], shade: true },
  [KIND.kapok]: { build: kapok, room: [300], shade: true }, [KIND.fig]: { build: fig, room: [200], shade: true },
  [KIND.fernTree]: { build: fernTree, plain: 17, end: 130, room: [120, 900], shade: true }, [KIND.banana]: { build: banana, plain: 17, end: 130, room: [120, 900], shade: true }, [KIND.bamboo]: { build: bamboo, plain: 20, end: 150, room: [90, 700], shade: true },
  [KIND.fern]: { build: fern, plain: 9, room: [500, 2500] }, [KIND.taro]: { build: taro, plain: 11, room: [400, 1800] }, [KIND.torch]: { build: torch, plain: 10, room: [300, 900] },
  [KIND.bells]: { build: bells, plain: 10, room: [500, 1500] }, [KIND.toads]: { build: toads, plain: 8, end: 26, room: [200, 700] }, [KIND.berries]: { build: berries, plain: 9, end: 34, room: [300, 900] },
  [KIND.vines]: { build: vines, plain: 18, end: 70, room: [200, 700] }, [KIND.liana]: { build: liana, end: 70, room: [200] }
}
