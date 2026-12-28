import { Kit } from '../src/world/kit.js'

// Sheets of a drawing that lie in one plane, look the same way and overlap in different colours:
// they fight for the same pixels and flicker as soon as anything moves. [area, where] each.
const { abs, hypot, max, min, sign } = Math
export function fights(draw, near = 0.0008, least = 0.001) {
  const k = new Kit(), list = [], out = []
  draw(k)
  for (let i = 0; i < k.index.length; i += 3) {
    const v = [0, 1, 2].map(j => k.index[i + j] * 3).map(a => k.position.slice(a, a + 3)), [u, w] = [1, 2].map(j => v[j].map((q, n) => q - v[0][n]))
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n)
    if (l < 1e-6) continue
    const m = n.map(q => q / l), c = k.index[i]
    list.push({ v, m, d: m.reduce((s, q, j) => s + q * v[0][j], 0), paint: k.tint.slice(c * 4, c * 4 + 3) + '/' + k.look[c * 3], lo: [0, 1, 2].map(j => min(...v.map(p => p[j]))), hi: [0, 1, 2].map(j => max(...v.map(p => p[j]))) })
  }
  list.sort((a, b) => a.d - b.d)
  const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
  list.forEach((a, i) => {
    for (let j = i + 1; j < list.length && list[j].d - a.d < near; j++) {
      const b = list[j]
      if (a.paint === b.paint || a.m.reduce((s, q, n) => s + q * b.m[n], 0) < 0.9999 || [0, 1, 2].some(q => a.lo[q] > b.hi[q] + 1e-4 || b.lo[q] > a.hi[q] + 1e-4)) continue
      const size = a.m.map(abs), drop = size.indexOf(max(...size)), flat = p => p.filter((_, q) => q !== drop), q = b.v.map(flat), way = sign(area(q))
      let p = a.v.map(flat)
      for (let e = 0; e < 3; e++) {
        const s = q[e], t = q[(e + 1) % 3], side = c => way * ((t[0] - s[0]) * (c[1] - s[1]) - (t[1] - s[1]) * (c[0] - s[0]))
        p = p.flatMap((c, n) => { const d = p[(n + 1) % p.length], x = side(c), y = side(d); return [...x >= 0 ? [c] : [], ...x * y < 0 ? [[0, 1].map(m => c[m] + (d[m] - c[m]) * x / (x - y))] : []] })
      }
      const much = p.length > 2 ? abs(area(p)) : 0
      if (much > least) out.push([+much.toFixed(4), a.v[0].map(q => +q.toFixed(2)).join(), a.paint, b.paint])
    }
  })
  return out.sort((a, b) => b[0] - a[0])
}
