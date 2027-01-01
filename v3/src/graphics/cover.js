// What stands behind a house, a hill or an island is not in the picture, and yet it used to be drawn:
// in the village street that was more than half of everything. Here the big faces of what hides are
// drawn into a very small picture that holds nothing but how near they are, by the processor, in a
// fraction of a millisecond. Whatever lies behind it with all of its box is left out of this one frame.
//
// Nothing may ever be missing from the picture, so every doubt speaks for drawing: faces count for a
// little further away than they are, boxes for a little wider, and the ground for a little lower.
//
// THE RULE: whoever adds something big to the world tells `Cover` its box, see `behind`, and what it
// hides, see `veil`. See tests/cover.test.js.
const { abs, ceil, floor, max, min, hypot } = Math
const NEAR = 0.15, LONG = 144        // metres before the eye; cells along the longer side
const WHOLE = 0.98                   // what two neighbours must reach towards each other, in cells
export const LEAST = 0.8             // square metres a triangle must have to be worth it

const SIZE = 15                      // numbers for a face: four corners, the last one NaN for a triangle, and the way it looks

// The big faces of a shape. Two triangles that make one flat four-sided face count as one: half the work.
export function faces(position, index, least = LEAST) {
  const all = [], edges = new Map(), spot = i => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]], name = p => p.map(v => Math.round(v * 200)).join()
  const cross = (a, b, c) => { const [x, y, z] = a, ux = b[0] - x, uy = b[1] - y, uz = b[2] - z, vx = c[0] - x, vy = c[1] - y, vz = c[2] - z; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3
    const ax = position[a], ay = position[a + 1], az = position[a + 2], ux = position[b] - ax, uy = position[b + 1] - ay, uz = position[b + 2] - az, vx = position[c] - ax, vy = position[c + 1] - ay, vz = position[c + 2] - az
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, big = x * x + y * y + z * z
    if (big < least * least) continue
    const t = { p: [spot(index[i]), spot(index[i + 1]), spot(index[i + 2])], n: [x, y, z], size: Math.sqrt(big), four: null }, keys = t.p.map(name)
    for (let j = 0; j < 3; j++) {
      // The same edge the other way round: two that lie side by side.
      const o = edges.get(keys[(j + 1) % 3] + '|' + keys[j])
      if (!o || o.t.four || dot(t.n, o.t.n) < 0.99999 * t.size * o.t.size) continue
      const [a, b, c] = [t.p[j], t.p[(j + 1) % 3], t.p[(j + 2) % 3]], q = [a, o.t.p[(o.j + 2) % 3], b, c]
      if (abs(dot(t.n, q[1].map((v, i) => v - a[i]))) > 0.01 * t.size || q.some((p, i) => dot(cross(p, q[(i + 1) % 4], q[(i + 2) % 4]), t.n) <= 0)) continue
      o.t.p = q; o.t.size += t.size; o.t.n = o.t.n.map((v, i) => v + t.n[i]); o.t.four = t.four = true
      break
    }
    if (t.four) continue
    all.push(t)
    for (let j = 0; j < 3; j++) edges.set(keys[j] + '|' + keys[(j + 1) % 3], { t, j })
  }
  return new Float32Array(all.filter(t => t.size >= 2 * least).flatMap(({ p: [a, b, c, d = [NaN, NaN, NaN]], n }) => [...a, ...b, ...c, ...d, ...n]))
}
// A floor that hides from both sides, from its corners [x, y, z] in a ring.
export function floorOf(ring) {
  const out = []
  for (let i = 1; i + 1 < ring.length; i++) for (const [a, b, c, up] of [[ring[0], ring[i], ring[i + 1], 1], [ring[0], ring[i + 1], ring[i], -1]]) out.push(...a, ...b, ...c, NaN, NaN, NaN, 0, up, 0)
  return new Float32Array(out)
}
// The ground under a square of `n` by `n` corners, `step` metres apart, with a corner only every
// `wide`: let down until it lies nowhere above the real one, whichever of its meshes is drawn.
export function under(x, z, step, n, high, wide = 5) {
  const m = (n - 1) / wide, side = m + 1, y = new Float32Array(side * side), sink = new Float32Array(side * side)
  for (let a = 0; a < side; a++) for (let b = 0; b < side; b++) y[a * side + b] = high(a * wide, b * wide)
  for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) {
    const k = a * side + b, p = y[k], q = y[k + 1], r = y[k + side], s = y[k + side + 1]
    let deep = 0
    for (let c = 0; c <= wide; c++) for (let d = 0; d <= wide; d++) {
      const u = c / wide, w = d / wide, flat = u + w <= 1 ? p + (r - p) * u + (q - p) * w : s + (r - s) * (1 - w) + (q - s) * (1 - u)
      deep = max(deep, flat - high(a * wide + c, b * wide + d))
    }
    if (deep) for (const j of [k, k + 1, k + side, k + side + 1]) sink[j] = max(sink[j], deep)
  }
  const out = [], put = (...corners) => {
    const [a, b, c] = corners, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i])
    out.push(...a, ...b, ...c, NaN, NaN, NaN, u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
  }
  // Under the sea it gives way with distance, see landVert.
  const at = (a, b, less = 0) => { const h = y[a * side + b] - sink[a * side + b]; return [x + a * wide * step, h - (h < 0 ? 3 : 0) - less, z + b * wide * step] }
  for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) {
    const p = at(a, b), q = at(a, b + 1), r = at(a + 1, b), s = at(a + 1, b + 1)
    if (max(p[1], q[1], r[1], s[1]) < 0) continue
    put(p, q, r); put(r, q, s)
  }
  // A hem all around, so that nobody looks between two squares; it looks outwards.
  const deep = 0.5 + 0.02 * step * (n - 1), hem = (a, b, c, d) => { const p = at(a, b), q = at(c, d); if (max(p[1], q[1]) < 0) return; const e = at(a, b, deep), f = at(c, d, deep); put(p, q, e); put(e, q, f) }
  for (let i = 0; i < m; i++) { hem(0, i, 0, i + 1); hem(m, i + 1, m, i); hem(i + 1, 0, i, 0); hem(i, m, i + 1, m) }
  return new Float32Array(out)
}

