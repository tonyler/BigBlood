import { Matrix4, Quaternion, Vector3 } from '../../vendor/three.core.js'

// A small modelling kit for things to carry. Sizes are in metres, colours are [r, g, b]
// from 0 to 1. A thing is drawn by calling these on a mesh; nothing else needs to know.
const { cos, sin, PI, max, min, sign, abs } = Math
const vec = (x, y, z) => new Vector3(x, y, z)
const NONE = new Matrix4()
export const MATTE = 11, GLOSSY = 12, GLOW = 13, ROPE_PAINT = 14, FLAME_PAINT = 15

// Where a piece sits: a place and turns round x, y and z.
export const put = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new Matrix4().compose(vec(x, y, z),
  new Quaternion().setFromAxisAngle(vec(0, 0, 1), rz).multiply(new Quaternion().setFromAxisAngle(vec(0, 1, 0), ry)).multiply(new Quaternion().setFromAxisAngle(vec(1, 0, 0), rx)), vec(1, 1, 1))

const corner = (mesh, m, p, n, paint, a, b, c) => mesh.corner(p.applyMatrix4(m), n.transformDirection(m), paint, a, b, c)

// A box with soft edges.
export function box(mesh, w, h, d, soft, colour, at = NONE, paint = MATTE) {
  const n = 5, half = [w / 2 - soft, h / 2 - soft, d / 2 - soft]
  for (let axis = 0; axis < 3; axis++) for (const side of [1, -1]) {
    const first = mesh.corners, u = (axis + 1) % 3, v = (axis + 2) % 3
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      // Corners gather at the rounded rim; the flat middle needs none.
      const spread = k => { const t = [-1, -0.7, -0.3, 0.3, 0.7, 1][k]; return [sign(t), abs(t) === 1 ? 1 : abs(t) === 0.7 ? 0.45 : 0] }
      const [su, bu] = spread(i), [sv, bv] = spread(j), out = [0, 0, 0], p = [0, 0, 0]
      out[axis] = side; out[u] = su * bu; out[v] = sv * bv
      const e = vec(...out).normalize()
      p[axis] = side * half[axis]; p[u] = su * half[u]; p[v] = sv * half[v]
      corner(mesh, at, vec(...p).addScaledVector(e, soft), e.clone(), paint, ...colour)
      if (i < n && j < n) {
        const a = first + i * (n + 1) + j, q = [a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2]
        mesh.e.push(...(side > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]))
      }
    }
  }
}

// A profile turned round the y axis: rows of [radius, height], bottom to top. Every
// row makes a crisp edge, unless `round` asks for a smooth one.
export function turned(mesh, rows, colour, at = NONE, { paint = MATTE, round = false, sides = 20 } = {}) {
  const slope = (a, b) => { const x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l] }
  for (let r = 0; r + 1 < rows.length; r++) {
    const first = mesh.corners, flat = slope(rows[r], rows[r + 1])
    for (const k of [0, 1]) {
      const i = r + k, near = rows[i + (k ? 1 : -1)]
      let n = flat
      if (round && near) { const o = k ? slope(rows[i], near) : slope(near, rows[i]); n = [flat[0] + o[0], flat[1] + o[1]] }
      else if (round) n = [0.001, k ? 1 : -1]
      for (let s = 0; s <= sides; s++) {
        const a = s / sides * PI * 2
        corner(mesh, at, vec(rows[i][0] * cos(a), rows[i][1], rows[i][0] * sin(a)), vec(n[0] * cos(a), n[1], n[0] * sin(a)).normalize(), paint, ...colour)
        if (!k && s < sides) { const o = first + s, w = sides + 1; mesh.e.push(o, o + w, o + 1, o + 1, o + w, o + w + 1) }
      }
    }
  }
}
export const ball = (mesh, r, colour, at = NONE, more = {}) =>
  turned(mesh, Array.from({ length: 11 }, (_, i) => [max(0, r * sin(i / 10 * PI)), -r * cos(i / 10 * PI)]), colour, at, { round: true, ...more })

