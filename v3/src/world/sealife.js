import { paint } from './kit.js'

// What lives at the bottom of the bay: kelp, corals, shells, fish, and the bubbles that rise there.
// The shader in graphics/built.js moves kelp, fish and bubbles by the clock, so they cost no more than stones.
const { sin, cos, PI, floor, sqrt } = Math
// Numbers that look thrown, the same for everybody.
export const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647
const CORALS = ['f2705c', 'f59a3e', 'ec5f9c', '9a6fd6', 'f6c94a', '4fc4b4']

// Ribbons that stand up from the ground and sway.
export function kelp(k, x, z, high, salt = 1) {
  const roll = dice(salt * 7919 + 13)
  for (let b = 0; b < 3; b++) {
    const p = paint(['kelp 7fae3e', 'kelp 5f9a48', 'kelp a3b545'][b]), a = roll() * 6.28, h = high * (0.62 + 0.38 * roll()), n = Math.max(3, Math.ceil(h / 0.95)), px = x + 0.3 * sin(a * 3), pz = z + 0.3 * cos(a * 3), phase = roll() * 6.28
    const row = side => Array.from({ length: n + 1 }, (_, i) => {
      const y = h * i / n, w = i === n ? 0.015 : 0.17 * (1 - 0.45 * i / n), t = a + i * 0.35, lean = 0.05 * y, off = i % 2 ? 0.09 : -0.09
      return [-1, 1].map(s => k.corner(px + (s * w + off) * cos(t) + lean * sin(a), y - 0.1, pz - (s * w + off) * sin(t) + lean * cos(a), side * sin(t), 0.35, side * cos(t), p, phase, y))
    })
    for (const side of [1, -1]) { const q = row(side); for (let i = 0; i < n; i++) { const [[a, b], [c, d]] = [q[i], q[i + 1]]; side > 0 ? k.index.push(a, b, d, a, d, c) : k.index.push(a, d, b, a, c, d) } }
  }
}
// A twig from a to b, thinner towards its round end: few triangles, for there are hundreds of them.
function twig(k, a, b, r, colour, sides = 4) {
  const p = paint(colour), d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), u = d.map(v => v / l), e = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], m = cross(u, e), h = Math.hypot(...m), v = m.map(q => q / h), w = cross(u, v)
  const rows = [[0, 1, 0], [0.88, 0.8, 0.4], [1, 0.05, 2]].map(([t, wide, up]) => Array.from({ length: sides }, (_, i) => { const c = cos(i / sides * 2 * PI), s = sin(i / sides * 2 * PI), n = v.map((q, j) => q * c + w[j] * s); return k.corner(...a.map((q, j) => q + d[j] * t + n[j] * r * wide), ...n.map((q, j) => q + u[j] * up), p) }))
  for (let i = 0; i < 2; i++) for (let j = 0; j < sides; j++) { const n = (j + 1) % sides, [a, b, c, d] = [rows[i][j], rows[i][n], rows[i + 1][n], rows[i + 1][j]]; k.index.push(a, b, c, a, c, d) }
}
// A flat rib, seen from both sides.
function rib(k, [ax, ay], [bx, by], r, colour) {
  const l = Math.hypot(bx - ax, by - ay), u = (by - ay) / l * r, v = (ax - bx) / l * r, q = [[ax + u, ay + v, 0], [bx + u, by + v, 0], [bx - u, by - v, 0], [ax - u, ay - v, 0]]
  k.face(...q, colour).face(...q.reverse(), colour)
}
// One coral, `s` big. Kinds: 0 a bush of fingers, 1 tubes, 2 a round one, 3 tables, 4 a fan.
export function coral(k, x, z, s, kind, salt = 1, y = 0) {
  const roll = dice(salt * 104729 + 7), hue = CORALS[floor(roll() * 6)], pale = 'fff0dc'
  k.within(x, y, z, roll() * 360, k => {
    if (kind === 0) for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + roll(), l = 0.55 + 0.4 * roll(), x1 = 0.34 * sin(a), z1 = 0.34 * cos(a), top = [x1 * 1.9, l + 0.25, z1 * 1.9]
      twig(k, [x1 * 0.2, -0.1, z1 * 0.2], [x1, l * 0.62, z1], 0.09, hue); twig(k, [x1, l * 0.5, z1], top, 0.075, hue); twig(k, top.map((v, j) => v - [x1, l, z1][j] * 0.12), top.map((v, j) => v + [x1, l, z1][j] * 0.05), 0.075, pale)
    }
    else if (kind === 1) for (let i = 0; i < 6; i++) {
      const a = i * 2.4, d = 0.13 * sqrt(i), h = 0.45 + 0.6 * roll()
      k.lathe(d * 1.6 * sin(a), -0.1, d * 1.6 * cos(a), [[0.08, 0], [0.13, h], [0.09, h], [0.07, h - 0.14]], hue, { sides: 6, roll: -d * 34 * sin(a), tip: d * 34 * cos(a) })
    }
    else if (kind === 2) k.ball(0, 0.18, 0, 0.55, hue, { sides: 9, tall: 0.75 }).ball(0.5, 0.05, 0.25, 0.32, hue, { sides: 7, tall: 0.8 })
    else if (kind === 3) for (const [a, b, c, r] of [[0, 0.5, 0, 0.75], [0.35, 0.86, 0.2, 0.5], [-0.3, 0.25, 0.3, 0.45]]) k.lathe(a, b - 0.5, c, [[0.1, 0], [0.12, 0.35], [r, 0.54], [0, 0.57]], hue, { sides: 9 })
    else for (const t of [0, 70]) k.within(0, -0.1, 0, t, k => {
      for (let i = -3; i <= 3; i++) { const a = i * 0.3, l = 1.15 - 0.09 * i * i; rib(k, [0, 0], [l * sin(a), l * cos(a)], 0.045, hue) }
      for (const r of [0.45, 0.8]) for (let i = -3; i < 3; i++) rib(k, [r * sin(i * 0.3), r * cos(i * 0.3)], [r * sin(i * 0.3 + 0.3), r * cos(i * 0.3 + 0.3)], 0.032, hue)
    }, { size: t ? 0.7 : 1 })
  }, { size: s })
}
// A shell, a star or a glowing flower on the sand.
export function trinket(k, x, z, kind, salt = 1, y = 0) {
  const roll = dice(salt * 15485863 % 2147483 + 3), hue = CORALS[floor(roll() * 6)]
  k.within(x, y, z, roll() * 360, k => {
    if (kind === 0) for (let i = 0; i < 5; i++) k.within(0, 0, 0, i * 72, k => k.face([-0.1, 0.02, 0.12], [0, 0.03, 0.38], [0, 0.1, 0.16], [0, 0.11, 0], hue).face([0, 0.11, 0], [0, 0.1, 0.16], [0, 0.03, 0.38], [0.1, 0.02, 0.12], hue))
    else if (kind === 1) k.lathe(0, 0.13, 0, [[0.02, 0], [0.17, 0.12], [0.15, 0.2], [0.12, 0.3], [0.09, 0.4], [0, 0.56]], 'f6dcc0', { sides: 7, tip: 78 })
    else { k.lathe(0, -0.05, 0, [[0.09, 0], [0.12, 0.2], [0, 0.22]], '6a5a8a', { sides: 7 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; twig(k, [0.06 * sin(a), 0.1, 0.06 * cos(a)], [0.24 * sin(a), 0.34 + 0.06 * (i % 2), 0.24 * cos(a)], 0.03, 'glow 7ff0dc', 3) } k.ball(0, 0.3, 0, 0.07, 'glow d8fff2', { sides: 6 }) }
  })
}
// A shoal that swims in rings: n fish, up to r metres from the middle of the four metre cell its place lies in.
export function shoal(k, x, y, z, n, r, colours, size = 0.5, salt = 1) {
  const roll = dice(salt * 6151 + 11), w = k.spot(x, y, z), at = [x, y, z].map((v, i) => v + floor(w[i] / 4) * 4 + 2 - w[i])
  // Nose, back, belly, two cheeks, where the tail begins, and its two tips.
  const P = [[0.5, 0, 0], [0.06, 0.21, 0], [0.06, -0.18, 0], [0.1, 0, 0.1], [0.1, 0, -0.1], [-0.32, 0, 0], [-0.56, 0.19, 0], [-0.56, -0.19, 0]], T = [[0, 1, 3], [0, 3, 2], [0, 4, 1], [0, 2, 4], [5, 3, 1], [5, 2, 3], [5, 1, 4], [5, 4, 2], [5, 6, 7], [5, 7, 6]]
  const way = roll() < 0.5 ? -1 : 1
  for (let i = 0; i < n; i++) {
    const p = paint(`fish ${colours[i % colours.length]} ${(way * r * (0.45 + 0.55 * roll())).toFixed(2)} ${(roll() * 2.4).toFixed(2)}`), s = size * (0.75 + 0.5 * roll()), dy = (roll() - 0.5) * 2.6
    for (const t of T) {
      const [a, b, c] = t.map(j => P[j]), u = b.map((v, i) => v - a[i]), v = c.map((v, i) => v - a[i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      k.index.push(...[a, b, c].map(q => k.corner(at[0] + q[0] * s, at[1] + dy + q[1] * s, at[2] + q[2] * s, ...m, p)))
    }
  }
}
// Bubbles that rise from a place, `high` metres.
export function bubbles(k, x, y, z, n, high, wide, big = 0.1, salt = 1) {
  const roll = dice(salt * 3571 + 5), kind = paint('bubble ffffff').kind
  for (let i = 0; i < n; i++) {
    const p = { kind, colour: [high * 10, big * 1000 * (0.45 + 0.55 * roll()), wide * 100 * roll()].map(v => Math.min(255, Math.round(v))) }, t = (i + roll()) / n
    const q = [0, 1, 3, 2].map(c => k.corner(x, y, z, 0, 1, 0, p, c, t))
    k.index.push(q[0], q[1], q[2], q[0], q[2], q[3])
  }
}
// A crack in the ground that breathes. `top`: how high the sea stands over it; the bubbles reach it.
export function vent(k, x, z, top, r = 1.5, salt = 1) {
  const roll = dice(salt * 911 + 3)
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.3 * roll(), s = 0.35 + 0.35 * roll(); k.ball(x + (r + 0.25) * sin(a), 0.05, z + (r + 0.25) * cos(a), s, ['8f8a94', 'a59c98', '7c7f92'][i % 3], { sides: 6, tall: 0.75 }) }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; k.lathe(x + 0.55 * r * sin(a), -0.05, z + 0.55 * r * cos(a), [[0.3, 0], [0.17, 0.3], [0.1, 0.3], [0.08, 0.1]], 'c9a58a', { sides: 7 }).ball(x + 0.55 * r * sin(a), 0.2, z + 0.55 * r * cos(a), 0.09, 'glow 8ff4e4', { sides: 6 }) }
  bubbles(k, x, 0.1, z, 54, top - 0.1, r * 0.62, 0.15, salt)
}
// The same seen from a boat: white rings on the water, and bubbles that burst.
export function boil(k, x, y, z, r, salt = 1) {
  const p = paint('foam ffffff'), q = [[-1, 1], [1, 1], [1, -1], [-1, -1]]
  const a = q.map(([u, w]) => k.corner(x + u * r, y + 0.07, z + w * r, 0, 1, 0, p, u, w))
  k.index.push(a[0], a[1], a[2], a[0], a[2], a[3])
  bubbles(k, x, y - 0.25, z, 12, 0.6, r * 0.5, 0.16, salt)
}
// Corals, shells and kelp all over a round place, where `free` says there is room.
export function garden(k, r, n, free, salt = 1, tall = 5) {
  const roll = dice(salt * 7307 + 29)
  for (let i = 0; i < n; i++) {
    const a = roll() * 2 * PI, d = r * sqrt(roll()), x = d * sin(a), z = d * cos(a), what = roll(), s = roll(), t = roll()
    if (!free(x, z)) continue
    if (what < 0.36) { kelp(k, x, z, tall * (0.45 + 0.55 * s), salt * 100 + i); if (t < 0.6) kelp(k, x + 0.8 * s + 0.3, z + 0.7 * t, tall * (0.3 + 0.5 * t), salt * 100 + i + 50) }
    else if (what < 0.8) { const kind = floor(t * 5); coral(k, x, z, 0.8 + 1.1 * s, kind, salt * 100 + i); if (s > 0.45) coral(k, x + 0.9, z + 0.5 - s, 0.5 + 0.4 * t, (kind + 2) % 5, salt * 100 + i + 9) }
    else trinket(k, x, z, floor(t * 3), salt * 100 + i)
  }
}
export const near = (x, z, list, pad = 0.8) => list.some(([a, b, c, d]) => x > a - pad && z > b - pad && x < c + pad && z < d + pad)
