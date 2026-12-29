import { topAt, wayOut } from '../world/blocks.js'

// The ways through a place made of boxes, for those who have to find them by themselves: where
// one can stand, from where to where one gets, and what is in between. It is worked out from the
// same boxes everybody bumps into, so it never knows a way that is none.
const { min, max, abs, hypot, floor, sqrt } = Math
const CELL = 0.5, BODY = 0.27, TALL = 0.95
const STEP = 0.34, HEAVE = 1.1, DROP = 2.7                    // walked up, pulled up on, jumped down
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]
const highest = b => b[5] + max(0, b[6] ?? 0) + max(0, b[7] ?? 0) + (b[8]?.points ? max(...b[8].points.map(p => p[1])) : 0)

// The first box a straight line runs into: { t from 0 to 1, n the way its side looks, b }, or null.
export function hit(solids, [ax, ay, az], [bx, by, bz]) {
  const dx = bx - ax, dy = by - ay, dz = bz - az
  let best = 1.0001, n = null, on = null
  for (const b of solids) {
    let from = 0, to = min(1, best), side = -1
    const top = b.high ??= highest(b)
    for (let i = 0; i < 3; i++) {
      const p = i === 0 ? ax : i === 1 ? ay : az, d = i === 0 ? dx : i === 1 ? dy : dz, lo = i === 0 ? b[0] : i === 1 ? b[4] : b[1], hi = i === 0 ? b[2] : i === 1 ? top : b[3]
      if (abs(d) < 1e-9) { if (p <= lo || p >= hi) { to = -1; break } continue }
      const u = (lo - p) / d, v = (hi - p) / d, near = min(u, v), far = max(u, v)
      if (near > from) { from = near; side = i }
      if (far < to) to = far
      if (from >= to) { to = -1; break }
    }
    if (to < 0) continue
    if (b[6] || b[7] || b[8]) {
      // A slope: along the piece inside its box, where does the line go below it?
      const steps = max(1, Math.ceil((to - from) * hypot(dx, dy, dz) / 0.06)); let t = -1
      for (let i = 0; i <= steps; i++) { const s = from + (to - from) * i / steps; if (ay + dy * s <= topAt(b, ax + dx * s, az + dz * s)) { t = s; if (i) side = 1; break } }
      if (t < 0) continue
      from = t
    }
    if (from < best) { best = from; on = b; n = [0, 0, 0]; if (side < 0) n[1] = 1; else n[side] = -Math.sign(side === 0 ? dx : side === 1 ? dy : dz) }
  }
  return on && { t: best, n, b: on }
}
export const clear = (solids, a, b) => !hit(solids, a, b)

