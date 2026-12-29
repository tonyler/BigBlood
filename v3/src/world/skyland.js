import { paint } from './kit.js'

// The shapes a land in the sky is made of: islands of grass with a root of rock, clouds that carry,
// round walls, crooked roofs and balloons. The plan that uses them is skytown.js.
const { sin, cos, PI, min, max, abs, hypot, atan2, round, ceil, floor } = Math
export const CLOUD = 'plaster fffaf4'
const TAU = 2 * PI
export const rnd = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s) }
const shade = (p, k) => ({ ...p, colour: p.colour.map(c => min(255, c * k)) })
const mix = (p, q, t) => ({ ...p, colour: p.colour.map((c, i) => c + (q.colour[i] - c) * t) })
const smooth = t => { t = max(0, min(1, t)); return t * t * (3 - 2 * t) }

// ---- Islands -----------------------------------------------------------------------------------
// An island is { x, y, z, r, long, seed, wavy, deep }: `r` metres round its middle, `long` times that
// along z; its root hangs `deep` metres down. All it does follows from its edge.
const edge = (s, t) => s.r * (1 + (s.wavy ?? 1) * (0.075 * sin(2 * t + s.seed) + 0.055 * sin(3 * t + s.seed * 1.7) + 0.03 * sin(5 * t + s.seed * 2.3)))
const rim = (s, t, far = 1) => { const q = edge(s, t) * far; return [q * sin(t), q * cos(t) * (s.long ?? 1)] }
// Whether a place, seen from its middle, lies on the island.
export const holds = (s, x, z, room = 0) => hypot(x, z / (s.long ?? 1)) + room < edge(s, atan2(x, z / (s.long ?? 1)))
// Where one leaves it, going from [x, z] in the direction [u, w].
export function shore(s, x, z, u, w) { let t = 0; while (holds(s, x - s.x + u * t, z - s.z + w * t)) t += 0.05; return [x + u * t, z + w * t] }

