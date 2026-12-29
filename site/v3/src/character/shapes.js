import { Vector3 } from '../../vendor/three.core.js'
import { clamp, smooth } from '../world/terrain.js'

// Real shapes for the paws and for what they pick up, worked out from formulas.
// Paw space: toes along -z, back of the paw +y, the ball centred on the origin.
// One unit is about half a paw wide. The left paw is the right one in a mirror.
const { sin, cos, abs, max, min, sqrt, floor, hypot } = Math
const vec = (x, y, z) => new Vector3(x, y, z)
const lerp = (a, b, t) => a.clone().lerp(b, t)
export const PART = { paw: 0, rock: 1, corn: 2, basket: 3, cairn: 4, shadow: 5 }

// Three round toes and a stubby thumb on the inside: root, tip, radius at each.
const TOES = [-1, 0, 1].map(s => ({ a: vec(s * 0.48, 0.14, -0.3), b: vec(s * 0.68, 0.2 - 0.05 * abs(s), -1.06 + 0.16 * abs(s)), r: 0.42, s: 0.47 }))
TOES.push({ a: vec(-0.55, -0.16, 0.12), b: vec(-0.98, -0.3, -0.4), r: 0.33, s: 0.35 })
// The thumb at rest, root to tip.
export const THUMB = TOES[3].b.clone().sub(TOES[3].a)
// The toes and the thumb as the painter needs them, to tell where two of them touch.
export const CAPS = TOES
// The joint and bending axis of each toe, in the order the shader wants them.
export const TOE = TOES.map(t => t.b.clone().sub(t.a).normalize())
export const RIG = TOES.flatMap(t => [lerp(t.a, t.b, 0.1), t.b.clone().sub(t.a).cross(vec(0, -1, 0)).normalize()])

const blend = (a, b, k) => { const h = max(0, k - abs(a - b)) / k; return min(a, b) - h * h * k * 0.25 }
function cone(p, a, b, r, s) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, px = p.x - a.x, py = p.y - a.y, pz = p.z - a.z
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1)
  return hypot(px - dx * h, py - dy * h, pz - dz * h) - r - (s - r) * h
}
const offToe = (i, p) => cone(p, TOES[i].a, TOES[i].b, TOES[i].r, TOES[i].s)
const ELBOW = [vec(0, 0, 0.3), vec(0, 0, 5.6)]
// Distance to the skin of the paw and its arm with one of its toes, without any (-1), or of the rock.
const ROCK = 9
function field(which, p) {
  if (which === ROCK) {
    let d = -9
    for (let j = 0; j < 11; j++) {
      const a = j * 2.39996 + 0.5, y = 1 - (j + 0.5) / 5.5, l = sqrt(1 - y * y), far = 0.86 + 0.13 * sin(j * 4.7 + 1)
      d = -blend(-d, far - p.x * cos(a) * l - p.y * y - p.z * sin(a) * l, 0.05)
    }
    return -blend(-d, 1.02 - p.length(), 0.1)
  }
  const a = hypot(p.x / 1.08, p.y / 0.94, p.z / 1.02), b = hypot(p.x / 1.1664, p.y / 0.8836, p.z / 1.0404)
  let d = a * (a - 1) / max(0.0001, b)
  if (which >= 0) d = blend(d, offToe(which, p), 0.22)
  return blend(d, cone(p, ELBOW[0], ELBOW[1], 0.72, 0.95), 0.34)
}
const probe = vec(0, 0, 0)
function uphill(which, p) {
  const e = 0.004, f = (x, y, z) => field(which, probe.set(p.x + x, p.y + y, p.z + z))
  return vec(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)).multiplyScalar(0.5 / e)
}

