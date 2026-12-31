import { Kit, Plan } from './kit.js'
import { THEMES, frond, placeOf, seeded } from './arenas.js'

// The fields of the paintball shop: small places with walls to hide behind, stairs to climb and
// windows to look out of, high above the lands like all maps of the mini games.
//
// A map: { key, name, theme, stars, about, size: [wide, deep], goals: [bronze, silver, gold], draw(k, set, rnd) }
//   draw   builds it with the kit; the middle of the field is 0, 0, 0. `set` takes what is not a
//          wall: set.start(x, z, y) where players begin, set.gift(x, z, y) where help lies about
// What stands on it is written with the shapes below, all of them solid.
const { sin, cos, PI, min, max, abs, floor, round, atan2, hypot } = Math
export const FIRST = 36                                      // its places come after those of the tracks
const pick = (list, r) => list[floor(r() * list.length) % list.length]
const STOREY = 2.1

// ---- Things to build a field from ------------------------------------------------
export const block = (k, x0, z0, x1, z1, low, top, paint, bevel = 0) => k.box((x0 + x1) / 2, low, (z0 + z1) / 2, x1 - x0, top - low, z1 - z0, paint, { solid: true, bevel })
// A wall along x with holes in it: [middle, width, from, to], from its own floor up. The frame of a hole
// stands a little way into it: were it flush with the wall inside, one would see both at once, in streaks.
function wall(k, long, high, holes, paint, { thick = 0.16, trim = null, sill = false } = {}) {
  const side = [...holes].sort((a, b) => a[0] - b[0]); let x = -long / 2
  const put = (a, b, low, top) => { if (b - a > 0.01 && top - low > 0.01) block(k, a, -thick / 2, b, thick / 2, low, top, paint) }
  for (const [m, w, low, top] of side) {
    const a = m - w / 2, b = m + w / 2
    put(x, a, 0, high); put(a, b, 0, low); put(a, b, top, high); x = b
    if (trim) {
      const t = thick + 0.07, e = 0.09, lip = 0.015, wide = w + 2 * (e - lip), foot = low > 0.1 ? low + lip : low
      for (const x of [a + lip - e / 2, b - lip + e / 2]) k.box(x, foot, 0, e, top - lip - foot, t, trim, { bevel: 0 })
      k.box(m, top - lip, 0, wide, e, t, trim, { bevel: 0 })
      if (low > 0.1) k.box(m, foot - e, 0, wide + (sill ? 0.06 : 0), e, t + (sill ? 0.1 : 0), trim, { bevel: 0 })
    }
  }
  put(x, long / 2, 0, high)
}
// A slope from x = 0 up to x = `long`, as wide as `wide` along z.
// Solid below, so that nobody runs into a wall one does not see.
export function ramp(k, x, y, z, turn, long, wide, rise, paint) {
  k.within(x, y, z, turn, k => {
    k.board([[0, 0], [long, 0], [long, rise]], -wide / 2, wide / 2, paint)
    k.solid(0, -wide / 2, long, wide / 2, 0, 0, rise)
  })
}
// Steps, the same way. What is below them is solid, so nobody gets stuck there.
export function stairs(k, x, y, z, turn, long, wide, rise, paint, edge = paint) {
  k.within(x, y, z, turn, k => {
    const n = round(rise / 0.21)
    for (let i = 0; i < n; i++) k.box((i + 0.5) * long / n, 0, 0, long / n, (i + 1) * rise / n - 0.05, wide - 0.04, paint, { bevel: 0 }).box((i + 0.5) * long / n - 0.02, (i + 1) * rise / n - 0.05, 0, long / n + 0.04, 0.05, wide, edge, { bevel: 0 })
    k.solid(0, -wide / 2, long, wide / 2, 0, 0, rise)
  })
}
function crate(k, x, y, z, s = 0.9, paint = 'planks c8965a', frame = 'planks 9a6a3c') {
  const e = s * 0.11, h = s / 2 - e / 2
  k.box(x, y + 0.01, z, s - 0.04, s - 0.02, s - 0.04, paint, { bevel: 0 }).solid(x - s / 2, z - s / 2, x + s / 2, z + s / 2, y, y + s)
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * h, y, z + b * h, e, s, e, frame, { bevel: 0 }).box(x, y + (a > 0 ? s - e : 0), z + b * h, s, e, e, frame, { bevel: 0 }).box(x + a * h, y + (b > 0 ? s - e : 0), z, e, e, s, frame, { bevel: 0 })
}
const pile = (k, x, z, turn = 0) => k.within(x, 0, z, turn, k => { crate(k, 0, 0, 0); crate(k, 0.95, 0, 0.05); crate(k, 0.45, 0.9, 0) })
function barrel(k, x, y, z, paint = 'e2574a', word = '') {
  k.drum(x, y, z, 0.36, 0.95, 'metal ' + paint, { sides: 18, solid: true })
  for (const h of [0.27, 0.62]) k.drum(x, y + h, z, 0.38, 0.05, 'metal ' + paint, { sides: 18, bevel: 0 })
  if (word) k.box(x, y + 0.36, z + 0.35, 0.36, 0.22, 0.03, 'fff8ea', { bevel: 0 }).sign(x, y + 0.47, z + 0.374, 0.34, 0.2, word, { paper: '#fff8ea', ink: '#3a2c2a' })
}
function dustbin(k, x, z, y = 0, open = false) {
  k.lathe(x, y, z, [[0, 0], [0.3, 0], [0.36, 0.78], [0.38, 0.8], [0.38, 0.86], [0, 0.86]], 'metal a8b0b4', { sides: 16, solid: true })
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; k.box(x + sin(a) * 0.335, y + 0.06, z + cos(a) * 0.335, 0.05, 0.68, 0.04, 'metal 8a9298', { turn: a * 180 / PI, bevel: 0 }) }
  if (open) { k.within(x + 0.52, y + 0.36, z, 90, k => k.lathe(0, 0, 0, [[0.4, 0], [0.36, 0.08], [0, 0.13]], 'metal 98a0a6', { sides: 16 }), { tip: 68 }); k.ball(x, y + 0.88, z, 0.2, 'leaf 7ab04a', { sides: 9 }).box(x + 0.1, y + 0.9, z, 0.1, 0.22, 0.03, 'fff8ea', { roll: 24, bevel: 0 }) }
  else k.lathe(x, y + 0.86, z, [[0.4, 0], [0.36, 0.08], [0, 0.13]], 'metal 98a0a6', { sides: 16 }).box(x, y + 0.98, z, 0.18, 0.05, 0.05, 'metal 70787e', { bevel: 0 })
}
// A steel box from a ship, 4.8 long along x. Open ones can be run through.
const LONG = 4.8, WIDE = 1.9, TALL = 1.9
function container(k, x, y, z, turn, paint, { open = false, word = '', ink = '#fff8ea' } = {}) {
  k.within(x, y, z, turn, k => {
    const p = 'metal ' + paint, l = LONG / 2, w = WIDE / 2, dark = 'metal 4a4a54'
    if (open) {
      for (const s of [-1, 1]) block(k, -l, s > 0 ? w - 0.09 : -w, l, s > 0 ? w : -w + 0.09, 0, TALL - 0.09, p)
      block(k, -l, -w, l, w, TALL - 0.09, TALL, p); k.box(0, 0, 0, LONG - 0.06, 0.03, WIDE - 0.2, 'planks 8a6a48', { bevel: 0 })
      for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * (l + 0.42), 0.06, t * (w + 0.05), 0.86, TALL - 0.12, 0.05, p, { bevel: 0, turn: s * t * 6 })
    } else { block(k, -l, -w, l, w, 0, TALL, p); k.box(l + 0.02, 0.08, 0, 0.03, TALL - 0.16, 0.03, dark, { bevel: 0 }); for (const s of [-1, 1]) for (const t of [0.28, 0.62]) k.box(l + 0.03, 0.1, s * t, 0.035, TALL - 0.2, 0.035, 'metal c8ccd0', { bevel: 0 }) }
    // Waves in the steel, posts in the corners, and whose it is.
    for (const s of [-1, 1]) { for (let i = -10; i <= 10; i++) k.box(i * 0.216, 0.14, s * (w + 0.015), 0.11, TALL - 0.28, 0.05, p, { bevel: 0 }); k.box(0, TALL - 0.1, s * (w + 0.01), LONG, 0.1, 0.08, p, { bevel: 0 }).box(0, 0, s * (w + 0.01), LONG, 0.1, 0.08, p, { bevel: 0 }) }
    for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * (l - 0.04), -0.006, t * (w - 0.02), 0.13, TALL + 0.026, 0.13, dark, { bevel: 0 })
    if (word) for (const t of [0, 180]) k.within(0, 0, 0, t, k => k.box(0, 0.6, w + 0.04, 2.6, 0.72, 0.03, paint, { bevel: 0 }).sign(0, 0.96, w + 0.064, 2.5, 0.66, word, { as: 'card', font: 'block', paper: '#' + paint, ink }))
  })
}
export function tree(k, x, z, rnd, high = 1.7, y = 0, colours = ['5fae4a', '7cc256', '4d9a44']) {
  k.drum(x, y, z, 0.17, high, 'grain 7a5236', { sides: 9, top: 0.12 }).solid(x - 0.15, z - 0.15, x + 0.15, z + 0.15, y, y + high)
  for (let i = 0; i < 7; i++) { const a = i * 2.4, f = i ? 0.62 : 0; k.ball(x + f * cos(a), y + high + 0.42 + 0.3 * (rnd() - 0.4), z + f * sin(a), 0.62 + 0.2 * rnd(), 'leaf ' + pick(colours, rnd), { sides: 11, tall: 0.85 }) }
}
const hedge = (k, x0, z0, x1, z1, high = 0.95) => { block(k, x0, z0, x1, z1, 0, high, 'leaf 4d9a44', 0.09); const long = max(x1 - x0, z1 - z0), along = x1 - x0 > z1 - z0; for (let i = 0; i < long * 2.2; i++) { const t = (i + 0.5) / (long * 2.2); k.ball(along ? x0 + t * long : (x0 + x1) / 2, high - 0.06 + 0.05 * sin(i * 2.7), along ? (z0 + z1) / 2 : z0 + t * long, min(x1 - x0, z1 - z0) * 0.5, 'leaf ' + ['5fae4a', '6cb850'][i % 2], { sides: 8, tall: 0.6 }) } }
const picket = (k, x0, z0, x1, z1) => {
  const long = hypot(x1 - x0, z1 - z0), along = abs(x1 - x0) > abs(z1 - z0)
  k.solid(min(x0, x1) - 0.05, min(z0, z1) - 0.05, max(x0, x1) + 0.05, max(z0, z1) + 0.05, 0, 0.72)
  k.within((x0 + x1) / 2, 0, (z0 + z1) / 2, along ? 0 : 90, k => { for (const y of [0.2, 0.5]) k.box(0, y, -0.03, long, 0.06, 0.03, 'fff8ea', { bevel: 0 }); const n = round(long / 0.2); for (let i = 0; i < n; i++) k.box((i + 0.5) / n * long - long / 2, 0, 0.01, 0.11, 0.7 + 0.04 * (i % 2), 0.04, 'fff8ea', { bevel: 0.015 }) })
}
const wheels = (k, list, r = 0.3, w = 0.2) => { for (const [x, z] of list) k.within(x, r, z, 0, k => k.drum(0, -w / 2, 0, r, w, '2b2735', { sides: 16, bevel: 0.04 }).drum(0, -w / 2 - 0.01, 0, r * 0.5, w + 0.02, 'metal b8bec6', { sides: 12, bevel: 0 }), { tip: 90 }) }
// A small car, its nose towards +x. Seen from a dog it is a good wall.
function car(k, x, z, turn, paint, word = '') {
  k.within(x, 0, z, turn, k => {
    k.box(0, 0.22, 0, 3, 0.52, 1.4, 'metal ' + paint, { bevel: 0.12 }).box(-0.2, 0.7, 0, 1.6, 0.5, 1.2, 'metal ' + paint, { bevel: 0.14 })
    k.solid(-1.5, -0.7, 1.5, 0.7, 0, 0.74).solid(-1, -0.6, 0.6, 0.6, 0.74, 1.2)
    for (const s of [-1, 1]) k.box(-0.2, 0.8, s * 0.6, 1.3, 0.3, 0.03, '3d4a66', { bevel: 0 }).box(1.5, 0.45, s * 0.45, 0.04, 0.16, 0.26, 'glow fff0c0', { bevel: 0 }).box(-1.5, 0.45, s * 0.5, 0.04, 0.14, 0.2, 'glow ff5a4a', { bevel: 0 })
    k.box(0.61, 0.79, 0, 0.03, 0.3, 1, '3d4a66', { bevel: 0 }).box(-1.01, 0.79, 0, 0.03, 0.3, 1, '3d4a66', { bevel: 0 })
    if (word) k.box(1.52, 0.27, 0, 0.03, 0.15, 0.5, 'fff8ea', { bevel: 0 }).within(1.54, 0.345, 0, 90, k => k.sign(0, 0, 0, 0.48, 0.13, word))
    wheels(k, [[-0.95, -0.66], [-0.95, 0.66], [0.95, -0.66], [0.95, 0.66]])
  })
}
function table(k, x, z, w, d, paint = 'grain b8824a', y = 0) { k.box(x, y + 0.42, z, w, 0.07, d, paint, { bevel: 0.02 }).solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + 0.4, y + 0.49); for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(x + s * (w / 2 - 0.07), y, z + t * (d / 2 - 0.07), 0.07, 0.42, 0.07, paint, { bevel: 0 }) }
function sofa(k, x, z, turn, paint, y = 0) { k.within(x, y, z, turn, k => { k.box(0, 0.06, 0, 1.7, 0.28, 0.72, 'cloth ' + paint, { bevel: 0.05 }).box(0, 0.3, -0.27, 1.7, 0.42, 0.2, 'cloth ' + paint, { bevel: 0.06 }); for (const s of [-1, 1]) k.box(s * 0.78, 0.3, 0.02, 0.16, 0.2, 0.7, 'cloth ' + paint, { bevel: 0.05 }).box(s * 0.36, 0.34, 0.07, 0.66, 0.09, 0.5, 'cloth fff4dc', { bevel: 0.04 }); k.solid(-0.85, -0.36, 0.85, 0.36, 0, 0.36).solid(-0.85, -0.36, 0.85, -0.17, 0.36, 0.72) }) }
function bed(k, x, z, turn, paint, y = 0) { k.within(x, y, z, turn, k => { k.box(0, 0.08, 0, 1.1, 0.24, 1.9, 'grain 9a6a42', { bevel: 0.03 }).box(0, 0.3, 0.1, 1.04, 0.12, 1.6, 'cloth ' + paint, { bevel: 0.05 }).box(0, 0.32, -0.72, 0.8, 0.14, 0.34, 'cloth fff8ea', { bevel: 0.06 }).box(0, 0, -0.96, 1.14, 0.75, 0.08, 'grain 9a6a42', { bevel: 0.02 }); k.solid(-0.55, -1, 0.55, 0.95, 0, 0.42) }) }
// A board on two posts. It looks along +z, and stops paint.
export function board(k, x, z, turn, w, h, text, { up = 0.9, y = 0, paper = '#fff8ea', ink = '#3a2c2a', font = 'round', post = 'grain 8a6240' } = {}) {
  k.within(x, y, z, turn, k => {
    for (const s of [-1, 1]) k.box(s * (w / 2 - 0.12), 0, -0.05, 0.09, up + h, 0.09, post, { bevel: 0.01 })
    k.box(0, up, 0, w, h, 0.07, paper.slice(1), { bevel: 0.02 }).sign(0, up + h / 2, 0.044, w - 0.1, h - 0.1, text, { paper, ink, font }); k.solid(-w / 2, -0.06, w / 2, 0.05, up, up + h)
  })
}
export const poster = (k, x, y, z, turn, w, h, text, more = {}) => k.within(x, y, z, turn, k => k.box(0, -h / 2, 0, w, h, 0.03, (more.paper ?? '#fff8ea').slice(1), { bevel: 0 }).sign(0, 0, 0.024, w, h, text, { paper: '#fff8ea', ink: '#3a2c2a', font: 'round', ...more }))
const rock = (k, x, z, r, tall, rnd, paint) => { k.within(x, 0, z, rnd() * 360, k => k.lathe(0, -0.1, 0, [[r * 1.08, 0], [r, tall * 0.45], [r * 0.7, tall * 0.85], [0, tall + 0.1]], paint, { sides: 8 })); k.solid(x - r * 0.86, z - r * 0.86, x + r * 0.86, z + r * 0.86, 0, tall * 0.62).solid(x - r * 0.6, z - r * 0.6, x + r * 0.6, z + r * 0.6, 0, tall * 0.9) }

