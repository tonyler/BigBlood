import { BufferAttribute, BufferGeometry, Mesh } from '../../vendor/three.core.js'
import { BEDS, CROP, FIELDS, MAZE, PRINT, TALL, placed, trodden } from '../world/farm.js'
import { ground } from '../world/terrain.js'

// The fields as one cloth over the land: ploughed earth close by, where the plants stand on it one by one, and
// further out, where they are no longer drawn, it rises to their height and wears their colours. See fieldVert.
// `lane`: metres from the middle of the field across its rows and along them, and half its size that way.
// `sown`: [what grows there, how many rows, how high it stands].
const STEP = 3.2, { round, max } = Math
export const TRACK = 8, PAW = 9           // the paths of the maze and the wheat with the paw in it, for the shader
export function cloth() {
  const position = [], lane = [], sown = [], index = []
  FIELDS.forEach(([a, b, c, d, crop], f) => {
    if (crop === CROP.orchard) return
    const { long, n, m, wide, deep } = BEDS[f], mu = (a + c) / 2, mw = (b + d) / 2, half = [(c - a) / 2, (d - b) / 2], rows = 3 * (long ? m : n)
    const dot = (u, w, high, kind = f === PRINT ? PAW : crop) => {
      const [x, z] = placed(u, w)
      position.push(x, ground(x, z), z)
      lane.push(...(long ? [w - mw, u - mu, half[1], half[0]] : [u - mu, w - mw, half[0], half[1]])); sown.push(kind, rows, high)
      return sown.length / 3 - 1
    }
    const quad = (p, q, r, s) => index.push(p, q, r, r, q, s)
    if (f === MAZE) {
      // Bed by bed, so that its hedges stand upright.
      const tall = (i, j) => i >= 0 && j >= 0 && i < n && j < m && !(trodden(f, a + (i + 0.5) * wide, b + (j + 0.5) * deep) > 0)
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const on = tall(i, j), u = a + i * wide, w = b + j * deep, h = on ? TALL[crop] : 0, kind = on ? crop : TRACK
        quad(dot(u, w, h, kind), dot(u + wide, w, h, kind), dot(u, w + deep, h, kind), dot(u + wide, w + deep, h, kind))
        if (on) for (const [e, g, p, q, r, s] of [[-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1], [0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1]]) if (!tall(i + e, j + g)) {
          const x = u + p * wide, z = w + q * deep, y = u + r * wide, v = w + s * deep
          quad(dot(x, z, 0), dot(y, v, 0), dot(x, z, h), dot(y, v, h))
        }
      }
      return
    }
    // Its border falls to the ground within a foot.
    const cuts = (from, to) => { const k = max(2, round((to - from) / STEP)); return [from, from + 0.35, ...Array.from({ length: k - 1 }, (_, i) => from + (to - from) * (i + 1) / k), to - 0.35, to] }
    const us = cuts(a, c), ws = cuts(b, d), first = sown.length / 3
    us.forEach((u, i) => ws.forEach((w, j) => dot(u, w, i && j && i < us.length - 1 && j < ws.length - 1 ? TALL[crop] * (0.94 + 0.12 * ((i * 0.618 + j * 0.382) % 1)) : 0)))
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < ws.length - 1; j++) { const k = first + i * ws.length + j; quad(k, k + ws.length, k + 1, k + ws.length + 1) }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('lane', new BufferAttribute(new Float32Array(lane), 4)); g.setAttribute('sown', new BufferAttribute(new Float32Array(sown), 3))
  g.setIndex(index); g.computeBoundingSphere()
  return g
}
export class Fields {
  constructor(group, paint) {
    this.mesh = new Mesh(cloth(), paint)
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 1.9
    group.add(this.mesh)
  }
  update(seen) { this.mesh.visible = seen(this.mesh.geometry.boundingSphere) }
}
