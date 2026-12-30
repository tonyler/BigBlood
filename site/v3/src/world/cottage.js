import { Matrix4 } from '../../vendor/three.core.js'

// Small houses for the hamlets, and what stands about them: walls of logs, boards, stone or
// cane, steep roofs to walk on, decks on piles, stairs, wood piles and soft things that throw
// one up. As in the village, a house's front is at z = 0, its rooms lie at negative z and its
// floor is at height 0.
const { sin, cos, PI, max, min, round, ceil, hypot } = Math
export const T = 0.24                // how thick the walls are
const COURSE = 0.3                   // how thick a log is
export const door = (x = 0, w = 1.4, high = 1.8, more) => ({ x, w, low: 0, high, door: true, ...more })
export const pane = (x, w = 1.2, low = 0.6, high = 1.8, more) => ({ x, w, low, high, ...more })

// Several kits moved together, like `within` for one.
export function set(kits, x, y, z, turn, make) {
  const home = new Matrix4().makeRotationY(turn * PI / 180).setPosition(x, y, z)
  for (const k of kits) { k.stack.push(k.matrix); k.matrix = k.matrix.clone().multiply(home) }
  make(...kits)
  for (const k of kits) k.matrix = k.stack.pop()
}
// A wall's skin made of logs that lie or canes that stand: three faces each, so they catch the light.
function rows(k, x0, x1, low, high, colour, thick, upright) {
  const [a, b] = upright ? [x0, x1] : [low, high], n = max(1, round((b - a) / thick)), s = (b - a) / n, out = thick * 0.24
  for (let i = 0; i < n; i++) for (const [u, p, v, q] of [[0, 0, 0.24, out], [0.24, out, 0.76, out], [0.76, out, 1, 0]]) {
    const m = a + (i + u) * s, l = a + (i + v) * s
    if (upright) k.face([m, low, p], [l, low, q], [l, high, q], [m, high, p], colour)
    else k.face([x0, m, p], [x1, m, p], [x1, l, q], [x0, l, q], colour)
  }
}
// One wall along x, looking to +z, its outer face at z = 0, cut open by `holes`.
function wall([shell, inside, blind], length, h, holes, { out, skin, base, inner, trim, deep }) {
  const skirt = base ? 0.45 : 0
  const slab = (x0, x1, low, high) => {
    if (x1 - x0 < 0.005 || high - low < 0.005) return
    const x = (x0 + x1) / 2, w = x1 - x0
    shell.box(x, low, -T / 4, w, high - low, T / 2, out, { bevel: 0 })
    if (skin) rows(shell, x0, x1, low < 0 ? max(low, skirt - COURSE) : low, high, out, skin === 'logs' ? COURSE : 0.16, skin === 'canes')
    if (high > 0) inside.box(x, max(0, low), -T * 0.75, w, high - max(0, low), T / 2, inner, { bevel: 0 })
    if (base && low < 0) shell.box(x, low, 0.03, w, min(skirt, high) - low, 0.12, base, { bevel: 0 })
  }
  let from = -length / 2
  for (const c of [...holes.sort((a, b) => a.x - b.x), null]) {
    const to = c ? c.x - c.w / 2 : length / 2
    slab(from, to, -deep, h); shell.solid(from, -T, to, 0, -deep, h)
    if (!c) break
    from = c.x + c.w / 2
    slab(to, from, c.high, h); shell.solid(to, -T, from, 0, c.door ? c.high : -deep, h)
    if (c.door) shell.box(c.x, -deep, -T / 2, c.w, deep - 0.005, T, base ?? out, { bevel: 0 }); else slab(to, from, -deep, c.low)
    const tall = c.high - c.low, wide = T + 0.16
    for (const s of [-1, 1]) shell.box(c.x + s * c.w / 2, c.low, -T / 2 + 0.03, 0.1, tall, wide, trim)
    shell.box(c.x, c.high - 0.05, -T / 2 + 0.03, c.w + 0.2, 0.12, wide + 0.02, trim)
    if (!c.door) shell.box(c.x, c.low - 0.05, -T / 2 + 0.05, c.w + 0.2, 0.08, wide + 0.08, trim).box(c.x, c.low, -T / 2, 0.04, tall, 0.05, trim, { bevel: 0 }).box(c.x, c.low + tall * 0.58, -T / 2, c.w, 0.04, 0.05, trim, { bevel: 0 })
    if (c.shut) for (const s of [-1, 1]) shell.box(c.x + s * (c.w / 2 + 0.29), c.low, 0.11, 0.44, tall, 0.05, c.shut).box(c.x + s * (c.w / 2 + 0.29), c.low + tall * 0.44, 0.14, 0.44, 0.07, 0.03, trim, { bevel: 0 })
    if (c.leaf) shell.within(c.x - c.w / 2 + 0.05, 0.02, -T, 100, k => k.box(c.w * 0.46, 0, 0, c.w * 0.92, c.high - 0.08, 0.05, c.leaf).box(c.w * 0.46, 0.25, 0, c.w * 0.8, 0.1, 0.08, trim).box(c.w * 0.46, c.high - 0.5, 0, c.w * 0.8, 0.1, 0.08, trim).ball(c.w * 0.82, 0.8, 0, 0.045, 'metal e8c060', { sides: 7, flat: 2 }))
    blind.box(c.x, c.low, -T / 2, c.w, tall, 0.03, c.leaf ?? 'glass 5b6f86', { bevel: 0 })
  }
}
// A steep roof over a width of w and a depth of d. The ridge runs from front to back, or along
// x when `across`; it reaches `over` past the walls, `front` past the gables. `cap` is what lies on it: snow, a second layer of straw.
export function gable(k, w, d, y, rise, { colour, fill, trim, over = 0.5, front = over, across = false, cap, thick = 0.13, spars = 6 }) {
  k.within(0, y, -d / 2, across ? 90 : 0, k => {
    if (across) [w, d] = [d, w]
    const s = rise / (w / 2), half = w / 2 + over, end = d / 2 + front, low = -over * s
    const sheet = (out, u, t, e, paint) => {
      const foot = rise + u - out * s
      k.board([[-out, foot], [0, rise + u], [0, rise + u + t], [-out, foot + t]], -e, e, paint).board([[0, rise + u], [out, foot], [out, foot + t], [0, rise + u + t]], -e, e, paint)
    }
    if (fill) k.board([[-w / 2, 0], [w / 2, 0], [0, rise]], -d / 2, d / 2, fill)
    sheet(half, 0, thick, end, colour)
    if (cap) sheet(half - 0.1, thick, cap.t, end - 0.1, cap.colour); else k.box(0, rise + thick - 0.05, 0, 0.2, 0.12, end * 2 + 0.06, trim)
    for (const e of [-1, 1]) for (const g of [-1, 1]) k.bar([e * half, low + 0.03, g * end], [0, rise + 0.03, g * end], 0.07, trim, spars)
    const t = thick + (cap?.t ?? 0)
    k.roof(-end, end, -0.05, [[-half, low + t], [0, rise + t], [half, low + t]])
  })
}
// The whole house. `o`: w, d, high; out, skin ('logs' or 'canes'), base, inner, trim, floor;
// the holes of front, back, left and right; `roof` for `gable`; `fit(inside)` furnishes it.
export function cottage(kits, x, y, z, turn, o) {
  set(kits, x, y, z, turn, (shell, inside, blind) => {
    const { w, d, high = 2.4, deep = 0.5 } = o, all = [shell, inside, blind]
    for (const [name, a, b, t, l] of [['front', 0, 0, 0, w], ['back', 0, -d, 180, w], ['left', -w / 2, -d / 2, -90, d - 2 * T], ['right', w / 2, -d / 2, 90, d - 2 * T]])
      set(all, a, 0, b, t, () => wall(all, l, high, o[name] ?? [], { ...o, deep }))
    for (const a of [-1, 1]) for (const b of [0, 1]) {
      const u = a * (w / 2 - 0.04), v = b ? -d + 0.04 : -0.04, s = b ? -1 : 1
      shell.box(u, -deep, v, 0.24, high + deep, 0.24, o.skin === 'logs' ? o.out : o.trim, { bevel: 0 })
      // The logs reach past each other at the corners, by turns.
      if (o.skin === 'logs') for (let i = 0; i * COURSE < high - 0.05; i++) { const h = (i + 0.5) * COURSE, r = 0.135; i % 2 ? shell.bar([u, h, v - s * 0.02], [u + a * 0.32, h, v - s * 0.02], r, o.out, 6) : shell.bar([u - a * 0.02, h, v], [u - a * 0.02, h, v + s * 0.32], r, o.out, 6) }
    }
    inside.box(0, -0.12, -d / 2, w - T, 0.12, d - T, o.floor, { bevel: 0 })
    if (o.ceiling !== false) inside.box(0, high - 0.08, -d / 2, w - T, 0.08, d - T, o.ceiling ?? o.inner, { bevel: 0 })
    inside.solid(-w / 2, -d, w / 2, 0.06, -deep, 0)
    if (o.roof) gable(shell, w, d, high, o.roof.rise, { fill: o.out, trim: o.trim, ...o.roof })
    o.fit?.(inside, shell)
  })
}

