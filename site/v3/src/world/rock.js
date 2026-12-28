import { perlin2 } from './noise.js'

// Hollow hills of rock. A plan names the crags outside and the chambers inside; from it comes one
// grid of numbers, metre by metre, that says how deep in the stone a place is. What is seen and what
// is bumped into are both read from that grid, so they agree. Everything is in the hill's own square:
// height 0 is the level ground around it.
//   crags   [x, z, radius, height, how steep]
//   rooms   { at: [x, z], wide: [rx, rz], floor, up }        a chamber, `up` metres high
//   ways    { from: [x, z, floor, r], to: [x, z, floor, r], up, open, slick }   a passage; `open`: how
//           much of it at its beginning lies before the hill; `slick`: one slides on it, from where on
//   holes   [x, z, r, from which height]      through the roof
//   path    [[x, z, height], …]               a way up outside, two metres wide
//   dips    [x, z, r, how deep]               a hollow in the floor, for water
//   days    [x, y, z, r, how bright]          where daylight comes in
//   glows   [x, y, z, r, [red, green, blue]]  light that is painted onto the walls
//   ground  (x, z) => how high the land really lies there
const { sin, cos, abs, hypot, max, min, floor, sqrt, PI } = Math
const clamp = (v, a, b) => max(a, min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const both = (a, b, k) => { const h = max(0, k - abs(a - b)) / k; return max(a, b) + h * h * k / 4 }
export const rgb = hex => [16, 8, 0].map(s => parseInt(hex, 16) >> s & 255)
export const dice = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
const HALF = 40, N = HALF * 2 + 1, DEEP = -4, ROOF = 1.7, PLAY = 0.3   // PLAY: how far one is kept off the stone

// How far along a way a place is, 0 to 1, and how far from its middle line.
function beside({ from: [ax, az], to: [bx, bz] }, x, z) {
  const u = bx - ax, w = bz - az, t = clamp(((x - ax) * u + (z - az) * w) / (u * u + w * w), 0, 1)
  return [t, hypot(x - ax - u * t, z - az - w * t)]
}
// The boxes in which it is dark, for plan.js.
export function dark({ rooms, ways }) {
  const all = []
  for (const { at: [x, z], wide: [a, b], floor: f, up } of rooms) for (const [p, q] of [[0.9, 0.42], [0.7, 0.7], [0.42, 0.9]]) all.push([x - a * p, z - b * q, x + a * p, z + b * q, f - 0.8, f + up])
  for (const { from, to, up, open = 0 } of ways) {
    const n = Math.ceil(hypot(to[0] - from[0], to[1] - from[1]) / 1.6)
    for (let i = 0; i <= n; i++) { const t = i / n; if (open && t < open + 0.25) continue; const [x, z, f, r] = from.map((v, k) => mix(v, to[k], t)); all.push([x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, f - 0.8, f + up]) }
  }
  return all
}

export class Rock {
  constructor(plan) {
    const { rooms, ways, crags, holes = [], dips = [], seed = 1, ground = () => 0 } = plan
    Object.assign(this, { plan, seed, ground })
    this.high = new Float32Array(N * N); this.low = new Float32Array(N * N); this.land = new Float32Array(N * N)   // the land is slow to ask
    let most = 0
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { most = max(most, this.high[i * N + j] = this.hill(i - HALF, j - HALF)); this.land[i * N + j] = ground(i - HALF, j - HALF) }
    this.tall = Math.ceil(most) + 2 - DEEP
    // How far into the open a place in the cave is; far from any chamber nobody asks.
    this.open = new Map()
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = i - HALF, z = j - HALF, near = []
      let sum = 0, all = 0
      const weigh = (s, f) => { const w = Math.exp(clamp(2.4 * s, -30, 30)); sum += w * f; all += w }
      for (const o of rooms) {
        const { at: [a, b], wide: [rx, rz], floor: f, up } = o, u = x - a, w = z - b, k = hypot(u / rx, w / rz), ry = up / 1.35
        weigh((1 - k) * min(rx, rz), f)
        if (k < 1 + 2.5 / min(rx, rz)) near.push(y => { const v = y - f - ry * 0.35, p = hypot(u / rx, v / ry, w / rz), q = hypot(u / rx / rx, v / ry / ry, w / rz / rz); return p < 0.05 ? min(rx, ry, rz) : p * (1 - p) / q })
      }
      for (const o of ways) {
        const [t, d] = beside(o, x, z), f = mix(o.from[2], o.to[2], t), r = mix(o.from[3], o.to[3], t), ry = o.up / 1.5
        weigh(r - d, f)
        if (d < r + 2.5) near.push(y => { const v = y - f - ry * 0.5, p = hypot(d / r, v / ry), q = hypot(d / r / r, v / ry / ry); return p < 0.05 ? min(r, ry) : p * (1 - p) / q })
      }
      for (const [a, b, r, from] of holes) { const d = hypot(x - a, z - b); if (d < r + 2.5) near.push(y => min(r - d, y - from)) }
      this.low[i * N + j] = sum / all - dips.reduce((n, [a, b, r, deep]) => n + deep * smooth(1.6 * (1 - hypot(x - a, z - b) / r)), 0) + 0.07 * perlin2(seed + 5, x * 0.45, z * 0.45)
      if (!near.length) continue
      const line = new Float32Array(this.tall)
      for (let k = 0; k < this.tall; k++) {
        const y = k + DEEP
        let g = -9
        for (const at of near) g = both(g, at(y), 1.2)
        if (g > -2) g += 0.62 * perlin2(seed + 2, x * 0.31 + y * 0.19, z * 0.31 - y * 0.24) + 0.34 * perlin2(seed + 3, x * 0.71 - y * 0.4, z * 0.71 + y * 0.52)
        line[k] = g
      }
      this.open.set(i * N + j, line)
    }
  }
  // The outside: crags that run into each other, stone in layers, and enough of it over every chamber.
  hill(x0, z0) {
    const { crags, rooms, ways, path = [] } = this.plan, { seed } = this
    const x = x0 + 2.6 * perlin2(seed, x0 * 0.11, z0 * 0.11) + 0.9 * perlin2(seed + 1, x0 * 0.33, z0 * 0.33), z = z0 + 2.6 * perlin2(seed + 7, x0 * 0.11, z0 * 0.11) + 0.9 * perlin2(seed + 8, x0 * 0.33, z0 * 0.33)
    let h = DEEP
    for (const [a, b, r, high, steep = 3] of crags) { const d = hypot(x - a, z - b) / r; if (d < 1.6) h = both(h, high * (1 - d ** steep), 1.6) }
    for (const { at: [a, b], wide: [rx, rz], floor: f, up } of rooms) { const d = hypot((x - a) / (rx + 3.4), (z - b) / (rz + 3.4)); if (d < 1.6) h = both(h, (f + up + ROOF) * (1 - d ** 5), 1.6) }
    for (const o of ways) { const [t, d] = beside(o, x, z), k = d / (mix(o.from[3], o.to[3], t) + 3); if (k < 1.6 && t >= (o.open ?? 0)) h = both(h, (mix(o.from[2], o.to[2], t) + o.up + ROOF) * (1 - k ** 5), 1.6) }
    if (h > 0.5) h += 0.36 * sin(h * 2.1 + 2 * perlin2(seed + 4, x0 * 0.07, z0 * 0.07)) + 0.55 * perlin2(seed + 6, x0 * 0.27, z0 * 0.27)
    // The path is cut into it.
    let best = 9, at = 0
    for (let i = 1; i < path.length; i++) { const [t, d] = beside({ from: path[i - 1], to: path[i] }, x0, z0); if (d < best) { best = d; at = mix(path[i - 1][2], path[i][2], t) } }
    if (best < 3) h = mix(at, h, smooth((best - 1.3) / 1.6))
    return max(DEEP, h)
  }
  // The numbers between the corners of the grid.
  flat(grid, x, z) {
    const p = clamp(x + HALF, 0, N - 1.001), q = clamp(z + HALF, 0, N - 1.001), i = floor(p), j = floor(q), u = p - i, w = q - j, k = i * N + j
    return (grid[k] * (1 - w) + grid[k + 1] * w) * (1 - u) + (grid[k + N] * (1 - w) + grid[k + N + 1] * w) * u
  }
  top(x, z) { return this.flat(this.high, x, z) }
  floor(x, z) { return this.flat(this.low, x, z) }
  steep(grid, x, z) { return hypot(this.flat(grid, x + 0.5, z) - this.flat(grid, x - 0.5, z), this.flat(grid, x, z + 0.5) - this.flat(grid, x, z - 0.5)) }
  hollow(x, y, z) {
    const p = clamp(x + HALF, 0, N - 1.001), q = clamp(z + HALF, 0, N - 1.001), r = clamp(y - DEEP, 0, this.tall - 1.001), i = floor(p), j = floor(q), k = floor(r), t = r - k
    const at = (a, b) => { const l = this.open.get((i + a) * N + j + b); return l ? l[k] * (1 - t) + l[k + 1] * t : -3 }
    return (at(0, 0) * (1 - q + j) + at(0, 1) * (q - j)) * (1 - p + i) + (at(1, 0) * (1 - q + j) + at(1, 1) * (q - j)) * (p - i)
  }
  // Where the ceiling is over a place in the cave, or null in the stone; Infinity under the sky.
  ceiling(x, z, play = 0) {
    const from = this.floor(x, z), top = this.top(x, z)
    if (this.hollow(x, max(from, 0) + 0.7, z) < play) return null
    for (let y = max(from, 0) + 0.7; ; y += 0.25) { if (y > top) return Infinity; if (this.hollow(x, y, z) < play) return y - 0.12 }
  }
  // How much daylight reaches a place in the cave: from .27, the dark, to 1.
  day(x, y, z) { let a = 0.27; for (const [p, q, r, far, bright] of this.plan.days) a = max(a, mix(0.27, bright, smooth(1.15 * (1 - hypot(x - p, y - q, z - r) / far)))); return a }
  shine(colour, x, y, z) {
    let c = colour
    for (const [p, q, r, far, tint] of this.plan.glows ?? []) { const s = max(0, 1 - hypot(x - p, y - q, z - r) / far); if (s) c = c.map((v, i) => min(255, v * (1 + (tint[i] - 0.45) * 1.5 * s * s) + 60 * tint[i] * s * s)) }
    return c
  }

  // The picture: one corner in every cell the surface goes through, and a square across every edge.
  draw(shell, inside, paint, crisp = 0.55) {
    const { tall, high, low, open } = this, many = N * N * tall, deep = new Float32Array(many), id = (i, j, k) => (i * N + j) * tall + k
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const c = i * N + j, h = high[c], f = low[c], line = open.get(c), s = hypot(high[min(N - 1, i + 1) * N + j] - high[max(0, i - 1) * N + j], high[i * N + min(N - 1, j + 1)] - high[i * N + max(0, j - 1)]) / 2, l = 1 / sqrt(1 + min(s, 3) ** 2)
      for (let k = 0; k < tall; k++) { const y = k + DEEP, d = (h - y) * l; deep[c * tall + k] = line ? min(d, max(-line[k], f - y)) : d }
    }
    const cells = new Map(), g = [0, 0, 0, 0, 0, 0, 0, 0]
    const cell = (i, j, k) => {
      const key = id(i, j, k)
      let v = cells.get(key)
      if (v) return v
      for (let c = 0; c < 8; c++) g[c] = deep[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]
      let x = 0, y = 0, z = 0, n = 0
      for (let a = 0; a < 8; a++) for (let bit = 1; bit < 8; bit *= 2) if (!(a & bit)) {
        const b = a | bit
        if (g[a] > 0 === g[b] > 0) continue
        const t = g[a] / (g[a] - g[b])
        x += (a & 1) + (bit === 1 ? t : 0); z += (a >> 1 & 1) + (bit === 2 ? t : 0); y += (a >> 2) + (bit === 4 ? t : 0); n++
      }
      const u = g[0] + g[2] + g[4] + g[6] - g[1] - g[3] - g[5] - g[7], w = g[0] + g[1] + g[4] + g[5] - g[2] - g[3] - g[6] - g[7], q = g[0] + g[1] + g[2] + g[3] - g[4] - g[5] - g[6] - g[7], l = hypot(u, q, w) || 1
      cells.set(key, v = [i + x / n - HALF, k + y / n + DEEP, j + z / n - HALF, u / l, q / l, w / l, null, null])
      return v
    }
    const square = (a, b, c, d, air) => {
      // What lies under the land nobody sees.
      if (max(a[1], b[1], c[1], d[1]) < this.flat(this.land, a[0], a[2]) - 0.7) return
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const l = hypot(nx, ny, nz) || 1
      nx /= l; ny /= l; nz /= l
      const kit = air ? inside : shell, q = [a, b, c, d].map(v => {
        const [x, y, z, p, r, s] = v
        // Four squares meet here: they share the colour and the daylight.
        let own = v[air ? 7 : 6]
        if (!own) { const e = air ? this.day(x, y, z) : 0, colour = paint(x, y, z, r, air, air ? smooth((e - 0.45) / 0.5) : 1); own = v[air ? 7 : 6] = [e, { kind: colour.kind ?? 0, colour: air ? this.shine(colour, x, y, z) : colour, u: 0, v: 0 }] }
        kit.indoor = own[0]
        return kit.corner(x, y, z, mix(p, nx, crisp), mix(r, ny, crisp), mix(s, nz, crisp), own[1])
      })
      // Cut along the shorter way across, so that ridges stay ridges.
      if (ux * ux + uy * uy + uz * uz < vx * vx + vy * vy + vz * vz) kit.index.push(q[0], q[1], q[2], q[0], q[2], q[3]); else kit.index.push(q[1], q[2], q[3], q[1], q[3], q[0])
    }
    for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) for (let k = 1; k < tall - 1; k++) {
      const here = id(i, j, k), o = deep[here]
      for (let e = 0; e < 3; e++) {
        // Nearly everywhere there is nothing to draw, so ask that first.
        if (o > 0 === deep[here + (e === 0 ? N * tall : e === 1 ? tall : 1)] > 0) continue
        const [a, b, c] = e === 0 ? [i + 1, j, k] : e === 1 ? [i, j + 1, k] : [i, j, k + 1]
        // Air under the hill's skin is the cave's.
        const [u, w, y] = o > 0 ? [a, b, c] : [i, j, k], air = high[u * N + w] > y + DEEP
        const r = e === 0 ? [[i, j - 1, k - 1], [i, j, k - 1], [i, j, k], [i, j - 1, k]] : e === 1 ? [[i - 1, j, k - 1], [i - 1, j, k], [i, j, k], [i, j, k - 1]] : [[i - 1, j - 1, k], [i, j - 1, k], [i, j, k], [i - 1, j, k]]
        const s = r.map(t => cell(...t))
        // Which way round, so that it looks out of the stone.
        const out = o > 0 ? [a - i, c - k, b - j] : [i - a, k - c, j - b], [A, B, C, D] = s, m = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [D[0] - B[0], D[1] - B[1], D[2] - B[2]]
        const face = (m[1] * n[2] - m[2] * n[1]) * out[0] + (m[2] * n[0] - m[0] * n[2]) * out[1] + (m[0] * n[1] - m[1] * n[0]) * out[2]
        if (face > 0) square(A, B, C, D, air); else square(D, C, B, A, air)
      }
    }
    shell.indoor = 0; inside.indoor = 0.27
  }

  // What one bumps into and stands on. Gentle ground is asked for its height at every point, steep
  // stone comes in slanting columns, and the cave in posts half a metre thick; equal ones are joined.
  solid(kit) {
    const [X, Y, Z] = kit.spot(0, 0, 0), { solids } = kit, land = (h, x, z) => h > 0.4 ? h : max(h, this.ground(x, z) - 0.03)   // stone under the land is as level as the land
    const over = { at: (x, z) => land(this.top(x - X, z - Z), x - X, z - Z) }, under = { at: (x, z) => land(this.floor(x - X, z - Z), x - X, z - Z) }
    const put = (x0, z0, x1, z1, low, top, u = 0, w = 0, shape) => { const b = [x0 + X, z0 + Z, x1 + X, z1 + Z, low + Y, top + Y, u, w]; if (shape) b.push(shape); solids.push(b); return b }
    const M = HALF * 4, kind = Array(M * M).fill(null), slide = this.plan.ways.filter(o => o.slick)
    for (let i = 0; i < M; i += 2) for (let j = 0; j < M; j += 2) {
      const a = i / 2, b = j / 2, k = a * N + b, h = [this.high[k], this.high[k + 1], this.high[k + N], this.high[k + N + 1]]
      if (max(...h) < -3) continue
      const cave = [k, k + 1, k + N, k + N + 1].some(c => this.open.has(c)), x = a - HALF, z = b - HALF
      if (cave) { for (let s = 0; s < 4; s++) kind[(i + (s >> 1)) * M + j + (s & 1)] = 'cave'; continue }
      const u = (h[2] + h[3] - h[0] - h[1]) / 2, w = (h[1] + h[3] - h[0] - h[2]) / 2
      if (hypot(u, w) < 0.95) for (let s = 0; s < 4; s++) kind[(i + (s >> 1)) * M + j + (s & 1)] = 'top'
      else put(x, z, x + 1, z + 1, DEEP, (h[0] + h[1] + h[2] + h[3]) / 4 - (u + w) / 2, u, w)
    }
    for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
      if (kind[i * M + j] !== 'cave') continue
      const x = (i + 0.5) / 2 - HALF, z = (j + 0.5) / 2 - HALF, h = this.top(x, z), c = this.ceiling(x, z, PLAY), f = this.floor(x, z)
      if (h < -3) { kind[i * M + j] = null; continue }
      if (c === null || c < f + 1.3) { kind[i * M + j] = 'top'; continue }
      const slick = slide.some(o => { const [t, d] = beside(o, x, z); return d < max(o.from[3], o.to[3]) && t >= o.slick[0] && t <= o.slick[1] })
      kind[i * M + j] = [f < this.flat(this.land, x, z) - 0.15 ? 'none' : this.steep(this.low, x, z) > 1 ? 'step ' + f.toFixed(2) : slick ? 'slick' : 'floor', c === Infinity ? '' : floor(c * 2) / 2].join()
    }
    // Larger pieces out of equal ones, four metres at most.
    const done = new Uint8Array(M * M)
    const join = (name, make, most = 8) => {
      done.fill(0)
      for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
        const k = i * M + j, own = kind[k] && name(kind[k])
        if (!own || done[k]) continue
        const same = (a, b) => a < M && b < M && !done[a * M + b] && kind[a * M + b] && name(kind[a * M + b]) === own
        let w = 1, d = 1
        while (w < most && same(i, j + w)) w++
        grow: while (d < most) { for (let q = 0; q < w; q++) if (!same(i + d, j + q)) break grow; d++ }
        for (let a = 0; a < d; a++) for (let b = 0; b < w; b++) done[(i + a) * M + j + b] = 1
        make(own, i / 2 - HALF, j / 2 - HALF, (i + d) / 2 - HALF, (j + w) / 2 - HALF)
      }
    }
    join(k => k === 'top' && k, (k, ...at) => put(...at, DEEP, 0, 0, 0, over))
    join(k => k !== 'top' && k.split(',')[0] !== 'none' && k.split(',')[0], (k, ...at) => { if (k.startsWith('step')) put(...at, DEEP, +k.split(' ')[1]); else { const b = put(...at, DEEP, 0, 0, 0, under); if (k === 'slick') b.slick = true } })
    join(k => k !== 'top' && k.split(',')[1], (k, ...at) => put(...at, +k, 0, 0, 0, over))
  }
}