// The rings of a round cord along some points. `write(place, normal, around, along)`
// receives sides + 1 corners for each point.
export function cord(points, thick, sides, write) {
  let long = 0, up = vec(0.31, 0.9, 0.29)
  const last = points.length - 1, dir = vec(0, 0, 0), side = vec(0, 0, 0), n = vec(0, 0, 0), p = vec(0, 0, 0)
  points.forEach((at, i) => {
    dir.copy(points[min(last, i + 1)]).sub(points[max(0, i - 1)]).normalize()
    side.copy(dir).cross(up)
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0).cross(dir)
    side.normalize()
    up = side.clone().cross(dir).normalize()
    if (i) long += at.distanceTo(points[i - 1])
    const r = typeof thick === 'function' ? thick(i, last) : thick
    for (let s = 0; s <= sides; s++) {
      const a = s / sides * PI * 2
      n.copy(side).multiplyScalar(cos(a)).addScaledVector(up, sin(a))
      write(p.copy(at).addScaledVector(n, r), n, s / sides, long)
    }
  })
}
export function weave(rings, sides, first, out) {
  for (let i = 0; i + 1 < rings; i++) for (let s = 0; s < sides; s++) {
    const a = first + i * (sides + 1) + s, b = a + sides + 1
    out.push(a, b, a + 1, b, b + 1, a + 1)
  }
}
export function tube(mesh, points, thick, colour, at = NONE, { paint = MATTE, sides = 8 } = {}) {
  const first = mesh.corners
  cord(points, thick, sides, (p, n, around, along) => paint === ROPE_PAINT
    ? corner(mesh, at, p.clone(), n.clone(), paint, around, along, 0)
    : corner(mesh, at, p.clone(), n.clone(), paint, ...colour))
  weave(points.length, sides, first, mesh.e)
}

// ---- The things themselves ----------------------------------------------------
const INKY = [0.21, 0.19, 0.25], RUBBER = [0.33, 0.30, 0.37], BRASS = [0.93, 0.68, 0.27], SAND = [0.93, 0.80, 0.56]

// Eyepieces towards the player (+z), wide lenses away.
export function binoculars(mesh) {
  const green = [0.36, 0.50, 0.36]
  for (const s of [-1, 1]) {
    const lie = z => put(s * 0.043, 0, z, -PI / 2)
    turned(mesh, [[0, -0.1], [0.027, -0.1], [0.035, -0.096], [0.037, -0.05], [0.034, -0.02], [0.031, 0.02]], green, lie(0).multiply(put(0, 0, 0, PI)))
    turned(mesh, [[0.0385, 0], [0.0385, 0.016]], BRASS, lie(-0.095).multiply(put(0, -0.002, 0)), { paint: GLOSSY })
    turned(mesh, [[0.034, 0], [0.0385, 0.001]], BRASS, lie(-0.093), { paint: GLOSSY })
    turned(mesh, [[0, 0.0015], [0.033, 0]], [0.55, 0.83, 0.92], lie(-0.0985), { paint: GLOSSY })
    turned(mesh, [[0.031, -0.02], [0.026, 0.012], [0.026, 0.04], [0.030, 0.045], [0.030, 0.066], [0.021, 0.069], [0.019, 0.064]], INKY, put(s * 0.043, 0, 0, PI / 2), { round: false })
    turned(mesh, [[0.019, 0], [0, 0.0005]], [0.45, 0.72, 0.84], put(s * 0.043, 0, 0.0635, PI / 2), { paint: GLOSSY })
    // Leather where the paws go.
    turned(mesh, [[0.0375, -0.035], [0.0395, -0.031], [0.0395, 0.018], [0.0365, 0.022]], [0.60, 0.36, 0.23], put(s * 0.043, 0, -0.035, PI / 2))
  }
  box(mesh, 0.05, 0.02, 0.07, 0.007, green, put(0, 0.004, -0.02))
  turned(mesh, [[0, -0.016], [0.013, -0.016], [0.013, 0.016], [0, 0.016]], BRASS, put(0, 0.022, 0.012, PI / 2), { paint: GLOSSY, sides: 14 })
}