// A plan in letters, one for every S metres. '#' and others with a height become walls, as few as will do;
// for the rest `how` says what stands in the middle of such a square. 's' is a start, 'o' a gift, '.' nothing.
function plan(k, set, rows, S, how, rnd) {
  const n = rows[0].length, m = rows.length, X = i => (i - n / 2) * S, Z = j => (j - m / 2) * S, used = rows.map(r => [...r].map(() => false))
  rows.forEach((row, j) => { if (row.length !== n) throw Error('Uneven plan: ' + row) })
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const c = rows[j][i], h = how[c], x = X(i + 0.5), z = Z(j + 0.5)
    if (c === '.' || used[j][i]) continue
    if (c === 's') { set.start(x, z); continue }
    if (c === 'o') { set.gift(x, z); continue }
    if (!h) throw Error('What is ' + c)
    if (!h.high) { h(k, x, z, rnd, i, j); continue }
    // As long as it goes on to the right, then down.
    let a = i, b = j
    while (a + 1 < n && rows[j][a + 1] === c && !used[j][a + 1]) a++
    while (b + 1 < m && [...rows[b + 1].slice(i, a + 1)].every((d, q) => d === c && !used[b + 1][i + q])) b++
    for (let q = j; q <= b; q++) for (let p = i; p <= a; p++) used[q][p] = true
    let [x0, z0, x1, z1] = [X(i), Z(j), X(a + 1), Z(b + 1)]
    const thin = h.thin ?? 0
    if (thin) { if (a > i || b === j && rows[j][i - 1] === c) { z0 += (S - thin) / 2; z1 = z0 + thin } else { x0 += (S - thin) / 2; x1 = x0 + thin } }
    block(k, x0, z0, x1, z1, h.low ?? 0, h.high, h.paint)
    if (h.cap) k.box((x0 + x1) / 2, h.high - 0.02, (z0 + z1) / 2, x1 - x0 + 0.16, 0.14, z1 - z0 + 0.16, h.cap, { bevel: 0.03 })
    if (h.foot && !h.low) k.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0 + 0.08, 0.18, z1 - z0 + 0.08, h.foot, { bevel: 0 })
  }
}