// A boulder: a block of stone whose corners were knocked off. `y` is how high its middle lies.
export function boulder(k, x, y, z, r, tint, salt = 1, { flat = 0.8, wide = 1, solid = true, kind = 0 } = {}) {
  const n = r > 0.9 ? 3 : 2, a = salt * 1.7, s = sin(a), c = cos(a)
  const at = (p, q, t) => {
    const l = hypot(p, q, t), e = 0.28 + 0.72 / l, w = 1.12 + 0.4 * perlin2(31, p * 1.3 + salt * 3.1, q * 1.3 + t * 1.7 + salt), u = p * e * w * r * wide, v = t * e * w * r
    return [x + u * c + v * s, y + q * e * w * r * flat, z - u * s + v * c]
  }
  for (const [ux, uy, uz, vx, vy, vz] of [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 0, -1, 0, 1, 0], [0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1], [1, 0, 0, 0, 0, 1]]) {
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    if (ny < -0.5) continue
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([i, j]) => { const p = i / n * 2 - 1, t = j / n * 2 - 1; return at(nx + ux * p + vx * t, ny + uy * p + vy * t, nz + uz * p + vz * t) })
      const u = q[2].map((v, i) => v - q[0][i]), v = q[3].map((v, i) => v - q[1][i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...m)
      const e = q.map(p => k.corner(...p, ...m, { kind, colour: tint(m[1] / l, p[1] - y, ...p), u: 0, v: 0 }))
      k.index.push(e[0], e[1], e[2], e[0], e[2], e[3])
    }
  }
  if (solid) { const e = r * 0.78; k.solid(x - e, z - e, x + e, z + e, y - r, y + r * flat * 0.82) }
}
// A tooth of stone or ice from `y`, `tall` metres up, or down where that is negative. It begins `root` metres inside the stone.
export function tooth(k, x, y, z, r, tall, colour, tip, salt = 1, root = 0.12 * abs(tall)) {
  const sides = 7, rows = [[1.9, -root / abs(tall)], [1.3, 0.04], [0.8, 0.2], [0.5, 0.55], [0.06, 1]], ring = rows.map(([w, t], i) => Array.from({ length: sides }, (_, s) => { const a = s / sides * 2 * PI + salt, q = r * w * (1 + 0.22 * sin(salt * 5 + s * 2.4 + i * 1.3)); return [x + q * sin(a) + 0.12 * tall * 0.3 * t * sin(salt * 9), y + tall * t, z + q * cos(a)] }))
  // It widens into the stone, and is darker there.
  const shade = rows.map(([, t], i) => blend(colour, tip, max(0, t)).map(v => v * [0.75, 0.9, 1, 1, 1][i]))
  for (let i = 0; i + 1 < rows.length; i++) for (let s = 0; s < sides; s++) {
    const t = (s + 1) % sides, q = tall > 0 ? [ring[i][s], ring[i][t], ring[i + 1][t], ring[i + 1][s]] : [ring[i][t], ring[i][s], ring[i + 1][s], ring[i + 1][t]], a = q.map(p => [p[0] - x, 0, p[2] - z])
    const e = q.map((p, n) => k.corner(...p, a[n][0] / r, 0.25 * Math.sign(tall), a[n][2] / r, { kind: 0, colour: shade[i + (n > 1 ? 1 : 0)], u: 0, v: 0 }))
    k.index.push(e[0], e[1], e[2], e[0], e[2], e[3])
  }
}
// Something round out of rows of [radius, height, colour, kind], from below upwards; it leans by `lean`.
export function turned(k, x, y, z, rows, sides = 9, { lean = [0, 0], salt = 0, rough = 0, sharp = false } = {}) {
  const at = (i, s) => { const [r, h] = rows[i], a = s / sides * 2 * PI + salt, q = r * (1 + rough * sin(salt * 7 + s * 2.4 + i * 1.9)); return [x + q * sin(a) + lean[0] * h, y + h, z + q * cos(a) + lean[1] * h, a] }
  for (let i = 0; i + 1 < rows.length; i++) {
    const [r0, h0, c0, kind = 0] = rows[i], [r1, h1, c1] = rows[i + 1], out = h1 - h0, up = r0 - r1, l = hypot(out, up) || 1
    for (let s = 0; s < sides; s++) {
      const mid = (s + 0.5) / sides * 2 * PI + salt, e = [[i, s, c0], [i, (s + 1) % sides, c0], [i + 1, (s + 1) % sides, c1], [i + 1, s, c1]].map(([i, s, c]) => { const [p, q, r, a] = at(i, s), b = sharp ? mid : a; return k.corner(p, q, r, sin(b) * out / l, up / l, cos(b) * out / l, { kind, colour: sharp ? c.map(v => min(255, v * (s % 2 ? 1 : 0.9))) : c, u: 0, v: 0 }) })
      if (r0 > 0) k.index.push(e[0], e[1], e[2])
      if (r1 > 0) k.index.push(e[0], e[2], e[3])
    }
  }
  return k
}