class Mesh {
  constructor() { this.v = []; this.e = []; this.parts = [] }
  get corners() { return this.v.length / 10 }
  // Place, normal and four numbers for the painter.
  corner(p, q, a, b, c, d) { this.v.push(p.x, p.y, p.z, q.x, q.y, q.z, a, b, c, d) }
  part(fill) { const start = this.e.length; fill(this); this.parts.push([start, this.e.length - start]) }
}

// Skin a shape: one corner per crossed cell, pulled onto the surface, one patch per
// crossed edge. Every toe has a skin of its own that runs out into the palm, so toes can curl and
// spread without tearing at what lies between them.
const REACH = 0.31                            // how far from a toe its bending is still felt
function skin(which, mesh) {
  const rock = which === ROCK, toe = !rock && which >= 0
  // The palm and the plain forearm are coarse, the toes, which stretch and curl, are fine.
  const lo = toe ? TOES[which].a.clone().min(TOES[which].b).subScalar(0.96) : null, hi = toe ? TOES[which].a.clone().max(TOES[which].b).addScalar(0.96) : null
  const step = toe ? [0.078, 0.078, 0.056] : null
  const [nx, ny, nz] = rock ? [27, 27, 27] : toe ? [0, 1, 2].map(k => Math.ceil((hi.getComponent(k) - lo.getComponent(k)) / step[k]) + 1) : [38, 20, 60]
  const f = new Float32Array(nx * ny * nz), name = new Uint16Array(nx * ny * nz)
  const spot = rock
    ? (x, y, z) => vec(x * 0.1 - 1.3, y * 0.1 - 1.3, z * 0.1 - 1.3)
    : toe ? (x, y, z) => vec(lo.x + x * step[0], lo.y + y * step[1], lo.z + z * step[2])
      : (x, y, z) => vec(x * 0.088 - 1.6, y * 0.14 - 1.33, z < 22 ? z * 0.07 - 1.8 : z < 55 ? (z - 11) * 0.14 - 1.8 : 4.22 + (z - 54) * 0.36)
  const apart = []                            // from each corner to the toe, or to the nearest one
  for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) f[(x * ny + y) * nz + z] = field(which, spot(x, y, z))
  for (let x = 0; x < nx - 1; x++) for (let y = 0; y < ny - 1; y++) for (let z = 0; z < nz - 1; z++) {
    const a = (x * ny + y) * nz + z
    let inside = 0
    for (let c = 0; c < 8; c++) if (f[a + (c & 1) + (c >> 1 & 1) * nz + (c >> 2) * ny * nz] < 0) inside++
    if (inside === 0 || inside === 8) continue
    const p = lerp(spot(x, y, z), spot(x + 1, y + 1, z + 1), 0.5)
    if (toe && offToe(which, p) > REACH + 0.2) { apart[a] = 9; continue }
    for (let k = 0; k < (rock ? 5 : 2); k++) { const g = uphill(which, p); p.addScaledVector(g, -field(which, p) / max(0.05, g.dot(g))) }
    name[a] = mesh.corners
    const q = uphill(which, p).normalize()
    if (rock) mesh.corner(vec(p.x * 0.07, p.y * 0.058, p.z * 0.062), vec(q.x / 0.07, q.y / 0.058, q.z / 0.062).normalize(), 3, 0, 0, 0)
    else if (!toe) { apart[a] = min(...TOES.map((_, i) => offToe(i, p))); mesh.corner(p, q, 0, 0, 0, 0) }
    else {
      // How much of the toe's bend this skin takes.
      const t = TOES[which], d = t.b.clone().sub(t.a), along = p.clone().sub(t.a).dot(d) / d.dot(d), near = apart[a] = offToe(which, p), w = smooth(1.25 - near * 4)
      mesh.corner(p, q, 0, which, w * smooth((along + 0.18) / 0.8), w)
    }
  }
  const steps = [ny * nz, nz, 1]
  for (let x = 1; x < nx - 1; x++) for (let y = 1; y < ny - 1; y++) for (let z = 1; z < nz - 1; z++) {
    const a = (x * ny + y) * nz + z
    for (let d = 0; d < 3; d++) {
      if (f[a] < 0 === f[a + steps[d]] < 0) continue
      const s = steps[(d + 1) % 3], t = steps[(d + 2) % 3], ring = [a - s - t, a - t, a, a - s]
      // The palm ends where a toe takes over, and a toe where the palm lies bare.
      if (toe ? ring.some(c => apart[c] > REACH + 0.08) : !rock && ring.every(c => apart[c] < REACH - 0.02)) continue
      for (const c of f[a] < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) mesh.e.push(name[ring[c]])
    }
  }
}