export class Ways {
  // `box`: [x0, z0, x1, z1] of the place; `floor`: nothing below this is a place to stand on.
  constructor(solids, box, low = -Infinity) {
    this.solids = solids; this.box = box
    this.wide = Math.round((box[2] - box[0]) / CELL); this.deep = Math.round((box[3] - box[1]) / CELL)
    this.nodes = []; this.cells = []
    for (let j = 0; j < this.deep; j++) for (let i = 0; i < this.wide; i++) {
      const x = box[0] + (i + 0.5) * CELL, z = box[1] + (j + 0.5) * CELL
      const by = solids.filter(b => b[0] - 0.8 < x && b[2] + 0.8 > x && b[1] - 0.8 < z && b[3] + 0.8 > z), cell = []
      for (const b of by) {
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue
        const y = topAt(b, x, z)
        if (y < low || cell.some(n => abs(n.y - y) < 0.02) || !this.free(by, x, y, z)) continue
        cell.push({ x, y, z, i, j, by, links: [], id: this.nodes.length + cell.length, slope: !!(b[6] || b[7] || b[8]) })
      }
      this.nodes.push(...cell); this.cells.push(cell)
    }
    for (const n of this.nodes) this.link(n)
    for (const n of this.nodes) n.by = null
    this.ready()
  }
  // As plain lists of numbers, which another thread hands over in no time, and back again.
  packed() {
    const { nodes, wide, deep, box } = this, all = nodes.flatMap(n => n.links)
    return { wide, deep, box, spots: Float64Array.from(nodes.flatMap(n => [n.x, n.y, n.z])), cells: Int32Array.from(nodes, n => n.j * wide + n.i), slope: Uint8Array.from(nodes, n => +n.slope), many: Uint8Array.from(nodes, n => n.links.length), to: Int32Array.from(all, l => l[0]), long: Float64Array.from(all, l => l[1]), how: Int8Array.from(all, l => l[2]) }
  }
  static from({ wide, deep, box, spots, cells, slope, many, to, long, how }, solids) {
    const w = Object.assign(Object.create(Ways.prototype), { solids, wide, deep, box, nodes: [], cells: Array.from({ length: wide * deep }, () => []) })
    let l = 0
    for (let id = 0; id < cells.length; id++) {
      const links = [], n = { x: spots[id * 3], y: spots[id * 3 + 1], z: spots[id * 3 + 2], i: cells[id] % wide, j: floor(cells[id] / wide), by: null, links, id, slope: !!slope[id] }
      for (const end = l + many[id]; l < end; l++) links.push([to[l], long[l], how[l]])
      w.nodes.push(n); w.cells[cells[id]].push(n)
    }
    return w.ready()
  }
  ready() { const { length } = this.nodes; this.g = new Float32Array(length); this.from = new Int32Array(length); this.seen = new Int32Array(length); this.round = 0; return this }
  at(i, j) { return i < 0 || j < 0 || i >= this.wide || j >= this.deep ? [] : this.cells[j * this.wide + i] }
  // Is there room for a dog that stands there?
  free(by, x, y, z, r = BODY - 0.03) { return !by.some(b => b[4] < y + TALL && topAt(b, min(b[2], max(b[0], x)), min(b[3], max(b[1], z))) > y + STEP && wayOut(b, x, z, r)) }
  link(n) {
    DIRS.forEach(([di, dj], k) => {
      for (const far of k < 4 ? [1, 2] : [1]) for (const o of this.at(n.i + di * far, n.j + dj * far)) {
        const up = o.y - n.y, long = far * CELL * (k < 4 ? 1 : Math.SQRT2), top = max(n.y, o.y), steep = n.slope || o.slope
        const walk = far === 1 && abs(up) <= (steep ? 0.62 : STEP)
        if (!walk && (up > HEAVE || up < -DROP || k > 3)) continue
        // Two cells apart only over an edge, and only if there is no simple way between.
        if (far === 2 && abs(up) <= STEP) continue
        const mx = (n.x + o.x) / 2, mz = (n.z + o.z) / 2, by = far === 2 ? [...n.by, ...o.by] : n.by
        if (walk ? !this.free(by, mx, max(n.y, o.y) - (steep ? 0.05 : 0), mz) : !this.free(by, mx, top + 0.02, mz, 0.16) || !this.free(up > 0 ? n.by : o.by, up > 0 ? n.x : o.x, top + 0.02 - 0.3, up > 0 ? n.z : o.z, 0.12)) continue
        // No wall in between, however thin.
        if (!walk && [0.38, 0.8].some(h => hit(by, [n.x, top + h, n.z], [o.x, top + h, o.z]))) continue
        n.links.push([o.id, long + (walk ? abs(up) * 0.4 : up > 0 ? 2.2 + up : 0.6), walk ? 0 : up > 0 ? 1 : -1])
      }
    })
  }
  // The place to stand that is nearest to a point.
  near(x, y, z) {
    const i = floor((x - this.box[0]) / CELL), j = floor((z - this.box[1]) / CELL); let best = null, least = Infinity
    for (let r = 0; r < 7 && (!best || r < 2); r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (max(abs(a), abs(b)) !== r) continue
      for (const n of this.at(i + a, j + b)) { const d = hypot(n.x - x, n.z - z) + abs(n.y - y) * (n.y > y + STEP ? 4 : 1.5); if (d < least) { least = d; best = n } }
    }
    return best
  }
  // From one place to another: the places in between, or null. `worse(node)`: what is better gone around, as extra metres.
  path(a, b, worse = null) {
    if (!a || !b) return null
    const { nodes, g, from, seen } = this, round = ++this.round, heap = [], far = n => sqrt((n.x - b.x) ** 2 + (n.z - b.z) ** 2)
    const push = (f, id) => { let i = heap.push([f, id]) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= f) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c } } return top }
    g[a.id] = 0; seen[a.id] = round; from[a.id] = -1; push(far(a), a.id)
    while (heap.length) {
      const [f, id] = pop(), n = nodes[id]
      if (n === b) { const list = []; for (let k = id; k >= 0; k = from[k]) list.push(nodes[k]); return list.reverse() }
      if (f > g[id] + far(n) + 1e-3) continue
      for (const [to, cost] of n.links) {
        const o = nodes[to], all = g[id] + cost + (worse ? worse(o) : 0)
        if (seen[to] === round && g[to] <= all) continue
        seen[to] = round; g[to] = all; from[to] = id; push(all + far(o), to)
      }
    }
    return null
  }
  // Everything one can get to from there.
  reach(a) { const got = new Set([a.id]), todo = [a.id]; while (todo.length) for (const [to] of this.nodes[todo.pop()].links) if (!got.has(to)) { got.add(to); todo.push(to) } return got }
}
