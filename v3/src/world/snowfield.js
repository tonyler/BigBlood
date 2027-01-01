import { Kit, paint } from './kit.js'
import { seeded } from './arenas.js'
import { bulbs, shade } from './craft.js'
import { CREST, SKIRT, VERGE, descend, ground, level, lie, lumps, stream } from './slopes.js'
import { DARK, HEAPS, PLANK, POST, arrows, bench, gate, turnOf, turned } from './wayside.js'

// The mountains of Avalanche Run, drawn. The land is one sheet of snow from the peak behind the gate to the village at the end, fine
// where one rides and coarse where nobody gets; its heights are those of slopes.js, so the runners lie on what one sees. On it stand
// the wood, the rocks, what people have put up beside the run, and further off the mountains next door.
const { sin, cos, PI, min, max, abs, hypot, floor, ceil, round, sign } = Math
const ROW = 2, FINE = 20, OUT = [2.6, 6, 10, 15, 22, 31, 43, 58, 80, 115, 170, 250]           // metres from row to row; columns across the run, and how far beyond them the others lie
const DENSE = 4, SKIP = 4                                     // the first so many of those are as dense as the run, the rest takes only every fourth row
const ABOVE = 72, BELOW = 150                                 // metres of land behind the start and behind the end
const SNOW = 'plaster f7faff', WHITE = 'plaster fcfdff', BLUE = 'plaster dbe7f7'
const LOOK = {
  alpine: { cloth: 'c23a34', green: ['3f7a5a', '4a8a5c', '356b54'], ice: 'a9cbe0', lamps: 0, house: ['planks 9a6236', 'planks 7a4a2c', 'planks b07c4c'] },
  dusk: { cloth: '8a3f6a', green: ['39685a', '2f5a50', '446f56'], ice: '78b4e8', lamps: 40, house: ['planks 8a5636', 'planks 6d4430', 'planks a06c44'] },
  moonlit: { cloth: '3a5f94', green: ['3b6a68', '31585c', '46746a'], ice: 'a9cbe0', lamps: 32, house: ['planks 7d5238', 'planks 65422e', 'planks 936444'] }
}
const mix = (a, b, t) => a + (b - a) * t, smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
const beside = (s, q) => [s.x - s.fz * q, s.z + s.fx * q]
const pick = (list, rnd) => list[floor(rnd() * list.length)]

// ---- The land -------------------------------------------------------------------
const hex = s => [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16))
const blend = (a, b, t) => { const to = hex(b); return hex(a).map((v, i) => round(mix(v, to[i], t)).toString(16).padStart(2, '0')).join('') }
const TRODDEN = hex('e6eefa'), FRESH = hex('fbfcff'), STEEP = hex('b4c8e8'), WARM = hex('ffdca4')
// How high it is under one's feet: the net where there is one, as the runners feel it, and the bare hillside further off.
function heights(way) {
  const { net: { top, first, from, n } } = way, bare = { ...way, kicks: [] }, G = {}, L = {}
  return (x, z, e = 99) => {
    const r = top - round(z / 2), c = round(x / 2) - first[r]
    if (r > 1 && r < first.length - 2 && c > 1 && c < (from[r + 1] ?? n) - from[r] - 2 && e < 9) return ground(bare, x, z, G).y
    return lie(way, x, z, L).y
  }
}
function land(k, way, glows) {
  const { list, forks, floor: low } = way, high = heights(way), first = list[0], last = list.at(-1)
  const rows = ceil((first.z + ABOVE - last.z + BELOW) / ROW / SKIP) * SKIP + 1, zs = Array.from({ length: rows }, (_, r) => first.z + ABOVE - r * ROW)
  // From where to where it is fine: all ways that pass there, with their verges, and softly from row to row.
  let edges = zs.map(z => {
    let a = 1e9, b = -1e9
    for (const l of [list, ...forks.map(f => f.list)]) {
      if (l !== list && (z > l[0].z + 4 || z < l.at(-1).z - 4)) continue
      const s = l[round(level(l, z))], reach = (s.half + VERGE + 3.4) / max(0.62, -s.fz); a = min(a, s.x - reach); b = max(b, s.x + reach)
    }
    return [a, b]
  })
  const near = (i, reach, how) => edges.slice(max(0, i - reach), i + reach + 1).reduce(how)
  edges = edges.map((_, i) => near(i, 5, ([a, b], [c, d]) => [min(a, c), max(b, d)]))
  edges = edges.map((_, i) => { const few = edges.slice(max(0, i - 5), i + 6); return [0, 1].map(c => few.reduce((s, e) => s + e[c], 0) / few.length) })
  const cols = FINE + 1 + 2 * OUT.length, xs = new Float32Array(rows * cols), ys = new Float32Array(rows * cols), es = new Float32Array(rows * cols), L = {}
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [a, b] = edges[r], i = c - OUT.length, x = i < 0 ? a - OUT[-i - 1] : i > FINE ? b + OUT[i - FINE - 1] : mix(a, b, i / FINE), z = zs[r], at = r * cols + c
    let { y, e } = lie(way, x, z, L)
    if (e < 9) y = high(x, z, e)
    // Behind the start it climbs once more, and all around it falls away into the clouds.
    const up = z - first.z; if (up > 0) y += 30 * smooth(up / 58)
    if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) y = min(y, low - 25)
    xs[at] = x; ys[at] = y; es[at] = e
  }
  const p = { ...paint(SNOW), colour: [0, 0, 0] }, base = k.corners
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const at = r * cols + c, x = xs[at], y = ys[at], z = zs[r], e = es[at]
    const l = c ? at - 1 : at, m = c < cols - 1 ? at + 1 : at, u = r ? at - cols : at, d = r < rows - 1 ? at + cols : at
    const gx = (ys[m] - ys[l]) / (xs[m] - xs[l]), dz = (r ? ROW : 0) + (r < rows - 1 ? ROW : 0), gz = (ys[u] - ys[d] - gx * (xs[u] - xs[d])) / dz
    // Trodden where one rides, fresh beside it, blue where it is steep; and a warm patch below each lamp.
    const steep = smooth((hypot(gx, gz) - 0.42) / 0.75), ridden = 1 - smooth((e + 0.9) / 1.6), soft = 0.5 + 0.5 * lumps(x / 9, z / 9)
    let warm = 0
    for (const g of glows) { const h = hypot(g[0] - x, g[1] - z) / g[2]; if (h < 1) warm = max(warm, (1 - h) ** 1.4) }
    for (let i = 0; i < 3; i++) p.colour[i] = round(mix(mix(mix(FRESH[i], TRODDEN[i], ridden * (0.55 + 0.45 * soft)), STEEP[i], steep), WARM[i], warm * 0.75))
    k.corner(x, y, z, -gx, 1, -gz, p)
  }
  const quad = (a, b, d, e, way) => way ? k.index.push(a, b, d, b, e, d) : k.index.push(a, e, d, a, b, e), l = OUT.length - DENSE, m = cols - 1 - l, at = (r, c) => base + r * cols + c
  for (let r = 0; r < rows - 1; r++) for (let c = l; c < m; c++) quad(at(r, c), at(r, c + 1), at(r + 1, c), at(r + 1, c + 1), (r + c) % 2)
  // Further off four rows make one; between the two every coarse step meets four fine ones.
  for (let r = 0; r < rows - 1; r += SKIP) {
    for (let c = 0; c < cols - 1; c++) if (c < l - 1 || c > m) quad(at(r, c), at(r, c + 1), at(r + SKIP, c), at(r + SKIP, c + 1), c % 2)
    for (let i = 0; i < SKIP; i++) k.index.push(at(r, l - 1), at(r + i, l), at(r + i + 1, l), at(r + i, m), at(r + SKIP, m + 1), at(r + i + 1, m))
    k.index.push(at(r, l - 1), at(r + SKIP, l), at(r + SKIP, l - 1), at(r, m), at(r, m + 1), at(r + SKIP, m + 1))
  }
}