// An ear of corn: ten rows of big plump kernels round a cob, tip up, 21 cm long.
function ear(u, t) {
  const body = (t > 0.35 ? sqrt(max(0, 1 - ((t - 0.35) / 0.66) ** 2)) : 1 - 0.22 * ((0.35 - t) / 0.35) ** 2) * 0.04
  const row = floor(u * 10), across = (u * 10 - row) * 2 - 1, down = t * 11 + 0.5 * (row % 2), deep = (down - floor(down)) * 2 - 1
  const fat = max(0, 1 - across * across * abs(across)) * max(0, 1 - deep ** 4), r = body * (0.86 + 0.19 * sqrt(fat))
  return vec(r * cos(u * 6.2831853), t * 0.21 - 0.105, r * sin(u * 6.2831853))
}
function corn(mesh) {
  let first = mesh.corners
  for (let r = 0; r < 70; r++) for (let s = 0; s < 60; s++) {
    const u = s / 60, t = r / 69
    const a = ear(u + 0.004, t).sub(ear(u - 0.004, t)), b = ear(u, min(1, t + 0.006)).sub(ear(u, max(0, t - 0.006)))
    mesh.corner(ear(u, t), r === 69 ? vec(0, 1, 0) : b.cross(a).normalize(), 4, u, t, 0)
    const n = (s + 1) % 60
    if (r < 69) for (const o of [s, s + 60, n, n, s + 60, n + 60]) mesh.e.push(first + r * 60 + o)
  }
  // The stalk, then husk leaves that hug the ear and curl away at their points.
  first = mesh.corners
  const w = [0, 0.013, 0.0145, 0.025, 0.0385]
  for (let r = 0; r < 5; r++) for (let s = 0; s < 9; s++) {
    const a = s * 0.7853982
    mesh.corner(vec(w[r] * cos(a), -0.142 + 0.0105 * r, w[r] * sin(a)), vec(cos(a), r === 0 ? -2 : -0.2, sin(a)).normalize(), 5, s / 8, 0.1, 0)
    if (r < 4 && s < 8) for (const o of [0, 9, 1, 1, 9, 10]) mesh.e.push(first + r * 9 + s + o)
  }
  for (let l = 0; l < 6; l++) {
    const turn = l * 1.0472 + 0.35 * sin(l * 3), long = 0.115 + 0.03 * sin(l * 2.3 + 1)
    for (const face of [1, -1]) {
      first = mesh.corners
      for (let r = 0; r < 10; r++) for (let s = 0; s < 5; s++) {
        const t = r / 9, c = s * 0.5 - 1, half = 0.66 * sqrt(1 - t * t * t) * (0.75 + 0.45 * t), a = turn + c * half
        const flare = smooth((t - 0.45) / 0.55)
        const r0 = 0.032 + 0.014 * smooth(t * 2.2) + 0.024 * flare * flare + 0.0012 * l - 0.003 * c * c - 0.0006 * (1 - face)
        mesh.corner(vec(r0 * cos(a), -0.108 + long * t - 0.012 * flare * flare, r0 * sin(a)),
          vec(cos(a), -0.1 - 1.1 * flare, sin(a)).normalize().multiplyScalar(face), 5, c * 0.5 + 0.5, t, 1)
        if (r < 9 && s < 4) for (const o of face > 0 ? [0, 5, 1, 1, 5, 6] : [0, 1, 5, 1, 6, 5]) mesh.e.push(first + r * 5 + s + o)
      }
    }
  }
}

