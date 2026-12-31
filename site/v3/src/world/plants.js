import { FIELDS, POOLS, crops, clamp, ground, pool, shore, trail } from './terrain.js'

// What each eight-number record is: centre, three radii, kind, tint.
export const KIND = {
  cell: -1, sky: 1, trunk: 2, crown: 3, rock: 4, grass: 5, limb: 6, water: 7, log: 8, corn: 9, rail: 10,
  post: 11, pad: 12, petal: 13, ear: 14, root: 15, spray: 16, shrub: 17, shrubSpray: 18,
  palm: 19, cactus: 20, leafy: 21,
  // Only out in the lands. `tree` heads a tree that is drawn in two ways: height, how many records of
  // the few big lobes for far away (`bulk`) follow, and how many of the whole crown after them.
  tree: 22, bulk: 23,
  // Whole shapes of graphics/greenery.js, sized one by default.
  willow: 30, snag: 31, kapok: 32, fig: 33, fernTree: 34, banana: 35, bamboo: 36,
  fern: 40, taro: 41, torch: 42, bells: 43, toads: 44, berries: 45, vines: 46, liana: 47,
  // What stands in the fields, a whole bed of it each; a bale of straw and who watches over it all.
  maize: 48, wheat: 49, sunflower: 50, straw: 51, pumpkin: 52, cabbage: 53, lavender: 54, bale: 55, scarecrow: 56
}
// Where one bumps into such a shape: around its middle [how thick, how high], and from one place
// to another [x, z, height there, x, z, height there, how thick], before it is turned.
const ring = (r, from, parts, step, high) => Array.from({ length: parts }, (_, k) => [r * Math.cos(from + k * step), r * Math.sin(from + k * step), high, r * Math.cos(from + (k + 1) * step), r * Math.sin(from + (k + 1) * step), high, 0.13])
export const FINS = [0.3, 1.62, 2.75, 4.1, 5.3]      // which way a kapok's root walls run
export const PROPS = [[1.9, 0.5], [-1.2, 1.7], [-1.5, -1.5], [1.1, -1.9]]   // where a fig has let roots down
const SOLID = {
  // A hollow trunk with a gate towards x: one can step inside.
  [KIND.snag]: { walls: ring(0.87, Math.PI / 4, 6, Math.PI / 4, 4.6) },
  [KIND.kapok]: { post: [1.02, 12], walls: FINS.map(a => [0.8 * Math.cos(a), 0.8 * Math.sin(a), 3.1, 2.35 * Math.cos(a), 2.35 * Math.sin(a), 0.45, 0.12]) },
  [KIND.fig]: { post: [0.95, 7], walls: PROPS.map(([x, z]) => [x, z, 5, x, z, 5, 0.1]) },
  [KIND.fernTree]: { post: [0.2, 3] }, [KIND.banana]: { post: [0.2, 2] }, [KIND.bamboo]: { post: [0.62, 6] },
  // A bale lies on its round side, along x.
  [KIND.bale]: { walls: [[-0.42, 0, 1.32, 0.42, 0, 1.32, 0.6]] }, [KIND.scarecrow]: { post: [0.14, 1.9] }
}
const { sin, cos, abs, fround } = Math
export const SHADE = 1024

// Everything of a tree but its trunk. Trees out on the rim are only looked at, so they do with less.
export function limbs(place, roll, x, y, z, s, t, oak, near = abs(x) < 57 && abs(z) < 57) {
  // Root flares descend into the hillside rather than stopping at trunk level.
  if (near) for (let k = 0; k < 4; k++) {
    const angle = t * 9 + k * 1.57, dx = 0.56 * s * sin(angle), dz = 0.56 * s * cos(angle)
    const foot = ground(x + dx * 2, z + dz * 2) - 0.13 * s, top = y + 0.65 * s
    place(x + dx, (top + foot) * 0.5, z + dz, dx, (top - foot) * 0.5, dz, KIND.root, t)
  }
  // Narrow amber poplars and tiered dark firs among the spreading oaks.
  if (t < 0.31 && !oak) {
    for (let h = 0; h < 4; h++) {
      const r = t < 0.16 ? 1.95 - 0.39 * h : 0.92 - 0.12 * h
      place(x + 0.14 * s * sin(h), y + (2.2 + h * 1.16) * s, z, r * s, 1.63 * s, r * s, KIND.crown, t < 0.16 ? -0.5 : 1.6)
    }
    return
  }
  // Near forks encode the half-span in the two horizontal radii.
  if (near || abs(x) < 58 && abs(z) < 58) for (let k = 0; k < 4; k++) {
    const theta = t * 5 + k * 1.57 + 0.4 * sin(t * 23 + k), dx = sin(theta) * s, dz = cos(theta) * s
    place(x + dx, y + (2.2 + 0.16 * k) * s, z + dz, dx, 1.05 * s, dz, KIND.limb, t)
  }
  for (let j = 0; j < 10; j++) {
    const angle = j * 2.4 + t * 6.28
    const radius = j === 0 ? 0 : 1.5 * s * roll() + 0.78 * s
    const r = s * (1 + roll() * 0.76)
    const height = y + 4.7 * s - radius * 0.64 + roll() * s
    place(x + radius * sin(angle), height, z + radius * cos(angle), r * 1.22, r * (0.62 + 0.2 * t), r, KIND.crown, t + 0.12 * roll())
  }
}

