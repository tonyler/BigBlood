import { single } from './mounds.js'
// Old things that stand in ruins and before them: torches, needles, stone dogs, gates, treasure.
const { sin, cos, abs } = Math
export const SAND = 'blocks e0b878 1.7 1', WARM = 'blocks d0a468 1.5 1', PALE = 'slabs d8b47c', GOLD = 'metal f2bc3c', TORCH = [1, 0.62, 0.26]

// A burning torch on a wall that looks along +z here.
export function torch(k, x, y, z, turn = 0) {
  k.within(x, y, z, turn, k => {
    k.bar([0, -0.32, 0.03], [0, 0.05, 0.16], 0.035, 'grain 6a4428', 8).lathe(0, 0.03, 0.17, [[0.03, 0], [0.1, 0.1], [0.085, 0.13], [0, 0.13]], 'metal 8a6a3a', { sides: 10 })
    k.ball(0, 0.24, 0.17, 0.075, 'glow ffb040', { tall: 1.7, sides: 9 }).ball(0, 0.21, 0.17, 0.045, 'glow fff2c0', { tall: 1.6, sides: 8 })
  })
}
// Four flat sides that lean together, from `a` to `b` metres off the middle.
const spire = (k, x, y, z, a, b, high, colour) => { for (let i = 0; i < 4; i++) k.within(x, y, z, i * 90, k => k.face([-a, 0, a], [a, 0, a], [b, high, b], [-b, high, b], colour)) }
// A pointed stone, tall and thin, with a golden tip, carved on the two sides that one walks past.
export function needle(k, x, z, high) {
  const wide = high * 0.078, slim = wide * 0.65, lean = (wide - slim) / high
  k.box(x, -0.5, z, wide * 3, 1.0, wide * 3, single(SAND, 1), { bevel: 0.1 }); spire(k, x, 0.45, z, wide, slim, high, 'blocks e6c48c -.5'); spire(k, x, 0.45 + high, z, slim, 0, wide * 1.9, GOLD)
  for (const turn of [0, 180]) k.within(x, 0.45 + high * 0.5, z, turn, k => k.within(0, 0, (wide + slim) / 2 + 0.012, 0, k => k.sign(0, 0, 0, slim * 1.5, high * 0.86, 'carved dcb880', { draw: 'glyphs' }), { tip: -Math.atan(lean) * 180 / Math.PI }))
  k.solid(x - wide * 1.5, z - wide * 1.5, x + wide * 1.5, z + wide * 1.5, 0, 0.5).solid(x - wide, z - wide, x + wide, z + wide, 0.5, high)
}
// A Huahua of stone that lies before the gate and watches who comes. It looks along +z.
export function watcher(k, x, z, turn, size, S = 'blocks dcb274 1.5 .8', M = 'dcb274', base = SAND, snout = 'e6c088') {
  S = single(S, 1) // cut from one rock
  k.within(x, 0, z, turn, k => {
    k.box(0, -0.6, -0.4, 2.1, 1.0, 5.4, base, { bevel: 0.06 }).solid(-1.05, -3.1, 1.05, 2.3, -1, 0.4)
    k.box(0, 0.4, -1.1, 1.3, 1.05, 3.2, S, { bevel: 0.32 }).box(0, 0.4, 0.3, 1.05, 1.5, 1.0, S, { bevel: 0.3 }).solid(-0.65, -2.7, 0.65, 0.75, 0.4, 1.45)
    for (const s of [-1, 1]) {
      k.box(s * 0.42, 0.4, 1.15, 0.34, 0.32, 1.9, M, { bevel: 0.12 }).box(s * 0.62, 0.4, -2.1, 0.42, 0.75, 1.0, M, { bevel: 0.18 })
      k.within(s * 0.42, 2.72, 0.35, 0, k => k.board([[-0.3, 0], [0.3, 0], [s * 0.34, 1.0], [s * 0.12, 1.12]], -0.09, 0.09, M), { roll: -s * 20 })
      k.ball(s * 0.25, 2.32, 1.02, 0.12, '8a6236', { sides: 10 })
    }
    k.ball(0, 2.25, 0.45, 0.68, M, { sides: 16, tall: 0.95 }).ball(0, 2.05, 1.05, 0.28, snout, { sides: 12, tall: 0.8 }).ball(0, 2.16, 1.32, 0.085, '6a4a2c', { sides: 8 })
    // The cloth on its head, striped, down to the shoulders.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(s * (0.62 + i * 0.045), 2.2 - i * 0.27, 0.3, 0.2, 0.27, 0.6 - i * 0.05, i % 2 ? 'e8c890' : '4f7f96', { bevel: 0.05 })
    k.box(0, 2.72, 0.42, 1.0, 0.14, 0.75, '4f7f96', { bevel: 0.05 }).solid(-0.6, -0.2, 0.6, 1.1, 1.45, 2.9)
  }, { size })
}
// The frame of a door in the north side; z is the wall it stands in.
export function gate(k, z, y, wide, high, stone = SAND, trim = 'c99a5c') {
  for (const s of [-1, 1]) k.box(s * (wide / 2 + 0.32), y, z + 0.35, 0.64, high, 1.7, stone, { bevel: 0.06, solid: true }).box(s * (wide / 2 + 0.3), y, z - 0.56, 0.5, high * 0.96, 0.14, trim, { bevel: 0.03 }).within(s * (wide / 2 + 0.3), y + high * 0.48, z - 0.65, 180, k => k.sign(0, 0, 0, 0.4, high * 0.86, 'carved ' + trim, { draw: 'glyphs' }))
  k.box(0, y + high, z + 0.35, wide + 1.8, 0.62, 1.9, stone, { bevel: 0.08, solid: true })
  // A sun with wings.
  k.within(0, y + high + 0.31, z - 0.62, 180, k => { k.lathe(0, 0, 0, [[0, 0], [0.2, 0], [0.2, 0.06], [0, 0.1]], GOLD, { tip: 90, sides: 18 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(s * (0.52 + i * 0.05), -0.13 + i * 0.1, 0.02, 0.62 + i * 0.16, 0.075, 0.05, ['4f7f96', 'e0a13c', 'b8503a'][i], { bevel: 0.012 }) })
}
export const heap = (k, x, y, z, r, salt = 1) => { for (let i = 0; i < 26; i++) { const a = i * 2.4 + salt, d = r * Math.sqrt(i / 26), s = 0.07 + 0.05 * abs(sin(i * 7.7 + salt)); i % 5 ? k.drum(x + d * sin(a), y + (r - d) * 0.42, z + d * cos(a), s, 0.028, GOLD, { sides: 10, bevel: 0, tip: 26 * sin(i * 3.1), roll: 24 * cos(i * 5.3) }) : k.ball(x + d * sin(a), y + 0.05 + (r - d) * 0.42, z + d * cos(a), 0.065, ['c8385a', '3f9fd0', '46b878'][i % 3], { sides: 6 }) } k.lathe(x, y, z, [[r, 0], [r * 0.5, r * 0.26], [0, r * 0.4]], GOLD, { sides: 12, smooth: true }) }
export const jar = (k, x, y, z, s, colour = 'c8794a') => k.lathe(x, y, z, [[0, 0], [0.13 * s, 0], [0.24 * s, 0.22 * s], [0.2 * s, 0.42 * s], [0.1 * s, 0.5 * s], [0.13 * s, 0.58 * s], [0, 0.56 * s]], colour, { sides: 12, smooth: true }).solid(x - 0.18 * s, z - 0.18 * s, x + 0.18 * s, z + 0.18 * s, y, y + 0.56 * s)
// Splinters of stone at the foot of a wall that is `half` metres from the middle on all four sides.
export const rubble = (k, half, many, stone = SAND) => { for (let i = 0; i < many; i++) k.within(0, 0, 0, i % 4 * 90, k => { const s = 0.1 + 0.32 * abs(sin(i * 5.3)) ** 3; k.box((i * 0.618 % 1 - 0.5) * 1.96 * half, -0.3 * s, half + 0.15 + 1.5 * abs(sin(i * 2.7)) ** 2, 1.4 * s, s, 1.1 * s, single(stone, i), { bevel: 0, turn: i * 67, tip: 14 * sin(i * 3), roll: 12 * cos(i * 5) }) }) }
// Stones that came down.
export const fallen = (k, spots, stone = SAND) => spots.forEach(([x, z, s], i) => { k.box(x, -0.25 * s, z, 1.5 * s, 0.95 * s, 1.1 * s, single(stone, i), { bevel: 0.1, turn: i * 53, tip: 9 * sin(i * 3), roll: 8 * cos(i * 5) }).solid(x - 0.55 * s, z - 0.55 * s, x + 0.55 * s, z + 0.55 * s, -1, 0.66 * s) })
export const crown = (k, y, r, h) => { k.box(0, y, 0, r * 2.1, 0.3, r * 2.1, SAND, { bevel: 0.05 }).lathe(0, y + 0.3, 0, [[r * 1.3, 0], [0, h]], GOLD, { sides: 4, turn: 45 }); k.solid(-r * 1.05, -r * 1.05, r * 1.05, r * 1.05, y, y + 0.3).solid(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6, y + 0.3, y + 0.3 + h * 0.4) }
