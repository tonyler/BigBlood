import { CustomBlending, GLSL3, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, Vector3, ZeroFactor } from '../../vendor/three.core.js'
import { paint } from '../world/kit.js'
import { rounded } from './globe.js'
import { ROOF } from '../game/cars.js'

// The drawing of the steel truck, piece by piece: a few big folded sheets of steel, and the small
// things that make it somebody's own. Built looking along z with its left at x.
const { sin, cos, abs, sign, PI } = Math
const A = new Vector3(), B = new Vector3(), N = new Vector3()

// A flat sheet with any number of corners. `out` tells which side of it is the outside.
export function slab(kit, points, thick, colour, out) {
  const p = paint(colour), n = points.length
  N.set(0, 0, 0)
  for (let i = 0; i < n; i++) { A.set(...points[i]); B.set(...points[(i + 1) % n]); N.add(A.cross(B)) }
  N.normalize()
  if (N.x * out[0] + N.y * out[1] + N.z * out[2] < 0) { points = [...points].reverse(); N.negate() }
  const { x, y, z } = N, inner = points.map(q => [q[0] - x * thick, q[1] - y * thick, q[2] - z * thick])
  for (const [list, s] of thick ? [[points, 1], [inner, -1]] : [[points, 1]]) {
    const ids = list.map(q => kit.corner(...q, x * s, y * s, z * s, p))
    for (let i = 1; i + 1 < n; i++) s > 0 ? kit.index.push(ids[0], ids[i], ids[i + 1]) : kit.index.push(ids[0], ids[i + 1], ids[i])
  }
  if (thick) for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n], c = inner[(i + 1) % n], d = inner[i]
    const e = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(x, y, z)).normalize()
    const q = [a, d, c, b].map(k => kit.corner(...k, e.x, e.y, e.z, p))
    kit.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
  }
}

let STEEL = 'dirty c3c9ce', EDGE = 'dirty d9dee2'
const DARK = 'dirty 34343c', INSIDE = 'cloth 4a4652', BLACK = '26262d', SEAM = '6d737b', IRON = 'metal 8a8f98'
const SEAT = 'cloth e4ddd2', ORANGE = 'f28a2e', YELLOW = 'f2b632', RED = 'c93a2e', CREAM = 'f8e8c4'
const F = 1.38, R = -1.38, PEAK = -ROOF.at     // the axles, and the highest line of the roof
const belt = z => 1.01 - 0.05 * z, wide = y => y < 1 ? 0.9 + 0.08 * (y - 0.42) : 0.946 - 0.36 * (y - 1)
const high = z => ROOF.peak - (z > PEAK ? (z - PEAK) * ROOF.fall : (PEAK - z) * ROOF.rise)
const top = z => [z, belt(z)], roof = z => [z, high(z)]
export const both = make => { make(1); make(-1) }
// One side, as pairs of z and y; the other is its mirror image.
const side = (k, list, thick = 0.035, colour = STEEL) => both(s => slab(k, list.map(([z, y]) => [s * wide(y), y, z]), thick, colour, [s, 0, 0]))
const over = (k, z0, z1, thick = 0.035, colour = STEEL, cut = 0, under = 0) => slab(k, [z0, z1].flatMap((z, i) => (i ? [-1, 1] : [1, -1]).map(s => [s * (wide(high(z)) - cut), high(z) - under, z])), thick, colour, [0, 1, 0])
// A paw, our own badge: it lies on the plane it is put on.
export const paw = (k, r, disc, mark) => {
  k.drum(0, 0, 0, r, 0.016, disc, { sides: 20, bevel: 0 })
  k.drum(0, 0.016, r * 0.24, r * 0.40, 0.007, mark, { sides: 12, bevel: 0 })
  for (const [u, w] of [[-0.52, -0.1], [-0.2, -0.47], [0.2, -0.47], [0.52, -0.1]]) k.drum(u * r, 0.016, w * r, r * 0.17, 0.007, mark, { sides: 9, bevel: 0 })
}

// The same drawing in another colour than bare steel.
export const dyed = (coat, draw) => k => { const was = [STEEL, EDGE]; STEEL = EDGE = 'dirty ' + coat; draw(k); [STEEL, EDGE] = was }
export function truck(k) { shell(k); trim(k); lamps(k); bed(k); cabin(k) }