// The basket and the foot of the cairn: a profile turned about its middle.
// Each row: radius, height, outward normal, material and place within it.
const CAIRN = [[0.206, -0.09, 1, 0, 9, 0], [0.212, 0.03, 1, 0, 9, 0.4], [0.206, 0.085, 0.92, 0.39, 9, 0.6], [0.186, 0.118, 0.55, 0.83, 9, 0.8], [0.1, 0.129, 0.05, 0.99, 9, 0.9], [0, 0.131, 0, 1, 9, 1]]
const BASKET = [
  [0.126, -0.07, 0.98, -0.2, 6, 0], [0.15, 0.05, 0.98, -0.2, 6, 0.36], [0.172, 0.15, 0.98, -0.2, 6, 0.66], [0.185, 0.22, 0.99, -0.14, 6, 0.86], [0.19, 0.272, 1, -0.08, 6, 1],
  ...Array.from({ length: 9 }, (_, j) => { const t = (j * 32 - 90) * 0.0174533; return [0.194 + 0.018 * cos(t), 0.293 + 0.018 * sin(t), cos(t), sin(t), 7, j * 0.125] }),
  [0.18, 0.284, -0.98, 0.2, 8, 1], [0.136, 0.1, -0.98, 0.2, 8, 0.1], [0.135, 0.1, 0, 1, 8, 0.1], [0, 0.1, 0, 1, 8, 0]]
// Slightly uneven, as if by hand: the rim lifts at two ends and the stone has corners.
function turned(basket, a, r, y) {
  if (basket) {
    const w = r * (1 + 0.012 * sin(a * 3 + 0.7))
    return vec(w * cos(a), y + max(0, y - 0.1) * 0.11 * cos(a * 2 + 0.6), w * sin(a))
  }
  const w = r * (0.97 + 0.045 * sin(a * 2 + 0.4) + 0.03 * sin(a * 5 + 1) + 0.012 * sin(a * 11))
  return vec(w * cos(a), y + (y > 0 ? 0.02 * w * sin(a + 1) : 0), w * sin(a))
}
function revolve(basket, mesh) {
  const rows = basket ? BASKET : CAIRN, first = mesh.corners
  rows.forEach(([radius, y, nr, ny, kind, at], r) => {
    for (let s = 0; s < 49; s++) {
      const u = s / 48, a = u * 6.2831853
      mesh.corner(turned(basket, a, radius, y), vec(nr * cos(a), ny, nr * sin(a)), kind, u, at, 0)
      if (r + 1 < rows.length && s < 48 && rows[r + 1][4] === kind) for (const o of [0, 49, 1, 1, 49, 50]) mesh.e.push(first + r * 49 + s + o)
    }
  })
}

// Every mesh in one buffer: ten numbers a corner, and [first index, count] for each PART.
// `more` are drawing functions for further parts, such as those in gear.js.
export function shapes(more = []) {
  const mesh = new Mesh()
  mesh.part(m => { for (let i = -1; i < 4; i++) skin(i, m) })
  mesh.part(m => skin(ROCK, m))
  mesh.part(corn)
  mesh.part(m => revolve(true, m))
  mesh.part(m => revolve(false, m))
  mesh.part(m => {
    const first = m.corners
    for (let c = 0; c < 4; c++) m.corner(vec((c % 2) * 2 - 1, 0, 1 - (c >> 1) * 2), vec(0, 1, 0), 10, 0, 0, 0)
    for (const o of [0, 1, 2, 2, 1, 3]) m.e.push(first + o)
  })
  for (const draw of more) mesh.part(draw)
  return { corners: new Float32Array(mesh.v), index: new Uint16Array(mesh.e), parts: mesh.parts }
}