// Plants the whole valley from one seed. `v` receives the records; the return value is
// how many. `shade` receives soft contact shade, 1024 x 1024 over 160 m.
export function plant(v, shade) {
  let seed = 786, i = 0
  const next = s => (Math.imul(s, 1664525) + 1013904223) >>> 0
  const roll = () => { seed = next(seed); return fround(seed) / 4294967296 }
  const place = (x, y, z, w, h, d, kind, tint) => {
    v[i] = x; v[i + 1] = y; v[i + 2] = z; v[i + 3] = w; v[i + 4] = h; v[i + 5] = d; v[i + 6] = kind; v[i + 7] = tint
    i += 8
  }
  const shadow = (x, z, r) => {
    const u = (clamp(x, -74, 74) + 80) * 6.4, w = (clamp(z, -74, 74) + 80) * 6.4, radius = r * 6.4
    const from = t => Math.max(0, Math.trunc(t))
    for (let a = from(u - radius); a < from(u + radius); a++) for (let b = from(w - radius); b < from(w + radius); b++) {
      const d = ((a - u) ** 2 + (b - w) ** 2) / (radius * radius)
      if (d < 1) shade[b * SHADE + a] = Math.max(shade[b * SHADE + a], Math.trunc(255 * (1 - d * d)))
    }
  }

  let savedSeed = 0
  for (let a = 0; a < 117; a++) {
    if (a === 116) savedSeed = seed
    const cx = roll() * 136 - 68, cz = roll() * 136 - 68
    for (let b = 0; b < 6; b++) {
      let x = fround(cx + roll() * 12 - 6), z = fround(cz + roll() * 12 - 6)
      const first = a === 0 && b === 0
      if (a === 116) {
        if (b !== 0) continue
        x = -6.9; z = -5.2
      } else if (first) { x = 8.2; z = -9 }
      else if (abs(x - trail(z)) < 3 || (abs(x) < 16 && abs(z) < 21) || (abs(x) < 10 && z < 0 && z > -46)) continue
      if (shore(x, z) < 1.9 || crops(x, z)) continue
      const y = ground(x, z)
      const s = a === 116 ? 1.14 : first ? 1.28 : 0.42 + roll() * 0.63
      let t = roll()
      if (a === 116) t = 0.76
      shadow(x, z, 1.14 * s)
      shadow(x - 2.65 * s, z + 1.5 * s, 3.95 * s)
      place(x, y + 1.4 * s, z, 0.33 * s, 2.35 * s, 0.33 * s, KIND.trunk, t)
      limbs(place, roll, x, y, z, s, t, a === 0)
    }
  }
  seed = savedSeed

  // Water disks extend under the raised banks.
  for (const p of POOLS) place(p.x, p.y, p.z, 8.2, 0.008, 6.45, KIND.water, 0)
  const saved = seed
  // Lily pads gather along the quiet side of each pool.
  for (const { x: cx, z: cz } of POOLS) for (let j = 0; j < 50; j++) {
    const a = 1.65 + j * 0.03, r = 0.6 + 0.29 * roll()
    const x = cx + 6.1 * r * sin(a), z = cz + 4.9 * r * cos(a), w = 0.13 + 0.18 * roll()
    place(x, pool(cx) + 0.029, z, w, 0.023, w, KIND.pad, r)
    if (j % 7 === 0) {
      for (let k = 0; k < 12; k++) {
        const turn = k * 2.4, d = k < 7 ? 0.083 : 0.046
        place(x + d * sin(turn), pool(cx) + 0.146 - d * 0.68, z + d * cos(turn), 0.036, 0.026, d, KIND.petal, turn)
      }
      place(x, pool(cx) + 0.133, z, 0.034, 0.037, 0.034, KIND.petal, -1)
    }
  }
  seed = saved

  // Split rails follow the slope. Leave a gap to enter the rows.
  for (const { x: cx, z: cz } of FIELDS) {
    const x = cx - 6.02
    for (let j = 0; j < 7; j++) {
      const z = cz - 5.4 + j * 1.8, y = ground(x, z)
      place(x, y + 0.38, z, 0.089, 0.61, 0.089, KIND.post, 0)
      shadow(x, z, 0.32)
      if (j === 6 || j === 3) continue
      const rise = ground(x, z + 1.8) - y
      for (const h of [0.34, 0.76]) place(x, y + h + rise * 0.5, z + 0.9, 0.05, 0.062, 0.94, KIND.rail, rise * 0.5)
    }
  }
  // Windfall trunks conform to the grade between their ends.
  for (let a = 0; a < 42; a++) {
    let x = roll() * 96 - 48, z = roll() * 96 - 48
    if (a === 0) { x = -1.65; z = -4.8 }
    if (abs(x - trail(z)) < 2.6 || shore(x, z) < 2.2 || crops(x, z)) continue
    const l = 1.1 + roll() * 0.82, r = 0.18 + 0.18 * roll(), angle = 2.4 * a
    const dx = l * sin(angle), dz = l * cos(angle)
    const bottom = ground(x - dx, z - dz), rise = ground(x + dx, z + dz) - bottom
    place(x, bottom + rise * 0.5 + r * 0.64, z, r, angle, l, KIND.log, rise * 0.5)
    for (let k = 0; k < 7; k++) shadow(x + dx * (k / 3 - 1), z + dz * (k / 3 - 1), r * 1.75)
  }
  // Outcrops and low scrub in pockets along the slopes.
  for (let a = 0; a < 148; a++) {
    let cx = roll() * 110 - 55, cz = roll() * 110 - 55
    if (a === 0) { cx = -8; cz = -11 }
    for (let j = 0; j < 5; j++) {
      const x = cx + roll() * 3.2 - 1.6, z = cz + roll() * 3.2 - 1.6
      if (shore(x, z) < 0.98 || crops(x, z) || abs(x - trail(z)) < 1.95) continue
      const r = 0.33 + roll() * 0.85, t = roll()
      shadow(x, z, r * 1.42)
      if (a % 3 === 0) place(x, ground(x, z) + 0.16 * r, z, 1.15 * r, r * (0.55 + t), r, KIND.rock, t)
      // Unequal crowns rise from a shared thicket, with smaller outer shoots.
      else for (let f = 0; f < 5; f++) {
        const angle = t * 19 + f * 2.4, span = f === 0 ? 0 : r * (0.52 + 0.07 * f)
        const u = x + span * sin(angle), w = z + span * cos(angle), size = r * (0.64 - 0.066 * f)
        place(u, ground(u, w) + size * (f === 0 ? 0.77 : 0.49), w, size, size * 0.87, size * 0.94, KIND.shrub, 0.17 + 0.48 * t + 0.058 * f)
      }
    }
  }
  for (let a = 0; a < 850; a++) {
    const x = roll() * 124 - 62, z = roll() * 124 - 62, r = roll()
    if (shore(x, z) < 0.94 || crops(x, z)) continue
    const s = abs(x - trail(z)) < 2 ? 0.08 * r : 0.68 * r * r
    if (s > 0.17) shadow(x - 0.18 * s, z + 0.1 * s, s * 1.27)
    place(x, ground(x, z), z, s, s * 0.69, s * 0.84, KIND.rock, r)
  }
  // Fractured ledge above the track with smaller pieces at its foot.
  for (let f = 0; f < 7; f++) {
    const x = 3.2 + 0.43 * f, z = -5.9 + 0.84 * sin(f * 2.3), r = 0.22 + 0.87 * sin(f * 0.52)
    shadow(x - r * 0.33, z, r * 1.5)
    place(x, ground(x, z), z, r, r * (0.8 + 0.36 * sin(f)), r * 0.86, KIND.rock, 0.13 * f)
  }
  // Angular fragments collect around the base of larger stones.
  for (let b = 0, stop = i; b < stop; b += 8) if (v[b + 6] === KIND.rock && v[b + 3] > 0.48) for (let k = 0; k < 6; k++) {
    const a = k * 2.39 + v[b + 7] * 17
    const x = v[b] + v[b + 3] * (1.18 + 0.23 * cos(a)) * sin(a), z = v[b + 2] + v[b + 5] * 1.23 * cos(a)
    const r = (0.17 + 0.09 * sin(a * 5)) * v[b + 3]
    place(x, ground(x, z) + 0.03, z, r * 1.24, r * 0.49, r * 0.84, KIND.rock, sin(a) * 0.5 + 0.5)
  }
  // Ears use the same seed sequence as their parent stalks.
  const field = each => {
    for (const { x: cx, z: cz } of FIELDS) for (let row = 0; row < 13; row++) for (let stalk = 0; stalk < 24; stalk++) {
      const x = cx + 0.89 * (row - 6) + 0.08 * roll(), z = cz + 0.43 * (stalk - 11.5)
      each(x, z, roll(), stalk)
    }
  }
  const cropSeed = seed
  field((x, z, t, stalk) => { if (stalk % 2 === 0) place(x, ground(x, z) + 0.79, z, 0.069, 0.174, 0.069, KIND.ear, 1.34 + t * 0.53) })
  seed = cropSeed
  // One spray of individually oriented leaves per canopy lobe.
  for (let b = 0, stop = i; b < stop; b += 8) {
    const kind = v[b + 6]
    if (kind === KIND.crown || kind === KIND.shrub)
      place(v[b], v[b + 1], v[b + 2], v[b + 3], v[b + 4], v[b + 5], kind === KIND.shrub ? KIND.shrubSpray : KIND.spray, v[b + 7])
  }
  field((x, z, t) => place(x, ground(x, z) - 0.06, z, 0.08, 1.34 + t * 0.53, 0.08, KIND.corn, t))

  // One header per 7.25 m cell lets a frame skip whole patches of grass.
  for (let cell = 0; cell < 256; cell++) {
    const header = i, cx = (cell % 16) * 7.25 - 54.375, cz = Math.floor(cell / 16) * 7.25 - 54.375
    place(cx, 0, cz, 0, 0, 0, KIND.cell, 0)
    for (let a = 0; a < 550; a++) {
      const x = fround(cx + roll() * 7.25 - 3.625), z = fround(cz + roll() * 7.25 - 3.625)
      let t = roll()
      const bank = shore(x, z), off = abs(x - trail(z))
      if (bank < 0.94 || (crops(x, z) && t > 0.14)) continue
      if (off < 0.99 + t * 0.31) continue
      // Tall flowering spikes follow small drifts along the trail.
      let h = 0.18 + 0.235 * t
      if (bank < 1.17 || sin(x * 0.67 + z * 0.38) + sin(z * 0.81) > 1.48) h *= 1.94
      if (t > 0.72 && off < 4.8 && sin(x * 2.7 + z * 1.6) + 0.75 * cos(z * 3.1) > 0.86) { t += 1; h += 0.085 }
      // Stagger the end of each tuft's fade independently of height.
      const r = roll()
      place(x, ground(x, z) - 0.045, z, 13 + 18 * r * r, h, 0.08, KIND.grass, t)
    }
    v[header + 3] = i
  }
  return i / 8
}