function shell(k) {
  const arch = c => [[c + 0.56, 0.42], [c + 0.38, 0.87], [c - 0.38, 0.87], [c - 0.56, 0.42]], f = arch(F), r = arch(R)
  side(k, [f[0], [2.16, 0.42], top(2.2), top(1.76), f[1]])
  side(k, [f[1], top(1.76), top(1.0), f[2]])
  side(k, [f[3], f[2], top(1.0), top(0.15), [0.15, 0.42]])
  side(k, [r[1], top(-1.0), top(-1.76), r[2]])
  side(k, [r[3], r[2], top(-1.76), top(-2.2), [-2.16, 0.42]])
  // Behind the cab the sides climb up to the roof.
  side(k, [top(-0.62), roof(-0.8), roof(-2.2), top(-2.2)], 0.05)
  side(k, [top(2.2), roof(1.45), top(1.45)])
  over(k, 2.2, 1.45); over(k, 0.15, -0.78)
  // Bright folded edges, from the nose straight up to the peak and down to the tail.
  both(s => {
    const line = (z0, z1, w = 0.024) => k.bar([s * (wide(high(z0)) - 0.012), high(z0) - 0.012, z0], [s * (wide(high(z1)) - 0.012), high(z1) - 0.012, z1], w, EDGE, 6)
    line(2.18, PEAK); line(PEAK, -2.18)
    // Where one sheet ends and the next begins.
    const seam = (a, b, w = 0.0055) => k.bar([s * (wide(a[1]) + 0.001), a[1], a[0]], [s * (wide(b[1]) + 0.001), b[1], b[0]], w, SEAM, 4)
    seam(top(2.18), top(0.16), 0.007); seam(top(-0.64), top(-2.18), 0.007)
    seam([1.02, 0.86], top(1.0)); seam([-1.02, 0.87], top(-1.0)); seam([0.8, 0.62], [0.17, 0.62])
    seam([-1.5, 0.93], [-1.5, belt(-1.5)]); seam([-1.72, belt(-1.72) + 0.02], [-1.72, high(-1.72) - 0.03])
    k.bar([s * 0.64, high(2.16) + 0.001, 2.16], [s * 0.64, high(1.5) + 0.001, 1.5], 0.0055, SEAM, 4)
  })
  k.bar([-0.64, high(2.12) + 0.001, 2.12], [0.64, high(2.12) + 0.001, 2.12], 0.0055, SEAM, 4)
  k.bar([-0.70, high(-0.3) + 0.001, -0.3], [0.70, high(-0.3) + 0.001, -0.3], 0.0055, SEAM, 4)
  // Nose and tail.
  slab(k, [[0.93, 0.6, 2.21], [0.94, 0.9, 2.2], [-0.94, 0.9, 2.2], [-0.93, 0.6, 2.21]], 0.04, STEEL, [0, 0, 1])
  slab(k, [[-0.93, 0.6, -2.2], [-0.94, 1.12, -2.2], [0.94, 1.12, -2.2], [0.93, 0.6, -2.2]], 0.05, STEEL, [0, 0, -1])
  // The frame underneath, with arms and springs to the wheels.
  k.box(0, 0.29, 0, 1.2, 0.11, 4.1, BLACK)
  for (const z of [F, R]) both(s => {
    k.box(s * 0.735, 0.85, z, 0.31, 0.03, 0.8, BLACK)
    for (const d of [-0.16, 0.16]) k.bar([s * 0.42, 0.36, z + d], [s * 0.68, 0.38, z], 0.022, IRON, 6)
    let was = null
    for (let i = 0; i <= 26; i++) { const a = i / 26 * 4.5 * 2 * PI, p = [s * 0.54 + 0.055 * cos(a), 0.42 + 0.42 * i / 26, z + 0.055 * sin(a)]; if (was) k.bar(was, p, 0.011, ORANGE, 5); was = p }
  })
}

