// The Huahua: the dog of the logo with a whole body, standing upright. Metres, feet at
// y = 0, looking along +z. Its skin is worked out from formulas, like the paws in shapes.js.
const { sin, cos, abs, max, min, sqrt, exp } = Math
// Math.hypot guards against huge numbers, which costs a lot and never happens here.
const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c)
const clamp = (v, a, b) => min(b, max(a, v))
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }

// ---- Formulas: how far a point is from a shape, below zero inside -------------------
export const blend = (a, b, k) => { const h = max(0, k - abs(a - b)) / k; return min(a, b) - h * h * k * 0.25 }
// Keep only what is inside both, with a soft edge.
export const cut = (a, b, k = 0.012) => -blend(-a, -b, k)
export function egg(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz, a = hypot(px / rx, py / ry, pz / rz)
  return a * (a - 1) / max(1e-4, hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz)))
}
export function limb(x, y, z, a, b, r, s) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1)
  return hypot(px - dx * h, py - dy * h, pz - dz * h) - r - (s - r) * h
}

// ---- Measures ------------------------------------------------------------------------
// The face follows the logo's drawing: its head is an oval 0.25 m to the side.
export const HEAD = [0, 0.845, 0], FACE = 0.25
export const EYE = { at: [0.150, 0.803, 0.167], r: 0.089, deep: 0.03, turn: 0.46 }
export const EAR = { root: [0.160, 0.955, -0.015], tip: [0.300, 1.175, -0.02], r: 0.122, s: 0.028, full: 0.016, flat: 0.42 }
export const SHOULDER = [0.088, 0.54, 0], ELBOW = [0.192, 0.445, 0.004], WRIST = [0.258, 0.345, 0.028], PALM = [0.278, 0.306, 0.036]
export const HIP = [0.074, 0.27, 0], ANKLE = [0.088, 0.075, 0], TAIL = [[0, 0.30, -0.10], [0, 0.345, -0.205], [0, 0.45, -0.245], [0, 0.53, -0.205]]
// The left paw's own directions: along its toes, towards the first toe, and out of the palm.
const unit = v => v.map(c => c / hypot(...v)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const ALONG = unit([0.025, -0.054, 0.009]), OUT = unit(cross(ALONG, [0, 0, 1]))
export const PAW = { toes: ALONG, thumb: cross(OUT, ALONG), palm: OUT }
const FINGERS = [-1, 0, 1].map(s => [[0.284, 0.294, 0.038 + s * 0.026], [0.303 - 0.004 * abs(s), 0.252 + 0.010 * abs(s), 0.045 + s * 0.040]])
const TOES = [-1, 0, 1].map(s => [[0.090 + s * 0.026, 0.040, 0.055], [0.092 + s * 0.038, 0.034, 0.112 - 0.012 * abs(s)]])

// ---- The parts. All of them mirror left to right, so x is never below zero here. ------
export const skull = (x, y, z) => egg(x, y, z, 0, 0.845, 0, 0.25, 0.2375, 0.215)
export const snout = (x, y, z) => egg(x, y, z, 0, 0.678, 0.155, 0.102, 0.078, 0.108)
export const head = (x, y, z) => blend(skull(x, y, z), snout(x, y, z), 0.05)
const EX = EAR.tip[0] - EAR.root[0], EY = EAR.tip[1] - EAR.root[1], EL = EX * EX + EY * EY
export function ear(x, y, z) {
  const px = x - EAR.root[0], py = y - EAR.root[1], pz = (z - EAR.root[2]) / EAR.flat
  const h = clamp((px * EX + py * EY) / EL, 0, 1), r = EAR.r + (EAR.s - EAR.r) * h + EAR.full * 4 * h * (1 - h)
  const out = (hypot(px - EX * h, py - EY * h, pz) - r) * 0.6
  // The front is a bowl.
  const bowl = hypot(px - EX * (h * 0.94 + 0.02), py - EY * (h * 0.94 + 0.02), (z - EAR.root[2] - 0.045) * 1.25) - r * 0.74
  return -blend(-out, bowl, 0.012)
}
export const torso = (x, y, z) => blend(limb(x, y, z, [0, 0.52, 0], [0, 0.365, 0.012], 0.106, 0.142), limb(x, y, z, [0, 0.52, 0], [0, 0.68, 0], 0.082, 0.08), 0.04)
export function arm(x, y, z) {
  let d = blend(limb(x, y, z, SHOULDER, ELBOW, 0.046, 0.040), limb(x, y, z, ELBOW, WRIST, 0.040, 0.037), 0.02)
  return d
}
// Far from a paw a rough distance does: it only decides what is worth a closer look.
const FAR = 0.1
export function hand(x, y, z) {
  const off = hypot(x - 0.29, y - 0.285, z - 0.042) - 0.105
  if (off > FAR) return off
  let d = egg(x, y, z, ...PALM, 0.046, 0.046, 0.054)
  for (const [a, b] of FINGERS) d = blend(d, limb(x, y, z, a, b, 0.026, 0.0275), 0.012)
  return d
}
export const leg = (x, y, z) => limb(x, y, z, HIP, ANKLE, 0.076, 0.050)
export function foot(x, y, z) {
  const off = hypot(x - 0.091, y - 0.042, z - 0.055) - 0.13
  if (off > FAR) return off
  let d = egg(x, y, z, 0.089, 0.045, 0.030, 0.056, 0.046, 0.072)
  for (const [a, b] of TOES) d = blend(d, limb(x, y, z, a, b, 0.032, 0.0325), 0.012)
  return d
}
// The tail curves softly through its joints; far away a rough distance will do.
const CURVE = [TAIL[0], [0, 0.319, -0.157], TAIL[1], [0, 0.395, -0.234], TAIL[2], [0, 0.492, -0.230], TAIL[3]]
export function tail(x, y, z) {
  const off = hypot(max(0, abs(x) - 0.034), max(0, abs(y - 0.41) - 0.15), max(0, abs(z + 0.17) - 0.11))
  if (off > 0.07) return off
  let d = 9
  for (let i = 0; i < 6; i++) d = min(d, limb(x, y, z, CURVE[i], CURVE[i + 1], 0.034 - i * 0.0013, 0.0327 - i * 0.0013))
  return d
}
// The whole skin.
export function skin(x, y, z) {
  x = abs(x)
  let d = blend(torso(x, y, z), blend(leg(x, y, z), foot(x, y, z), 0.03), 0.045)
  d = blend(d, blend(arm(x, y, z), hand(x, y, z), 0.02), 0.035)
  d = blend(d, tail(x, y, z), 0.03)
  return min(blend(d, 9, 0.01), blend(head(x, y, z), ear(x, y, z), 0.03))
}

// ---- Bones ----------------------------------------------------------------------------
// Name, parent and the joint it turns about. `L` is the side of +x; `R` mirrors it.
// The last ones are small: the chin, on each side the wrist, two joints of the toes
// and the ankle, then the end of the tail, a backpack on its straps, and what hangs: the four
// sides of a skirt, the end of a scarf in front, a knot or a cape behind, and two wings.
export const BONES = [
  ['hips', -1, [0, 0.30, 0]], ['chest', 0, [0, 0.42, 0]], ['head', 1, [0, 0.62, 0.01]],
  ...[1, -1].flatMap((s, k) => {
    const at = p => [p[0] * s, p[1], p[2]], n = 3 + k * 6
    return [
      ['ear', 2, at([0.135, 0.975, -0.015])], ['tip', n, at([0.215, 1.045, -0.018])],
      ['arm', 1, at(SHOULDER)], ['fore', n + 2, at(ELBOW)],
      ['thigh', 0, at(HIP)], ['shin', n + 4, at([0.081, 0.165, 0])]
    ].map(([name, up, joint]) => [name + (k ? 'R' : 'L'), up, joint])
  }),
  ['tail', 0, TAIL[0]], ['tailTip', 15, TAIL[1]], ['jaw', 2, [0, 0.668, 0.055]],
  ...[1, -1].flatMap((s, k) => {
    const n = 18 + k * 4, far = d => PALM.map((c, i) => (c + ALONG[i] * d) * (i ? 1 : s)), at = p => [p[0] * s, p[1], p[2]]
    return [['hand', 6 + k * 6, at(WRIST)], ['toes', n, far(0.018)], ['tips', n + 1, far(0.046)], ['foot', 8 + k * 6, at(ANKLE)]].map(([name, up, joint]) => [name + (k ? 'R' : 'L'), up, joint])
  }),
  ['tailEnd', 16, TAIL[2]], ['pack', 1, [0, 0.66, -0.12]],
  ['hemF', 0, [0, 0.345, 0.12]], ['hemB', 0, [0, 0.345, -0.11]], ['hemL', 0, [0.12, 0.345, 0]], ['hemR', 0, [-0.12, 0.345, 0]],
  ['bib', 1, [0.03, 0.57, 0.1]], ['knot', 1, [0, 0.585, -0.115]],
  ['wingL', 1, [0.035, 0.53, -0.12]], ['wingR', 1, [-0.035, 0.53, -0.12]]
]
export const BONE = Object.fromEntries(BONES.map(([name], i) => [name, i]))

// How much of a point of the face goes with the chin. Beards ask as well.
export const chin = (x, y, z) => ease((0.656 - y) / 0.03) * ease((z - 0.04) / 0.07) * ease((0.135 - abs(x)) / 0.04)

// The nearest place on the skin of the trunk and limbs, for what is worn over it.
const trunk = (x, y, z) => { x = abs(x); return blend(blend(torso(x, y, z), blend(leg(x, y, z), foot(x, y, z), 0.03), 0.045), blend(arm(x, y, z), hand(x, y, z), 0.02), 0.035) }
export function beneath(x, y, z) {
  const e = 0.002
  for (let i = 0; i < 4; i++) {
    const d = trunk(x, y, z), a = trunk(x + e, y, z) - trunk(x - e, y, z), b = trunk(x, y + e, z) - trunk(x, y - e, z), c = trunk(x, y, z + e) - trunk(x, y, z - e), l = hypot(a, b, c)
    if (abs(d) < 0.0005 || l < 1e-6) break
    x -= a / l * d; y -= b / l * d; z -= c / l * d
  }
  return [x, y, z]
}
// Which bones carry a point: up to four, and how much each. Cloth does not turn with the
// head or wag with the tail.
export function carriers(px, y, z, cloth = false) {
  const x = abs(px), side = px < 0 ? 6 : 0, small = px < 0 ? 22 : 18
  const parts = [torso(x, y, z), head(x, y, z), ear(x, y, z), min(arm(x, y, z), hand(x, y, z)), min(leg(x, y, z), foot(x, y, z)), tail(x, y, z)]
  if (cloth) parts[1] = parts[2] = parts[5] = 9
  // An ear grows out of the head, so inside the head it holds still.
  const near = min(...parts), share = parts.map(d => max(0, 1 - (d - near) / 0.045) ** 2), all = new Map()
  const give = (bone, w) => { if (w > 0.004) all.set(bone, (all.get(bone) ?? 0) + w) }
  const split = (w, a, b, t) => { give(a, w * (1 - t)); give(b, w * t) }
  split(share[0], BONE.hips, BONE.chest, ease((y - 0.34) / 0.16))
  split(share[1], BONE.head, BONE.jaw, chin(px, y, z))
  const up = ((x - EAR.root[0]) * EX + (y - EAR.root[1]) * EY) / EL
  { const w = share[2], t = ease((up - 0.08) / 0.3), f = ease((up - 0.42) / 0.24); give(BONE.head, w * (1 - t)); split(w * t, 3 + side, 4 + side, f) }
  {
    // Down the arm: elbow, wrist and the two joints of the toes.
    const d = (x - PALM[0]) * ALONG[0] + (y - PALM[1]) * ALONG[1] + (z - PALM[2]) * ALONG[2], w = share[3]
    const e = ease((0.5 - y + (x - 0.192) * 0.8) / 0.09), h = ease((d + 0.062) / 0.036), t = ease((d - 0.004) / 0.03), f = ease((d - 0.032) / 0.028)
    give(5 + side, w * (1 - e)); give(6 + side, w * e * (1 - h)); give(small, w * e * h * (1 - t)); split(w * e * h * t, small + 1, small + 2, f)
  }
  { const w = share[4], k = ease((0.205 - y) / 0.08), f = ease((0.118 - y) / 0.05); give(7 + side, w * (1 - k)); split(w * k, 8 + side, small + 3, f) }
  {
    const w = share[5], t = ease((-0.17 - z + max(0, y - 0.36)) / 0.07)
    give(BONE.tail, w * (1 - t)); split(w * t, BONE.tailTip, BONE.tailEnd, ease((y - 0.42) / 0.06))
  }
  const four = [...all].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = four.reduce((n, e) => n + e[1], 0)
  return four.map(([b, w]) => [b, w / sum])
}

// ---- Weight -----------------------------------------------------------------------------
// Where a point goes when the dog is fatter (w up to 1) or thinner (down to -1).
const hill = (y, at, wide) => exp(-(((y - at) / wide) ** 2))
export function swell(px, y, z, w, bones, out) {
  const s = px < 0 ? -1 : 1, x = abs(px), fat = w > 0 ? w : w * 0.5
  let ox = 0, oy = 0, oz = 0
  for (const [bone, share] of bones) {
    let nx = x, ny = y, nz = z
    const kind = bone < 3 ? bone : bone >= BONE.pack ? 1 : bone < 15 ? (bone - 3) % 6 + 3 : bone < 17 || bone === BONE.tailEnd ? 15 : bone === 17 ? 2 : (bone - 18) % 4 === 3 ? 8 : 6
    if (kind < 2) {
      const k = 1 + fat * (0.86 * hill(y, 0.365, 0.12) + 0.34 * hill(y, 0.52, 0.09))
      nx = x * k; nz = z * k + 0.022 * fat * hill(y, 0.36, 0.1)
      if (y < 0.36) ny = y - 0.02 * fat * ease((0.36 - y) / 0.14)
    } else if (kind === 2) {
      // Cheeks.
      const k = 1 + fat * 0.17 * hill(y, 0.72, 0.13)
      nx = x * k; nz = z > 0 ? z * (1 + fat * 0.03) : z * k
    } else if (kind === 5 || kind === 6) {
      const [a, b] = kind === 5 ? [SHOULDER, ELBOW] : [ELBOW, WRIST], k = fat * (kind === 5 ? 0.42 : 0.3) * ease((y - 0.29) / 0.05)
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)
      nx = x + (x - a[0] - dx * h) * k + 0.062 * fat; ny = y + (y - a[1] - dy * h) * k; nz = z + (z - a[2] - dz * h) * k
    } else if (kind === 7 || kind === 8) {
      const k = 1 + fat * 0.4 * ease((y - 0.05) / 0.08), c = 0.074 + (HIP[1] - y) * 0.07
      nx = c + (x - c) * k + 0.026 * fat; nz = z * (y < 0.07 ? 1 : k)
    } else if (kind === 15) nz = z - 0.05 * fat
    ox += nx * share; oy += ny * share; oz += nz * share
  }
  return out.set(ox * s, oy, oz)
}

