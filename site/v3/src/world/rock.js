import { perlin2 } from './noise.js'

// Stones, teeth of stone, and whatever else is turned from a few rings of points.
const { sin, cos, abs, hypot, max, min, PI } = Math
const mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const rgb = hex => [16, 8, 0].map(s => parseInt(hex, 16) >> s & 255)
export const dice = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
// A boulder: a block of stone whose corners were knocked off. `y` is how high its middle lies.
export function boulder(k, x, y, z, r, tint, salt = 1, { flat = 0.8, wide = 1, solid = true, kind = 0, n = r > 0.9 ? 3 : 2 } = {}) {
  const a = salt * 1.7, s = sin(a), c = cos(a)
  const at = (p, q, t) => {
    const l = hypot(p, q, t), e = 0.28 + 0.72 / l, w = 1.12 + 0.4 * perlin2(31, p * 1.3 + salt * 3.1, q * 1.3 + t * 1.7 + salt), u = p * e * w * r * wide, v = t * e * w * r
    return [x + u * c + v * s, y + q * e * w * r * flat, z - u * s + v * c]
  }
  for (const [ux, uy, uz, vx, vy, vz] of [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 0, -1, 0, 1, 0], [0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1], [1, 0, 0, 0, 0, 1]]) {
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    if (ny < -0.5) continue
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([i, j]) => { const p = i / n * 2 - 1, t = j / n * 2 - 1; return at(nx + ux * p + vx * t, ny + uy * p + vy * t, nz + uz * p + vz * t) })
      const u = q[2].map((v, i) => v - q[0][i]), v = q[3].map((v, i) => v - q[1][i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...m)
      const e = q.map(p => k.corner(...p, ...m, { kind, colour: tint(m[1] / l, p[1] - y, ...p), u: 0, v: 0 }))
      k.index.push(e[0], e[1], e[2], e[0], e[2], e[3])
    }
  }
  if (solid) { const e = r * 0.78; k.solid(x - e, z - e, x + e, z + e, y - r, y + r * flat * 0.82) }
}
// A tooth of stone or ice from `y`, `tall` metres up, or down where that is negative. It begins `root` metres inside the stone.
export function tooth(k, x, y, z, r, tall, colour, tip, salt = 1, root = 0.12 * abs(tall), sides = 7) {
  const rows = [[1.9, -root / abs(tall)], [1.3, 0.04], [0.8, 0.2], [0.5, 0.55], [0.06, 1]], ring = rows.map(([w, t], i) => Array.from({ length: sides }, (_, s) => { const a = s / sides * 2 * PI + salt, q = r * w * (1 + 0.22 * sin(salt * 5 + s * 2.4 + i * 1.3)); return [x + q * sin(a) + 0.12 * tall * 0.3 * t * sin(salt * 9), y + tall * t, z + q * cos(a)] }))
  // It widens into the stone, and is darker there.
  const shade = rows.map(([, t], i) => blend(colour, tip, max(0, t)).map(v => v * [0.75, 0.9, 1, 1, 1][i]))
  for (let i = 0; i + 1 < rows.length; i++) for (let s = 0; s < sides; s++) {
    const t = (s + 1) % sides, q = tall > 0 ? [ring[i][s], ring[i][t], ring[i + 1][t], ring[i + 1][s]] : [ring[i][t], ring[i][s], ring[i + 1][s], ring[i + 1][t]], a = q.map(p => [p[0] - x, 0, p[2] - z])
    const e = q.map((p, n) => k.corner(...p, a[n][0] / r, 0.25 * Math.sign(tall), a[n][2] / r, { kind: 0, colour: shade[i + (n > 1 ? 1 : 0)], u: 0, v: 0 }))
    k.index.push(e[0], e[1], e[2], e[0], e[2], e[3])
  }
}
// Something round out of rows of [radius, height, colour, kind], from below upwards; it leans by `lean`.
export function turned(k, x, y, z, rows, sides = 9, { lean = [0, 0], salt = 0, rough = 0, sharp = false } = {}) {
  const at = (i, s) => { const [r, h] = rows[i], a = s / sides * 2 * PI + salt, q = r * (1 + rough * sin(salt * 7 + s * 2.4 + i * 1.9)); return [x + q * sin(a) + lean[0] * h, y + h, z + q * cos(a) + lean[1] * h, a] }
  for (let i = 0; i + 1 < rows.length; i++) {
    const [r0, h0, c0, kind = 0] = rows[i], [r1, h1, c1] = rows[i + 1], out = h1 - h0, up = r0 - r1, l = hypot(out, up) || 1
    for (let s = 0; s < sides; s++) {
      const mid = (s + 0.5) / sides * 2 * PI + salt, e = [[i, s, c0], [i, (s + 1) % sides, c0], [i + 1, (s + 1) % sides, c1], [i + 1, s, c1]].map(([i, s, c]) => { const [p, q, r, a] = at(i, s), b = sharp ? mid : a; return k.corner(p, q, r, sin(b) * out / l, up / l, cos(b) * out / l, { kind, colour: sharp ? c.map(v => min(255, v * (s % 2 ? 1 : 0.9))) : c, u: 0, v: 0 }) })
      if (r0 > 0) k.index.push(e[0], e[1], e[2])
      if (r1 > 0) k.index.push(e[0], e[2], e[3])
    }
  }
  return k
}