// Dark plastic, bolts, steps, mirrors: what a hand would hold on to.
function trim(k) {
  both(s => {
    for (const c of [F, R]) {
      const lip = [[0.56, 0.42], [0.38, 0.87], [-0.38, 0.87], [-0.56, 0.42]], rim = [[0.70, 0.42], [0.45, 0.935], [-0.45, 0.935], [-0.70, 0.42]], out = 0.055
      for (let i = 0; i < 3; i++) {
        const at = ([z, y], d) => [s * (wide(y) + d), y, c + z], a = lip[i], b = lip[i + 1], d = rim[i + 1], e = rim[i]
        slab(k, [at(a, out), at(b, out), at(d, out * 0.7), at(e, out * 0.7)], 0.075, DARK, [s, 0, 0])
        k.bar(at(a, out - 0.012), at(b, out - 0.012), 0.03, DARK, 6)
        for (const t of i === 1 ? [0.12, 0.5, 0.88] : [0.3, 0.72]) {
          const u = (0.55 * (a[0] + (b[0] - a[0]) * t) + 0.45 * (e[0] + (d[0] - e[0]) * t)), y = 0.55 * (a[1] + (b[1] - a[1]) * t) + 0.45 * (e[1] + (d[1] - e[1]) * t)
          k.within(s * (wide(y) + out * 0.8), y, c + u, 0, () => k.drum(0, 0, 0, 0.0135, 0.014, IRON, { sides: 6, bevel: 0.003 }), { roll: -90 * s })
        }
      }
      k.box(s * 0.82, 0.17, c - 0.53, 0.24, 0.27, 0.018, BLACK, { tip: c > 0 ? 6 : 8 })          // mud flap
    }
    // A sill, and a step to climb in from.
    k.box(s * 0.86, 0.36, 0, 0.13, 0.1, 1.5, DARK)
    k.box(s * 1.0, 0.255, -0.02, 0.17, 0.035, 1.24, DARK)
    for (let i = -4; i < 5; i++) k.box(s * 1.0, 0.288, -0.02 + i * 0.13, 0.13, 0.008, 0.05, IRON, { bevel: 0 })
    for (const z of [-0.5, 0.46]) k.bar([s * 0.8, 0.37, z], [s * 0.98, 0.27, z], 0.018, IRON, 6)
    // Mirrors on arms.
    k.bar([s * 0.9, 0.99, 0.95], [s * 1.07, 1.07, 0.9], 0.016, DARK, 6)
    k.box(s * 1.13, 1.02, 0.9, 0.2, 0.13, 0.065, DARK, { bevel: 0.02 }); k.box(s * 1.13, 1.035, 0.864, 0.165, 0.1, 0.01, 'metal cfe2ea')
    k.box(s * 1.225, 1.07, 0.915, 0.014, 0.02, 0.05, 'glow ffb14a')
    // Red hooks for the rope, front and back.
    for (const [z, d] of [[2.25, 1], [-2.25, -1]]) { const x = s * 0.56; k.bar([x - 0.04, 0.5, z], [x - 0.04, 0.5, z + d * 0.09], 0.016, RED, 6); k.bar([x + 0.04, 0.5, z], [x + 0.04, 0.5, z + d * 0.09], 0.016, RED, 6); k.bar([x - 0.05, 0.5, z + d * 0.09], [x + 0.05, 0.5, z + d * 0.09], 0.016, RED, 6) }
  })
  // Bumpers; a plate below that slides over rocks.
  for (const d of [1, -1]) { k.box(0, 0.38, d * 2.15, 1.84, 0.23, 0.2, DARK, { bevel: 0.03 }); both(s => k.box(s * 0.86, 0.36, d * 2.06, 0.17, 0.25, 0.24, DARK, { bevel: 0.03 })) }
  slab(k, [[-0.46, 0.44, 2.265], [0.46, 0.44, 2.265], [0.38, 0.2, 2.04], [-0.38, 0.2, 2.04]], 0.02, IRON, [0, -0.5, 1])
  for (const x of [-0.24, -0.08, 0.08, 0.24]) k.bar([x, 0.425, 2.262], [x * 0.9, 0.23, 2.08], 0.011, BLACK, 5)
  // The badge, on the nose and on the tail.
  k.within(0, 0.706, 2.21, 0, () => paw(k, 0.078, YELLOW, '4a3420'), { tip: 90 })
  k.within(0, 0.80, -2.2, 180, () => paw(k, 0.1, YELLOW, '4a3420'), { tip: 90 })
  // The tailgate: its edges, a handle, a step, a ball for a trailer, a plate with a bone.
  both(s => k.bar([s * 0.74, 0.62, -2.202], [s * 0.74, 0.95, -2.202], 0.006, SEAM, 4))
  k.bar([-0.74, 0.63, -2.202], [0.74, 0.63, -2.202], 0.006, SEAM, 4)
  k.box(0.36, 0.86, -2.212, 0.2, 0.04, 0.03, DARK)
  k.box(0, 0.594, -2.19, 1.0, 0.014, 0.13, IRON); k.box(0, 0.30, -2.26, 0.09, 0.07, 0.16, BLACK); k.ball(0, 0.385, -2.31, 0.034, IRON, { sides: 10 })
  k.box(-0.22, 0.425, -2.255, 0.32, 0.12, 0.014, CREAM); k.box(-0.22, 0.476, -2.266, 0.13, 0.022, 0.01, RED)
  both(s => { for (const y of [0.475, 0.5]) k.box(-0.22 + s * 0.068, y - 0.014, -2.266, 0.032, 0.028, 0.01, RED) })
  // One long wiper, and the slots it rests in.
  k.box(0, high(1.475) - 0.01, 1.475, 1.5, 0.022, 0.05, BLACK, { tip: 20 })
  k.bar([-0.74, high(1.42) + 0.018, 1.42], [-0.70, high(0.95) + 0.05, 0.95], 0.011, BLACK, 5); k.bar([-0.735, high(1.3) + 0.018, 1.3], [-0.675, high(0.42) + 0.018, 0.42], 0.014, BLACK, 5)
  // A cover for the charging plug, with its own little light.
  const [z, y] = [-2.03, 0.98]
  k.box(wide(y), y - 0.075, z, 0.012, 0.15, 0.17, EDGE); k.box(wide(y) + 0.006, y - 0.06, z, 0.008, 0.012, 0.11, 'glow 6fe8b0')
}

