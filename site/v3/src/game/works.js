import { ShapeUtils, Vector2 } from '../../vendor/three.core.js'
import { Kit, paint } from '../world/kit.js'
import { ground } from '../world/terrain.js'

// What somebody has built on a plot is a list of pieces: numbers, never a program. The page draws them with the
// same bricks as the village (world/kit.js), and the referee makes the same walls from the same list. Whoever
// writes such a list, by hand or with the studio (studio.js), gets it read here first: what is no piece stays out.
//
// Metres. x to the right and z to the front, where the gate is; y up from the highest ground below the work.
// `at` is the middle of a piece's bottom. `turn` round the upright axis, then `tip` to the front, then `roll` to its left, in degrees.
// As high as one likes; only far up, before the planes and the games in the sky begin, there is an end to it.
export const TOP = 600
export const MOST = { pieces: 1500, solids: 450, text: 60000, below: 3, depth: 3 }
// How many triangles a plot may show in all: what a graphics chip can take when a whole street is built up.
export const triangles = ([a, b, c, d]) => Math.min(36000, Math.round((4000 + (c - a) * (d - b) * 30) / 100) * 100)
const { abs, ceil, cos, floor, hypot, max, min, round, sin, sqrt, PI } = Math
// The paints that make sense by themselves; those with a pattern of their own size take two numbers more.
export const LOOKS = ['matt', 'plaster', 'planks', 'grain', 'brick', 'tiles', 'slabs', 'blocks', 'rock', 'metal', 'glass', 'cloth', 'leaf', 'checks', 'wet', 'glow', 'neon', 'lamp', 'disco']
const SIZED = { blocks: [1, 0.5, 0.2, 5], checks: [2, 0, 0, 12] }