// ---- Nap Town: a house on either side, a bus in the middle ----------------------------------
// The front of a house looks along +z. Stairs inside, a balcony with stairs at the back.
function home(k, set, { wall: w, trim, roof, inside, sofa: cushion, name }) {
  const W = 7.4, D = 6, H = STOREY, F = 0.14, x = W / 2, z = D / 2, up = H + F, top = up + H, o = { trim, sill: true }
  k.box(0, 0, 0, W - 0.1, 0.03, D - 0.1, 'planks b88a58', { bevel: 0 })
  // Below, then above.
  k.within(0, 0, z - 0.08, 0, k => wall(k, W, H, [[0.2, 1.25, 0, 1.6], [-2.2, 1.3, 0.62, 1.55], [2.5, 1.3, 0.62, 1.55]], w, o))
  k.within(0, 0, -z + 0.08, 0, k => wall(k, W, H, [[2.35, 1.25, 0, 1.6]], w, o))
  for (const s of [-1, 1]) k.within(s * (x - 0.08), 0, 0, 90, k => { wall(k, D, H, [[s > 0 ? -1.4 : 0.9, 1.2, 0.62, 1.55]], w, o) })
  // The floor between, with a hole over the stairs.
  const a = -2.75, b = 0.1, c = -z + 1.35
  block(k, -x, c, x, z, H, up, 'planks a87a4c'); block(k, b, -z, x, c, H, up, 'planks a87a4c'); block(k, -x, -z, a, c, H, up, 'planks a87a4c')
  // Outside a band of white boards hides where one floor ends and the next begins.
  k.box(0, H - 0.05, z, W + 0.06, F + 0.09, 0.06, trim, { bevel: 0 }); for (const s of [-1, 1]) k.box(s * x, H - 0.05, 0, 0.06, F + 0.09, D - 0.06, trim, { bevel: 0 })
  stairs(k, b, 0, -z + 0.76, 180, b - a, 1.1, up, 'planks c89a68', 'planks 9a6a42')
  block(k, a + 0.95, c - 0.04, b, c + 0.04, up, up + 0.62, trim)
  k.within(0, up, z - 0.08, 0, k => wall(k, W, H, [[-2, 1.7, 0.55, 1.6], [2, 1.7, 0.55, 1.6]], w, o))
  k.within(0, up, -z + 0.08, 0, k => wall(k, W, H, [[2.35, 1.25, 0, 1.6]], w, o))
  for (const s of [-1, 1]) k.within(s * (x - 0.08), up, 0, 90, k => wall(k, D, H, s > 0 ? [[1, 1.1, 0.55, 1.6]] : [], w, o))
  // The roof, and the attic under it.
  k.solid(-x, -z, x, z, top, top + 0.5); k.box(0, top, 0, W + 0.5, 0.12, D + 0.5, trim, { bevel: 0.02 })
  k.within(0, top + 0.1, 0, 90, k => k.board([[-z - 0.05, 0], [z + 0.05, 0], [0, 1.7]], -x, x, w))
  for (const s of [-1, 1]) { const l = hypot(z + 0.35, 1.9); k.within(0, top + 0.98, s * (z + 0.35) / 2, 0, k => k.box(0, 0, 0, W + 0.7, 0.12, l, 'tiles ' + roof, { bevel: 0.02 }), { tip: s * Math.asin(1.9 / l) * 180 / PI }) }
  k.box(-2.4, top + 0.6, -1.2, 0.6, 1.8, 0.6, 'brick a85a44', { bevel: 0.02 }).box(-2.4, top + 2.4, -1.2, 0.72, 0.12, 0.72, trim, { bevel: 0.02 })
  // The balcony.
  block(k, 0.2, -z - 1.7, x, -z, up - 0.12, up, 'planks c8a070')
  for (const [p, q] of [[0.3, -z - 1.6], [x - 0.1, -z - 1.6]]) block(k, p - 0.08, q - 0.08, p + 0.08, q + 0.08, 0, up - 0.12, trim)
  block(k, 0.2, -z - 1.7, x, -z - 1.62, up, up + 0.6, trim); block(k, x - 0.08, -z - 1.7, x, -z, up, up + 0.6, trim)
  stairs(k, -2.7, 0, -z - 1.05, 0, 2.9, 1.2, up, 'planks c8a070', trim)
  // Somebody lives here.
  sofa(k, -2.4, 1.4, 180, cushion); table(k, -2.3, 0, 1.1, 0.6)
  k.box(-2.3, 0.49, 0, 0.44, 0.03, 0.3, 'fff8ea', { bevel: 0 }); k.box(x - 0.6, 0, 1.2, 0.6, 0.5, 1.2, 'grain 8a5a3a', { solid: true, bevel: 0.02 }).box(x - 0.55, 0.5, 1.2, 0.14, 0.62, 1, '2b2735', { bevel: 0.03 }).within(x - 0.63, 0.81, 1.2, -90, k => k.sign(0, 0, 0, 0.9, 0.52, 'NAP CHANNEL', { as: 'lamp', font: 'round', paper: '#8fc4f0', ink: '#ffffff', glow: true }))
  bed(k, x - 0.8, 0.9, 90, cushion, up); k.box(-x + 0.5, up, 1.6, 0.6, 1, 1.3, 'grain 9a6a42', { solid: true, bevel: 0.02 })
  poster(k, 0.9, up + 1.15, -z + 0.18, 0, 1, 0.6, 'LIVE\nNAP\nLOVE'); poster(k, -0.98, 1.25, z - 0.17, 180, 0.84, 0.47, 'Beware of\nthe human')
  poster(k, 0.2, 1.86, z + 0.03, 0, 1.3, 0.3, name, { paper: '#' + trim })
}
function napTown(k, set, rnd) {
  // Lawn, road, drive.
  k.box(0, -0.4, 0, 40, 0.4, 27, 'leaf 86bd5c', { solid: true, bevel: 0 }).box(0, 0, 0, 7.6, 0.02, 27, 'slabs 6a6a74', { bevel: 0 }).drum(0, 0, 0, 7.4, 0.024, 'slabs 6a6a74', { sides: 40, bevel: 0 })
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(0, 0.02, s * (8.4 + i * 1.1), 0.16, 0.012, 0.6, 'ffd66b', { bevel: 0 })
  for (const s of [-1, 1]) k.within(s * 12.4, 0, s * -1.6, s * -90, k => home(k, set, s < 0 ? { wall: 'planks ffd66b', trim: 'fff8ea', roof: '6a7ab0', sofa: '3f8fe0', name: '1 Snooze St' } : { wall: 'planks 8cc4c0', trim: 'fff8ea', roof: 'b0604a', sofa: 'e8703f', name: '2 Snooze St' }))
  // Garages, the doors open.
  for (const s of [-1, 1]) k.within(s * 12.4, 0, s * 7, s * -90, k => {
    const p = s < 0 ? 'planks f2c25a' : 'planks 78b4b0'
    k.box(0, 0, 0, 3.8, 0.03, 4.9, 'slabs 9a9aa2', { bevel: 0 })
    for (const q of [-1, 1]) block(k, q * 1.9 - 0.08, -2.5, q * 1.9 + 0.08, 2.5, 0, 2, p)
    k.within(0, 0, -2.42, 0, k => wall(k, 3.8, 2, [[-1, 1.1, 0, 1.55]], p, { trim: 'fff8ea' }))
    block(k, -2.05, -2.6, 2.05, 2.7, 2, 2.16, 'slabs 8a8690'); block(k, -2.01, 2.42, 2.01, 2.58, 1.7, 2, 'fff8ea')
    crate(k, 1.35, 0, -1.9, 0.8); crate(k, 1.35, 0.8, -1.95, 0.6)
    if (s > 0) car(k, 0.1, 0.3, 90, 'e8703f', 'ZZZ 1'); else { table(k, -1.3, 1, 0.9, 2); barrel(k, 1.35, 0, 1.6, '3f8fe0', 'SOAP') }
  })
  // The bus and the removal truck.
  k.within(-0.9, 0, -4, 84, k => {
    k.box(0, 0.3, 0, 6.2, 1.5, 1.9, 'metal ffc02e', { bevel: 0.12 }).box(0, 1.8, 0, 5.9, 0.12, 1.7, 'fff0c0', { bevel: 0.05 }).box(3.25, 0.3, 0, 0.7, 0.75, 1.7, 'metal ffc02e', { bevel: 0.1 })
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.box(-2.5 + i * 0.95, 1.05, s * 0.95, 0.76, 0.5, 0.03, '3d4a66', { bevel: 0.01 }); k.box(0, 0.72, s * 0.955, 6, 0.06, 0.03, '2b2735', { bevel: 0 }); k.within(0, 0, 0, s > 0 ? 0 : 180, k => k.sign(0, 0.9, 0.985, 3.4, 0.2, 'SUNVALE SCHOOL OF NAPPING', { as: 'steel', font: 'round', paper: '#ffc02e', ink: '#2b2735' })) }
    wheels(k, [[-2, -0.86], [-2, 0.86], [2.2, -0.86], [2.2, 0.86]], 0.38, 0.26)
  }).solid(-1.95, -7.6, 0.15, -0.5, 0, 1.92)
  k.within(1.2, 0, 4.7, 90, k => {
    // One can hide in the back.
    k.box(-0.6, 0.25, 0, 4, 0.12, 1.9, 'grain 8a6240', { bevel: 0 }).solid(-2.6, -0.95, 1.4, 0.95, 0, 0.37)
    for (const s of [-1, 1]) block(k, -2.6, s > 0 ? 0.87 : -0.95, 1.4, s > 0 ? 0.95 : -0.87, 0.37, 1.95, 'fff8ea')
    block(k, 1.32, -0.95, 1.4, 0.95, 0.37, 1.95, 'fff8ea'); block(k, -2.6, -0.95, 1.4, 0.95, 1.95, 2.03, 'fff8ea')
    k.box(2.1, 0.3, 0, 1.3, 1.25, 1.8, 'metal e2574a', { bevel: 0.14, solid: true }).box(2.55, 0.95, 0, 0.45, 0.45, 1.5, '3d4a66', { bevel: 0.03 })
    for (const s of [0, 180]) k.within(-0.6, 0, 0, s, k => k.sign(0, 1.2, 0.965, 3.4, 0.9, 'BONE MOVERS\nWe bury with care', { as: 'card', font: 'brush', paper: '#fff8ea', ink: '#e2574a' }))
    ramp(k, -3.7, 0, 0, 0, 1.1, 1.3, 0.36, 'metal b8bec6'); wheels(k, [[-1.7, -0.86], [-1.7, 0.86], [2, -0.86], [2, 0.86]], 0.34, 0.24)
  })
  car(k, 4.6, -8.6, 20, '8a63d2', 'NAP 4'); k.solid(3.3, -9.6, 6, -7.6, 0, 0.7)
  // Gardens, hedges and fences.
  hedge(k, -8.2, 3.3, -7.4, 6.4); hedge(k, 7.4, -6.4, 8.2, -3.3); hedge(k, -8.6, -10.2, -5.6, -9.4); hedge(k, 5.6, 9.4, 8.6, 10.2)
  for (const s of [-1, 1]) { picket(k, s * 5.2, s * 1.8, s * 8.2, s * 1.8); tree(k, s * 6.6, s * 11.6, rnd); tree(k, s * 18.4, s * -8.8, rnd, 1.9); tree(k, s * -6.4, s * 7.8, rnd) }
  for (const s of [-1, 1]) k.within(s * 17.6, 0, s * 3.2, 0, k => { k.box(0, 0, 0, 1.6, 0.9, 1.6, 'grain b0703c', { solid: true, bevel: 0.02 }).within(0, 0.9, 0, 90, k => k.board([[-0.95, 0], [0.95, 0], [0, 0.6]], -0.9, 0.9, 'planks e2574a')); k.within(0, 0, 0, s * -90, k => k.drum(0, 0.38, 0.8, 0.3, 0.03, '2b2735', { tip: 90, sides: 16, bevel: 0 }).sign(0, 0.76, 0.83, 0.9, 0.18, s < 0 ? 'SIR SNORES' : 'YAWNA', { paper: '#fff8ea' })) })
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) dustbin(k, s * 19.2, s * (6.6 + i * 0.95), 0, i === 1)
  // Where that is, and how long one may still sleep.
  board(k, -3.4, 12.7, 180, 4.4, 1.7, 'NAP TOWN\npopulation: asleep', { up: 1.2, paper: '#3f8f5a', ink: '#fff8ea' }); board(k, 3.2, -12.7, 0, 3.6, 1.3, 'NEXT NAP IN\n0:07:59', { up: 1.5, paper: '#2b2735', ink: '#ffb43a' })
  // The neighbours are made of cardboard.
  for (const [x, z, t, w] of [[-3.6, 1.6, 70, 'Hello!'], [4, 1, -80, 'Hi there!'], [-15.4, -11, 30, 'Barbecue?'], [15.4, 11, 210, 'Lovely day']]) k.within(x, 0, z, t, k => { k.box(0, 0, 0, 0.5, 0.05, 0.4, 'planks b88a58', { bevel: 0 }).box(0, 0.05, 0, 0.36, 0.5, 0.04, 'c89a68', { bevel: 0.01 }).ball(0, 0.72, 0, 0.21, 'c89a68', { sides: 12, flat: 0.14 }); for (const s of [-1, 1]) k.board([[s * 0.2 - 0.09, 0.82], [s * 0.2 + 0.09, 0.82], [s * 0.24, 1.08]], -0.02, 0.02, 'a87848').box(s * 0.07, 0.72, 0.03, 0.045, 0.06, 0.02, '2b2735', { bevel: 0 }); k.sign(0, 0.33, 0.024, 0.34, 0.16, w, { paper: '#c89a68' }).solid(-0.12, -0.12, 0.12, 0.12, 0, 0.9) })
  for (const s of [-1, 1]) { set.start(s * 17.8, s * -1); set.start(s * 17.4, s * -5.4); set.start(s * 14.5, s * 11.2); set.start(s * 12.8, s * -10.6); set.start(s * 11.4, s * -2.6, 2.24); set.start(s * 3, s * 10.8) }
  set.gift(-13, -0.4, STOREY + 0.14); set.gift(13, 0.4, STOREY + 0.14); set.gift(1.2, 4.2, 0.37); set.gift(2.6, -3.4)
}

