import { Vector3 } from '../../vendor/three.core.js'
import { GLOSSY, MATTE, ball, box, put, tube, turned } from './gear.js'
import { EAR, EYE, arm, beneath, blend, carriers, carve, cut, egg, foot, hand, head, leg, limb, skin, skull, snout, swell, torso, BONE } from './huahua.js'
import { CHOICES, POT } from './looks.js'

// Everything the Huahua can wear, hair and faces included. A piece is a function that draws
// itself on a mesh, either with the kit in gear.js or as a formula with `sew`. Its place in
// its list is the word used in looks.js. Metres, on the standing dog: feet at 0, the head's
// middle at 0.845, top of the skull 1.08, looking along +z.
const { sin, cos, abs, max, min, sqrt, hypot, PI, atan2 } = Math
const vec = (x, y, z) => new Vector3(x, y, z)
export const SKIN = 0, EYEBALL = 1, STRIPED = 2, KNIT = 3, ZIGZAG = 4, STRANDS = 5, VISOR = 6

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

const body = both((x, y, z) => blend(torso(x, y, z), leg(x, y, z), 0.045))
const sleeve = (x, y, z, long) => cut(arm(x, y, z), (x - 0.088) * 0.738 - (y - 0.54) * 0.674 - long)
const ROOMY = [-0.36, 0.0, -0.24, 0.36, 0.66, 0.24]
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
  boots: both((x, y, z) => cut(blend(leg(x, y, z) - 0.017, foot(x, y, z) - 0.013, 0.03), y - 0.135))
}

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
    }
  },
  glasses: {
    round(m) {
      for (const s of [1, -1]) {
        const at = put(EYE.at[0] * s, EYE.at[1], EYE.at[2] + 0.035, 0, EYE.turn * s)
        tube(m, Array.from({ length: 33 }, (_, i) => vec(0.093 * cos(i / 32 * PI * 2), 0.093 * sin(i / 32 * PI * 2), 0)), 0.0085, pot('dark'), at, { paint: GLOSSY })
        tube(m, [vec(s * 0.238, 0.82, 0.132), vec(s * 0.262, 0.83, 0.06), vec(s * 0.258, 0.84, -0.03)], 0.0075, pot('dark'))
      }
      tube(m, [-1, -0.5, 0, 0.5, 1].map(t => vec(t * 0.070, 0.817 + 0.012 * (1 - t * t), 0.203 + 0.02 * (1 - t * t))), 0.0085, pot('dark'), undefined, { paint: GLOSSY })
    },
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
      for (const [x, z, r] of [[0, 0.008, 0.011], [-0.014, -0.006, 0.0055], [0, -0.013, 0.0055], [0.014, -0.006, 0.0055]]) turned(m, [[r, 0.0052], [r * 0.9, 0.0068], [0, 0.007]], pot('dark'), at.clone().multiply(put(x, 0, z)), { sides: 10 })
    },
    scarf(m) {
      const ring = (x, y, z) => hypot(hypot(x, z) - 0.098, (y - 0.578 + z * 0.12) * 0.85) - 0.036
      const end = (x, y, z) => cut(egg(x, y, z, 0.062, 0.46, 0.125 + (0.5 - y) * 0.12, 0.044, 0.16, 0.024), 0.375 - y)
      sew(m, (x, y, z) => blend(ring(x, y, z), end(x, y, z), 0.012), [-0.16, 0.36, -0.17, 0.16, 0.65, 0.20], 'neck', { paint: KNIT, cell: 0.0105 })
    },
    bandana(m) {
      sew(m, both((x, y, z) => blend(cut(torso(x, y, z) - 0.024, max(y - 0.602, 0.445 - y + x * 1.15, 0.0 - z), 0.008), cut(torso(x, y, z) - 0.024, max(y - 0.604, 0.562 - y), 0.008), 0.008)), [-0.19, 0.42, -0.18, 0.19, 0.64, 0.20], 'neck', { cell: 0.0105 })
      sew(m, strands([[[0, 0.585, -0.115], [0.045, 0.535, -0.155], 0.020, 0.016], [[0, 0.585, -0.115], [-0.035, 0.525, -0.150], 0.020, 0.015]]), [-0.08, 0.49, -0.19, 0.08, 0.62, -0.07], 'neck', { cell: 0.0095 })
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
      const box = (cy, cz, w, h, d, r) => (x, y, z) => hypot(max(0, abs(x) - w / 2 + r), max(0, abs(y - cy) - h / 2 + r), max(0, abs(z - cz) - d / 2 + r)) - r
      const room = [-0.17, 0.38, -0.31, 0.17, 0.76, -0.08]
      sew(m, box(0.545, -0.180, 0.25, 0.26, 0.13, 0.045), room, 'pack')
      sew(m, box(0.647, -0.184, 0.262, 0.115, 0.146, 0.045), room, 'flap')
      sew(m, box(0.490, -0.248, 0.17, 0.105, 0.06, 0.026), room, 'flap', { cell: 0.0105 })
      sew(m, box(0.529, -0.249, 0.176, 0.036, 0.066, 0.016), room, 'pack', { cell: 0.009 })
      // Straps over the shoulders and back under the arms; `over` lays them on thick clothes.
      sew(m, both((x, y, z) => {
        const front = max(abs(x - 0.064 - max(0, 0.6 - y) * 0.2) - 0.016, 0.44 - y, min(0.012 - z, 0.605 - y))
        const side = max(abs(y - 0.456) - 0.015, 0.078 - x, z - 0.10)
        return cut(torso(x, y, z) - over, max(min(front, side), -0.13 - z), 0.006)
      }), [-0.22, 0.40, -0.2, 0.22, 0.76, 0.22], 'leather', { cell: 0.0095 })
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
      const box = (cy, cz, w, h, d, r) => (x, y, z) => hypot(max(0, abs(x) - w / 2 + r), max(0, abs(y - cy) - h / 2 + r), max(0, abs(z - cz) - d / 2 + r)) - r
      const room = [-0.17, 0.36, -0.31, 0.17, 0.76, -0.08]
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
    }
  }
}
// Hats that sit over the hair hide what would come through them.
const COVERS = { cap: 0.955, beanie: 0.955, straw: 0.985 }
// What rides on one bone alone; everything else follows the skin under it.
const RIDES = { eyes: 'head', nose: 'head', mouth: 'head', brows: 'head', beard: 'head', hair: 'head', hat: 'head', glasses: 'head' }
const soft = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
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
  if (name === 'tag') return [[paint === GLOSSY ? BONE.bib : BONE.chest, 1]]
  const skinned = carriers(...beneath(x, y, z), true)
  if (part === 'pack') return lend(skinned, 'chest', soft((-0.03 - z) / 0.04))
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
    const id = (((q[0] * 512 + q[1]) * 512 + q[2]) * 32 + bones[i * 4]) * 512 + ((v[o + 5] > 0 ? 1 : 0) * 16 + kind) * 16 + v[o + 7]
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