// A strip that lies on the land: `spots` go along it as [x, z, to the right x, to the right z], `across` says how far to the right its corners are.
function strip(k, way, spots, across, up, colour, over = null) {
  const p = paint(colour), g = {}, wide = across.length, first = k.corners
  for (const [x, z, rx, rz] of spots) for (const q of across) { const a = x + rx * q, b = z + rz * q; ground(way, a, b, g); k.corner(a, g.y + up, b, -g.gx, 1, -g.gz, p) }
  for (let i = 0; i + 1 < spots.length; i++) for (let j = 0; j + 1 < wide; j++) { const o = first + i * wide + j, n = o + wide; k.index.push(o, o + 1, n + 1, o, n + 1, n) }
  over?.()
}
// Ramps of snow, with a face of logs, and the places where the whole run breaks off, with a face of rock.
function ramp(k, way, c, C, rnd) {
  const { x, z, fx, fz, long, half, up, ledge } = c, n = ledge ? 13 : 7, wide = ledge ? 12 : 6, g = {}, bare = heights(way), top = paint(ledge ? 'plaster eaf1fc' : 'plaster e3ecfa'), first = k.corners
  const across = [-half, -half + SKIRT, ...Array.from({ length: wide - 1 }, (_, i) => mix(-half + SKIRT, half - SKIRT, (i + 1) / wide)), half - SKIRT, half], spot = (on, q) => [x + fx * on - fz * q, z + fz * on + fx * q]
  for (let i = 0; i <= n; i++) for (const q of across) { const [a, b] = spot(mix(-long, -0.002, i / n), q); ground(way, a, b, g); k.corner(a, g.y + 0.012 + (i ? 0.02 : 0), b, -g.gx, 1, -g.gz, top) }
  const m = across.length
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < m; j++) { const o = first + i * m + j; k.index.push(o, o + 1, o + m + 1, o, o + m + 1, o + m) }
  const turn = turnOf({ fx, fz }) + 180, lip = q => { const [a, b] = spot(-0.01, q); return ground(way, a, b, g).y }, foot = q => { const [a, b] = spot(0.1, q); return bare(a, b, 0) }
  if (ledge) {
    // Broken rock under a lip of snow.
    const steps = 18, at = Array.from({ length: steps + 1 }, (_, i) => { const q = mix(-half, half, i / steps); return { q, out: 0.05 + 0.45 * rnd(), y: lip(q), low: foot(q) } }), point = ({ q, y, low, out }, t) => { const [a, b] = spot(-0.05 + out * (t ? sin(t * PI) + 0.35 : 0.2), q); return [a, mix(y, low - 0.5, t), b] }
    for (let i = 0; i < steps; i++) for (const [t0, t1] of [[0, 0.45], [0.45, 1]]) k.face(point(at[i + 1], t0), point(at[i], t0), point(at[i], t1), point(at[i + 1], t1), 'rock ' + shade('8e8c98', 0.85 + 0.3 * rnd()))
    for (let q = -half + 0.8; q < half - 0.4; q += 1.15 + 0.5 * rnd()) { const [a, b] = spot(0.02, q); k.ball(a, lip(q) - 0.1, b, 0.42 + 0.18 * rnd(), WHITE, { sides: 7, tall: 0.5 }) }
  } else {
    // Logs hold it, one on the other, and two posts keep them there.
    k.within(x, 0, z, turn, k => {
      const y = lip(0), low = min(foot(-half), foot(half)) - 0.15, r = 0.15
      for (let h = y - 0.1 - r; h > low - r; h -= r * 1.9) k.bar([-half + 0.35, h, -0.06], [half - 0.35, h, -0.06], r, h > y - 0.4 ? 'grain 8a5a38' : 'grain 7a4e32', 7)
      for (const q of [-1, 1]) k.bar([q * (half - 0.85), low - 0.2, 0.14], [q * (half - 0.85), y - 0.02, 0.1], 0.08, POST, 6)
    })
    // Two marks on it, pointing up, and flags at its corners, so that it is seen in time.
    for (const on of [-long * 0.62, -long * 0.32]) for (const o of [-1, 1]) { const p = (d, q) => { const [a, b] = spot(on + d, q * o); return [a, ground(way, a, b, g).y + 0.05, b] }, f = [p(0.7, 0), p(1.15, 0), p(0.45, half * 0.52), p(0, half * 0.52)]; k.face(...(o > 0 ? f.reverse() : f), 'plaster ' + C) }
    for (const o of [-1, 1]) { const [a, b] = spot(-0.4, o * (half + 0.25)); pennant(k, a, bare(a, b, 0), b, turn + (o < 0 ? 180 : 0), C, 1.7) }
  }
}
const pennant = (k, x, y, z, turn, colour, high) => k.within(x, y, z, turn, k => k.bar([0, -0.3, 0], [0, high, 0], 0.035, POST, 5).board([[0.03, high - 0.52], [0.62, high - 0.26], [0.03, high - 0.02]], -0.01, 0.01, 'cloth ' + colour).ball(0, high + 0.02, 0, 0.06, WHITE, { sides: 6, tall: 0.7 }))