// ---- Dustbin II: sand, corners, long lanes ---------------------------------------------------
function dustbinTwo(k, set, rnd) {
  const S = 1.5, sand = 'plaster e2bd7e', cap = 'c89c5c'
  k.box(0, -0.4, 0, 39, 0.4, 27, 'dirty e0be84', { solid: true, bevel: 0 })
  const row = [
    '..........................',
    '.s....#......s.....#....s.',
    '......#....##..c...#..c...',
    '..cC..#....##..........Cc.',
    '..c...n.....#...o..n......',
    '......#..b..#......#...b..',
    '###n###.....#.C....####n##',
    '..........................',
    '.s..b......Dcc......C...s.',
    '..........D...............',
    '##n####....#...c...###n###',
    '...b..#....#.......#......',
    '......n..o.....##..n...c..',
    '..Cc..#....C...##..#..Cc..',
    '...c..#..c.....##..#......',
    '.s....#.....s......#....s.',
    '..........................'
  ]
  const arch = { low: 1.75, high: 2.7, paint: sand, cap }
  plan(k, set, row, S, {
    '#': { high: 2.7, paint: sand, cap, foot: 'c89c5c' }, n: arch, D: { low: 1.75, high: 2.7, paint: sand, cap },
    c: (k, x, z) => crate(k, x, 0, z, 1), C: (k, x, z) => { crate(k, x, 0, z, 1); crate(k, x + 0.04, 1, z, 0.86) }, b: (k, x, z) => { dustbin(k, x, z); dustbin(k, x + 0.7, z + 0.35, 0, true) }
  }, rnd)
  // The two places everybody runs to.
  for (const [x, z, t, letter, why] of [[-15, -9.2, 0, 'A', 'snacks'], [15.4, -9.2, 0, 'B', 'also snacks']]) { k.drum(x, 0, z + 2.6, 1.3, 0.02, 'e2574a', { sides: 28, bevel: 0 }).drum(x, 0.01, z + 2.6, 1.05, 0.02, 'dirty e0be84', { sides: 28, bevel: 0 }); board(k, x, -12.6, t, 2.4, 1.3, letter + '\n' + why, { up: 0.9, paper: '#fff0c8', ink: '#b04a2a' }) }
  board(k, 3.4, 12.6, 180, 3.6, 1.2, 'DUSTBIN II\nfull again', { up: 1.1, paper: '#c89c5c', ink: '#fff8ea' })
  for (const [x, z] of [[-8.6, 11.6], [9, -11.6], [-18.6, 3.2], [18.6, -1.2]]) { // palms
    k.solid(x - 0.14, z - 0.14, x + 0.14, z + 0.14, 0, 3); for (let i = 0; i < 6; i++) k.drum(x + 0.03 * i * i * 0.4, i * 0.55, z, 0.17 - i * 0.012, 0.55, i % 2 ? 'grain a87848' : 'grain 9a6a3c', { sides: 9, bevel: 0 })
    for (let i = 0; i < 8; i++) k.within(x + 0.3, 3.26, z, i * 45, k => frond(k, [[0, 0], [0.5, 0.14], [0.98, 0.02], [1.38, -0.3], [1.66, -0.78]], [0.26, 0.38, 0.32, 0.18], 'leaf ' + (i % 2 ? '6fae4a' : '5f9f42')))
  }
  for (const [x, z] of [[-1.2, 4.4], [7.6, 4.6], [-12.4, 1.2]]) barrel(k, x, 0, z, 'c8703a', 'SAND')
  // Awnings and a cat that sees everything.
  k.within(-13.2, 2.15, 2.95, 0, k => { for (let i = 0; i < 8; i++) k.box(-1.4 + i * 0.4, 0, 0, 0.4, 0.05, 1.5, 'cloth ' + (i % 2 ? 'e2574a' : 'fff8ea'), { tip: 16, bevel: 0 }) })
  k.within(12.8, 2.15, -3.2, 0, k => { for (let i = 0; i < 8; i++) k.box(-1.4 + i * 0.4, 0, 0, 0.4, 0.05, 1.4, 'cloth ' + (i % 2 ? '3f8fe0' : 'fff8ea'), { tip: 16, bevel: 0 }) })
}

// ---- Shipmeant: steel boxes, very little room ------------------------------------------------
const STEEL = ['c8523c', '3a78b8', '4a9a5c', 'd8a030', '7a5aa8', '3a9a98']
function shipmeant(k, set, rnd) {
  k.box(0, -0.4, 0, 28, 0.4, 20, 'planks a8865c', { solid: true, bevel: 0 })
  for (const s of [-1, 1]) k.box(0, 0, s * 9.4, 27, 0.02, 0.14, 'ffd66b', { bevel: 0 }).box(s * 13.4, 0, 0, 0.14, 0.02, 18.9, 'ffd66b', { bevel: 0 })
  const words = ['DUCKS\n(rubber)', 'THIS WAY UP\nor not', 'SQUEAKERS', 'MORE BOXES']
  for (const [q, a, b] of [[0, -1, -1], [1, 1, -1], [2, 1, 1], [3, -1, 1]]) {
    container(k, a * 5.9, 0, b * 2.75, 0, STEEL[q], { open: true, word: words[q] })
    container(k, a * 5.9, 0, b * 4.85, 0, STEEL[(q + 2) % 6], { word: ['WRONG SHIPMENT', 'FRAGILE-ISH', 'HEAVY AIR', 'BONES, ASSORTED'][q] })
    if (q % 2) container(k, a * 5, TALL, b * 4.8, 0, STEEL[(q + 4) % 6], { word: 'DO NOT STACK' })
  }
  // Something to climb up by, and the famous duck that caused it all.
  for (const [x, z] of [[-9.1, -5], [9.1, 5], [2.75, -4.9], [-2.75, 4.9]]) crate(k, x, 0, z, 1)
  crate(k, 0.7, 0, -8.4, 1); crate(k, -0.7, 0, 8.4, 1); crate(k, 12.6, 0, -0.6, 1); crate(k, -12.6, 0, 0.6, 1)
  k.ball(0, 0.72, 0.1, 0.95, 'metal ffd23a', { sides: 22, tall: 0.75 }).ball(0, 1.62, 0.55, 0.52, 'metal ffd23a', { sides: 18 }).box(0, 1.46, 1.02, 0.5, 0.14, 0.4, 'metal f5813a', { bevel: 0.06 }).within(0, 1.05, -0.85, 0, k => k.board([[-0.3, 0], [0.3, 0], [0, 0.4]], -0.1, 0.1, 'metal ffd23a'), { tip: -40 })
  for (const s of [-1, 1]) k.ball(s * 0.22, 1.75, 0.98, 0.075, '2b2735', { sides: 9 }).ball(s * 0.82, 0.86, -0.05, 0.42, 'metal f5c020', { sides: 12, tall: 0.8 })
  k.solid(-0.78, -0.75, 0.78, 0.95, 0, 1.3).solid(-0.42, 0.1, 0.42, 1, 1.3, 2)
  for (const [x, z, p, w] of [[12.4, 8, 'e2574a', 'HAM'], [-12.4, -8, '3a78b8', 'FISH'], [-12, 7.8, '4a9a5c', 'PEAS'], [12, -7.8, 'd8a030', 'GRAVY']]) { barrel(k, x, 0, z, p, w); barrel(k, x - Math.sign(x) * 0.8, 0, z + 0.2, p) }
  board(k, 0, -9.8, 0, 4, 1.2, 'SHIPMEANT\nto arrive last week', { up: 1.7, paper: '#3a78b8', ink: '#fff8ea' })
  for (const s of [-1, 1]) for (const t of [-1, 1]) { set.start(s * 12.4, t * 5.2); set.start(s * 10.6, t * 8.2); set.start(s * 3.4, t * 8.3) }
  set.gift(-5.9, -2.75, 0.03); set.gift(5.9, 2.75, 0.03); set.gift(0, 5.6)
}