// Front towards +z, stub aerial on top.
export function radio(mesh) {
  const shell = [0.95, 0.62, 0.22]
  box(mesh, 0.084, 0.15, 0.05, 0.014, shell)
  box(mesh, 0.07, 0.056, 0.01, 0.004, INKY, put(0, -0.034, 0.0225))
  for (let k = 0; k < 4; k++) box(mesh, 0.054, 0.005, 0.006, 0.002, RUBBER.map(c => c * 1.5), put(0, -0.052 + k * 0.012, 0.0275))
  box(mesh, 0.054, 0.028, 0.008, 0.003, [0.70, 0.88, 0.72], put(0, 0.028, 0.0235), GLOSSY)
  box(mesh, 0.036, 0.004, 0.002, 0.0008, [0.22, 0.36, 0.30], put(-0.004, 0.032, 0.028))
  box(mesh, 0.024, 0.004, 0.002, 0.0008, [0.22, 0.36, 0.30], put(-0.010, 0.023, 0.028))
  ball(mesh, 0.0065, [1, 0.30, 0.22], put(0.028, 0.056, 0.024), { paint: GLOW, sides: 10 })
  // The talk button on the side, a knob and the aerial on top.
  box(mesh, 0.01, 0.045, 0.024, 0.004, [0.80, 0.30, 0.24], put(-0.044, 0.02, 0))
  turned(mesh, [[0.011, 0], [0.011, 0.016], [0, 0.017]], INKY, put(0.022, 0.074, 0), { sides: 12 })
  turned(mesh, [[0.012, 0], [0.011, 0.02], [0.008, 0.024], [0.0065, 0.085]], INKY, put(-0.024, 0.073, 0), { sides: 12 })
  ball(mesh, 0.0095, INKY, put(-0.024, 0.16, 0), { sides: 12 })
}

// A flip lighter, open, its wick on top.
export const WICK = [0, 0.072, 0]
export function lighter(mesh) {
  const red = [0.82, 0.25, 0.20]
  box(mesh, 0.056, 0.086, 0.034, 0.008, red, put(0, -0.012, 0), GLOSSY)
  box(mesh, 0.057, 0.008, 0.035, 0.0035, BRASS, put(0, 0.028, 0), GLOSSY)
  box(mesh, 0.030, 0.026, 0.022, 0.004, [0.80, 0.78, 0.80], put(0.004, 0.043, 0), GLOSSY)
  for (const x of [-0.004, 0.012]) turned(mesh, [[0.003, 0], [0.003, 0.023]], INKY, put(x, 0.044, 0.0095, PI / 2 * 0), { sides: 8 })
  turned(mesh, [[0, -0.007], [0.0105, -0.007], [0.0105, 0.007], [0, 0.007]], [0.45, 0.43, 0.48], put(-0.018, 0.045, 0, PI / 2), { sides: 12 })
  turned(mesh, [[0.0035, 0.05], [0.003, 0.068], [0, 0.069]], SAND, NONE, { sides: 8 })
  // The lid hangs open to one side.
  box(mesh, 0.056, 0.034, 0.034, 0.008, red, put(0.047, 0.037, 0, 0, 0, -1.15), GLOSSY)
  box(mesh, 0.018, 0.02, 0.002, 0.0008, BRASS, put(0, -0.014, 0.0172), GLOSSY)
}
export function flame(mesh) {
  turned(mesh, [[0, 0], [0.007, 0.004], [0.0115, 0.014], [0.0105, 0.026], [0.006, 0.042], [0.0025, 0.054], [0, 0.062]], [1, 1, 1], NONE, { paint: FLAME_PAINT, round: true, sides: 14 })
}

// Standing up, its straps towards +z. The Huahua wears the same one, see `pack` in wardrobe.js.
export function backpack(mesh) {
  const cloth = [0.88, 0.44, 0.29], dark = [0.62, 0.29, 0.24], leather = [0.50, 0.31, 0.22]
  box(mesh, 0.25, 0.26, 0.13, 0.045, cloth, put(0, -0.02, 0))
  box(mesh, 0.262, 0.115, 0.146, 0.045, dark, put(0, 0.082, -0.004))
  box(mesh, 0.17, 0.105, 0.06, 0.026, dark, put(0, -0.075, -0.068))
  box(mesh, 0.176, 0.036, 0.066, 0.016, cloth, put(0, -0.036, -0.069))
  for (const s of [-1, 1]) {
    box(mesh, 0.024, 0.13, 0.012, 0.005, leather, put(s * 0.062, 0.045, -0.078))
    box(mesh, 0.030, 0.022, 0.010, 0.004, BRASS, put(s * 0.062, -0.012, -0.082), GLOSSY)
    tube(mesh, [[0.060, 0.115, 0.05], [0.066, 0.10, 0.095], [0.074, 0.02, 0.112], [0.082, -0.07, 0.098], [0.088, -0.12, 0.05]].map(([x, y, z]) => vec(s * x, y, z)), 0.013, leather)
  }
  // A blanket rolled up on top.
  turned(mesh, [[0, -0.145], [0.030, -0.145], [0.043, -0.138], [0.043, 0.138], [0.030, 0.145], [0, 0.145]], SAND, put(0, 0.165, -0.004, 0, 0, PI / 2))
  for (const s of [-1, 1]) turned(mesh, [[0.046, -0.011], [0.046, 0.011]], leather, put(s * 0.075, 0.165, -0.004, 0, 0, PI / 2))
}

