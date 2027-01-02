import { Vector3 } from '../../vendor/three.core.js'
import { GLOSSY, MATTE, ball, box, put, tube, turned } from './gear.js'
import { EAR, EYE, arm, beneath, blend, carriers, carve, cut, egg, foot, hand, head, leg, limb, skin, skull, snout, swell, torso, BONE } from './huahua.js'
import { CHOICES, POT } from './looks.js'
import { finery } from './finery.js'

// Everything the Huahua can wear, hair and faces included. A piece is a function that draws
// itself on a mesh, either with the kit in gear.js or as a formula with `sew`. Its place in
// its list is the word used in looks.js. Metres, on the standing dog: feet at 0, the head's
// middle at 0.845, top of the skull 1.08, looking along +z.
const { sin, cos, abs, max, min, sqrt, hypot, PI, atan2 } = Math
const vec = (x, y, z) => new Vector3(x, y, z)
export const SKIN = 0, EYEBALL = 1, STRIPED = 2, KNIT = 3, ZIGZAG = 4, STRANDS = 5, VISOR = 6, FLOWERY = 7, NORDIC = 8

// A pot of paint as the kit wants a colour.
const pot = name => [POT[name], 0, 0]
// Where the skull's surface is behind a point of the face, a little lifted.
const on = (x, y, lift = 0) => [x, y, sqrt(max(0, 1 - (x / 0.25) ** 2 - ((y - 0.845) / 0.2375) ** 2)) * 0.215 + lift]

class Piece {
  constructor() { this.v = []; this.e = []; this.b = []; this.loose = 0 }   // the first `loose` corners swing free
  get corners() { return this.v.length / 10 }
  corner(p, n, kind, a, b, c) { this.v.push(p.x, p.y, p.z, n.x, n.y, n.z, kind, a, b, c) }
}
// Mesh a formula in `room` [x0, y0, z0, x1, y1, z1] and paint it. Hollows are a little darker.
function sew(mesh, field, room, name, { paint = MATTE, cell = 0.0125, hollow = null } = {}) {
  carve(field, room, cell, (x, y, z, a, b, c) => {
    const dark = hollow ? min(1, max(0, 1 - hollow(x + a * 0.06, y + b * 0.06, z + c * 0.06) / 0.06)) : 0
    mesh.v.push(x, y, z, a, b, c, paint, POT[name], 0, dark)
  }, mesh)
}
// Strands of hair: each [from, to, thickness there, thickness here]; `both` mirrors them.
const strands = (list, soft = 0.018) => (x, y, z) => { let d = 9; for (const [a, b, r, s] of list) d = blend(d, limb(x, y, z, a, b, r, s), soft); return d }
const both = f => (x, y, z) => f(abs(x), y, z)
// Thin cloth that hangs, as a net of points: `at(u, v)` is a place on it for two numbers from 0 to 1. It has two
// sides a little apart and a rim between them, and costs a fraction of what a formula does. Without a paint for the inside it
// is a skin of one side, for where nobody can look behind it.
function sheet(mesh, at, across, down, thick, outside, inside = outside) {
  const first = mesh.corners, wide = across + 1, e = 0.004, points = []
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const u = i / across, v = j / down, p = at(u, v), a = at(u + e, v).sub(at(u - e, v)), n = at(u, v + e).sub(at(u, v - e)).cross(a).normalize()
    points.push([p, n])
  }
  for (const [s, name] of [[1, outside], [-1, inside]]) if (name) for (const [p, n] of points) mesh.corner(p.clone().addScaledVector(n, s * thick / 2), n.clone().multiplyScalar(s), MATTE, POT[name], 0, s < 0 ? 0.6 : 0)
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const a = first + j * wide + i, b = a + wide, c = a + points.length, d = b + points.length
    mesh.e.push(a, b, a + 1, a + 1, b, b + 1)
    if (inside) mesh.e.push(c, c + 1, d, c + 1, d + 1, d)
  }
  if (!inside) return
  const rim = [...Array.from({ length: across }, (_, i) => i), ...Array.from({ length: down }, (_, j) => j * wide + across), ...Array.from({ length: across }, (_, i) => down * wide + across - i), ...Array.from({ length: down }, (_, j) => (down - j) * wide)]
  rim.forEach((a, k) => { const b = rim[(k + 1) % rim.length]; mesh.e.push(first + a, first + b, first + a + points.length, first + b, first + b + points.length, first + a + points.length) })
}

const body = both((x, y, z) => blend(torso(x, y, z), leg(x, y, z), 0.045))
const sleeve = (x, y, z, long) => cut(arm(x, y, z), (x - 0.088) * 0.738 - (y - 0.54) * 0.674 - long)
const ROOMY = [-0.36, 0.0, -0.24, 0.36, 0.66, 0.24]
// The eye's frame as a closed line round it: [out to the side, up] for each of `n` steps.
const rimmed = (m, line, thick, colour, n = 33) => {
  for (const s of [1, -1]) {
    const at = put(EYE.at[0] * s, EYE.at[1], EYE.at[2] + 0.035, 0, EYE.turn * s)
    tube(m, Array.from({ length: n }, (_, i) => vec(...line(i / (n - 1) * PI * 2), 0)), thick, colour, at, { paint: GLOSSY })
    tube(m, [vec(s * 0.238, 0.82, 0.132), vec(s * 0.262, 0.83, 0.06), vec(s * 0.258, 0.84, -0.03)], 0.0075, colour)
  }
  tube(m, [-1, -0.5, 0, 0.5, 1].map(t => vec(t * 0.070, 0.817 + 0.012 * (1 - t * t), 0.203 + 0.02 * (1 - t * t))), 0.0085, colour, undefined, { paint: GLOSSY })
}
// Straps over the shoulders and back under the arms; `over` lays them on thick clothes.
const straps = over => both((x, y, z) => {
  const front = max(abs(x - 0.064 - max(0, 0.6 - y) * 0.2) - 0.016, 0.44 - y, min(0.012 - z, 0.605 - y))
  const side = max(abs(y - 0.456) - 0.015, 0.078 - x, z - 0.10)
  return cut(torso(x, y, z) - over, max(min(front, side), -0.13 - z), 0.006)
})
const STRAPS = [-0.22, 0.40, -0.2, 0.22, 0.76, 0.22]
const cushion = (cy, cz, w, h, d, r, cx = 0) => (x, y, z) => hypot(max(0, abs(x - cx) - w / 2 + r), max(0, abs(y - cy) - h / 2 + r), max(0, abs(z - cz) - d / 2 + r)) - r
// A top: the body from hem to collar and as much of the arms as asked, `thick` over the skin.
const shirt = (thick, hem, long) => both((x, y, z) => blend(
  cut(torso(x, y, z) - thick, max(hem - y, y - 0.592 - z * 0.12)), long ? cut(sleeve(x, y, z, 9) - thick, long(x, y, z)) : 9, 0.03))
const toElbow = (x, y) => (x - 0.088) * 0.738 - (y - 0.54) * 0.674 - 0.098
const toWrist = (x, y) => (x - 0.192) * 0.55 - (y - 0.445) * 0.835 - 0.108
const legs = (thick, end) => (x, y, z) => cut(body(x, y, z) - thick, max(end - y, y - 0.352))
// The clothes that lie close, as formulas: what they are cut from and what they cover.
const CLOTH = {
  tee: shirt(0.013, 0.315, toElbow), stripes: shirt(0.013, 0.305, toElbow), hoodie: shirt(0.021, 0.30, toWrist),
  vest: both((x, y, z) => cut(torso(x, y, z) - 0.020, max(0.306 - y, y - 0.606))),
  skirt: legs(0.012, 0.205), shorts: legs(0.017, 0.155), trousers: legs(0.015, 0.082),
  boots: both((x, y, z) => cut(blend(leg(x, y, z) - 0.017, foot(x, y, z) - 0.013, 0.03), y - 0.135)),
  jumper: shirt(0.019, 0.298, toWrist), flowery: shirt(0.015, 0.292, toElbow),
  sneakers: both((x, y, z) => cut(blend(leg(x, y, z) - 0.015, foot(x, y, z) - 0.014, 0.03), y - 0.098 + z * 0.10)),
  slippers: both((x, y, z) => cut(blend(leg(x, y, z) - 0.016, foot(x, y, z) - 0.021, 0.03), y - 0.088 + z * 0.12)),
  parade: shirt(0.017, 0.290, toWrist)
}