// The stream: ice in the bed of the run, pale at its rims, with cracks in it.
function ice(k, way, o, colour, rnd) {
  const { list, step } = way, spots = [], a = ceil(o.s0 / step), b = floor(o.s1 / step), place = (i, q) => { const s = list[i], [x, z] = beside(s, stream(o, i * step) + q); return [x, z, -s.fz, s.fx] }
  for (let i = a; i <= b; i++) spots.push([...place(i, 0), smooth(min(i - a, b - i) / 3)])
  // Snow has blown over its rims, here more and there less: no side of it is straight. Towards them the ice grows thin and pale.
  const blown = (i, q, how) => 1 + how * (sin(i * 1.7 + q) * 0.6 + sin(i * 0.61 + q * 2.3) * 0.4)
  const lies = (reach, up, how, paints) => {
    const g = {}, first = k.corners, n = reach.length
    spots.forEach(([x, z, rx, rz, wide], i) => reach.forEach((r, j) => { const q = r * wide * blown(i, sign(r) * 2, how), c = x + rx * q, d = z + rz * q; ground(way, c, d, g); k.corner(c, g.y + up, d, -g.gx, 1, -g.gz, paints[abs(j - (n - 1) / 2)]) }))
    for (let i = 0; i + 1 < spots.length; i++) for (let j = 0; j + 1 < n; j++) { const c = first + i * n + j; k.index.push(c, c + 1, c + n + 1, c, c + n + 1, c + n) }
  }
  const frost = paint('plaster dfeaf6'), [deep, pale] = [0, 0.45].map(f => paint('glass ' + blend(colour, 'eaf5fc', f)))
  lies([-3.05, -1.5, 0, 1.5, 3.05], 0.035, 0.1, [frost, frost, frost]); lies([-2.62, -1.7, 0, 1.7, 2.62], 0.055, 0.16, [deep, deep, pale])
  // How far from the middle of the stream, near station `i`.
  const off = (i, x, z) => { const s = list[i], j = i + round(((x - s.x) * s.fx + (z - s.z) * s.fz) / step), t = list[j]; return abs((z - t.z) * t.fx - (x - t.x) * t.fz - stream(o, j * step)) }
  // Where something heavy came down the ice has burst: arms run out from there, every one by itself, and end in a point.
  for (let i = a + 5; i < b - 5; i += 5 + floor(rnd() * 5)) {
    const [mx, mz] = place(i, (rnd() - 0.5) * 3.4), arms = 3 + floor(rnd() * 3), first = rnd() * 7
    for (let n = 0; n < arms; n++) {
      let turn = first + (n + (rnd() - 0.5) * 0.7) / arms * 2 * PI, x = mx, z = mz, wide = 0.03 + 0.02 * rnd()
      const many = 2 + floor(rnd() * 3)
      for (let j = 0; j < many; j++) {
        const long = 0.35 + 0.5 * rnd(), nx = x + sin(turn) * long, nz = z - cos(turn) * long, next = j === many - 1 ? 0.003 : wide * 0.65
        if (off(i, nx, nz) > 2.1) break
        const ux = cos(turn), uz = sin(turn), y = ground(way, x, z).y + 0.066, ny = ground(way, nx, nz).y + 0.066
        k.face([x - ux * wide, y, z - uz * wide], [x + ux * wide, y, z + uz * wide], [nx + ux * next, ny, nz + uz * next], [nx - ux * next, ny, nz - uz * next], 'plaster e9f5fd')
        x = nx; z = nz; wide = next; turn += (rnd() - 0.5) * 1.5
      }
    }
  }
  // Stones along its banks, where nobody minds them: they are flat, and it only looks like more.
  for (let i = a; i < b; i += 5) for (const w of [-1, 1]) if (rnd() < 0.5) { const [x, z] = place(i, w * (2.9 + 0.25 * rnd())); k.ball(x, ground(way, x, z).y, z, 0.16 + 0.14 * rnd(), WHITE, { sides: 6, tall: 0.45 }) }
}