function lamps(k) {
  // Nose and tail with one long light each; the small round ones look through fog.
  k.box(0, 0.838, 2.212, 1.82, 0.034, 0.03, 'glow fffbe8'); k.box(0, 0.822, 2.208, 1.84, 0.066, 0.02, BLACK)
  both(s => {
    k.box(s * 0.70, 0.64, 2.205, 0.34, 0.115, 0.03, BLACK, { bevel: 0.015 })
    for (const x of [0.62, 0.70, 0.78]) k.box(s * x, 0.665, 2.22, 0.055, 0.062, 0.016, 'glow fff3c4')
    k.box(s * 0.86, 0.66, -2.21, 0.13, 0.15, 0.03, BLACK, { bevel: 0.015 }); k.box(s * 0.86, 0.735, -2.222, 0.10, 0.06, 0.02, 'glow b32a22'); k.box(s * 0.86, 0.672, -2.222, 0.10, 0.045, 0.02, 'cfd4d8')
  })
  k.box(0, 0.965, -2.212, 1.84, 0.075, 0.02, BLACK); k.box(0, 0.982, -2.222, 1.8, 0.04, 0.02, 'glow d2382c')
  // Five lamps up on the roof.
  const y = high(-0.02) + 0.03
  k.box(0, y, -0.02, 1.16, 0.085, 0.09, BLACK, { bevel: 0.02 }); both(s => k.box(s * 0.5, y - 0.05, -0.02, 0.05, 0.07, 0.06, IRON))
  for (let i = -2; i < 3; i++) { k.box(i * 0.215, y + 0.014, 0.022, 0.175, 0.057, 0.014, i % 2 ? 'glow ffd27a' : 'glow fff6d8'); k.box(i * 0.215, y + 0.04, 0.032, 0.175, 0.006, 0.006, BLACK, { bevel: 0 }) }
}

