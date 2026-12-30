import { DataUtils } from '../../vendor/three.core.js'
import { PAINTS } from './kit.js'
import { perlin2 } from './noise.js'
import { HILLS, lands } from './lands.js'
import { SUMMIT } from './mountain.js'
import { BONES, CITY, CRYSTAL, D, DEN, GEMS, GROVE, HOARD, HOLLOW, MINE, NOOK, ROOTS, TEMPLE, VEIN, W, digging, low, open, over, owner, realm, shaft, slick, top } from './under.js'

// Carves the stone of the caves and works out how light it is in them. Their floor has the very
// triangles one walks on; walls and ceilings are drawn through the points where the stone begins,
// bulging away from the room only, so nothing one flies past sticks out further than it looks.
//
// How bright a place is, is worked out once for each metre of the map: daylight runs in through the
// mouths and gets weaker round every corner, lamps shine as far as nothing stands in between.
//
// All this takes seconds, so it is done in a thread of its own, see graphics/carver.js.
const { min, max, abs, floor, ceil, hypot, sqrt, exp, PI } = Math
const clamp = (v, a, b) => max(a, min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const SIZE = 24, STEP = 0.6, N = SIZE / STEP, CX = ceil((W - 1) / SIZE), CZ = ceil((D - 1) / SIZE)
const SMALL = 3000, MOST = 10000 // triangles: what is joined, and how many at most make one piece
const ROCK = PAINTS.indexOf('rock'), SLABS = PAINTS.indexOf('slabs')
const hex = s => [16, 8, 0].map(k => parseInt(s, 16) >> k & 255)
// The stone of each place: two shades for its walls, one for its floor.
const STONES = [
  [CITY, 'c9a27c', 'a87f68', 'b89a7c'], [HOLLOW, '7f8f96', '5f6d7e', '7a7f78'], [MINE, 'a07a5c', '7a5a50', '8a7058'], [GROVE, '8a74a8', '64568c', '6f6a86'], [BONES, 'b0a48e', '877c74', 'a89c84'],
  [TEMPLE, 'a8a070', '7c7c62', 'a09468'], [CRYSTAL, '5c94a4', '4a6c94', '64808e'], [HOARD, 'b08a5a', '8a6648', 'a8885c'], [VEIN, 'b4824a', '80563c', '8c6a4a'], [NOOK, '8f9a7c', '6c7660', '84806a'],
  [GEMS, '9a8cc0', '6f6298', '8a7fa4'], [ROOTS, 'b0966e', '7f6a50', '9a8260'], [DEN, 'c4ecfc', '86c2ee', 'd8ecf6'],
  // The hills have a stone of their own: moss and sand, and ice.
  [[HILLS[1][0], HILLS[1][1], 90, 90, 9, 90], 'b4b290', '868c74', 'a49a72'], [[HILLS[2][0], HILLS[2][1], 90, 90, 24, 90], 'a4dafa', '64aae6', 'cfe8f6'],
  [[SUMMIT[0], SUMMIT[1] + 26, 45, 120, 20, 40], '7c88a4', '525c78', '8c98b0']
].map(([o, ...c]) => [o, ...c.map(hex)])
const DEEPER = ['8a8799', '676579', '7c7886'].map(hex), UPPER = ['b09c84', '8c7a6c', 'a58a68'].map(hex), MOSS = hex('7f9a4c'), SAND = hex('eec48c'), SNOW = hex('f0f6fc'), ICY = hex('eefaff')
// What lies on the edge of a hole: moss, or in the desert sand, or snow.
const rim = (x, z, c) => { if (z < -300) return SNOW[c]; const t = smooth(0.3, 0.6, lands(x, z).desert); return MOSS[c] + (SAND[c] - MOSS[c]) * t }
function stone(x, z, y, which, out) {
  const t = smooth(-6, 5, y)
  let sum = 0.25
  for (let c = 0; c < 3; c++) out[c] = sum * (DEEPER[which][c] + (UPPER[which][c] - DEEPER[which][c]) * t)
  for (const s of STONES) {
    const o = s[0], r = hypot((x - o[0]) / o[2], (z - o[1]) / o[3])
    if (r > 1.9) continue
    const w = 6 * smooth(1.75, 0.95, r) * (y < o[4] + o[5] + 3 ? 1 : 0)
    for (let c = 0; c < 3; c++) out[c] += w * s[1 + which][c]
    sum += w
  }
  for (let c = 0; c < 3; c++) out[c] /= sum
}
const col = { w: 0, f: 0, c: 0, v: 0, h: 0 }
function column(x, z, X0, Z0) {
  const i = clamp(floor(x - X0), 0, W - 2), j = clamp(floor(z - Z0), 0, D - 2), u = clamp(x - X0 - i, 0, 1), w = clamp(z - Z0 - j, 0, 1), k = i * D + j
  const a = (1 - u) * (1 - w), b = (1 - u) * w, c = u * (1 - w), d = u * w, q = m => m[k] * a + m[k + 1] * b + m[k + D] * c + m[k + D + 1] * d
  col.w = q(open); col.f = q(low); col.c = q(over); col.v = q(shaft); col.h = q(top)
  return col
}
// How far into the open air a point is; below zero it is in the stone.
function air(x, y, z, o, bulge) {
  const a = o.w, b = o.c - y, k = 1.1, t = clamp(0.5 + 0.5 * (b - a) / k, 0, 1)
  let g = b + (a - b) * t - k * t * (1 - t) * 0.5
  if (o.v > -3) g = max(g, min(o.v, y - (o.c - 2)))
  if (!bulge || g > 0.1 || g < -1.1) return g
  const n = perlin2(401, x * 0.55 + y * 0.35, z * 0.55 - y * 0.4), m = perlin2(402, x * 0.17 + z * 0.09, y * 0.95 + x * 0.05), l = perlin2(403, x * 1.3 - y * 0.8, z * 1.3 + y * 1.1)
  return g + clamp(0.30 + 0.75 * n + 0.45 * m + 0.25 * l, 0, 0.75)
}

// One square of the caves: floor, walls and ceiling, as one list of corners.
function* carve(ci, cj) {
  const { x0: left, z0: Z0, col: first } = owner(ci * SIZE), X0 = left - first, x0 = X0 + ci * SIZE, z0 = Z0 + cj * SIZE, M = N + 3
  const pos = [], nor = [], tint = [], look = [], index = [], rgb = [0, 0, 0]
  const push = (x, y, z, nx, ny, nz, kind, k) => { pos.push(x, y, z); nor.push(nx * 127, ny * 127, nz * 127); tint.push(clamp(rgb[0] * k, 0, 255), clamp(rgb[1] * k, 0, 255), clamp(rgb[2] * k, 0, 255), 25); look.push(kind, 0, 0, 0); return pos.length / 3 - 1 }
  // The floor.
  const ids = new Int32Array((SIZE + 1) ** 2).fill(-1), at = (i, j) => clamp(ci * SIZE + i, 0, W - 1) * D + clamp(cj * SIZE + j, 0, D - 1)
  const shown = (i, j) => { const k = at(i, j); return open[k] > -1.7 && low[k] < top[k] + 0.35 }
  const corner = (i, j) => {
    const s = i * (SIZE + 1) + j
    if (ids[s] >= 0) return ids[s]
    const x = x0 + i, z = z0 + j, y = min(low[at(i, j)], top[at(i, j)] - 0.07), dx = low[at(i - 1, j)] - low[at(i + 1, j)], dz = low[at(i, j - 1)] - low[at(i, j + 1)], l = hypot(dx, 2, dz), n = perlin2(405, x * 0.23, z * 0.23)
    stone(x, z, y, 2, rgb)
    // Grass still grows where the sky looks in.
    // Where the way goes in it still is the land one comes from.
    const day = shaft[at(i, j)] > 0 ? smooth(-0.1, 0.5, n) * 0.7 : over[at(i, j)] >= top[at(i, j)] ? max(smooth(0.3, 0.6, lands(x, z).desert), smooth(2.4, 0.3, top[at(i, j)] - y), smooth(-0.1, 0.5, n) * 0.8) : 0
    for (let c = 0; c < 3; c++) rgb[c] += (rim(x, z, c) - rgb[c]) * day
    if (slick(x, z, y)) for (let c = 0; c < 3; c++) rgb[c] = ICY[c]
    const city = hypot((x - CITY[0]) / CITY[2], (z - CITY[1]) / CITY[3]) < 0.93 && y < -17
    return ids[s] = push(x, y, z, dx / l, 2 / l, dz / l, city ? SLABS : ROCK, 0.96 + 0.3 * n)
  }
  for (let i = 0; i < SIZE; i++) for (let j = 0; j < SIZE; j++) {
    if (ci * SIZE + i >= W - 1 || cj * SIZE + j >= D - 1) continue
    const a = shown(i, j), b = shown(i, j + 1), c = shown(i + 1, j), d = shown(i + 1, j + 1)
    if (a || b || c) index.push(corner(i, j), corner(i, j + 1), corner(i + 1, j))
    if (d || b || c) index.push(corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1))
  }
  yield
  // What every column of points knows, and how low and high there is anything to draw.
  const cols = new Array(M * M)
  let least = 1e9, most = -1e9
  for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) {
    const o = { ...column(x0 + (a - 1) * STEP, z0 + (b - 1) * STEP, X0, Z0) }
    cols[a * M + b] = o
    if (o.w < -2.2 && o.v < -2) continue
    least = min(least, o.f); most = max(most, o.v > -2 ? o.h + 1.5 : min(o.c + 1.4, o.h + 1.5))
  }
  if (least > most) return null
  yield
  const y0 = floor((least - 1.4) / STEP) * STEP, H = ceil((most - y0) / STEP) + 2, f = new Float32Array(M * M * H)
  for (let a = 0; a < M; a++) {
    for (let b = 0; b < M; b++) { const o = cols[a * M + b], x = x0 + (a - 1) * STEP, z = z0 + (b - 1) * STEP; for (let e = 0; e < H; e++) f[(a * M + b) * H + e] = o.w < -3 && o.v < -3 ? -3 : air(x, y0 + e * STEP, z, o, true) }
    if (a % 6 === 5) yield
  }
  const cell = new Int32Array(M * M * H).fill(-1), S = [M * H, H, 1], EDGES = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], OFF = [0, 1, H, H + 1, M * H, M * H + 1, M * H + H, M * H + H + 1]
  // The point of a cell: the middle of where its edges leave the stone.
  const point = (a, b, e) => {
    const k = (a * M + b) * H + e
    if (cell[k] !== -1) return cell[k]
    let n = 0, px = 0, py = 0, pz = 0
    for (const [p, q] of EDGES) {
      const u = f[k + OFF[p]], w = f[k + OFF[q]]
      if (u > 0 === w > 0) continue
      const t = u / (u - w), l = (s, m) => (s >> m & 1)
      px += l(p, 2) + (l(q, 2) - l(p, 2)) * t; pz += l(p, 1) + (l(q, 1) - l(p, 1)) * t; py += l(p, 0) + (l(q, 0) - l(p, 0)) * t; n++
    }
    let gx = 0, gy = 0, gz = 0
    for (let p = 0; p < 8; p++) { const v = f[k + OFF[p]]; gx += p & 4 ? v : -v; gz += p & 2 ? v : -v; gy += p & 1 ? v : -v }
    const x = x0 + (a - 1 + px / n) * STEP, z = z0 + (b - 1 + pz / n) * STEP, l = hypot(gx, gy, gz) || 1, o = column(x, z, X0, Z0)
    let y = y0 + (e + py / n) * STEP
    if (y < o.f - 1) return cell[k] = -2
    if (y > o.h + 0.5) return cell[k] = -2
    y = min(y, o.h + 0.03)
    const m = perlin2(404, x * 0.21 + y * 0.1, z * 0.21 - y * 0.13), layer = clamp(0.5 + 0.9 * perlin2(406, y * 0.8 + m * 1.5, x * 0.05 + z * 0.04) + 0.5 * m, 0, 1), dark = [0, 0, 0]
    stone(x, z, y, 1, rgb); for (let c = 0; c < 3; c++) dark[c] = rgb[c]
    stone(x, z, y, 0, rgb); for (let c = 0; c < 3; c++) rgb[c] += (dark[c] - rgb[c]) * layer
    // Roots and moss hang over the edge where the land begins.
    const green = smooth(2.2, 0.2, o.h - y) * (o.c >= o.h - 1 || o.v > -1 ? 0.85 : 0)
    for (let c = 0; c < 3; c++) rgb[c] += (rim(x, z, c) - rgb[c]) * green
    return cell[k] = push(x, y, z, gx / l, gy / l, gz / l, ROCK, 1)
  }
  for (let a = 1; a <= N; a++) {
    for (let b = 1; b <= N; b++) for (let e = 1; e < H - 1; e++) {
      const k = (a * M + b) * H + e, v = f[k] > 0
      for (let m = 0; m < 3; m++) {
        if (v === f[k + S[m]] > 0) continue
        // Four cells meet along this edge.
        const q = m === 0 ? [[a, b - 1, e - 1], [a, b, e - 1], [a, b, e], [a, b - 1, e]] : m === 1 ? [[a - 1, b, e - 1], [a - 1, b, e], [a, b, e], [a, b, e - 1]] : [[a - 1, b - 1, e], [a, b - 1, e], [a, b, e], [a - 1, b, e]]
        const [p0, p1, p2, p3] = q.map(c => point(...c))
        if (p0 < 0 || p1 < 0 || p2 < 0 || p3 < 0) continue
        if (v) index.push(p0, p1, p2, p0, p2, p3); else index.push(p0, p2, p1, p0, p3, p2)
      }
    }
    if (a % 8 === 7) yield
  }
  return index.length ? { pos, nor, tint, look, index } : null
}
// Daylight: how far it is to the sky, going where one can walk.
function* daylight() {
  const far = new Float32Array(W * D).fill(1e9), rows = [[]]
  const put = (k, d) => { if (d < far[k]) { far[k] = d; const r = floor(d * 2); while (rows.length <= r) rows.push([]); rows[r].push(k) } }
  for (let k = 0; k < W * D; k++) if (open[k] > -0.6 && low[k] < top[k] && (over[k] >= top[k] || shaft[k] > 0)) put(k, 0)
  for (let r = 0, n = 0; r < rows.length && r < 140; r++) for (let q = 0; q < rows[r].length; q++) {
    const k = rows[r][q], d = far[k]
    if (floor(d * 2) !== r) continue
    for (const [s, l] of [[1, 1], [-1, 1], [D, 1], [-D, 1], [D + 1, 1.414], [D - 1, 1.414], [-D + 1, 1.414], [-D - 1, 1.414]]) { const m = k + s; if (m >= 0 && m < W * D && open[m] > -2.2) put(m, d + l * (open[m] < -0.4 ? 1.6 : 1)) }
    if (++n % 9000 === 0) yield
  }
  return far
}
const LAMPS_END = 1.02
// Lamps [x, y, z, how far, [r, g, b]] on the map: what stands between keeps their light out.
function* lamplight(lamps) {
  const light = new Float32Array(W * D * 3)
  let X0, Z0
  const free = (x, z) => { const i = Math.round(x) - X0, j = Math.round(z) - Z0; return i >= 0 && j >= 0 && i < W && j < D && open[i * D + j] > -0.7 }
  for (const [x, y, z, r, tint] of lamps) {
    const own = realm(x, z)
    if (!own) continue
    X0 = own.x0 - own.col; Z0 = own.z0
    for (let i = max(0, ceil(x - r - X0)); i <= min(W - 1, x + r - X0); i++) for (let j = max(0, ceil(z - r - Z0)); j <= min(D - 1, z + r - Z0); j++) {
      const k = i * D + j, u = X0 + i - x, w = Z0 + j - z, d = hypot(u, w)
      if (d > r || open[k] < -2.4 || abs(low[k] - y) > 14) continue
      let shut = 0
      const n = ceil(d / 1.2)
      for (let s = 1; s < n; s++) if (!free(x + u * s / n, z + w * s / n)) shut++
      const s = (1 - d / r) ** 2 * (1 + 0.6 * exp(-d * d / 6)) * max(0, 1 - 0.34 * shut)
      for (let c = 0; c < 3; c++) light[k * 3 + c] += tint[c] * s
    }
    yield
  }
  return light
}