// ---- What grows and lies there -----------------------------------------------------
// A spruce, tier upon tier, each a star of boughs that hang down at their tips, with snow on them. `fine`: 2 from close by, 1 from the
// run, 0 from afar.
const TIERS = [2, 3, 4], POINTS = [4, 4, 6]
export function spruce(k, x, y, z, high, green, rnd, fine = 2, bare = 0.16) {
  const tiers = TIERS[fine], n = POINTS[fine], wide = high * (0.23 + 0.05 * rnd()), leaf = paint('leaf ' + green), dark = paint('leaf ' + shade(green, 0.62)), snow = paint(rnd() < 0.5 ? SNOW : WHITE), turn = rnd() * 7, lean = (rnd() - 0.5) * 0.05
  const foot = high * bare
  if (fine === 2) k.bar([x, y - 0.5, z], [x + lean * foot, y + foot + 0.4, z], 0.035 * high ** 0.8, 'grain 6b4a34', 6)
  const star = (cy, r, tall, p, first, cut, droop, up) => {
    // Its corners: the tips, and between them where two boughs meet; every other one lies further in and higher.
    const mx = x + lean * (cy - y), top = k.corners; k.corner(mx, cy + tall, z, 0, 1, 0, p)
    for (let i = 0; i < n * 2; i++) { const a = first + i / n * PI, tip = i % 2 === 0, q = r * (tip ? 0.94 + 0.12 * sin(i * 5 + first * 9) : cut), h = cy + (tip ? -droop : 0) * tall; k.corner(mx + q * sin(a), h, z + q * cos(a), sin(a), up, cos(a), p) }
    for (let i = 0; i < n * 2; i++) k.index.push(top, top + 1 + i, top + 1 + (i + 1) % (n * 2))
    return top
  }
  for (let t = 0; t < tiers; t++) {
    const s = t / tiers, r = wide * (1 - s * 0.86), cy = y + mix(foot, high * 0.86, s ** 0.92), tall = high * (0.92 / tiers) * (1.15 - 0.2 * s) + (t === tiers - 1 ? high * 0.05 : 0), first = turn + t * 1.1
    const from = star(cy, r, tall, leaf, first, 0.72, 0.16, 0.75)
    // What one sees from below: the boughs in their own shade.
    if (fine === 2 && t < 1) { const c = k.corner(x + lean * (cy - y), cy + tall * 0.18, z, 0, -1, 0, dark), ring = Array.from({ length: n * 2 }, (_, i) => { const [a, b, d] = [0, 1, 2].map(q => k.places[(from + 1 + i) * 3 + q]); return [a, b, d] }), o = k.corners; for (const [a, b, d] of ring) k.corner(a, b, d, 0, -1, 0, dark); for (let i = 0; i < n * 2; i++) k.index.push(c, o + (i + 1) % (n * 2), o + i) }
    star(cy + tall * 0.2, r * 0.8, tall * 0.84, snow, first + (fine ? 0.12 : 0), 0.62, 0.1, 1.5)
  }
}
// A rock out of the ground, with edges, and snow on its head.
export function crag(k, x, y, z, r, rnd, { tall = 1, colour = '8a8896', sides = 8, snowy = 0.55 } = {}) {
  const p = paint('rock ' + shade(colour, 0.85 + 0.3 * rnd())), off = Array.from({ length: sides }, () => 0.82 + 0.34 * rnd()), turn = rnd() * 7, lean = [(rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3]
  const line = [[1.02, -0.55], [1.05, 0.1], [0.9, 0.55], [0.58, 0.88], [0, 1]], at = (i, j, grow = 1, up = 0) => { const [w, h] = line[i], a = turn + (j % sides) / sides * 2 * PI, q = r * w * (off[j % sides] + 0.14 * sin(i * 4 + j * 2.4)) * grow; return [x + q * sin(a) + lean[0] * r * h, y + r * tall * h + up, z + q * cos(a) + lean[1] * r * h] }
  // Flat faces, so that it looks hewn.
  const tri = (a, b, c, p) => { const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = [a, b, c].map(q => k.corner(...q, ...n, p)); k.index.push(...o) }
  for (let i = 0; i < 4; i++) for (let j = 0; j < sides; j++) { tri(at(i, j), at(i, j + 1), at(i + 1, j), p); if (i < 3) tri(at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), p) }
  const snow = paint(WHITE), from = snowy < 0.7 ? 2 : 3, first = k.corners
  for (let i = from; i < 5; i++) for (let j = 0; j < sides; j++) { const [a, b, c] = at(i, j, i === from ? 1.05 : 1.12, (i === from ? 0.02 + 0.1 * (j % 3) : 0.13) * min(1, r)); k.corner(a, b, c, (a - x) * 0.6, r, (c - z) * 0.6, snow) }
  for (let i = 0; i < 4 - from; i++) for (let j = 0; j < sides; j++) { const o = first + i * sides, a = o + j, b = o + (j + 1) % sides; k.index.push(a, b, a + sides, a + sides, b, b + sides) }
}
export function snowman(k, x, y, z, turn, cloth, rnd) {
  k.within(x, y, z, turn, k => {
    k.ball(0, 0.42, 0, 0.62, SNOW, { sides: 14 }).ball(0, 1.12, 0, 0.44, WHITE, { sides: 13 }).ball(0, 1.68, 0, 0.31, WHITE, { sides: 13 })
    k.lathe(0, 1.68, 0.28, [[0.055, 0], [0.04, 0.12], [0, 0.34]], 'grain e07a2c', { sides: 7, tip: 90 })
    for (const s of [-1, 1]) k.ball(s * 0.11, 1.78, 0.265, 0.035, '26242c', { sides: 6 }).bar([s * 0.36, 1.2, 0], [s * 0.85, 1.42 + 0.1 * rnd(), 0.1], 0.025, 'grain 5a3e2c', 5).bar([s * 0.68, 1.34, 0.07], [s * 0.76, 1.56, 0.02], 0.016, 'grain 5a3e2c', 4)
    for (let i = 0; i < 3; i++) k.ball(0, 0.92 + i * 0.17, 0.415 - 0.02 * abs(i - 1), 0.032, '26242c', { sides: 6 })
    k.lathe(0, 1.36, 0, [[0.24, 0], [0.31, 0.03], [0.31, 0.1], [0.24, 0.13]], 'cloth ' + cloth, { sides: 12 }).box(0.16, 1.0, 0.36, 0.13, 0.42, 0.04, 'cloth ' + cloth, { tip: -8, bevel: 0.01 })
    k.lathe(0, 1.9, 0, [[0.36, 0], [0.36, 0.035], [0.21, 0.045], [0.2, 0.34], [0, 0.35]], '2e2a34', { sides: 14, roll: 7 })
  })
}
const stump = (k, x, y, z, rnd) => {
  k.lathe(x, y - 0.3, z, [[0.72, 0], [0.5, 0.42], [0.46, 0.92]], 'grain 6b4a34', { sides: 9, smooth: true }).lathe(x, y + 0.62, z, [[0.46, 0], [0, 0.005]], 'grain d8ae78', { sides: 9 })
  k.ball(x - 0.08, y + 0.63, z + 0.04, 0.38, WHITE, { sides: 9, tall: 0.42 })
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + rnd(); k.bar([x + 0.4 * sin(a), y + 0.08, z + 0.4 * cos(a)], [x + 0.95 * sin(a), y - 0.12, z + 0.95 * cos(a)], 0.11, 'grain 6b4a34', 5) }
}
// The mountains next door: rock below, snow above, and mist before all of it.
function peak(k, x, low, z, r, high, rnd) {
  const sides = 11, rings = 6, turn = rnd() * 7, off = Array.from({ length: sides }, () => 0.7 + 0.6 * rnd()), at = (i, j) => { const t = i / rings, a = turn + j % sides / sides * 2 * PI, q = r * (1 - t) ** (0.8 + 0.12 * (j % 3)) * mix(off[j % sides], 1, t * 0.4) * (0.9 + 0.2 * sin(i * 7 + j * 3)); return [x + q * sin(a), low + high * t, z + q * cos(a)] }
  const rock = paint('rock 7e86a0'), snow = paint(SNOW), pale = paint('plaster dfe8f7')
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) for (const f of i < rings - 1 ? [[[i, j], [i, j + 1], [i + 1, j]], [[i + 1, j], [i, j + 1], [i + 1, j + 1]]] : [[[i, j], [i, j + 1], [i + 1, j]]]) {
    const [a, b, c] = f.map(q => at(...q)), u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], flat = n[1] / hypot(...n), p = i + 2.4 * flat + rnd() > 3.3 ? flat > 0.5 ? snow : pale : rock
    k.index.push(k.corner(...a, ...n, p), k.corner(...b, ...n, p), k.corner(...c, ...n, p))
  }
}