// ---- From formula to mesh ---------------------------------------------------------------
// One corner in every small cube the surface passes through, pulled onto the surface; one
// patch across every edge it crosses. `cell` is the size of a cube.
const EDGES = [[1, 2], [2, 1], [4, 0]]
export function carve(field, [x0, y0, z0, x1, y1, z1], cell, corner, mesh) {
  const nx = Math.ceil((x1 - x0) / cell) + 2, ny = Math.ceil((y1 - y0) / cell) + 2, nz = Math.ceil((z1 - z0) / cell) + 2
  const f = new Float32Array(nx * ny * nz), name = new Int32Array(nx * ny * nz).fill(-1), B = 4, far = B * cell * 1.9
  const X = i => x0 + (i - 0.5) * cell, Y = i => y0 + (i - 0.5) * cell, Z = i => z0 + (i - 0.5) * cell
  // Look coarsely first: most cubes are far from any surface.
  const blocks = []
  for (let a = 0; a < nx; a += B) for (let b = 0; b < ny; b += B) for (let c = 0; c < nz; c += B) {
    const d = field(X(a + B / 2), Y(b + B / 2), Z(c + B / 2)), close = abs(d) < far
    if (close) blocks.push(a, b, c)
    for (let i = a; i < min(nx, a + B); i++) for (let j = b; j < min(ny, b + B); j++) for (let k = c; k < min(nz, c + B); k++) f[(i * ny + j) * nz + k] = close ? field(X(i), Y(j), Z(k)) : d
  }
  const e = cell * 0.12, g = [0, 0, 0]
  const uphill = (x, y, z) => {
    g[0] = field(x + e, y, z) - field(x - e, y, z); g[1] = field(x, y + e, z) - field(x, y - e, z); g[2] = field(x, y, z + e) - field(x, y, z - e)
    return hypot(g[0], g[1], g[2])
  }
  const each = visit => {
    for (let n = 0; n < blocks.length; n += 3) for (let i = blocks[n]; i < min(nx - 1, blocks[n] + B); i++) for (let j = blocks[n + 1]; j < min(ny - 1, blocks[n + 1] + B); j++)
      for (let k = blocks[n + 2]; k < min(nz - 1, blocks[n + 2] + B); k++) visit(i, j, k, (i * ny + j) * nz + k)
  }
  const sx = ny * nz, sy = nz, along = [sx, sy, 1]
  each((i, j, k, a) => {
    let inside = 0, px = 0, py = 0, pz = 0, n = 0
    for (let c = 0; c < 8; c++) if (f[a + (c & 1) + (c >> 1 & 1) * sy + (c >> 2) * sx] < 0) inside++
    if (inside === 0 || inside === 8) return
    // Start from the middle of the crossed edges.
    for (let c = 0; c < 8; c++) for (const [bit, axis] of EDGES) {
      if (c & bit) continue
      const o = a + (c & 1) + (c >> 1 & 1) * sy + (c >> 2) * sx, u = f[o], v = f[o + along[axis]]
      if (u < 0 === v < 0) continue
      const t = u / (u - v)
      px += (c >> 2) + (axis === 0 ? t : 0); py += (c >> 1 & 1) + (axis === 1 ? t : 0); pz += (c & 1) + (axis === 2 ? t : 0); n++
    }
    let x = X(i) + px / n * cell, y = Y(j) + py / n * cell, z = Z(k) + pz / n * cell
    const hx = x, hy = y, hz = z
    let l = 1, still = false
    for (let r = 0; r < 3 && !still; r++) {
      l = uphill(x, y, z) || 1
      const d = clamp(field(x, y, z) * 2 * e / l, -cell, cell)
      // Close enough: the slope just measured is the surface's.
      if (abs(d) < cell * 0.03) { still = true; break }
      x -= g[0] / l * d; y -= g[1] / l * d; z -= g[2] / l * d
    }
    if (hypot(x - hx, y - hy, z - hz) > cell * 1.2) { x = hx; y = hy; z = hz; still = false }
    if (!still) l = uphill(x, y, z) || 1
    name[a] = mesh.corners
    corner(x, y, z, g[0] / l, g[1] / l, g[2] / l)
  })
  each((i, j, k, a) => {
    if (!i || !j || !k) return
    for (let d = 0; d < 3; d++) {
      if (f[a] < 0 === f[a + along[d]] < 0) continue
      const s = along[(d + 1) % 3], t = along[(d + 2) % 3], ring = [name[a - s - t], name[a - t], name[a], name[a - s]]
      if (min(...ring) < 0) continue
      for (const c of f[a] < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) mesh.e.push(ring[c])
    }
  })
}