const BACKED = [[BONE.chest, 1]], soft = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
export const PIECES = {
  body: { skin(m) { sew(m, skin, [-0.38, -0.01, -0.30, 0.38, 1.24, 0.28], 'coat', { paint: SKIN, hollow: skin }) } },
  // ---- The face ----
  eyes: {
    all(m) {
      for (const side of [1, -1]) {
        // A disc laid on the face, following its curve and a little domed.
        const at = put(EYE.at[0] * side, EYE.at[1], EYE.at[2], 0, EYE.turn * side), first = m.corners, rings = 10, sides = 32
        const ahead = vec(0, 0, 1).transformDirection(at), lay = (u, v) => {
          const p = vec(u * EYE.r * 1.06, v * EYE.r, 0.06).applyMatrix4(at)
          for (let k = 0; k < 12; k++) p.addScaledVector(ahead, -max(-0.02, head(abs(p.x), p.y, p.z)) * 0.9)
          return p.addScaledVector(ahead, 0.0035 + EYE.deep * sqrt(max(0, 1 - 0.96 * (u * u + v * v))) - EYE.deep * 0.2)
        }
        for (let r = 0; r <= rings; r++) for (let s = 0; s <= sides; s++) {
          const a = s / sides * PI * 2, t = sin(r / rings * PI / 2), u = t * cos(a), v = t * sin(a)
          const p = lay(u, v), i = u > 0 ? -0.02 : 0.02, j = v > 0 ? -0.02 : 0.02
          const across = lay(u + i, v).sub(p).multiplyScalar(i), along = lay(u, v + j).sub(p).multiplyScalar(j)
          m.corner(p, across.cross(along).normalize(), EYEBALL, side, u, v)
          if (r < rings && s < sides) { const o = first + r * (sides + 1) + s, w = sides + 1; m.e.push(o, o + w, o + 1, o + 1, o + w, o + w + 1) }
        }
      }
    }
  },
  nose: { all(m) { sew(m, both((x, y, z) => blend(limb(x, y, z, [0, 0.733, 0.262], [0.028, 0.735, 0.254], 0.019, 0.017), limb(x, y, z, [0, 0.733, 0.262], [0, 0.714, 0.262], 0.017, 0.013), 0.012)), [-0.06, 0.68, 0.22, 0.06, 0.77, 0.30], 'nose', { paint: GLOSSY, cell: 0.007 }) } },
  mouth: {
    grin(m) { for (const s of [-1, 1]) turned(m, [[0, -0.030], [0.005, -0.024], [0.0145, 0.008]], pot('light'), put(s * 0.036, 0.642, 0.250, 0.25), { sides: 10, round: true }) }
  },
  brows: Object.fromEntries(Object.entries({ soft: [0.905, 0.925, 0.012, 0.009], cross: [0.888, 0.945, 0.015, 0.011], worried: [0.940, 0.900, 0.012, 0.009], bushy: [0.905, 0.922, 0.024, 0.016] }).map(([name, [inner, outer, r, s]]) =>
    [name, m => sew(m, both(strands([[on(0.075, inner, 0.012), on(0.125, (inner + outer) / 2 + 0.012, 0.012), r, r], [on(0.125, (inner + outer) / 2 + 0.012, 0.012), on(0.172, outer - 0.006, 0.014), r, s]])), [-0.22, 0.85, 0.05, 0.22, 0.98, 0.26], 'hair', { cell: 0.009 })])),
  beard: {
    moustache(m) { sew(m, both(strands([[[0.012, 0.700, 0.262], [0.058, 0.682, 0.248], 0.016, 0.015], [[0.058, 0.682, 0.248], [0.108, 0.700, 0.205], 0.015, 0.008], [[0.108, 0.700, 0.205], [0.125, 0.725, 0.195], 0.008, 0.004]])), [-0.15, 0.65, 0.15, 0.15, 0.75, 0.30], 'hair', { cell: 0.0085, paint: STRANDS }) },
    goatee(m) { sew(m, both(strands([[[0.0, 0.612, 0.185], [0.0, 0.535, 0.215], 0.034, 0.010], [[0.024, 0.612, 0.180], [0.018, 0.555, 0.200], 0.024, 0.008]])), [-0.07, 0.50, 0.12, 0.07, 0.66, 0.27], 'hair', { cell: 0.0085, paint: STRANDS }) },
    beard(m) {
      const tufts = both(strands([[[0, 0.60, 0.17], [0, 0.515, 0.18], 0.05, 0.016], [[0.05, 0.615, 0.15], [0.055, 0.535, 0.155], 0.045, 0.014], [[0.105, 0.655, 0.105], [0.115, 0.575, 0.11], 0.045, 0.014], [[0.155, 0.705, 0.07], [0.165, 0.635, 0.07], 0.036, 0.012]], 0.02))
      sew(m, (x, y, z) => cut(blend(tufts(x, y, z), cut(head(x, y, z) - 0.014, max(y - 0.665 - 0.55 * max(0, abs(x) - 0.1), 0.03 - z)), 0.02), -(egg(x, y, z, 0, 0.66, 0.27, 0.05, 0.035, 0.05))), [-0.24, 0.48, 0, 0.24, 0.80, 0.30], 'hair', { cell: 0.0115, paint: STRANDS })
    }
  },
  // ---- Hair: strands, blended. Ears stand at x = 0.09 to 0.23. ----
  hair: {
    tuft: strands([[[0, 1.06, 0.05], [0.02, 1.135, 0.105], 0.036, 0.012], [[-0.03, 1.06, 0.045], [-0.055, 1.12, 0.10], 0.032, 0.010], [[0.03, 1.055, 0.03], [0.075, 1.115, 0.06], 0.030, 0.009], [[0, 1.06, 0.02], [-0.005, 1.15, 0.02], 0.034, 0.010]], 0.014),
    quiff: strands([[[-0.055, 1.045, 0.07], [0.02, 1.12, 0.125], 0.045, 0.050], [[0.02, 1.12, 0.125], [0.085, 1.135, 0.085], 0.050, 0.018], [[-0.03, 1.06, 0.0], [0.045, 1.115, 0.045], 0.050, 0.045], [[0, 1.05, -0.08], [0.03, 1.085, -0.03], 0.05, 0.04]], 0.02),
    mohawk: strands(Array.from({ length: 15 }, (_, i) => { const a = 0.80 - i * 0.215, y = 0.845 + 0.225 * cos(a), z = 0.205 * sin(a), l = 1.40 - 0.022 * abs(i - 5); return [[0, y, z], [0, 0.845 + 0.225 * cos(a - 0.12) * l, 0.205 * sin(a - 0.12) * l], 0.036, 0.013] }), 0.012),
    curls: strands(Array.from({ length: 58 }, (_, i) => {
      const y = 1 - i / 57 * 0.72, a = i * 2.39996, r = sqrt(1 - y * y), p = [0.245 * r * cos(a), 0.85 + 0.235 * y, 0.215 * r * sin(a)]
      return [p, [p[0] * 1.04, p[1] + 0.012, p[2] * 1.04], 0.043, 0.041]
    }).filter(([p]) => p[2] < 0.10 - max(0, 1.0 - p[1]) * 1.6), 0.008),
    long: (x, y, z) => {
      const X = abs(x), over = cut(skull(x, y, z) - 0.020, 0.985 - y - max(0, 0.02 - z) * 1.7 - 0.25 * max(0, X - 0.03))
      const falls = strands([[[0.205, 0.93, -0.03], [0.262, 0.74, -0.03], 0.050, 0.055], [[0.262, 0.74, -0.03], [0.250, 0.52, 0.02], 0.055, 0.018], [[0.17, 0.90, -0.12], [0.215, 0.66, -0.14], 0.065, 0.065], [[0.215, 0.66, -0.14], [0.200, 0.47, -0.13], 0.065, 0.020],
        [[0.07, 0.92, -0.17], [0.08, 0.66, -0.20], 0.07, 0.075], [[0.08, 0.66, -0.20], [0.075, 0.44, -0.20], 0.075, 0.022], [[0.03, 1.055, 0.10], [0.115, 0.985, 0.155], 0.026, 0.020], [[0.115, 0.985, 0.155], [0.215, 0.90, 0.085], 0.020, 0.024]], 0.02)
      return blend(over, falls(X, y, z), 0.02)
    },
    bun: (x, y, z) => blend(cut(skull(x, y, z) - 0.016, 1.0 - y - max(0, 0.05 - z) * 1.35), blend(egg(x, y, z, 0, 1.145, -0.045, 0.068, 0.062, 0.066), limb(x, y, z, [0, 1.05, -0.03], [0, 1.10, -0.04], 0.05, 0.035), 0.008), 0.008)
  },
  // ---- Clothes ----
  hat: {
    cap(m) {
      sew(m, (x, y, z) => blend(cut(skull(x, y, z) - 0.018, 0.952 - y - z * 0.05), cut(egg(x, y, z, 0, 0.952 - (z - 0.19) * 0.16 + x * x * -0.9, 0.225, 0.150, 0.013, 0.125), 0.15 - z), 0.008), [-0.27, 0.90, -0.24, 0.27, 1.12, 0.38], 'hat', { cell: 0.011 })
      ball(m, 0.016, pot('hat'), put(0, 1.102, 0), { sides: 12 })
      turned(m, [[0, 0.004], [0.030, 0.003], [0.034, 0]], pot('light'), put(0, 1.025, 0.166, PI / 2 - 0.62), { sides: 18 })
    },
    beanie(m) {
      const line = (y, z) => 0.952 - y - z * 0.16
      sew(m, (x, y, z) => blend(cut(egg(x, y, z, 0, 0.86, -0.01, 0.268, 0.262, 0.232), line(y, z)), cut(skull(x, y, z) - 0.034, max(line(y, z), -line(y, z) - 0.05)), 0.006), [-0.31, 0.88, -0.27, 0.31, 1.15, 0.27], 'hat', { paint: KNIT, cell: 0.0115 })
      ball(m, 0.048, pot('light'), put(0, 1.15, -0.01), { sides: 18 })
    },
    band(m) { sew(m, (x, y, z) => cut(skull(x, y, z) - 0.013, max(0.940 - y - z * 0.08, y + z * 0.08 - 0.995), 0.006), [-0.27, 0.90, -0.24, 0.27, 1.04, 0.24], 'hat', { paint: ZIGZAG, cell: 0.010 }) },
    straw(m) {
      const at = put(0, 0.985, 0, -0.06)
      turned(m, [[0.21, 0], [0.30, -0.004], [0.385, 0.012], [0.392, 0.018], [0.385, 0.024], [0.30, 0.010], [0.214, 0.014]], pot('straw'), at, { round: true, sides: 40 })
      turned(m, [[0.226, 0.0], [0.224, 0.05], [0.200, 0.115], [0.14, 0.142], [0, 0.146]], pot('straw'), at, { round: true, sides: 40 })
      turned(m, [[0.226, 0.008], [0.232, 0.012], [0.230, 0.044], [0.222, 0.05]], pot('hat'), at, { sides: 40 })
    },
    crown(m) {
      sew(m, (x, y, z) => { const r = hypot(x, z + 0.005), a = atan2(x, z) / PI * 3.5, t = abs(a - Math.floor(a) - 0.5) * 2; return cut(abs(r - 0.103 - (y - 1.06) * 0.22) - 0.0095, max(1.05 - y, (y - 1.105 - 0.055 * (1 - t)) * 0.6), 0.006) }, [-0.14, 1.03, -0.14, 0.14, 1.19, 0.14], 'brass', { paint: GLOSSY, cell: 0.0085 })
      for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2 ; ball(m, 0.0125, pot(k % 2 ? 'light' : 'hat'), put(0.121 * sin(a), 1.088, 0.121 * cos(a) - 0.005), { paint: GLOSSY, sides: 9 }) }
    },
    // It leans over one ear, like a painter's.
    beret(m) {
      const line = (x, y, z) => 0.992 - y - z * 0.14
      sew(m, (x, y, z) => { const h = y - 0.24 * x - 0.10 * z; return blend(cut(egg(x, h, z, 0.030, 1.060, -0.022, 0.222, 0.082, 0.200), 1.030 - h, 0.03), cut(skull(x, y, z) - 0.014, max(line(x, y, z), -0.055 - line(x, y, z))), 0.016) }, [-0.25, 0.94, -0.27, 0.30, 1.25, 0.23], 'hat', { cell: 0.0115 })
      tube(m, [vec(0.030, 1.140, -0.024), vec(0.026, 1.166, -0.024), vec(0.036, 1.184, -0.026)], 0.0105, pot('hat'))
    },
    // Nine daisies on a green string round the head.
    daisies(m, over = 0) {
      const many = 9, high = z => 0.985 + z * 0.16, ring = (a, out) => { const z = 0.19 * cos(a), y = high(z), r = sqrt(1 - ((y - 0.845) / 0.2375) ** 2), w = out + over * soft((0.17 - z) / 0.08); return vec((0.25 * r + w) * sin(a), y, (0.215 * r + w) * cos(a)) }
      tube(m, Array.from({ length: 49 }, (_, i) => ring(i / 48 * PI * 2, 0.008)), 0.0095, pot('stem'), undefined, { sides: 6 })
      for (let k = 0; k < many; k++) {
        const a = k / many * PI * 2, at = ring(a, 0.016), face = put(at.x, at.y, at.z, 0, a).multiply(put(0, 0, 0, -0.42))
        // A flat flower with eight petals: a wheel whose rim goes in and out.
        const first = m.corners, n = 48, petal = t => 0.034 + 0.0105 * cos(t * 8), name = k % 2 ? 'hat' : 'light'
        for (const [r, z, tilt] of [[0.2, 0.010, 0.1], [1, 0.006, 0.5], [0.96, -0.002, 2.6], [0.2, -0.003, 3.0]]) for (let i = 0; i <= n; i++) {
          const t = i / n * PI * 2, d = petal(t) * r
          m.corner(vec(d * cos(t), d * sin(t), z).applyMatrix4(face), vec(sin(tilt) * cos(t), sin(tilt) * sin(t), cos(tilt)).transformDirection(face), MATTE, POT[name], 0, r < 0.5 ? 0.3 : 0)
        }
        for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const o = first + j * (n + 1) + i, w = n + 1; m.e.push(o, o + w, o + 1, o + 1, o + w, o + w + 1) }
        turned(m, [[0.0145, 0.002], [0.0135, 0.010], [0.008, 0.0145], [0, 0.016]], pot('sash'), face.clone().multiply(put(0, 0, 0, PI / 2)), { round: true, sides: 10 })
      }
    },
    // Further out over hair, and over curls still more.
    daisiesOver(m) { PIECES.hat.daisies(m, 0.014) },
    daisiesCurls(m) { PIECES.hat.daisies(m, 0.040) },
    // Tall, a little tired at the tip, with stars on it.
    wizard(m) {
      const at = put(0, 0.992, 0, -0.06), knots = [[0, 1.00, -0.004], [0.004, 1.12, -0.018], [0.022, 1.235, -0.045], [0.068, 1.318, -0.075], [0.132, 1.338, -0.095]], r = [0.212, 0.140, 0.082, 0.042, 0.013]
      turned(m, [[0.20, 0], [0.28, -0.010], [0.352, 0.010], [0.360, 0.017], [0.352, 0.024], [0.28, 0.008], [0.208, 0.016]], pot('hat'), at, { round: true, sides: 40 })
      const tall = (x, y, z) => { let d = 9; for (let k = 0; k < 4; k++) d = blend(d, limb(x, y, z, knots[k], knots[k + 1], r[k], r[k + 1]), 0.02); return cut(d, 1.0 - y - z * 0.06) }
      sew(m, tall, [-0.25, 0.97, -0.25, 0.25, 1.38, 0.24], 'hat', { cell: 0.0125 })
      turned(m, [[0.214, 0.006], [0.218, 0.010], [0.196, 0.046], [0.190, 0.050]], pot('sash'), at, { sides: 40 })
      // A star is a flat fan of ten corners, every one laid on the cloth.
      for (const [a, y, size, roll] of [[0.42, 1.115, 0.044, 0.2], [-0.62, 1.175, 0.034, 0.5], [2.1, 1.12, 0.042, 0], [3.5, 1.165, 0.040, 0.4], [-1.75, 1.10, 0.036, 0.9]]) {
        const first = m.corners, face = put(0.3 * sin(a), y + 0.12, 0.3 * cos(a), 0, a).multiply(put(0, 0, 0, -0.5)).multiply(put(0, 0, 0, 0, 0, roll)), into = vec(0, 0, -1).transformDirection(face), out = into.clone().negate()
        const lay = (u, v) => { const p = vec(u, v, 0).applyMatrix4(face); for (let k = 0; k < 24; k++) p.addScaledVector(into, tall(p.x, p.y, p.z) * 0.9); return p.addScaledVector(out, 0.005) }
        m.corner(lay(0, 0), out, MATTE, POT.sash, 0, 0)
        for (let i = 0; i < 10; i++) { const t = i / 10 * 2 * PI, d = size * (i % 2 ? 0.46 : 1); m.corner(lay(d * sin(t), d * cos(t)), out, MATTE, POT.sash, 0, 0); m.e.push(first, first + 1 + (i + 1) % 10, first + 1 + i) }
      }
    }
  },
  glasses: {
    round(m) { rimmed(m, a => [0.093 * cos(a), 0.093 * sin(a)], 0.0085, pot('dark')) },
    hearts(m) { rimmed(m, a => [0.107 * sin(a) ** 3, 0.0068 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) + 0.012], 0.0115, pot('ruby'), 41) },
    shades(m) {
      const shell = (x, y, z) => abs(egg(x, y, z, 0, 0.80, 0.02, 0.292, 0.30, 0.215)) - 0.009
      sew(m, both((x, y, z) => cut(shell(x, y, z), max(y - 0.892, 0.722 - y + 0.055 * max(0, 1 - x / 0.075), 0.035 - z), 0.008)), [-0.32, 0.70, 0.02, 0.32, 0.92, 0.27], 'dark', { paint: VISOR, cell: 0.0105 })
      for (const s of [1, -1]) box(m, 0.012, 0.030, 0.11, 0.005, pot('dark'), put(s * 0.277, 0.828, 0.0, 0, s * -0.12))
    }
  },
  neck: {
    tag(m) {
      tube(m, Array.from({ length: 41 }, (_, i) => { const a = i / 40 * PI * 2; return vec(0.098 * sin(a), 0.572 - 0.012 * cos(a), 0.100 * cos(a)) }), 0.0145, pot('neck'))
      const at = put(0, 0.528, 0.128, PI / 2 - 0.2)
      turned(m, [[0, -0.005], [0.030, -0.005], [0.034, 0], [0.030, 0.005], [0, 0.005]], pot('brass'), at, { paint: GLOSSY, sides: 22 })
      // A paw on the tag.
      for (const [x, z, r] of [[0, 0.008, 0.011], [-0.014, -0.006, 0.0055], [0, -0.013, 0.0055], [0.014, -0.006, 0.0055]]) turned(m, [[r, 0.0052], [r * 0.9, 0.0068], [0, 0.007]], pot('dark'), at.clone().multiply(put(x, 0, z)), { paint: GLOSSY, sides: 10 })
    },
    scarf(m) {
      const ring = (x, y, z) => hypot(hypot(x, z) - 0.098, (y - 0.578 + z * 0.12) * 0.85) - 0.036
      const end = (x, y, z) => cut(egg(x, y, z, 0.062, 0.46, 0.125 + (0.5 - y) * 0.12, 0.044, 0.16, 0.024), 0.375 - y)
      sew(m, (x, y, z) => blend(ring(x, y, z), end(x, y, z), 0.012), [-0.16, 0.36, -0.17, 0.16, 0.65, 0.20], 'neck', { paint: KNIT, cell: 0.0105 })
    },
    bandana(m) {
      sew(m, both((x, y, z) => blend(cut(torso(x, y, z) - 0.024, max(y - 0.602, 0.445 - y + x * 1.15, 0.0 - z), 0.008), cut(torso(x, y, z) - 0.024, max(y - 0.604, 0.562 - y), 0.008), 0.008)), [-0.19, 0.42, -0.18, 0.19, 0.64, 0.20], 'neck', { cell: 0.0105 })
      sew(m, strands([[[0, 0.585, -0.115], [0.045, 0.535, -0.155], 0.020, 0.016], [[0, 0.585, -0.115], [-0.035, 0.525, -0.150], 0.020, 0.015]]), [-0.08, 0.49, -0.19, 0.08, 0.62, -0.07], 'neck', { cell: 0.0095 })
    },
    bow(m) {
      sew(m, both((x, y, z) => cut(torso(x, y, z) - 0.020, abs(y - 0.583 - z * 0.06) - 0.012, 0.006)), [-0.16, 0.54, -0.16, 0.16, 0.63, 0.18], 'neck', { cell: 0.0095 })
      // Two wings with a fold in each, and the knot that holds them.
      sew(m, both((x, y, z) => { const t = min(1, max(0, (x - 0.014) / 0.085)), h = 0.014 + 0.042 * t ** 0.7, w = z - 0.142 + x * x * 2.4; return cut(hypot(max(0, abs(y - 0.557) - h + 0.013), max(0, abs(w) - 0.006 - 0.010 * abs(sin((y - 0.557) * 50)) * t)) - 0.013, x - 0.102 + abs(y - 0.557) * 0.25, 0.012) }), [-0.13, 0.47, 0.07, 0.13, 0.64, 0.19], 'neck', { cell: 0.0088 })
      sew(m, cushion(0.557, 0.149, 0.042, 0.050, 0.040, 0.016), [-0.04, 0.51, 0.11, 0.04, 0.60, 0.19], 'neck', { cell: 0.0088 })
    }
  },
  top: {
    tee(m) { sew(m, CLOTH.tee, ROOMY, 'top', { hollow: skin }) },
    stripes(m) { sew(m, CLOTH.stripes, ROOMY, 'top', { paint: STRIPED, hollow: skin }) },
    hoodie(m) {
      const base = CLOTH.hoodie, hood = (x, y, z) => egg(x, y, z, 0, 0.592 - z * 0.12, -0.075, 0.135, 0.050, 0.092)
      sew(m, (x, y, z) => blend(blend(base(x, y, z), cut(hood(x, y, z), -skull(x, y, z) + 0.004), 0.02), cut(torso(abs(x), y, z) - 0.034, max(0.335 - y, y - 0.425, abs(x) * 1.1 + (y - 0.425) * 0.55 - 0.095, -z)), 0.004), [-0.36, 0.26, -0.24, 0.36, 0.68, 0.24], 'top', { hollow: skin })
      for (const s of [1, -1]) tube(m, [vec(s * 0.036, 0.575, 0.110), vec(s * 0.040, 0.545, 0.136), vec(s * 0.039, 0.505, 0.147)], (i, last) => i === last ? 0.008 : 0.0052, pot('light'))
    },
    vest(m) {
      sew(m, both((x, y, z) => cut(torso(x, y, z) - 0.020 - 0.016 * sqrt(abs(sin((y - 0.30) * PI / 0.058))) + 0.012 * max(0, 1 - x / 0.008) * (z > 0 ? 1 : 0), max(0.306 - y, y - 0.606), 0.016)), ROOMY, 'top', { cell: 0.0105, hollow: skin })
      tube(m, [0, 1, 2, 3, 4, 5].map(i => { const y = 0.335 + i * 0.048; return vec(0, y, 0.030 + (y < 0.37 ? 0.142 : 0.142 - (y - 0.37) * 0.24)) }), 0.0048, pot('brass'), undefined, { paint: GLOSSY })
    },
    // Thick wool with a roll neck, cuffs and a hem.
    jumper(m) {
      const base = CLOTH.jumper, hem = both((x, y, z) => cut(torso(x, y, z) - 0.027, max(0.290 - y, y - 0.328), 0.01)), cuffs = both((x, y, z) => cut(arm(x, y, z) - 0.026, max(toWrist(x, y), -toWrist(x, y) - 0.032), 0.01))
      sew(m, (x, y, z) => min(base(x, y, z), cuffs(x, y, z)), ROOMY, 'top', { paint: NORDIC, hollow: skin })
      sew(m, hem, [-0.22, 0.27, -0.2, 0.22, 0.35, 0.22], 'top', { paint: KNIT, cell: 0.0115 })
      sew(m, (x, y, z) => hypot((hypot(x, z - 0.004) - 0.094) * 0.9, max(0, abs(y - 0.590 + z * 0.10) - 0.016)) - 0.021, [-0.14, 0.53, -0.14, 0.14, 0.66, 0.15], 'top', { paint: KNIT, cell: 0.0110 })
    },
    // Short sleeves, an open collar and flowers all over.
    flowery(m) {
      sew(m, CLOTH.flowery, ROOMY, 'top', { paint: FLOWERY, hollow: skin })
      // The collar lies on the shoulders and ends in two points in front.
      sew(m, both((x, y, z) => cut(torso(x, y, z) - 0.027, max(y - 0.604 - z * 0.10, 0.566 - y - max(0, z - 0.03) * 0.36 + max(0, 0.042 - x) * (z > 0 ? 1.5 : 0)), 0.008)), [-0.17, 0.48, -0.16, 0.17, 0.66, 0.18], 'top', { cell: 0.0100 })
      for (const y of [0.50, 0.445, 0.39, 0.335]) turned(m, [[0.0085, 0], [0.0085, 0.004], [0, 0.0055]], pot('light'), put(0, y, 0.029 + (y < 0.37 ? 0.142 : 0.142 - (y - 0.37) * 0.24) - 0.006, PI / 2 - 0.1), { sides: 10 })
    }
  },
  bottom: {
    shorts(m) { sew(m, CLOTH.shorts, ROOMY, 'bottom', { hollow: skin }) },
    trousers(m) { sew(m, CLOTH.trousers, ROOMY, 'bottom', { hollow: skin }) },
    // Cloth all round, so that it can lift like a bell, over small shorts.
    skirt(m) { sew(m, (x, y, z) => { const a = atan2(x, z), r = 0.148 + (0.36 - y) * 0.62, d = (hypot(x, z - 0.01) - r - 0.006 * sin(a * 14) * (0.4 - y) * 6) * 0.8; return cut(max(d, -0.018 - d), max(0.185 - y, y - 0.352), 0.006) }, [-0.32, 0.16, -0.32, 0.32, 0.38, 0.32], 'bottom', { cell: 0.0098 }); m.loose = m.corners; sew(m, CLOTH.skirt, ROOMY, 'bottom') }
  },
  // Not a choice of looks: it is on while the player carries it. The same as `backpack` in gear.js.
  pack: {
    pack(m, over = 0.024) {
      const box = cushion, room = [-0.17, 0.38, -0.31, 0.17, 0.76, -0.08]
      sew(m, box(0.545, -0.180, 0.25, 0.26, 0.13, 0.045), room, 'pack')
      sew(m, box(0.647, -0.184, 0.262, 0.115, 0.146, 0.045), room, 'flap')
      sew(m, box(0.490, -0.248, 0.17, 0.105, 0.06, 0.026), room, 'flap', { cell: 0.0105 })
      sew(m, box(0.529, -0.249, 0.176, 0.036, 0.066, 0.016), room, 'pack', { cell: 0.009 })
      sew(m, straps(over), STRAPS, 'leather', { cell: 0.0095 })
      const roll = put(0, 0.730, -0.184, 0, 0, PI / 2)
      turned(m, [[0, -0.145], [0.030, -0.145], [0.043, -0.138], [0.043, 0.138], [0.030, 0.145], [0, 0.145]], pot('straw'), roll)
      for (const s of [-1, 1]) {
        turned(m, [[0.046, -0.011], [0.046, 0.011]], pot('leather'), put(s * 0.075, 0.730, -0.184, 0, 0, PI / 2))
        tube(m, [vec(s * 0.062, 0.675, -0.259), vec(s * 0.062, 0.62, -0.262), vec(s * 0.062, 0.545, -0.288)], 0.009, pot('leather'))
        ball(m, 0.014, pot('brass'), put(s * 0.062, 0.550, -0.290), { paint: GLOSSY })
      }
    },
    over(m) { PIECES.pack.pack(m, 0.041) },
    // Slim and high, with a yellow flap and a red ring to pull; the same as `parachute` in gear.js.
    chute(m, over = 0.024) {
      const box = cushion, room = [-0.17, 0.36, -0.31, 0.17, 0.76, -0.08]
      sew(m, box(0.550, -0.172, 0.23, 0.31, 0.105, 0.040), room, 'chute')
      sew(m, box(0.628, -0.178, 0.238, 0.085, 0.116, 0.036), room, 'sash', { cell: 0.0105 })
      sew(m, box(0.470, -0.178, 0.238, 0.075, 0.116, 0.034), room, 'sash', { cell: 0.0105 })
      sew(m, both((x, y, z) => {
        const front = max(abs(x - 0.064 - max(0, 0.6 - y) * 0.12) - 0.018, 0.40 - y, min(0.012 - z, 0.605 - y))
        const side = max(abs(y - 0.446) - 0.016, 0.078 - x, z - 0.10), chest = max(abs(y - 0.505) - 0.012, x - 0.09, 0.02 - z)
        return cut(torso(x, y, z) - over, max(min(front, side, chest), -0.13 - z), 0.006)
      }), [-0.22, 0.36, -0.2, 0.22, 0.76, 0.24], 'dark', { cell: 0.0095 })
      for (const s of [-1, 1]) tube(m, [vec(s * 0.078, 0.700, -0.215), vec(s * 0.082, 0.63, -0.240), vec(s * 0.082, 0.47, -0.240), vec(s * 0.078, 0.405, -0.210)], 0.010, pot('dark'))
      // The ring hangs on the strap by the left paw.
      const at = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 2 * PI; return vec(0.092 + 0.024 * sin(a), 0.530 + 0.024 * cos(a), 0.158 + over + 0.006 * sin(a)) })
      tube(m, at, 0.0065, pot('hat'))
    },
    chuteOver(m) { PIECES.pack.chute(m, 0.041) }
  },
  shoes: {
    boots(m) {
      sew(m, both((x, y, z) => cut(CLOTH.boots(x, y, z), max(0.018 - y, 0.012 - x))), [-0.20, -0.01, -0.12, 0.20, 0.17, 0.19], 'shoes', { cell: 0.0115 })
      // Two soles, not one plank: each stays on its own side.
      sew(m, both((x, y, z) => cut(foot(x, 0.042, z) - 0.020, max(y - 0.026, 0.001 - y, 0.012 - x), 0.006)), [-0.20, -0.02, -0.12, 0.20, 0.05, 0.20], 'light', { cell: 0.0105 })
    },
    sneakers(m) {
      sew(m, both((x, y, z) => cut(CLOTH.sneakers(x, y, z), max(0.022 - y, 0.012 - x))), [-0.20, -0.01, -0.12, 0.20, 0.13, 0.19], 'shoes', { cell: 0.0110 })
      // The sole comes up a little in front and the toes have a cap; four laces lie across.
      sew(m, both((x, y, z) => min(cut(foot(x, 0.042, z) - 0.021, max(y - 0.030 - max(0, z - 0.06) * 0.14, 0.001 - y, 0.012 - x), 0.006), cut(foot(x, y, z) - 0.0185, max(0.112 - z + (x - 0.09) ** 2 * 6, 0.01 - y, 0.012 - x), 0.006))), [-0.20, -0.02, -0.12, 0.20, 0.11, 0.20], 'light', { cell: 0.0100 })
      sew(m, both((x, y, z) => cut(blend(leg(x, y, z) - 0.015, foot(x, y, z) - 0.014, 0.03) - 0.006, max(abs(((z - 0.046) / 0.018 % 1 + 1) % 1 - 0.5) * 0.018 - 0.0042, 0.046 - z, z - 0.100, abs(x - 0.089) - 0.030, 0.05 - y), 0.003)), [-0.14, 0.04, 0.03, 0.14, 0.13, 0.13], 'light', { cell: 0.0075 })
    },
    // Two rabbits who never complain.
    slippers(m) {
      sew(m, both((x, y, z) => cut(CLOTH.slippers(x, y, z), max(0.010 - y, 0.012 - x))), [-0.20, -0.01, -0.12, 0.20, 0.13, 0.20], 'shoes', { cell: 0.0115 })
      const long = (x, y, z, o) => { const s = abs(x - 0.089); return egg(s - 0.027 - (y - 0.09) * 0.42, y, z + (y - 0.09) * 0.30, 0, 0.134 - o, 0.092 + o * 1.5, 0.0225 - o * 1.3, 0.056 - o * 1.6, 0.0125) }
      sew(m, both((x, y, z) => long(x, y, z, 0)), [-0.19, 0.06, 0.02, 0.19, 0.21, 0.14], 'shoes', { cell: 0.0086 })
      sew(m, both((x, y, z) => long(x, y, z, 0.0062)), [-0.19, 0.06, 0.02, 0.19, 0.21, 0.14], 'light', { cell: 0.0076 })
      for (const s of [1, -1]) {
        for (const k of [-1, 1]) ball(m, 0.0098, pot('dark'), put(s * 0.090 + k * 0.022, 0.066, 0.146), { paint: GLOSSY, sides: 8 })
        ball(m, 0.0090, pot('light'), put(s * 0.090, 0.053, 0.161), { paint: GLOSSY, sides: 8 })
        ball(m, 0.021, pot('light'), put(s * 0.090, 0.056, -0.062), { sides: 10 })
      }
    }
  },
  // What hangs on the back, unless the player carries a pack there. `Over` lies on thick clothes.
  back: {
    cape(m, over = 0) {
      // Round the neck from one collarbone to the other, over the shoulders, then down behind the arms.
      const at = (u, v) => {
        const t = soft(v / 0.45), a = (u * 2 - 1) * (2.05 - 1.02 * t - 0.10 * v), y = 0.604 - 0.335 * v - 0.030 * soft(1 - v / 0.25) * abs(u * 2 - 1) ** 2, fold = 0.011 * v * cos(a * 10), r = 0.104 + over * (1 - 0.5 * v) + 0.034 * soft(v / 0.2) + 0.028 * v + fold
        return vec(sin(a) * (r + 0.040 * t), y, -cos(a) * (r + 0.062 * v))
      }
      sheet(m, at, 40, 14, 0.010, 'back')
      tube(m, Array.from({ length: 25 }, (_, i) => at(i / 24, 0).add(vec(0, 0.003, 0))), 0.0125, pot('back'), undefined, { sides: 7 })
      const [a, b] = [at(0, 0), at(1, 0)]
      tube(m, [a, vec(a.x * 0.5, 0.560, 0.116 + over), vec(0, 0.552, 0.124 + over), vec(b.x * 0.5, 0.560, 0.116 + over), b], 0.0055, pot('brass'), undefined, { paint: GLOSSY })
      for (const p of [a, b]) ball(m, 0.0175, pot('brass'), put(p.x, p.y, p.z + 0.006), { paint: GLOSSY, sides: 14 })
    },
    capeOver(m) { PIECES.back.cape(m, 0.019) },
    satchel(m, over = 0.024) {
      const room = [-0.16, 0.36, -0.28, 0.16, 0.66, -0.06]
      sew(m, cushion(0.500, -0.168, 0.190, 0.200, 0.100, 0.040), room, 'back')
      // A flap with a round lip and a pocket. A bedroll is for bigger bags.
      sew(m, (x, y, z) => cut(cushion(0.515, -0.172, 0.200, 0.190, 0.112, 0.044)(x, y, z), max(0.512 - y + 1.6 * x * x, z + 0.118 - (y - 0.57) * 2), 0.008), room, 'leather', { cell: 0.0105 })
      sew(m, cushion(0.448, -0.222, 0.115, 0.070, 0.034, 0.016), room, 'back', { cell: 0.0100 })
      sew(m, straps(over), STRAPS, 'leather', { cell: 0.0095 })
      tube(m, [-1, -0.6, 0, 0.6, 1].map(t => vec(t * 0.030, 0.606 + 0.024 * (1 - t * t), -0.160)), 0.0075, pot('leather'))
      ball(m, 0.0145, pot('brass'), put(0, 0.518, -0.231), { paint: GLOSSY, sides: 12 })
    },
    satchelOver(m) { PIECES.back.satchel(m, 0.041) },
    // Small ones, for show. Every feather is a limb pressed flat.
    wings(m, over = 0) {
      const root = [0.030, 0.500], rows = [[[[0.10, 0.590], [0.300, 0.655]], [[0.105, 0.580], [0.312, 0.590]], [[0.10, 0.565], [0.300, 0.528]], [[0.090, 0.548], [0.268, 0.474]], [[0.075, 0.530], [0.222, 0.434]], [[0.055, 0.512], [0.168, 0.412]]], [[[0.09, 0.590], [0.215, 0.628]], [[0.09, 0.575], [0.218, 0.572]], [[0.08, 0.555], [0.196, 0.518]], [[0.06, 0.535], [0.155, 0.474]]]]
      const flat = (x, y, a, b, r, s) => limb(x, y, 0, [...a, 0], [...b, 0], r, s), sweep = x => -0.122 - over - x * 0.30
      const wing = both((x, y, z) => {
        const w = z - sweep(x)
        let d = 9
        for (const [a, b] of rows[0]) d = blend(d, hypot(max(0, flat(x, y, a, b, 0.016, 0.020) + 0.006), w) - 0.0105, 0.004)
        for (const [a, b] of rows[1]) d = blend(d, hypot(max(0, flat(x, y, a, b, 0.014, 0.019) + 0.007), w + 0.012) - 0.0115, 0.004)
        return blend(d, limb(x, y, z, [root[0], root[1], sweep(root[0])], [0.105, 0.590, sweep(0.105) - 0.006], 0.019, 0.024), 0.012)
      })
      sew(m, wing, [-0.35, 0.37, -0.27, 0.35, 0.70, -0.09], 'back', { cell: 0.0095 })
    },
    wingsOver(m) { PIECES.back.wings(m, 0.019) }
  }
}
// The special pieces stand in a file of their own. Some hang and swing like one of the others.
for (const [part, list] of Object.entries(finery({ sew, sheet, both, cushion, soft, pot, skin, ROOMY, CLOTH, toWrist }))) Object.assign(PIECES[part], list)
const LIKE = { medal: 'tag', royal: 'cape', dragon: 'wings' }, kind = name => { name = name.replace(/Over$/, ''); return LIKE[name] ?? name }
// What the back of a dog has to carry, as its moves know it: '', 'cape', 'satchel' or 'wings'.
export const bears = look => look.back === 'none' ? '' : kind(look.back)
// Hats that sit over the hair hide what would come through them. Under a helmet no hair is seen at all.
const COVERS = { cap: 0.955, beanie: 0.955, straw: 0.985, beret: 0.995, wizard: 0.985, astronaut: 0.3, pilot: 0.3 }
// What rides on one bone alone; everything else follows the skin under it.
const RIDES = { eyes: 'head', nose: 'head', mouth: 'head', brows: 'head', beard: 'head', hair: 'head', hat: 'head', glasses: 'head' }
// Give a share of a point to one more bone.
const lend = (list, bone, t) => t <= 0 ? list : t >= 1 ? [[BONE[bone], 1]] : [...list.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([b, w], _, l) => [b, w * (1 - t) / l.reduce((s, e) => s + e[1], 0)]), [BONE[bone], t]]
// Cloth moves exactly like the skin beneath it, so the two never part. What hangs has a
// bone of its own that swings.
function worn(part, name, x, y, z, paint, loose) {
  if (loose) {
    // Held at the waist; each side has the flap it faces. At a corner both pull in full, less
    // what the hips hold back, so it opens as a circle and not as a kite.
    const t = soft((0.352 - y) / 0.05), r = hypot(x, z - 0.01) || 1, a = t * abs(x) / r, b = t * abs(z - 0.01) / r
    return [[BONE.hips, 1 - a - b], [x > 0 ? BONE.hemL : BONE.hemR, a], [z > 0.01 ? BONE.hemF : BONE.hemB, b]]
  }
  if (kind(name) === 'tag') return [[paint === GLOSSY ? BONE.bib : BONE.chest, 1]]
  if (part === 'back') {
    if (kind(name) === 'wings') return lend([[BONE.chest, 1]], x > 0 ? 'wingL' : 'wingR', soft((abs(x) - 0.03) / 0.03))
    if (kind(name) === 'cape') return lend([[BONE.chest, 1]], 'knot', soft((0.575 - y) / 0.22) * soft((0.02 - z) / 0.05))
  }
  const skinned = carriers(...beneath(x, y, z), true)
  if (part === 'pack' || part === 'back') return lend(skinned, 'chest', soft((-0.03 - z) / 0.04))
  if (name === 'scarf') return lend(skinned, 'bib', z > 0.06 ? soft((0.56 - y) / 0.05) : 0)
  if (name === 'bandana') return lend(skinned, 'knot', z < -0.08 ? soft((0.575 - y) / 0.03) : 0)
  return skinned
}
// How deep each corner of the bare skin lies under a piece of clothing, 0 to 1.
const hidden = new Map()
function covers(name) {
  if (!CLOTH[name]) return null
  if (!hidden.has(name)) {
    const { n, v } = piece('body', 'skin'), f = CLOTH[name]
    hidden.set(name, Float32Array.from({ length: n }, (_, i) => min(1, max(0, -f(v[i * 10], v[i * 10 + 1], v[i * 10 + 2]) / 0.012))))
  }
  return hidden.get(name)
}