// ---- Decks and stairs ------------------------------------------------------------------
// Boards from x0, z0 to x1, z1 with their top at y, on piles down to `floor(x, z)`.
export function deck(k, x0, z0, x1, z1, y, floor, { colour = 'planks a87a4c', pile = 'grain 7a5638', r = 0.11, step = 3, along = false, over = 0 } = {}) {
  const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, long = along ? d : w, n = max(1, round(long / 0.46))
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * long, wide = long / n - 0.03, u = 0.05 * sin(i * 2.3 + x); along ? k.box(x + u, y - 0.08, z0 + t, w, 0.08, wide, colour, { bevel: 0 }) : k.box(x0 + t, y - 0.08, z + u, wide, 0.08, d, colour, { bevel: 0 }) }
  for (const s of [-1, 1]) along ? k.box(x + s * (w / 2 - 0.25), y - 0.26, z, 0.16, 0.18, d - 0.1, pile, { bevel: 0 }) : k.box(x, y - 0.26, z + s * (d / 2 - 0.25), w - 0.1, 0.18, 0.16, pile, { bevel: 0 })
  k.solid(x0, z0, x1, z1, y - 0.2, y)
  const nx = max(1, round((w - 0.5) / step)), nz = max(1, round((d - 0.5) / step))
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (i % nx === 0 || j % nz === 0) {
    const a = x0 + 0.25 + (w - 0.5) * i / nx, b = z0 + 0.25 + (d - 0.5) * j / nz, foot = floor(a, b) - 0.4
    if (foot > y - 0.5) continue
    k.bar([a, foot, b], [a, y - 0.2 + over, b], r, pile, 7).solid(a - r, b - r, a + r, b + r, foot, y - 0.2)
  }
}
// A rail of posts and two bars along a line of points [x, z].
export function rail(k, y, points, { colour = 'grain 8a6440', high = 0.62, r = 0.04, step = 1.5 } = {}) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1], [c, d] = points[i], long = hypot(c - a, d - b), n = max(1, round(long / step))
    for (let j = i > 1 ? 1 : 0; j <= n; j++) k.bar([a + (c - a) * j / n, y - 0.05, b + (d - b) * j / n], [a + (c - a) * j / n, y + high + 0.06, b + (d - b) * j / n], r * 1.25, colour, 6)
    for (const h of [0.52, 1]) k.bar([a, y + high * h, b], [c, y + high * h, d], r, colour, 5)
    k.solid(min(a, c) - 0.06, min(b, d) - 0.06, max(a, c) + 0.06, max(b, d) + 0.06, y - 0.1, y + high)
  }
}
// Stairs that go down `high` metres towards +z, from the edge of something at z = 0. The top step is one below it.
export function steps(k, wide, high, { colour = 'planks a87a4c', side = 'grain 7a5638', low = 0, pitch = 1.5 } = {}) {
  const n = max(1, ceil(high / 0.26) - 1), run = high * pitch, each = run / n, up = high / (n + 1)
  for (let i = 0; i < n; i++) k.box(0, -(i + 1) * up - 0.09, (i + 0.5) * each, wide, 0.09, each + 0.03, colour, { bevel: 0.015 })
  if (side) for (const s of [-1, 1]) k.bar([s * (wide / 2 - 0.1), -0.16, -0.05], [s * (wide / 2 - 0.1), -high - low, run + low * pitch], 0.07, side, 6)
  else k.box(0, -high - 0.3, run / 2, wide - 0.02, 0.25, run, colour, { bevel: 0 })
  k.solid(-wide / 2, 0, wide / 2, run, -high - 0.5, -up * 0.5, 0, -high + up * 0.5)
}