// ---- Reading ----
// Every number comes out with at most three places behind the point, every piece with its fields in the same order.
const tidy = v => round(v * 1000) / 1000 || 0
const wrong = why => { throw Error(why) }
const number = (least, most, or) => (v, name) => v === undefined && or !== undefined ? or : typeof v === 'number' && v >= least && v <= most ? tidy(v) : wrong(`"${name}" has to be a number from ${least} to ${most}`)
const count = (least, most, or) => (v, name) => v === undefined ? or : Number.isInteger(v) && v >= least && v <= most ? v : wrong(`"${name}" has to be a whole number from ${least} to ${most}`)
const three = (least, most, or) => (v, name) => v === undefined && or ? or : Array.isArray(v) && v.length === 3 ? v.map(n => number(least, most)(n, name)) : wrong(`"${name}" has to be three numbers`)
const pairs = (least, most, [a, b], [c, d]) => (v, name) => Array.isArray(v) && v.length >= least && v.length <= most && v.every(p => Array.isArray(p) && p.length === 2) ? v.map(p => [number(a, b)(p[0], name), number(c, d)(p[1], name)]) : wrong(`"${name}" has to be ${least} to ${most} pairs of numbers`)
const flag = (v, name) => v === undefined || typeof v === 'boolean' ? v : wrong(`"${name}" has to be true or false`)
function look(v, name) {
  if (typeof v !== 'string' || v.length > 40) wrong(`"${name}" has to be a paint such as "planks 9a6a42"`)
  const parts = v.trim().toLowerCase().replace('#', '').split(/\s+/), [kind, hex, ...size] = parts.length > 1 ? parts : ['matt', parts[0]]
  if (!LOOKS.includes(kind) || !/^[0-9a-f]{6}$/.test(hex)) wrong(`"${v}" is no paint; one is a name (${LOOKS.join(', ')}) and a colour of six hex digits`)
  if (!SIZED[kind]) return kind === 'matt' ? hex : `${kind} ${hex}`
  const [u, w, least, most] = SIZED[kind], own = i => { const n = +size[i]; return size[i] === undefined ? [u, w][i] : n >= least && n <= most ? tidy(n) : wrong(`the sizes of "${kind}" go from ${least} to ${most}`) }
  return `${kind} ${hex} ${own(0)} ${own(1)}`
}
// A place in a work: as far to the sides as a plot is wide, and up as high as anybody builds.
const spot = or => (v, name) => v === undefined && or ? or : Array.isArray(v) && v.length === 3 ? v.map((n, i) => number(-70, i === 1 ? TOP : 70)(n, name)) : wrong(`"${name}" has to be three numbers`)
const PLACE = { at: spot() }, LEANS = { turn: number(-360, 360, 0), tip: number(-360, 360, 0), roll: number(-360, 360, 0) }, SKIN = { paint: look, solid: flag }
const FIELDS = {
  box: { ...PLACE, size: three(0.01, 70), ...LEANS, ...SKIN, sharp: flag },
  drum: { ...PLACE, r: number(0.01, 35), h: number(0.01, 70), top: (v, n) => v === undefined ? v : number(0, 35)(v, n), sides: count(3, 32), ...LEANS, ...SKIN },
  ball: { ...PLACE, r: number(0.01, 35), tall: number(0.05, 10, 1), sides: count(4, 24), ...LEANS, ...SKIN },
  lathe: { ...PLACE, line: pairs(2, 32, [0, 35], [-70, 70]), sides: count(3, 32), smooth: flag, ...LEANS, ...SKIN },
  bar: { from: spot(), to: spot(), r: number(0.005, 3), sides: count(3, 16), ...SKIN },
  board: { ...PLACE, points: pairs(3, 48, [-70, 70], [-70, 70]), holes: (v, name) => v === undefined ? v : Array.isArray(v) && v.length <= 24 ? v.map(h => pairs(3, 32, [-70, 70], [-70, 70])(h, name)) : wrong(`"${name}" has to be a list of outlines`), thick: number(0.01, 40), ...LEANS, ...SKIN },
  stairs: { ...PLACE, size: three(0.1, 40), turn: number(-360, 360, 0), ...SKIN },
  seat: { ...PLACE, turn: number(-360, 360, 0) },
  group: { at: spot([0, 0, 0]), ...LEANS, size: number(0.05, 20, 1), n: count(1, 200, 1), step: three(-70, 70, [0, 0, 0]), spin: number(-360, 360, 0), of: null }
}
FIELDS.group.of = (v, name, depth) => {
  if (depth >= MOST.depth) wrong('groups go three deep at most')
  return Array.isArray(v) && v.length && v.length <= 400 ? v.map(p => piece(p, depth + 1)) : wrong('"of" has to be a list of pieces')
}
export const SHAPES = Object.keys(FIELDS)
const area = line => ShapeUtils.area(line.map(([x, y]) => ({ x, y })))
const within = (line, [x, y]) => line.reduce((odd, [a, b], i) => { const [c, d] = line[(i + 1) % line.length]; return b > y !== d > y && x < a + (c - a) * (y - b) / (d - b) ? !odd : odd }, false)
// One piece, made tidy; throws the reason when it is none.
export function piece(p, depth = 0) {
  if (p === null || typeof p !== 'object' || !Object.hasOwn(FIELDS, p.do)) wrong(`"do" has to be one of ${SHAPES.join(', ')}`)
  const tidied = { do: p.do }
  for (const [name, reads] of Object.entries(FIELDS[p.do])) { const v = reads(p[name] ?? undefined, name, depth); if (v !== undefined && !(v === 0 && name in LEANS)) tidied[name] = v }
  if (p.do === 'bar' && hypot(...tidied.from.map((v, i) => v - tidied.to[i])) < 0.01) wrong('"from" and "to" are the same place')
  if (p.do === 'lathe' && hypot(tidied.line[0][1] - tidied.line.at(-1)[1], max(...tidied.line.map(l => l[0]))) < 0.01) wrong('it has no size')
  if (p.do === 'board' && abs(area(tidied.points)) < 1e-4) wrong('"points" go round nothing')
  if (p.do === 'board' && tidied.holes?.some(h => abs(area(h)) < 1e-4 || !h.every(q => within(tidied.points, q)))) wrong('every one of "holes" has to lie inside "points"')
  return tidied
}
// How many pieces that comes to once every group is laid out; stops counting when it is far too many.
const many = list => list.reduce((n, p) => min(1e6, n + (p.do === 'group' ? p.n * many(p.of) : 1)), 0)