const GRASS = [paint('leaf 6fb84a'), paint('leaf 8fcf4e'), paint('leaf 57a34a')], SOIL = paint('9c6644'), ROCKS = [paint('c79a78'), paint('a98292'), paint('7b6a94')]
// `hole` leaves a round place in the middle free, for a floor of stone.
export function island(k, s) {
  k.within(s.x, s.y, s.z, 0, k => { turf(k, s); root(k, s); ledges(k, s); k.screen?.(Array.from({ length: 24 }, (_, i) => { const [x, z] = rim(s, i / 24 * TAU, 0.9); return [x, -0.25, z] })) })
}
function turf(k, s) {
  const long = s.long ?? 1, n = max(18, round(s.r * (1 + long) * 1.75)), hole = s.hole ?? 0, rows = max(3, ceil((s.r - hole) * max(1, long * 0.6) / 1.7)), first = k.position.length / 3
  // Flat grass, a soft shoulder, and an edge that drips over the rock.
  const lines = Array.from({ length: rows + 1 }, (_, i) => [i / rows * 0.955, 0, 0, 1])
  lines.push([0.985, -0.07, 0.6, 0.8], [1.012, -0.3, 0.95, 0.3], [0.985, -0.62, 1, -0.1])
  lines.forEach(([far, y, out, up], i) => {
    for (let j = 0; j <= n; j++) {
      const t = j % n / n * TAU, [ex, ez] = rim(s, t), l = hypot(ex, ez), q = hole ? (hole + (l - hole) * far) / l : far, x = ex * q, z = ez * q
      const drip = i === lines.length - 1 ? -0.75 * rnd(j % n, s.seed) * (j % 2 ? 1 : 0.15) : 0
      const tone = 0.5 + 0.28 * sin(x * 0.42 + s.seed) * cos(z * 0.37) + 0.22 * sin(x * 0.9 - z * 1.1 + s.seed)
      const p = shade(tone > 0.5 ? mix(GRASS[0], GRASS[1], tone * 2 - 1) : mix(GRASS[2], GRASS[0], tone * 2), i > rows ? 1.06 - 0.1 * (i - rows) : 1)
      k.corner(x, y + drip, z, out * sin(t), up, out * cos(t), p)
    }
  })
  for (let i = 0; i + 1 < lines.length; i++) for (let j = 0; j < n; j++) {
    const a = first + i * (n + 1) + j, b = a + n + 1
    k.index.push(a, b, b + 1); if (i || hole) k.index.push(a, b + 1, a + 1)
  }
}
const DOWN = [0, 0.05, 0.13, 0.24, 0.38, 0.54, 0.72, 0.88, 1], WIDE = [0.95, 0.985, 0.93, 0.8, 0.66, 0.47, 0.3, 0.15, 0]
const drift = (s, t) => [s.r * 0.22 * t * sin(s.seed * 3), s.r * 0.22 * t * cos(s.seed * 3)]
function facet(k, a, b, c, p) {
  const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
  if (hypot(...n) < 1e-6) return
  k.index.push(k.corner(...a, ...n, p), k.corner(...b, ...n, p), k.corner(...c, ...n, p))
}
function root(k, s) {
  const n = max(9, min(30, round(5 + s.r * (1 + (s.long ?? 1)) * 0.6))), { deep, seed } = s
  const at = DOWN.map((t, i) => Array.from({ length: n }, (_, j) => {
    const ledge = i > 1 && i < 8 ? 0.07 * (i % 2 ? 1 : -1) + 0.2 * (rnd(j, i + seed) - 0.5) : 0, [x, z] = rim(s, (j + 0.5 * (i % 2)) / n * TAU, WIDE[i] * (1 + ledge)), [u, w] = drift(s, t)
    return [x + u, -0.45 - deep * (t + (i > 1 && i < 8 ? 0.05 * (rnd(j * 3, i * 7 + seed) - 0.5) : 0)), z + w]
  }))
  for (let i = 0; i + 1 < DOWN.length; i++) for (let j = 0; j < n; j++) {
    // Every second ring is turned by half a step, so that the rock breaks into triangles.
    const o = i % 2, a = at[i][j], b = at[i + 1][(j + o) % n], c = at[i][(j + 1) % n], d = at[i + 1][(j + o + n - 1) % n], t = DOWN[i] + 0.06
    const stone = m => i === 0 ? shade(SOIL, 0.9 + 0.2 * rnd(j, m)) : shade(t < 0.42 ? mix(ROCKS[0], ROCKS[1], t / 0.42) : mix(ROCKS[1], ROCKS[2], (t - 0.42) / 0.58), (i % 2 ? 1.06 : 0.92) + 0.2 * (rnd(j * 2 + m, i + seed) - 0.5))
    facet(k, a, b, c, stone(0)); facet(k, a, d, b, stone(1))
  }
  // Teeth of rock beside the big one.
  for (let j = 0, m = round(2 + s.r * 0.35); j < m; j++) {
    const t = (j + 0.6 * rnd(j, seed)) / m * TAU, far = 0.45 + 0.3 * rnd(j, seed + 2), [x, z] = rim(s, t, far), wide = s.r * (0.1 + 0.07 * rnd(j, 5)) + 0.25, l = deep * (0.28 + 0.3 * rnd(j, 9)), top = -0.45 - deep * (far > 0.6 ? 0.18 : 0.3)
    for (let q = 0; q < 6; q++) {
      const p = (r, y, g) => [x + r * sin(g), y, z + r * cos(g)], g = q / 6 * TAU + j, h = g + TAU / 6, tone = shade(ROCKS[q % 2], 0.88 + 0.2 * rnd(q, j))
      const [A, B, C, D, E] = [p(wide * 1.15, top, g), p(wide * 1.15, top, h), p(wide * 0.72, top - l * 0.5, h), p(wide * 0.72, top - l * 0.5, g), [x + wide * 0.3, top - l, z]]
      facet(k, A, D, B, tone); facet(k, B, D, C, tone); facet(k, D, E, C, shade(tone, 0.9))
    }
  }
}
// Boxes that fill the shape: bands across it, each as long as it fits, so that the floor has no seams.
function ledges(k, s) {
  const long = s.long ?? 1, far = s.r * 1.17, step = s.r > 12 ? 0.7 : 0.5, bands = []
  for (let z = -far * long; z < far * long; z += step) {
    let a = null, b
    for (let x = -far; x < far; x += 0.25) if (holds(s, x, z + step / 2)) { a ??= x - 0.1; b = x + 0.1 }
    if (a !== null && b - a > 0.4) bands.push([a, z, b, z + step])
  }
  const all = bands.map(([a, , b], i) => {
    let u = i, w = i
    while (u && bands[u - 1][0] < a + 0.04 && bands[u - 1][2] > b - 0.04) u--
    while (w + 1 < bands.length && bands[w + 1][0] < a + 0.04 && bands[w + 1][2] > b - 0.04) w++
    return [a, bands[u][1], b, bands[w][3]]
  })
  all.filter((p, i) => !all.some((q, j) => i !== j && q[0] <= p[0] && q[1] <= p[1] && q[2] >= p[2] && q[3] >= p[3] && (j < i || q.some((v, m) => v !== p[m]))))
    .forEach(([a, b, c, d]) => k.solid(a, b, c, d, -min(1.6, s.deep * 0.3), 0))
  for (const [a, b] of [[2, 3], [3, 4], [4, 5], [5, 7]]) { const h = WIDE[a] * s.r * 0.7, [u, w] = drift(s, DOWN[a]); k.solid(u - h, w - h * long, u + h, w + h * long, -0.45 - s.deep * DOWN[b], -0.45 - s.deep * DOWN[a]) }
}

