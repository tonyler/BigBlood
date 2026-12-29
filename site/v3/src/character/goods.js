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
// A closed cylinder or cone from low to top.
const can = (mesh, low, top, r, colour, at, more, s = r) => spun(mesh, [[0, low], [r, low], [s, top], [0, top]], colour, at, more)
const bent = (mesh, points, thick, colour, more) => tube(mesh, points.map(p => vec(...p)), thick, colour, put(), { sides: 6, ...more })

export const apple = m => {
  spun(m, [[0, -0.034], [0.02, -0.038], [0.041, -0.014], [0.043, 0.01], [0.032, 0.032], [0.012, 0.034], [0, 0.026]], OWN, put(), { round: true, paint: SHINE })
  bent(m, [[0, 0.024, 0], [0.003, 0.04, 0], [0.01, 0.052, 0]], 0.0035, BARK); orb(m, 0.014, LEAF, put(0.02, 0.046, 0, 0, 0, 0.4), { tall: 0.25, deep: 0.55, rows: 3, sides: 6 })
}
export const orange = m => { orb(m, 0.043, hex('ef8f2e'), put(), { rows: 6 }); can(m, 0.041, 0.045, 0.006, LEAF, put(), { sides: 5 }) }
export const lemon = m => spun(m, [[0, -0.052], [0.011, -0.046], [0.031, -0.024], [0.036, 0], [0.031, 0.024], [0.011, 0.046], [0, 0.052]], hex('f4d23c'), put(), { round: true })
export const pear = m => { spun(m, [[0, -0.05], [0.026, -0.048], [0.042, -0.024], [0.037, 0.004], [0.021, 0.026], [0.015, 0.044], [0, 0.05]], OWN, put(), { round: true, paint: TINT }); bent(m, [[0, 0.046, 0], [0.004, 0.066, 0]], 0.0035, BARK) }
export const tomato = m => { orb(m, 0.041, hex('dc4030'), put(), { tall: 0.86, paint: GLOSSY }); for (let i = 0; i < 5; i++) slab(m, 0.026, 0.003, 0.007, LEAF, put(0.012 * cos(i * 1.257), 0.034, 0.012 * sin(i * 1.257), 0, -i * 1.257, -0.25)) }
export const banana = m => {
  const arc = Array.from({ length: 9 }, (_, i) => { const a = (i - 4) / 4 * 0.95; return [0.052 - 0.095 * cos(a) + 0.016, 0.095 * sin(a), 0] })
  bent(m, arc, k => [0.006, 0.013, 0.019, 0.021, 0.022, 0.021, 0.019, 0.012, 0.006][k], hex('f5cf3f'), { sides: 7 })
  bent(m, [arc[8], [arc[8][0] + 0.013, arc[8][1] + 0.016, 0]], 0.006, hex('8a6a2c')); orb(m, 0.007, BARK, put(...arc[0]), { rows: 3, sides: 5 })
}
export const carrot = m => {
  spun(m, [[0, -0.085], [0.009, -0.076], [0.019, -0.02], [0.026, 0.034], [0.018, 0.05], [0, 0.052]], hex('ec7f2c'), put(), { round: true, sides: 9 })
  for (let i = 0; i < 4; i++) can(m, 0, 0.055, 0.007, LEAF, put(0, 0.046, 0, 0.4 * cos(i * 1.6), 0, 0.4 * sin(i * 1.6)), { sides: 5 }, 0.001)
}
export const loaf = m => {
  orb(m, 0.056, CRUST, put(), { long: 1.7, tall: 0.86, rows: 6 })
  for (const x of [-0.045, 0, 0.045]) slab(m, 0.012, 0.006, 0.062, hex('f6dfa8'), put(x, 0.047 - abs(x) * 0.13, 0, 0, 0.5))
}
const abs = Math.abs
export const bun = m => { spun(m, [[0, -0.026], [0.034, -0.026], [0.045, -0.008], [0.04, 0.014], [0.022, 0.028], [0, 0.031]], hex('dc9c4a'), put(), { round: true }); for (let i = 0; i < 6; i++) orb(m, 0.0045, CREAM, put(0.022 * cos(i * 1.05), 0.027, 0.022 * sin(i * 1.05)), { rows: 2, sides: 4 }) }
export const cookie = m => { can(m, -0.008, 0.006, 0.043, hex('d9a05a'), put(), { sides: 12 }, 0.039); for (const [x, z] of [[0.012, 0.018], [-0.02, 0.008], [0.006, -0.02], [0.026, -0.006], [-0.012, -0.024], [-0.008, 0.028]]) orb(m, 0.007, BARK, put(x, 0.006, z), { tall: 0.6, rows: 2, sides: 5 }) }
export const donut = m => {
  const ring = (y, wide, thick, colour, paint) => bent(m, Array.from({ length: 13 }, (_, i) => [wide * cos(i / 6 * PI), y, wide * sin(i / 6 * PI)]), thick, colour, { paint, sides: 8 })
  ring(0, 0.03, 0.0195, hex('dfa35a'), MATTE); ring(0.006, 0.03, 0.0178, OWN, SHINE)
}
export const cupcake = m => {
  spun(m, [[0, -0.045], [0.026, -0.045], [0.037, -0.004], [0, -0.004]], OWN, put(), { paint: TINT, sides: 12 })
  spun(m, [[0.041, -0.006], [0.037, 0.012], [0.027, 0.014], [0.025, 0.026], [0.013, 0.028], [0, 0.044]], CREAM, put(), { round: true }); orb(m, 0.011, RED, put(0, 0.047, 0), { rows: 4, sides: 7, paint: GLOSSY })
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
  spun(m, [[0, -0.11], [0.03, -0.11], [0.034, -0.102], [0.034, 0.025], [0.013, 0.068], [0.012, 0.098]], OWN, put(), { paint: SHINE }); can(m, 0.096, 0.114, 0.015, GOLD, put(), { sides: 8 }); spun(m, [[0.0348, -0.07], [0.0348, -0.005]], CREAM)
}
export const jar = m => { spun(m, [[0, -0.075], [0.044, -0.075], [0.05, -0.066], [0.05, 0.038], [0.04, 0.05]], OWN, put(), { paint: SHINE }); can(m, 0.046, 0.075, 0.045, GOLD, put(), { paint: GLOSSY }); spun(m, [[0.0508, -0.045], [0.0508, 0.012]], PAPER) }
export const tin = m => { can(m, -0.06, 0.06, 0.045, STEEL, put(), { paint: GLOSSY, sides: 12 }); spun(m, [[0.0464, -0.045], [0.0464, 0.045]], OWN, put(), { paint: TINT, sides: 12 }); spun(m, [[0.047, -0.014], [0.047, 0.016]], CREAM, put(), { sides: 12 }) }
export const carton = m => {
  slab(m, 0.072, 0.13, 0.072, PAPER, put(0, -0.025, 0)); slab(m, 0.0735, 0.05, 0.0735, OWN, put(0, -0.05, 0), TINT)
  for (const s of [-1, 1]) slab(m, 0.0715, 0.052, 0.003, OWN, put(0, 0.058, s * 0.018, -s * 0.78), TINT)
  slab(m, 0.0715, 0.018, 0.006, PAPER, put(0, 0.083, 0)); slab(m, 0.034, 0.026, 0.002, hex('5a8fd0'), put(0, 0.012, 0.0362))
}
export const packet = m => { slab(m, 0.1, 0.17, 0.09, OWN, put(), TINT); slab(m, 0.072, 0.056, 0.002, CREAM, put(0, 0.022, 0.0455)); slab(m, 0.05, 0.014, 0.002, DARK, put(0, 0.022, 0.0468)); slab(m, 0.1008, 0.02, 0.0908, CREAM, put(0, -0.058, 0)) }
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