// ---- Building ----
// Puts pieces into a kit, a real one or one that only measures.
export function lay(k, list) { for (const p of list) MAKES[p.do](k, p) }
const inside = (k, p, make) => k.within(...p.at, p.turn ?? 0, make, { tip: p.tip ?? 0, roll: p.roll ?? 0 })
const firm = (p, ...sizes) => p.solid ?? max(...sizes) > 0.3
const MAKES = {
  box: (k, p) => inside(k, p, () => { const [w, h, d] = p.size; k.box(0, 0, 0, w, h, d, p.paint, p.sharp || min(w, h, d) < 0.05 ? { bevel: 0 } : {}); if (firm(p, w, h, d)) wall(k, -w / 2, 0, -d / 2, w / 2, h, d / 2) }),
  drum: (k, p) => inside(k, p, () => { const { r, h, top = r } = p; k.drum(0, 0, 0, r, h, p.paint, { top, sides: p.sides ?? rounds(max(r, top)) }); if (firm(p, 2 * r, h)) turned(k, [[r, 0], [top, h]]) }),
  ball: (k, p) => inside(k, p, () => { const { r, tall } = p, n = 8; k.ball(0, r * tall, 0, r, p.paint, { tall, sides: p.sides ?? min(18, rounds(r)) }); if (p.solid) turned(k, Array.from({ length: n + 1 }, (_, i) => [r * sin(i / n * PI), r * tall * (1 - cos(i / n * PI))])) }),
  lathe: (k, p) => inside(k, p, () => { k.lathe(0, 0, 0, p.line, p.paint, { sides: p.sides ?? rounds(max(...p.line.map(l => l[0]))), smooth: !!p.smooth }); if (firm(p, ...p.line.map(l => 2 * l[0]))) turned(k, p.line) }),
  bar: (k, p) => { k.bar(p.from, p.to, p.r, p.paint, p.sides ?? (p.r < 0.05 ? 6 : 8)); if (p.solid) along(k, p) },
  board: (k, p) => inside(k, p, () => { cut(k, p.points, p.holes ?? [], p.thick, p.paint); if (firm(p, p.thick, ...sides(p.points))) slices(k, [p.points, ...p.holes ?? []], p.thick) }),
  // From the front, where they are low, up to the back.
  stairs: (k, p) => inside(k, p, () => {
    const [w, h, d] = p.size, n = max(1, ceil(h / 0.2)), deep = d / n
    for (let i = 0; i < n; i++) k.box(0, 0, d / 2 - (i + 0.5) * deep, w, h * (i + 1) / n, deep + (i + 1 < n ? 0.02 : 0), p.paint, { bevel: min(0.02, h / n * 0.2, deep * 0.2) })
    if (p.solid === false) return
    if (straight(k)) k.solid(-w / 2, -d / 2, w / 2, d / 2, 0, h, 0, -h)
    else for (let i = 0; i < n; i++) wall(k, -w / 2, 0, d / 2 - (i + 1) * deep, w / 2, h * (i + 1) / n, d / 2 - i * deep)
  }),
  seat: (k, p) => k.seat(...p.at, p.turn ?? 0),
  group: (k, p) => {
    for (let i = 0; i < p.n; i++) k.within(...p.at.map((v, a) => v + p.step[a] * i), (p.turn ?? 0) + p.spin * i, () => lay(k, p.of), { tip: p.tip ?? 0, roll: p.roll ?? 0, size: p.size })
  }
}
// Small round things need fewer sides than towers.
const rounds = r => r < 0.12 ? 8 : r < 0.5 ? 12 : r < 1.5 ? 16 : 24
const sides = points => [0, 1].map(i => max(...points.map(p => p[i])) - min(...points.map(p => p[i])))
// A shape sawn from a board, with bays, corners and holes as one likes, x and y of `points`; its middle is at z = 0.
function cut(k, points, holes, thick, colour) {
  const p = paint(colour), lines = [points, ...holes].map((l, i) => { const line = l.map(q => new Vector2(...q)); return ShapeUtils.isClockWise(line) === !i ? line.reverse() : line })
  const parts = ShapeUtils.triangulateShape(lines[0], lines.slice(1))
  for (const s of [1, -1]) {
    const ids = lines.flat().map(({ x, y }) => k.corner(x, y, s * thick / 2, 0, 0, s, p))
    for (const [a, b, c] of parts) s > 0 ? k.index.push(ids[a], ids[b], ids[c]) : k.index.push(ids[a], ids[c], ids[b])
  }
  for (const line of lines) line.forEach((a, i) => {
    const b = line[(i + 1) % line.length], q = [[a, 1], [a, -1], [b, -1], [b, 1]].map(([v, s]) => k.corner(v.x, v.y, s * thick / 2, b.y - a.y, a.x - b.x, 0, p))
    k.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
  })
}