// ---- What people have put up --------------------------------------------------------
// A house of planks and logs under a roof with half a metre of snow; its front looks along z. `word`: what is written over its door; `plain`:
// one of the second row, without all that nobody sees from the run.
function chalet(k, rnd, { w = 6.4, d = 6, high = 2.5, wall, cloth, word = null, down = 2.4, plain = false }) {
  const rise = w * 0.4, over = 0.75, s = rise / (w / 2), half = w / 2 + over, low = -over * s, ends = [d / 2 + 0.95, -d / 2 - 0.5], beam = 'grain 5a3a28', lit = () => rnd() < 0.8 ? 'lamp ffcf7a' : '3d4658'
  k.box(0, -down, 0, w + 0.3, down + 0.5, d + 0.3, 'blocks a9a5ac 0.8 0.4', { bevel: 0.05 }).box(0, 0.5, 0, w, high - 0.4, d, wall, { bevel: 0 })
  k.board([[-w / 2, high], [w / 2, high], [0, high + rise]], -d / 2, d / 2, wall)
  for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(a * w / 2, 0.45, b * d / 2, 0.3, high - 0.3, 0.3, beam, { bevel: 0 }); if (!plain) for (let i = 0; i < 3; i++) k.bar([a * w / 2, 0.8 + i * 0.7, b * (d / 2 - 0.2)], [a * w / 2, 0.8 + i * 0.7, b * (d / 2 + 0.42)], 0.1, beam, 6) }
  // The roof, and on it the snow, thick and round at its rim.
  for (const e of [-1, 1]) {
    const line = t => [[0, high + rise + t], [e * half, high + low + t]], slab = (t0, t1, z0, z1, wide, c) => { const p = [[0, high + rise + t0], [e * wide, high + rise - wide * s + t0], [e * wide, high + rise - wide * s + t1], [0, high + rise + t1]]; k.board(e > 0 ? p : p.reverse(), z0, z1, c) }
    slab(0, 0.14, ends[1], ends[0], half, 'planks 6a4632'); slab(0.14, 0.5, ends[1] + 0.12, ends[0] - 0.1, half - 0.16, SNOW)
    const [a, b] = line(0.31).map(([x, y], i) => [x - (i ? e * 0.16 : 0), y + (i ? 0.16 * s : 0)])
    for (const z of [ends[0] - 0.12, ends[1] + 0.14]) k.bar([a[0], a[1], z], [b[0], b[1], z], 0.19, WHITE, 6)
    k.bar([b[0], b[1], ends[1] + 0.12], [b[0], b[1], ends[0] - 0.12], 0.2, WHITE, 6)
    if (!plain) for (let i = 0; i < 5; i++) { const z = mix(ends[1] + 0.5, ends[0] - 0.5, rnd()), l = 0.25 + 0.4 * rnd(); k.lathe(e * (half - 0.05), high + low - l + 0.05, z, [[0, 0], [0.05, l]], 'glass b8dcf0', { sides: 5 }) }
  }
  // Door, windows with shutters, and a balcony under the gable.
  const front = d / 2 + 0.01, pane = (x, y, z, turn) => k.within(x, y, z, turn, k => { k.box(0, 0, 0.02, 0.98, 0.94, 0.06, beam, { bevel: 0 }).box(0, 0.08, 0.05, 0.8, 0.78, 0.04, lit(), { bevel: 0 }).box(0, 0.08, 0.075, 0.05, 0.78, 0.03, beam, { bevel: 0 }).box(0, 0.44, 0.075, 0.8, 0.05, 0.03, beam, { bevel: 0 }).box(0, -0.05, 0.1, 1.08, 0.08, 0.18, WHITE, { bevel: 0 }); for (const s of [-1, 1]) k.box(s * 0.68, 0.02, 0.03, 0.32, 0.9, 0.05, cloth, { bevel: 0 }) })
  k.box(0, 0.5, front, 1.05, 1.75, 0.08, beam, { bevel: 0.01 }).box(0, 0.5, front + 0.04, 0.85, 1.62, 0.06, cloth, { bevel: 0.015 }).ball(0.3, 1.3, front + 0.1, 0.04, 'metal d9b04a', { sides: 7 }).box(0, 0.1, front + 0.5, 1.7, 0.4, 0.9, 'slabs b9b4bc', { bevel: 0.03 })
  for (const x of [-1, 1]) if (w > 5) pane(x * w * 0.32, 1.05, front, 0)
  if (!plain) for (const o of [-1, 1]) for (const z of [-d * 0.22, d * 0.22]) pane(o * (w / 2 + 0.01), 1.05, z, o * 90)
  if (!plain) { k.box(0, high + 0.12, front + 0.42, w * 0.62, 0.1, 0.84, 'planks 8a5a38', { bevel: 0.01 }); for (let i = 0; i <= 8; i++) k.box((i / 8 - 0.5) * w * 0.6, high + 0.2, front + 0.78, 0.09, 0.52, 0.05, beam, { bevel: 0 }); k.box(0, high + 0.7, front + 0.78, w * 0.62, 0.08, 0.12, beam, { bevel: 0.01 }).box(0, high + 0.77, front + 0.78, w * 0.6, 0.07, 0.16, WHITE, { bevel: 0.03 }) }
  pane(0, high + 0.5, front, 0)
  k.bar([0.62, 2.15, front], [0.62, 2.15, front + 0.3], 0.02, DARK, 5).lathe(0.62, 1.85, front + 0.3, [[0.06, 0], [0.1, 0.2], [0, 0.28]], 'lamp ffd08a', { sides: 6 })
  if (word) k.box(0, 2.28, front + 0.06, 1.9, 0.5, 0.07, PLANK, { bevel: 0.02 }).sign(0, 2.53, front + 0.105, 1.75, 0.42, word, { as: 'burnt', font: 'slab', paper: '#b98a55', ink: '#3a2418' })
  k.box(-w * 0.22, high + rise * 0.3, -d * 0.2, 0.75, rise + 0.75, 0.75, 'blocks a9a5ac 0.5 0.3', { bevel: 0.04 }).box(-w * 0.22, high + rise * 1.3 + 0.73, -d * 0.2, 0.95, 0.14, 0.95, 'slabs c4bfc6').ball(-w * 0.22, high + rise * 1.3 + 0.88, -d * 0.2, 0.42, WHITE, { sides: 8, tall: 0.45 })
}
// A lamp on a post, for those who ride at night.
const lamppost = (k, x, y, z, turn) => k.within(x, y, z, turn, k => {
  k.bar([0, -0.6, 0], [0, 2.7, 0], 0.075, POST, 7).bar([0, 2.55, 0], [0, 2.75, 0.55], 0.045, POST, 6).ball(0, 2.74, 0, 0.13, WHITE, { sides: 7, tall: 0.6 }).bar([0, 2.7, 0.5], [0, 2.5, 0.5], 0.012, DARK, 4)
  k.lathe(0, 2.2, 0.5, [[0.09, 0], [0.13, 0.24]], 'glow ffc56a', { sides: 6 }).lathe(0, 2.44, 0.5, [[0.17, 0], [0.05, 0.12], [0, 0.14]], DARK, { sides: 6 }).drum(0, 2.16, 0.5, 0.1, 0.04, DARK, { sides: 6, bevel: 0 })
})
function board(k, x, y, z, turn, text) {
  k.within(x, y, z, turn, k => {
    for (const q of [-1, 1]) k.bar([q, -0.8, -0.09], [q, 2.3, -0.09], 0.075, POST, 7).ball(q, 2.32, -0.09, 0.12, WHITE, { sides: 7, tall: 0.6 })
    k.box(0, 1.02, 0, 2.7, 1.16, 0.08, PLANK, { bevel: 0.03 }).box(0, 2.16, 0, 2.6, 0.1, 0.16, WHITE, { bevel: 0.04 }).sign(0, 1.6, 0.05, 2.5, 1.02, text, { as: 'burnt', font: 'slab', paper: '#b98a55', ink: '#3a2418' })
  })
}