// Each piece is made once and kept: corners of 10 numbers, their triangles and their bones.
const made = new Map(), slim = (e, n) => new (n < 65536 ? Uint16Array : Uint32Array)(e)
// A thread of its own that sews ahead, see tailor.js, and what it was asked for and has not brought yet.
let tailor = null
const asked = new Set()
export function hire() {
  if (typeof document !== 'object' || typeof Worker !== 'function') return
  try {
    tailor = new Worker(new URL('./tailor.js', import.meta.url), { type: 'module' })
    tailor.onmessage = ({ data: { key, name, out, under } }) => { asked.delete(key); if (!made.has(key)) made.set(key, out); if (under && !hidden.has(name)) hidden.set(name, under) }
    tailor.onerror = () => { tailor = null; asked.clear() }          // then everything is sewn here
  } catch { tailor = null }
}
// What the tailor does with an order.
export function order(part, name, hat) {
  const out = piece(part, name, hat)
  return { key: keyOf(part, name, hat), name, out, under: covers(name) }
}
const keyOf = (part, name, hat) => part + name + (part === 'hair' ? COVERS[hat] ?? '' : '')
function piece(part, name, hat) {
  const lid = part === 'hair' ? COVERS[hat] : undefined, key = keyOf(part, name, hat)
  if (made.has(key)) return made.get(key)
  const mesh = new Piece(), draw = PIECES[part][name]
  if (part === 'hair') sew(mesh, lid ? (x, y, z) => cut(draw(x, y, z), y - lid - 0.012) : draw, [-0.36, 0.42, -0.34, 0.36, 1.30, 0.26], 'hair', { paint: STRANDS, cell: 0.0125 })
  else draw(mesh)
  const n = mesh.corners, ride = RIDES[part]
  const out = { n, v: new Float32Array(mesh.v), e: slim(mesh.e, n), bones: new Uint8Array(n * 4), share: new Float32Array(n * 4) }
  for (let i = 0; i < n; i++) {
    const o = i * 10, x = mesh.v[o], y = mesh.v[o + 1], z = mesh.v[o + 2], c = ride ? [[BONE[ride], 1]] : part === 'body' ? carriers(x, y, z) : worn(part, name, x, y, z, mesh.v[o + 6], i < mesh.loose)
    c.forEach(([b, w], k) => { out.bones[i * 4 + k] = b; out.share[i * 4 + k] = w })
  }
  made.set(key, out)
  covers(name)
  return out
}