// ---- Crust: an oven as high as a tower ---------------------------------------------------------
function crust(k, set, rnd) {
  k.box(0, -0.4, 0, 28, 0.4, 28, 'dirty dfb87a', { solid: true, bevel: 0 })
  const steel = 'metal b0603a', plate = 'metal 8a7a70', rail = 'metal e8a020', beam = 'metal 7a4a34'
  const legs = (w, d, low, high) => { for (const s of [-1, 1]) for (const t of [-1, 1]) block(k, s * w - 0.14, t * d - 0.14, s * w + 0.14, t * d + 0.14, low, high, beam) }
  // One: 9 by 9 on legs, the oven in its middle.
  const A = 1.9, B = 3.75, C = 5.6
  legs(4.3, 4.3, 0, A - 0.12); block(k, -4.6, -4.6, 4.6, 4.6, A - 0.14, A, plate)
  block(k, -1.7, -1.7, 1.7, 1.7, 0, A - 0.14, 'brick b0603a'); for (const t of [0, 90, 180, 270]) k.within(0, 0, 0, t, k => k.box(0, 0.3, 1.7, 1.3, 0.75, 0.08, '2b2024', { bevel: 0.02 }).box(0, 0.36, 1.73, 1.1, 0.34, 0.06, 'glow ff8a2a', { bevel: 0 }).box(0, 1.08, 1.72, 1.6, 0.12, 0.16, 'brick c8785a', { bevel: 0.02 }))
  ramp(k, -9.1, 0, 3.6, 0, 4.5, 1.7, A, steel); ramp(k, 9.1, 0, -3.6, 180, 4.5, 1.7, A, steel)
  // Two, turned the other way, and three on top.
  legs(2.7, 2.7, A, B - 0.12); block(k, -3, -3, 3, 3, B - 0.14, B, plate)
  ramp(k, 3.7, A, 4.45 - 7.2, -90, 3.75, 1.3, B - A, steel); block(k, 3, 0.95, 4.4, 2.3, B - 0.14, B, plate)
  legs(1.4, 1.4, B, C - 0.12); block(k, -1.7, -1.7, 1.7, 1.7, C - 0.14, C, plate)
  ramp(k, -2.35, B, 2.6, 90, 3.6, 1.1, C - B, steel); block(k, -2.9, -2.3, -1.7, -1, C - 0.14, C, plate)
  // Rails, with gaps to jump off.
  const fence = (x0, z0, x1, z1, y) => { block(k, min(x0, x1) - 0.04, min(z0, z1) - 0.04, max(x0, x1) + 0.04, max(z0, z1) + 0.04, y + 0.42, y + 0.5, rail); const n = max(1, round(hypot(x1 - x0, z1 - z0) / 1.1)); for (let i = 0; i <= n; i++) k.box(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, 0.07, 0.45, 0.07, rail, { bevel: 0 }) }
  fence(-4.5, -4.5, -4.5, 2.6, A); fence(4.5, 4.5, 4.5, -2.6, A); fence(-4.5, -4.5, 1.5, -4.5, A); fence(4.5, 4.5, -1.5, 4.5, A)
  fence(-2.9, -2.9, 2.9, -2.9, B); fence(-1.2, 2.9, 2.9, 2.9, B); fence(1.6, -1.6, 1.6, 1.6, C); fence(-0.4, 1.6, 1.6, 1.6, C); fence(-1.6, -1.6, 1.6, -1.6, C)
  // Things to hide behind up there.
  crate(k, -3.6, A, -3.4, 0.8); crate(k, 3.5, A, 3.6, 0.8); barrel(k, -2.2, B, -2.2, 'e2574a', 'SAUCE'); barrel(k, 2.3, B, 2, 'fff0c8', 'CHEESE')
  // The chimney and what it is all about.
  k.drum(0.9, C, -0.9, 0.3, 3, 'metal 8a8f98', { sides: 14, solid: true }).lathe(0.9, C + 3.1, -0.9, [[0.55, 0], [0, 0.35]], 'metal 8a8f98', { sides: 14 })
  k.within(-0.4, C + 1.5, 0.2, 30, k => { k.board([[0, -1.3], [1.15, 0.9], [0.6, 1.12], [0, 1.2], [-0.6, 1.12], [-1.15, 0.9]], -0.06, 0.06, 'ffd66b'); const rim = Array.from({ length: 9 }, (_, i) => [1.2 * sin((i - 4) * 0.25), -0.1 + 1.28 * cos((i - 4) * 0.2), 0]); for (let i = 0; i < 8; i++) k.bar(rim[i], rim[i + 1], 0.15, 'd8944a', 10); for (const [x, y] of [[-0.45, 0.6], [0.4, 0.45], [0, -0.2], [-0.05, 0.85]]) k.drum(x, y, -0.09, 0.2, 0.18, 'e2574a', { sides: 14, tip: 90, bevel: 0 }) })
  // The yard.
  const pipe = (x, z, turn, long) => k.within(x, 0, z, turn, k => { k.bar([-long / 2, 0.42, 0], [long / 2, 0.42, 0], 0.4, 'metal c8a070', 14); for (const s of [-1, 1]) k.bar([s * (long / 2 - 0.1), 0.42, 0], [s * (long / 2 + 0.06), 0.42, 0], 0.48, 'metal 9a7850', 14); k.solid(-long / 2, -0.38, long / 2, 0.38, 0, 0.8) })
  pipe(-9.6, -3.4, 90, 5); pipe(9.6, 3.4, 90, 5); pipe(-3.6, 9, 0, 4.6); pipe(3.6, -9, 0, 4.6)
  container(k, -9.6, 0, 9.4, 90, 'c8523c', { open: true, word: 'FLOUR' }); container(k, 9.6, 0, -9.4, 90, '4a9a5c', { open: true, word: 'BASIL' })
  container(k, 9.4, 0, 10.4, 0, 'd8a030', { word: 'EXTRA CHEESE' }); container(k, -9.4, 0, -10.4, 0, '7a5aa8', { word: 'NO PINEAPPLE' })
  pile(k, 5.4, 7.8, 90); pile(k, -5.4, -7.8, -90); crate(k, 6.4, 0, 10, 0.95); crate(k, -6.4, 0, -10, 0.95)
  for (const [x, z] of [[1.4, 11.8], [-1.4, -11.8], [11.8, 0.2], [-11.8, 0.6], [6.4, 0.4], [-6.6, 0]]) { barrel(k, x, 0, z, 'e2574a', 'SAUCE'); barrel(k, x + 0.5, 0, z + 0.75, 'c8703a') }
  board(k, 0, -13.7, 0, 5, 1.4, 'CRUST\nthin, crispy, full of holes', { up: 1.5, paper: '#e2574a', ink: '#fff8ea' })
  for (const s of [-1, 1]) for (const t of [-1, 1]) { set.start(s * 12.8, t * 7.4); set.start(s * 2.9, t * 12.8) } set.start(12.4, 12.8); set.start(-12.4, -12.8)
  set.gift(-0.6, 1, C); set.gift(-9.6, 9.4, 0.03); set.gift(9.6, -9.4, 0.03); set.gift(-2.4, 0.3, A)
}