// ---- What one bumps into ----
// The game knows only boxes that stand straight, and boxes with a sloping top. What is turned or leans is cut into small ones.
const FLAT = 1e-5
// Does the kit stand straight here, turned by quarters only?
function straight({ matrix: { elements: e } }) { const s = hypot(e[0], e[1], e[2]) * FLAT; return [0, 4, 8].every(c => [0, 1, 2].filter(i => abs(e[c + i]) > s).length === 1) && abs(e[5]) > s }
function wall(k, x0, y0, z0, x1, y1, z1) {
  const e = k.matrix.elements, half = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], mid = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]
  const way = [0, 1, 2].map(c => [0, 1, 2].map(i => e[c * 4 + i] * half[c])), at = [0, 1, 2].map(i => e[i] * mid[0] + e[4 + i] * mid[1] + e[8 + i] * mid[2] + e[12 + i])
  const put = (c, w, more) => { const r = [0, 1, 2].map(i => w.reduce((s, v) => s + abs(v[i]), 0)); if (r[0] > 0.01 && r[2] > 0.01 && r[1] > 0.005) k.solids.push(more ? more(c, r) : [c[0] - r[0], c[2] - r[2], c[0] + r[0], c[2] + r[2], c[1] - r[1], c[1] + r[1], 0, 0]) }
  const long = way.map(v => 2 * hypot(...v)), square = way.every(v => v.filter(n => abs(n) > max(...long) * FLAT).length <= 1)
  if (square) { put(at, way); return }
  // What stands upright is cut as one sees it from above, else the two longest sides are cut and the third is how thick it is.
  const stands = way.findIndex((v, i) => hypot(v[0], v[2]) < long[i] * FLAT), [a, b, c] = [0, 1, 2].sort((i, j) => (i === stands) - (j === stands) || long[j] - long[i])
  // Lies it so flat that one may walk on it, then its top slopes as it does, and the pieces may be larger.
  const up = way[c].map(v => v / (long[c] / 2 || 1)), t = up[1] < 0 ? -1 : 1, lies = stands < 0 && abs(up[1]) > 0.5, s = lies ? 1 : min(1, max(0.4, stands < 0 ? long[c] : long[b]))
  // A side that runs straight north or east needs no cuts, one that is nearly straight only a few.
  const cuts = i => max(1, ceil(way[i].map(abs).sort((u, v) => v - u)[1] * 2 * Math.SQRT2 / s - FLAT)), n = cuts(a), m = cuts(b)
  if (k.solids.length + n * m > 5000) { k.solids.length = max(k.solids.length, 5000); return }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const o = at.map((v, q) => v + way[a][q] * ((2 * i + 1) / n - 1) + way[b][q] * ((2 * j + 1) / m - 1))
    put(o, [way[a].map(v => v / n), way[b].map(v => v / m), way[c]], lies && ((o, r) => {
      const top = o.map((v, q) => v + way[c][q] * t), gx = -up[0] / up[1], gz = -up[2] / up[1], least = top[1] - abs(gx) * r[0] - abs(gz) * r[2]
      return [o[0] - r[0], o[2] - r[2], o[0] + r[0], o[2] + r[2], least - max(0.08, long[c] / abs(up[1])), least, 0, 0, slope(top[1] - gx * top[0] - gz * top[2] - least, gx, gz)]
    }))
  }
}
// A sloping top for world/blocks.js. A program cannot travel from one thread to another, its three numbers can.
export const slope = (y, gx, gz) => ({ at: (x, z) => y + gx * x + gz * z, of: [y, gx, gz] })
// Something round, by its outline: slices from the bottom up, each a few boxes wide.
function turned(k, line) {
  const low = min(...line.map(l => l[1])), high = max(...line.map(l => l[1])), wide = max(...line.map(l => l[0])), same = line.every(l => l[0] < 0.01 || abs(l[0] - wide) < 0.05), n = same ? 1 : max(1, min(10, ceil((high - low) / 0.3)))
  for (let i = 0; i < n; i++) {
    const a = low + (high - low) * i / n, b = low + (high - low) * (i + 1) / n
    let r = 0
    for (let j = 0; j + 1 < line.length; j++) {
      const [p, q] = line[j][1] < line[j + 1][1] ? [line[j], line[j + 1]] : [line[j + 1], line[j]], u = max(a, p[1]), v = min(b, q[1])
      if (u > v) continue
      const wide = y => q[1] - p[1] < 1e-6 ? max(p[0], q[0]) : p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1])
      if (v - u > 1e-6 || n === 1) r = max(r, (wide(u) + wide(v)) / 2)
    }
    if (r < 0.02) continue
    const m = r < 0.5 ? 1 : min(8, ceil(2 * r / 0.6))
    for (let j = 0; j < m; j++) { const z0 = -r + 2 * r * j / m, z1 = z0 + 2 * r / m, x = m === 1 ? r * 0.85 : sqrt(max(0, r * r - ((z0 + z1) / 2) ** 2)), f = m === 1 ? 0.85 : 1; wall(k, -x, a, z0 * f, x, b, z1 * f) }
  }
}
function along(k, { from, to, r }) {
  const long = hypot(...from.map((v, i) => v - to[i])), n = max(1, ceil(long / 0.4))
  for (let i = 0; i < n; i++) { const [a, b] = [i / n, (i + 1) / n].map(t => from.map((v, q) => v + (to[q] - v) * t)), lo = a.map((v, q) => min(v, b[q]) - r * 0.85), hi = a.map((v, q) => max(v, b[q]) + r * 0.85); wall(k, ...lo, ...hi) }
}
// A shape sawn from a board, cut into upright strips: arches, doors and windows stay open.
function slices(k, lines, thick) {
  const edges = lines.flatMap(l => l.map((p, i) => [p, l[(i + 1) % l.length]])), xs = [...new Set(lines.flat().map(p => p[0]))].sort((a, b) => a - b), open = []
  const strips = xs.slice(1).flatMap((x, i) => { const steep = edges.some(([p, q]) => min(p[0], q[0]) < x - 1e-6 && max(p[0], q[0]) > xs[i] + 1e-6 && abs(p[1] - q[1]) > 0.02), n = steep ? max(1, ceil((x - xs[i]) / 0.4)) : 1; return Array.from({ length: n }, (_, j) => [xs[i] + (x - xs[i]) * j / n, xs[i] + (x - xs[i]) * (j + 1) / n]) }).filter(([a, b]) => b - a > 1e-4)
  const ends = s => { const [x0, y0, x1, y1] = s; if (x1 - x0 > 0.01 && y1 - y0 > 0.01) wall(k, x0, y0, -thick / 2, x1, y1, thick / 2) }
  for (const [a, b] of strips) {
    const x = (a + b) / 2, ys = edges.flatMap(([p, q]) => p[0] <= x !== q[0] <= x ? [p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])] : []).sort((u, v) => u - v), now = []
    for (let i = 0; i + 1 < ys.length; i += 2) now.push([a, ys[i], b, ys[i + 1]])
    // Neighbours of the same height are one.
    for (const s of open.splice(0)) { const next = now.find(o => abs(o[1] - s[1]) < 0.02 && abs(o[3] - s[3]) < 0.02); if (next) next[0] = s[0]; else ends(s) }
    open.push(...now)
  }
  open.forEach(ends)
}

