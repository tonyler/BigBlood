import { THEMES, seeded } from './world/arenas.js'
import { GATE, descend } from './world/slopes.js'

// A run of Avalanche Run on its card, as the maps at a ski lift are painted: the whole mountain from the front, the run winding
// down from the top, its bends wider than they are, the wood on both sides, and the snow on its way. See racemap.js for the roads.
const { floor, max, min, sin, round } = Math
const INK = '#2e1e1a'
const mix = (a, b, t) => '#' + [0, 2, 4].map(i => round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
export function mountain(map, canvas, wide, high) {
  const g = canvas.getContext('2d'), rnd = seeded(map.key), T = THEMES[map.theme], way = descend(map), { list, step, goal } = way
  canvas.width = wide; canvas.height = high
  const lit = T.ground[1], dim = T.shade, sky = g.createLinearGradient(0, 0, 0, high * 0.6)
  sky.addColorStop(0, '#' + T.sky[0]); sky.addColorStop(1, '#' + T.sky[1])
  g.fillStyle = sky; g.fillRect(0, 0, wide, high)
  if (T.stars) for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${T.stars * (0.2 + rnd() * 0.7)})`; g.fillRect(rnd() * wide, rnd() * high * 0.5, 1.6, 1.6) }
  g.lineJoin = g.lineCap = 'round'
  const shape = (points, fill, line, w = 1.6) => { g.beginPath(); for (const p of points) g.lineTo(...p); if (fill) { g.closePath(); g.fillStyle = fill; g.fill() } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke() } }
  // A row of peaks, each with its side in the shade.
  const peaks = (foot, tall, many, light, dark) => {
    for (let i = 0; i < many; i++) {
      const x = wide * (i + 0.5 + (rnd() - 0.5) * 0.5) / many, h = tall * (0.6 + rnd() * 0.5), w = h * (0.9 + rnd() * 0.35), top = [x, foot - h], jag = [[x + w * 0.1, foot - h * 0.7], [x - w * 0.05, foot - h * 0.48], [x + w * 0.14, foot - h * 0.2], [x + w * 0.05, foot]]
      shape([[x - w, foot], top, [x + w, foot]], light); shape([top, [x + w, foot], ...jag.reverse()], dark)
    }
  }
  peaks(high * 0.56, high * 0.42, 6, mix(T.mist, lit, 0.25), mix(T.mist, dim, 0.3))
  // The mountain itself, broad at the foot.
  const mid = wide / 2, top = 20
  shape([[-60, high + 4], [mid - wide * 0.3, high * 0.5], [mid - wide * 0.17, high * 0.3], [mid - wide * 0.05, top - 5], [mid + 6, top - 9], [mid + wide * 0.09, top + 8], [mid + wide * 0.2, high * 0.34], [mid + wide * 0.34, high * 0.52], [wide + 60, high + 4]], '#' + lit, INK)
  const shade = mix(lit, dim, 0.42), folds = [[-0.2, 0.42, 0.2], [0.17, 0.36, 0.24], [-0.33, 0.66, 0.2], [0.31, 0.6, 0.24], [0.05, 0.2, 0.14]]
  for (const [a, b, l] of folds) { const x = mid + a * wide, y = b * high; shape([[x, y], [x + l * wide * 0.32, y + l * high * 0.75], [x + l * wide * 0.2, y + l * high * 0.7], [x + l * wide * 0.12, y + l * high * 1.25], [x - l * wide * 0.02, y + l * high * 0.6]], shade) }
  // The run: how far down one is counts more towards the foot, where the mountain comes nearer.
  const xs = list.map(p => p.x), mx = (max(...xs) + min(...xs)) / 2, across = wide * 0.3 / (max(...xs) - min(...xs))
  const at = (x, s) => { const p = s / goal, near = 0.4 + p * 0.95; return [mid + (x - mx) * across * near, top + 8 + (high - top - 38) * (p * 0.72 + p * p * 0.28), near] }
  const line = list.filter((_, i) => i % 6 === 0 && i * step > GATE - 8 && i * step < goal + 4).map(p => at(p.x, p.i * step)), cuts = way.forks.map(f => f.list.filter((_, i, l) => i % 6 === 0 || i === l.length - 1).map(p => at(p.x, p.i * step)))
  const run = (points, colour, w, low = 0) => { for (let i = 1; i < points.length; i++) { const [a, b, n] = points[i - 1], [c, d] = points[i]; g.strokeStyle = colour; g.lineWidth = w * n; g.beginPath(); g.moveTo(a, b + low * n); g.lineTo(c, d + low * n); g.stroke() } }
  const blue = mix(lit, '3f8fc4', 0.34), pale = mix(lit, 'ffffff', 0.6)
  for (const c of cuts) { run(c, INK, 9.5); run(c, blue, 6) }
  run(line, INK, 16, 1); run(line, blue, 12.5, 0.6); run(line, pale, 9, -0.6)
  // Spruces wherever the run leaves room for them, the far ones first.
  const all = [...line, ...cuts.flat()], woods = []
  for (let i = 0; i < 420 && woods.length < 120; i++) {
    const p = 0.14 + rnd() * 0.84, y = top + 8 + (high - top - 24) * p, near = 0.4 + p * 0.95, x = mid + (rnd() - 0.5) * wide * (0.24 + p * 0.95)
    if (all.every(([u, v, n]) => Math.hypot(x - u, (y - v) * 1.1 - 3 * n) > 13 * n) && woods.every(([u, v]) => Math.hypot(x - u, y - v) > 7 * near)) woods.push([x, y, near])
  }
  const needles = mix('4f8a5c', dim, T.stars ? 0.45 : 0.16), under = mix('2f5c48', dim, T.stars ? 0.4 : 0.16)
  for (const [x, y, n] of woods.sort((a, b) => a[1] - b[1])) {
    const h = 15 * n
    g.fillStyle = mix(lit, dim, 0.6); g.beginPath(); g.ellipse(x + 2 * n, y + 0.6, 5 * n, 1.7 * n, 0, 0, 7); g.fill()
    shape([[x - h * 0.34, y], [x, y - h], [x + h * 0.34, y]], needles, INK, 1.1); shape([[x + h * 0.05, y - h * 0.8], [x + h * 0.32, y - 0.5], [x + h * 0.06, y - 0.5]], under)
    shape([[x - h * 0.15, y - h * 0.55], [x, y - h], [x + h * 0.13, y - h * 0.62], [x + h * 0.02, y - h * 0.5]], pale)
  }
  // The avalanche, not far behind the gate.
  const [ax, ay] = at(xs[floor(GATE / step)], GATE)
  for (const [colour, more] of [[INK, 1.5], [mix(lit, dim, 0.3), 0], [pale, -1.6]]) for (let i = 0; i < 9; i++) { const a = i / 8 * 2 - 1; g.fillStyle = colour; g.beginPath(); g.arc(ax + a * 17 - (more < 0 ? 1 : 0), ay - 7 + a * a * 7 + (more < 0 ? -1 : 0), max(1, 5.4 + sin(i * 5) * 1.6 + more), 0, 7); g.fill() }
  // The village where it ends.
  const [ex, ey] = at(xs[floor(goal / step)], goal)
  for (const [dx, dy, s, colour] of [[-74, -9, 0.85, 'b0663c'], [70, -10, 0.85, 'a4553a'], [-47, 4, 1.1, 'c47a48'], [46, 4, 1.1, 'b8683f'], [80, 9, 1.15, 'c98a52']]) {
    const x = ex + dx, y = ey + dy, w = 11 * s, h = 9 * s
    shape([[x - w, y], [x - w, y - h], [x, y - h * 2.1], [x + w, y - h], [x + w, y]], mix(colour, dim, T.stars ? 0.3 : 0.08), INK, 1.4)
    shape([[x - w * 1.3, y - h * 0.75], [x, y - h * 2.35], [x + w * 1.3, y - h * 0.75], [x + w * 1.1, y - h * 0.5], [x, y - h * 1.75], [x - w * 1.1, y - h * 0.5]], pale, INK, 1.1)
    g.fillStyle = T.stars ? '#ffd772' : '#fff0c0'; g.strokeStyle = INK; g.lineWidth = 0.9; g.beginPath(); g.rect(x - 2.6 * s, y - h * 0.85, 5.2 * s, 5 * s); g.fill(); g.stroke()
  }
  for (let i = 0; i < 16; i++) { g.fillStyle = (i + floor(i / 8)) % 2 ? '#fff' : INK; g.fillRect(ex - 16 + i % 8 * 4, ey - 25 + floor(i / 8) * 4, 4, 4) }
  g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(ex - 17, ey + 2); g.lineTo(ex - 17, ey - 26); g.moveTo(ex + 17, ey + 2); g.lineTo(ex + 17, ey - 26); g.stroke()
}