const half = DataUtils.toHalfFloat, byte = v => clamp(v, -8, 8)
// All of it, a little at a time: gives nothing for a pause, or what is finished as [what, how it is].
// `eye`: { x, z } of whoever looks, the stone next to them is made first.
export function* hew(lamps, eye) {
  while (digging(1)) yield
  yield ['dug']
  const far = yield* daylight(), place = new Uint16Array(W * D * 4), day = new Float32Array(W * D)
  for (let k = 0; k < W * D; k++) {
    const sky = over[k] >= top[k] || shaft[k] > 0, out = open[k] < -3.5 || low[k] >= top[k] + 0.4, d = far[k]
    const bright = day[k] = out ? 0 : d < 1e8 ? sky ? 1.05 : 1.05 * exp(-((d / 21) ** 1.25)) : 0
    const hole = out ? -8 : min(open[k], max(over[k] - top[k], shaft[k]), (top[k] - low[k]) * 2)
    // The texture lies across: along its rows runs z.
    place[k * 4] = half(byte(hole)); place[k * 4 + 1] = half(bright); place[k * 4 + 2] = half(out ? -200 : sky ? top[k] - 0.05 : (over[k] + top[k]) / 2); place[k * 4 + 3] = half(low[k])
    if (k % 30000 === 29999) yield
  }
  // The mouths first, then what lies next to whoever looks.
  const cells = []
  for (let i = 0; i < CX; i++) for (let j = 0; j < CZ; j++) {
    let any = false, lit = 0, hole = false
    for (let p = 0; p <= SIZE; p++) for (let q = 0; q <= SIZE; q++) { const k = min(W - 1, i * SIZE + p) * D + min(D - 1, j * SIZE + q); if (open[k] > -1.5 && low[k] < top[k] + 0.3) { any = true; lit = max(lit, day[k]); if (over[k] >= top[k] || shaft[k] > 0) hole = true } }
    if (any) cells.push({ i, j, lit, hole })
  }
  yield ['day', { place, day }]
  const rock = function* (o) { const data = yield* carve(o.i, o.j); if (data) yield ['rock', { lit: o.lit, lists: listed(data) }] }
  // What lies under the open sky before one mouth is seen together, and some of it in small pieces:
  // those become one, for each is one more thing to draw.
  const sky = cells.filter(o => o.hole || o.lit > 1), taken = new Set(sky)
  for (const first of sky) {
    if (!taken.delete(first)) continue
    let one = null, big = 0, lit = 0
    for (const list = [first]; list.length;) {
      const o = list.shift(), data = yield* carve(o.i, o.j)
      if (data?.index.length > SMALL * 3) yield ['rock', { lit: o.lit, lists: listed(data) }]
      else if (data) {
        const n = data.index.length / 3
        if (one && (big + n > MOST || (one.pos.length + data.pos.length) / 3 > 65535)) { yield ['rock', { lit, lists: listed(one) }]; one = null; big = lit = 0 }
        if (one) { const at = one.pos.length / 3; for (const k of ['pos', 'nor', 'tint', 'look']) for (const v of data[k]) one[k].push(v); for (const v of data.index) one.index.push(v + at) } else one = data
        big += n; lit = max(lit, o.lit)
      }
      for (const p of taken) if (abs(p.i - o.i) + abs(p.j - o.j) === 1) { taken.delete(p); list.push(p) }
    }
    if (one) yield ['rock', { lit, lists: listed(one) }]
  }
  yield ['ready']
  const baked = lamplit(lamps)
  let light = null
  const rest = cells.filter(o => !sky.includes(o)), from = o => { const p = owner(o.i * SIZE); return hypot(p.x0 - p.col + (o.i + 0.5) * SIZE - eye.x, p.z0 + (o.j + 0.5) * SIZE - eye.z) }
  while (rest.length || !light) {
    if (rest.length) { rest.sort((a, b) => from(b) - from(a)); yield* rock(rest.pop()) }
    if (!light) { const { done, value } = baked.next(); if (done) yield ['light', light = value] }
    yield
  }
}
// The number of a paint fits into one byte, and so few corners into two.
const listed = ({ pos, nor, tint, look, index }) => ({ position: new Float32Array(pos), normal: new Int8Array(nor), tint: new Uint8Array(tint), look: new Uint8Array(look), index: pos.length / 3 < 65536 ? new Uint16Array(index) : new Uint32Array(index) })
function* lamplit(lamps) {
  const light = yield* lamplight(lamps), out = new Uint16Array(W * D * 4)
  for (let k = 0; k < W * D; k++) for (let c = 0; c < 3; c++) out[k * 4 + c] = half(min(LAMPS_END, light[k * 3 + c]))
  return out
}
