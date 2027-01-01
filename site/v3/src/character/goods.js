import { Matrix4, Vector3 } from '../../vendor/three.core.js'
import { GLOSSY, GLOW, MATTE, put, tube, turned } from './gear.js'

// The small things of shops, kitchens and shelves. Each stands on its own middle, upright, with
// its front towards +z, in metres. There are thousands about, so they are made of few corners.
// TINT and SHINE take the colour of the thing itself, which each item has for its own.
export const TINT = 16, SHINE = 17
const { PI, sin, cos, max } = Math, OWN = [1, 1, 1]
const vec = (x, y, z) => new Vector3(x, y, z)
const hex = s => [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255)
const CREAM = hex('f6edd8'), PAPER = hex('fbf7ea'), WOOD = hex('c99455'), BARK = hex('6b4a32'), LEAF = hex('5f9f45'), STEEL = hex('b4bcc6'), DARK = hex('3c3f49'), GOLD = hex('e8b53c'), CRUST = hex('d3923f'), RED = hex('d9483f')

// A plain box of twelve triangles, its middle where `at` says.
function slab(mesh, w, h, d, colour, at = put(), paint = MATTE) {
  for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const n = vec(nx, ny, nz), u = ny ? vec(1, 0, 0) : vec(nz, 0, -nx), v = n.clone().cross(u), first = mesh.corners
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = n.clone().addScaledVector(u, s).addScaledVector(v, t)
      mesh.corner(vec(p.x * w / 2, p.y * h / 2, p.z * d / 2).applyMatrix4(at), n.clone().transformDirection(at), paint, ...colour)
    }
    mesh.e.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
}
const spun = (mesh, rows, colour, at, more = {}) => turned(mesh, rows, colour, at, { sides: 10, ...more })
// A ball, squashed or stretched as `tall`, `long` and `deep` say.
const orb = (mesh, r, colour, at = put(), { tall = 1, long = 1, deep = 1, rows = 5, ...more } = {}) =>
  spun(mesh, Array.from({ length: rows + 1 }, (_, i) => [max(0, r * sin(i / rows * PI)), -r * cos(i / rows * PI)]), colour, at.clone().multiply(new Matrix4().makeScale(long, tall, deep)), { round: true, ...more })
// A soft outline through a few points, as many as `n` steps between two: what grew or was baked has no corners.
const soft = (rows, n = 2) => rows.flatMap((b, i) => {
  const c = rows[i + 1], a = rows[i - 1] ?? [-b[0], b[1]], d = rows[i + 2] ?? (c && [-c[0], c[1]])
  return c ? Array.from({ length: n }, (_, k) => { const t = k / n; return [0, 1].map(j => { const v = b[j] + t / 2 * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))); return j ? v : max(0, v) }) }) : [b]
})
const grown = (mesh, rows, colour, more) => spun(mesh, soft(rows), colour, put(), { round: true, sides: 14, ...more })
// A closed cylinder or cone from low to top.
const can = (mesh, low, top, r, colour, at, more, s = r) => spun(mesh, [[0, low], [r, low], [s, top], [0, top]], colour, at, more)
const bent = (mesh, points, thick, colour, more) => tube(mesh, points.map(p => vec(...p)), thick, colour, put(), { sides: 6, ...more })

// A round mark on the front of what is `r` thick there: a cream disc with a rim, bent round it, and a spot in the thing's own colour.
const seal = (mesh, size, y, r) => {
  for (const [part, out, colour, paint] of [[1, 0.0008, GOLD, MATTE], [0.88, 0.0013, CREAM, MATTE], [0.5, 0.0018, OWN, TINT]]) {
    const first = mesh.corners, corner = (x, h) => { const a = x / r; mesh.corner(vec((r + out) * sin(a), y + h, (r + out) * cos(a)), vec(sin(a), 0, cos(a)), paint, ...colour) }
    corner(0, 0); for (let i = 0; i <= 16; i++) corner(size * part * cos(i / 8 * PI), size * part * sin(i / 8 * PI))
    for (let i = 1; i <= 16; i++) mesh.e.push(first, first + i, first + i + 1)
  }
}

// A small leaf that is folded along its middle, seen from above and from below.
const leafed = (mesh, at, long, colour = LEAF) => {
  const line = [[0, 0.12], [0.3, 0.9], [0.62, 0.8], [1, 0]]
  for (const side of [-1, 1]) for (const up of [-1, 1]) {
    const first = mesh.corners, tone = side * up > 0 ? colour : colour.map(c => c * 0.8)
    for (const [t, w] of line) for (const k of [0, 1]) mesh.corner(vec(t * long, long * (0.16 * sin(t * PI) + k * w * 0.1), side * k * w * long * 0.27).applyMatrix4(at), vec(0, up, side * up * 0.35).transformDirection(at), MATTE, ...tone)
    for (let i = 0; i < 3; i++) { const o = first + i * 2; mesh.e.push(...side * up > 0 ? [o, o + 1, o + 2, o + 2, o + 1, o + 3] : [o, o + 2, o + 1, o + 1, o + 2, o + 3]) }
  }
}

