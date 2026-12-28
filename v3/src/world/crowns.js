import { KIND } from './plants.js'
import { leafy } from './flora.js'

// Where leaves are: quick to ask, for a plane that brushes through a treetop.
const CELL = 4
export class Crowns {
  constructor(records) {
    this.cells = new Map()
    for (let a = 0; a < records.length; a += 8) {
      if (records[a + 6] !== KIND.crown) continue
      const [x, y, z, rx, ry, rz] = records.subarray(a, a + 6), one = [x, y, z, rx, ry, rz]
      for (let i = Math.floor((x - rx) / CELL); i <= (x + rx) / CELL; i++) for (let j = Math.floor((z - rz) / CELL); j <= (z + rz) / CELL; j++) {
        const key = i * 4096 + j
        if (this.cells.has(key)) this.cells.get(key).push(one); else this.cells.set(key, [one])
      }
    }
  }
  has(x, y, z) {
    for (const [a, b, c, u, v, w] of this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []) if (((x - a) / u) ** 2 + ((y - b) / v) ** 2 + ((z - c) / w) ** 2 < 1) return true
    return leafy(x, y, z)
  }
}