// Fixed collision list, independent of what is on screen. A segment with rounded ends
// stores centre, half-span, radius, top at centre and half-rise: seven numbers each.
export function barriers(v, far = 57) {
  const walls = []
  for (let a = 0; a < v.length; a += 8) {
    const k = v[a + 6]
    if (k === KIND.cell) break
    if (SOLID[k]) {
      // Turned the way plantVert turns it.
      const { post, walls: parts = [] } = SOLID[k], [x, y, z, s, h] = v.subarray(a, a + 5), turn = v[a + 7] * 47 + x, c = cos(turn), e = sin(turn)
      if (post) walls.push(x, z, 0, 0, post[0] * s, y + post[1] * h, 0)
      for (const [ax, az, ah, bx, bz, bh, r] of parts) {
        const mx = (ax + bx) / 2 * s, mz = (az + bz) / 2 * s, dx = (bx - ax) / 2 * s, dz = (bz - az) / 2 * s
        walls.push(x + c * mx + e * mz, z - e * mx + c * mz, c * dx + e * dz, c * dz - e * dx, r * s, y + (ah + bh) / 2 * h, (bh - ah) / 2 * h)
      }
      continue
    }
    if (k !== KIND.trunk && k !== KIND.rock && k !== KIND.log && k !== KIND.rail && k !== KIND.post) continue
    const x = v[a], z = v[a + 2], r = v[a + 3], h = v[a + 4], l = v[a + 5], t = v[a + 7]
    if (abs(x) > far || abs(z) > far) continue
    if (k === KIND.rock && h < 0.2) continue
    if (k === KIND.rail && v[a + 1] - ground(x, z) < 0.54) continue
    // The lower rail of a fence: the upper one does.
    if (k === KIND.log && r < 0.06 && v[a + 1] - ground(x, z) < 0.54) continue
    const log = k === KIND.log
    // Out in the lands one bumps into a trunk where it leans to, near the ground.
    const lean = k === KIND.trunk && far > 1e8 ? (t > 3.5 ? 0.4 : 1) * h * (0.023 * sin(17 * t) - 0.074 * sin(33 * t)) : 0
    walls.push(
      x + lean, z, log ? l * sin(h) : 0, log ? l * cos(h) : k === KIND.rail ? l : 0,
      k === KIND.trunk ? r * 1.41 : k === KIND.rock ? r * 1.02 : r,
      v[a + 1] + (log ? r : k === KIND.rock ? h * 0.78 : h),
      log || k === KIND.rail ? t : 0)
  }
  return new Float32Array(walls)
}