// ---- Clouds ------------------------------------------------------------------------------------
// A cloud to stand on, w by d metres, its floor at y; with `bounce` it throws one up that fast.
export function cloud(k, x, y, z, w, d, { bounce, seed = x + z, solid = true, colour = CLOUD } = {}) {
  const m = min(w, d), n = 5 + round(max(w, d) / m)
  k.ball(x, y - m * 0.2, z, m * 0.42, colour, { sides: 10, tall: 0.62 })
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rnd(i, seed), r = m * (0.24 + 0.09 * rnd(i + 3, seed))
    k.ball(x + cos(a) * (w / 2 - r * 0.72), y - r * 0.62 + 0.05 * rnd(i, 4), z + sin(a) * (d / 2 - r * 0.72), r, colour, { sides: 9, tall: 0.74 })
  }
  if (!solid) return
  k.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y - m * 0.4, y)
  if (bounce) k.solids[k.solids.length - 1].bounce = bounce
}

// ---- Walls and roofs ---------------------------------------------------------------------------
// A house here is round, or square with round corners: { w, d, p } are half its width and depth, and how square it is.
const skin = ({ w, d, p = 2 }, t, more = 0) => { const s = sin(t), c = cos(t), q = (abs(s) ** p + abs(c) ** p) ** (-1 / p); return [(w + more) * q * s, (d + more) * q * c] }
// A piece of the wall from angle a to b (0 is the front, +z) and from y0 to y1; it reaches from `inner` to `outer` metres outside the line.
export function arc(k, s, a, b, y0, y1, inner, outer, colour, lining = colour) {
  const n = max(1, ceil((b - a) / 0.17)), p = paint(colour), q = paint(lining), was = k.indoor
  const quad = (A, B, C, D, N, p) => { const f = [A, B, C, D].map((v, i) => k.corner(...v, ...N[i], p)); k.index.push(f[0], f[1], f[2], f[0], f[2], f[3]) }
  const side = t => { const [x, z] = skin(s, t - 0.02), [u, w] = skin(s, t + 0.02), l = hypot(u - x, w - z); return [-(w - z) / l, 0, (u - x) / l] }
  for (let i = 0; i < n; i++) {
    const t = a + (b - a) * i / n, u = a + (b - a) * (i + 1) / n, [ox, oz] = skin(s, t, outer), [px, pz] = skin(s, u, outer), [ix, iz] = skin(s, t, inner), [jx, jz] = skin(s, u, inner), N = side(t), M = side(u), back = v => v.map(c => -c), up = [0, 1, 0], down = [0, -1, 0]
    quad([ox, y0, oz], [px, y0, pz], [px, y1, pz], [ox, y1, oz], [N, M, M, N], p)
    quad([ox, y1, oz], [px, y1, pz], [jx, y1, jz], [ix, y1, iz], [up, up, up, up], p)
    quad([ix, y0, iz], [jx, y0, jz], [px, y0, pz], [ox, y0, oz], [down, down, down, down], p)
    k.indoor = 1
    quad([jx, y0, jz], [ix, y0, iz], [ix, y1, iz], [jx, y1, jz], [back(M), back(N), back(N), back(M)], q)
    k.indoor = was
  }
  if (b - a < TAU - 0.01) for (const [t, way] of [[a, -1], [b, 1]]) {
    const [ox, oz] = skin(s, t, outer), [ix, iz] = skin(s, t, inner), [u, , w] = side(t), n = [w * way, 0, -u * way], c = [[ix, y0, iz], [ox, y0, oz], [ox, y1, oz], [ix, y1, iz]]
    quad(...(way > 0 ? c.reverse() : c), [n, n, n, n], p)
  }
}
// A skin over rings, each { w, d, p, y, x, z }; the upper ones may stand a little aside.
export function loft(k, rings, colour, n = 24, turn = 0) {
  const p = paint(colour), at = (r, t) => { const [x, z] = skin(r, t); return [x + (r.x ?? 0), r.y, z + (r.z ?? 0)] }
  for (let i = 0; i + 1 < rings.length; i++) {
    const first = k.position.length / 3
    for (let j = 0; j <= n; j++) {
      const t = j / n * TAU + turn, A = at(rings[i], t), B = at(rings[i + 1], t), wide = rings[i].w > rings[i + 1].w ? rings[i] : rings[i + 1], u = at(wide, t + 0.03).map((v, m) => v - at(wide, t - 0.03)[m]), w = B.map((v, m) => v - A[m])
      const N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      k.corner(...A, ...N, p); k.corner(...B, ...N, p)
    }
    for (let j = 0; j < n; j++) { const o = first + j * 2; k.index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) }
  }
}
// A bell of a roof on top of a wall `s` at height y, in rows that lap over each other; its tip leans to [x, z].
export function bell(k, s, y, high, [x, z], colours, { over = 0.5, rows = 5, under = 'planks c08a58', turn = 0 } = {}) {
  const at = (u, more = 0) => { const f = (1 - u) ** 1.55 * 0.9 + 0.1 * (1 - u), p = 2 + ((s.p ?? 2) - 2) * (1 - u) ** 2; return { w: (s.w + over) * f + more, d: (s.d + over) * f + more, p, y: y + high * u - 0.16 * (1 - u) ** 6, x: x * u * u, z: z * u * u } }
  const eave = at(0)
  loft(k, [{ ...eave, w: s.w * 0.9, d: s.d * 0.9, y: y - 0.02 }, eave], under, 24, turn)
  for (let i = 0; i < rows; i++) {
    const a = at(i / rows, i ? 0.075 : 0), b = at((i + 1) / rows, i + 1 < rows ? -0.02 : 0.05), low = { ...a, w: a.w - 0.1, d: a.d - 0.1 }
    loft(k, [low, { ...a, y: a.y }, { ...a, w: a.w + 0.02, d: a.d + 0.02, y: a.y + 0.11 }, b], colours[i % colours.length], 24, turn)
  }
  // Something to land on: steps up to the tip.
  for (const [u, v] of [[0, 0.14], [0.14, 0.32], [0.32, 0.55], [0.55, 0.9]]) { const a = at((u + v) / 2), m = (s.p ?? 2) > 3 ? 0.95 : 0.8; k.solid(a.x - a.w * m, a.z - a.d * m, a.x + a.w * m, a.z + a.d * m, y + high * u, y + high * (u + v) / 2 + high * 0.03) }
}