// A parachute folded into its container, straps towards +z. On the back it is `chute` in wardrobe.js.
export function parachute(mesh) {
  const cloth = [0.17, 0.47, 0.52], flap = [0.96, 0.74, 0.26], dark = [0.13, 0.27, 0.33], red = [0.86, 0.27, 0.22]
  box(mesh, 0.21, 0.29, 0.10, 0.042, cloth, put(0, 0, 0))
  // Two flaps closed over the folded cloth, with a pin through both.
  box(mesh, 0.165, 0.118, 0.034, 0.015, flap, put(0, 0.066, -0.047, 0.05))
  box(mesh, 0.165, 0.118, 0.034, 0.015, flap, put(0, -0.064, -0.047, -0.05))
  box(mesh, 0.05, 0.052, 0.020, 0.009, dark, put(0, 0.001, -0.066))
  turned(mesh, [[0, -0.024], [0.0055, -0.024], [0.0055, 0.024], [0, 0.024]], BRASS, put(0, 0.001, -0.079, 0, 0, PI / 2), { paint: GLOSSY, sides: 8 })
  for (const s of [-1, 1]) {
    tube(mesh, [[0.048, 0.125, 0.035], [0.054, 0.115, 0.080], [0.062, 0.03, 0.098], [0.070, -0.07, 0.084], [0.076, -0.125, 0.038]].map(([x, y, z]) => vec(s * x, y, z)), 0.014, dark)
    box(mesh, 0.032, 0.022, 0.012, 0.004, BRASS, put(s * 0.062, 0.028, 0.112), GLOSSY)
  }
  // The handle to pull, on its left strap.
  const ring = Array.from({ length: 17 }, (_, i) => { const a = i / 16 * PI * 2; return vec(0.062 + 0.021 * sin(a), -0.012 + 0.025 * cos(a), 0.113) })
  tube(mesh, ring, 0.0055, red, NONE, { sides: 7 })
}

// Loops of rope tied round the middle, hanging from where the paw grips it.
export function coil(mesh) {
  const turns = 5, points = []
  for (let i = 0; i <= turns * 26; i++) {
    const t = i / 26, a = t * PI * 2, k = t / turns - 0.5
    const wide = 0.062 + 0.007 * sin(t * 2.4 + 1), tall = 0.094 + 0.009 * sin(t * 1.7)
    points.push(vec(wide * sin(a), -0.088 + tall * cos(a) + 0.004 * sin(t * 9), k * 0.058 + 0.004 * sin(a * 2 + t)))
  }
  tube(mesh, points, 0.0115, SAND, NONE, { paint: ROPE_PAINT, sides: 7 })
  const wrap = Array.from({ length: 66 }, (_, i) => { const a = i / 13 * PI * 2; return vec(0.024 * sin(a) * 0.9, -0.018 + i / 65 * 0.045, 0.040 * cos(a)) })
  tube(mesh, wrap, 0.0095, SAND, NONE, { paint: ROPE_PAINT, sides: 7 })
  const tail = Array.from({ length: 12 }, (_, i) => vec(0.066 + 0.012 * sin(i * 0.5), -0.09 - i * 0.0105, 0.03 + 0.004 * i * 0.4))
  tube(mesh, tail, (i, last) => i === last ? 0.002 : i > last - 3 ? 0.016 : 0.0115, SAND, NONE, { paint: ROPE_PAINT, sides: 7 })
}