function bed(k) {
  k.box(0, 0.56, -1.5, 1.72, 0.06, 1.32, DARK)
  for (let i = -4; i < 5; i++) k.box(i * 0.17, 0.615, -1.5, 0.05, 0.015, 1.28, BLACK)
  both(s => {
    k.box(s * 0.78, 0.6, R, 0.24, 0.29, 0.92, DARK)
    for (const d of [-0.12, 0, 0.12]) k.box(s * 0.42, 0.665, -1.45 + d, 0.42, 0.035, 0.1, 'planks b98a55')
    for (const x of [0.26, 0.58]) k.box(s * x, 0.6, -1.45, 0.04, 0.07, 0.34, IRON)
    // A warm line of light under the edge, and rings to tie things to.
    const w = z => s * (wide(high(z) - 0.06) - 0.062)
    k.bar([w(-0.95), high(-0.95) - 0.06, -0.95], [w(-2.1), high(-2.1) - 0.06, -2.1], 0.009, 'glow ffe0a0', 5)
    for (const z of [-1.0, -2.02]) k.within(s * (wide(1.12) - 0.075), 1.12, z, 90, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI, b = (i + 1) / 8 * 2 * PI; k.bar([0.035 * cos(a), 0.035 * sin(a), 0], [0.035 * cos(b), 0.035 * sin(b), 0], 0.008, IRON, 5) } })
  })
  // What somebody packed: a box of tools, a can, a rope, a crate with a ball and a bone.
  k.box(0, 0.62, -0.95, 1.12, 0.2, 0.17, 'metal 7d8590', { bevel: 0.015 }); both(s => { k.box(s * 0.4, 0.73, -1.038, 0.05, 0.07, 0.016, YELLOW); k.box(s * 0.56, 0.62, -0.95, 0.02, 0.205, 0.175, BLACK) }); k.box(0, 0.75, -1.045, 0.2, 0.025, 0.03, BLACK)
  k.box(0.78, 0.89, -1.12, 0.12, 0.25, 0.2, RED, { bevel: 0.02 }); k.box(0.78, 1.135, -1.10, 0.05, 0.03, 0.13, RED); k.drum(0.78, 1.13, -1.2, 0.022, 0.04, BLACK, { sides: 8 })
  k.box(0.716, 0.94, -1.12, 0.012, 0.15, 0.03, 'a82c22', { roll: 0, tip: 38 }); k.box(0.72, 0.965, -1.17, 0.012, 0.15, 0.03, 'a82c22', { tip: -38 })
  for (let i = 0; i < 4; i++) { const r = 0.098 - i % 2 * 0.012; for (let j = 0; j < 14; j++) { const a = j / 14 * 2 * PI, b = (j + 1) / 14 * 2 * PI; k.bar([-0.78 + r * cos(a), 0.905 + i * 0.027, -1.2 + r * sin(a)], [-0.78 + r * cos(b), 0.905 + i * 0.027, -1.2 + r * sin(b)], 0.015, 'cloth e0b468', 5) } }
  k.within(-0.44, 0.62, -1.93, 8, () => {
    for (const y of [0, 0.09, 0.18]) { both(s => { k.box(s * 0.17, y, 0, 0.02, 0.07, 0.3, 'planks c99a60'); k.box(0, y, s * 0.14, 0.34, 0.07, 0.02, 'planks c99a60') }) }
    k.box(0, 0.01, 0, 0.32, 0.02, 0.27, 'planks a87c48'); k.ball(-0.07, 0.2, 0.03, 0.075, 'cloth cfe04a', { sides: 12 })
    k.bar([0.0, 0.2, -0.05], [0.13, 0.30, 0.03], 0.02, CREAM, 6); for (const [x, y, z] of [[0.115, 0.31, 0.045], [0.145, 0.295, 0.01], [-0.012, 0.21, -0.035], [0.012, 0.19, -0.07]]) k.ball(x, y - 0.026, z, 0.026, CREAM, { sides: 8 })
  })
}