// ---- Measuring ----
const OVER = Error('more than anybody counts')
// A kit that keeps no corners, only how many there are and how far they reach. It gives up at `most` triangles in all:
// a short list can ask for millions, and to count them would keep everybody else waiting.
class Gauge extends Kit {
  constructor(most) { super(); this.index = { length: 0, all: 0, push(...a) { this.length += a.length; if ((this.all += a.length) > 3 * most) throw OVER } }; this.anew() }
  anew() { this.low = [1e9, 1e9, 1e9]; this.top = [-1e9, -1e9, -1e9]; this.index.length = 0 }
  corner(x, y, z) {
    const e = this.matrix.elements
    for (let i = 0; i < 3; i++) { const v = e[i] * x + e[4 + i] * y + e[8 + i] * z + e[12 + i]; if (v < this.low[i]) this.low[i] = v; if (v > this.top[i]) this.top[i] = v }
    return this.corners++
  }
}
// Reads a list of pieces for a work `size` = [wide, high, deep] and says what it comes to, and for every piece that
// cannot be built why: `wrong` = [[number, why], …], number -1 for all of it together. `most`: how far it counts.
export function weigh(list, size, room = 36000, most = 10 * room) {
  const wrong = [], pieces = [], parts = [], g = new Gauge(most), long = [-1, `it has more than ${MOST.pieces} pieces`]
  if (!Array.isArray(list) || !list.length) return { wrong: [[-1, 'there is nothing in it']], pieces, parts, triangles: 0, solids: 0 }
  if (list.length > MOST.pieces) return { wrong: [long], pieces, parts, triangles: 0, solids: 0 }
  let all = 0, sum = 0, high = 0
  for (const [i, raw] of list.entries()) {
    let p
    try { p = piece(raw) } catch (e) { wrong.push([i, e.message]); continue }
    const n = many([p])
    if ((all += n) > MOST.pieces) { wrong.push(long); break }
    g.anew()
    try { lay(g, [p]) } catch (e) { if (e !== OVER) throw e; sum = most + 1; break }
    const { low, top } = g, count = g.index.length / 3, says = [['x', 0, -size[0] / 2, size[0] / 2], ['y', 1, -MOST.below, size[1]], ['z', 2, -size[2] / 2, size[2] / 2]].filter(([, a, from, to]) => count && (low[a] < from - 0.06 || top[a] > to + 0.06)).map(([name, a, from, to]) => `it reaches from ${name} ${low[a].toFixed(2)} to ${top[a].toFixed(2)}, allowed is ${from.toFixed(2)} to ${to.toFixed(2)}`)
    if (says.length) { wrong.push([i, says.join('; ')]); continue }
    sum += count; if (count) high = max(high, top[1]); pieces.push(p); parts.push({ text: JSON.stringify(p), cost: 0.5 * n + count / 100 + (count ? hypot(...low.map((v, a) => a === 1 ? min(LOW, top[a] - v) : top[a] - v)) ** 2 / 40 : 0) })
  }
  if (sum > room) wrong.push([-1, `it has ${sum > most ? 'more than ' + most : sum} triangles, there is room for ${room}`])
  if (g.solids.length > MOST.solids) wrong.push([-1, `it has ${g.solids.length} walls to bump into, there is room for ${MOST.solids}: turned, round and leaning pieces cost most, "solid": false costs none`])
  if (parts.reduce((s, p) => s + p.text.length + 1, 1) > MOST.text) wrong.push([-1, `its list is longer than ${MOST.text} signs`])
  for (let m = LOW + 1; m <= ceil(high - 0.06); m++) parts.push({ text: `metre ${m}`, cost: metre(m), high: true })
  return { wrong, pieces, parts, triangles: sum, solids: g.solids.length }
}