export class Cover {
  constructor() {
    this.m = new Float64Array(12); this.wide = this.high = 0
    // How near the nearest is in each cell, and how far it reaches from there: left, right, up, down.
    this.near = this.reach = null
    this.x = new Float64Array(8); this.y = new Float64Array(8); this.i = new Float64Array(8)          // the corners of a face on the small picture, and one over how far they are
    this.c = new Float64Array(12); this.p = new Float64Array(24); this.drawn = this.whose = this.last = 0
  }
  // A new picture, seen by this camera.
  begin(camera) {
    const { elements: p } = camera.projectionMatrix, { elements: v } = camera.matrixWorldInverse, { m } = this, { aspect } = camera
    const w = aspect >= 1 ? LONG : max(32, ceil(LONG * aspect)), h = aspect >= 1 ? max(32, ceil(LONG / aspect)) : LONG
    // One more cell all around than one sees: a cell counts as covered by its middle, and only the
    // cells beside it tell when an edge runs through it. At the rim of the picture there must be some too.
    if (w + 2 !== this.wide || h + 2 !== this.high) {
      this.wide = w + 2; this.high = h + 2; const all = this.wide * this.high
      this.near = new Float32Array(all); this.reach = new Float32Array(all * 4); this.owner = new Uint16Array(all); this.tops = new Float32Array(this.wide); this.ends = new Float32Array(this.wide)
    } else this.near.fill(0)
    for (let r = 0; r < 3; r++) { const q = r === 2 ? 3 : r; for (let c = 0; c < 4; c++) m[r * 4 + c] = p[q] * v[c * 4] + p[q + 4] * v[c * 4 + 1] + p[q + 8] * v[c * 4 + 2] + p[q + 12] * v[c * 4 + 3] }
    const { elements: e } = camera.matrixWorld
    this.ex = e[12]; this.ey = e[13]; this.ez = e[14]; this.drawn = 0; this.last = 1
  }
  // Whether a ball can be in the picture at all.
  sees(x, y, z, r) {
    const { m } = this, w = m[8] * x + m[9] * y + m[10] * z + m[11], a = m[0] * x + m[1] * y + m[2] * z + m[3], b = m[4] * x + m[5] * y + m[6] * z + m[7]
    if (w < -r) return false
    const p = r * hypot(m[0], m[1], m[2]) + r, q = r * hypot(m[4], m[5], m[6]) + r
    return a - w < p && -a - w < p && b - w < q && -b - w < q
  }
  // What hides: what `faces` makes, where they stand in the world, and to whom they belong. Between two
  // faces of one house there are only small ones, which are not looked at, like the depth of a window;
  // between two houses there may be an alley.
  veil(list, whose = ++this.last) {
    this.whose = whose
    const { m, c, p, ex, ey, ez } = this, { x, y, i } = this, W = this.wide / 2 - 1, H = this.high / 2 - 1
    for (let k = 0; k < list.length; k += SIZE) {
      if ((ex - list[k]) * list[k + 12] + (ey - list[k + 1]) * list[k + 13] + (ez - list[k + 2]) * list[k + 14] <= 0) continue
      const many = list[k + 9] === list[k + 9] ? 4 : 3
      let n = 0, beside = 15
      for (let j = 0; j < many; j++) {
        const a = list[k + j * 3], b = list[k + j * 3 + 1], d = list[k + j * 3 + 2]
        const u = c[j * 3] = m[0] * a + m[1] * b + m[2] * d + m[3], v = c[j * 3 + 1] = m[4] * a + m[5] * b + m[6] * d + m[7], w = c[j * 3 + 2] = m[8] * a + m[9] * b + m[10] * d + m[11]
        if (w >= NEAR) n++
        beside &= (u > w ? 1 : 0) | (-u > w ? 2 : 0) | (v > w ? 4 : 0) | (-v > w ? 8 : 0)
      }
      if (!n || beside) continue
      let s = c
      if (n < many) {
        // Cut off what is behind the eye.
        n = 0; s = p
        for (let j = 0; j < many; j++) {
          const a = j * 3, b = (j + 1) % many * 3, u = c[a + 2], w = c[b + 2]
          if (u >= NEAR) { p[n * 3] = c[a]; p[n * 3 + 1] = c[a + 1]; p[n * 3 + 2] = u; n++ }
          if (u >= NEAR !== w >= NEAR) { const t = (NEAR - u) / (w - u); p[n * 3] = c[a] + (c[b] - c[a]) * t; p[n * 3 + 1] = c[a + 1] + (c[b + 1] - c[a + 1]) * t; p[n * 3 + 2] = NEAR; n++ }
        }
      }
      for (let j = 0; j < n; j++) { const q = 1 / s[j * 3 + 2]; x[j] = (s[j * 3] * q + 1) * W + 1; y[j] = (1 - s[j * 3 + 1] * q) * H + 1; i[j] = q }
      this.fill(n)
    }
  }
  // How `i` changes along the picture: over the largest of the triangles the face is made of.
  slope(n) {
    const { x, y, i } = this
    let best = 0, A = 0, B = 0
    for (let j = 1; j + 1 < n; j++) {
      const ux = x[j] - x[0], uy = y[j] - y[0], vx = x[j + 1] - x[0], vy = y[j + 1] - y[0], d = ux * vy - vx * uy
      if (abs(d) <= best) continue
      best = abs(d); A = ((i[j] - i[0]) * vy - (i[j + 1] - i[0]) * uy) / d; B = (ux * (i[j + 1] - i[0]) - vx * (i[j] - i[0])) / d
    }
    this.A = A; this.B = B
    return best > 1e-7
  }
  fill(n) {
    const { x, y, i, near, wide, reach, owner, whose, tops, ends } = this
    let top = 1e9, end = -1e9, left = 1e9, right = -1e9, least = 1e9
    for (let j = 0; j < n; j++) { if (y[j] < top) top = y[j]; if (y[j] > end) end = y[j]; if (x[j] < left) left = x[j]; if (x[j] > right) right = x[j]; if (i[j] < least) least = i[j] }
    const r0 = max(0, ceil(top - 0.5)), r1 = min(this.high - 1, ceil(end - 0.5) - 1), l0 = max(0, ceil(left - 0.5)), l1 = min(wide - 1, ceil(right - 0.5) - 1)
    if (r0 > r1 || l0 > l1 || !this.slope(n)) return
    this.drawn++
    // From where to where it goes in each column.
    for (let c = l0; c <= l1; c++) { tops[c] = 1e9; ends[c] = -1e9 }
    for (let j = 0, k = n - 1; j < n; k = j++) {
      const a = x[j] < x[k] ? j : k, b = a === j ? k : j, c1 = min(l1, ceil(x[b] - 0.5) - 1), c0 = max(l0, ceil(x[a] - 0.5)), m = (y[b] - y[a]) / (x[b] - x[a])
      for (let c = c0, q = y[a] + m * (c0 + 0.5 - x[a]); c <= c1; c++, q += m) { if (q < tops[c]) tops[c] = q; if (q > ends[c]) ends[c] = q }
    }
    const { A, B } = this, lift = i[0] - A * x[0] - B * y[0] - (abs(A) + abs(B)) / 2
    for (let r = r0; r <= r1; r++) {
      const at = r + 0.5
      let a = 1e9, b = -1e9
      for (let j = 0, k = n - 1; j < n; k = j++) if (y[j] > at !== y[k] > at) { const q = x[j] + (x[k] - x[j]) * (at - y[j]) / (y[k] - y[j]); if (q < a) a = q; if (q > b) b = q }
      const c0 = max(l0, ceil(a - 0.5)), c1 = min(l1, floor(b - 0.5))
      let v = lift + A * (c0 + 0.5) + B * at, k = r * wide + c0
      for (let c = c0; c <= c1; c++, k++, v += A) {
        const w = v > least ? v : least
        if (w > near[k]) { near[k] = w; owner[k] = whose; const q = k * 4; reach[q] = c + 0.5 - a; reach[q + 1] = b - c - 0.5; reach[q + 2] = at - tops[c]; reach[q + 3] = ends[c] - at }
      }
    }
  }
  // Whether everything inside this box, low corner to high corner, is behind what hides, or beside the picture.
  behind(x0, y0, z0, x1, y1, z1) {
    const { m, ex, ey, ez, p } = this, W = this.wide / 2 - 1, H = this.high / 2 - 1
    let beside = 31, close = false
    for (let k = 0; k < 8; k++) {
      const a = k & 1 ? x1 : x0, b = k & 2 ? y1 : y0, c = k & 4 ? z1 : z0, w = m[8] * a + m[9] * b + m[10] * c + m[11], u = m[0] * a + m[1] * b + m[2] * c + m[3], v = m[4] * a + m[5] * b + m[6] * c + m[7]
      beside &= (u > w ? 1 : 0) | (-u > w ? 2 : 0) | (v > w ? 4 : 0) | (-v > w ? 8 : 0) | (w < 0 ? 16 : 0)
      if (w < NEAR) { close = true; continue }
      const q = 1 / w
      p[k * 3] = (u * q + 1) * W + 1; p[k * 3 + 1] = (1 - v * q) * H + 1; p[k * 3 + 2] = q
    }
    if (beside) return true
    if (close) return false
    return (ex >= x0 && ex <= x1 || this.lost(ex < x0 ? 0 : 1, 2, 4)) && (ey >= y0 && ey <= y1 || this.lost(ey < y0 ? 0 : 2, 1, 4)) && (ez >= z0 && ez <= z1 || this.lost(ez < z0 ? 0 : 4, 1, 2))
  }
  within({ min: a, max: b }) { return this.behind(a.x, a.y, a.z, b.x, b.y, b.z) }
  // One side of the box, a cell wider all around, against the small picture.
  lost(k, s, t) {
    const { p, x, y, i, near, wide, high, reach, owner } = this
    let top = 1e9, end = -1e9, most = 0
    for (let j = 0; j < 4; j++) { const q = (k + (j === 1 || j === 2 ? s : 0) + (j > 1 ? t : 0)) * 3; x[j] = p[q]; y[j] = p[q + 1]; i[j] = p[q + 2]; if (y[j] < top) top = y[j]; if (y[j] > end) end = y[j]; if (i[j] > most) most = i[j] }
    const steep = this.slope(4), A = steep ? this.A : 0, B = steep ? this.B : 0, lift = steep ? i[0] - A * x[0] - B * y[0] + (abs(A) + abs(B)) / 2 : most
    const r0 = max(0, floor(top) - 1), r1 = min(high - 1, floor(end) + 1)
    for (let r = r0; r <= r1; r++) {
      // As far as it reaches between the row before and the row after.
      const u = r - 1, v = r + 2
      let a = 1e9, b = -1e9
      for (let j = 0, l = 3; j < 4; l = j++) {
        if (y[j] >= u && y[j] <= v) { if (x[j] < a) a = x[j]; if (x[j] > b) b = x[j] }
        for (let e = u; e <= v; e += 3) if (y[j] > e !== y[l] > e) { const q = x[j] + (x[l] - x[j]) * (e - y[j]) / (y[l] - y[j]); if (q < a) a = q; if (q > b) b = q }
      }
      const c0 = max(0, floor(a) - 1), c1 = min(wide - 1, floor(b) + 1)
      let w = lift + A * (c0 + 0.5) + B * (r + 0.5)
      for (let c = c0, q = r * wide + c0; c <= c1; c++, q++, w += A) { const h = near[q]; 
        if (!(h > 0) || h < (w < most ? w : most)) return false
        // Between two cells there may be a gap too thin for either: an alley far away.
        if (c < c1 && owner[q] !== owner[q + 1] && reach[q * 4 + 1] + reach[q * 4 + 4] < WHOLE || r < r1 && owner[q] !== owner[q + wide] && reach[q * 4 + 3] + reach[(q + wide) * 4 + 2] < WHOLE) return false
      }
    }
    return true
  }
}