function cabin(k) {
  k.box(0, 0.38, 0.1, 1.74, 0.04, 1.74, INSIDE); k.box(0, 0.40, -0.83, 1.76, 0.66, 0.07, INSIDE); k.box(0, 0.40, 0.97, 1.76, 0.54, 0.06, INSIDE)
  both(s => {
    const x = s * 0.39
    k.box(x, 0.42, 0.42, 0.44, 0.012, 0.5, '35323d')                                                   // a mat
    k.box(x, 0.40, -0.16, 0.52, 0.125, 0.5, SEAT, { bevel: 0.04 }); k.box(x, 0.46, -0.53, 0.5, 0.57, 0.12, SEAT, { bevel: 0.04, tip: -9 })
    both(t => { k.box(x + t * 0.2, 0.41, -0.155, 0.09, 0.13, 0.51, ORANGE, { bevel: 0.03 }); k.box(x + t * 0.2, 0.465, -0.52, 0.09, 0.55, 0.12, ORANGE, { bevel: 0.03, tip: -9 }) })
    k.box(x, 1.055, -0.635, 0.25, 0.14, 0.09, SEAT, { bevel: 0.035, tip: -9 }); both(t => k.bar([x + t * 0.07, 1.0, -0.62], [x + t * 0.07, 1.08, -0.64], 0.009, IRON, 5))
    // Air comes out of slots at either end of the board.
    k.box(s * 0.72, 0.862, 0.574, 0.2, 0.066, 0.02, BLACK); for (let i = 0; i < 3; i++) k.box(s * 0.72, 0.873 + i * 0.018, 0.562, 0.18, 0.006, 0.014, IRON, { bevel: 0 })
  })
  // The board, all the way to the windscreen: a wooden band, a line of light, a big screen.
  k.box(0, 0.84, 0.99, 1.76, 0.12, 0.84, INSIDE, { bevel: 0.03 }); k.box(0, 0.80, 0.60, 1.74, 0.06, 0.07, BLACK)
  k.box(0, 0.86, 0.572, 1.2, 0.07, 0.014, 'grain b07a45'); k.box(0, 0.942, 0.568, 1.7, 0.009, 0.012, 'glow ffb45a')
  k.box(0, 0.905, 0.545, 0.42, 0.235, 0.025, BLACK, { tip: -8 }); k.box(0, 0.92, 0.529, 0.38, 0.2, 0.012, 'screen 60d0b0 2 0', { tip: -8 })
  k.box(0.39, 0.955, 0.66, 0.24, 0.075, 0.03, BLACK, { tip: -14 }); k.box(0.39, 0.965, 0.642, 0.21, 0.055, 0.01, 'screen ffb45a 1 0', { tip: -14 })
  k.bar([0.39, 0.84, 0.62], [0.39, 0.965, 0.16], 0.026, BLACK); both(s => k.bar([0.39, 0.93, 0.27], [0.39 + s * 0.15, 0.955, 0.24], 0.008, BLACK, 5))
  // Between the seats: a lid to lean on, a gear stick, coffee to go.
  k.box(0, 0.42, -0.1, 0.2, 0.17, 0.78, INSIDE, { bevel: 0.02 }); k.box(0, 0.585, -0.28, 0.19, 0.045, 0.36, 'cloth 7a4a2c', { bevel: 0.018 }); k.box(0, 0.585, 0.12, 0.17, 0.014, 0.28, 'grain b07a45')
  k.lathe(0.035, 0.59, 0.06, [[0, 0], [0.03, 0], [0.041, 0.115], [0, 0.115]], CREAM, { sides: 14 }); k.lathe(0.035, 0.625, 0.06, [[0.0345, 0], [0.0385, 0.045]], 'cloth 9a6238', { sides: 14 }); k.drum(0.035, 0.703, 0.06, 0.044, 0.014, BLACK, { sides: 14 })
  k.bar([-0.04, 0.59, 0.19], [-0.04, 0.70, 0.16], 0.011, IRON, 6); k.ball(-0.04, 0.68, 0.157, 0.026, ORANGE, { sides: 10 })
  for (const [x, w] of [[0.33, 0.07], [0.47, 0.05]]) k.box(x, 0.5, 0.74, w, 0.11, 0.015, IRON, { tip: 24 })
  // Overhead: a soft lining, a mirror, blinds against the sun.
  over(k, 0.12, -0.76, 0.006, 'cloth d9d2c6', 0.05, 0.042)
  k.bar([0, high(0.40) - 0.01, 0.40], [0, high(0.40) - 0.045, 0.385], 0.008, BLACK, 5); k.box(0, high(0.40) - 0.095, 0.375, 0.23, 0.058, 0.022, BLACK, { bevel: 0.01 }); k.box(0, high(0.40) - 0.088, 0.362, 0.21, 0.044, 0.004, 'metal cfe2ea', { bevel: 0 })
  // A little Huahua sits on the board; its head is a piece of its own and nods.
  k.lathe(NOD[0], NOD[1] - 0.095, NOD[2], [[0, 0], [0.045, 0], [0.045, 0.014], [0, 0.014]], BLACK, { sides: 14 })
  k.lathe(NOD[0], NOD[1] - 0.082, NOD[2], [[0.036, 0], [0.038, 0.03], [0.024, 0.075], [0.012, 0.085]], YELLOW, { sides: 12, smooth: true }); both(s => k.ball(NOD[0] + s * 0.018, NOD[1] - 0.084, NOD[2] - 0.034, 0.012, CREAM, { sides: 7 }))
}
// Where the nodding head, the dice and the aerial are fastened, as x, y, z of the drawing.
export const NOD = [0.258, 1.06, 0.76], DICE = [0, high(0.40) - 0.095, 0.36], AERIAL = [0.8, high(-2.0) - 0.01, -2.0]
export function nod(k) {
  k.ball(0, 0, 0, 0.042, YELLOW, { sides: 12, tall: 0.9 }); k.ball(0, 0.012, -0.036, 0.018, CREAM, { sides: 8 }); k.ball(0, 0.028, -0.052, 0.007, BLACK, { sides: 6 })
  both(s => { k.ball(s * 0.02, 0.034, -0.031, 0.009, BLACK, { sides: 6 }); slab(k, [[s * 0.012, 0.062, 0], [s * 0.046, 0.045, 0], [s * 0.052, 0.118, 0.008]], 0.012, YELLOW, [0, 0, -1]) })
}
export function dice(k) {
  for (const [x, y, z, turn, colour] of [[-0.028, -0.17, 0, 20, CREAM], [0.032, -0.215, 0.012, -25, 'e8574a']]) {
    k.bar([0, 0, 0], [x, y + 0.055, z], 0.0035, CREAM, 4)
    k.box(x, y, z, 0.056, 0.056, 0.056, 'cloth ' + colour, { bevel: 0.009, turn })
    k.within(x, y, z, turn, () => { for (const [a, b] of [[-0.013, 0.014], [0.013, 0.04], [0, 0.027]]) k.box(a, b - 0.004, -0.029, 0.009, 0.009, 0.003, BLACK, { bevel: 0 }) })
  }
}
export function aerial(k) {
  k.drum(0, 0, 0, 0.022, 0.05, BLACK, { sides: 8 }); k.bar([0, 0.04, 0], [0, 0.42, -0.02], 0.007, BLACK, 5); k.bar([0, 0.42, -0.02], [0, 0.74, -0.06], 0.0045, BLACK, 4)
  slab(k, [[0, 0.72, -0.058], [0, 0.56, -0.04], [0, 0.63, -0.27]], 0.004, 'cloth ' + ORANGE, [1, 0, 0]); k.ball(0, 0.725, -0.06, 0.02, YELLOW, { sides: 9 })
}
// The lights that go on when it brakes, and when it goes backwards.
export const braking = k => { k.box(0, 0.978, -2.24, 1.81, 0.048, 0.024, 'glow ff5c48'); both(s => k.box(s * 0.86, 0.73, -2.24, 0.11, 0.07, 0.024, 'glow ff5c48')) }
export const backing = k => both(s => k.box(s * 0.86, 0.668, -2.24, 0.105, 0.053, 0.022, 'glow ffffff'))

