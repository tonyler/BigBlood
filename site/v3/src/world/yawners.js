import { at, cave, lips } from './under.js'
import { land } from './terrain.js'
import { rgb, tooth } from './rock.js'

// At every mouth of the caves lies a huge old dog of stone, its chin on the ground, yawning: one walks,
// drives or flies in over its tongue. The land above the passage is its nose, so nothing of it hangs in
// the way. It is seen from far off, for nobody ever found a hole in the grass by itself.
const { abs, ceil, hypot, max, min, sqrt, atan2, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
//   stone, the lighter stone of the snout, what grows on it, its eyes, and what its teeth are like
const SORTS = {
  woods: ['8d8478', 'b5a994', 'leaf c9772e', 'ffb347', 'f4ecd8'], sand: ['d3a566', 'ecca92', 'f2bc3c', '5ff0e0', 'fff4dc'], shroom: ['7d7288', 'a89cae', 'leaf 6a9a48', 'ff8ad8', 'f0e6f4'],
  jungle: ['7f8c6c', 'a9b48e', 'leaf 4a9a3c', '9dff7a', 'f2ecd0'], ice: ['9fc4e0', 'd6ecf8', 'fbfdff', '6fd8ff', 'f4fcff']
}
//   which mouth: sort, how its ears hang (1 up, 0 to the side), whether it winks
const DOGS = [['woods', 1, 0], ['sand', 1, 0], ['shroom', 0.2, 1], ['jungle', 1, 0], ['jungle', 0.35, 1], ['ice', 1, 0], ['ice', 0.5, 0], ['ice', 0.9, 1]]

const yawner = n => k => {
  const { x, z, u, w, r, y } = lips()[n], [sort, up, wink] = DOGS[n], [S, M, G, E, T] = SORTS[sort], turn = atan2(u, w) * 180 / PI, small = r < 8
  // Its own square: +z looks out of the mouth, 0 is the lip, and `s` metres are as wide as half the passage.
  const spot = (a, c) => [x + u * c + w * a, z + w * c - u * a], high = (a, c) => land(...spot(a, c)) - y
  k.within(x, y, z, turn, k => {
    const R = r + 1.6, stone = `${S}`, back = -R * 0.95, sit = min(high(-R, back), high(R, back), high(0, back)), top = max(0, high(0, -R * 0.35))
    // Walls stand square to the world and the dog does not: so each is laid in strips, and none of them
    // hangs lower than the ceiling of the passage.
    const block = (a0, c0, a1, c1, low, tall) => {
      const ends = [spot(a0, c0), spot(a1, c0), spot(a1, c1), spot(a0, c1)], zs = ends.map(p => p[1]), from = min(...zs), rows = min(abs(u), abs(w)) < 0.02 ? 1 : ceil((max(...zs) - from) / 1.1), step = (max(...zs) - from) / rows
      for (let i = 0; i < rows; i++) {
        const q = from + (i + 0.5) * step; let left = 1e9, right = -1e9, under = y + low
        if (rows < 2) { left = min(...ends.map(p => p[0])); right = max(...ends.map(p => p[0])) }
        else ends.forEach(([ax, az], n) => { const [bx, bz] = ends[(n + 1) % 4]; if (az > q === bz > q) return; const p = ax + (bx - ax) * (q - az) / (bz - az); left = min(left, p); right = max(right, p) })
        for (let g = from + i * step; g <= from + (i + 1) * step; g += 1) for (let p = left; p <= right; p += 1) if (cave(p, g) > -0.3 && at.f < land(p, g)) under = max(under, min(at.c, land(p, g)))
        if (right > left && under < y + tall) k.solids.push([left, from + i * step, right, from + (i + 1) * step, under, y + tall, 0, 0])
      }
    }
    // The head: a broad skull behind the lip, cheeks to both sides, the snout over the lip.
    k.ball(0, sit + R * 0.42, back, R * 1.22, stone, { sides: small ? 14 : 18, tall: 0.72 }); block(-R * 0.95, back - R * 0.8, R * 0.95, back + R * 0.55, sit - 1, sit + R * 1.12)
    k.within(0, top, -R * 0.42, 0, k => k.ball(0, R * 0.2, 0, R * 0.72, M, { sides: 14, tall: 0.52 })); block(-R * 0.55, -R * 0.95, R * 0.55, -0.2, top - 1, top + R * 0.42)
    k.ball(0, top + R * 0.5, 0.02 * R - 0.3, R * 0.2, 'wet 2c2430', { sides: 12, tall: 0.72 })
    for (const s of [-1, 1]) {
      const c = high(s * (R + 0.5), -R * 0.1), e = high(s * (R + 1.2), R * 0.95)
      k.ball(s * (R + 0.35), c + R * 0.12, -R * 0.25, R * 0.42, stone, { sides: 12, tall: 1.15 }); block(s * R - (s < 0 ? R * 0.42 : -0.3), -R * 0.6, s * R + (s > 0 ? R * 0.42 : -0.3), R * 0.1, c - 2, c + R * 0.42)
      // Eyes that glow, one of them perhaps half closed, under heavy brows.
      const q = back + R * 1.0, h = sit + R * 0.95, shut = wink && s > 0
      k.ball(s * R * 0.47, h, q - 0.1 * R, R * 0.235, '2c2430', { sides: 12, tall: 0.9 }).ball(s * R * 0.46, h, q + 0.04 * R, R * 0.17, `glow ${E}`, { sides: 12, tall: shut ? 0.35 : 0.9 })
      k.box(s * R * 0.5, h + R * 0.17, q - R * 0.06, R * 0.62, R * 0.12, R * 0.34, stone, { bevel: R * 0.05, roll: -s * (shut ? 2 : 11) })
      // Ears.
      k.within(s * R * 0.72, sit + R * 1.0, back - R * 0.05, 0, k => { k.board([[-R * 0.38, 0], [R * 0.38, 0], [s * R * 0.2, R * 1.12], [s * R * 0.05, R * 1.2]].map(([a, b]) => [a, b]), -R * 0.13, R * 0.13, stone); k.board([[-R * 0.22, R * 0.08], [R * 0.22, R * 0.08], [s * R * 0.13, R * 0.86]], R * 0.12, R * 0.16, sort === 'ice' ? 'a8c8f0' : 'c98a7e') }, { roll: -s * mix(74, 17, up) })
      // The paws lie along the way in, with three toes each.
      k.ball(s * (R + 1.1), e + R * 0.02, R * 0.55, R * 0.34, stone, { sides: 10, tall: 0.62, flat: 1 }).box(s * (R + 1.1), min(e, c) - 0.8, R * 0.35, R * 0.56, 0.8 + R * 0.24 + max(0, e - min(e, c)), R * 1.2, stone, { bevel: R * 0.08 })
      for (let i = -1; i < 2; i++) k.ball(s * (R + 1.1) + i * R * 0.19, e + R * 0.08, R * 1.0, R * 0.125, M, { sides: 8, tall: 1.05 })
      block(s * (R + 1.1) - R * 0.28, -R * 0.25, s * (R + 1.1) + R * 0.28, R * 1.08, e - 1, e + R * 0.24)
      // What has grown or drifted onto it.
      k.ball(s * R * 0.62, sit + R * 1.17, back - R * 0.2, R * 0.36, G, { sides: 9, tall: 0.24 }).ball(s * (R + 1), e + R * 0.24, R * 0.2, R * 0.2, G, { sides: 8, tall: 0.3 })
      for (const [a, long, fat] of [[0.8, 0.36, 0.085], [0.58, 0.17, 0.06], [0.4, 0.13, 0.05], [0.2, 0.1, 0.045]]) tooth(k, s * a * r, high(s * a * r, 0) + 0.06 * R, 0.12, R * fat, -R * long, rgb(T).map(v => v * 0.86), rgb(T), a * 9, R * 0.1)
    }
    k.ball(0, sit + R * 1.24, back - R * 0.12, R * 0.42, G, { sides: 10, tall: 0.22 })
  })
  // The tongue rolls out over the floor, all the way to where the way begins.
  const long = small ? 13 : 26, wide = r * 0.52, step = 1.3, floor = (a, c) => { const [p, q] = spot(a, c), m = cave(p, q); return m > -1 && at.f < land(p, q) ? at.f : land(p, q) }
  for (let c = -r * 0.8; c < long; c += step) {
    const end = max(0, c + step - long + wide) / wide, t0 = wide * sqrt(max(0, 1 - max(0, (c - long + wide) / wide) ** 2)), t1 = wide * sqrt(max(0, 1 - min(1, end) ** 2))
    const put = (a, c, up = 0.07) => { const [p, q] = spot(a, c); return [p, floor(a, c) + up, q] }
    for (const [a0, a1, tone] of [[-1, -0.1, 'e2707f'], [-0.1, 0.1, 'c4566c'], [0.1, 1, 'e2707f']]) k.face(put(a0 * t0, c), put(a0 * t1, c + step), put(a1 * t1, c + step), put(a1 * t0, c), tone)
  }
}
// The dogs of one hill are one shape: from far off they are seen together, and one shape is drawn at once.
const HILLS = [['underpaw', 0], ['big echo', 1], ['shroomwood', 2], ['shrine', 3, 4], ['ice', 5, 6, 7]]
export const yawners = () => HILLS.map(([name, ...which]) => {
  const all = which.map(n => lips()[n]), x = all.reduce((s, l) => s + l.x, 0) / all.length, z = all.reduce((s, l) => s + l.z, 0) / all.length
  return { name: `yawning dog ${name}`, dogs: which, site: [0, 0, 0, 0], middle: [x, z], wide: max(...all.map(l => hypot(l.x - x, l.z - z) + l.r * 3.4)), open: true, build: k => { for (const n of which) yawner(n)(k) } }
})
