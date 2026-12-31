import { STEEL, bone, flowers, shade } from './furniture.js'
import { FLAT, GOLD, INK, brackets, casing, cornice, crown, curtains, lintel, porch, shutter, tiled, wainscot } from './craft.js'

// What the houses of the town are made of: walls with their doors and windows, roofs and awnings.
export const T = 0.24                       // how thick the walls are
const { PI, sin, cos, abs } = Math

export const door = (x = 0, w = 1.5, high = 1.75, more) => ({ x, w, low: 0, high, door: true, ...more })
export const pane = (x, w = 1.5, low = 0.62, high = 2.0, more) => ({ x, w, low, high, ...more })
// One wall along x, looking to +z, its outer face at z = 0. `h` tall, cut open by `holes`.
// Where a wall has a long stretch without a window or a door.
export function blanks(length, holes) {
  const list = []
  let from = -length / 2 + 0.3
  for (const c of [...[...holes].sort((a, b) => a.x - b.x), { x: length / 2 - 0.3, w: 0 }]) {
    const to = c.x - c.w / 2, many = Math.floor((to - from) / 3.1)
    for (let i = 0; i < many; i++) list.push({ x: from + (i + 0.5) * (to - from) / many, w: 1.3 })
    from = c.x + c.w / 2
  }
  return list
}
export function wall(shell, inside, blind, length, h, holes, { out, base, inner, dado, trim, sash = trim, deep = 0.5, over = 'stone', drapes, crest = true, lamp, frames = trim, moulds = trim }) {
  const cuts = [...holes].sort((a, b) => a.x - b.x), half = T / 2
  const slab = (x0, x1, low, high) => {
    if (x1 - x0 < 0.005 || high - low < 0.005) return
    const x = (x0 + x1) / 2, w = x1 - x0
    shell.box(x, low, -half / 2, w, high - low, half, out, { bevel: 0 })
    inside.box(x, low, -half * 1.5, w, high - low, half, inner, { bevel: 0 })
    if (low <= 0) {
      if (base) shell.box(x, -deep, 0, w, deep + Math.min(0.42, high), 0.06, base, { bevel: 0.012 })
      if (base && high > 0.42) shell.box(x, 0.4, 0.015, w, 0.05, 0.1, shade(base, 1.08), { bevel: 0.012 })
      if (dado) { inside.box(x, 0, -T, w, Math.min(high, 0.75), 0.03, dado, { bevel: 0.006 }); indoors(k => wainscot(k, -x, w, dado, moulds, Math.min(high, 0.75))) }
      else inside.box(x, 0, -T, w, 0.12, 0.05, moulds, { bevel: 0.012 })
    }
  }
  // The inner face, seen from the room.
  const indoors = make => inside.within(0, 0, -T, 180, make), mirror = c => ({ ...c, x: -c.x })
  indoors(k => crown(k, length, h - 0.1, moulds))
  if (crest) cornice(shell, length, h, trim)
  let from = -length / 2
  for (const c of [...cuts, null]) {
    const to = c ? c.x - c.w / 2 : length / 2
    slab(from, to, -deep, h)
    shell.solid(from, -T, to, 0, -deep, h)
    if (!c) break
    from = c.x + c.w / 2
    slab(to, from, c.high, h)
    if (!c.door) slab(to, from, -deep, c.low); else shell.box(c.x, -deep, -half, c.w, deep - 0.005, T, base ?? out, { bevel: 0 })
    shell.solid(to, -T, from, 0, c.door ? c.high : -deep, h)
    // The frame reaches through the wall; a window has bars and a sill.
    const f = c.door ? 0.09 : 0.065, wide = T + 0.07, y = c.low, tall = c.high - c.low
    for (const k of [shell]) {
      for (const s of [-1, 1]) k.box(c.x + s * (c.w / 2), y, -half, f, tall, wide, trim)
      k.box(c.x, c.high - f / 2, -half, c.w + f * 1.6, f * 1.2, wide + 0.02, trim)
      if (c.door) { if (c.w < 2.4) porch(k, c, frames, { lamp }); indoors(k => casing(k, mirror(c), moulds)); if (c.w < 2.4) inside.box(c.x, 0, -T - 0.42, c.w * 0.72, 0.014, 0.5, 'cloth 6a5a4a', { bevel: 0.004 }).box(c.x, 0.004, -T - 0.42, c.w * 0.72 - 0.1, 0.014, 0.4, 'cloth 8a7660', { bevel: 0.004 }); continue }
      indoors(k => { casing(k, mirror(c), moulds); if (drapes) curtains(k, mirror(c), drapes) })
      lintel(k, c.x, c.high + 0.005, c.w, over, frames, out); if (!c.box) brackets(k, c.x, y, c.w, frames)
      k.box(c.x, y - 0.05, -half + 0.02, c.w + 0.2, 0.07, wide + 0.12, trim)
      for (let i = 1, n = c.bars ?? Math.max(1, Math.round(c.w / 0.75) - 1); i <= n; i++) k.box(c.x - c.w / 2 + c.w * i / (n + 1), y, -half, 0.035, tall, 0.05, sash, { bevel: 0.006 })
      k.box(c.x, y + tall * 0.6, -half, c.w, 0.035, 0.05, sash, { bevel: 0.006 })
    }
    // The sash: a second, thinner frame that holds the panes.
    for (const s of [-1, 1]) shell.box(c.x + s * (c.w / 2 - 0.055), y, -half, 0.05, tall - 0.04, 0.09, sash, FLAT)
    for (const v of [y + 0.02, c.high - 0.09]) shell.box(c.x, v, -half, c.w - 0.08, 0.05, 0.09, sash, FLAT)
    if (c.shut) for (const s of [-1, 1]) shutter(shell, c.x + s * (c.w / 2 + 0.27), y - 0.02, tall + 0.04, c.shut)
    if (c.box) flowers(shell, c.x, y - 0.13, 0.14, c.w * 0.9)
    if (c.awning) awning(shell, c.x, c.high + 0.42, 0, c.w + 0.5, 0.75, c.awning)
    if (c.leaf) shell.within(c.x - c.w / 2 + 0.05, 0.02, -T, 98, k => leaf(k, c.w * 0.94, c.high - 0.08, c.leaf, true))
    if (c.pair) for (const s of [-1, 1]) shell.within(c.x + s * (c.w / 2 - 0.04), 0.02, -T, s < 0 ? 100 : -100, k => leaf(k, c.w * 0.47 * -s, c.high - 0.08, c.pair))
    // Far away nobody can look in: dark glass, so nothing has to be drawn behind it.
    blind.box(c.x, Math.max(y, 0), -half, c.w, c.high - Math.max(y, 0), 0.03, c.leaf ?? c.pair ?? 'glass 5b6f86', { bevel: 0 })
  }
}
// A door with its panels, seen from both sides. `light` gives it a window, `w` below zero hangs it the other way round.
export function leaf(k, w, h, colour, light = false) {
  const wide = abs(w), x = w / 2, dark = shade(colour, 0.86), pale = shade(colour, 1.1)
  k.box(x, 0, 0, wide, h, 0.05, colour)
  for (const [y, tall] of [[0.2, h * 0.27], [0.2 + h * 0.33, light ? h * 0.12 : h * 0.44]]) k.box(x, y, 0, wide * 0.74, tall, 0.062, dark, { bevel: 0.012 }).box(x, y + 0.045, 0, wide * 0.74 - 0.1, tall - 0.09, 0.078, pale, { bevel: 0.014 })
  if (light) {
    const y = 0.2 + h * 0.5, tall = h * 0.36 - 0.06
    k.box(x, y, 0, wide * 0.74, tall, 0.066, dark).box(x, y + 0.045, 0, wide * 0.74 - 0.1, tall - 0.09, 0.074, 'glass 9fc0cc', FLAT).box(x, y, 0, 0.035, tall, 0.082, colour, FLAT).box(x, y + tall / 2, 0, wide * 0.74, 0.035, 0.082, colour, FLAT)
  }
  k.box(x, 0.02, 0, wide * 0.92, 0.13, 0.06, 'metal c8b080', { bevel: 0.006 })
  // A handle on its plate, hinges, and a bone to knock with.
  for (const s of [-1, 1]) k.within(w * 0.9, h * 0.46, s * 0.03, s > 0 ? 0 : 180, k => {
    const away = -Math.sign(w) * s
    k.box(0, -0.1, 0.004, 0.05, 0.19, 0.01, GOLD, { bevel: 0.004 }).ball(0, -0.1, 0.004, 0.025, GOLD, { sides: 12, flat: 0.3 }).ball(0, 0.09, 0.004, 0.025, GOLD, { sides: 12, flat: 0.3 })
    k.lathe(0, 0, 0.006, [[0.024, 0], [0.022, 0.008], [0.012, 0.014], [0.011, 0.034], [0, 0.034]], GOLD, { tip: 90, sides: 12 })
    // The lever bends down a little and ends in a curl; below it is the keyhole.
    const line = [[0, 0, 0.04], [0.035, 0.004, 0.044], [0.075, -0.002, 0.044], [0.105, -0.012, 0.042]].map(([a, b, c]) => [away * a, b, c])
    for (let i = 0; i < 3; i++) k.bar(line[i], line[i + 1], 0.0125 - i * 0.0015, GOLD, 8); for (const [i, r] of [[0, 0.015], [1, 0.0125], [2, 0.011], [3, 0.0145]]) k.ball(...line[i], r, GOLD, { sides: 8 })
    k.ball(0, -0.062, 0.009, 0.008, INK, { sides: 7, flat: 0.3 }).box(0, -0.085, 0.0098, 0.006, 0.022, 0.002, INK, FLAT)
  })
  for (const t of [0.1, 0.5, 0.86]) k.box(Math.sign(w) * 0.07, h * t, 0, 0.14, 0.035, 0.064, INK, { bevel: 0.004 })
  if (!light) for (const s of [-1, 1]) bone(k, x, h * 0.74, s * 0.05, 0.13, GOLD)
}
export function awning(k, x, y, z, w, d, [a, b]) {
  const n = Math.max(3, Math.round(w / 0.32)), each = w / n
  k.within(x, y, z, 0, k => {
    for (let i = 0; i < n; i++) k.box((i - (n - 1) / 2) * each, -0.02, d / 2, each, 0.03, d * 1.12, i % 2 ? b : a, { bevel: 0.004 }).drum((i - (n - 1) / 2) * each, -0.07 - d * 0.17, d * 1.045, each / 2, 0.02, i % 2 ? b : a, { sides: 10, tip: 90, bevel: 0 })
  }, { tip: 20 })
}
// A roof with two slopes. The ridge runs along z, or along x when `across`.
export function gable(k, w, d, y, rise, colour, fill, trim, { over = 0.4, across = false, attic, gutter } = {}) {
  k.within(0, y, -d / 2, across ? 90 : 0, k => {
    if (across) [w, d] = [d, w]
    const s = rise / (w / 2), low = -over * s, t = 0.13
    k.board([[-w / 2, 0], [w / 2, 0], [0, rise]], -d / 2, d / 2, fill)
    k.board([[-w / 2 - over, low], [0, rise], [0, rise + t], [-w / 2 - over, low + t]], -d / 2 - over, d / 2 + over, colour)
    k.board([[0, rise], [w / 2 + over, low], [w / 2 + over, low + t], [0, rise + t]], -d / 2 - over, d / 2 + over, colour)
    k.box(0, rise + t - 0.05, 0, 0.16, 0.1, d + over * 2 + 0.04, trim)
    tiled(k, w, d, y + (k.lift ?? 0), rise, over, t, colour, fill, trim, { attic, gutter })
    k.roof(-d / 2 - over, d / 2 + over, -0.05, [[-w / 2 - over, low + t], [0, rise + t], [w / 2 + over, low + t]])
  })
}
// Where two pipes can come down a wall of length d without crossing a window.
function spouts(d, holes = []) {
  const free = t => holes.every(c => abs(-d * t - c.z) > c.w / 2 + 0.3)
  return [[0.28, 0.2, 0.36, 0.12, 0.44, 0.06], [0.72, 0.8, 0.64, 0.88, 0.56, 0.94]].map(list => -d * (list.find(free) ?? list[0]))
}
export function flatRoof(k, w, d, y, colour, trim, high = 0.4) {
  k.box(0, y, -d / 2, w + 0.3, 0.16, d + 0.3, trim).box(0, y + 0.14, -d / 2, w + 0.02, 0.06, d + 0.02, 'slabs b9b0a0', { bevel: 0 })
  for (const [x, z, a, b] of [[0, 0.02, w + 0.14, 0.2], [0, -d - 0.02, w + 0.14, 0.2], [-w / 2, -d / 2, 0.2, d - 0.1], [w / 2, -d / 2, 0.2, d - 0.1]]) k.box(x, y + 0.14, z, a, high, b, colour, { solid: true }).box(x, y + 0.14 + high, z, a + 0.08, 0.06, b + 0.08, trim)
  k.solid(-w / 2, -d, w / 2, 0, y, y + 0.2)
  // Posts on the corners and along the edge, and spouts for the rain.
  for (const a of [-1, 1]) for (const b of [0, -d]) k.box(a * (w / 2 - 0.02), y + 0.14, b + (b ? -0.02 : 0.02), 0.34, high + 0.12, 0.34, colour).box(a * (w / 2 - 0.02), y + 0.26 + high, b + (b ? -0.02 : 0.02), 0.42, 0.07, 0.42, trim)
  const foot = -(k.lift ?? 0)
  for (const s of [-1, 1]) for (const z of spouts(d, k.holes?.[s])) { const x = s * (w / 2 + 0.12); k.box(x, y + 0.02, z, 0.24, 0.12, 0.18, STEEL).bar([x + s * 0.03, y + 0.04, z], [x + s * 0.03, foot + 0.12, z], 0.04, STEEL, 7).bar([x + s * 0.03, foot + 0.14, z], [x + s * 0.14, foot - 0.02, z], 0.042, STEEL, 7); for (let h = foot + 0.6; h < y - 0.2; h += 0.85) k.box(x - s * 0.02, h, z, 0.16, 0.03, 0.1, STEEL, { bevel: 0.004 }) }
}
// A floor above a room, from `low` to `y`, with a hole [x0, z0, x1, z1] where the stairs come up.
export function deck(k, w, d, low, y, paint, hole) {
  const [a, b, c, e] = hole ?? [0, 0, 0, 0], x = w / 2 - T, back = T - d
  for (const [x0, z0, x1, z1] of hole ? [[-x, back, x, b], [-x, e, x, -T], [-x, b, a, e], [c, b, x, e]] : [[-x, back, x, -T]]) {
    if (x1 - x0 < 0.02 || z1 - z0 < 0.02) continue
    k.box((x0 + x1) / 2, low + 0.08, (z0 + z1) / 2, x1 - x0, y - low - 0.08, z1 - z0, paint, { bevel: 0 }).box((x0 + x1) / 2, low, (z0 + z1) / 2, x1 - x0, 0.08, z1 - z0, 'plaster fbf4e4', { bevel: 0 }).solid(x0, z0, x1, z1, low, y)
  }
}
// Stairs up to it: they start at (x, z) and climb `rise` over `long` metres.
export function flight(k, x, z, turn, long, wide, rise, paint, edge) {
  k.within(x, 0, z, turn, k => {
    const n = Math.round(rise / 0.19), run = long / n, up = rise / n
    for (let i = 0; i < n; i++) k.box(0, (i + 1) * up - 0.05, -(i + 0.5) * run + 0.02, wide - 0.06, 0.05, run + 0.05, paint, { bevel: 0.012 }).box(0, i * up, -(i + 0.5) * run - run / 2 + 0.02, wide - 0.1, up - 0.05, 0.02, edge, FLAT)
    for (const s of [-1, 1]) {
      const at = s * (wide / 2 - 0.02)
      // The cheeks: boards that close the stairs down to the floor, with a frame on them.
      k.within(at, 0, 0, 90, k => k.board([[-0.02, 0], [long, 0], [long, rise], [-0.02, up * 0.9]], -0.025, 0.025, edge).board([[long * 0.42, 0.16], [long - 0.2, 0.16], [long - 0.2, rise * 0.86]], -0.035, 0.035, paint))
      for (let i = 0; i < n; i++) k.bar([at, (i + 1) * up, -(i + 0.5) * run], [at, (i + 1) * up + 0.5, -(i + 0.5) * run], 0.014, edge, 5)
      k.bar([at, up + 0.52, -0.5 * run], [at, rise + 0.52, -(n - 0.5) * run], 0.026, paint, 8).ball(at, up + 0.56, -0.5 * run, 0.05, paint, { sides: 10 })
    }
    k.solid(-wide / 2, -long, wide / 2, 0, 0, rise, 0, -rise)
  })
}
// A rail with thin posts, from one point to another, which nobody falls through.
export function banister(k, x0, z0, x1, z1, y, paint, edge) {
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 0.24)), at = (i, h) => [x0 + (x1 - x0) * i / n, y + h, z0 + (z1 - z0) * i / n]
  for (let i = 0; i <= n; i++) k.bar(at(i, 0), at(i, 0.52), i % n ? 0.014 : 0.035, edge, i % n ? 5 : 8)
  k.bar(at(0, 0.54), at(n, 0.54), 0.028, paint, 8)
  for (const i of [0, n]) k.ball(...at(i, 0.6), 0.055, paint, { sides: 10 })
  k.solid(Math.min(x0, x1) - 0.04, Math.min(z0, z1) - 0.04, Math.max(x0, x1) + 0.04, Math.max(z0, z1) + 0.04, y, y + 0.6)
}
// What a window shows of a flat that nobody can walk into: a dark room behind drawn curtains.
export function lodger(k, { x, w, low, high }, drapes, seed = 0) {
  const tall = high - low, open = [0.3, 0.22, 0.42][seed % 3]
  k.box(x, low, -T + 0.012, w, tall, 0.02, ['4c4350', '564738', '3f4a52'][seed % 3], FLAT)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(x + s * (w / 2 - w * open * (i + 0.5) / 3), low + 0.02, -T + 0.06 + (i % 2) * 0.014, w * open / 3 + 0.004, tall - 0.04, 0.025, drapes, { bevel: 0.01 })
  if (seed % 3 === 1) k.ware('Vase', x, low + 0.02, -T + 0.06, { hue: 'd8707f' }).ware('Flowers', x, low + 0.07, -T + 0.06)
}
// A wall inside: from one point to another along x or z, seen from both sides.
export function part(k, x0, z0, x1, z1, h, holes, colour, trim, dado) {
  const flat = z0 === z1, l = flat ? x1 - x0 : z1 - z0
  k.within((x0 + x1) / 2, 0, (z0 + z1) / 2, flat ? 0 : -90, k => {
    let from = -l / 2
    const slab = (a, b, low, high) => {
      if (b - a < 0.005 || high - low < 0.005) return
      k.box((a + b) / 2, low, 0, b - a, high - low, 0.14, colour, { bevel: 0 })
      if (!low) k.box((a + b) / 2, 0, 0, b - a, dado ? 0.75 : 0.1, 0.18, dado ?? trim, { bevel: 0.006 })
      k.solid(a, -0.07, b, 0.07, low, high)
      // Both sides are finished like the outer walls.
      if (!low) for (const s of [0, 180]) k.within(0, 0, 0, s, k => { const x = (s ? -1 : 1) * (a + b) / 2; if (dado) k.within(0, 0, 0.088, 0, k => wainscot(k, x, b - a, dado, trim)); else k.box(x, 0, 0.08, b - a, 0.12, 0.04, trim, { bevel: 0.01 }) })
    }
    for (const s of [0, 180]) k.within(0, 0, 0, s, k => crown(k, l, h, trim, 0.07))
    for (const c of [...holes.sort((a, b) => a.x - b.x), null]) {
      const to = c ? c.x - c.w / 2 : l / 2
      slab(from, to, 0, h)
      if (!c) break
      from = c.x + c.w / 2
      slab(to, from, c.high, h); slab(to, from, 0, c.low)
      for (const s of [-1, 1]) k.box(c.x + s * c.w / 2, c.low, 0, 0.07, c.high - c.low, 0.2, trim)
      k.box(c.x, c.high - 0.035, 0, c.w + 0.14, 0.08, 0.21, trim)
      for (const s of [0, 180]) k.within(0, 0, 0, s, k => k.within(0, 0, 0.075, 0, k => casing(k, { ...c, x: s ? -c.x : c.x, door: !c.low }, trim)))
    }
  })
}