// A door hangs on its front edge and has its handle at the back.
export const HINGE = [0.95, 0.13]
export const door = s => k => {
  const line = [[0.13, 0.42], [0.13, belt(0.13)], [-0.985, belt(-0.985)], [-0.985, 0.87], [-0.82, 0.42]], at = ([z, y], d = 0) => [s * (wide(y) + d), y, z]
  slab(k, line.map(q => at(q)), 0.035, STEEL, [s, 0, 0]); slab(k, line.map(q => at(q, -0.036)), 0.02, INSIDE, [s, 0, 0])
  k.bar(at([0.10, 0.62], 0.001), at([-0.86, 0.62], 0.001), 0.006, SEAM, 4)
  k.box(s * 0.952, 0.945, -0.83, 0.02, 0.05, 0.19, DARK); k.box(s * 0.963, 0.962, -0.83, 0.014, 0.018, 0.15, IRON)
  // Inside: a rest for the arm, a wooden band, a speaker.
  k.box(s * 0.85, 0.70, -0.36, 0.09, 0.045, 0.52, 'cloth 7a4a2c', { bevel: 0.016 }); k.box(s * 0.882, 0.86, -0.4, 0.012, 0.05, 0.86, 'grain b07a45'); k.box(s * 0.872, 0.79, -0.72, 0.02, 0.02, 0.11, IRON)
  k.within(s * 0.868, 0.55, -0.02, 0, () => { k.drum(0, 0, 0, 0.075, 0.014, BLACK, { sides: 16 }); k.drum(0, 0.014, 0, 0.05, 0.004, IRON, { sides: 14, bevel: 0 }) }, { roll: 90 * s })
}