// ---- Casual Friday: an office without a roof ------------------------------------------------------
function friday(k, set, rnd) {
  const S = 1.4
  k.box(0, -0.5, 0, 37, 0.5, 25.6, 'cloth 7a8ea8', { solid: true, bevel: 0 })
  const paper = 'plaster f2ead8', cap = 'fff8ea', soft = 'cloth 8aa0c4'
  const desk = (k, x, z, rnd) => k.within(x, 0, z, 90 * floor(rnd() * 4), k => {
    table(k, 0, 0, 1.25, 0.65, 'grain c8a070'); k.box(0, 0.49, -0.12, 0.09, 0.14, 0.09, '2b2735', { bevel: 0 }).box(0, 0.6, -0.12, 0.56, 0.36, 0.05, '2b2735', { bevel: 0.01 }).sign(0, 0.78, -0.09, 0.5, 0.3, pick(['ZZZ', 'BALL.\nBALL!', 'Re: Re:\nRe: Bone', '404\nTreats', 'Fetch…', 'Loading\nweekend'], rnd), { paper: '#2f6fd0', ink: '#ffffff', glow: true })
    k.box(0.1, 0.49, 0.16, 0.42, 0.03, 0.15, 'e8e2d4', { bevel: 0 }).drum(-0.48, 0.49, 0.1, 0.05, 0.11, pick(['e2574a', '3f8fe0', 'ffd66b'], rnd), { sides: 10 })
  })
  const row = [
    '..........................',
    '.s....#...pppp...#......s.',
    '......#...pd.p...#.MM.....',
    '..TT..n....d.....n.MM..f..',
    '..TT..#...p.dp...#........',
    '......#...pppp...#......o.',
    '#n#####..........####n####',
    '...........k..............',
    '.s...pppp.....K...pppp..s.',
    '.....p.d.....c....d..p....',
    '.....pd.p...o....pd.dp....',
    '.....p..p.........p..p....',
    '#####n####..........##n###',
    '......#......pp...#.......',
    '..f...n.....dpd...n..TT...',
    '......#.....dpd...#..TT.f.',
    '.s....#......pp...#.....s.',
    '........s............s....'
  ]
  plan(k, set, row, S, {
    '#': { high: 2.5, paint: paper, cap, foot: 'grain 8a6240' }, n: { low: 1.6, high: 2.5, paint: paper, cap }, p: { high: 1.12, paint: soft, thin: 0.16, cap: 'metal c8ccd0' }, d: desk,
    T: { high: 0.5, paint: 'grain b0784a' }, M: { high: 1, paint: 'metal c8ccd0', cap: 'e8e2d4' },
    f: (k, x, z, rnd) => { k.drum(x, 0, z, 0.3, 0.42, 'c8703a', { sides: 14, solid: true }); for (let i = 0; i < 8; i++) k.within(x, 0.45, z, i * 45, k => k.box(0, -0.06, 0.05, 0.14, 0.78, 0.03, 'leaf 4d9a44', { tip: 30, bevel: 0 })) },
    k: (k, x, z) => { k.box(x, 0, z, 0.8, 1.5, 0.7, 'e2574a', { solid: true, bevel: 0.05 }).sign(x, 1.2, z + 0.36, 0.7, 0.3, 'COFFEE?', { paper: '#2b2735', ink: '#ffd66b', glow: true }).box(x, 0.5, z + 0.3, 0.44, 0.36, 0.12, '2b2735', { bevel: 0.02 }) },
    K: (k, x, z) => { k.box(x, 0, z, 0.55, 0.95, 0.55, 'fff8ea', { solid: true, bevel: 0.04 }).drum(x, 0.95, z, 0.23, 0.52, 'glass 8cc4f2', { sides: 14 }) },
    c: (k, x, z) => { k.box(x, 0, z, 1.1, 0.85, 0.75, 'e8e2d4', { solid: true, bevel: 0.04 }).box(x, 0.85, z, 1.14, 0.09, 0.79, '5a6068', { bevel: 0.02 }).sign(x, 0.55, z + 0.38, 0.9, 0.24, 'PAPER JAM (tasty)', { paper: '#ffd66b' }); for (let i = 0; i < 9; i++) k.box(x + rnd() * 1.6 - 0.8, 0.002 + i * 0.002, z + 0.6 + rnd() * 0.7, 0.2, 0.006, 0.28, 'fff8ea', { turn: rnd() * 180, bevel: 0 }) }
  }, rnd)
  // Chairs round the long tables, words on the walls.
  for (const [x, z] of [[-15.4, -7], [12.6, 6.9]]) for (const s of [-1, 1]) for (const t of [-1, 1]) k.within(x + t * 0.8, 0, z + s * 2.05, s > 0 ? 180 : 0, k => k.drum(0, 0, 0, 0.18, 0.05, '2b2735', { sides: 10 }).drum(0, 0.05, 0, 0.04, 0.24, '2b2735', { sides: 6, bevel: 0 }).box(0, 0.28, 0, 0.42, 0.08, 0.42, 'cloth e8703f', { bevel: 0.03 }).box(0, 0.36, -0.2, 0.42, 0.4, 0.07, 'cloth e8703f', { bevel: 0.03 }).solid(-0.2, -0.2, 0.2, 0.2, 0, 0.36))
  board(k, -14, -12.5, 0, 3.4, 1.3, 'QUARTERLY RESULTS\nbark bark bark', { up: 0.8 }); board(k, 13.5, -12.5, 0, 3, 1.1, 'MEETING ABOUT\nMEETINGS', { up: 0.9, paper: '#ffd66b' }); board(k, 0, 12.5, 180, 4, 1.2, 'CASUAL FRIDAY\npaint is a colour, not a stain', { up: 1.1, paper: '#4a9a5c', ink: '#fff8ea' })
  board(k, -4, -12.5, 0, 2.6, 1, 'You don’t have to be\nmad to bark here', { up: 1 })
}

// ---- Two Forks: two forts and a bridge ---------------------------------------------------------------
function twoForks(k, set, rnd) {
  const deep = -1.05, G = 4.6
  // The sink has a rim at both ends too.
  for (const s of [-1, 1]) k.box(0, deep - 0.4, s * 12.02, 2 * G, 0.39 - deep, 0.12, 'tiles d8e4ea', { bevel: 0 })
  k.box(0, deep - 0.42, 0, 2 * G + 0.1, 0.42, 24, 'tiles d8e4ea', { solid: true, bevel: 0 }).box(0, deep, 0, 2 * G, 0.12, 24, 'wet 6ab8dc', { bevel: 0 })
  for (const s of [-1, 1]) {
    const C = s < 0 ? ['e2574a', 'c23e36', 'ffd8c8'] : ['3f8fe0', '2f6fb8', 'cfe4fa'], x = s * (G + 7.7)
    block(k, x - 7.7, -12, x + 7.7, 12, deep - 0.4, 0, 'grain c8965a'); k.box(x, 0, 0, 15.4, 0.02, 24, 'cloth ' + C[2], { bevel: 0 })
    k.within(s * 13.2, 0, 0, s * -90, k => {
      // A fort like a lunch box: the front looks at the water. Below a hall with three doors, above a walk with gaps to look through.
      const W = 14, D = 6.4, x = W / 2, z = D / 2, H = 2.05, up = H + 0.15, p = 'blocks ' + C[0] + ' 1 0.4'
      k.within(0, 0, z - 0.2, 0, k => wall(k, W, H, [[0, 1.8, 0, 1.6], [-4.2, 1.5, 0.6, 1.5], [4.2, 1.5, 0.6, 1.5]], p, { thick: 0.4, trim: 'fff8ea' }))
      k.within(0, 0, -z + 0.15, 0, k => wall(k, W, H, [[-4.6, 1.5, 0, 1.6], [4.6, 1.5, 0, 1.6]], p, { thick: 0.3, trim: 'fff8ea' }))
      for (const s of [-1, 1]) k.within(s * (x - 0.15), 0, 0, 90, k => wall(k, D, H, [[0, 1.4, 0, 1.6]], p, { thick: 0.3, trim: 'fff8ea' }))
      block(k, -x, -0.2, x, z, H, up, 'planks c89a68'); block(k, -x, -z, -2.1, -0.2, H, up, 'planks c89a68'); block(k, 2.1, -z, x, -0.2, H, up, 'planks c89a68')
      // Two stairs in the hall come up through the hole, back to back.
      stairs(k, 0.15, 0, -2.3, 0, 1.95, 1.3, up, C[1], 'fff8ea'); stairs(k, -0.15, 0, -0.95, 180, 1.95, 1.3, up, C[1], 'fff8ea')
      const teeth = (a, b, zz, along) => { const n = round((b - a) / 1.4); for (let i = 0; i < n; i++) { const m = a + (i + 0.5) * (b - a) / n, h = i % 2 ? 0.45 : 0.95, w = (b - a) / n / 2; along ? block(k, m - w, zz - 0.14, m + w, zz + 0.14, up, up + h, p) : block(k, zz - 0.14, m - w, zz + 0.14, m + w, up, up + h, p) } }
      teeth(-x, x, z - 0.14, true); teeth(-z, z, -x + 0.14, false); teeth(-z, z, x - 0.14, false); block(k, -x, -z, x, -z + 0.2, up, up + 0.5, p)
      // The fork that gives it its name.
      k.within(0, up, -z + 0.6, 0, k => { k.solid(-0.16, -0.12, 0.16, 0.12, 0, 5); k.box(0, 0, 0, 0.3, 3, 0.16, 'metal d0d4da', { bevel: 0.05 }).box(0, 3, 0, 1.5, 0.45, 0.16, 'metal d0d4da', { bevel: 0.06 }); for (let i = 0; i < 4; i++) k.box(-0.63 + i * 0.42, 3.4, 0, 0.2, 1.7, 0.14, 'metal d0d4da', { bevel: 0.05 }) })
      poster(k, 0, 1.85, z + 0.02, 0, 3, 0.4, s < 0 ? 'FORT KETCHUP' : 'FORT BLUEBERRY', { paper: '#fff8ea', ink: '#' + C[1] })
      // In the hall.
      crate(k, -5.6, 0, 1.6, 0.9); barrel(k, 5.8, 0, 1.8, C[1], s < 0 ? 'TOMATO' : 'JAM'); table(k, 3.3, 1.2, 1.6, 0.8); crate(k, 5, up, 1.4, 0.8); crate(k, -4.2, up, -1.2, 0.8)
    })
    // The shore: things to hide behind on the way to the water.
    k.within(s * 7.2, 0, s * 5.6, 0, k => { k.box(0, 0, 0, 1.1, 1, 2.6, 'metal ' + C[0], { bevel: 0.1, solid: true }).box(0, 1, 0, 1.14, 0.12, 2.64, 'fff8ea', { bevel: 0.04 }); k.within(0, 0, 0, s * 90, k => k.sign(0, 0.55, 0.56, 2, 0.5, 'LUNCH', { as: 'enamel', font: 'diner', paper: '#' + C[0], ink: '#fff8ea' })) })
    k.drum(s * 7.4, 0, s * -5, 0.8, 0.85, 'fff8ea', { sides: 24, solid: true }).drum(s * 7.4, 0.8, s * -5, 0.72, 0.06, 'c8523c', { sides: 24, bevel: 0 }).solid(s * 7.4 - 0.75, s * -5 - 0.75, s * 7.4 + 0.75, s * -5 + 0.75, 0, 0.85)
    crate(k, s * 6.2, 0, s * 10.6, 0.95); crate(k, s * 6.6, 0, s * -10.4, 0.95); crate(k, s * 6.6, 0.95, s * -10.4, 0.7)
    // Out of the water again.
    ramp(k, s * (G - 3.2), deep, s * 9.8, s > 0 ? 0 : 180, 3.2, 1.7, -deep, 'grain b0824a'); ramp(k, s * (G - 3.2), deep, s * -7.2, s > 0 ? 0 : 180, 3.2, 1.7, -deep, 'grain b0824a')
    for (const [z, y] of [[-9.6, 0], [9.6, 0], [-4, 0], [4.4, 0]]) set.start(s * 18.6, z, y)
    set.start(s * 13.4, 5.4, 2.2); set.gift(s * 12, -5.6, 2.2)
  }
  // The bridge is a chopping board with a roof of a cookbook; a knife block and a sponge in the sink.
  block(k, -G - 0.4, -1.5, G + 0.4, 1.5, -0.16, 0.03, 'grain d8a868'); for (const s of [-1, 1]) { block(k, -G + 0.4, s * 1.42 - 0.07, G - 0.4, s * 1.42 + 0.07, 0.02, 0.55, 'grain b0824a'); for (const t of [-1, 1]) block(k, t * 2 - 0.09, s * 1.42 - 0.09, t * 2 + 0.09, s * 1.42 + 0.09, 0.02, 1.9, 'grain b0824a') }
  k.within(0, 1.9, 0, 90, k => k.board([[-1.9, 0], [1.9, 0], [0, 0.75]], -2.6, 2.6, 'e8a020')).solid(-2.6, -1.9, 2.6, 1.9, 1.9, 2.15); for (const s of [0, 180]) k.within(0, 0, 0, s, k => k.within(0, 2.28, 0.98, 0, k => k.sign(0, 0, 0.03, 3.6, 0.6, '101 USES FOR GRAVY', { as: 'card', font: 'stage', paper: '#e8a020', ink: '#fff8ea' }), { tip: -68 }))
  k.box(-1.4, deep, 6, 1.6, 0.75, 1.1, 'foam ffd66b', { bevel: 0.08, solid: true }).box(-1.4, deep + 0.75, 6, 1.6, 0.14, 1.1, 'cloth 4a9a5c', { bevel: 0.03, solid: true }); k.within(1.4, deep, -5.4, 0, k => { k.drum(0, 0, 0, 1.1, 0.15, 'fff8ea', { sides: 26, top: 1.4 }).ball(0, 0.4, 0, 0.55, 'e2574a', { sides: 14 }).solid(-0.5, -0.5, 0.5, 0.5, 0, 0.9) })
  set.gift(0, 0, 0.02); set.gift(0, 10.4, deep + 0.12)
}