// ---- What it costs ----
// In lamports of Solana, whole thousandths of a SOL. Something new costs by how many pieces and triangles it has and how large
// they are, and every metre above the first `LOW` costs extra, each a little more than the one below it. How large a piece is
// counts no more than `LOW` of its height, so that a tower costs the same in one piece or in storeys. A change costs what is
// new in it and a quarter of what goes, and never more than building it all anew. To move it, to pack it away, to put it up
// again and to clear it away costs nothing. The contract takes no more than `DEAREST` at once.
export const LOW = 10, NEW = 10, CHANGE = 5, GONE = 0.25, DEAREST = 5e9
const metre = m => 1 + (m - LOW) / 50
const price = n => min(DEAREST, ceil(n) * 1e6)
export const total = parts => parts.reduce((s, p) => s + p.cost, 0)
// What only the height costs: of a list of parts, or of something so many metres high.
export const rises = of => { let s = 0; if (Array.isArray(of)) for (const p of of) s += p.high ? p.cost : 0; else for (let m = LOW + 1; m <= ceil(of); m++) s += metre(m); return ceil(s) * 1e6 }
export const builds = parts => price(NEW + total(parts))
export function changes(old, parts) {
  const left = new Map(); for (const p of old) left.set(p.text, (left.get(p.text) ?? 0) + 1)
  let fresh = 0
  for (const p of parts) { const n = left.get(p.text); if (n) left.set(p.text, n - 1); else fresh += p.cost }
  let gone = 0
  for (const p of old) { const n = left.get(p.text); if (n) { left.set(p.text, n - 1); gone += p.cost } }
  return min(builds(parts), price(CHANGE + fresh + GONE * gone))
}