// The whole dog of a look as one mesh, already as fat or thin as it should be.
function outfit(look) {
  const wear = [['body', 'skin'], ['eyes', 'all'], ['nose', 'all']]
  for (const part of ['mouth', 'brows', 'beard', 'hair', 'hat', 'glasses', 'neck', 'top', 'bottom', 'shoes']) if (PIECES[part][look[part]]) wear.push([part, look[part]])
  if (look.pack) { const thick = ['hoodie', 'vest'].includes(look.top); wear.push(['pack', look.pack === 'chute' ? thick ? 'chuteOver' : 'chute' : thick ? 'over' : 'pack']) }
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
  const at = vec(0, 0, 0), a = vec(0, 0, 0), b = vec(0, 0, 0), tmp = vec(0, 0, 0), e = 0.002, bag = look.pack && all.at(-1)
  let o = 0, t = 0
  // Skin well under the clothes is left out, and drawn in a little towards their hems, so it
  // cannot come through.
  const over = wear.map(([, name]) => covers(name)).filter(Boolean), deep = new Float32Array(all[0].n)
  for (const c of over) for (let i = 0; i < deep.length; i++) deep[i] = max(deep[i], c[all[0].pick?.[i] ?? i])
  // A bag keeps its shape on a round back: only its straps swell, it moves out as one.
  const back = swell(0, 0.5, -0.14, look.weight, [[BONE.chest, 1]], vec(0, 0, 0)).z + 0.14
  const move = (x, y, z, carry, to, stiff) => {
    swell(x, y, z, look.weight, carry, to)
    const part = stiff ? min(1, max(0, (-0.09 - z) / 0.03)) : 0
    return part ? to.lerp(tmp.set(x, y, z + back), part) : to
  }
  for (const p of all) {
    const stiff = p === bag, bare = p === all[0]
    for (let i = 0; i < p.n; i++, o++) {
      if (i % 1000 === 999) yield
      const v = p.v, k = i * 10, nx = v[k + 3], ny = v[k + 4], nz = v[k + 5], d = bare ? deep[i] * 0.012 : 0, x = v[k] - nx * d, y = v[k + 1] - ny * d, z = v[k + 2] - nz * d
      const carry = []
      for (let c = 0; c < 4; c++) if (p.share[i * 4 + c]) carry.push([p.bones[i * 4 + c], p.share[i * 4 + c]])
      move(x, y, z, carry, at, stiff).toArray(out.position, o * 3)
      out.rest.set([v[k], v[k + 1], v[k + 2]], o * 3)
      // Two short steps along the skin show how it tilts once it swells.
      const l = abs(ny) < 0.8 ? hypot(nx, nz) : hypot(ny, nz), ux = abs(ny) < 0.8 ? -nz / l : 0, uy = abs(ny) < 0.8 ? 0 : nz / l, uz = abs(ny) < 0.8 ? nx / l : -ny / l
      const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux
      move(x + ux * e, y + uy * e, z + uz * e, carry, a, stiff).sub(at)
      move(x + wx * e, y + wy * e, z + wz * e, carry, b, stiff).sub(at)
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