export const apple = m => {
  grown(m, [[0, -0.032], [0.016, -0.039], [0.038, -0.022], [0.0445, 0.006], [0.033, 0.032], [0.014, 0.034], [0, 0.024]], OWN, { paint: SHINE })
  bent(m, [[0, 0.022, 0], [0.003, 0.04, 0], [0.01, 0.053, 0]], k => 0.003 + k * 0.0007, BARK); leafed(m, put(0.004, 0.041, 0, 0, 0.5, 0.45), 0.034)
}
export const orange = m => { orb(m, 0.043, hex('ef8f2e'), put(), { rows: 10, sides: 14, tall: 0.95 }); can(m, 0.0385, 0.043, 0.0065, hex('7a8f3a'), put(), { sides: 6 }, 0.004); leafed(m, put(0.002, 0.04, 0, 0, -0.6, 0.35), 0.03) }
export const lemon = m => grown(m, [[0, -0.053], [0.009, -0.047], [0.027, -0.029], [0.0365, 0], [0.027, 0.029], [0.01, 0.046], [0.006, 0.053], [0, 0.055]], hex('f4d23c'))
export const pear = m => { grown(m, [[0, -0.048], [0.022, -0.05], [0.0425, -0.026], [0.037, 0.003], [0.022, 0.025], [0.0155, 0.042], [0, 0.049]], OWN, { paint: TINT }); bent(m, [[0, 0.045, 0], [0.002, 0.057, 0], [0.008, 0.068, 0]], k => 0.0028 + k * 0.0006, BARK); leafed(m, put(0.002, 0.056, 0, 0, 2.4, 0.3), 0.03) }
export const tomato = m => {
  grown(m, [[0, -0.033], [0.02, -0.0345], [0.0385, -0.018], [0.042, 0.004], [0.031, 0.027], [0.013, 0.033], [0, 0.028]], hex('dc4030'), { paint: GLOSSY })
  for (let i = 0; i < 5; i++) leafed(m, put(0.002 * cos(i * 1.257), 0.0315, 0.002 * sin(i * 1.257), 0, -i * 1.257, -0.12), 0.027)
  bent(m, [[0, 0.029, 0], [0.002, 0.045, 0]], 0.0028, hex('4f8a3a'))
}
export const banana = m => {
  const arc = Array.from({ length: 9 }, (_, i) => { const a = (i - 4) / 4 * 0.95; return [0.052 - 0.095 * cos(a) + 0.016, 0.095 * sin(a), 0] })
  bent(m, arc, k => [0.006, 0.013, 0.019, 0.021, 0.022, 0.021, 0.019, 0.012, 0.006][k], hex('f5cf3f'), { sides: 7 })
  bent(m, [arc[8], [arc[8][0] + 0.013, arc[8][1] + 0.016, 0]], 0.006, hex('8a6a2c')); orb(m, 0.007, BARK, put(...arc[0]), { rows: 3, sides: 5 })
}
export const carrot = m => {
  grown(m, [[0, -0.087], [0.007, -0.077], [0.016, -0.03], [0.0255, 0.03], [0.02, 0.048], [0.008, 0.052], [0, 0.049]], hex('ec7f2c'), { sides: 12 })
  // Thin grooves across, and a bunch of green.
  for (const [y, r, a] of [[0.028, 0.0252, 0.4], [0.005, 0.022, 2.6], [-0.018, 0.0182, 4.9], [-0.044, 0.0137, 1.4]]) slab(m, r * 1.1, 0.0018, 0.002, hex('b85a1c'), put(r * 0.98 * sin(a), y, r * 0.98 * cos(a), 0, a))
  for (let i = 0; i < 5; i++) { const a = i * 1.257, w = i % 2 ? 0.26 : 0.4; bent(m, [[0, 0.046, 0], [0.018 * w * cos(a), 0.072, 0.018 * w * sin(a)], [0.09 * w * cos(a), 0.1 + 0.008 * (i % 2), 0.09 * w * sin(a)]], k => [0.0035, 0.0065, 0.0012][k], i % 2 ? LEAF : hex('4f8a3a'), { sides: 5 }) }
}
export const loaf = m => {
  orb(m, 0.056, CRUST, put(), { long: 1.7, tall: 0.86, rows: 10, sides: 14 })
  // Cut before it was baked: the pale inside shows in three slanting splits, which lie on the crust.
  for (const x of [-0.05, 0, 0.05]) {
    const top = (u, w) => { const a = x + u * 0.016 + w, z = u * 0.034, h = 0.0482 * Math.sqrt(max(0, 1 - (a / 0.0952) ** 2 - (z / 0.056) ** 2)); return vec(a, h + 0.0012, z) }, first = m.corners
    for (let i = 0; i <= 6; i++) { const u = i / 3 - 1, wide = 0.0085 * Math.sqrt(1 - u * u * 0.94); for (const [w, c] of [[-1, 'e9c07a'], [0, 'f8e6b8'], [1, 'e9c07a']]) { const p = top(u, w * wide); m.corner(p, vec(p.x / 3, p.y, p.z).normalize(), MATTE, ...hex(c)) } }
    for (let i = 0; i < 6; i++) for (const k of [0, 1]) { const o = first + i * 3 + k; m.e.push(o, o + 3, o + 1, o + 1, o + 3, o + 4) }
  }
}
const abs = Math.abs
export const bun = m => { grown(m, [[0, -0.026], [0.034, -0.026], [0.0455, -0.01], [0.041, 0.012], [0.024, 0.027], [0, 0.0315]], hex('dc9c4a')); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.0098 * Math.sqrt(i + 0.3); orb(m, 0.0036, CREAM, put(r * cos(a), 0.0318 - r * r * 7.5, r * sin(a), 0, -a), { long: 1.5, tall: 0.7, rows: 2, sides: 5 }) } }
export const cookie = m => { grown(m, [[0, -0.008], [0.036, -0.008], [0.0435, -0.002], [0.039, 0.005], [0.02, 0.0072], [0, 0.0072]], hex('d9a05a'), { sides: 16 }); for (const [x, z] of [[0.012, 0.018], [-0.02, 0.008], [0.006, -0.02], [0.026, -0.006], [-0.012, -0.024], [-0.008, 0.028]]) orb(m, 0.0065, BARK, put(x, 0.0065, z), { tall: 0.55, rows: 3, sides: 6 }) }
export const donut = m => {
  const ring = (y, wide, thick, colour, paint) => bent(m, Array.from({ length: 13 }, (_, i) => [wide * cos(i / 6 * PI), y, wide * sin(i / 6 * PI)]), thick, colour, { paint, sides: 8 })
  ring(0, 0.03, 0.0195, hex('dfa35a'), MATTE); ring(0.006, 0.03, 0.0178, OWN, SHINE)
}
export const cupcake = m => {
  // A pleated paper case, cream in a swirl that grows narrower, and a cherry.
  const first = m.corners, pleat = i => i % 2 ? 0.94 : 1.03
  for (let i = 0; i < 18; i++) for (const [k, r, y] of [[i, 0.0265, -0.045], [i, 0.0375, -0.003], [i + 1, 0.0265, -0.045], [i + 1, 0.0375, -0.003]]) { const a = k / 9 * PI, b = (i + 0.5) / 9 * PI + (i % 2 ? -0.5 : 0.5); m.corner(vec(r * pleat(k) * cos(a), y, r * pleat(k) * sin(a)), vec(cos(b), -0.25, sin(b)).normalize(), TINT, ...(i % 2 ? OWN : [0.86, 0.86, 0.86])) }
  for (let i = 0; i < 18; i++) { const o = first + i * 4; m.e.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) }
  can(m, -0.0452, -0.0445, 0.026, OWN, put(), { paint: TINT, sides: 9 })
  bent(m, Array.from({ length: 33 }, (_, i) => { const t = i / 32, a = t * 6 * PI, r = 0.0275 * (1 - t) ** 0.8; return [r * cos(a), 0.0045 + 0.037 * t, r * sin(a)] }), k => 0.0125 - 0.0065 * k / 32, CREAM)
  spun(m, [[0.03, 0], [0.012, 0.024], [0, 0.036]], CREAM, put(), { round: true }); orb(m, 0.0098, RED, put(0.001, 0.0475, 0), { rows: 6, sides: 9, paint: GLOSSY }); bent(m, [[0.001, 0.055, 0], [0.005, 0.066, 0]], 0.0014, BARK, { sides: 4 })
}
export const mug = m => {
  spun(m, [[0, -0.036], [0.029, -0.036], [0.033, -0.03], [0.034, 0.036], [0.028, 0.036], [0.028, 0.026]], OWN, put(), { paint: SHINE, sides: 12 }); spun(m, [[0.028, 0.025], [0, 0.025]], hex('6b3f24'), put(), { sides: 12 })
  bent(m, [[0.032, 0.02, 0], [0.05, 0.021, 0], [0.058, 0.003, 0], [0.05, -0.015, 0], [0.031, -0.018, 0]], 0.006, OWN, { paint: SHINE })
}
export const plate = m => {
  spun(m, [[0, -0.009], [0.055, -0.009], [0.092, 0.006], [0.094, 0.009], [0.088, 0.009], [0.056, -0.002], [0, -0.002]], CREAM, put(), { sides: 18, paint: GLOSSY })
  spun(m, [[0.0945, 0.0095], [0.081, 0.0055]], OWN, put(), { sides: 18, paint: SHINE })
}
export const bowl = m => { spun(m, [[0, -0.032], [0.032, -0.032], [0.036, -0.024], [0.064, 0.012], [0.07, 0.032], [0.064, 0.032], [0.05, 0.004], [0, -0.012]], OWN, put(), { paint: SHINE, sides: 14 }) }
export const glass = m => {
  spun(m, [[0, -0.07], [0.034, -0.07], [0.006, -0.064], [0.005, -0.006], [0.044, 0.05], [0.041, 0.05], [0.032, 0.036]], hex('dbe9ee'), put(), { paint: GLOSSY }); spun(m, [[0.034, 0.038], [0, 0.038]], OWN, put(), { paint: SHINE })
  bent(m, [[0.012, 0.03, 0], [0.05, 0.085, 0]], 0.003, RED, { sides: 5 }); orb(m, 0.011, hex('f0913a'), put(-0.034, 0.05, 0.012), { rows: 4, sides: 6 })
}
export const bottle = m => {
  spun(m, [[0, -0.11], [0.028, -0.11], [0.033, -0.107], [0.0345, -0.1], [0.0345, 0.022], [0.031, 0.036], [0.021, 0.051], [0.0145, 0.064], [0.0122, 0.08], [0.0122, 0.098]], OWN, put(), { round: true, paint: SHINE, sides: 16 })
  spun(m, [[0.0122, 0.09], [0.0152, 0.0915], [0.0152, 0.097]], OWN, put(), { paint: SHINE, sides: 12 }); can(m, 0.097, 0.114, 0.0146, GOLD, put(), { sides: 12, paint: GLOSSY }, 0.0138)
  // A paper label with a gold line above and below, and a round mark in front.
  spun(m, [[0.0352, -0.075], [0.0352, -0.004]], CREAM, put(), { sides: 16 }); for (const y of [-0.071, -0.0115]) spun(m, [[0.0356, y], [0.0356, y + 0.0035]], GOLD, put(), { sides: 16 })
  seal(m, 0.014, -0.0395, 0.0352)
}
export const jar = m => {
  spun(m, [[0, -0.075], [0.042, -0.075], [0.0485, -0.071], [0.0505, -0.062], [0.0505, 0.03], [0.047, 0.041], [0.041, 0.047]], OWN, put(), { round: true, paint: SHINE, sides: 18 })
  spun(m, [[0.0445, 0.047], [0.0465, 0.05], [0.0465, 0.07]], GOLD, put(), { paint: GLOSSY, sides: 18 }); spun(m, [[0.0465, 0.07], [0.044, 0.0745], [0.037, 0.075], [0.036, 0.0735], [0, 0.0735]], GOLD, put(), { paint: GLOSSY, sides: 18 })
  spun(m, [[0.0512, -0.045], [0.0512, 0.014]], PAPER, put(), { sides: 18 }); for (const y of [-0.042, 0.0085]) spun(m, [[0.0516, y], [0.0516, y + 0.0025]], OWN, put(), { paint: TINT, sides: 18 })
  seal(m, 0.0185, -0.0155, 0.0512)
}
export const tin = m => {
  // Rolled rims, a lid that lies a little deeper, and a paper label with stripes and a round mark.
  spun(m, [[0, -0.059], [0.0462, -0.059], [0.0462, -0.0545], [0.0445, -0.0515]], STEEL, put(), { paint: GLOSSY, sides: 16 })
  spun(m, [[0.0445, 0.0515], [0.0462, 0.0545], [0.0462, 0.0595], [0.0425, 0.0595], [0.0415, 0.0545], [0, 0.0545]], STEEL, put(), { paint: GLOSSY, sides: 16 })
  spun(m, [[0.0452, -0.052], [0.0452, 0.052]], OWN, put(), { paint: TINT, sides: 16 })
  for (const [y, h, colour] of [[-0.045, 0.005, CREAM], [-0.0365, 0.0025, GOLD], [0.0395, 0.005, CREAM]]) spun(m, [[0.0457, y], [0.0457, y + h]], colour, put(), { sides: 16 })
  seal(m, 0.0235, 0, 0.0452)
}
export const carton = m => {
  slab(m, 0.072, 0.13, 0.072, PAPER, put(0, -0.025, 0)); slab(m, 0.0735, 0.046, 0.0735, OWN, put(0, -0.052, 0), TINT); slab(m, 0.0735, 0.005, 0.0735, OWN, put(0, -0.021, 0), TINT)
  for (const s of [-1, 1]) slab(m, 0.0715, 0.052, 0.003, OWN, put(0, 0.058, s * 0.018, -s * 0.78), TINT)
  // Folded in at the sides under the roof, and glued together on top.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) slab(m, 0.004, 0.0125, 0.052 - i * 0.017, PAPER, put(s * (0.032 - i * 0.004), 0.0455 + i * 0.012, 0))
  slab(m, 0.0715, 0.018, 0.006, PAPER, put(0, 0.083, 0)); slab(m, 0.0718, 0.004, 0.0072, OWN, put(0, 0.0865, 0), TINT)
  // A drop on a round spot, in front and behind.
  for (const s of [-1, 1]) {
    const at = (y, z) => put(0, y, s * z, s * PI / 2)
    spun(m, [[0.0205, 0], [0.0195, 0.0012], [0, 0.0012]], hex('5a8fd0'), at(0.01, 0.0362), { sides: 14 }); spun(m, [[0.0095, 0], [0.0088, 0.001], [0, 0.001]], PAPER, at(0.0065, 0.0374), { sides: 10 }); slab(m, 0.0105, 0.0105, 0.001, PAPER, put(0, 0.0145, s * 0.0378, 0, 0, PI / 4))
  }
}
export const packet = m => {
  slab(m, 0.1, 0.166, 0.09, OWN, put(0, -0.002, 0), TINT)
  // The top is folded shut, with a flap over it.
  slab(m, 0.0985, 0.004, 0.0885, CREAM, put(0, 0.083, 0)); slab(m, 0.1, 0.0035, 0.048, OWN, put(0, 0.0852, 0.0205, 0.035), TINT)
  // In front a window with the sun over a field in it, and lines to read; bands all round.
  for (const [y, h, colour] of [[-0.071, 0.01, CREAM], [-0.0615, 0.003, GOLD], [0.071, 0.006, CREAM]]) slab(m, 0.1008, h, 0.0908, colour, put(0, y, 0))
  for (const s of [-1, 1]) {
    const at = (x, y, z) => put(x, y, 0, 0, s < 0 ? PI : 0).multiply(put(0, 0, z))
    slab(m, 0.074, 0.074, 0.002, CREAM, at(0, 0.0205, 0.0455)); slab(m, 0.066, 0.066, 0.002, hex('9fd0e8'), at(0, 0.0205, 0.0461))
    spun(m, [[0.016, 0], [0.0145, 0.0012], [0, 0.0012]], GOLD, at(0.012 * s, 0.031, 0.047).multiply(put(0, 0, 0, PI / 2)), { sides: 12 })
    slab(m, 0.066, 0.022, 0.002, LEAF, at(0, -0.0015, 0.0476)); slab(m, 0.066, 0.008, 0.002, hex('d9b04a'), at(0, 0.0105, 0.047))
    for (const [y, w] of [[-0.029, 0.066], [-0.0385, 0.05], [-0.047, 0.058]]) slab(m, w, 0.0045, 0.002, y > -0.03 ? CREAM : DARK, at(0, y, 0.0453))
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slab(m, 0.002, 0.0035, i === 3 ? 0.03 : 0.055, CREAM, put(s * 0.0502, 0.045 - i * 0.012, 0))
}
export const book = m => {
  for (const s of [-1, 1]) slab(m, 0.126, 0.17, 0.006, OWN, put(0, 0, s * 0.017), TINT)
  slab(m, 0.007, 0.17, 0.04, OWN, put(-0.0635, 0, 0), TINT); slab(m, 0.118, 0.16, 0.029, PAPER, put(-0.001, 0, 0))
  slab(m, 0.008, 0.008, 0.0408, GOLD, put(-0.0637, 0.05, 0)); slab(m, 0.008, 0.008, 0.0408, GOLD, put(-0.0637, -0.05, 0)); slab(m, 0.07, 0.036, 0.002, CREAM, put(0.004, 0.03, 0.0205))
}
export const letter = m => { slab(m, 0.12, 0.16, 0.004, PAPER); for (let i = 0; i < 5; i++) slab(m, i === 4 ? 0.05 : 0.09, 0.006, 0.001, i ? hex('8d93a8') : OWN, put(i === 4 ? -0.02 : 0, 0.05 - i * 0.022, 0.0022), i ? MATTE : TINT) }
export const pencil = m => { can(m, -0.072, 0.056, 0.0085, OWN, put(), { sides: 6, paint: TINT }); can(m, 0.056, 0.078, 0.0085, hex('eec893'), put(), { sides: 6 }, 0.003); can(m, 0.076, 0.086, 0.0032, DARK, put(), { sides: 5 }, 0.0006); can(m, -0.088, -0.071, 0.009, hex('e58a94'), put(), { sides: 7 }) }
export const paint = m => { can(m, -0.036, 0.034, 0.037, STEEL, put(), { paint: GLOSSY }); spun(m, [[0.0375, -0.026], [0.0375, 0.006]], OWN, put(), { paint: TINT }); can(m, 0.03, 0.0365, 0.032, OWN, put(), { paint: SHINE }) }
export const brush = m => { spun(m, [[0, -0.09], [0.008, -0.086], [0.0065, -0.03], [0.009, 0.026]], WOOD, put(), { sides: 7 }); can(m, 0.024, 0.044, 0.0105, STEEL, put(), { sides: 7, paint: GLOSSY }); spun(m, [[0.0105, 0.042], [0.0125, 0.06], [0.006, 0.08], [0, 0.088]], OWN, put(), { sides: 7, paint: TINT, round: true }) }
export const toyball = m => {
  const at = i => [0.062 * sin(i / 8 * PI), -0.062 * cos(i / 8 * PI)], some = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => at(a + i))
  for (const [a, b, colour, paint] of [[0, 3, OWN, SHINE], [3, 5, CREAM, GLOSSY], [5, 8, OWN, SHINE]]) spun(m, some(a, b), colour, put(), { round: true, paint, sides: 14 })
}
export const bone = m => { can(m, -0.055, 0.055, 0.0145, CREAM, put(), { sides: 8 }); for (const a of [-1, 1]) for (const b of [-1, 1]) orb(m, 0.021, CREAM, put(b * 0.0155, a * 0.06, 0), { sides: 8, rows: 4 }) }
export const hammer = m => { spun(m, [[0, -0.105], [0.0125, -0.103], [0.0095, -0.02], [0.01, 0.075]], WOOD, put(), { sides: 7 }); slab(m, 0.05, 0.034, 0.034, STEEL, put(0.008, 0.086, 0), GLOSSY); can(m, 0, 0.026, 0.02, STEEL, put(0.03, 0.086, 0, 0, 0, -PI / 2), { paint: GLOSSY, sides: 8 }); slab(m, 0.034, 0.012, 0.026, STEEL, put(-0.03, 0.084, 0, 0, 0, 0.35), GLOSSY); spun(m, [[0.0135, -0.1], [0.0115, -0.05]], OWN, put(), { sides: 7, paint: TINT }) }
export const wrench = m => { slab(m, 0.02, 0.13, 0.011, STEEL, put(), GLOSSY); for (const a of [-1, 1]) for (const b of [-1, 1]) slab(m, 0.014, 0.036, 0.014, STEEL, put(b * 0.0145, a * 0.08, 0, 0, 0, -a * b * 0.28), GLOSSY); for (const a of [-1, 1]) slab(m, 0.032, 0.014, 0.0138, STEEL, put(0, a * 0.065, 0), GLOSSY) }
export const cloth = m => { for (let i = 0; i < 3; i++) slab(m, 0.19 - i * 0.003, 0.0135, 0.16 - i * 0.003, OWN, put(0, (i - 1) * 0.0148, 0), TINT); orb(m, 0.0225, OWN, put(0, 0, 0.074), { long: 4.15, deep: 0.55, rows: 4, sides: 8, paint: TINT }) }
export const popcorn = m => {
  spun(m, [[0, -0.075], [0.036, -0.075], [0.052, 0.04]], CREAM, put(), { sides: 12 })
  for (let i = 0; i < 6; i++) { const a = i / 3 * PI; slab(m, 0.02, 0.117, 0.004, RED, put(0.0436 * sin(a), -0.0175, 0.0436 * cos(a), 0.135, a)) }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.012 * Math.sqrt(i); orb(m, 0.019, hex(i % 3 ? 'fbeec2' : 'f3d27a'), put(r * cos(a), 0.062 - r * 0.45, r * sin(a)), { rows: 3, sides: 6 }) }
}
export const candle = m => { spun(m, [[0, -0.06], [0.034, -0.06], [0.037, -0.05], [0.02, -0.05]], GOLD, put(), { paint: GLOSSY }); can(m, -0.052, 0.03, 0.016, CREAM, put(), { sides: 9 }); spun(m, [[0, 0.03], [0.007, 0.038], [0.005, 0.048], [0, 0.064]], hex('ffca52'), put(), { round: true, sides: 6, paint: GLOW }) }
export const dumbbell = m => { can(m, -0.05, 0.05, 0.0125, STEEL, put(0, 0, 0, 0, 0, PI / 2), { sides: 8, paint: GLOSSY }); for (const a of [-1, 1]) { can(m, -0.016, 0.016, 0.046, DARK, put(a * 0.06, 0, 0, 0, 0, PI / 2), { sides: 8 }); can(m, -0.011, 0.011, 0.036, OWN, put(a * 0.083, 0, 0, 0, 0, PI / 2), { sides: 8, paint: TINT }) } }
export const helmet = m => {
  orb(m, 0.095, OWN, put(0, -0.02, 0), { rows: 8, sides: 14, tall: 0.92, deep: 1.1, paint: SHINE }); spun(m, [[0.09, -0.06], [0.128, -0.05], [0.13, -0.044], [0.09, -0.036]], OWN, new Matrix4().makeScale(1, 1, 1.16), { sides: 16, paint: SHINE })
  slab(m, 0.018, 0.03, 0.2, GOLD, put(0, 0.058, 0)); slab(m, 0.05, 0.054, 0.012, GOLD, put(0, 0.012, 0.098, -0.28), GLOSSY)
}
export const globe = m => {
  can(m, -0.1, -0.088, 0.04, WOOD); can(m, -0.09, -0.055, 0.007, GOLD, put(), { sides: 6 }); orb(m, 0.06, hex('5fa8d8'), put(0, 0.02, 0), { rows: 7, sides: 12, paint: GLOSSY })
  for (const [a, b, s] of [[0.3, 0.3, 1], [1.5, -0.4, 0.8], [2.6, 0.5, 1.2], [3.9, -0.2, 0.9], [5.2, 0.25, 1.1]]) orb(m, 0.026 * s, hex('7fb85a'), put(0.044 * cos(b) * sin(a), 0.02 + 0.046 * sin(b), 0.044 * cos(b) * cos(a)), { rows: 4, sides: 7 })
  bent(m, Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * PI; return [0.067 * cos(a), 0.02 + 0.067 * sin(a), 0] }), 0.004, GOLD, { sides: 5, paint: GLOSSY })
}
export const teapot = m => {
  spun(m, [[0, -0.055], [0.034, -0.055], [0.056, -0.022], [0.054, 0.012], [0.03, 0.036], [0.032, 0.04], [0.012, 0.05], [0, 0.052]], OWN, put(), { round: true, sides: 12, paint: SHINE }); orb(m, 0.01, GOLD, put(0, 0.058, 0), { rows: 4, sides: 7 })
  bent(m, [[-0.05, -0.014, 0], [-0.076, 0.004, 0], [-0.088, 0.034, 0]], k => 0.013 - k * 0.003, OWN, { paint: SHINE }); bent(m, [[0.046, 0.022, 0], [0.076, 0.026, 0], [0.083, 0, 0], [0.071, -0.022, 0], [0.05, -0.026, 0]], 0.0065, OWN, { paint: SHINE })
}
export const pan = m => { spun(m, [[0, -0.018], [0.06, -0.018], [0.074, 0.018], [0.07, 0.018], [0.057, -0.012], [0, -0.012]], DARK, put(-0.055, 0, 0), { sides: 14, paint: GLOSSY }); bent(m, [[0.014, 0.01, 0], [0.05, 0.016, 0], [0.13, 0.018, 0]], 0.0095, OWN, { paint: TINT }); orb(m, 0.0095, OWN, put(0.13, 0.018, 0), { rows: 3, sides: 6, paint: TINT }) }
export const trophy = m => {
  slab(m, 0.06, 0.032, 0.06, BARK, put(0, -0.089, 0)); spun(m, [[0.026, -0.073], [0.008, -0.058], [0.008, -0.03], [0.036, 0], [0.044, 0.06], [0.04, 0.06], [0.03, 0.01], [0, -0.01]], OWN, put(), { sides: 12, paint: SHINE })
  for (const a of [-1, 1]) bent(m, [[a * 0.042, 0.05, 0], [a * 0.066, 0.046, 0], [a * 0.066, 0.018, 0], [a * 0.036, 0.004, 0]], 0.0055, OWN, { paint: SHINE })
}
export const flowers = m => {
  for (let i = 0; i < 5; i++) { const a = i * 1.257, x = i ? 0.032 * cos(a) : 0, z = i ? 0.032 * sin(a) : 0, y = 0.062 + (i % 2) * 0.014; bent(m, [[x * 0.2, -0.1, z * 0.2], [x * 0.3, -0.02, z * 0.3], [x, y, z]], 0.004, LEAF, { sides: 4 }); orb(m, 0.021, i % 2 ? CREAM : OWN, put(x, y, z), { tall: 0.7, rows: 3, sides: 7, paint: i % 2 ? MATTE : TINT }); orb(m, 0.009, GOLD, put(x, y + 0.012, z), { rows: 2, sides: 5 }) }
}
export const vase = m => spun(m, [[0, -0.06], [0.024, -0.06], [0.042, -0.02], [0.034, 0.02], [0.019, 0.042], [0.027, 0.06], [0.021, 0.06], [0.014, 0.03]], OWN, put(), { round: true, paint: SHINE, sides: 12 })
export const bear = m => {
  const fur = OWN, own = { paint: TINT, sides: 9 }
  orb(m, 0.043, fur, put(0, -0.032, 0), { ...own, tall: 1.1 }); orb(m, 0.036, fur, put(0, 0.042, 0), own); orb(m, 0.016, CREAM, put(0, 0.034, 0.028), { rows: 4, sides: 7 }); orb(m, 0.006, DARK, put(0, 0.04, 0.043), { rows: 3, sides: 5 }); orb(m, 0.026, CREAM, put(0, -0.03, 0.022), { rows: 4, sides: 8 })
  for (const a of [-1, 1]) { orb(m, 0.014, fur, put(a * 0.026, 0.072, 0), { ...own, rows: 4, sides: 7 }); orb(m, 0.017, fur, put(a * 0.042, -0.012, 0.012), { ...own, tall: 1.5, rows: 4, sides: 7 }); orb(m, 0.02, fur, put(a * 0.027, -0.066, 0.024), { ...own, deep: 1.4, rows: 4, sides: 7 }); orb(m, 0.0045, DARK, put(a * 0.013, 0.052, 0.032), { rows: 3, sides: 5 }) }
}
export const fish = m => { orb(m, 0.036, OWN, put(), { long: 2, deep: 0.55, rows: 7, sides: 10, paint: SHINE }); for (const a of [-1, 1]) { slab(m, 0.042, 0.02, 0.005, OWN, put(0.083, a * 0.014, 0, 0, 0, a * 0.7), TINT); orb(m, 0.0055, DARK, put(-0.048, 0.008, a * 0.014), { rows: 3, sides: 5 }) } slab(m, 0.045, 0.02, 0.005, OWN, put(0.004, 0.035, 0, 0, 0, -0.25), TINT) }
export const hat = m => { spun(m, [[0, -0.045], [0.105, -0.045], [0.108, -0.039], [0.06, -0.036], [0.054, 0.034], [0.04, 0.045], [0, 0.04]], OWN, put(), { sides: 16, paint: TINT }); spun(m, [[0.0608, -0.036], [0.0588, -0.012]], CREAM, put(), { sides: 16 }) }
// For the paintball place: a grip to close the paw round, a barrel that points away (-z) and a
// hopper on top, full of balls in the colour of whoever holds it.
export const marker = m => {
  const lying = (x, y, z) => put(x, y, z, -PI / 2)
  slab(m, 0.026, 0.105, 0.036, DARK, put(0, -0.012, 0.004, 0.16)); slab(m, 0.022, 0.012, 0.05, DARK, put(0, 0.01, -0.036)); slab(m, 0.008, 0.026, 0.008, STEEL, put(0, 0.026, -0.03, 0.3), GLOSSY)
  slab(m, 0.034, 0.038, 0.15, OWN, put(0, 0.056, -0.012), SHINE); slab(m, 0.0355, 0.01, 0.13, DARK, put(0, 0.062, -0.012))
  can(m, 0.05, 0.24, 0.0125, DARK, lying(0, 0.06, 0), { paint: GLOSSY }); can(m, 0.215, 0.262, 0.0175, OWN, lying(0, 0.06, 0), { paint: SHINE }); can(m, 0.09, 0.115, 0.0175, STEEL, lying(0, 0.06, 0), { paint: GLOSSY })
  can(m, 0.03, 0.125, 0.023, STEEL, put(0, 0.05, 0.02, PI / 2), { paint: GLOSSY }); orb(m, 0.023, STEEL, put(0, 0.05, 0.145), { rows: 4, sides: 10, paint: GLOSSY })
  can(m, 0.074, 0.096, 0.012, DARK, put(0, 0, -0.012)); orb(m, 0.042, DARK, put(0, 0.118, -0.004), { tall: 0.72, deep: 1.3, long: 0.9 })
  for (const [x, z] of [[0, -0.03], [0.018, -0.006], [-0.018, -0.008], [0.002, 0.018], [0.016, 0.026], [-0.016, 0.022]]) orb(m, 0.0135, OWN, put(x, 0.142, z), { rows: 4, sides: 7, paint: SHINE })
}
// A red rubber ball with its seams and the valve, as big as a head. The dodgeball hall has them.
export const dodgeball = m => {
  orb(m, 0.115, OWN, put(), { rows: 12, sides: 20, paint: SHINE })
  for (const a of [0, PI / 2]) spun(m, [[0.1158, -0.004], [0.1172, 0], [0.1158, 0.004]], hex('8f2420'), put(0, 0, 0, a, 0, a / 2), { sides: 26 })
  orb(m, 0.012, DARK, put(0, 0, 0.109), { rows: 4, sides: 8 })
}
// A grip of cork, a reel below it, and a rod that gets thinner and thinner. Its middle is where the paw goes.
export const ROD_TIP = 1.3
export const rod = m => {
  can(m, -0.25, 0.1, 0.0135, WOOD, put(), { sides: 8 }, 0.012); can(m, -0.262, -0.235, 0.0165, DARK, put(), { sides: 8 }); can(m, 0.1, 0.122, 0.0145, STEEL, put(), { sides: 8, paint: GLOSSY })
  can(m, 0.122, 0.62, 0.0085, OWN, put(), { sides: 6, paint: SHINE }, 0.006); can(m, 0.62, ROD_TIP, 0.0055, OWN, put(), { sides: 5, paint: SHINE }, 0.002)
  // The reel hangs towards -z, its crank to the side.
  slab(m, 0.008, 0.05, 0.03, DARK, put(0, 0.085, -0.02)); can(m, -0.016, 0.016, 0.032, STEEL, put(0, 0.085, -0.055, 0, 0, PI / 2), { sides: 12, paint: GLOSSY }); can(m, -0.011, 0.011, 0.0335, CREAM, put(0, 0.085, -0.055, 0, 0, PI / 2), { sides: 12 })
  slab(m, 0.022, 0.006, 0.006, DARK, put(0.027, 0.085, -0.055)); slab(m, 0.006, 0.04, 0.007, DARK, put(0.037, 0.072, -0.055)); orb(m, 0.0085, GOLD, put(0.045, 0.055, -0.055), { rows: 3, sides: 6 })
  for (const [y, r] of [[0.42, 0.009], [0.78, 0.007], [1.08, 0.0055], [ROD_TIP - 0.006, 0.0045]]) spun(m, [[r, -0.002], [r + 0.002, 0], [r, 0.002]], STEEL, put(0, y, -r - 0.004, PI / 2), { sides: 7, paint: GLOSSY })
}
