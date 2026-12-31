// Two surfaces of different paint in one and the same place: the graphics chip cannot tell which
// is in front, and what one sees is streaks and saw teeth that crawl while one walks. This finds
// them in a finished kit: a list of { at, area, paints }, the largest first.
import { PAINTS } from '../src/world/kit.js'

const { abs, min, max, round, hypot } = Math
const LEAF = PAINTS.indexOf('leaf')
const NEAR = 0.003                                           // closer than this counts as the same place

// What is left of a flat shape within a triangle, both anticlockwise lists of [u, v].
function cut(shape, by) {
  for (let i = 0; i < by.length && shape.length; i++) {
    const [ax, ay] = by[i], [bx, by1] = by[(i + 1) % by.length], side = ([x, y]) => (bx - ax) * (y - ay) - (by1 - ay) * (x - ax), out = []
    shape.forEach((p, k) => { const q = shape[(k + 1) % shape.length], s = side(p), t = side(q); if (s >= 0) out.push(p); if (s * t < 0) { const f = s / (s - t); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]) } })
    shape = out
  }
  return shape
}
const size = p => { let a = 0; p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; a += x * v - u * y }); return a / 2 }

export function flicker(kit, { least = 0.0004, hidden = () => false } = {}) {
  const { position: p, tint, look, index } = kit, planes = new Map(), found = []
  // Counted from the first corner: a place lies a thousand metres out, and there a slope is not exact enough.
  const o = [p[0], p[1], p[2]]
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => { const n = index[i + k] * 3; return [p[n] - o[0], p[n + 1] - o[1], p[n + 2] - o[2]] }), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n)
    if (l < least) continue
    for (let k = 0; k < 3; k++) n[k] /= l
    // Seen along its widest direction, the shape stays the same way round.
    const w = n.map(abs).indexOf(max(...n.map(abs))), [s, t] = n[w] > 0 ? [(w + 1) % 3, (w + 2) % 3] : [(w + 2) % 3, (w + 1) % 3], flat = [a, b, c].map(q => [q[s], q[t]])
    const off = n[0] * a[0] + n[1] * a[1] + n[2] * a[2], j = index[i], paint = [tint[j * 4], tint[j * 4 + 1], tint[j * 4 + 2], look[j * 4]].join()
    // Leaves lie in each other wherever a tree grows.
    const one = { leaf: look[j * 4] === LEAF, n, off, w, s, t, flat, paint, a, box: [min(...flat.map(q => q[0])), min(...flat.map(q => q[1])), max(...flat.map(q => q[0])), max(...flat.map(q => q[1]))] }
    const key = n.map(k => round(k * 40)).join() + ',' + round(off / 0.05)
    if (!planes.has(key)) planes.set(key, [])
    planes.get(key).push(one)
  }
  for (const [key, list] of planes) {
    const parts = key.split(','), next = planes.get([...parts.slice(0, 3), +parts[3] + 1].join()) ?? [], all = [...list, ...next].sort((a, b) => a.box[0] - b.box[0])
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length && all[k].box[0] < all[i].box[2]; k++) {
      const a = all[i], b = all[k]
      if (a.paint === b.paint || a.leaf && b.leaf || abs(a.n[0] * (b.a[0] - a.a[0]) + a.n[1] * (b.a[1] - a.a[1]) + a.n[2] * (b.a[2] - a.a[2])) > NEAR || a.w !== b.w || a.box[1] >= b.box[3] || b.box[1] >= a.box[3] || i >= list.length && k >= list.length) continue
      if (a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < 0.9998) continue
      const both = cut(a.flat, b.flat), area = both.length > 2 ? size(both) / abs(a.n[a.w]) : 0
      if (area < least) continue
      const at = [0, 0, 0], mid = [0, 1].map(k => both.reduce((s, q) => s + q[k], 0) / both.length)
      at[a.s] = mid[0]; at[a.t] = mid[1]; at[a.w] = (a.off - a.n[a.s] * mid[0] - a.n[a.t] * mid[1]) / a.n[a.w]
      for (let k = 0; k < 3; k++) at[k] += o[k]
      if (!hidden(at.map((v, k) => v + a.n[k] * 0.012))) found.push({ at, n: a.n, area, paints: [a.paint, b.paint] })
    }
  }
  return found.sort((a, b) => b.area - a.area)
}
// Inside of something solid nobody sees anything.
export const within = solids => ([x, y, z]) => solids.some(b => !b[6] && !b[7] && !b[8] && x > b[0] && x < b[2] && z > b[1] && z < b[3] && y > b[4] && y < b[5])