// ---- Things that lie about ---------------------------------------------------------------
export function log(k, a, b, r, bark = 'grain 7d5a3c', heart = 'e8c288') {
  const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), u = a.map((v, i) => (b[i] - v) / l * 0.012)
  k.bar(a, b, r, bark, 9).bar(a.map((v, i) => v - u[i]), b.map((v, i) => v + u[i]), r * 0.82, heart, 9)
}
// Logs piled along x, `rows` high: a stair of rows, each lying in the grooves of the one below.
export function pile(k, long, base, high, r = 0.24) {
  for (let i = 0; i < high; i++) for (let j = 0; j < base - i; j++) { const z = (j - (base - i - 1) / 2) * 2 * r, e = 0.12 * sin(i * 5 + j * 3); log(k, [-long / 2 + e, r + i * r * 1.72, z], [long / 2 + e, r + i * r * 1.72, z], r * 0.99) }
  for (let i = 0; i < high; i++) { const half = (base - i) * r; k.solid(-long / 2, -half, long / 2, half, 0, 2 * r + i * r * 1.72) }
}
// Split wood stacked against a wall, x wide and looking to +z. The back end of each piece is in the box.
export function stack(k, w, h, d = 0.4) {
  const s = 0.17, n = round(w / s), m = round(h / s)
  k.box(0, 0, -d / 2, w, h - 0.03, d - 0.04, 'grain 6b4a30', { bevel: 0, solid: true })
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.within((i + 0.5) * w / n - w / 2, (j + 0.5) * h / m, 0, 0, k => k.lathe(0, 0, 0, [[s * 0.5, -0.03], [s * 0.5, 0.02 + 0.02 * ((i * 7 + j * 5) % 3)], [0, 0.02 + 0.02 * ((i * 7 + j * 5) % 3)]], ['e6c08a', 'd9ae74', 'f0d09c'][(i * 3 + j * 5) % 3], { sides: 5 + (i + j) % 2 }), { tip: 90, roll: i * 40 + j * 25 })
}
// Something soft that throws up whoever lands on it.
export function bouncy(k, x, y, z, w, d, h, speed, draw) {
  draw(k)
  k.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + h); k.solids[k.solids.length - 1].bounce = speed
}
export function barrel(k, x, y, z, { r = 0.27, h = 0.72, colour = 'planks 9a6236', hoop = 'metal 6d6a70' } = {}) {
  k.lathe(x, y, z, [[0, 0], [r * 0.84, 0], [r, h * 0.3], [r, h * 0.7], [r * 0.84, h], [r * 0.74, h], [r * 0.74, h - 0.04], [0, h - 0.04]], colour, { sides: 11, solid: true })
  for (const t of [0.24, 0.7]) k.lathe(x, y + h * t, z, [[r * 1.0, 0], [r * 1.03, 0.02], [r * 1.0, 0.06]], hoop, { sides: 11 })
}
// Little flags on a slack line.
export function flags(k, a, b, sag, colours, each = 0.62) {
  const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], long = hypot(b[0] - a[0], b[2] - a[2]), n = ceil(long / 1.6), m = round(long / each)
  for (let i = 0; i < n; i++) k.bar(at(i / n), at((i + 1) / n), 0.02, 'f3e6cc', 4)
  const turn = -Math.atan2(b[2] - a[2], b[0] - a[0]) * 180 / PI
  for (let i = 0; i < m; i++) { const [x, y, z] = at((i + 0.5) / m); k.within(x, y, z, turn, k => k.board([[-0.2, 0], [0.02 * sin(i * 3), -0.42], [0.2, 0]], -0.008, 0.008, 'cloth ' + colours[i % colours.length]), { tip: 14 * sin(i * 2.1) }) }
}
export const ring = (n, r, make, from = 0) => { for (let i = 0; i < n; i++) { const a = from + i / n * 2 * PI; make(r * sin(a), r * cos(a), a * 180 / PI, i) } }