// Asks all that is in the valley's picture whether it is hidden, and leaves it out of the picture
// about to be made: `look` gives back what brings it back. Shadows and mirrors are drawn before.
export class Hiding {
  constructor() {
    this.cover = new Cover(); this.on = true; this.away = []; this.ms = 0
    const { cover, away } = this, off = (o, x0, y0, z0, x1, y1, z1) => {
      if (Array.isArray(o)) { if (cover.behind(x0, y0, z0, x1, y1, z1)) for (const m of o) if (m.visible) { m.visible = false; away.push(m) } } else if (o.visible && cover.behind(x0, y0, z0, x1, y1, z1)) { o.visible = false; away.push(o) }
    }
    this.off = {
      bounds: off,
      box: (o, { min: a, max: b }) => off(o, a.x, a.y, a.z, b.x, b.y, b.z),
      // A Huahua with its ears, tail and what it holds.
      dog: ({ skin, ink, disc, things }, x, y, z) => off([skin, ink, disc, ...things.flatMap(e => e.drawn ?? [])], x - 1.1, y - 0.4, z - 1.1, x + 1.1, y + 1.9, z + 1.1)
    }
  }
  look(camera, valley, ...all) {
    const { cover, off, away } = this
    away.length = 0
    // In the caves nothing of this is drawn anyway.
    if (this.on && !valley.deep) {
      const start = performance.now()
      // The houses first: they hide a good deal of the ground.
      all = [...all, valley].filter(Boolean)
      cover.begin(camera)
      for (const a of all) a.veil?.(cover)
      for (const a of all) a.behind?.(off)
      this.ms = performance.now() - start
    }
    valley?.settle?.()
    return () => { for (const o of away) o.visible = true }
  }
}
