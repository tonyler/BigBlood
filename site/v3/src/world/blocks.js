import { PLACES, stones } from './under.js'

// Square things to bump into and to stand on: walls, floors, counters, stairs, roofs.
// Each is a box [x0, z0, x1, z1, low, top, rise along x, rise along z]. A list of walls
// carries them as `walls.blocks`, so whoever knows the walls knows these too.
// A roof has a ninth number, its shape: { along: 0 for x or 1 for z, points: [[metres from that
// side, height above `top`], …] }, or { at: (x, z) => height above `top` } for uneven rock. A box may also have
//   bounce   how fast it throws up whoever lands on it, metres a second
//   went     [x, y, z] it moved since the last frame; whoever stands on it goes with it
//   speed    [x, y, z] how fast it moves, metres a second; whoever jumps off takes that along
const CELL = 8
// The squares of cells with stone in them, a cell more on every side.
const CAVES = PLACES.map(p => [p.x0, p.z0, p.x1, p.z1].map((v, n) => Math.floor(v / CELL) + (n < 2 ? -1 : 1)))
export class Blocks {
  constructor(boxes = []) {
    this.cells = new Map()
    this.none = []
    this.rocks = new Map()       // the caves' own stone, joined to what stands there
    for (const b of boxes) this.add(b)
  }
  // `reach`: how far it moves about its place, along x and z. Its numbers may then change.
  add(b, reach) {
    // Every box is listed in each cell it comes near, so one look-up is enough.
    for (const k of this.keys(b, reach)) { if (!this.cells.has(k)) this.cells.set(k, []); this.rocks.delete(k); this.cells.get(k).push(b) }
  }
  // Takes one away again that never moved.
  drop(b) { for (const k of this.keys(b)) { const all = this.cells.get(k), n = all?.indexOf(b) ?? -1; if (n >= 0) { all.splice(n, 1); this.rocks.delete(k) } } }
  *keys(b, [rx, rz] = [0, 0]) {
    for (let i = Math.floor((b[0] - 1 - rx) / CELL); i <= Math.floor((b[2] + 1 + rx) / CELL); i++) for (let j = Math.floor((b[1] - 1 - rz) / CELL); j <= Math.floor((b[3] + 1 + rz) / CELL); j++) yield i * 1000 + j
  }
  near(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = i * 1000 + j, own = this.cells.get(k) ?? this.none
    if (!CAVES.some(([a, b, c, d]) => i >= a && j >= b && i <= c && j <= d)) return own
    let all = this.rocks.get(k)
    if (!all) { const rock = stones(i, j); this.rocks.set(k, all = rock.length ? [...own, ...rock] : own) }
    return all
  }
}
// How high a box is under a point: stairs rise from one end to the other, roofs follow their shape.
export const topAt = (b, x, z) => b[5]
  + (b[6] ? b[6] * Math.min(1, Math.max(0, (x - b[0]) / (b[2] - b[0]))) : 0) + (b[7] ? b[7] * Math.min(1, Math.max(0, (z - b[1]) / (b[3] - b[1]))) : 0)
  + (b[8] ? shape(b[8], x, z, b) : 0)
function shape({ along, points, at }, x, z, b) {
  if (at) return at(x, z)
  const t = along ? z - b[1] : x - b[0], last = points.length - 1
  if (t <= points[0][0]) return points[0][1]
  for (let i = 0; i < last; i++) { const [a, p] = points[i], [c, q] = points[i + 1]; if (t <= c) return p + (q - p) * (t - a) / (c - a) }
  return points[last][1]
}
// How steep a roof is there, along x and along z.
export function tilt(b, x, z) {
  const e = 0.12
  if (b[8]?.at) return [(b[8].at(x + e, z) - b[8].at(x - e, z)) / (2 * e), (b[8].at(x, z + e) - b[8].at(x, z - e)) / (2 * e)]
  return b[8]?.along ? [0, (topAt(b, x, z + e) - topAt(b, x, z - e)) / (2 * e)] : [(topAt(b, x + e, z) - topAt(b, x - e, z)) / (2 * e), 0]
}
// The shortest way out of a box for something round: [x, z, how far], or nothing if it does not touch.
export function wayOut(b, x, z, r) {
  const px = Math.min(b[2], Math.max(b[0], x)), pz = Math.min(b[3], Math.max(b[1], z)), dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz
  if (d2 >= r * r) return null
  if (d2 > 1e-10) { const d = Math.sqrt(d2); return [dx / d, dz / d, r - d] }
  const out = [x - b[0], b[2] - x, z - b[1], b[3] - z], least = Math.min(...out), k = out.indexOf(least)
  return [k === 0 ? -1 : k === 1 ? 1 : 0, k === 2 ? -1 : k === 3 ? 1 : 0, least + r]
}