// ---- On the land ----
// A plot has its own directions: its middle is 0, 0 and its gate lies to the front. `quarter`: how often that is turned.
export function lot({ at: [a, b, c, d], gate: [x, z], floor: low }) {
  const quarter = z === d ? 0 : x === c ? 1 : z === b ? 2 : 3, [w, l] = quarter % 2 ? [d - b, c - a] : [c - a, d - b]
  return { x: (a + c) / 2, z: (b + d) / 2, quarter, wide: w, deep: l, low }
}
const TURNS = [[1, 0], [0, 1], [-1, 0], [0, -1]]        // cosine and sine of the quarters
const EDGE = 0.2                                        // metres free along the rope
// Where a work stands in the valley: its middle, and its quarters from the south.
export function stands(plot, { at: [u, v], turn }) { const l = lot(plot), [c, s] = TURNS[l.quarter]; return { x: l.x + u * c + v * s, z: l.z - u * s + v * c, quarter: (l.quarter + turn) % 4 } }
// How high the ground is below it: the highest and the lowest place, asked for every metre.
export function beds(plot, work) {
  const { x, z, quarter } = stands(plot, work), [w, , l] = work.size, [a, b] = quarter % 2 ? [l / 2, w / 2] : [w / 2, l / 2], n = ceil(2 * a), m = ceil(2 * b)
  let least = 1e9, most = -1e9
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const y = ground(x - a + 2 * a * i / n, z - b + 2 * b * j / m); least = min(least, y); most = max(most, y) }
  return [ceil(most * 100) / 100, least]
}
const real = (v, least, most) => typeof v === 'number' && v >= least && v <= most
// Is there room for it, inside the rope? `at` its middle, `turn` in quarters, `size` [wide, high, deep].
export function fits(plot, { at, turn, size }) {
  if (!Array.isArray(at) || at.length !== 2 || !Array.isArray(size) || size.length !== 3 || !Number.isInteger(turn) || turn < 0 || turn > 3 || !size.every((v, i) => real(v, 0.5, i === 1 ? TOP : 70))) return false
  const l = lot(plot), [a, b] = turn % 2 ? [size[2], size[0]] : [size[0], size[2]]
  return real(at[0], a / 2 + EDGE - l.wide / 2, l.wide / 2 - EDGE - a / 2) && real(at[1], b / 2 + EDGE - l.deep / 2, l.deep / 2 - EDGE - b / 2)
}
// Puts it there, into a kit that is drawn or one that only knows its walls.
export function raise(k, plot, work, list) { const { x, z, quarter } = stands(plot, work); return k.within(x, work.y, z, quarter * 90, () => lay(k, list)) }

// ---- On the way ----
// A list travels and is kept pressed together, as letters. Nobody can send one that unfolds to more than it may be.
export async function press(list) {
  const small = new Uint8Array(await new Response(new Blob([JSON.stringify(list)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  let text = ''; for (let i = 0; i < small.length; i += 8192) text += String.fromCharCode(...small.subarray(i, i + 8192))
  return btoa(text)
}
export async function unfold(text) {
  const small = Uint8Array.from(atob(text), c => c.charCodeAt(0)), read = new Blob([small]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), words = new TextDecoder()
  let out = '', n = 0
  for (;;) { const { done, value } = await read.read(); if (done) break; if ((n += value.length) > MOST.text * 1.2) { read.cancel().catch(() => {}); throw Error('too long') } out += words.decode(value, { stream: true }) }
  return JSON.parse(out + words.decode())
}
