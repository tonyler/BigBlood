// Square things to bump into and to stand on: walls, floors, counters, stairs.
// Each is a box [x0, z0, x1, z1, low, top, rise along x, rise along z]. A list of walls
// carries them as `walls.blocks`, so whoever knows the walls knows these too.
const CELL = 8
export class Blocks {
  constructor(boxes = []) {
    this.cells = new Map()
    this.none = []
    for (const b of boxes) this.add(b)
  }
  add(b) {
    // Every box is listed in each cell it comes near, so one look-up is enough.
    for (let i = Math.floor((b[0] - 1) / CELL); i <= Math.floor((b[2] + 1) / CELL); i++) for (let j = Math.floor((b[1] - 1) / CELL); j <= Math.floor((b[3] + 1) / CELL); j++) {
      const k = i * 1000 + j
      if (!this.cells.has(k)) this.cells.set(k, [])
      this.cells.get(k).push(b)
    }
  }
  near(x, z) { return this.cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? this.none }
}
// How high a box is under a point: stairs rise from one end to the other.
export const topAt = (b, x, z) => b[5]
  + (b[6] ? b[6] * Math.min(1, Math.max(0, (x - b[0]) / (b[2] - b[0]))) : 0) + (b[7] ? b[7] * Math.min(1, Math.max(0, (z - b[1]) / (b[3] - b[1]))) : 0)
// The shortest way out of a box for something round: [x, z, how far], or nothing if it does not touch.
export function wayOut(b, x, z, r) {
  const px = Math.min(b[2], Math.max(b[0], x)), pz = Math.min(b[3], Math.max(b[1], z)), dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz
  if (d2 >= r * r) return null
  if (d2 > 1e-10) { const d = Math.sqrt(d2); return [dx / d, dz / d, r - d] }
  const out = [x - b[0], b[2] - x, z - b[1], b[3] - z], least = Math.min(...out), k = out.indexOf(least)
  return [k === 0 ? -1 : k === 1 ? 1 : 0, k === 2 ? -1 : k === 3 ? 1 : 0, least + r]
}