// ---- Mud Bath Gulch: two bases on the moon, far apart ----------------------------------------------------
function gulch(k, set, rnd) {
  const dust = 'dirty b8b6c4', stone = 'blocks 8c8a9a 1 0.4', white = 'e8eaf2'
  k.box(0, -0.5, 0, 45, 0.5, 26, dust, { solid: true, bevel: 0 })
  for (const s of [-1, 1]) {
    const c = s < 0 ? 'f5a03a' : '4f9fe0'
    k.within(s * 17.4, 0, 0, s * -90, k => {
      // A base: a hall one runs through, a ramp at the side to its roof.
      const W = 6.6, D = 5, x = W / 2, z = D / 2, H = 2
      k.within(0, 0, z - 0.15, 0, k => wall(k, W, H, [[-1.7, 1.3, 0, 1.6], [1.7, 1.3, 0, 1.6]], white, { thick: 0.3, trim: c }))
      k.within(0, 0, -z + 0.15, 0, k => wall(k, W, H, [[0, 1.6, 0, 1.6]], white, { thick: 0.3, trim: c }))
      for (const q of [-1, 1]) k.within(q * (x - 0.15), 0, 0, 90, k => wall(k, D, H, [[0, 1.4, 0.6, 1.5]], white, { thick: 0.3, trim: c }))
      block(k, -x - 0.2, -z - 0.2, x + 0.2, z + 0.2, H, H + 0.16, 'metal b8bccb'); block(k, -x - 0.2, z, x + 0.2, z + 0.2, H + 0.16, H + 0.6, white); block(k, -x - 0.2, -z - 0.2, -x, z, H + 0.16, H + 0.6, white)
      ramp(k, x + 0.9, 0, -z - 3, -90, 4, 1.4, H + 0.16, 'metal b8bccb'); block(k, x + 0.2, -z + 0.98, x + 1.6, z + 0.2, H, H + 0.16, 'metal b8bccb'); block(k, x + 1.5, -z + 1, x + 1.6, z + 0.2, H + 0.16, H + 0.6, white)
      k.drum(-1.6, H + 0.16, -1, 0.7, 0.4, 'metal 8a90a4', { sides: 18 }).within(-1.6, H + 0.9, -1, 30, k => k.lathe(0, 0, 0, [[0.1, 0], [0.8, 0.25], [1.1, 0.6], [1.05, 0.6], [0, 0.12]], white, { sides: 20 }), { tip: -40 }).solid(-2.3, -1.7, -0.9, -0.3, H + 0.16, H + 1.1)
      poster(k, 0, 1.55, z + 0.02, 0, 1.5, 0.5, s < 0 ? 'BASE\nCAMPING' : 'BASE\nLINE', { paper: '#' + c, ink: '#ffffff' })
      crate(k, 2.4, 0, -1.4, 0.8, 'metal ' + c, 'metal 6a7084'); k.box(-2.3, 0, 0.6, 0.6, 1, 1.4, 'metal b8bccb', { solid: true, bevel: 0.05 }).box(-1.98, 0.4, 0.6, 0.04, 0.4, 1.1, 'screen 2a4a8a 0.5', { bevel: 0 })
    })
    // Two hills with a way up, one on each side.
    k.within(s * 7, 0, s * 8.2, s > 0 ? 0 : 180, k => { block(k, -2.6, -2, 2.6, 2, 0, 1.25, stone, 0.12); ramp(k, -5.6, 0, 0.3, 0, 3, 2.6, 1.25, 'blocks 9c9aaa 1 0.4'); rock(k, 1.7, 1.2, 0.6, 0.9, rnd, stone) })
    rock(k, s * 10.2, s * -5.6, 1.5, 1.9, rnd, stone); rock(k, s * 11.6, s * -8.2, 1, 1.2, rnd, stone); rock(k, s * 5.8, s * -8.8, 1.4, 2.2, rnd, stone); rock(k, s * 3.2, s * -3.6, 1.1, 1.3, rnd, stone); rock(k, s * 10.6, s * 2.4, 1.1, 1.4, rnd, stone); rock(k, s * 3, s * 10.8, 1, 1.2, rnd, stone)
    k.box(s * 13, 0, s * 6.6, 0.5, 0.9, 2, 'metal b8bccb', { solid: true, bevel: 0.05 }).box(s * 13, 0.3, s * 6.6, 0.54, 0.2, 2.02, c, { bevel: 0 })
    set.start(s * 17.4, 0); set.start(s * 20.6, 8.6); set.start(s * 20.6, -8.6); set.start(s * 15, 10.4); set.start(s * 15, -10.4); set.start(s * 17, s * 1.6, 2.16)
    set.gift(s * 7.2, s * 7.4, 1.25)
  }
  // The mud, and the vehicle nobody is insured to drive.
  k.drum(0, 0, 0, 2.7, 0.03, 'wet 7a5a48', { sides: 26, bevel: 0 }); for (let i = 0; i < 7; i++) k.ball(sin(i * 2.1) * 1.7, 0.02, cos(i * 2.1) * 1.5, 0.12 + 0.1 * rnd(), 'wet 8a6a56', { sides: 9 })
  k.within(0, 0, 0.2, 24, k => {
    k.box(0, 0.42, 0, 2.7, 0.42, 1.3, 'metal 5f8f4a', { bevel: 0.1 }).box(0.95, 0.8, 0, 0.8, 0.18, 1.2, 'metal 5f8f4a', { bevel: 0.06 }).box(-0.3, 0.84, 0, 0.7, 0.4, 1, '3a3a44', { bevel: 0.05 }); for (const s of [-1, 1]) k.bar([0.4, 0.84, s * 0.55], [0.1, 1.5, s * 0.55], 0.04, 'metal b8bccb').bar([0.1, 1.5, s * 0.55], [-0.9, 1.4, s * 0.55], 0.04, 'metal b8bccb').bar([-0.9, 1.4, s * 0.55], [-1.1, 0.8, s * 0.55], 0.04, 'metal b8bccb')
    k.bar([0.1, 1.5, -0.55], [0.1, 1.5, 0.55], 0.04, 'metal b8bccb'); wheels(k, [[-0.95, -0.7], [-0.95, 0.7], [0.95, -0.7], [0.95, 0.7]], 0.46, 0.36); for (const s of [0, 180]) k.within(0, 0, 0, s, k => k.sign(0, 0.62, 0.66, 1.6, 0.26, 'BORKHOG', { as: 'steel', font: 'farm', paper: '#5f8f4a', ink: '#fff8ea' }))
  }).solid(-1.25, -0.75, 1.25, 1.15, 0, 1.05)
  board(k, 0, -12.8, 0, 4.4, 1.3, 'MUD BATH GULCH\nplease shower after', { up: 1.1, paper: '#6c6c80', ink: '#ffffff', post: 'metal b8bccb' })
  set.gift(0, 5)
}