// ---- Balloons ----------------------------------------------------------------------------------
const ROUND = [[0.2, -1.22], [0.42, -0.92], [0.68, -0.6], [0.88, -0.26], [0.99, 0.1], [0.97, 0.42], [0.8, 0.72], [0.48, 0.93], [0.16, 1.01], [0, 1.02]]
const LONG = [[0, -1], [0.3, -0.95], [0.62, -0.8], [0.88, -0.52], [1, -0.15], [0.98, 0.22], [0.8, 0.6], [0.5, 0.86], [0.2, 0.99], [0, 1.02]]
// Cloth in stripes round the upright axis, its middle at x, y, z; `long` is half the length of an airship, which `tip` then lays down.
export function balloon(k, x, y, z, r, colours, { gores = 12, fine = 2, long } = {}) {
  const line = long ? LONG.map(([a, b]) => [a * r, b * long]) : ROUND.map(([a, b]) => [a * r, b * r]), n = gores * fine
  for (let g = 0; g < gores; g++) {
    const p = paint(colours[g % colours.length]), first = k.position.length / 3
    line.forEach(([q, h], i) => {
      const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1])
      for (let j = 0; j <= fine; j++) { const t = (g * fine + j) / n * TAU, out = (b[1] - a[1]) / l; k.corner(x + q * sin(t), y + h, z + q * cos(t), out * sin(t), (a[0] - b[0]) / l, out * cos(t), p) }
    })
    for (let i = 0; i + 1 < line.length; i++) for (let j = 0; j < fine; j++) { const o = first + i * (fine + 1) + j; k.index.push(o, o + 1, o + fine + 1, o + fine + 1, o + 1, o + fine + 2) }
  }
}
export { smooth }