// ---- The whole of it as one kit ------------------------------------------------------
export function build(map, way = descend(map)) {
  const k = new Kit(), rnd = seeded('run' + map.key), T = LOOK[map.theme], C = T.cloth, { list, forks, step, gate: s0, goal } = way, at = s => list[max(0, min(list.length - 1, round(s / step)))], bare = heights(way), g = {}, taken = []
  const clear = (x, z, r) => taken.every(([a, b, q]) => hypot(a - x, b - z) > q + r), take = (x, z, r) => taken.push([x, z, r])
  // Beside the run, `off` metres beyond where one can still ride: [x, y, z], or null where another way passes.
  const side = (s, o, off) => { const [x, z] = beside(s, o * (s.half + VERGE + off)), { e } = lie(way, x, z, g); return e > VERGE + off - 0.6 ? [x, bare(x, z, e), z] : null }
  for (const c of way.things) take(c.x, c.z, 2.5)
  for (const s of way.stands) take(s.x, s.z, 8)

  // Lamps first, for the snow has to know of them.
  const glows = []
  if (T.lamps) for (let s = s0 - 12, n = 0; s < goal + 10; s += T.lamps, n++) for (const o of [n % 2 ? 1 : -1, n % 2 ? -1 : 1]) { const p = side(at(s), o, 0.7); if (!p || !clear(p[0], p[2], 1)) continue; const [x, y, z] = p, t = at(s), into = [t.fz * o, -t.fx * o]; lamppost(k, x, y, z, Math.atan2(into[0], into[1]) * 180 / PI); glows.push([x + into[0] * 1.6, z + into[1] * 1.6, 8.5]); take(x, z, 1.6); break }

  // ---- The village at the end ----
  const houses = []
  const house = (s, o, off, turn, more = {}) => {
    const w = more.w ?? 5.6 + 1.6 * rnd(), d = more.d ?? 5.4 + 1.2 * rnd(), r = hypot(w, d) / 2 + 0.9, [x, z] = Array.isArray(s) ? s : beside(s, o * (s.half + VERGE + off + d / 2))
    if (lie(way, x, z, g).e < VERGE + r * 0.72 || !clear(x, z, r)) return
    const ys = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => bare(x + a * w * 0.6, z + b * d * 0.6)), y = mix(min(...ys), max(...ys), 0.62) - 0.1
    k.within(x, y, z, turn, k => chalet(k, rnd, { w, d, wall: pick(T.house, rnd), cloth: pick([C, '4a7a5c', 'd8a03c', '3f6d94'], rnd), down: y - min(...ys) + 1.2, ...more }))
    take(x, z, r); houses.push({ x, y, z, r }); const a = turn * PI / 180; glows.push([x + sin(a) * (d / 2 + 1.5), z + cos(a) * (d / 2 + 1.5), 6])
  }
  const end = list.at(-1), to = s => (o, slant = 0) => Math.atan2(s.fz * o, -s.fx * o) * 180 / PI + slant * o
  { const [x, z] = [end.x + end.fx * 19, end.z + end.fz * 19]; house([x, z], 1, 0, turnOf(end), { w: 9.4, d: 7, high: 2.9, word: 'HOT SOUP' }) }
  for (const [d, off] of [[-52, 5], [-30, 3.4], [-8, 4.6], [14, 3], [36, 4.4], [58, 3.4]]) for (const o of [-1, 1]) { const s = at(goal + d + 3 * o); house(s, o, off + 2 * rnd(), to(s)(o, 14 * (rnd() - 0.5))) }
  for (const [d, off] of [[-40, 17], [-14, 16], [12, 18], [40, 16]]) for (const o of [-1, 1]) if (rnd() < 0.8) { const s = at(goal + d + 5 * o); house(s, o, off + 4 * rnd(), to(s)(o, 30 * (rnd() - 0.5)), { plain: true }) }
  // A hut above the start, where the sleds are kept.
  { const s = at(s0 - 30); house(s, 1, 4, to(s)(1), { w: 5.4, d: 5, word: 'SLEDS' }) }

  land(k, way, glows)
  for (const c of way.kicks) ramp(k, way, c, C, rnd)
  for (const o of way.ices) ice(k, way, o, T.ice, rnd)
  // What earlier sleds have left: two grooves each, now here, now there.
  for (const l of [list, ...forks.map(f => f.list)]) for (let n = 0, many = l === list ? 6 : 2; n < many; n++) {
    const from = l === list ? round(s0 / step) + 2 : 3, swing = 3 + n * 1.7, part = l === list ? 1 / 5.2 : 1, a = l === list ? floor(from + (l.length - from) * n / many) : from, b = min(l.length - 4, floor(a + (l.length - from) * part)), spots = []
    const done = () => { if (spots.length > 6) for (const q of [-0.2, 0.2]) strip(k, way, spots, [q - 0.045, q + 0.045], 0.03, 'plaster c9d8ef'); spots.length = 0 }
    for (let i = a; i < b; i += 1) {
      const s = l[i], q = (s.half - 2.2) * (0.62 * sin(i * step / (23 + swing) + n * 2) + 0.3 * sin(i * step / 9.7 + n)), [x, z] = beside(s, q), m = i * step
      // Not over the lip of a ramp, nor on ice, nor through what stands there.
      if (way.kicks.some(c => { const dx = x - c.x, dz = z - c.z, on = dx * c.fx + dz * c.fz, off = abs(-dx * c.fz + dz * c.fx); return on > -c.long - 1 && on < 4 && off < c.half + 1 }) || l === list && way.ices.some(o => m > o.s0 - 3 && m < o.s1 + 3) || way.things.some(c => hypot(c.x - x, c.z - z) < c.size + 1.2)) { done(); continue }
      spots.push([x, z, -s.fz, s.fx])
    }
    done()
  }

  // ---- The start and the goal ----
  for (const [s, name] of [[at(s0), map.name], [at(goal), 'Finish']]) {
    const w = s.half + VERGE + 0.9, feet = [-1, 1].map(o => { const [x, z] = beside(s, o * w); take(x, z, 2); return bare(x, z, 0) }), top = max(...feet, s.y) + 5.1
    k.within(s.x, 0, s.z, turnOf(s), k => gate(k, { w, foot: (a, b) => bare(...turned(s, turnOf(s), a, b), 0), top, cloth: C, font: 'slab', name }))
    for (let r = 0; r < 3; r++) for (let n = 0; n < 16; n++) { const p = (d, q) => { const x = s.x + s.fx * d - s.fz * q, z = s.z + s.fz * d + s.fx * q; return [x, ground(way, x, z, g).y + 0.045, z] }, d = r * 0.5 - 0.75, q0 = (n / 8 - 1) * s.half * 0.94, q1 = ((n + 1) / 8 - 1) * s.half * 0.94; k.face(p(d, q0), p(d, q1), p(d + 0.5, q1), p(d + 0.5, q0), 'plaster ' + ((n + r) % 2 ? C : 'fdf8ee')) }
  }
  // Lamps on strings through the village, from post to post.
  for (const o of [-1, 1]) {
    let last = null
    for (let s = goal - 66; s <= goal + 58; s += 13) {
      const p = side(at(s), o, 1.1)
      if (!p || !clear(p[0], p[2], 0.2)) { last = null; continue }
      const [x, y, z] = p, tip = [x, y + 3.1, z]; k.bar([x, y - 0.5, z], tip, 0.06, POST, 6).ball(x, y + 3.12, z, 0.11, WHITE, { sides: 6, tall: 0.6 }); take(x, z, 0.8)
      if (last) bulbs(k, last, tip, { sag: 0.5, step: 1.3 })
      last = tip
    }
  }
  for (const { x, y, z, turn, down } of way.stands) k.within(x, y, z, turn, k => bench(k, C, down))

  // ---- Beside the run ----
  // Sticks with a coloured band show where it goes when the snow is deep: red on the left, blue on the right.
  for (let s = s0 + 14; s < goal - 6; s += 21) for (const o of [-1, 1]) { const p = side(at(s), o, 0.45); if (!p || !clear(p[0], p[2], 0.3)) continue; const [x, y, z] = p; k.bar([x, y - 0.4, z], [x, y + 1.5, z], 0.035, 'grain 8a6242', 4).drum(x, y + 1.05, z, 0.05, 0.3, o < 0 ? 'c8443a' : '3a6ea8', { sides: 6, bevel: 0 }).ball(x, y + 1.5, z, 0.06, WHITE, { sides: 5, tall: 0.8 }) }
  // Boards where it turns, boards with a word on them, soft heaps in the bends.
  for (const [w, o, text] of map.boards ?? []) { const s = at(s0 + w), p = side(s, o, 0.8); if (p) { board(k, ...p, turnOf(s) - o * 16, text); take(p[0], p[2], 2) } }
  list.forEach((s, i) => {
    const b = abs(s.bend), o = -sign(s.bend)
    if (b < 1 / 38 || i % 5 || i * step < s0 + 12 || i * step > goal - 20) return
    const p = side(s, o, 0.7)
    if (!p || !clear(p[0], p[2], 1)) return
    take(p[0], p[2], 1)
    if (i % 10) k.within(p[0], p[1] - 0.1, p[2], turnOf(s) + 90 + rnd() * 20, k => HEAPS.snow(k, rnd), { size: 1.2 })
    else k.within(p[0], p[1] - 0.15, p[2], Math.atan2(o * s.fz - s.fx * 0.7, -o * s.fx - s.fz * 0.7) * 180 / PI, k => arrows(k, o, C, rnd))
  })
  // A fence where the hillside falls off.
  for (const o of [-1, 1]) {
    let last = null
    for (let i = 4; i < list.length - 30; i += 2) {
      const s = list[i], p = (o < 0 ? s.left : s.right) < -5 ? side(s, o, 0.5) : null
      if (!p) { last = null; continue }
      const [x, y, z] = p
      k.bar([x, y - 0.5, z], [x + (rnd() - 0.5) * 0.1, y + 0.95, z], 0.075, POST, 6).ball(x, y + 0.96, z, 0.1, WHITE, { sides: 6, tall: 0.6 }); take(x, z, 0.6)
      if (last) for (const h of [0.42, 0.8]) k.bar([last[0], last[1] + h + 0.06 * rnd(), last[2]], [x, y + h, z], 0.05, 'grain 8a6242', 4)
      last = p
    }
  }
  // ---- In its way ----
  for (const { what, x, y, z, i } of way.things) {
    const turn = turnOf(list[i])
    if (what === 'rock') { crag(k, x, y - 0.1, z, 1.2, rnd, { tall: 1.25, sides: 9 }); crag(k, x + 1, y - 0.15, z + 0.4, 0.55, rnd, { sides: 6 }) }
    if (what === 'tree') { spruce(k, x, y, z, 9.5, pick(T.green, rnd), rnd, 2, 0.24); k.lathe(x, y - 0.25, z, [[1.15, 0], [0.8, 0.22], [0.3, 0.36]], WHITE, { sides: 10, smooth: true }) }
    if (what === 'snowman') snowman(k, x, y - 0.12, z, turn + 15, C, rnd)
    if (what === 'stump') stump(k, x, y, z, rnd)
  }

  // ---- The wood ----
  // Thick near the run, thinner and simpler further off, with clearings; open where the hillside falls away, so that one sees far.
  const x0 = way.middle[0] - way.size[0] / 2, x1 = way.middle[0] + way.size[0] / 2, z0 = list[0].z + 40, z1 = end.z - 78, zAll = [CREST, 105]
  for (const [cell, from, up, fine, thick] of [[5.8, VERGE + 1.7, 13, 2, 0.5], [8.4, 13, zAll[0] + 2, 1, 0.6], [16, zAll[0] + 2, zAll[1] + 25, 0, 0.55]]) for (let z = z0; z > z1; z -= cell) {
    const s = list[round(level(list, z))]
    for (let x = max(x0, s.x - 175) - up; x < min(x1, s.x + 175) + up; x += cell) {
      const a = x + (rnd() - 0.5) * cell * 0.9, b = z + (rnd() - 0.5) * cell * 0.9, roll = rnd(), big = rnd()
      const { e, side: o, y } = lie(way, a, b, g)
      if (e < from || e >= up || roll > thick * (0.62 + 0.75 * lumps(a / 26 + 11, b / 26)) + 0.12 || o < 0 && e < 16 + 10 * roll) continue
      if (!clear(a, b, 1.3) || hypot(a - at(s0).x, b - at(s0).z) < 24 && e < 9) continue
      if (fine === 2 && big < 0.13) { crag(k, a, y - 0.15, b, 0.7 + 1.1 * roll, rnd, { sides: 7 }); continue }
      const high = fine ? 6 + 6.5 * big : 9 + 6 * big
      spruce(k, a, fine === 2 ? bare(a, b, e) : y, b, high, pick(T.green, rnd), rnd, fine, 0.1)
      if (fine === 2) take(a, b, 1.2)
    }
  }
  // The mountains next door, on both sides and beyond the village.
  const stands = []
  for (let n = 0; n < 60 && stands.length < 26; n++) {
    const r = 130 + 110 * rnd(), t = -0.12 + 1.35 * rnd(), z = mix(list[0].z, end.z, t), s = list[round(level(list, max(end.z, min(list[0].z, z))))], o = n % 2 ? 1 : -1, x = s.x + o * (t > 1.12 ? 60 * rnd() : 250 + r + 150 * rnd())
    if (stands.some(q => hypot(q[0] - x, q[1] - z) < (q[2] + r) * 0.62) || list.some((q, i) => i % 20 === 0 && hypot(q.x - x, q.z - z) < r + 190)) continue
    stands.push([x, z, r]); peak(k, x, way.floor - 12, z, r, min((list[0].y - way.floor) * (0.6 + 0.5 * rnd()) + 30, r * (1.05 + 0.4 * rnd())), rnd)
  }
  return k
}