// ---- High Rise and Shine: two roofs and a long way down -----------------------------------------------------
function highRise(k, set, rnd) {
  const G = 3.1
  for (const s of [-1, 1]) {
    const x = s * (G + 7.7), wallp = s < 0 ? 'brick a85a44' : 'plaster c8b8a0'
    block(k, x - 7.7, -12.5, x + 7.7, 12.5, -20, 0, wallp); k.box(x, 0, 0, 15.2, 0.02, 24.8, 'slabs 9a96a0', { bevel: 0 })
    for (const t of [0, 180]) for (let y = -2.4; y > -19; y -= 3) for (let i = -3; i <= 3; i++) k.within(x, y, 0, s * 90 + t, k => k.box(i * 3.2, -0.8, 7.72, 1.5, 1.6, 0.06, 'fff0d8', { bevel: 0 }).box(i * 3.2, -0.7, 7.75, 1.3, 1.4, 0.05, rnd() < 0.4 ? 'glow ffd98a' : '3d4a66', { bevel: 0 }))
    // A low wall at the edge, open where one gets across.
    for (const [a, b] of [[-12.5, -9.4], [-6.6, -1.6], [1.6, 5.6], [8.4, 12.5]]) block(k, s * G - (s > 0 ? 0 : 0.25), a, s * G + (s > 0 ? 0.25 : 0), b, 0, 0.5, 'c8bca8')
    // The little house with the stairs, and one can get on top of it.
    k.within(s * 12.6, 0, s * -5.6, s * -90, k => {
      k.within(0, 0, 2, 0, k => wall(k, 5, 2, [[1, 1.3, 0, 1.6], [-1.3, 1.2, 0.6, 1.5]], wallp, { thick: 0.2, trim: 'fff8ea' })); k.within(0, 0, -2, 0, k => wall(k, 5, 2, [[-1, 1.3, 0, 1.6]], wallp, { thick: 0.2, trim: 'fff8ea' }))
      for (const q of [-1, 1]) k.within(q * 2.4, 0, 0, 90, k => wall(k, 3.8, 2, [], wallp, { thick: 0.2 }))
      block(k, -2.7, -2.3, 2.7, 2.3, 2, 2.16, 'slabs 8a8690'); crate(k, 3.2, 0, -0.6, 1); poster(k, -0.3, 1.86, 2.12, 0, 2.6, 0.26, s < 0 ? 'NO JUMPING' : 'OK, JUMPING')
      board(k, 0, -1.4, 0, 4.4, 1.7, s < 0 ? 'HIGH RISE\nAND SHINE' : 'KIBBLE KING\nopen late', { up: 0.7, y: 2.16, paper: s < 0 ? '#f0a81e' : '#e2574a', ink: '#fff8ea', post: 'metal 8a8f98' })
    })
    // What stands on roofs.
    const vent = (x, z, turn, w = 1.6) => k.within(x, 0, z, turn, k => { k.box(0, 0, 0, w, 0.95, 1.1, 'metal b8bec6', { solid: true, bevel: 0.04 }).drum(-w * 0.2, 0.95, 0, 0.36, 0.06, '3a3a44', { sides: 16 }); for (let i = 0; i < 5; i++) k.box(0, 0.16 + i * 0.15, 0.56, w - 0.2, 0.05, 0.03, '8a9098', { bevel: 0 }) })
    vent(s * 6, s * 3.2, 90); vent(s * 9.4, s * 9.4, 0, 2.2); vent(s * 6.4, s * -8.4, 0); vent(s * 8.2, s * -2.6, 90, 1.4); vent(s * 15.2, s * 2, 0, 2)
    container(k, s * 12.6, 0, s * 5.6, 0, STEEL[s < 0 ? 5 : 3], { open: true, word: s < 0 ? 'CRANE LUNCH' : 'SPARE SKY' })
    k.within(s * 16.4, 0, s * 9.8, 0, k => { for (const a of [-1, 1]) for (const b of [-1, 1]) block(k, a * 0.8 - 0.07, b * 0.8 - 0.07, a * 0.8 + 0.07, b * 0.8 + 0.07, 0, 1.6, 'grain 7a5236'); block(k, -1, -1, 1, 1, 1.6, 1.7, 'grain 7a5236'); k.drum(0, 1.7, 0, 1.05, 1.7, 'planks a8784a', { sides: 18, bevel: 0, solid: true }).lathe(0, 3.4, 0, [[1.2, 0], [0, 0.7]], 'tiles 6a5a5a', { sides: 18 }) })
    pile(k, s * 9.6, s * 1.6, 0); crate(k, s * 4.6, 0, s * 10.6, 0.95)
    for (const [a, b] of [[16.6, -10.6], [16.8, -1], [14.6, 11.4], [9, -11.2], [8.6, 5.4], [17, 5.6]]) set.start(s * a, s * b)
  }
  // Three ways over: planks, a scaffold, the arm of a crane.
  block(k, -G - 0.5, -8.7, G + 0.5, -7.3, -0.1, 0.03, 'planks c8965a'); block(k, -G - 0.3, -1.4, G + 0.3, 1.4, -0.14, 0.03, 'planks b88a58'); block(k, -G - 0.5, 6.1, G + 0.5, 7.9, -0.2, 0.03, 'metal e8a020')
  for (const s of [-1, 1]) { block(k, -G, s * 1.4 - 0.05, G, s * 1.4 + 0.05, 0.42, 0.5, 'metal e8a020'); for (let i = -2; i <= 2; i++) k.box(i * 1.5, 0, s * 1.4, 0.06, 0.45, 0.06, 'metal e8a020', { bevel: 0 }); k.bar([-G, -0.5, 7 + s * 0.8], [G, -0.5, 7 + s * 0.8], 0.06, 'metal e8a020'); for (let i = -2; i < 3; i++) k.bar([i * 1.4 - 0.6, -0.5, 7 + s * 0.8], [i * 1.4, 0, 7 + s * 0.8], 0.04, 'metal e8a020') }
  crate(k, 0, 0.03, 0.9, 0.8)
  set.gift(0.2, -0.7, 0.03); set.gift(-12.6, 5.4, 2.16); set.gift(12.6, 5.6, 0.03); set.gift(-12.6, -5.6, 0.03)
}

export const PAINT = [
  { key: 'naptown', goals: [5, 9, 14], name: 'Nap Town', theme: 'burbs', stars: 1, size: [40, 27], about: 'Two houses, one bus, no parking. Test site for very long naps.', draw: napTown },
  { key: 'dustbin', goals: [8, 13, 18], name: 'Dustbin II', theme: 'dunes', stars: 2, size: [39, 27], about: 'Rush B! Or A. The snacks are the same.', draw: dustbinTwo },
  { key: 'shipmeant', goals: [9, 15, 21], name: 'Shipmeant', theme: 'harbour', stars: 2, size: [28, 20], about: 'Four containers, no plan. It was meant to be somewhere else.', draw: shipmeant },
  { key: 'crust', goals: [7, 12, 18], name: 'Crust', theme: 'dunes', stars: 3, size: [28, 28], about: 'An oven the size of a tower. Whoever holds the top gets the last slice.', draw: crust },
  { key: 'friday', goals: [7, 12, 18], name: 'Casual Friday', theme: 'roofs', stars: 3, size: [37, 25.6], about: 'This meeting could have been a paint fight.', draw: friday },
  { key: 'forks', goals: [6, 11, 16], name: 'Two Forks', theme: 'kitchen', stars: 3, size: [40, 24], about: 'Fort Ketchup against Fort Blueberry. The sink is neutral.', draw: twoForks },
  { key: 'gulch', goals: [8, 13, 19], name: 'Mud Bath Gulch', theme: 'moon', stars: 4, size: [45, 26], g: 7.5, about: 'A canyon, two bases, one Borkhog. Nobody has the keys.', draw: gulch },
  { key: 'highrise', goals: [9, 15, 21], name: 'High Rise and Shine', theme: 'roofs', stars: 5, size: [37, 25], about: 'Two roofs and a long way down. Mind the everything.', draw: highRise }
]
PAINT.forEach((m, i) => { m.at = placeOf(FIRST + i); m.field = true })

// ---- All of a field ---------------------------------------------------------------------
// What one bumps into there, once for all: `kit` has no shapes. For those there is `build`.
const known = new Map()
export function layOut(map) {
  if (!known.has(map)) known.set(map, build(map, new Plan()))
  return known.get(map)
}
export function build(map, k = new Kit()) {
  const rnd = seeded(map.key), T = THEMES[map.theme], [ox, oy, oz] = map.at, [w, d] = map.size, starts = [], gifts = [], floor = oy - T.deep
  const set = { start(x, z, y = 0) { const p = k.spot(x, y, z); starts.push([p[0], p[1], p[2], atan2(ox - p[0], p[2] - oz)]) }, gift(x, z, y = 0) { gifts.push(k.spot(x, y, z)) } }
  k.within(ox, oy, oz, 0, k => {
    map.draw(k, set, rnd)
    edge(k, w, d, T, map)
  })
  // The big things of the theme, all around and never in the way.
  const put = []
  for (const [n, r, draw] of T.props) for (let i = 0, tries = 0; i < n && tries < n * 60; tries++) {
    const a = rnd() * 2 * PI, far = r > 30 ? 125 : max(w, d) * 0.5 + r + 5 + rnd() * 60, x = ox + sin(a) * far, z = oz + cos(a) * far
    if (r <= 30 && abs(x - ox) < w / 2 + r + 2 && abs(z - oz) < d / 2 + r + 2 || put.some(p => hypot(p[0] - x, p[1] - z) < (p[2] + r) * 0.8)) continue
    put.push([x, z, r]); i++
    k.within(x, oy, z, 0, k => draw(k, rnd, T.deep))
  }
  return { kit: k, starts, gifts, way: { middle: [ox, oy, oz], floor, flags: [], belts: [] }, box: [ox - w / 2, oz - d / 2, ox + w / 2, oz + d / 2] }
}
// A fence with a net, and above it nothing one sees but nothing one gets through.
function edge(k, w, d, T, map) {
  const C = T.hits, low = 0.55
  for (const [long, off, turn] of [[w, d / 2, 0], [d, w / 2, 90], [w, d / 2, 180], [d, w / 2, 270]]) k.within(0, 0, 0, turn, k => {
    k.solid(-long / 2 - 0.4, off, long / 2 + 0.4, off + 0.6, -22, 14)
    const n = round(long / 2.4)
    for (let i = 0; i < n; i++) k.box((i + 0.5) * long / n - long / 2, 0, off + 0.1, long / n - 0.02, low, 0.18, i % 2 ? C.a : C.b, { bevel: 0.03 })
    for (let i = 0; i <= n; i++) k.box(i * long / n - long / 2, -0.4, off + 0.1, 0.11, 2.9, 0.11, C.post, { bevel: 0.01 })
    for (const y of [1.2, 1.85, 2.48]) k.bar([-long / 2, y, off + 0.1], [long / 2, y, off + 0.1], 0.022, C.hub, 5)
    // The rim it all stands on begins where the ground ends, so that no daylight comes in below.
    k.box(0, -0.38, off + 0.1, long + 0.4, 0.38, 0.2, C.post, { bevel: 0 })
    k.box(0, -T.deep * 0.12 - 0.5, off + 0.05, long + 0.4, T.deep * 0.12 + 0.12, 0.1, C.post, { bevel: 0 })
  })
}