// The same piece with fewer corners, for dogs further off: those of one small cell become one.
// Never across two bones, two paints or the two sides of something thin.
const thinned = new Map()
function plainer(part, name, hat, cell) {
  const key = keyOf(part, name, hat) + cell
  if (thinned.has(key)) return thinned.get(key)
  const full = piece(part, name, hat), e = []
  const { v, bones } = full, seat = new Uint32Array(full.n), cells = new Map(), pick = [], sum = [], many = []
  for (let i = 0; i < full.n; i++) {
    const o = i * 10, kind = v[o + 6], c = kind === EYEBALL ? cell * 0.4 : cell, q = [0, 1, 2].map(a => Math.round(v[o + a] / c) + 128)
    const id = (((q[0] * 512 + q[1]) * 512 + q[2]) * 32 + bones[i * 4]) * 1024 + ((v[o + 5] > 0 ? 1 : 0) * 16 + kind) * 32 + v[o + 7]
    let k = cells.get(id)
    if (k === undefined) { cells.set(id, k = pick.length); pick.push(i); many.push(0); for (let a = 0; a < 10; a++) sum.push(0) }
    seat[i] = k; many[k]++
    for (let a = 0; a < 10; a++) sum[k * 10 + a] += v[o + a]
  }
  const out = { n: pick.length, v: new Float32Array(sum.length), bones: new Uint8Array(pick.length * 4), share: new Float32Array(pick.length * 4), ...part === 'body' && { pick: slim(pick, full.n) } }
  pick.forEach((i, k) => {
    const o = k * 10
    for (let a = 0; a < 10; a++) out.v[o + a] = a === 6 || a === 7 ? v[i * 10 + a] : sum[o + a] / many[k]
    const l = hypot(out.v[o + 3], out.v[o + 4], out.v[o + 5]) > 0.05, from = l ? out.v : v, at = l ? o : i * 10, d = hypot(from[at + 3], from[at + 4], from[at + 5])
    for (let a = 3; a < 6; a++) out.v[o + a] = from[at + a] / d
    out.bones.set(bones.subarray(i * 4, i * 4 + 4), k * 4); out.share.set(full.share.subarray(i * 4, i * 4 + 4), k * 4)
  })
  for (let c = 0; c < full.e.length; c += 3) { const a = seat[full.e[c]], b = seat[full.e[c + 1]], d = seat[full.e[c + 2]]; if (a !== b && b !== d && a !== d) e.push(a, b, d) }
  out.e = slim(e, out.n)
  thinned.set(key, out)
  return out
}