// ---- Glass, a drawing of its own: one sees through it ------------------------------
const pane = (k, points, out) => slab(k, points, 0, 'ffffff', out)
export function windows(k) {
  const x = z => wide(high(z)) - 0.03
  pane(k, [[x(1.45), high(1.45) - 0.008, 1.45], [x(PEAK), high(PEAK) - 0.008, PEAK], [-x(PEAK), high(PEAK) - 0.008, PEAK], [-x(1.45), high(1.45) - 0.008, 1.45]], [0, 1, 0])
  both(s => pane(k, [top(1.45), roof(1.45), roof(0.15), top(0.15)].map(([z, y]) => [s * (wide(y) - 0.014), y, z]), [s, 0, 0]))
  pane(k, [[0.88, 1.06, -0.8], [-0.88, 1.06, -0.8], [-x(-0.8), high(-0.8) - 0.03, -0.8], [x(-0.8), high(-0.8) - 0.03, -0.8]], [0, 0, -1])
}
export const pillars = k => both(s => { k.bar([s * (wide(belt(0.15)) - 0.016), belt(0.15), 0.15], [s * (wide(high(0.15)) - 0.02), high(0.15) - 0.02, 0.15], 0.016, BLACK, 6) })
export const doorglass = s => k => pane(k, [top(0.13), roof(0.13), roof(-0.79), top(-0.62)].map(([z, y]) => [s * (wide(y) - 0.012), y, z]), [s, 0, 0])
export const soft = { transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor }
// From outside it is dark and shows the sky with two bright stripes; from inside it is hardly there.
export const glass = ({ eye, ball }) => new ShaderMaterial({
  glslVersion: GLSL3, ...soft, uniforms: { eye, ball },
  vertexShader: `uniform vec3 eye;${rounded}out vec3 world,way,here;
#ifndef USE_INSTANCING
#define instanceMatrix mat4(1.)
#endif
void main(){here=position;mat4 on=modelMatrix*instanceMatrix;vec4 p=on*vec4(position,1.);world=p.xyz;way=mat3(on)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(rounded(world),1.);}`,
  fragmentShader: `uniform vec3 eye;in vec3 world,way,here;out vec4 color;void main(){
 vec3 n=normalize(way),v=normalize(eye-world);float d=dot(n,v),out_=step(0.,d),f=pow(1.-abs(d),3.);
 vec3 r=reflect(-v,n);vec3 sky=r.y<0.?vec3(.50,.55,.38):mix(vec3(.93,.91,.84),vec3(.50,.72,.88),smoothstep(0.,.55,r.y));
 float s=here.x*.55+here.z*.8+here.y*.9+dot(v,vec3(.3,.2,.3)),q=fract(s*.62);
 float shine=step(.50,q)*step(q,.60)+step(.64,q)*step(q,.67);
 vec3 c=mix(vec3(.13,.19,.24),sky,.30+.60*f);c=mix(c,vec3(1.),shine*.55);
 color=vec4(mix(sky,c,out_),mix(.05+.16*f+.035*shine,.46+.40*f+.12*shine,out_));}`
})

// ---- Wheels ------------------------------------------------------------------------
export function wheel(k) {
  k.within(0, 0, 0, 0, () => {
    k.lathe(0, 0, 0, [[0.1, -0.12], [0.255, -0.135], [0.33, -0.15], [0.385, -0.115], [0.385, 0.115], [0.33, 0.15], [0.255, 0.135], [0.1, 0.12]], 'dirty 2b2b31', { sides: 24 })
    for (let i = 0; i < 20; i++) k.within(0, 0, 0, i * 18, () => { for (const s of [-1, 1]) { k.box(0.385, s * 0.068 - 0.052, s * 0.022, 0.034, 0.104, 0.058, 'dirty 232329', { bevel: 0 }); k.box(0.352, s * 0.137 - 0.012, s * 0.022, 0.05, 0.024, 0.04, 'dirty 232329', { bevel: 0 }) } })
    for (const s of [-1, 1]) {
      const h = (a, b) => s > 0 ? a : -a - b
      k.drum(0, h(0.105, 0.02), 0, 0.25, 0.02, '3a3d44', { sides: 24, bevel: 0 })
      k.lathe(0, 0, 0, [[0.215, s * 0.12], [0.225, s * 0.152], [0.262, s * 0.152], [0.27, s * 0.13]], 'metal b9c0c7', { sides: 24 })
      for (let i = 0; i < 6; i++) k.within(0, 0, 0, i * 60, () => { k.box(0.145, h(0.112, 0.034), 0, 0.17, 0.034, 0.062, 'metal aab1b9', { bevel: 0.01 }); k.drum(0.236, h(0.146, 0.012), 0.062, 0.011, 0.012, '4a4e55', { sides: 6, bevel: 0 }) })
      k.drum(0, h(0.118, 0.046), 0, 0.072, 0.046, 'metal c3c9ce', { sides: 6, bevel: 0.01 }); k.drum(0, h(0.158, 0.012), 0, 0.034, 0.012, ORANGE, { sides: 12, bevel: 0 })
    }
  }, { roll: 90 })
}
// Nearly square, drawn round its own middle, looking back at the driver.
export function steering(k) {
  const at = a => [0.125 * sign(cos(a)) * abs(cos(a)) ** 0.6, 0.095 * sign(sin(a)) * abs(sin(a)) ** 0.6, 0]
  for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI, b = (i + 1) / 24 * 2 * PI; k.bar(at(a), at(b), 0.015, i % 12 > 1 && i % 12 < 10 ? '2c2b33' : 'cloth 7a4a2c', 6) }
  k.box(0, -0.02, 0, 0.23, 0.04, 0.018, IRON); k.box(0, -0.09, 0, 0.034, 0.09, 0.018, IRON)
  k.within(0, 0, 0.008, 0, () => paw(k, 0.034, YELLOW, '4a3420'), { tip: 90 })
}