// What is worn on the back needs more room over these.
const THICK = ['hoodie', 'vest', 'jumper', 'parade']
// The whole dog of a look as one mesh, already as fat or thin as it should be.
function outfit(look) {
  const wear = [['body', 'skin'], ['eyes', 'all'], ['nose', 'all']]
  for (const part of ['mouth', 'brows', 'beard', 'hair', 'hat', 'glasses', 'neck', 'top', 'bottom', 'shoes']) if (PIECES[part][look[part]]) wear.push([part, look[part]])
  const thick = THICK.includes(look.top), flowers = wear.find(([, name]) => name === 'daisies')
  if (flowers && PIECES.hair[look.hair]) flowers[1] += look.hair === 'curls' ? 'Curls' : 'Over'
  const medal = thick && wear.find(([, name]) => name === 'medal')
  if (medal) medal[1] += 'Over'
  if (look.pack) { wear.push(['pack', look.pack === 'chute' ? thick ? 'chuteOver' : 'chute' : thick ? 'over' : 'pack']) }
  else if (PIECES.back[look.back]) wear.push(['back', look.back + (thick ? 'Over' : '')])
  return wear
}
// Makes one missing piece of a look at a time, or has them all made, so that nobody waits. True when all are there.
export function sewn(look) {
  const missing = outfit(look).filter(([part, name]) => !made.has(keyOf(part, name, look.hat)))
  if (tailor) for (const [part, name] of missing) { const key = keyOf(part, name, look.hat); if (!asked.has(key)) { asked.add(key); tailor.postMessage([part, name, look.hat]) } }
  else if (missing.length) piece(...missing[0], look.hat)
  return !missing.length
}
export function dress(look, cell) { let step; const work = dressing(look, cell); do step = work.next(); while (!step.done); return step.value }
// The same bit by bit, so that a frame need not wait for it. `cell`, in metres, asks for a plainer one.
export function* dressing(look, cell = 0) {
  const wear = outfit(look), all = []
  for (const [part, name] of wear) { all.push(cell ? plainer(part, name, look.hat, cell) : piece(part, name, look.hat)); yield }
  const n = all.reduce((s, p) => s + p.n, 0), m = all.reduce((s, p) => s + p.e.length, 0)
  const out = { position: new Float32Array(n * 3), rest: new Float32Array(n * 3), normal: new Float32Array(n * 3), info: new Float32Array(n * 4), bones: new Uint8Array(n * 4), share: new Float32Array(n * 4), index: new Uint32Array(m), pieces: wear.map(([p, k]) => p + ':' + k) }
  const at = vec(0, 0, 0), a = vec(0, 0, 0), b = vec(0, 0, 0), tmp = vec(0, 0, 0), e = 0.002, load = ['pack', 'back'].includes(wear.at(-1)[0]) && all.at(-1), cape = kind(wear.at(-1)[1]) === 'cape'
  let o = 0, t = 0
  // Skin well under the clothes is left out, and drawn in a little towards their hems, so it
  // cannot come through.
  const over = wear.map(([, name]) => covers(name)).filter(Boolean), deep = new Float32Array(all[0].n)
  for (const c of over) for (let i = 0; i < deep.length; i++) deep[i] = max(deep[i], c[all[0].pick?.[i] ?? i])
  // A bag keeps its shape on a round back: only its straps swell, it moves out as one.
  const back = swell(0, 0.5, -0.14, look.weight, [[BONE.chest, 1]], vec(0, 0, 0)).z + 0.14
  // A badge on a chain stays round on a round chest: it moves out as one.
  const badges = wear.map(([, name]) => { const c = { tag: [0.528, 0.128], medal: [0.446, 0.163] }[name.replace('Over', '')]; return c && swell(0, ...c, look.weight, BACKED, vec(0, 0, 0)).sub(vec(0, ...c)) })
  const move = (x, y, z, carry, to, stiff, badge) => {
    if (badge) return to.set(x, y, z).add(badge)
    swell(x, y, z, look.weight, carry, to)
    const part = stiff ? min(1, max(0, (-0.09 - z) / 0.03)) : 0
    // A cape lies on the whole back: at each height it is as far out as that is, and no wider than the arms leave room.
    if (part && cape) { const s = swell(x, y, -0.12, look.weight, BACKED, tmp).z + 0.12; return to.lerp(tmp.set(x + (tmp.x - x) * 0.5, y, z + s), part) }
    return part ? to.lerp(tmp.set(x, y, z + back), part) : to
  }
  for (const [which, p] of all.entries()) {
    const stiff = p === load, bare = p === all[0], hung = badges[which]
    for (let i = 0; i < p.n; i++, o++) {
      if (i % 1000 === 999) yield
      const v = p.v, k = i * 10, nx = v[k + 3], ny = v[k + 4], nz = v[k + 5], d = bare ? deep[i] * 0.012 : 0, x = v[k] - nx * d, y = v[k + 1] - ny * d, z = v[k + 2] - nz * d
      const carry = []
      for (let c = 0; c < 4; c++) if (p.share[i * 4 + c]) carry.push([p.bones[i * 4 + c], p.share[i * 4 + c]])
      const badge = hung && v[k + 6] === GLOSSY ? hung : null
      move(x, y, z, carry, at, stiff, badge).toArray(out.position, o * 3)
      out.rest.set([v[k], v[k + 1], v[k + 2]], o * 3)
      // Two short steps along the skin show how it tilts once it swells.
      const l = abs(ny) < 0.8 ? hypot(nx, nz) : hypot(ny, nz), ux = abs(ny) < 0.8 ? -nz / l : 0, uy = abs(ny) < 0.8 ? 0 : nz / l, uz = abs(ny) < 0.8 ? nx / l : -ny / l
      const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux
      move(x + ux * e, y + uy * e, z + uz * e, carry, a, stiff, badge).sub(at)
      move(x + wx * e, y + wy * e, z + wz * e, carry, b, stiff, badge).sub(at)
      a.cross(b).normalize()
      if (a.x * nx + a.y * ny + a.z * nz < 0) a.negate()
      a.toArray(out.normal, o * 3)
      out.info.set(v.subarray(k + 6, k + 10), o * 4)
    }
    const first = o - p.n
    out.bones.set(p.bones, first * 4); out.share.set(p.share, first * 4)
    for (let c = 0; c < p.e.length; c += 3) {
      const [a, b, d] = [p.e[c], p.e[c + 1], p.e[c + 2]]
      if (bare && min(deep[a], deep[b], deep[d]) > 0.95) continue
      out.index[t++] = first + a; out.index[t++] = first + b; out.index[t++] = first + d
    }
  }
  out.index = out.index.slice(0, t); out.deep = deep
  return out
}
// Carve what goes on the back ahead of time, so putting it on does not make the game stutter.
export function* warm() { for (const name of Object.keys(PIECES.pack)) { yield name; piece('pack', name) } }
// The words a look may use for each part that has a shape of its own.
export const shapeless = Object.entries(CHOICES).flatMap(([key, c]) => PIECES[key] && c.options ? Object.keys(c.options).filter(k => k !== 'none' && !PIECES[key][k]).map(k => key + ':' + k) : [])
