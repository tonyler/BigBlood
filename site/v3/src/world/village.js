import { Matrix4 } from '../../vendor/three.core.js'
import { HOUSES, CROSS, STRIP } from './plan.js'
import { Kit, finish, sheet } from './kit.js'
import { DARK, HUES, OAK, PALE, STEEL, WHITE, bed, bench, bone, chair, counter, flowers, mug, pendant, picture, plant, plate, ring, rug, shelf, sofa, stool, strip, table } from './furniture.js'
import { FLAT, GOLD, INK, barrel, basket, bike, bottled, brackets, bulbs, bunting, cart, casing, ceiling, chimney, closed, column, cooler, cornice, crown, curtains, dormer, drawers, extinguisher, grandfather, hanging, ivy, ladder, lantern, lintel, locker, logs, notice, paw, pegs, porch, post, quoins, radiator, ropes, sack, sconce, shade, shutter, sink, skylight, stairs, tank, tiled, truss, vane, vent, wainscot, wheelchair } from './craft.js'
import { DETAILS } from './details.js'
import { engine } from './engine.js'
import { freezer, lift, rail, trolley } from './shop.js'
import { LAKE, road } from './terrain.js'
import { OASIS } from './lands.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, RADIO, ROCK, ROPE } from '../game/kinds.js'
import { course, trampoline } from './course.js'
import { raising } from './ruins.js'
import { tidy } from '../character/looks.js'
import { body, parked, wheel } from '../graphics/karts.js'

// The village in the round: every house with its walls, its rooms and who lives there.
// In a house's own square the front is at z = 0, the rooms lie behind it at negative z,
// and the floor is at height 0. Where the houses stand is written in plan.js.
export const FLOOR = 1.05            // height of the floors above the sea
const T = 0.24                       // how thick the walls are
const { PI, sin, cos, abs } = Math

// ---- Walls, windows, roofs ---------------------------------------------------------
const door = (x = 0, w = 1.5, high = 1.75, more) => ({ x, w, low: 0, high, door: true, ...more })
const pane = (x, w = 1.5, low = 0.62, high = 2.0, more) => ({ x, w, low, high, ...more })
// One wall along x, looking to +z, its outer face at z = 0. `h` tall, cut open by `holes`.
// Where a wall has a long stretch without a window or a door.
function blanks(length, holes) {
  const list = []
  let from = -length / 2 + 0.3
  for (const c of [...[...holes].sort((a, b) => a.x - b.x), { x: length / 2 - 0.3, w: 0 }]) {
    const to = c.x - c.w / 2, many = Math.floor((to - from) / 3.1)
    for (let i = 0; i < many; i++) list.push({ x: from + (i + 0.5) * (to - from) / many, w: 1.3 })
    from = c.x + c.w / 2
  }
  return list
}
function wall(shell, inside, blind, length, h, holes, { out, base, inner, dado, trim, sash = trim, deep = 0.5, over = 'stone', drapes, crest = true, lamp, frames = trim, moulds = trim }) {
  const cuts = [...holes].sort((a, b) => a.x - b.x), half = T / 2
  const slab = (x0, x1, low, high) => {
    if (x1 - x0 < 0.005 || high - low < 0.005) return
    const x = (x0 + x1) / 2, w = x1 - x0
    shell.box(x, low, -half / 2, w, high - low, half, out, { bevel: 0 })
    inside.box(x, low, -half * 1.5, w, high - low, half, inner, { bevel: 0 })
    if (low <= 0) {
      if (base) shell.box(x, -deep, 0, w, deep + Math.min(0.42, high), 0.06, base, { bevel: 0.012 })
      if (base && high > 0.42) shell.box(x, 0.4, 0.015, w, 0.05, 0.1, shade(base, 1.08), { bevel: 0.012 })
      if (dado) { inside.box(x, 0, -T, w, Math.min(high, 0.75), 0.03, dado, { bevel: 0.006 }); if (high > 0.75) indoors(k => wainscot(k, -x, w, dado, moulds)) }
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
function leaf(k, w, h, colour, light = false) {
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
function awning(k, x, y, z, w, d, [a, b]) {
  const n = Math.max(3, Math.round(w / 0.32)), each = w / n
  k.within(x, y, z, 0, k => {
    for (let i = 0; i < n; i++) k.box((i - (n - 1) / 2) * each, -0.02, d / 2, each, 0.03, d * 1.12, i % 2 ? b : a, { bevel: 0.004 }).drum((i - (n - 1) / 2) * each, -0.07 - d * 0.17, d * 1.045, each / 2, 0.02, i % 2 ? b : a, { sides: 10, tip: 90, bevel: 0 })
  }, { tip: 20 })
}
// A roof with two slopes. The ridge runs along z, or along x when `across`.
function gable(k, w, d, y, rise, colour, fill, trim, { over = 0.4, across = false, attic, gutter } = {}) {
  k.within(0, y, -d / 2, across ? 90 : 0, k => {
    if (across) [w, d] = [d, w]
    const s = rise / (w / 2), low = -over * s, t = 0.13
    k.board([[-w / 2, 0], [w / 2, 0], [0, rise]], -d / 2, d / 2, fill)
    k.board([[-w / 2 - over, low], [0, rise], [0, rise + t], [-w / 2 - over, low + t]], -d / 2 - over, d / 2 + over, colour)
    k.board([[0, rise], [w / 2 + over, low], [w / 2 + over, low + t], [0, rise + t]], -d / 2 - over, d / 2 + over, colour)
    k.box(0, rise + t - 0.05, 0, 0.16, 0.1, d + over * 2 + 0.04, trim)
    tiled(k, w, d, y, rise, over, t, colour, fill, trim, { attic, gutter })
    k.roof(-d / 2 - over, d / 2 + over, -0.05, [[-w / 2 - over, low + t], [0, rise + t], [w / 2 + over, low + t]])
  })
}
// Where two pipes can come down a wall of length d without crossing a window.
function spouts(d, holes = []) {
  const free = t => holes.every(c => abs(-d * t - c.z) > c.w / 2 + 0.3)
  return [[0.28, 0.2, 0.36, 0.12, 0.44, 0.06], [0.72, 0.8, 0.64, 0.88, 0.56, 0.94]].map(list => -d * (list.find(free) ?? list[0]))
}
function flatRoof(k, w, d, y, colour, trim, high = 0.4) {
  k.box(0, y, -d / 2, w + 0.3, 0.16, d + 0.3, trim).box(0, y + 0.14, -d / 2, w + 0.02, 0.06, d + 0.02, 'slabs b9b0a0', { bevel: 0 })
  for (const [x, z, a, b] of [[0, 0.02, w + 0.14, 0.2], [0, -d - 0.02, w + 0.14, 0.2], [-w / 2, -d / 2, 0.2, d - 0.1], [w / 2, -d / 2, 0.2, d - 0.1]]) k.box(x, y + 0.14, z, a, high, b, colour, { solid: true }).box(x, y + 0.14 + high, z, a + 0.08, 0.06, b + 0.08, trim)
  k.solid(-w / 2, -d, w / 2, 0, y, y + 0.2)
  // Posts on the corners and along the edge, and spouts for the rain.
  for (const a of [-1, 1]) for (const b of [0, -d]) k.box(a * (w / 2 - 0.02), y + 0.14, b + (b ? -0.02 : 0.02), 0.34, high + 0.12, 0.34, colour).box(a * (w / 2 - 0.02), y + 0.26 + high, b + (b ? -0.02 : 0.02), 0.42, 0.07, 0.42, trim)
  for (const s of [-1, 1]) for (const z of spouts(d, k.holes?.[s])) { const x = s * (w / 2 + 0.12); k.box(x, y + 0.02, z, 0.24, 0.12, 0.18, STEEL).bar([x + s * 0.03, y + 0.04, z], [x + s * 0.03, 0.12, z], 0.04, STEEL, 7).bar([x + s * 0.03, 0.14, z], [x + s * 0.14, -0.02, z], 0.042, STEEL, 7); for (let h = 0.6; h < y - 0.2; h += 0.85) k.box(x - s * 0.02, h, z, 0.16, 0.03, 0.1, STEEL, { bevel: 0.004 }) }
}
// A wall inside: from one point to another along x or z, seen from both sides.
function part(k, x0, z0, x1, z1, h, holes, colour, trim, dado) {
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

// ---- Dogs of the village -------------------------------------------------------------
const as = (coat, more) => tidy({ coat, ...more })
// A splash of paint on a wall, and a marker to make one with.
const blot = (r, colour, seed) => k => {
  const ring = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, q = r * (0.72 + 0.17 * sin(a * 3 + seed * 2.3) + 0.16 * sin(a * 5 + seed * 4.1) + 0.08 * sin(a * 8 + seed)); ring.push([cos(a) * q, sin(a) * q]) }
  k.board(ring, 0, 0.012, `wet ${colour}`)
  for (let i = 0; i < 3; i++) { const x = r * (i - 1) * 0.34, l = r * (0.8 + 0.5 * sin(seed * 3 + i * 2)); k.box(x, -r * 0.4 - l, 0.007, r * 0.13, l, 0.012, `wet ${colour}`, { bevel: 0.004 }) }
}
const gun = colour => k => {
  k.box(0, -0.09, 0.03, 0.03, 0.11, 0.04, '2e2e38').box(0, 0, 0, 0.036, 0.045, 0.17, colour, { bevel: 0.01 }).bar([0, 0.025, 0.05], [0, 0.025, -0.22], 0.012, '2e2e38', 9).bar([0, 0.025, -0.18], [0, 0.025, -0.225], 0.018, colour, 9).bar([0, 0.02, 0.08], [0, 0.0, 0.19], 0.024, STEEL, 9).ball(0, 0.09, 0, 0.045, '2e2e38', { sides: 10 })
}
const LOOKS = {
  teller: as('silver', { beard: 'beard', brows: 'bushy', hairColour: 'ash', hat: 'beanie', hatColour: 'plum', neck: 'scarf', neckColour: 'coral', top: 'sweater', topColour: 'bark' }),
  teacher: as('silver', { glasses: 'round', top: 'vest', topColour: 'leaf', bottom: 'trousers', bottomColour: 'bark', hair: 'bun', hairColour: 'ash' }),
  pupil: as('ginger', { hat: 'cap', hatColour: 'sky', top: 'stripes', topColour: 'coral', weight: -0.6 }),
  pupil2: as('cream', { hair: 'curls', hairColour: 'bark', top: 'tee', topColour: 'rose', cheeks: 'freckles', weight: -0.5 }),
  cook: as('choco', { top: 'tee', topColour: 'cream', neck: 'bandana', neckColour: 'coral', hat: 'beanie', hatColour: 'cream', weight: 0.8, beard: 'moustache', hairColour: 'ink' }),
  waiter: as('pink', { top: 'stripes', topColour: 'coral', bottom: 'skirt', bottomColour: 'coral', hair: 'quiff', hairColour: 'sun' }),
  guest: as('gold', { hat: 'straw', top: 'tee', topColour: 'sky', bottom: 'shorts', bottomColour: 'navy' }),
  dj: as('blue', { glasses: 'shades', hat: 'band', hatColour: 'rose', top: 'hoodie', topColour: 'ink' }),
  raver: as('mint', { hair: 'mohawk', hairColour: 'rose', glasses: 'shades', top: 'tee', topColour: 'sun', bottom: 'shorts', bottomColour: 'plum' }),
  raver2: as('pink', { hair: 'long', hairColour: 'sky', eyes: 'starry', top: 'stripes', topColour: 'plum', bottom: 'skirt', bottomColour: 'navy', shoes: 'boots', shoesColour: 'cream' }),
  raver3: as('logo', { hat: 'cap', hatColour: 'leaf', top: 'vest', topColour: 'coral', bottom: 'trousers', bottomColour: 'ink' }),
  bouncer: as('logo', { glasses: 'shades', top: 'tee', topColour: 'ink', bottom: 'trousers', bottomColour: 'ink', weight: 1, brows: 'cross', mouth: 'grumpy' }),
  bar: as('cream', { beard: 'moustache', hairColour: 'bark', top: 'vest', topColour: 'plum', bottom: 'trousers', bottomColour: 'ink' }),
  star: as('gold', { hair: 'long', hairColour: 'coral', eyes: 'starry', cheeks: 'blush', top: 'vest', topColour: 'rose', bottom: 'skirt', bottomColour: 'rose', shoes: 'boots', shoesColour: 'coral', neck: 'scarf', neckColour: 'cream' }),
  star2: as('blue', { hair: 'curls', hairColour: 'cream', cheeks: 'blush', eyes: 'happy', top: 'vest', topColour: 'sun', bottom: 'skirt', bottomColour: 'sun', shoes: 'boots', shoesColour: 'navy', hat: 'crown', hatColour: 'sun' }),
  pianist: as('logo', { neck: 'scarf', neckColour: 'cream', top: 'vest', topColour: 'ink', eyes: 'sleepy' }),
  fire: as('ginger', { hat: 'cap', hatColour: 'coral', top: 'vest', topColour: 'sun', bottom: 'trousers', bottomColour: 'bark', shoes: 'boots', shoesColour: 'ink' }),
  nurse: as('cream', { top: 'tee', topColour: 'cream', bottom: 'skirt', bottomColour: 'cream', hat: 'band', hatColour: 'coral', hair: 'bun', hairColour: 'bark', cheeks: 'blush' }),
  doctor: as('choco', { glasses: 'round', top: 'hoodie', topColour: 'cream', bottom: 'trousers', bottomColour: 'sky', beard: 'goatee', hairColour: 'ash' }),
  patient: as('silver', { eyes: 'sleepy', brows: 'worried', hat: 'band', hatColour: 'cream' }),
  grocer: as('mint', { hat: 'cap', hatColour: 'leaf', top: 'stripes', topColour: 'leaf', weight: 0.4 }),
  usher: as('ginger', { top: 'vest', topColour: 'coral', bottom: 'trousers', bottomColour: 'ink', neck: 'bandana', neckColour: 'ink' }),
  lifter: as('choco', { weight: 1, hat: 'band', hatColour: 'coral', top: 'tee', topColour: 'sun', brows: 'bushy', hairColour: 'ink' }),
  runner: as('silver', { weight: -0.8, hat: 'band', hatColour: 'sky', top: 'tee', topColour: 'leaf', bottom: 'shorts', bottomColour: 'navy', shoes: 'boots', shoesColour: 'coral' }),
  reader: as('ginger', { glasses: 'round', neck: 'scarf', neckColour: 'plum', hair: 'tuft', hairColour: 'bark', top: 'hoodie', topColour: 'navy' }),
  barista: as('gold', { hair: 'bun', hairColour: 'bark', top: 'tee', topColour: 'bark', neck: 'bandana', neckColour: 'cream' }),
  tailor: as('blue', { glasses: 'round', beard: 'moustache', hairColour: 'ash', neck: 'scarf', neckColour: 'sun', top: 'vest', topColour: 'plum', bottom: 'trousers', bottomColour: 'navy' }),
  clerk: as('cream', { glasses: 'round', beard: 'goatee', hairColour: 'bark', brows: 'bushy', neck: 'bandana', neckColour: 'coral', top: 'vest', topColour: 'leaf', bottom: 'trousers', bottomColour: 'bark' }),
  buyer: as('pink', { hat: 'straw', cheeks: 'blush', neck: 'scarf', neckColour: 'sun', top: 'stripes', topColour: 'sky', bottom: 'shorts', bottomColour: 'navy' }),
  granny: as('silver', { glasses: 'round', hair: 'bun', hairColour: 'ash', neck: 'scarf', neckColour: 'rose', bottom: 'skirt', bottomColour: 'plum', weight: 0.6, brows: 'soft' }),
  mechanic: as('choco', { hat: 'cap', hatColour: 'navy', top: 'tee', topColour: 'navy', bottom: 'trousers', bottomColour: 'navy', shoes: 'boots', shoesColour: 'ink' }),
  pilot: as('gold', { glasses: 'shades', neck: 'scarf', neckColour: 'cream', top: 'hoodie', topColour: 'bark', bottom: 'trousers', bottomColour: 'bark', shoes: 'boots', shoesColour: 'bark', hat: 'cap', hatColour: 'bark' }),
  crier: as('cream', { hat: 'crown', hatColour: 'sun', top: 'vest', topColour: 'navy', neck: 'scarf', neckColour: 'coral', bottom: 'trousers', bottomColour: 'navy', beard: 'moustache', hairColour: 'bark' }),
  walkerby: as('pink', { hat: 'straw', neck: 'tag', bottom: 'shorts', bottomColour: 'sky' })
}

// A dog that sings to the moon, cut from a board: its paws stand at y, and it is about as high as `size`.
const howler = (k, x, y, z, size, colour = '1c2744') => k.within(x, y, z, 0, k => {
  for (const line of [
    [[-0.3, 0], [0.2, 0], [0.17, 0.42], [0.02, 0.62], [-0.16, 0.42], [-0.3, 0.16]], [[0.08, 0], [0.27, 0], [0.22, 0.44], [0.08, 0.44]], [[-0.06, 0.5], [0.17, 0.38], [0.21, 0.76], [0.03, 0.84]],
    [[0.03, 0.74], [0.18, 0.64], [0.44, 0.94], [0.4, 1.02], [0.12, 0.9]], [[-0.13, 0.78], [0.05, 0.7], [0.11, 0.86]], [[-0.26, 0], [-0.26, 0.12], [-0.52, 0.24], [-0.56, 0.18], [-0.42, 0.04]]
  ]) k.board(line, 0, 0.03, colour)
}, { size })

// ---- The houses ------------------------------------------------------------------------
// What differs from house to house: walls, holes, roof (`top`), light (`indoor`: 1 bright, less is
// dimmer), and `fill`, which puts everything inside. `out` adds what is on or before the house.
const S = { // furniture that several rooms want
  clock: (k, x, y, z) => k.drum(x, y, z, 0.17, 0.05, WHITE, { tip: 90, sides: 20 }).lathe(x, y, z + 0.005, [[0.165, 0], [0.19, 0], [0.19, 0.06], [0.165, 0.06]], DARK, { tip: 90, sides: 20 }).box(x, y, z + 0.056, 0.012, 0.11, 0.006, '3a2f35', { bevel: 0 }).box(x + 0.035, y - 0.006, z + 0.056, 0.08, 0.012, 0.006, '3a2f35', { bevel: 0 }),
  drip: (k, x, z) => { k.drum(x, 0, z, 0.13, 0.025, STEEL).bar([x, 0, z], [x, 1.05, z], 0.012, STEEL).bar([x - 0.1, 1.05, z], [x + 0.1, 1.05, z], 0.01, STEEL).box(x + 0.1, 0.84, z, 0.09, 0.18, 0.04, 'bfe3ee', { bevel: 0.016 }) },
  easel: (k, x, z, turn, text) => k.within(x, 0, z, turn, k => { for (const s of [-1, 1]) k.bar([s * 0.2, 0, 0.12], [s * 0.05, 1.0, -0.02], 0.013, OAK); k.bar([0, 0, -0.3], [0, 0.95, -0.03], 0.013, OAK).box(0, 0.34, 0.075, 0.46, 0.025, 0.06, OAK).box(0, 0.36, 0.05, 0.42, 0.5, 0.02, WHITE, { tip: -9 }); k.within(0, 0.61, 0.02, 0, k => k.sign(0, 0, 0.022, 0.38, 0.44, text, { draw: 'child' }), { tip: -9 }) }),
  speaker: (k, x, z, turn, y = 0) => k.within(x, y, z, turn, k => { k.box(0, 0, 0, 0.55, 1.15, 0.45, '26222c', { solid: true }); for (const [h, r] of [[0.32, 0.2], [0.78, 0.15], [1.02, 0.06]]) k.lathe(0, h, 0.22, [[r, 0], [r + 0.02, 0.02], [r * 0.9, 0.03], [r * 0.4, 0.01], [0, 0.025]], '4b4654', { tip: 90, sides: 18 }) }),
  piano: (k, x, z, turn, y = 0) => k.within(x, y, z, turn, k => { k.box(0, 0, -0.1, 1.2, 0.86, 0.36, 'grain 3a2430', { solid: true }).box(0, 0.42, 0.14, 1.2, 0.07, 0.28, 'grain 3a2430').box(0, 0.485, 0.17, 1.06, 0.02, 0.18, 'fbf8f0', { bevel: 0.004 }); for (let i = 0; i < 20; i++) if (![2, 6].includes(i % 7)) k.box(-0.5 + i * 0.053, 0.503, 0.13, 0.026, 0.014, 0.1, '221c26', { bevel: 0 }); for (const s of [-1, 1]) k.box(s * 0.55, 0, 0.23, 0.06, 0.42, 0.06, 'grain 3a2430'); k.box(0, 0.62, 0.09, 0.4, 0.22, 0.012, WHITE, { tip: -12 }) })
}
const BUILD = {
  school: {
    closed: 'grain 3f7a86', wall: 'plaster f2dca6', base: 'brick b5583f', inner: 'plaster f6ecd2', dado: 'planks b98a55', trim: 'fbf3e0', floor: 'planks c99a62', height: 2.9,
    front: [door(0, 1.7, 1.85, { pair: 'planks 3f7a86' }), pane(-4.1, 2.2, 0.62, 2.05), pane(4.1, 2.2, 0.62, 2.05)], left: [pane(3.6, 2.2), pane(-2.2, 2.8)], right: [pane(-3.2, 1.6), pane(2.4, 2.4)], back: [pane(4.2, 1.8)],
    beams: ['grid', 'fbf6ea'], drapes: 'cloth 6fa8b0',
    top(k, h) {
      gable(k, h.w, h.d, 3.0, 2.3, 'tiles b2503c', 'plaster f2dca6', 'fbf3e0', { across: true })
      k.solid(-0.75, -h.d / 2 - 0.75, 0.75, -h.d / 2 + 0.75, 4.4, 5.75).solid(-0.7, -h.d / 2 - 0.7, 0.7, -h.d / 2 + 0.7, 6.6, 7.2)
      // The bell rings on top.
      k.box(0, 4.4, -h.d / 2, 1.5, 1.3, 1.5, 'plaster fbf0d0').box(0, 5.65, -h.d / 2, 1.7, 0.1, 1.7, 'fbf3e0')
      for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.62, 5.7, -h.d / 2 + b * 0.62, 0.14, 0.9, 0.14, 'fbf3e0')
      k.lathe(0, 6.6, -h.d / 2, [[0, 0], [1.25, 0], [1.25, 0.08], [0, 1.2]], 'tiles b2503c', { sides: 4, turn: 45 })
      k.lathe(0, 5.95, -h.d / 2, [[0.33, 0], [0.3, 0.05], [0.2, 0.3], [0.12, 0.42], [0, 0.45]], 'metal e8b84a', { smooth: true }).ball(0, 5.96, -h.d / 2, 0.07, 'metal a8782a')
      k.within(0, 5.05, -h.d / 2 + 0.7, 0, k => S.clock(k, 0, 0, 0.05), { size: 1.6 })
    },
    out(k) {
      k.box(0, 2.18, 0.1, 4.2, 0.55, 0.09, 'planks 3f7a86').sign(0, 2.455, 0.15, 4.0, 0.45, 'SUNVALE SCHOOL', { as: 'chalk', paper: '#2f4c46', ink: '#fff3d0' })
      for (const s of [-1, 1]) flowers(k, s * 1.7, 0, 0.4, 1.1)
      // A hopscotch before the door.
      ;[[0, 1.1], [0, 1.65], [-0.28, 2.2], [0.28, 2.2], [0, 2.75]].forEach(([x, z], i) => k.box(x, -0.05, z, 0.5, 0.012, 0.5, HUES[i], { bevel: 0 }))
    },
    fill(k, h, inner, trim) {
      const d = 'planks b98a55'
      part(k, -6.26, -4.3, 6.26, -4.3, 2.9, [door(-3.4, 1.4, 1.75), door(4.5, 1.3, 1.75)], inner, trim, d)
      part(k, 2.7, -11.76, 2.7, -4.37, 2.9, [pane(-0.3, 1.6, 0.9, 1.9)], inner, trim, d)
      // The hall: lockers, a bench, a cabinet of cups, the news.
      for (let i = 0; i < 7; i++) k.box(-1.9 + i * 0.42, 0, -4.05, 0.4, 1.35, 0.3, ['4f8fa8', 'e0a13c', 'c7584a'][i % 3], { solid: true }).box(-1.76 + i * 0.42, 0.7, -3.88, 0.03, 0.1, 0.03, STEEL, { bevel: 0.006 })
      bench(k, -5.6, -2.1, 90); bench(k, 1.9, -0.55, 180); plant(k, 5.8, -0.7, 0); plant(k, -5.8, -0.7, 0)
      picture(k, -4.95, 1.45, -4.22, 1.2, 0.9, 'TODAY\n9 Sitting\n10 Fetching\n11 Letters\n12 Lunch!', { paper: '#fbf3dc', ink: '#5b4335', size: 0.14 })
      shelf(k, 3.0, -4.05, 0, { w: 1.1, h: 1.2, rows: 3, of: ['cups', 'books'] })
      strip(k, -3, -2.2); strip(k, 3, -2.2)
      // The classroom looks at the blackboard.
      k.box(-1.8, 0.72, -11.72, 4.3, 1.35, 0.06, DARK).sign(-1.8, 1.4, -11.68, 4.12, 1.2, 'board', { draw: 'board' }).box(-1.8, 0.7, -11.62, 4.3, 0.04, 0.16, DARK)
      k.box(-1.8, 0, -10.9, 5.6, 0.12, 1.5, 'planks a8743f', { solid: true })
      table(k, -3.6, -10.6, 0, { w: 1.3, d: 0.6, y: 0.12 }); k.solid(-4.25, -10.9, -2.95, -10.3, 0, 0.6)
      k.ware('Globe', -4.05, 0.6, -10.62, { turn: 30 }); k.ware('Apple', -3.15, 0.6, -10.5, { hue: 'd9483f' }); k.ware('Book', -3.62, 0.6, -10.72, { tip: 90, turn: 12, hue: 'c7584a' }); k.ware('Book', -3.62, 0.64, -10.72, { tip: 90, turn: -8, hue: '3f7fbf' }); k.ware('Pencil', -3.4, 0.6, -10.46, { tip: 90, turn: 70 }); mug(k, -3.86, 0.6, -10.42, 'e6b23a')
      for (const z of [-8.9, -7.3, -5.8]) for (const x of [-5.2, -3.4, -1.6, 0.2]) {
        table(k, x, z, 180, { w: 0.85, d: 0.5, h: 0.45, colour: PALE }); chair(k, x, z + 0.48, 180, { colour: STEEL.replace('metal', 'matt'), pad: '4f8fa8' })
        const i = x * 7 + z * 3 + 90 | 0; if (i % 3) k.ware('Book', x + 0.17, 0.45, z + 0.02, { tip: 90, turn: i * 9 % 30 - 15, hue: HUES[i % 8] }); else k.ware('Letter', x + 0.14, 0.45, z + 0.02, { tip: 90, turn: 8 })
        k.ware('Pencil', x - 0.12, 0.45, z + 0.03, { tip: 90, turn: i * 31 % 90 + 140, hue: HUES[i % 5] }); if (i % 4 === 1) k.ware('Apple', x - 0.28, 0.45, z - 0.12, { hue: i % 8 > 3 ? 'd9483f' : '9fc24a' })
      }
      for (const x of [-4, 0.6]) for (const z of [-6.2, -9.2]) strip(k, x, z)
      k.within(-6.2, 0, -8, 90, k => { picture(k, 0, 2.44, 0.0, 2.6, 0.28, 'A  B  C  D  E  F  G', { paper: '#fff6dc', ink: '#c7584a' }) })
      // The art room.
      S.easel(k, 3.8, -6.2, 30, 'bone'); S.easel(k, 5.4, -6.4, -20, 'sun'); S.easel(k, 4.6, -8.0, 0, 'cat')
      table(k, 5.3, -10.2, 0, { w: 1.4, d: 0.8, colour: PALE }); shelf(k, 3.55, -11.55, 0, { w: 1.3, h: 1.4, of: ['paints', 'boxes', 'books'] })
      for (let i = 0; i < 5; i++) { k.ware('Paint', 4.8 + i * 0.22, 0.48, -10.36, { hue: HUES[i] }); k.ware('Brush', 4.8 + i * 0.22, 0.48, -10.08, { tip: 90, turn: i * 17 - 30, hue: HUES[i] }) }
      S.piano(k, 5.9, -8.2, -90); stool(k, 5.35, -8.2, 0, { h: 0.3 }); strip(k, 4.6, -7); strip(k, 4.6, -10)
      k.dog(-1.4, -10.9, 0, { name: 'Miss Whiskers', look: LOOKS.teacher, doing: { loop: 'talk' }, lines: ['Two plus two is woof. Very good!', 'Homework for tomorrow: one long nap.', 'Pick a desk. Any desk. Sit is lesson one.'] }, 0.12)
      k.dog(-3.4, -6.80, 180, { name: 'Biscuit', look: LOOKS.pupil, doing: { sit: 1 }, lines: ['My homework ate me.', 'Psst. The highest mountain of all has real snow. You can slide on your belly!'] }, 0.28)
      k.dog(-1.6, -8.40, 180, { name: 'Peanut', look: LOOKS.pupil2, doing: { sit: 1, loop: 'look' }, lines: ['Is it break time yet?'] }, 0.28)
      k.ware(6, 0.2, 0.45 + 0.15, -5.8)
    }
  },
  diner: {
    closed: 'grain c8483f', wall: 'metal e9e4da', base: 'checks d9483f 4', inner: 'plaster fff0dc', dado: 'd9483f', trim: 'metal d5dbe0', floor: 'checks f7f3ea 2.5',
    front: [door(0, 1.5, 1.75, { leaf: 'd9483f' }), pane(-3.2, 2.6, 0.62, 1.95), pane(3.2, 2.6, 0.62, 1.95)], left: [pane(1.6, 3.2)], right: [pane(1.6, 3.2)], over: 'metal', corner: 'round', drapes: 'cloth d9483f', moulds: 'metal d5dbe0',
    top(k, h) {
      flatRoof(k, h.w, h.d, 2.9, 'd9483f', 'metal e8ecef', 0.3)
      k.solid(-0.95, -0.62, 0.95, -0.38, 3.2, 4.55)
      for (const y of [2.42, 2.55, 2.68]) k.box(0, y, 0.03, h.w + 0.06, 0.05, 0.05, y === 2.55 ? 'neon ff5a6a' : 'metal d5dbe0', { bevel: 0.01 })
      bone(k, 0, 4.35, -0.5, 1.9, 'neon ff7a8a 0'); for (const s of [-1, 1]) k.bar([s * 0.8, 3.2, -0.5], [s * 0.8, 4.2, -0.5], 0.05, STEEL)
    },
    out(k) { k.box(0, 3.12, 0.16, 4.6, 0.62, 0.08, '3a2a44').sign(0, 3.43, 0.21, 4.4, 0.52, 'Bone Appétit', { as: 'tube', font: 'diner', paper: '#3a2a44', ink: '#ffe36a', glow: true }); k.within(2.2, 0, 1.5, -20, k => board(k, 'TODAY\nbone soup\ncorn cakes\npup cup')) },
    fill(k) {
      counter(k, -0.6, -6.6, 0, { w: 6.6, h: 0.62, colour: 'd9483f', top: 'metal dfe4e8', till: 2.6 })
      for (const y of [0.2, 0.36]) k.box(-0.6, y, -6.33, 6.5, 0.04, 0.02, 'metal e8ecef')
      for (let i = 0; i < 6; i++) stool(k, -3.3 + i * 0.95, -5.9, 180, { h: 0.4 })
      for (const x of [-2.6, -0.6, 0.9]) plate(k, x, 0.62, -6.55, ['Bun', 'Donut', 'Fish'][abs(x) | 0]); mug(k, -2.2, 0.62, -6.5); mug(k, 0.2, 0.62, -6.5, 'd9483f')
      // Booths along the windows.
      for (const s of [-1, 1]) for (const z of [-1.0, -3.0]) { const x = s * 4.2; sofa(k, x, z + 0.62, 180, { w: 1.7, colour: 'cloth 3f9aa0', cushions: 'cloth 6fc4c0' }); if (z < -2) sofa(k, x, z - 0.72, 0, { w: 1.7, colour: 'cloth 3f9aa0', cushions: 'cloth 6fc4c0' }); table(k, x, z - 0.05, 0, { w: 1.4, d: 0.55, colour: 'metal d5dbe0' }); plate(k, x + 0.3, 0.48, z - 0.05, s > 0 ? 'Bun' : 'Donut', 'd9483f'); mug(k, x - 0.2, 0.48, z); k.ware('Bottle', x + 0.02, 0.48, z - 0.16, { hue: 'c7352a', size: 0.7 }); k.ware('Bottle', x + 0.1, 0.48, z - 0.18, { hue: 'e6b23a', size: 0.7 }); pendant(k, x, z - 0.05, { colour: 'd9483f', h: 0.9 }) }
      // The kitchen behind the counter.
      k.box(-2.6, 0, -9.45, 1.5, 0.56, 0.6, STEEL, { solid: true }).box(-2.6, 0.56, -9.45, 1.4, 0.03, 0.5, '3a3a40'); for (const x of [-2.95, -2.35]) k.ware('Pan', x, 0.59, -9.42, { turn: x * 90 })
      for (let i = 0; i < 3; i++) k.ware('Plate', -0.75, 0.56 + i * 0.0165, -9.42, { hue: 'd9483f' }); for (const [kind, x, z, hue] of [['Loaf', -0.4, -9.4], ['Tomato', -0.12, -9.36], ['Tomato', -0.02, -9.45], ['Carrot', 0.2, -9.4], ['Bowl', 1.5, -9.42, '3f9aa0'], ['Teapot', 2.0, -9.42, 'd9483f']]) k.ware(kind, x, 0.56, z, { hue, turn: x * 70, tip: kind === 'Carrot' ? 90 : 0 })
      k.box(-2.6, 1.7, -9.5, 1.7, 0.5, 0.5, STEEL).box(-2.6, 2.2, -9.6, 0.5, 0.7, 0.3, STEEL)
      counter(k, 0.6, -9.45, 0, { w: 3.6, d: 0.55, colour: 'f0ece0', top: 'metal dfe4e8' }); shelf(k, 1.6, -9.6, 0, { w: 2.2, h: 0.62, y: 1.2, rows: 2, of: ['tins', 'jars'], back: false, colour: STEEL })
      k.box(4.6, 0, -9.35, 0.8, 1.5, 0.7, 'f0ece0', { solid: true }).box(4.6, 0.95, -8.99, 0.76, 0.012, 0.02, '8a8f98').box(4.3, 1.05, -8.97, 0.035, 0.3, 0.035, STEEL)
      // A jukebox with lights inside.
      k.within(4.9, 0, -6.4, -90, k => { k.box(0, 0, 0, 0.75, 0.95, 0.42, 'grain a8452f', { solid: true }).drum(0, 0.95, -0.2, 0.375, 0.42, 'grain a8452f', { tip: 90, sides: 22 }); k.lathe(0, 0.95, 0.19, [[0.27, 0], [0.34, 0], [0.34, 0.04], [0.27, 0.04]], 'neon ffd23a 1', { tip: 90, sides: 22 }).box(0, 0.5, 0.21, 0.56, 0.34, 0.03, 'glow 9fe8ff').box(0, 0.14, 0.21, 0.5, 0.26, 0.03, 'metal e8c060'); for (const s of [-1, 1]) k.box(s * 0.33, 0.06, 0.2, 0.06, 0.88, 0.05, 'neon ff6a8a 2') })
      picture(k, 0.2, 2.05, -9.74, 3.2, 0.7, 'BURGERS 5   SOUP 3   CORN 2   HUGS 0', { paper: '#2f2a38', ink: '#ffe9b0', size: 0.2 })
      for (const x of [-3.6, -1.6, 0.4, 2.4]) pendant(k, x, -6.55, { colour: 'd9483f', h: 0.8 })
      k.dog(-1.5, -8.6, 0, { name: 'Chef Gravy', look: LOOKS.cook, doing: { loop: 'look' }, lines: ['The soup is bone. The salad is also bone.', 'Corn is on the counter. On the house!'] })
      k.dog(2.6, -4.9, -30, { name: 'Dolly', look: LOOKS.waiter, doing: { wave: 1 }, lines: ['Welcome to Bone Appétit! Sit wherever you like.', 'Careful, the stools spin. In my mind, anyway.'] })
      k.dog(-4.2, -2.44, 180, { name: 'Rusty', look: LOOKS.guest, doing: { sit: 1, loop: 'eat' }, lines: ['Mmf. Best corn in the vale.'] }, 0.3)
      k.ware(CORN, 1.5, 0.62 + 0.045, -6.5); k.ware(CORN, 1.9, 0.62 + 0.045, -6.6); k.song('jukebox', 4.9, -6.4)
    }
  },
  club: {
    closed: 'grain 5a4690', wall: 'plaster 4a3a6a', base: '2c2440', inner: 'paper 3a2f58 1', trim: '2c2440', moulds: '5a4690', ceiling: 'paper 241c3a 4', floor: 'slabs 3a3450', indoor: 0.4, height: 3.1, over: 'metal',
    front: [door(0, 1.7, 1.85), pane(-4, 1.6, 1.3, 1.9), pane(4, 1.6, 1.3, 1.9)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.2, 'plaster 4a3a6a', '2c2440', 0.6)
      k.solid(-4.8, -1.7, -3.8, -0.7, 3.9, 5.2)
      for (const [y, c] of [[2.35, 'ff4fa0'], [2.5, '5ad8ff']]) k.box(0, y, 0.06, h.w - 0.3, 0.045, 0.045, `neon ${c} ${y}`)
      k.lathe(-4.3, 3.9, -1.2, [[0, 0], [0.5, 0.18], [0.7, 0.7], [0.5, 1.2], [0, 1.4]], 'disco ffffff 6', { sides: 18, smooth: true })
    },
    out(k) {
      k.box(0, 2.62, 0.14, 5.4, 0.95, 0.12, '231b38').sign(0, 3.1, 0.21, 5.2, 0.85, 'CLUB HOWL', { as: 'lines', paper: '#231b38', ink: '#ff7ac8', glow: true })
      for (const s of [-1, 1]) { k.drum(s * 1.2, -0.05, 1.3, 0.12, 0.04, 'metal e8c060').bar([s * 1.2, 0, 1.3], [s * 1.2, 0.62, 1.3], 0.022, 'metal e8c060').ball(s * 1.2, 0.64, 1.3, 0.045, 'metal e8c060').bar([s * 1.2, 0.56, 1.3], [s * 1.2, 0.42, 0.75], 0.025, 'cloth b2304a').bar([s * 1.2, 0.42, 0.75], [s * 1.2, 0.56, 0.2], 0.025, 'cloth b2304a') }
      rug(k, 0, 1.2, 1.6, 2.4, 'cloth b2304a', 'cloth e8c060')
      k.dog(-1.75, 0.9, 10, { name: 'Tiny', look: LOOKS.bouncer, doing: { calm: true }, lines: ['...You are on the list. Everybody is on the list.', 'No biting on the dance floor.'] }, -0.05)
    },
    fill(k, h) {
      // The dance floor under the mirror ball, the booth above it.
      k.box(0.3, 0, -6.4, 5.2, 0.06, 5.2, 'metal 8a84a0').box(0.3, 0.02, -6.4, 5, 0.06, 5, 'disco ffffff 1', { bevel: 0 }).solid(-2.3, -9, 2.9, -3.8, 0, 0.08)
      k.bar([0.3, 2.35, -6.4], [0.3, 3.1, -6.4], 0.012, STEEL).lathe(0.3, 1.78, -6.4, [[0, 0], [0.13, 0.03], [0.24, 0.13], [0.29, 0.29], [0.24, 0.45], [0.13, 0.55], [0, 0.58]], 'disco ffffff 14', { sides: 20, smooth: true })
      k.box(0.3, 0, -11.2, 5.6, 0.3, 2.6, 'planks 2a2238', { solid: true }).box(0.3, 0.3, -10.4, 2.6, 0.62, 0.55, '1f1a2a', { solid: true }).box(0.3, 0.36, -10.11, 2.4, 0.5, 0.03, 'screen ffffff 1')
      for (const s of [-1, 1]) { k.drum(0.3 + s * 0.6, 0.92, -10.4, 0.21, 0.03, '15121c', { sides: 22 }).drum(0.3 + s * 0.6, 0.95, -10.4, 0.07, 0.008, 'ff7ac8', { sides: 14 }); S.speaker(k, 0.3 + s * 3.2, -10.6, 0, 0); S.speaker(k, 0.3 + s * 3.2, -10.6, 0, 1.15); k.box(0.3 + s * 2.62, 0.3, -9.95, 0.1, 0.05, 0.1, 'neon 5ad8ff 3') }
      k.box(0.3, 0.92, -10.4, 0.4, 0.05, 0.4, '3a3548'); for (let i = 0; i < 6; i++) k.box(0.17 + i % 3 * 0.12, 0.965, -10.48 + (i / 3 | 0) * 0.14, 0.05, 0.02, 0.05, `neon ${['ff5a6a', '6aff9a', 'ffe36a'][i % 3]} ${i}`, { bevel: 0 })
      for (let i = 0; i < 7; i++) k.box(-2.3 + i * 0.87, 1.15, -12.66, 0.2, 1.3, 0.05, `neon ${['ff4fa0', '5ad8ff', 'b06aff'][i % 3]} ${i * 0.7}`)
      // The bar.
      counter(k, -4.3, -5.6, 90, { w: 5, colour: '2a2238', top: 'glow b06aff', h: 0.62 }); for (let i = 0; i < 5; i++) stool(k, -3.55, -7.5 + i * 0.95, -90, { h: 0.42, pad: 'ff4fa0' })
      k.within(-5.66, 0, -5.6, 90, k => { shelf(k, 0, 0, 0, { w: 4.6, h: 1.7, y: 0.3, rows: 3, of: ['bottles'], colour: 'grain 2f2138' }); for (const y of [0.33, 0.87, 1.4]) k.box(0, y + 0.02, 0.13, 4.5, 0.02, 0.02, 'neon 5ad8ff 5') })
      for (const z of [-7.4, -6.9, -6.0, -5.4, -4.2, -3.6]) k.ware('Glass', -4.2 + 0.1 * sin(z * 9), 0.62, z, { hue: ['ff9ad0', '9fe8ff', 'ffe36a'][-z * 3 % 3 | 0] })
      // Corners to rest the ears.
      sofa(k, 5.4, -4.2, -90, { w: 1.9, colour: 'cloth 8a3a9a', cushions: 'cloth b05ac0' }); sofa(k, 5.4, -7.0, -90, { w: 1.9, colour: 'cloth 3a4a9a', cushions: 'cloth 5a70c8' }); sofa(k, 4.2, -0.75, 180, { w: 1.7, colour: 'cloth 8a3a9a', cushions: 'cloth b05ac0' })
      for (const z of [-4.2, -7.0]) { table(k, 4.5, z, 0, { round: true, w: 0.6, h: 0.36, colour: 'metal 6a6480' }); k.ware('Candle', 4.5, 0.36, z, { hue: 'ffb070' }); k.ware('Glass', 4.62, 0.36, z + 0.14, { hue: '9fe8ff' }); k.ware('Glass', 4.36, 0.36, z - 0.12, { hue: 'ff9ad0' }) }
      const songs = [['b06aff', -2.2, -3.4], ['5ad8ff', 2.8, -3.4], ['ff4fa0', -2.2, -9.2], ['6aff9a', 2.8, -9.2]]
      for (const [c, x, z] of songs) k.lathe(x, 2.62, z, [[0.05, 0.2], [0.14, 0], [0.1, 0], [0, 0.03]], '1f1a2a', { sides: 12 }).ball(x, 2.65, z, 0.08, `neon ${c} ${x}`, { sides: 10 })
      k.dog(0.3, -11.05, 0, { name: 'DJ Drool', look: LOOKS.dj, doing: { dance: 1 }, lines: ['AWOOOOO! Paws in the air!', 'This next one is called Squeaky Toy, extended mix.'] }, 0.3)
      k.dog(-0.9, -6.9, 40, { name: 'Zippy', look: LOOKS.raver, doing: { dance: 1 }, lines: ['I have been dancing since Tuesday!'] }, 0.08); k.dog(1.5, -7.5, -50, { name: 'Luna', look: LOOKS.raver2, doing: { dance: 1 }, lines: ['The floor lights up. THE FLOOR. LIGHTS UP.'] }, 0.08); k.dog(1.3, -4.9, 190, { name: 'Moose', look: LOOKS.raver3, doing: { dance: 1 }, lines: ['One, two, wag, wag.'] }, 0.08)
      k.dog(-5.05, -5.4, 90, { name: 'Shaker', look: LOOKS.bar, doing: { loop: 'look' }, lines: ['One Muddy Puddle, coming up. Shaken, then shaken off.'] })
      k.ware(LIGHTER, -4.25, 0.62 + 0.026, -4.8); k.song('club', 0.3, -10.4)
    }
  },
  cabaret: {
    closed: 'grain 5a2438', wall: 'plaster 8a2f48', base: 'grain 4a2030', inner: 'paper 7a2c44 1', dado: 'planks 4f2430', trim: 'metal e2b85a', ceiling: 'plaster 5a2438', beams: ['boxes', 'planks 4f2430'], drapes: 'cloth b2304a', floor: 'planks 7a4a35', indoor: 0.62, height: 3.1,
    front: [door(0, 1.7, 1.85, { pair: 'planks 5a2434' }), pane(-3.9, 1.5, 0.8, 2.0), pane(3.9, 1.5, 0.8, 2.0)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.2, 'plaster 8a2f48', 'metal e2b85a', 0.45)
      k.solid(-2.6, -0.3, 2.6, -0.05, 3.75, 4.75)
      k.within(0, 3.75, 0.05, 0, k => k.board([[-3, 0], [3, 0], [2.4, 0.9], [1.2, 1.25], [0, 1.6], [-1.2, 1.25], [-2.4, 0.9]], -0.35, -0.1, 'plaster 8a2f48'))
    },
    out(k) {
      k.box(0, 2.5, 0.45, 5.6, 0.85, 0.9, '4a1a2c').sign(0, 2.925, 0.91, 5.4, 0.72, 'The Velvet Paw', { as: 'stage', paper: '#4a1a2c', ink: '#ffe0a0', glow: true })
      for (let i = 0; i < 22; i++) for (const y of [2.5, 3.35]) k.ball(-2.73 + i * 0.26, y, 0.92, 0.035, `neon ffe9a0 ${i * 1.6}`, { sides: 7 })
      for (const s of [-1, 1]) k.within(s * 1.75, 1.12, 0, 0, k => picture(k, 0, 0, 0, 0.75, 1.05, s < 0 ? 'show' : 'stars', { draw: 'poster', frame: 'metal e2b85a' }))
    },
    fill(k) {
      // The stage, its curtains and its lights.
      k.box(0, 0, -11, 11.4, 0.45, 3.4, 'planks a8623a', { solid: true }).box(0, 0.05, -9.28, 11.4, 0.36, 0.05, 'cloth 5a2034')
      for (const s of [-1, 1]) {
        k.box(s * 4.6, 0, -8.95, 1.1, 0.15, 0.7, 'planks 7a4a35').box(s * 4.6, 0.15, -9.1, 1.1, 0.15, 0.4, 'planks 7a4a35').solid(s * 4.6 - 0.55, -9.3, s * 4.6 + 0.55, -8.6, 0, 0.45, 0, -0.45)
        for (let i = 0; i < 7; i++) k.drum(s * (3.55 + i * 0.32), 0.45, -9.75 - (i % 2) * 0.05, 0.17, 2.6, 'cloth b2304a', { top: 0.15, sides: 9, bevel: 0 })
      }
      for (let i = 0; i < 12; i++) k.ball(-3.15 + i * 0.573, 2.9, -9.6, 0.3, 'cloth b2304a', { tall: 1.1, sides: 10, flat: 0.5 })
      for (let i = 0; i < 26; i++) k.drum(-5.5 + i * 0.44, 0.45, -12.55, 0.23, 2.6, 'cloth 5f2f6a', { sides: 8, bevel: 0 })
      for (let i = 0; i < 13; i++) k.ball(-4.2 + i * 0.7, 0.47, -9.38, 0.06, `neon ffe9a0 ${i * 0.5}`, { sides: 8 })
      for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; k.within(0, 1.75, -12.25, 0, k => k.box(sin(a) * 1.35, cos(a) * 1.35 - 1.2, 0, 0.09, 1.1, 0.04, `neon ${['ff7ac8', 'ffe36a'][i % 2]} ${i}`, { roll: -a * 57 })) }
      // Round tables with candles.
      for (const [x, z] of [[-3.9, -7.2], [0, -7.4], [3.9, -7.2], [-2.1, -5.2], [2.1, -5.2], [-4.4, -3.4], [4.4, -3.4]]) {
        table(k, x, z, 0, { round: true, w: 0.95, cloth: 'cloth f2e6d2', colour: DARK }); k.ware('Candle', x, 0.485, z); k.ware('Glass', x + 0.2, 0.485, z + 0.12, { hue: 'f6d04a' }); k.ware('Glass', x - 0.22, 0.485, z + 0.08, { hue: 'c7352a' })
        for (const s of [-1, 1]) chair(k, x + s * 0.72, z + 0.25, 180 + s * -28, { colour: DARK, pad: 'cloth b2304a' })
      }
      counter(k, -4.3, -0.9, 0, { w: 2.2, colour: 'planks 5a2434', till: -0.5 }); S.piano(k, 4.4, -10.4, -60, 0.45); stool(k, 3.7, -10.05, 120, { h: 0.3, y: 0.45, pad: 'cloth b2304a' })
      for (const [x, z] of [[-3, -3], [3, -3], [0, -5.6]]) { k.lathe(x, 2.42, z, [[0.36, 0], [0.4, 0.04], [0.05, 0.16], [0, 0.4]], 'metal e2b85a', { sides: 14 }); for (let i = 0; i < 6; i++) k.ball(x + 0.38 * sin(i * 1.047), 2.53, z + 0.38 * cos(i * 1.047), 0.05, 'glow ffe6b0', { tall: 1.4, sides: 8 }) }
      const show = { doing: { dance: 1 }, lines: ['The show must go on. And on. And on!'] }
      k.dog(-1.3, -10.8, 0, { name: 'Coco', look: LOOKS.star, ...show }, 0.45); k.dog(0, -10.4, 0, { name: 'Pepper', look: LOOKS.star2, ...show, lines: ['Five, six, seven, WAG!'] }, 0.45); k.dog(1.3, -10.8, 0, { name: 'Bijou', look: { ...LOOKS.star, coat: 'pink', topColour: 'plum', bottomColour: 'plum' }, ...show, lines: ['We rehearsed for three naps.'] }, 0.45)
      k.dog(3.7, -10.05, 120, { name: 'Keys', look: LOOKS.pianist, doing: { sit: 1, dance: 0.4 }, lines: ['Requests? I know one song. This one.'] }, 0.76)
      k.dog(-4.3, -1.6, 0, { name: 'Madame Fluff', look: LOOKS.usher, doing: { loop: 'talk' }, lines: ['Good evening! Any table you like, darling.', 'You may dance on the stage. Everyone does.'] })
      k.dog(0.72, -7.15, 152, { name: 'Baron', look: LOOKS.bar, doing: { sit: 1 }, lines: ['Shh. This is the good part.'] }, 0.28)
      k.song('cabaret', 3.5, -10.4)
    }
  },
  // Where the whole valley talks: rows of seats below, a stage nobody walks onto, see stage.js. It stands in the lake with its back.
  townhall: {
    closed: 'grain 34466e', wall: 'plaster ecd9b4', base: 'slabs b0a898', inner: 'paper 3c5080 1', dado: 'planks 8a5a38', trim: 'fbf0d8', ceiling: 'plaster 2c3a5e', beams: ['boxes', 'planks 7a4e30'], drapes: 'cloth d99a3a', floor: 'planks b5834f', indoor: 0.7, height: 3.6,
    front: [door(0, 2.0, 1.95, { pair: 'planks 34466e' }), pane(-4.4, 1.7, 0.7, 2.1), pane(4.4, 1.7, 0.7, 2.1)],
    top(k, h) {
      gable(k, h.w, h.d, 3.7, 2.7, 'tiles 3f5284', 'plaster ecd9b4', 'fbf0d8', { over: 0.5, attic: 'back' })
      k.lathe(0, 4.95, 0.02, [[0.95, 0], [0.95, 0.06], [0.86, 0.09], [0, 0.09]], GOLD, { tip: 90, sides: 36 }).lathe(0, 4.95, 0.1, [[0.84, 0], [0.8, 0.02], [0, 0.03]], 'glow fff0b8', { tip: 90, sides: 36 }); howler(k, -0.05, 4.38, 0.15, 1.05)
    },
    out(k, h) {
      // Below the water line it stands on stone.
      k.box(0, -3.4, -h.d / 2, h.w + 0.4, 3.3, h.d + 0.4, 'slabs b0a898', { solid: true })
      k.box(0, 2.62, 0.1, 6.6, 0.86, 0.14, 'planks 2b3a5c').sign(0, 3.05, 0.175, 6.3, 0.7, 'TOWN HOWL', { as: 'brass', font: 'slab', paper: '#2b3a5c', ink: '#ffe2a0', glow: true })
      k.box(0, 2.28, 0.62, 3.6, 0.14, 1.3, 'fbf0d8').box(0, 2.42, 0.62, 3.75, 0.06, 1.42, GOLD).solid(-1.85, 0, 1.85, 1.3, 2.28, 2.48)
      for (const s of [-1, 1]) { column(k, s * 1.55, -0.05, 1.05, 2.33, 0.12, 'plaster fbf0d8', GOLD).solid(s * 1.55 - 0.14, 0.91, s * 1.55 + 0.14, 1.19, 0, 2.28); lantern(k, s * 1.35, 1.5, 0) }
      k.within(3.0, 0, 1.3, -14, k => board(k, 'ON STAGE\nTONIGHT:\nyou?'))
    },
    fill(k, h, inner, trim) {
      const curtain = k.spot(-6.0, 0, -11.55), seats = 'cloth d99a3a', sofa = 'cloth c7584a', wood = 'planks 7a4e30', blue = 'cloth 2f4478'
      // The stage: six armchairs in a bow, a microphone for each, and the moon.
      k.box(0, 0, -13.88, 10.5, 0.5, 3.72, 'planks a8703f', { solid: true }).box(0, 0.06, -12.0, 10.5, 0.36, 0.05, wood).box(0, 0.44, -11.99, 10.5, 0.06, 0.1, GOLD)
      for (let i = 0; i < 30; i++) k.drum(-5.1 + i * 0.352, 0.5, -15.6, 0.19, 3.1, blue, { sides: 8, bevel: 0 })
      k.lathe(0, 2.35, -15.36, [[1.12, 0], [1.12, 0.05], [1.04, 0.07], [0, 0.07]], GOLD, { tip: 90, sides: 40 }).lathe(0, 2.35, -15.28, [[1.03, 0], [1, 0.02], [0, 0.03]], 'glow fff0b8', { tip: 90, sides: 40 }); howler(k, -0.06, 1.62, -15.23, 1.3)
      for (const [x, y] of [[-3.9, 2.9], [-3.1, 2.2], [-2.2, 3.05], [-1.7, 1.75], [1.8, 2.95], [2.5, 2.1], [3.3, 2.85], [4.2, 2.3]]) k.ball(x, y, -15.38, 0.045, `neon ffe9b0 ${(x * 3 + 20).toFixed(1)}`, { sides: 8 })
      for (const [i, x] of [-3.75, -2.25, -0.75, 0.75, 2.25, 3.75].entries()) k.within(x, 0.5, -14.35 + x * x * 0.035, x * -5, k => {
        k.box(0, 0.05, 0, 0.74, 0.19, 0.6, sofa, { bevel: 0.05 }).box(0, 0.16, -0.27, 0.78, 0.62, 0.16, sofa, { bevel: 0.07, tip: -6 }).box(0, 0.22, 0.04, 0.5, 0.07, 0.46, 'cloth e0826f', { bevel: 0.03 }).solid(-0.38, -0.34, 0.38, 0.3, 0, 0.28)
        for (const s of [-1, 1]) k.box(s * 0.35, 0.08, 0.02, 0.13, 0.36, 0.58, sofa, { bevel: 0.05 }).box(s * 0.28, 0, 0.2, 0.05, 0.06, 0.05, DARK).box(s * 0.28, 0, -0.2, 0.05, 0.06, 0.05, DARK)
        k.seat(0, 0.29, 0.03, 0, { panel: i, from: curtain })
        k.lathe(0.3, 0, 0.62, [[0, 0], [0.13, 0], [0.13, 0.015], [0.02, 0.03]], INK, { sides: 14 }).bar([0.3, 0.02, 0.62], [0.3, 0.74, 0.62], 0.009, STEEL, 6).bar([0.3, 0.74, 0.62], [0.13, 0.8, 0.46], 0.008, STEEL, 6).ball(0.1, 0.81, 0.44, 0.036, INK, { sides: 9 })
      })
      for (const x of [-3, 0, 3]) { table(k, x, -13.62 + abs(x) * 0.05, 0, { round: true, w: 0.42, h: 0.34, colour: DARK, y: 0.5 }) }
      for (let i = 0; i < 15; i++) k.ball(-4.9 + i * 0.7, 0.52, -12.13, 0.05, 'glow ffe6b0', { sides: 8 })
      // Its frame reaches from wall to wall. The way up is behind the curtain on the left, and over the edge there is none.
      for (const s of [-1, 1]) {
        part(k, s < 0 ? -6.76 : 5.25, -12, s < 0 ? -5.25 : 6.76, -12, 3.6, [door(0, 1.0, 1.9)], inner, trim, 'planks 8a5a38')
        for (let i = 0; i < 4; i++) k.drum(s * 6.005 - 0.38 + i * 0.253, 0, -12.02 - (i % 2) * 0.04, 0.14, 1.86, blue, { sides: 9, bevel: 0 })
        k.solid(s * 6.005 - 0.5, -12.1, s * 6.005 + 0.5, -11.98, 0, 1.9)
        for (let i = 0; i < 5; i++) k.drum(s * (4.98 - i * 0.27), 0.5, -12.42 - (i % 2) * 0.05, 0.15, 3.1, blue, { top: 0.13, sides: 9, bevel: 0 })
      }
      k.box(0, 3.1, -12.2, 10.5, 0.5, 0.1, wood).box(0, 3.08, -12.15, 10.5, 0.05, 0.16, GOLD); paw(k, 0, 3.33, -12.13, 0.36, GOLD)
      k.solid(-5.25, -12.06, 5.25, -11.96, 0.5, 3.6)
      for (const x of [-3, -1, 1, 3]) k.within(x, 3.3, -11.2, 0, k => k.drum(0, -0.1, 0, 0.11, 0.26, INK, { sides: 12 }).drum(0, -0.115, 0, 0.09, 0.02, 'glow fff0cc', { sides: 12 }), { tip: 38 })
      k.use('Go on stage', 'stage', -6.0, 0, -11.55, 1.0)
      k.within(-6.0, 2.2, -11.9, 0, k => k.box(0, -0.13, 0.0, 0.98, 0.26, 0.05, INK).sign(0, 0, 0.03, 0.9, 0.2, 'STAGE', { as: 'lamp', paper: '#c7584a', ink: '#fff3d0', glow: true }))
      // Four rows, each a step higher than the one before it, and steps in the middle.
      for (let r = 0; r < 4; r++) {
        const y = r * 0.16, z = -9.95 + r * 1.25
        if (r) k.box(0, 0, z, 10.1, y, 1.25, 'planks 9a6a40', { bevel: 0.01, solid: true })
        k.box(0, y, z, 1.3, 0.012, 1.25, 'cloth b8483a', FLAT)
        for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.within(s * (1.12 + i * 0.86), y, z, 180, k => {
          k.box(0, 0.06, 0, 0.6, 0.2, 0.48, seats, { bevel: 0.04 }).box(0, 0.16, -0.24, 0.6, 0.54, 0.1, seats, { bevel: 0.045 }).box(0, 0.12, -0.3, 0.52, 0.5, 0.03, wood)
          for (const a of [-1, 1]) k.box(a * 0.36, 0, 0, 0.06, 0.4, 0.46, wood).box(a * 0.36, 0.4, 0.01, 0.1, 0.035, 0.5, DARK)
          k.solid(-0.3, -0.32, 0.3, 0.22, 0, 0.26).seat(0, 0.27, 0.02)
        })
      }
      for (const [z, y] of [[-5.35, 0.32], [-4.9, 0.16]]) k.box(0, 0, z, 1.5, y, 0.45, 'planks 9a6a40', { solid: true, bevel: 0.01 }).box(0, y, z, 1.3, 0.012, 0.45, 'cloth b8483a', FLAT)
      for (const s of [-1, 1]) k.box(s * 2.95, 0, -5.52, 4.2, 0.94, 0.1, wood, { solid: true }).box(s * 2.95, 0.94, -5.52, 4.3, 0.05, 0.16, GOLD)
      k.box(0, 0, -10.95, 1.3, 0.012, 0.75, 'cloth b8483a', FLAT).box(0, 0, -2.45, 1.3, 0.012, 4.4, 'cloth b8483a', FLAT)
      // The way in: who greets, what is on, and something to drink before it begins.
      counter(k, -4.5, -2.6, 0, { w: 2.2, colour: 'planks 34466e', top: 'grain e8c890' }); k.dog(-4.5, -3.3, 0, { name: 'Herald', look: LOOKS.crier, doing: { wave: 1 }, lines: ['Welcome to the Town Howl! Sit down and you hear everybody.', 'Something to say? Take a seat and raise your paw. The host calls you.', 'Want to host? The curtain on the left of the stage. If nobody is up there, it is yours.'] })
      k.ware('Book', -3.75, 0.56, -2.55, { tip: 90, hue: 'c7584a' })
      table(k, 4.9, -2.7, 0, { w: 1.7, d: 0.6, cloth: 'cloth f2e6d2', colour: DARK }); for (const [i, x] of [4.3, 4.55, 4.8].entries()) mug(k, x, 0.5, -2.6 - i % 2 * 0.12, ['34466e', 'c7584a', 'd99a3a'][i]); for (const x of [5.2, 5.5]) plate(k, x, 0.5, -2.68)
      bench(k, 6.35, -1.2, -90); plant(k, -6.3, -0.7, 0, { h: 1.1 }); plant(k, -6.35, -4.9, 0, { h: 1.1 }); plant(k, 6.35, -4.9, 0, { h: 1.1 })
      for (const s of [-1, 1]) pendant(k, s * 3.4, -2.6, { from: 3.5, h: 0.8, colour: GOLD, r: 0.24 })
    }
  },
  fire: {
    closed: 'grain f0e4cc', wall: 'brick b8462f', base: 'slabs b9b0a0', inner: 'plaster f0e4d0', trim: 'fbf3e0', floor: 'slabs a8a29a', height: 2.9, over: 'brick',
    front: [door(-1.1, 4.0, 2.35), pane(3.2, 1.3, 0.62, 1.9)], right: [pane(0, 1.6)], left: [pane(-1.5, 1.6)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.0, 'brick b8462f', 'fbf3e0', 0.45)
      k.solid(2.25, -8.35, 4.15, -6.45, 3.1, 5.82).solid(2.7, -7.9, 3.7, -6.9, 5.82, 6.4)
      // The tower the hoses hang in, with the siren on top.
      k.box(3.2, 3.1, -7.4, 1.9, 2.6, 1.9, 'brick b8462f').box(3.2, 5.7, -7.4, 2.15, 0.12, 2.15, 'fbf3e0').lathe(3.2, 5.8, -7.4, [[0, 0], [1.6, 0], [0, 1.1]], 'tiles 5a6a78', { sides: 4, turn: 45 }).drum(3.2, 6.85, -7.4, 0.1, 0.25, 'neon ff4030 0')
      for (const s of [-1, 1]) k.box(3.2 + s * 0.4, 4.6, -6.44, 0.35, 0.7, 0.05, 'glass 5b6f86')
    },
    out(k) { k.box(-1.1, 2.5, 0.08, 4.4, 0.42, 0.07, 'c7352a').sign(-1.1, 2.71, 0.12, 4.2, 0.36, 'FIRE STATION', { as: 'steel', paper: '#c7352a', ink: '#fff3d0' }).drum(-3.6, 2.2, 0.12, 0.1, 0.12, 'neon ff4030 1').drum(1.4, 2.2, 0.12, 0.1, 0.12, 'neon ff4030 3'); k.drum(2.2, -0.05, 1.3, 0.13, 0.5, 'd9382c', { solid: true }).ball(2.2, 0.47, 1.3, 0.13, 'd9382c').bar([2.0, 0.3, 1.3], [2.4, 0.3, 1.3], 0.055, 'metal e8c060') },
    fill(k) {
      k.within(-1.1, 0, -3.7, 0, engine)
      // Up the stairs to the beds; down again by the pole.
      k.box(0.4, 1.42, -7.6, 7.6, 0.1, 2.2, 'planks b98a55').solid(-3.4, -8.7, 4.2, -6.5, 1.42, 1.52)
      for (let i = 0; i < 9; i++) k.box(-3.85, i * 0.168, -4.35 - i * 0.27, 0.85, 0.168, 0.3, 'planks b98a55'); k.solid(-4.26, -6.7, -3.42, -4.2, 0, 1.52, 0, -1.52).solid(-4.26, -8.7, -3.4, -6.7, 1.42, 1.52).box(-3.83, 1.42, -7.7, 0.88, 0.1, 2.0, 'planks b98a55')
      for (const x of [-2.6, -1.2, 0.2]) k.bar([x, 1.5, -6.55], [x, 1.95, -6.55], 0.018, OAK); k.bar([-3.3, 1.95, -6.55], [0.9, 1.95, -6.55], 0.022, OAK).solid(-3.3, -6.6, 0.9, -6.5, 1.5, 1.95)
      k.bar([1.5, 0, -6.2], [1.5, 2.85, -6.2], 0.035, 'metal e8c060')
      bed(k, 0.1, -7.75, 0, { y: 1.52, quilt: 'cloth c7352a' }); bed(k, 3.6, -7.75, 0, { y: 1.52, quilt: 'cloth c7352a' })
      for (let i = 0; i < 4; i++) k.box(4.1, 1.05, -1.5 - i * 0.55, 0.06, 0.05, 0.3, OAK).box(4.0, 1.09, -1.5 - i * 0.55, 0.26, 0.025, 0.3, OAK).box(4.05, 0.5, -1.5 - i * 0.55, 0.12, 0.5, 0.3, 'cloth e6b23a', { bevel: 0.04 }).ware('Helmet', 4.0, 1.115, -1.5 - i * 0.55, { turn: -90, hue: 'd9382c' })
      table(k, 2.2, -7.6, 0, { w: 1.1 }); mug(k, 1.85, 0.48, -7.5, 'd9382c'); k.ware('Donut', 2.42, 0.48, -7.7, { hue: 'f3a0b8' }); k.ware('Donut', 2.56, 0.48, -7.62, { hue: '6b3f24' }); chair(k, 2.2, -7.0, 180); picture(k, 2.2, 1.0, -8.74, 1.1, 0.6, 'KEEP CALM\nDIG A HOLE', { paper: '#c7352a', ink: '#fff3d0' })
      strip(k, -1, -3, 1.4); strip(k, -1, -5.4, 1.4)
      k.dog(2.6, -2.6, -40, { name: 'Captain Ash', look: LOOKS.fire, doing: { loop: 'talk' }, lines: ['No fires today. Yesterday: also no fires.', 'The radio still works. Press F to talk.', 'Upstairs are the beds. Down is by the pole!'] })
      k.ware(RADIO, 2.0, 0.48 + 0.032, -7.5)
    }
  },
  hospital: {
    closed: 'grain 7fb5b0', wall: 'plaster f4f3ec', base: 'slabs a8c4c8', inner: 'plaster eef4f0', dado: '9fcfc8', trim: 'ffffff', floor: 'checks dfeeea 2', height: 2.9, beams: ['grid', 'ffffff'], drapes: 'cloth 9fcfc8',
    front: [door(0, 1.8, 1.85), pane(-4.5, 2.4), pane(4.5, 2.4)], left: [pane(-3.2, 2.4), pane(1.6, 2.2)], right: [pane(-2.2, 2.4), pane(3.2, 2.4)], back: [pane(-4.4, 2), pane(4.4, 2)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.0, 'plaster f4f3ec', '9fcfc8', 0.4)
      k.solid(-1.9, -2.7, 1.9, -0.3, 3.1, 4.9)
      k.box(0, 3.1, -1.5, 3.6, 1.7, 2.2, 'plaster f4f3ec').box(0, 4.8, -1.5, 3.8, 0.1, 2.4, '9fcfc8').box(0, 3.74, -0.37, 0.3, 0.94, 0.08, 'glow e8483f').box(0, 4.06, -0.37, 0.94, 0.3, 0.08, 'glow e8483f')
    },
    out(k) { k.box(0, 2.1, 0.55, 3.4, 0.14, 1.2, '9fcfc8').box(0, 2.24, 1.1, 3.3, 0.5, 0.08, '9fcfc8').sign(0, 2.49, 1.145, 3.2, 0.42, 'VALE HOSPITAL', { as: 'enamel', font: 'round', paper: '#f4f3ec', ink: '#3f8a88' }); for (const s of [-1, 1]) k.bar([s * 1.5, -0.05, 1.0], [s * 1.5, 2.1, 1.0], 0.045, 'ffffff').solid(s * 1.5 - 0.05, 0.95, s * 1.5 + 0.05, 1.05, 0, 2.1); bench(k, 3.3, 0.7, 0); plant(k, -2.4, 0.6, 0) },
    fill(k, h, inner, trim) {
      const d = '9fcfc8'
      part(k, -7.26, -5, 7.26, -5, 2.9, [door(-3.6, 1.5, 1.8), door(3.6, 1.5, 1.8)], inner, trim, d); part(k, 0.6, -12.76, 0.6, -5.07, 2.9, [], inner, trim, d)
      counter(k, 0, -3.9, 0, { w: 3, colour: '5fb0a8', top: 'ffffff', till: 0.9 }); k.ware('Vase', -1.2, 0.56, -3.85, { hue: HUES[3] }); k.ware('Flowers', -1.2, 0.61, -3.85); k.ware('Letter', -0.5, 0.56, -3.85, { tip: 90, turn: 10 }); k.ware('Pencil', -0.32, 0.56, -3.85, { tip: 90, turn: 40, hue: '3f7fbf' }); k.ware('Jar', 0.35, 0.56, -3.95, { hue: 'd8708f' }); k.sign(0, 1.9, -4.9, 2.2, 0.42, 'RECEPTION', { as: 'enamel', font: 'round', paper: '#eef4f0', ink: '#3f8a88' })
      for (const x of [-6.6, -5.9, -5.2]) chair(k, x, -0.6, 180, { colour: STEEL, pad: '5fb0a8' }); for (const z of [-1.7, -2.5, -3.3]) chair(k, 6.8, z, -90, { colour: STEEL, pad: 'e0a13c' }); plant(k, 6.7, -0.7, 0, { h: 0.9 }); plant(k, -6.8, -4.4, 0)
      picture(k, -5.7, 1.55, -4.92, 1.0, 0.8, 'eyes', { draw: 'eyes' }); picture(k, 5.6, 1.5, -4.92, 1.1, 0.7, 'HAVE YOU BEEN\nA GOOD DOG?', { paper: '#ffe9b0', ink: '#7a4a35' })
      // The ward.
      for (const [x, z, t] of [[-6.4, -6.6, 90], [-6.4, -8.6, 90], [-6.4, -10.6, 90], [-0.3, -8.6, -90], [-0.3, -10.6, -90]]) { bed(k, x, z, t, { clinic: true, quilt: 'cloth 8fc9d8' }); S.drip(k, x + (t > 0 ? 0.55 : -0.55) * -0.6, z + 0.62); k.box(x + (t > 0 ? -0.42 : 0.42), 0, z - 0.68, 0.3, 0.42, 0.3, WHITE, { solid: true }); k.ware(['Flowers', 'Glass', 'Orange', 'Teddy'][-z * 2 % 4 | 0], x + (t > 0 ? -0.42 : 0.42), 0.42, z - 0.68, { turn: t, hue: '9fe8ff' }) }
      for (const z of [-7.6, -9.6]) { k.bar([-7.1, 1.75, z], [-5.4, 1.75, z], 0.012, STEEL); for (let i = 0; i < 7; i++) k.drum(-6.95 + i * 0.12, 0.35, z, 0.07, 1.4, 'cloth cfe8e4', { sides: 7, bevel: 0 }) }
      for (const z of [-7, -10.5]) strip(k, -3.4, z, 1.4)
      // The room for operations and pictures of bones.
      k.box(4, 0, -8.8, 0.35, 0.42, 0.6, STEEL).box(4, 0.4, -8.8, 0.75, 0.1, 1.5, 'cloth 5fb0a8', { bevel: 0.03 }).solid(3.62, -9.55, 4.38, -8.05, 0, 0.5)
      k.bar([4, 2.85, -8.8], [4, 2.2, -8.8], 0.03, STEEL).lathe(4, 2.0, -8.8, [[0.42, 0], [0.45, 0.03], [0.2, 0.18], [0, 0.22]], 'ffffff', { sides: 20 }).drum(4, 1.995, -8.8, 0.38, 0.02, 'glow fbffff', { sides: 20 })
      k.box(4, 0.85, -12.72, 2.6, 1.1, 0.06, STEEL).sign(4, 1.4, -12.68, 2.4, 0.95, 'xray', { draw: 'xray', glow: true }); shelf(k, 6.9, -7.2, -90, { w: 1.7, h: 1.4, of: ['bottles', 'boxes', 'jars'], colour: 'ffffff' })
      k.box(5.5, 0, -9.3, 0.4, 0.5, 0.3, STEEL, { solid: true }).box(5.5, 0.52, -9.3, 0.34, 0.26, 0.1, '3a4048').box(5.5, 0.56, -9.24, 0.28, 0.17, 0.01, 'screen 7affa8 2'); S.drip(k, 3.3, -9.4); strip(k, 4, -6.4)
      k.dog(0, -4.45, 0, { name: 'Nurse Poppy', look: LOOKS.nurse, doing: { loop: 'look' }, lines: ['Name? Paw number? Reason for the cone?', 'The ward is on the left, the doctor on the right.'] })
      k.dog(4.9, -8.4, -100, { name: 'Dr. Bones', look: LOOKS.doctor, doing: { loop: 'talk' }, lines: ['You are perfectly healthy. Here, have a treat.', 'I went to school for seven years. That is forty-nine!'] })
      k.dog(-6.45, -8.35, 90, { name: 'Oskar', look: LOOKS.patient, doing: { sit: 1 }, lines: ['I flew the plane. The plane stopped. I did not.'] }, 0.36)
      k.dog(6.8, -2.5, -90, { name: 'Waffles', look: LOOKS.guest, doing: { sit: 1, loop: 'look' }, lines: ['I sneezed. Twice. Better safe than sorry.'] }, 0.28)
    }
  },
  grocer: {
    closed: 'grain e8dcc0', wall: 'planks 7fae7a', base: 'slabs b9b0a0', inner: 'plaster fbf0d6', trim: 'fbf3e0', floor: 'planks d2a870', over: 'wood', beams: ['beams', 'planks b98a55'],
    front: [door(0, 1.5, 1.75, { leaf: 'planks 3f7a4a' }), pane(-3, 2.4, 0.62, 1.95, { awning: ['cloth e8f0dc', 'cloth 4f9a57'] }), pane(3, 2.4, 0.62, 1.95, { awning: ['cloth e8f0dc', 'cloth 4f9a57'] })], left: [pane(2.6, 1.6)], right: [pane(2.6, 1.6)],
    top(k, h) { gable(k, h.w, h.d, 2.9, 2.0, 'tiles 6a7f5a', 'planks 7fae7a', 'fbf3e0') },
    out(k) {
      k.box(0, 2.95, 0.06, 4.4, 0.6, 0.08, 'planks 3f6a4a').sign(0, 3.25, 0.11, 4.2, 0.5, 'Fetch & Carry', { as: 'brush', paper: '#3f6a4a', ink: '#fff0c0' })
      for (const [x, c] of [[-3.6, 'Orange'], [-2.6, 'Apple'], [2.6, 'Pear'], [3.6, 'Lemon']]) k.within(x, -0.05, 0.75, 0, k => { k.box(0, 0.12, 0, 0.85, 0.24, 0.55, 'planks b98a55', { tip: 14 }).solid(-0.42, -0.28, 0.42, 0.28, 0, 0.36).box(0, 0, -0.1, 0.7, 0.14, 0.3, 'planks 8a5a3a'); for (let i = 0; i < 21; i++) k.ware(c, -0.33 + i % 7 * 0.11, 0.352 - (i / 7 | 0) * 0.04, -0.14 + (i / 7 | 0) * 0.16, { turn: i * 77 }) })
    },
    fill(k) {
      for (const [x, of] of [[-2.7, ['tins', 'boxes', 'jars']], [-0.3, ['loaves', 'fruit', 'cakes']], [2.1, ['bottles', 'tins', 'toys']]]) for (const s of [-1, 1]) shelf(k, x + s * 0.14, -5.6, s * 90, { w: 3.4, h: 1.25, rows: 3, of, colour: PALE })
      for (const [x, of] of [[-3.3, ['boxes']], [-1.1, ['tins', 'bottles']], [1.1, ['jars', 'loaves']]]) shelf(k, x, -9.6, 0, { w: 2.1, h: 1.5, rows: 4, of, colour: PALE })
      counter(k, 3.6, -2.4, -90, { w: 2.2, colour: 'planks 4f9a57', till: -0.5 }); k.box(3.6, 0.57, -2.1, 0.3, 0.03, 0.4, STEEL).drum(3.6, 0.6, -2.1, 0.13, 0.04, STEEL); k.ware('Pear', 3.6, 0.64, -2.1)
      freezer(k, 4.2, -8.3, 0, { fill: k => { for (let i = 0; i < 10; i++) { const x = -0.2 + i % 2 * 0.4, z = -0.42 + (i / 2 | 0) * 0.33; i % 3 ? k.ware('Packet', x, 0.03, z, { tip: 90, turn: 90 + 9 * (i % 3 - 1), hue: HUES[i % 8] }) : k.ware('Fish', x, 0.03, z, { tip: 90, turn: i * 20 }) } } })
      k.within(-4.2, 0, -2, 0, k => { k.box(0, 0, 0, 0.8, 0.3, 1.6, 'planks b98a55', { solid: true }); for (const s of [-1, 1]) k.box(s * 0.385, 0.3, 0, 0.03, 0.06, 1.6, 'planks 8a5a3a').box(0, 0.3, s * 0.785, 0.8, 0.06, 0.03, 'planks 8a5a3a'); for (const z of [-0.27, 0.27]) k.box(0, 0.3, z, 0.76, 0.05, 0.025, 'planks 8a5a3a'); for (let i = 0; i < 75; i++) { const a = i / 25 | 0, b = i % 25; k.ware(['Banana', 'Tomato', 'Carrot'][a], -0.29 + b % 5 * 0.145, 0.3, -0.7 + a * 0.54 + (b / 5 | 0) * 0.095, { tip: a === 1 ? 0 : 90, turn: a === 1 ? b * 50 : 90, hue: a === 1 ? 'd9483f' : undefined }) } })
      trolley(k, -1.4, -2, 0, { of: [['Loaf', 0.03, -0.1, { turn: 70 }], ['Carton', -0.08, 0.12, { turn: 20, hue: '3f7fbf' }], ['Apple', 0.07, 0.1], ['Orange', 0.02, 0.16]] })
      for (const x of [-2.5, 2]) for (const z of [-2, -7.6]) pendant(k, x, z, { colour: '4f9a57' })
      k.sign(0, 2.3, -9.74, 3.2, 0.42, 'EAT YOUR GREENS (or don\'t)', { paper: '#fbf0d6', ink: '#4f7a4a' })
      k.dog(4.25, -2.4, -90, { name: 'Clover', look: LOOKS.grocer, doing: { wave: 1 }, lines: ['Fresh corn! Take one, take two. We grow it by the trail.', 'Binoculars came in this morning. Try them on the mountain.'] })
      k.dog(-1.5, -6.9, 60, { name: 'Nugget', look: LOOKS.pupil2, doing: { loop: 'look' }, lines: ['Which tin squeaks?'] })
      k.ware(CORN, 3.5, 0.56 + 0.045, -3.1); k.ware(CORN, 3.6, 0.56 + 0.045, -1.7); k.ware(BINOCULARS, 3.6, 0.56 + 0.04, -3.35)
    }
  },
  cinema: {
    closed: 'grain 2c3658', wall: 'plaster 3f4f7a', base: '2a3050', inner: 'paper 5a3a4a 0', dado: 'planks 4a2a38', trim: 'metal e2b85a', ceiling: 'paper 26223c 4', drapes: 'cloth 9a2a3c', floor: 'cloth 8a3040', indoor: 0.6, height: 3.2,
    front: [door(0, 2.0, 1.85), pane(-4.1, 1.6, 0.7, 1.9), pane(4.1, 1.6, 0.7, 1.9)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.3, 'plaster 3f4f7a', 'metal e2b85a', 0.6)
      k.solid(-0.8, -0.8, 0.8, -0.4, 4.1, 5.25).solid(-5.15, 0.1, -4.65, 0.6, 2.2, 5.8)
      k.box(-4.9, 2.2, 0.35, 0.5, 3.6, 0.5, 'c7352a').sign(-4.9, 4.0, 0.61, 0.44, 3.4, 'C\nI\nN\nE\nM\nA', { as: 'stage', font: 'block', paper: '#c7352a', ink: '#ffe9a0', glow: true })
      // A crescent moon cut from a board: the outer edge one circle, the inner edge another through the same tips.
      const rim = (t, z) => { const a = PI * (50 + 260 * t) / 180, b = PI * (75 + 210 * t) / 180; return [[cos(a) * 0.8, 4.75 + sin(a) * 0.8, z], [0.35 + cos(b) * 0.634, 4.75 + sin(b) * 0.634, z]] }
      for (let i = 0; i < 22; i++) {
        const [a, b] = rim(i / 22, -0.42), [c, d] = rim((i + 1) / 22, -0.42), [e, f] = rim(i / 22, -0.62), [g, l] = rim((i + 1) / 22, -0.62)
        k.face(b, a, c, d, 'glow fff0b8').face(e, f, l, g, 'glow fff0b8').face(a, e, g, c, 'ffd97a').face(f, b, d, l, 'ffd97a')
      }
      for (const x of [-0.35, 0.1]) k.bar([x, 3.4, -0.52], [x, 4.1, -0.52], 0.03, STEEL, 6)
    },
    out(k) {
      k.box(0.4, 2.15, 0.7, 5.2, 0.8, 1.4, '2a3050').sign(0.4, 2.55, 1.41, 5.0, 0.68, 'MOONLIGHT CINEMA\nTonight: The Bone Identity', { as: 'lamp', font: 'stage', paper: '#fff6dc', ink: '#2a3050', glow: true })
      for (let i = 0; i < 20; i++) for (const y of [2.16, 2.94]) k.ball(-2.1 + i * 0.263, y, 1.42, 0.035, `neon ffe9a0 ${i}`, { sides: 7 })
      picture(k, -2.0, 1.15, 0, 0.8, 1.15, 'bone', { draw: 'poster', frame: 'metal e2b85a' }); picture(k, 2.0, 1.15, 0, 0.8, 1.15, 'space', { draw: 'poster', frame: 'metal e2b85a' })
    },
    fill(k, h, inner, trim) {
      part(k, -5.76, -4.2, 5.76, -4.2, 3.2, [door(-4.2, 1.5, 1.8), door(4.2, 1.5, 1.8)], inner, trim, 'planks 4a2a38')
      counter(k, 0, -3.1, 0, { w: 3.2, colour: 'planks c7352a', top: 'metal e8ecef', till: 1.1 })
      k.box(-0.9, 0.56, -3.1, 0.6, 0.75, 0.42, 'glass d8e8f0').box(-0.9, 1.3, -3.1, 0.66, 0.12, 0.48, 'd9382c'); for (let i = 0; i < 26; i++) k.ball(-1.13 + i % 6 * 0.09, 0.62 + (i / 6 | 0) * 0.07, -2.87, 0.05, i % 3 ? 'fff3c8' : 'f6dc8a', { sides: 6 })
      for (const x of [-0.3, -0.08, 0.14, 0.36, 0.58]) k.ware('Popcorn', x, 0.56, -3.0, { hue: 'd9382c' }); for (const x of [1.36, 1.5]) k.ware('Glass', x, 0.56, -3.0, { hue: '6b3f24' }); k.ware('Popcorn', 5.3, 0.29, -1.2, { hue: 'd9382c' })
      picture(k, 2.6, 1.55, -4.11, 0.7, 1.0, 'cat', { draw: 'poster' }); picture(k, -2.6, 1.55, -4.11, 0.7, 1.0, 'space', { draw: 'poster' })
      bench(k, 5.3, -1.6, -90); plant(k, -5.3, -0.7, 0); pendant(k, -3, -2, { from: 3.2, colour: 'metal e2b85a' }); pendant(k, 3, -2, { from: 3.2, colour: 'metal e2b85a' })
      // Rows of seats that rise towards the back, and the great screen.
      k.box(0, 0.55, -13.62, 8.2, 2.3, 0.08, '1a1622').box(0, 0.62, -13.56, 7.9, 2.15, 0.03, 'screen ffffff 0', { bevel: 0 })
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.drum(s * (4.35 + i * 0.3), 0, -13.5, 0.17, 3.1, 'cloth 9a2a3c', { sides: 8, bevel: 0 })
      for (let r = 0; r < 4; r++) {
        const y = (3 - r) * 0.0 + r * 0.16, z = -10.4 + r * 1.35
        if (r) k.box(0, 0, z, 7.6, y, 1.35, 'cloth 5a2434', { bevel: 0.01, solid: true })
        for (let i = 0; i < 8; i++) if (i !== 4 || r > 9) { const x = -3.15 + i * 0.9; k.within(x, y, z, 180, k => { k.box(0, 0.05, 0, 0.62, 0.22, 0.5, 'cloth b2304a', { bevel: 0.04 }).box(0, 0.12, -0.24, 0.62, 0.62, 0.12, 'cloth b2304a', { bevel: 0.05 }); for (const s of [-1, 1]) k.box(s * 0.34, 0, 0, 0.07, 0.42, 0.5, DARK); k.solid(-0.36, -0.28, 0.36, 0.25, 0, 0.27).solid(-0.36, -0.3, 0.36, -0.18, 0, 0.74).seat(0, 0.28, 0.02) }) }
      }
      for (const s of [-1, 1]) for (const z of [-6, -9, -12]) k.lathe(s * 5.7, 1.7, z, [[0.02, 0], [0.12, 0.2], [0.02, 0.22]], 'metal e2b85a', { sides: 10 }).ball(s * 5.68, 1.93, z, 0.05, 'glow ffcf90', { sides: 8 })
      k.dog(0.2, -3.7, 0, { name: 'Reel', look: LOOKS.usher, doing: { wave: 1 }, lines: ['One ticket? The film is already running. It always is.', 'Popcorn is free. Barking is extra.'] })
      k.dog(-1.35, -9.05, 180, { name: 'Tofu', look: LOOKS.raver3, doing: { sit: 1 }, lines: ['Down in front!'] }, 0.44); k.dog(1.35, -7.7, 180, { name: 'Marmalade', look: LOOKS.pupil2, doing: { sit: 1 }, lines: ['Don\'t tell me how it ends.'] }, 0.6)
      k.song('cinema', 0, -13)
    }
  },
  gym: {
    closed: 'grain 3a4650', wall: 'brick c98a5a', base: 'slabs 8a8a90', inner: 'plaster e8eef0', dado: 'e6b23a', trim: '3a4650', floor: 'slabs 5f6a72', height: 2.9, over: 'brick',
    front: [door(0, 1.6, 1.8, { leaf: 'e6b23a' }), pane(-3, 2.6, 0.5, 2.1), pane(3, 2.6, 0.5, 2.1)], left: [pane(2, 2)], right: [pane(2, 2)],
    top(k, h) { flatRoof(k, h.w, h.d, 3.0, 'brick c98a5a', '3a4650', 0.4); k.solid(-1.4, -0.75, 1.4, -0.25, 3.1, 4.55); k.bar([-1.1, 4.1, -0.5], [1.1, 4.1, -0.5], 0.07, STEEL); for (const s of [-1, 1]) k.drum(s * 1.1 - 0.12, 4.1, -0.5, 0.52, 0.24, '3a4650', { roll: -90, sides: 20 }).drum(s * 1.36 - 0.1, 4.1, -0.5, 0.36, 0.2, 'e6b23a', { roll: -90, sides: 20 }); for (const s of [-1, 1]) k.bar([s * 0.5, 3.1, -0.5], [s * 0.5, 4.1, -0.5], 0.04, STEEL) },
    out(k) { k.box(0, 2.3, 0.06, 4.6, 0.55, 0.08, '3a4650').sign(0, 2.575, 0.11, 4.4, 0.46, 'ZOOMIES GYM', { as: 'steel', font: 'block', paper: '#3a4650', ink: '#ffd84a' }) },
    fill(k) {
      // The ring.
      k.box(1.9, 0, -8.1, 4.2, 0.3, 4.2, '3f6fa8', { solid: true }).box(1.9, 0.3, -8.1, 4.0, 0.02, 4.0, 'cloth e8e4dc')
      for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(1.9 + a * 1.95, 0.3, -8.1 + b * 1.95, 0.12, 0.85, 0.12, a * b > 0 ? 'd9483f' : '3f7fbf').solid(1.9 + a * 1.95 - 0.06, -8.1 + b * 1.95 - 0.06, 1.9 + a * 1.95 + 0.06, -8.1 + b * 1.95 + 0.06, 0.3, 1.15)
      for (const y of [0.62, 0.85, 1.08]) { for (const a of [-1, 1]) k.bar([1.9 + a * 1.95, y, -10.05], [1.9 + a * 1.95, y, -6.15], 0.02, 'd9483f'); k.bar([-0.05, y, -10.05], [3.85, y, -10.05], 0.02, 'd9483f') }
      for (const a of [-1, 1]) k.solid(1.9 + a * 1.95 - 0.03, -10, 1.9 + a * 1.95 + 0.03, -6.2, 0.6, 1.1); k.box(1.9, 0, -5.8, 0.9, 0.15, 0.4, '3a4650', { solid: true })
      k.drum(-3.6, 0.55, -9.4, 0.2, 0.85, 'cloth c7352a', { sides: 16 }).bar([-3.6, 1.4, -9.4], [-3.6, 2.85, -9.4], 0.015, STEEL).solid(-3.75, -9.55, -3.45, -9.25, 0.5, 1.4)
      // Two running belts, weights, a mirror.
      for (const x of [-4, -2.6]) k.within(x, 0, -2.0, 180, k => { k.box(0, 0.04, 0, 0.66, 0.12, 1.5, '3a4048', { solid: true }).box(0, 0.13, -0.05, 0.5, 0.04, 1.35, '22252b'); for (const s of [-1, 1]) k.bar([s * 0.3, 0.1, 0.68], [s * 0.3, 0.9, 0.78], 0.025, STEEL).bar([s * 0.3, 0.82, 0.78], [s * 0.3, 0.74, 0.3], 0.02, STEEL); k.box(0, 0.88, 0.76, 0.66, 0.24, 0.06, '3a4048', { tip: -20 }).box(0, 0.92, 0.715, 0.4, 0.12, 0.02, 'glow 7affa8', { tip: -20 }) })
      for (const [i, y] of [[0, 0.22], [1, 0.52]]) { k.box(-4.5, y - 0.05, -6, 0.35, 0.05, 2.4, '3a4650'); for (let n = 0; n < 7; n++) { k.ware('Dumbbell', -4.5, y, -7 + n * 0.33, { hue: HUES[(n + i * 3) % 5], size: 1 + 0.06 * n }) } } k.solid(-4.7, -7.2, -4.3, -4.8, 0, 0.6)
      for (const [x, z, c] of [[3.4, -1.6, '4f9a57'], [2.2, -1.6, 'd8708f'], [3.4, -3.6, '3f7fbf']]) k.box(x, 0, z, 0.8, 0.025, 1.6, 'cloth ' + c, { bevel: 0.008 })
      k.ball(1.3, 0.28, -3.4, 0.28, 'e0803a', { sides: 18 }).solid(1.1, -3.6, 1.5, -3.2, 0, 0.5); bench(k, 0, -10.5, 0); k.ware('Bottle', 0.55, 0.285, -10.5, { hue: '5ad8ff' }); k.ware('Cloth', -0.05, 0.285, -10.5, { hue: 'fbf6ea' }); k.ware('Ball', 3.0, 0, -2.6, { hue: 'd9483f' }); k.ware('Ball', 2.75, 0, -2.75, { hue: '3f7fbf' }); picture(k, -2.6, 1.6, -10.74, 2.6, 0.8, 'NO PAIN,\nNO TREATS', { paper: '#3a4650', ink: '#ffd84a' })
      for (const x of [-2.5, 2.5]) for (const z of [-3, -7.5]) strip(k, x, z, 1.6)
      k.dog(-2.6, -2.05, 180, { name: 'Dash', look: LOOKS.runner, doing: { pace: 3.6, way: 0, spot: true }, lines: ['Can\'t. Stop. Zoomies.', 'Hold Shift and you can do this too!'] }, 0.17)
      k.dog(1.9, -8.4, 0, { name: 'Tank', look: LOOKS.lifter, doing: { loop: 'jump' }, lines: ['Hop! Hop! Leg day is every day.'] }, 0.32)
      k.dog(3.4, -3.6, 200, { name: 'Bella', look: LOOKS.raver2, doing: { sit: 1, calm: true }, lines: ['Breathe in... and roll over.'] }, 0.03)
      k.ware(ROCK, -4.5, 0.62 + 0.07, -4.95)
    }
  },
  library: {
    closed: 'grain 5a3a28', wall: 'brick a8674a', base: 'slabs c8bfae', inner: 'paper dfe0c0 0', dado: 'planks 7a4f33', trim: 'f4ead2', moulds: 'planks 6a4228', floor: 'planks 9a6a42', height: 3.1, over: 'brick', beams: ['boxes', 'planks 7a4f33'], drapes: 'cloth 4f7a5a',
    front: [door(0, 1.6, 1.85, { pair: 'planks 5a3a28' }), pane(-3.2, 1.3, 0.7, 2.3), pane(3.2, 1.3, 0.7, 2.3)], left: [pane(2.6, 1.3, 0.7, 2.3)], right: [pane(2.6, 1.3, 0.7, 2.3)],
    top(k, h) { gable(k, h.w, h.d, 3.2, 1.9, 'tiles 5a6a78', 'plaster f4ead2', 'f4ead2') },
    out(k) {
      for (const x of [-1.9, -1.15, 1.15, 1.9]) k.lathe(x, -0.05, 0.55, [[0, 0], [0.2, 0], [0.2, 0.1], [0.14, 0.14], [0.115, 2.3], [0.19, 2.42], [0.19, 2.52], [0, 2.52]], 'slabs f4ead2').solid(x - 0.13, 0.42, x + 0.13, 0.68, 0, 2.5)
      k.box(0, 2.46, 0.42, 4.6, 0.42, 0.85, 'f4ead2').sign(0, 2.67, 0.85, 4.2, 0.34, 'LIBRARY', { as: 'stone', paper: '#f4ead2', ink: '#5a3a28' }).board([[-2.45, 2.88], [2.45, 2.88], [0, 3.75]], -0.02, 0.9, 'plaster f4ead2')
    },
    fill(k) {
      const wood = 'grain 7a4a2c'
      for (const s of [-1, 1]) for (const z of [-3.0, -4.6]) shelf(k, s * 3.1, z, 90, { w: 1.3, h: 1.3, colour: wood, rows: 4 })
      for (const s of [-1, 1]) shelf(k, s * 4.6, -4, s * -90, { w: 3, h: 1.36, colour: wood, rows: 4 })
      // A gallery runs along the back, with more books on it.
      k.box(0.55, 1.46, -8.3, 8.4, 0.1, 2.9, 'planks 9a6a42').solid(-3.65, -9.76, 4.76, -6.85, 1.46, 1.56)
      for (const x of [-3.4, -0.6, 2, 4.4]) k.box(x, 0, -6.95, 0.13, 1.46, 0.13, wood, { solid: true })
      for (let i = 0; i < 9; i++) k.box(-4.25, i * 0.1733, -4.35 - i * 0.29, 0.98, 0.1733, 0.32, 'planks 9a6a42'); k.solid(-4.76, -6.95, -3.75, -4.2, 0, 1.56, 0, -1.56); k.box(-4.2, 1.46, -8.3, 1.1, 0.1, 2.9, 'planks 9a6a42').solid(-4.76, -9.76, -3.6, -6.9, 1.46, 1.56)
      for (let x = -3.5; x < 4.7; x += 0.4) k.bar([x, 1.55, -6.9], [x, 1.98, -6.9], 0.014, wood, 6); k.bar([-3.6, 1.99, -6.9], [4.7, 1.99, -6.9], 0.025, wood).solid(-3.6, -6.93, 4.76, -6.87, 1.56, 2.0)
      for (const x of [-2.6, -0.6, 1.4, 3.4]) { shelf(k, x, -9.58, 0, { w: 1.9, h: 1.3, colour: wood, y: 1.56, rows: 4 }); shelf(k, x, -9.58, 0, { w: 1.9, h: 1.36, colour: wood, rows: 4 }); k.solid(x - 0.95, -9.76, x + 0.95, -9.44, 1.56, 2.9) }
      counter(k, 2.7, -1.5, -90, { w: 1.9, colour: 'planks 7a4a2c', till: 0.6 }); for (let i = 0; i < 4; i++) k.ware('Book', 2.7, 0.56 + i * 0.041, -1.75, { tip: 90, turn: 90 + [9, -5, 14, 0][i], hue: HUES[i] }); k.ware('Pencil', 2.62, 0.56, -1.4, { tip: 90, turn: 20 })
      rug(k, 0, -3.8, 2.6, 3.0, 'cloth 8a3a44'); table(k, 0, -3.9, 0, { w: 1.7, d: 0.85, colour: wood }); for (const s of [-1, 1]) { chair(k, s * 0.45, -3.2, 180, { colour: wood, pad: 'cloth 4f7a5a' }); chair(k, s * 0.45, -4.6, 0, { colour: wood, pad: 'cloth 4f7a5a' }) }
      k.ware('Book', 0.3, 0.485, -3.62, { tip: 90, turn: 12, hue: '8a5fb0' }); k.ware('Book', -0.62, 0.485, -4.1, { tip: 90, turn: 70, hue: '4f9a57' }); k.ware('Book', 0.62, 0.485, -4.2, { tip: 90, turn: -20, hue: 'e0803a' }); k.drum(-0.4, 0.48, -3.9, 0.07, 0.03, 'metal c8a050').bar([-0.4, 0.5, -3.9], [-0.4, 0.74, -3.9], 0.012, 'metal c8a050').lathe(-0.4, 0.72, -3.9, [[0.14, 0], [0.07, 0.11], [0, 0.12]], '3f8a5a').ball(-0.4, 0.74, -3.9, 0.05, 'glow fff0c0', { sides: 8 })
      sofa(k, 1.6, -7.9, 90, { w: 1.4, colour: 'cloth 4f7a5a', cushions: 'cloth 6f9a74' }); k.box(3.0, 0, -8.0, 0.4, 0.4, 0.4, wood, { solid: true }); k.ware('Globe', 3.0, 0.4, -8)
      for (const [x, z] of [[0, -3.9], [2.8, -1.6], [-2.6, -1.6]]) pendant(k, x, z, { from: 3.1, colour: '3f8a5a', h: 0.8 }); pendant(k, 2, -8, { from: 1.46, h: 0.22, colour: '3f8a5a', r: 0.12 })
      k.dog(3.35, -1.5, -90, { name: 'Page', look: LOOKS.teacher, doing: { loop: 'look' }, lines: ['Shhh.', 'We have Moby Lick, The Great Catsby and War and Fleas.', 'More books up the stairs.'] })
      k.dog(0.45, -4.6, 0, { name: 'Dusty', look: LOOKS.reader, doing: { sit: 1, nod: 0.5, calm: true }, lines: ['Chapter nine. The cat did it.'] }, 0.28)
      k.ware(BINOCULARS, 0.55, 0.48 + 0.04, -4.1)
    }
  },
  cafe: {
    closed: 'grain 5a8a86', wall: 'plaster e8b89a', base: 'slabs c8a890', inner: 'paper fbe6d4 2', dado: 'planks c78f62', trim: 'fff6e6', floor: 'planks d8b080', over: 'wood', beams: ['beams', 'planks a8703f'], drapes: 'cloth fff3e0',
    front: [door(0, 1.4, 1.75, { leaf: 'planks 5a8a86' }), pane(-2.8, 2, 0.62, 1.95, { awning: ['cloth fff3e0', 'cloth d8707f'] }), pane(2.8, 2, 0.62, 1.95, { awning: ['cloth fff3e0', 'cloth d8707f'] })], left: [pane(0, 1.7, 0.62, 1.95, { box: true })], right: [pane(0, 1.7, 0.62, 1.95, { box: true })],
    top(k, h) { gable(k, h.w, h.d, 2.9, 2.0, 'tiles c86a4a', 'plaster e8b89a', 'fff6e6', { across: true }); k.solid(2.68, -6.72, 3.32, -6.08, 3.6, 5.5); k.box(3, 4.0, -6.4, 0.6, 1.4, 0.6, 'brick b5583f').box(3, 5.4, -6.4, 0.7, 0.1, 0.7, 'slabs c8bfae'); k.smoke(3, 5.55, -6.4) },
    out(k) {
      k.box(0, 2.28, 0.06, 3.0, 0.48, 0.08, 'planks 5a8a86').sign(0, 2.52, 0.11, 2.8, 0.42, 'Café Crumb', { as: 'brush', font: 'diner', paper: '#5a8a86', ink: '#fff3e0' })
      for (const [x, c] of [[-2.9, 'd8707f'], [2.9, '5a8a86']]) {
        table(k, x, 1.55, 0, { round: true, w: 0.8, y: -0.05, colour: 'ffffff' }); for (const s of [-1, 1]) chair(k, x + s * 0.62, 1.55, s * -90, { y: -0.05, colour: 'ffffff', pad: 'cloth ' + c })
        k.bar([x, 0, 1.55], [x, 1.7, 1.55], 0.022, OAK).lathe(x, 1.55, 1.55, [[1.0, 0], [0.98, 0.03], [0.04, 0.42], [0, 0.44]], 'cloth ' + c, { sides: 8 }).lathe(x, 1.56, 1.55, [[0, 0.4], [0.98, 0]], 'cloth ' + c, { sides: 8 }); mug(k, x + 0.2, 0.43, 1.6)
      }
      k.dog(-2.28, 1.55, -90, { name: 'Olive', look: LOOKS.walkerby, doing: { sit: 1 }, lines: ['The cake here is worth the walk.', 'If you see something white far behind the mountain, that is a much bigger mountain.'] }, 0.23)
    },
    fill(k) {
      counter(k, 0.6, -5.6, 0, { w: 4.6, colour: 'planks c78f62', till: 1.6 })
      k.box(-0.7, 0.56, -5.6, 1.5, 0.05, 0.4, STEEL).box(-0.7, 0.98, -5.6, 1.5, 0.03, 0.4, STEEL); for (const s of [-1, 1]) for (const z of [-5.42, -5.78]) k.box(-0.7 + s * 0.73, 0.6, z, 0.03, 0.4, 0.03, STEEL)
      for (let i = 0; i < 6; i++) { k.ware('Cupcake', -1.25 + i * 0.22, 0.61, -5.6, { hue: ['6b3f24', 'f3a0b8', 'fbe8c0'][i % 3] }); k.ware(['Donut', 'Bun', 'Cookie'][i % 3], -1.25 + i * 0.22, 1.01, -5.6, { hue: ['f3a0b8', '6b3f24'][i / 3 | 0] }) }
      k.within(0.9, 0, -8.5, 0, k => { counter(k, 0, 0, 0, { w: 4.2, d: 0.5, colour: 'planks c78f62' }); k.box(-0.8, 0.56, 0, 0.8, 0.45, 0.4, 'metal d84a3a', { bevel: 0.05 }).box(-0.8, 0.64, 0.2, 0.6, 0.12, 0.04, STEEL); for (const s of [-1, 1]) k.bar([-0.8 + s * 0.18, 0.76, 0.2], [-0.8 + s * 0.18, 0.7, 0.32], 0.022, DARK); mug(k, -0.62, 0.56, 0.3); for (let i = 0; i < 5; i++) mug(k, 0.4 + i * 0.13, 0.56, 0, ['f4f0e6', 'd8707f', '5a8a86'][i % 3]) })
      shelf(k, 1.6, -8.62, 0, { w: 2, h: 0.8, y: 1.15, rows: 2, of: ['mugs', 'loaves'], back: false })
      picture(k, -2.4, 1.55, -8.74, 1.9, 1.1, 'COFFEE  2\nCOCOA  2\nPUP CUP  1\nCAKE  3\nEXTRA CAKE  3', { paper: '#33423f', ink: '#fff3e0', size: 0.15 })
      for (const [x, z, c] of [[-3.2, -1.4, 'd8707f'], [3.2, -1.4, '5a8a86'], [-3.2, -3.6, '5a8a86'], [3.2, -3.6, 'd8707f']]) { table(k, x, z, 0, { round: true, w: 0.85, cloth: 'cloth fff3e0' }); for (const s of [-1, 1]) chair(k, x + s * 0.66, z, s * -90, { pad: 'cloth ' + c }); k.ware('Vase', x, 0.485, z, { hue: c }); k.ware('Flowers', x, 0.535, z); plate(k, x - 0.2, 0.485, z + 0.12, x * z > 0 ? 'Cupcake' : 'Cookie', c); mug(k, x + 0.22, 0.48, z + 0.1); pendant(k, x, z, { colour: 'fff3e0' }) }
      for (const x of [-0.8, 0.6, 2]) pendant(k, x, -5.5, { colour: 'd8707f' }); plant(k, -4, -5.4, 0, { h: 1 }); rug(k, 0, -2.25, 1.4, 2.4, 'cloth 5a8a86')
      k.dog(0.8, -6.9, 0, { name: 'Mocha', look: LOOKS.barista, doing: { loop: 'talk' }, lines: ['One cocoa with extra crumbs? Coming up.', 'Sit down, stay a while. Good dog.'] })
      k.dog(3.86, -3.6, -90, { name: 'Pip', look: LOOKS.reader, doing: { sit: 1, loop: 'eat' }, lines: ['I am on a diet. This is the diet.'] }, 0.28)
      k.song('cafe', 0, -6)
    }
  },
  // Where land changes hands: the panel is land.js, the plots are in plots.js.
  office: {
    closed: 'grain 37523f', wall: 'plaster f2dfae', base: 'slabs b0a48c', inner: 'paper eef0d6 0', dado: 'planks 7f9a7c', trim: 'fff6e0', floor: 'planks b98a55', over: 'wood', beams: ['beams', 'planks 8a6238'], drapes: 'cloth 5f8a68',
    front: [door(0, 1.4, 1.75, { leaf: 'planks 37523f' }), pane(-2.8, 2, 0.62, 1.95, { bars: 1, box: true }), pane(2.8, 2, 0.62, 1.95, { bars: 1 })], left: [pane(1.9, 1.5, 0.62, 1.95, { shut: 'planks 37523f' })], right: [pane(1.9, 1.5, 0.62, 1.95, { shut: 'planks 37523f' })],
    top(k, h) { gable(k, h.w, h.d, 2.9, 2.5, 'tiles 4f7a68', 'plaster f2dfae', 'fff6e0', { over: 0.5, attic: 'back' }) },
    out(k) {
      k.box(0, 2.2, 0.07, 3.2, 0.46, 0.08, 'planks 37523f').sign(0, 2.43, 0.12, 3.0, 0.4, 'Home Turf', { as: 'brush', font: 'farm', paper: '#37523f', ink: '#fff3d0' })
      // A plot to look at, as large as a table: stakes, a rope, a flag, and a house for somebody small.
      k.within(2.85, -0.05, 1.1, 0, k => {
        k.box(0, 0, 0, 2.3, 0.09, 1.2, 'planks 9a6a42').box(0, 0.05, 0, 2.16, 0.07, 1.06, 'leaf 7fae5a').solid(-1.15, -0.6, 1.15, 0.6, 0, 0.42)
        for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 1.02, 0.08, b * 0.47, 0.07, 0.38, 0.07, 'fff6e0', { bevel: 0.012 }).ball(a * 1.02, 0.48, b * 0.47, 0.045, 'd9483f', { sides: 8 })
        for (const b of [-1, 1]) for (const a of [-1, 1]) k.bar([a * 1.02, 0.38, b * 0.47], [0, 0.3, b * 0.47], 0.013, 'cloth f6c945', 5)
        for (const a of [-1, 1]) k.bar([a * 1.02, 0.38, -0.47], [a * 1.02, 0.33, 0], 0.013, 'cloth f6c945', 5).bar([a * 1.02, 0.33, 0], [a * 1.02, 0.38, 0.47], 0.013, 'cloth f6c945', 5)
        k.within(0.42, 0.12, -0.08, -14, k => {
          k.box(0, 0, 0, 0.5, 0.3, 0.44, 'planks c7584a').board([[-0.25, 0.3], [0.25, 0.3], [0, 0.52]], -0.2, 0.2, 'planks c7584a'); for (const s of [-1, 1]) k.box(s * 0.15, 0.37, 0, 0.42, 0.035, 0.56, 'tiles 4f7a68', { roll: -s * 41 })
          k.box(0, 0.02, 0.222, 0.2, 0.15, 0.012, INK, { bevel: 0 }).drum(0, 0.17, 0.216, 0.1, 0.012, INK, { tip: 90, sides: 14, bevel: 0 }).box(0, 0.32, 0.215, 0.2, 0.06, 0.016, 'fff6e0')
        })
        k.bar([-0.72, 0.1, -0.2], [-0.72, 0.92, -0.2], 0.018, 'fff6e0', 7).ball(-0.72, 0.94, -0.2, 0.03, 'metal e2b85a', { sides: 8 }).board([[-0.71, 0.9], [-0.36, 0.79], [-0.71, 0.68]], -0.208, -0.192, 'cloth d9483f')
        k.bar([-0.3, 0.1, 0.24], [-0.3, 0.2, 0.24], 0.02, OAK, 6).ball(-0.3, 0.27, 0.24, 0.11, 'leaf 4f8a45', { sides: 9 }); for (let i = 0; i < 7; i++) k.ball(-0.8 + i * 0.1 % 0.4, 0.14, 0.1 + i * 0.07 % 0.3, 0.032, ['f6c945', 'ffffff', 'f3a0c0'][i % 3], { sides: 6 })
      })
    },
    fill(k) {
      // The land on a table, small: hills, water, ways, houses, and a flag wherever a plot is.
      rug(k, 0, -3.35, 3.5, 2.7, 'cloth 5f8a68'); table(k, 0, -3.35, 0, { w: 2.5, d: 1.6, h: 0.36, colour: 'grain 8a5a34' })
      k.within(0, 0.365, -3.35, 0, k => {
        const wood = 'grain 8a5a34', low = 0.035
        k.box(0, 0, 0, 2.36, low, 1.46, 'leaf 8fbf68', { bevel: 0 }); for (const s of [-1, 1]) k.box(s * 1.2, 0, 0, 0.05, 0.055, 1.56, wood).box(0, 0, s * 0.75, 2.44, 0.055, 0.05, wood)
        k.lathe(-0.62, low, -0.42, [[0.36, 0], [0.26, 0.07], [0.11, 0.2], [0, 0.27]], '8a8f86', { sides: 9 }).lathe(-0.62, low, -0.42, [[0.118, 0.195], [0.07, 0.235], [0, 0.285]], 'ffffff', { sides: 9 }).lathe(-0.98, low, -0.3, [[0.24, 0], [0.16, 0.1], [0, 0.18]], 'leaf 6f9f52', { sides: 9 })
        k.drum(0.62, low, 0.36, 0.25, 0.006, 'wet 6fc0d8', { sides: 18, bevel: 0 }).box(0.9, low, -0.2, 0.5, 0.006, 1.0, 'wet 6fc0d8', { bevel: 0 }).box(0.62, low, -0.2, 0.08, 0.004, 1.0, 'f0dca0', { bevel: 0 })
        k.box(-0.1, low, 0.1, 0.07, 0.004, 1.2, 'e6d2a8', { bevel: 0 }).box(-0.28, low, 0.14, 1.68, 0.005, 0.06, 'e6d2a8', { bevel: 0 }).drum(-0.1, low, 0.14, 0.09, 0.007, 'e6d2a8', { sides: 14, bevel: 0 }).drum(-0.1, low, 0.14, 0.03, 0.04, 'slabs c8bfae', { sides: 10 })
        for (const [x, z, c] of [[-0.25, 0, 'c86a4a'], [0.06, 0, '7a5f8a'], [-0.25, 0.3, '4f7a68'], [0.06, 0.3, 'c9a050'], [-0.42, 0.02, 'c7584a'], [0.24, 0.02, '4f8fa8'], [-0.25, 0.5, 'd8707f'], [0.06, 0.5, 'c86a4a']]) k.box(x, low, z, 0.11, 0.07, 0.1, 'fff3da', { bevel: 0.006 }).board([[x - 0.07, low + 0.07], [x + 0.07, low + 0.07], [x, low + 0.13]], z - 0.06, z + 0.06, c)
        for (const [x, z] of [[-1.05, 0.55], [-0.95, 0.44], [-0.86, 0.6], [-1.06, 0.3], [0.3, -0.5], [0.4, -0.38], [0.24, -0.34], [-0.1, -0.6], [0.95, 0.5], [0.3, 0.6]]) k.bar([x, low, z], [x, low + 0.05, z], 0.01, OAK, 5).ball(x, low + 0.085, z, 0.048, 'leaf 4f8a45', { sides: 7 })
        for (const [x, z, c] of [[-0.62, 0.38, 'd9483f'], [-0.8, 0.02, 'd9483f'], [-0.5, 0.58, 'f6c945'], [0.4, 0.05, 'd9483f'], [0.42, -0.16, '3f7fbf'], [0.12, -0.2, 'd9483f']]) k.box(x, low, z, 0.15, 0.007, 0.13, 'f3e2b8', { bevel: 0 }).bar([x, low, z], [x, low + 0.2, z], 0.006, 'fff6e0', 5).board([[x, low + 0.2], [x + 0.09, low + 0.17], [x, low + 0.14]], z - 0.004, z + 0.004, c)
      })
      k.use('See the plots', 'land', 0, 0, -3.35, 2.1)
      for (const s of [-1, 1]) stool(k, s * 1.75, -3.35, 0, { colour: OAK, pad: 'cloth c7584a' })
      // The counter, and behind it a key for every plot.
      counter(k, 0, -6.35, 0, { w: 4.4, colour: 'planks 37523f', till: 1.5 }); k.use('See the plots', 'land', 0, 0, -5.9, 1.2)
      k.ware('Book', -0.5, 0.56, -6.3, { tip: 90, turn: 84, hue: 'c7584a' }); k.ware('Book', -0.5, 0.601, -6.3, { tip: 90, turn: 98, hue: '3f7a86' }); k.ware('Pencil', 0.1, 0.56, -6.25, { tip: 90, turn: 30 }); k.box(0.42, 0.56, -6.32, 0.34, 0.006, 0.24, 'fffaf0', { turn: 8, bevel: 0 }).drum(-1.1, 0.56, -6.3, 0.05, 0.03, OAK).lathe(-1.1, 0.59, -6.3, [[0.03, 0], [0.018, 0.05], [0.032, 0.1], [0, 0.12]], OAK, { sides: 10 })
      picture(k, -1.75, 1.72, -8.74, 1.5, 1.95, '', { draw: 'lots', frame: 'metal e2b85a' })
      k.box(1.35, 1.02, -8.735, 3.5, 1.42, 0.04, 'grain 8a5a34').box(1.35, 1.08, -8.71, 3.36, 1.3, 0.02, 'cloth 4f7a58').sign(1.35, 2.27, -8.698, 1.5, 0.17, 'A KEY FOR EVERY PLOT', { as: 'card', font: 'farm', paper: '#fff3d0', ink: '#37523f' })
      for (let i = 0; i < 27; i++) { const x = -0.13 + (i % 9) * 0.37, y = 2.02 - (i / 9 | 0) * 0.34; k.ball(x, y, -8.69, 0.02, 'metal e2b85a', { sides: 7 }); if (i % 7 === 4) continue; k.lathe(x, y - 0.05, -8.685, [[0.028, 0], [0.045, 0], [0.045, 0.012], [0.028, 0.012]], 'metal e2b85a', { tip: 90, sides: 10 }).box(x, y - 0.2, -8.679, 0.018, 0.11, 0.012, 'metal e2b85a').box(x + 0.022, y - 0.2, -8.679, 0.03, 0.03, 0.012, 'metal e2b85a').box(x - 0.055, y - 0.16, -8.683, 0.05, 0.08, 0.008, ['d9483f', 'f6c945', '3f7fbf'][i / 9 | 0], { roll: -12 }) }
      for (const [x, z] of [[-1.3, -3.35], [1.3, -3.35], [0, -6.2]]) pendant(k, x, z, { colour: '37523f' }); for (const x of [-3.7, 3.7]) plant(k, x, -0.8, 0, { h: 0.9 })
      sofa(k, 3.72, -3.3, -90, { w: 1.7, colour: 'cloth 5f8a68', cushions: 'cloth e6b23a' })
      k.dog(-0.1, -7.1, 0, { name: 'Mr. Deeds', look: LOOKS.clerk, doing: { loop: 'talk', nod: 0.4 }, lines: ['A plot is a very good boy. It stays.', 'Buy it and it is yours. Rent it and it is yours until the days run out.', 'In the old times one just lifted a leg at every corner. Now there are papers.', 'Everybody starts with 1000 tokens. Look at the table: the flags are the plots.', 'Tired of yours? Let it, or sell it. Your price, not mine.'] })
      k.dog(3.68, -3.02, -90, { name: 'Acre', look: LOOKS.buyer, doing: { sit: 1, nod: 0.5 }, lines: ['I only want a small garden. And a hole. And a garden around the hole.', 'Village plots are near the diner. That is all I need to know.'] }, 0.3)
    }
  },
  tailor: {
    closed: 'grain 8a5fb0', wall: 'plaster 9fb4cf', base: 'slabs 8a93a8', inner: 'paper f0e4ec 0', dado: 'planks a88fae', trim: 'fff8ec', floor: 'planks c49a78', beams: ['boxes', 'fff8ec'], drapes: 'cloth b08fd0',
    front: [door(0, 1.4, 1.75, { leaf: 'planks 8a5fb0' }), pane(-2.8, 2.3, 0.3, 2.05, { bars: 1 }), pane(2.8, 2.3, 0.3, 2.05, { bars: 1 })], left: [pane(0.5, 1.6)], right: [pane(0.5, 1.6)],
    top(k, h) { gable(k, h.w, h.d, 2.9, 2.1, 'tiles 7a5f8a', 'plaster 9fb4cf', 'fff8ec', { across: true }) },
    out(k) { k.box(0, 2.18, 0.06, 3.2, 0.42, 0.08, 'planks 8a5fb0').sign(0, 2.39, 0.11, 3.0, 0.36, 'Fur & Thread', { as: 'cloth', font: 'diner', paper: '#8a5fb0', ink: '#fff3d8' }); k.bar([1.4, 2.0, 0], [1.4, 2.0, 0.7], 0.02, DARK).drum(1.4, 1.5, 0.5, 0.13, 0.36, 'cloth d9483f', { sides: 12 }).drum(1.4, 1.46, 0.5, 0.17, 0.05, OAK, { sides: 12 }).drum(1.4, 1.85, 0.5, 0.17, 0.05, OAK, { sides: 12 }) },
    fill(k) {
      const form = (x, z, turn, c, s) => k.within(x, 0, z, turn, k => { k.drum(0, 0, 0, 0.15, 0.03, DARK).bar([0, 0, 0], [0, 0.32, 0], 0.018, DARK).lathe(0, 0.3, 0, [[0, 0], [0.13, 0.02], [0.155, 0.12], [0.12, 0.3], [0.05, 0.38], [0.05, 0.44], [0, 0.45]], c, { smooth: true, sides: 14 }); if (s) k.lathe(0, 0.2, 0, [[0.21, 0], [0.135, 0.18], [0.13, 0.18]], s, { sides: 14 }).lathe(0, 0.2, 0, [[0.13, 0.18], [0.205, 0]], s, { sides: 14 }); k.solid(-0.13, -0.13, 0.13, 0.13, 0, 0.75) })
      k.box(-2.8, 0, -0.75, 2.4, 0.2, 0.8, 'planks a88fae', { solid: true }).box(2.8, 0, -0.75, 2.4, 0.2, 0.8, 'planks a88fae', { solid: true })
      k.within(0, 0.2, 0, 0, () => { for (const [x, c, s] of [[-3.4, 'cloth d9483f', 'cloth f6dc7a'], [-2.4, 'cloth 3f7fbf'], [2.4, 'cloth 4f9a57', 'cloth 3f7a86'], [3.4, 'cloth f08bb0']]) form(x, -0.75, 0, c, s) })
      rail(k, -3.9, -3.6, 90, { first: 0 }); rail(k, -3.9, -5.6, 90, { first: 4 }); rail(k, -1.8, -4.6, 90, { first: 2 })
      // The mirror and the little stage before it: here one changes clothes.
      k.drum(2.6, 0, -4.6, 0.85, 0.12, 'planks a88fae', { sides: 24, solid: true }); k.within(0, 0.12, 0, 0, k => ring(k, 2.6, -4.6, 0.7, 'cloth 8a5fb0', 'cloth f3e6cc'))
      for (const [a, t] of [[-0.95, 28], [0, 0], [0.95, -28]]) k.within(2.6 + a, 0.12, -6.0 + abs(a) * 0.25, t, k => k.box(0, 0, 0, 0.92, 1.8, 0.06, 'metal e2b85a').box(0, 0.07, 0.03, 0.78, 1.66, 0.02, 'glass c8dce8')); k.solid(1.2, -6.1, 4.1, -5.65, 0, 1.9)
      k.use('Change clothes', 'closet', 2.6, 0.12, -4.6, 1.3)
      counter(k, -1.4, -7.4, 0, { w: 3, colour: 'planks a88fae', till: 1.0 }); shelf(k, -1.4, -8.6, 0, { w: 3.4, h: 1.5, of: ['cloths'], rows: 4 }); shelf(k, 2.4, -8.6, 0, { w: 2.6, h: 1.1, of: ['cloths', 'hats'], rows: 3 })
      k.box(-2.2, 0.56, -7.4, 0.3, 0.05, 0.16, '2b2830').box(-2.1, 0.6, -7.4, 0.07, 0.2, 0.1, '2b2830').box(-2.22, 0.76, -7.4, 0.3, 0.07, 0.1, '2b2830').drum(-2.02, 0.7, -7.38, 0.05, 0.03, 'metal e2b85a', { roll: -90 })
      sofa(k, 0.6, -2.0, 90, { w: 1.4, colour: 'cloth 8a5fb0', cushions: 'cloth b08fd0' }); for (const [x, z] of [[-2.6, -3], [2.4, -3], [-1.4, -7], [2.6, -5]]) pendant(k, x, z, { colour: '8a5fb0' })
      k.dog(-1.4, -8.05, 0, { name: 'Monsieur Stitch', look: LOOKS.tailor, doing: { loop: 'talk' }, lines: ['Step before the mirror and press E. We will find your style!', 'Stripes? For you? Bold. Yes.'] })
    }
  },
  // The first shop with a game in it: maps to leap through, see game/arcade.js.
  parkour: {
    closed: 'grain 3f7a86', wall: 'plaster f08a5a', base: 'slabs 5a4a6a', inner: 'paper fff0dc 0', dado: 'planks 3f7a86', trim: 'fff6e4', floor: 'planks d0a070', ceiling: 'plaster fdf2e0', height: 3.2, corner: 'round', crest: false, lamp: false,
    front: [door(0, 1.8, 1.9, { pair: '3f7a86' }), pane(-3, 2.2, 0.5, 2.05, { bars: 1 }), pane(3, 2.2, 0.5, 2.05, { bars: 1 })], left: [pane(1.6, 1.4)], right: [pane(1.6, 1.4)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.3, 'plaster f08a5a', 'fff6e4', 0.4)
      // A little run of its own on the roof: blocks up to a flag, and a dog that jumps for it.
      for (const [x, y, w, c] of [[-3.7, 0.55, 1.1, 'ffc93a'], [-2.2, 1.0, 1.0, '2eb0a8'], [3.4, 1.55, 1.7, '8a63d2']]) k.box(x, 3.3, -1.1, w, y, 1.0, c, { bevel: 0.05, solid: true }).box(x, 3.3 + y - 0.1, -1.1, w + 0.08, 0.14, 1.08, 'fff6e4', { bevel: 0.03 })
      k.bar([3.8, 4.85, -1.1], [3.8, 6.4, -1.1], 0.035, WHITE).board([[3.84, 5.8], [4.75, 6.08], [3.84, 6.36]], -1.12, -1.08, 'cloth e8483f').ball(3.8, 6.42, -1.1, 0.07, GOLD, { sides: 10 })
      const fur = 'e0a860', cream = 'fff0d4'
      k.within(0.5, 5.35, -1.1, 0, k => {
        // Seen from the side, all four paws in the air.
        k.ball(0, 0, 0, 0.42, fur, { tall: 0.78, sides: 16 }).ball(0.42, 0.1, 0, 0.32, fur, { sides: 14 }).ball(0.36, -0.08, 0, 0.27, cream, { sides: 12 }).ball(0.92, 0.42, 0, 0.36, fur, { sides: 16 }).ball(1.2, 0.33, 0, 0.17, cream, { sides: 12 }).ball(1.35, 0.4, 0, 0.055, INK, { sides: 8 })
        for (const s of [-1, 1]) { k.ball(1.12, 0.53, s * 0.2, 0.065, INK, { sides: 8 }).lathe(0.78, 0.64, s * 0.2, [[0.15, 0], [0.12, 0.2], [0, 0.44]], fur, { sides: 8, roll: 14, tip: s * 12 }); k.bar([0.45, -0.05, s * 0.15], [0.98, -0.28, s * 0.16], 0.075, fur).ball(1.02, -0.29, s * 0.16, 0.1, cream, { sides: 10 }).bar([-0.28, -0.08, s * 0.16], [-0.86, -0.3, s * 0.17], 0.085, fur).ball(-0.9, -0.31, s * 0.17, 0.1, cream, { sides: 10 }) }
        k.bar([-0.38, 0.12, 0], [-0.74, 0.46, 0], 0.06, fur).bar([-0.74, 0.46, 0], [-0.62, 0.72, 0], 0.05, cream).lathe(0.62, 0.12, 0, [[0.26, 0], [0.31, 0.04], [0.26, 0.09]], 'e8483f', { roll: -38, sides: 14 })
      }, { roll: 14, size: 1.25 })
      k.bar([0.2, 3.3, -1.1], [0.42, 4.95, -1.1], 0.05, STEEL)
    },
    out(k) {
      k.box(0, 2.42, 0.08, 7.4, 0.72, 0.1, '3f7a86').box(0, 2.36, 0.09, 7.6, 0.06, 0.14, 'ffc93a', FLAT).box(0, 3.12, 0.09, 7.6, 0.06, 0.14, 'ffc93a', FLAT).sign(0, 2.78, 0.14, 7.0, 0.6, 'LEAP & BOUNDS  PARKOUR SHOP', { as: 'sport', font: 'block', paper: '#3f7a86', ink: '#fff3d0', glow: true })
      for (let i = 0; i < 26; i++) for (const y of [2.4, 3.16]) k.ball(-3.62 + i * 0.29, y, 0.17, 0.033, `neon ffe9a0 ${i}`, { sides: 6 })
      // Paw prints up the wall: somebody was in a hurry.
      for (let i = 0; i < 6; i++) k.within(-4.55 + (i % 2) * 0.22, 0.6 + i * 0.36, 0.01, 0, k => { k.ball(0, 0, 0, 0.06, 'fff6e4', { flat: 0.2, sides: 10 }); for (let n = 0; n < 4; n++) k.ball(-0.075 + n * 0.05, 0.09 - 0.02 * abs(n - 1.5), 0, 0.022, 'fff6e4', { flat: 0.3, sides: 6 }) }, { roll: -8 })
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(s * 1.62, -0.05 + i * 0.24, 0.42, 0.44 - i * 0.1, 0.24, 0.44 - i * 0.1, ['e8483f', 'ffc93a', '3f8fe0'][i], { bevel: 0.03, solid: true })
      k.within(-3.2, -0.05, 1.5, 12, k => board(k, 'TODAY\nJUMP\nTOMORROW\nLAND'))
    },
    fill(k, h) {
      const teal = '3f7a86', foam = ['e8483f', 'ffc93a', '3f8fe0', '4cb35c', '8a63d2']
      ring(k, 0, -3.1, 1.35, 'cloth 2f5f6a', 'cloth ffc93a')
      // The map table: a small world of platforms under light, to choose where to go.
      k.drum(0, 0, -3.1, 0.42, 0.5, 'planks 3f7a86', { sides: 20, solid: true }).drum(0, 0.5, -3.1, 0.62, 0.07, 'grain e8c890', { sides: 26 }).drum(0, 0.57, -3.1, 0.52, 0.012, 'glow bfeef0', { sides: 26, bevel: 0 })
      for (let i = 0; i < 9; i++) { const a = i * 0.72, r = 0.4 - i * 0.026; k.box(r * sin(a), 0.6 + i * 0.045, -3.1 + r * cos(a), 0.13, 0.035, 0.13, foam[i % 5], { turn: i * 41, bevel: 0.01 }) }
      k.bar([0.02, 1.0, -3.1], [0.02, 1.24, -3.1], 0.007, WHITE, 6).board([[0.03, 1.13], [0.15, 1.185], [0.03, 1.24]], -3.105, -3.095, 'cloth e8483f')
      k.use('Pick a map', 'parkour', 0, 0, -3.1, 1.4)
      // The gate everybody leaves through.
      k.within(2.75, 0, -7.6, 0, k => {
        k.drum(0, 0, 0.1, 1.25, 0.14, 'slabs 5a4a6a', { sides: 28, solid: true }).drum(0, 0.14, 0.1, 1.1, 0.012, 'glow 9ae8e4', { sides: 28, bevel: 0 })
        for (let i = 0; i <= 14; i++) { const a = (i / 14 * 1.5 - 0.25) * PI; k.box(cos(a) * 1.05, 1.18 + sin(a) * 1.05 - 0.13, -0.3, 0.27, 0.27, 0.3, foam[i % 5], { roll: a * 180 / PI, bevel: 0.05 }) }
        for (const [i, c] of ['2f9aa8', '4fc0c4', '86e0d8', 'c4f4e6', 'fffbe8'].entries()) k.drum(0, 1.18, -0.38 + i * 0.012, 0.95 - i * 0.19, 0.02, `glow ${c}`, { tip: 90, sides: 30, bevel: 0 })
        k.solid(-1.3, -0.5, -0.8, -0.1, 0, 2.3).solid(0.8, -0.5, 1.3, -0.1, 0, 2.3).solid(-0.8, -0.5, 0.8, -0.3, 0, 2.3)
      })
      k.use('Pick a map', 'parkour', 2.75, 0.14, -7.0, 1.4)
      counter(k, -2.6, -6.9, 0, { w: 3.2, colour: 'planks 3f7a86', till: 1.1 }); shelf(k, -2.6, -8.6, 0, { w: 3.4, h: 1.5, of: ['hats', 'boxes', 'cloths'], rows: 4 })
      for (const [i, c] of [GOLD, 'metal c8ced4', 'metal c98a5a'].entries()) k.within(-3.75 + i * 0.36, 0.56, -6.9, 0, k => k.lathe(0, 0, 0, [[0, 0], [0.08, 0], [0.08, 0.03], [0.02, 0.05], [0.02, 0.12], [0.09, 0.2], [0.1, 0.3 - i * 0.03], [0.09, 0.3 - i * 0.03], [0, 0.16]], c, { sides: 16 }))
      mug(k, -2.2, 0.56, -6.85, 'e8483f')
      // Screens with what is on, along the left wall.
      k.within(-h.w / 2 + 0.24, 0, -5.4, 90, k => { for (const [i, c] of ['f78fb3', '9ae8e4', 'ffb050'].entries()) k.box((i - 1) * 1.15, 1.35, 0.03, 1.06, 0.72, 0.06, INK, { bevel: 0.03 }).sign((i - 1) * 1.15, 1.71, 0.07, 0.96, 0.62, ['SUGAR\nRUSH', 'HOT\nPAWS', 'TICK TOCK\nTROT'][i], { as: 'lamp', font: 'block', paper: '#' + c, ink: '#2e1e1a', glow: true }) })
      // Foam to try a jump on, and a sofa for whoever only came to watch.
      for (const [x, z, s, y, i] of [[3.9, -1.5, 0.75, 0, 0], [3.9, -2.4, 0.75, 0, 1], [3.95, -1.6, 0.6, 0.75, 2], [3.1, -1.35, 0.5, 0, 3]]) k.box(x, y, z, s, s, s, foam[i], { bevel: 0.06, solid: true })
      sofa(k, -3.7, -2.4, 90, { w: 1.7, colour: 'cloth 3f7a86', cushions: 'cloth ffc93a' }); plant(k, -4.2, -0.75, 0); plant(k, 4.3, -5.6, 0)
      picture(k, 0.2, 2.35, -8.74, 1.6, 0.6, 'MIND THE GAP', { paper: '#e8483f', ink: '#fff6e4' })
      k.within(h.w / 2 - 0.24, 0, -2.6, -90, k => { picture(k, 0, 1.6, 0, 0.8, 1.1, 'space', { draw: 'poster', frame: GOLD }); })
      for (const [x, z] of [[0, -3.1], [-2.8, -5.6], [2.75, -4.6]]) pendant(k, x, z, { from: 3.2, colour: foam[(x + 4 | 0) % 5] })
      k.dog(-2.5, -7.75, 0, { name: 'Hopper', look: LOOKS.runner, doing: { loop: 'talk' }, lines: ['Two dozen maps, all of them far too high up. Pick one at the round table!', 'Run alone against the clock, or wait there for company.', 'There is a cup every day. Same map for everybody, best time wins.', 'Falling is free. Falling is always free.'] })
      k.dog(-3.66, -2.75, 90, { name: 'Biscuit', look: LOOKS.guest, doing: { sit: 1 }, lines: ['I did the candy one. I ate the candy one.'] }, 0.3)
    }
  },
  // The kart shop, see game/race.js.
  karting: {
    closed: 'grain c23c34', wall: 'plaster f6ecd8', base: 'slabs 3a3a44', inner: 'plaster f2e6d0', dado: 'planks c23c34', trim: '2e2e38', floor: 'slabs 9a9aa2', ceiling: 'plaster fdf6e8', height: 3.3, corner: 'plain', crest: false, lamp: false,
    front: [door(-1.2, 1.9, 1.95, { pair: 'c23c34' }), pane(2.6, 3.9, 0.35, 2.15, { bars: 3 }), pane(-4.1, 1.5, 0.6, 2.05, { bars: 1 })], left: [pane(1.4, 1.5)], right: [pane(1.4, 1.5)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.4, 'plaster f6ecd8', 'c23c34', 0.4)
      // The biggest kart of the valley drives off the roof, over a ramp of its own.
      k.box(0.6, 3.4, -2.2, 2.6, 0.5, 3.2, 'planks b0824e', { solid: true, bevel: 0.03 }); for (let i = 0; i < 8; i++) for (const n of [0, 1]) k.box(-0.54 + i * 0.325, 3.63 + n * 0.13, -0.58, 0.325, 0.13, 0.04, (i + n) % 2 ? INK : WHITE, FLAT)
      k.within(0.6, 3.92, -1.7, 0, parked('e8483f'), { tip: -11, size: 2.1 })
      for (const s of [-1, 1]) k.bar([s * 4.7, 3.4, -0.5], [s * 4.7, 6.3, -0.5], 0.04, WHITE).ball(s * 4.7, 6.34, -0.5, 0.08, GOLD, { sides: 10 }).within(s * 4.7, 5.35, -0.5, 0, k => { for (let i = 0; i < 6; i++) for (let n = 0; n < 4; n++) k.box(s * -(0.14 + i * 0.2), n * 0.22 + 0.05 * sin(i * 1.1), 0.05 * sin(i), 0.205, 0.225, 0.025, (i + n) % 2 ? 'cloth 2e2e38' : 'cloth fff6e4', FLAT) })
    },
    out(k) {
      k.box(0, 2.5, 0.08, 8.6, 0.72, 0.1, '2e2e38').sign(0, 2.86, 0.14, 7.2, 0.6, 'ZOOMIES KARTING', { as: 'speed', paper: '#2e2e38', ink: '#ffd84a', glow: true })
      for (let i = 0; i < 44; i++) for (const n of [0, 1]) k.box(-5.375 + i * 0.25, 2.24 + n * 0.12, 0.03, 0.25, 0.12, 0.05, (i + n) % 2 ? '2e2e38' : 'fff6e4', FLAT)
      // Three lamps by the door: red, red, go.
      k.within(0.12, 1.15, 0.1, 0, k => { k.box(0, 0, 0, 0.26, 0.82, 0.14, '2e2e38', { bevel: 0.04 }); for (const [i, c] of ['4cff8a', 'ff5a4a', 'ff5a4a'].entries()) k.within(0, 0.16 + i * 0.25, 0.07, 0, k => k.drum(0, 0, 0, 0.09, 0.02, `glow ${c}`, { sides: 16 }), { tip: 90 }) })
      for (const [x, n] of [[-5.05, 4], [5.0, 4], [4.4, 2]]) { for (let i = 0; i < n; i++) k.lathe(x, -0.05 + i * 0.17, 0.5, [[0.17, 0.02], [0.27, 0], [0.3, 0.085], [0.27, 0.17], [0.17, 0.15]], i % 2 ? 'dirty fff6e4' : 'dirty c23c34', { sides: 18 }); k.solid(x - 0.27, 0.23, x + 0.27, 0.77, -0.05, n * 0.17) }
      k.within(-2.9, -0.05, 1.3, -10, k => board(k, 'NO SPEED\nLIMIT.\nONE DOG\nPER SEAT'))
      // Somebody left in a hurry.
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.box(1.2 + s * 0.42 + 0.18 * sin(i * 0.35), -0.052, 0.7 + i * 0.27, 0.13, 0.012, 0.28, '3a3a40', { bevel: 0, turn: 6 })
    },
    fill(k, h) {
      const red = 'c23c34', coats = ['e8483f', '2f6fd0', 'f0a81e', '3f9a5a', '8a4fc0', '2fb0b8']
      // A start line from the door to the table.
      for (let i = 0; i < 8; i++) for (const n of [0, 1, 2]) k.box(-2.08 + i * 0.25, 0, -0.75 - n * 0.25, 0.25, 0.01, 0.25, (i + n) % 2 ? '2e2e38' : 'fff6e4', FLAT)
      // The table with a track on it, six karts as small as biscuits under way.
      k.drum(-1.2, 0, -3.5, 0.46, 0.5, `planks ${red}`, { sides: 20, solid: true }).drum(-1.2, 0.5, -3.5, 0.72, 0.07, 'grain e8c890', { sides: 28 }).drum(-1.2, 0.57, -3.5, 0.64, 0.012, 'leaf 7fb85a', { sides: 28, bevel: 0 })
      const way = i => { const a = i / 40 * 2 * PI, r = 0.42 + 0.1 * sin(a * 3 + 0.6); return [-1.2 + r * cos(a), 0.592, -3.5 + r * sin(a) * 0.95] }
      for (let i = 0; i < 40; i++) k.bar(way(i), way(i + 1), 0.045, '5b5f6a', 6)
      for (const [i, c] of coats.entries()) { const [x, y, z] = way(i * 6.5 + 2), [u, , w] = way(i * 6.5 + 2.4); k.within(x, y + 0.045, z, Math.atan2(u - x, w - z) * 180 / PI, k => k.box(0, 0, 0, 0.05, 0.028, 0.085, c, { bevel: 0.008 }).ball(0, 0.04, -0.01, 0.018, 'fff0d4', { sides: 8 })) }
      k.bar([-1.2, 0.57, -3.5], [-1.2, 0.95, -3.5], 0.008, WHITE, 6); for (let i = 0; i < 4; i++) for (let n = 0; n < 3; n++) k.box(-1.17 + i * 0.05, 0.8 + n * 0.05, -3.5, 0.05, 0.05, 0.008, (i + n) % 2 ? INK : WHITE, FLAT)
      k.use('Pick a track', 'race', -1.2, 0, -3.5, 1.5)
      // In the window: this year's kart, on a stand under lamps.
      k.drum(2.7, 0, -1.9, 1.3, 0.16, 'slabs 2e2e38', { sides: 32, solid: true }).drum(2.7, 0.16, -1.9, 1.18, 0.012, 'glow ffe9b0', { sides: 32, bevel: 0 }); k.within(2.7, 0.17, -1.9, 38, parked('f0a81e'))
      k.solid(2.05, -2.6, 3.35, -1.2, 0.17, 0.85)
      // One in pieces, on the bench of the workshop.
      for (const x of [1.4, 2.5]) for (const z of [-6.2, -7.1]) k.bar([x, 0, z], [x, 0.5, z], 0.035, STEEL); k.box(1.95, 0.5, -6.65, 1.7, 0.06, 1.3, 'grain a8784a', { solid: true }); k.within(1.95, 0.5, -6.65, 90, body('3f8fe0'))
      for (const [x, z] of [[0.75, -6.3], [0.8, -6.75]]) k.within(x, 0.11, z, 0, wheel, { roll: 90 })
      for (let i = 0; i < 3; i++) k.within(4.75, 0.2 + i * 0.41, -5.2, 90, wheel); for (let i = 0; i < 3; i++) k.within(4.75, 0.2 + i * 0.41, -5.65, 90, wheel); k.solid(4.55, -5.85, 5.2, -5.0, 0, 1.2)
      k.within(h.w / 2 - 0.24, 0, -7.2, -90, k => { k.box(0, 1.1, 0.02, 2.4, 1.1, 0.04, 'planks b98a55'); for (let i = 0; i < 6; i++) { const x = -1 + i * 0.4; k.box(x, 1.72, 0.06, 0.14, 0.02, 0.05, STEEL).ware(i % 2 ? 'Wrench' : 'Hammer', x, 1.74, 0.075, { hue: HUES[i % 6], size: 1.2 }) } })
      // Helmets, one for every size of ear.
      counter(k, -3.4, -7.0, 0, { w: 3, colour: `planks ${red}`, till: 1.0 })
      k.box(-3.4, 1.25, -8.62, 3.4, 0.05, 0.34, OAK).box(-3.4, 1.85, -8.62, 3.4, 0.05, 0.34, OAK)
      for (let i = 0; i < 12; i++) { const x = -4.8 + (i % 6) * 0.56, y = i < 6 ? 1.3 : 1.9, c = coats[(i * 5) % 6]; k.lathe(x, y, -8.6, [[0.15, 0], [0.175, 0.08], [0.16, 0.2], [0.09, 0.28], [0, 0.3]], c, { sides: 18, smooth: true }).box(x, y + 0.09, -8.45, 0.22, 0.08, 0.05, INK, { bevel: 0.02 }); for (const s of [-1, 1]) k.lathe(x + s * 0.09, y + 0.24, -8.6, [[0.05, 0], [0.04, 0.05], [0, 0.13]], c, { sides: 8, roll: -s * 16 }) }
      // Who won: a podium with cups.
      for (const [x, y, n, c] of [[0, 0.42, 1, GOLD], [-0.62, 0.3, 2, 'metal c8ced4'], [0.62, 0.2, 3, 'metal c98a5a']]) k.within(-0.6 + x, 0, -8.35, 0, k => k.box(0, 0, 0, 0.6, y, 0.55, 'fff6e4', { solid: true }).sign(0, y / 2, 0.285, 0.24, 0.2, String(n), { paper: '#fff6e4', ink: '#c23c34' }).lathe(0, y, 0, [[0, 0], [0.08, 0], [0.08, 0.03], [0.02, 0.05], [0.02, 0.13], [0.1, 0.22], [0.11, 0.34], [0.1, 0.34], [0, 0.18]], c, { sides: 16 }))
      picture(k, -0.6, 2.05, -8.74, 1.9, 0.7, 'BRAKES ARE\nA SUGGESTION', { paper: '#ffd84a', ink: '#2e1e1a' })
      k.within(-h.w / 2 + 0.24, 0, -4.6, 90, k => { for (const [i, c] of ['f78fb3', 'ff9a5a', '9ae8e4'].entries()) k.box((i - 1) * 1.15, 1.35, 0.03, 1.06, 0.72, 0.06, INK, { bevel: 0.03 }).sign((i - 1) * 1.15, 1.71, 0.07, 0.96, 0.62, ['SUGAR RUSH\nHOUR', 'BEDROOM\nGRAND PRIX', 'COLD\nSTART'][i], { as: 'lamp', font: 'speed', paper: '#' + c, ink: '#2e1e1a', glow: true }) })
      sofa(k, -4.55, -2.3, 90, { w: 1.6, colour: `cloth ${red}`, cushions: 'cloth ffd84a' }); plant(k, -4.8, -0.75, 0)
      for (const [x, z] of [[-1.2, -3.5], [2.7, -1.9], [1.95, -6.65]]) pendant(k, x, z, { from: 3.3, colour: red })
      k.dog(-3.3, -7.85, 0, { name: 'Lugnut', look: LOOKS.mechanic, doing: { loop: 'talk' }, lines: ['Sixteen tracks, and four roads out into the country. Pick one at the table!', 'Hold the slide through a bend, then let go. The sparks tell you how big the push gets.', 'Step on it in the last second of the countdown. Not before. Definitely not before.', 'Alone you drive against my regulars. They have never apologised to anybody.'] })
      k.dog(-0.1, -5.3, -150, { name: 'Pit Stop', look: LOOKS.guest, doing: { loop: 'talk' }, lines: ['I can change four tyres in nine seconds. Putting them back on takes longer.'] })
    }
  },
  // The paintball shop, see game/paintball.js. It was white, once.
  paintball: {
    closed: 'grain 2f8fe0', wall: 'plaster fbf6ec', base: 'slabs 3a3a44', inner: 'plaster fbf6ec', dado: 'planks 3a5a4a', trim: '2f4a3c', floor: 'slabs a8a49a', ceiling: 'plaster fbf6ec', height: 3.3, corner: 'plain', crest: false, lamp: false,
    front: [door(-1.5, 1.9, 1.95, { pair: '2f8fe0' }), pane(2.3, 3.4, 0.45, 2.05, { bars: 2 }), pane(-4, 1.2, 0.6, 2.05, { bars: 1 })], left: [pane(1.4, 1.5)], right: [pane(1.4, 1.5)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.4, 'plaster fbf6ec', '2f4a3c', 0.4)
      // The biggest tin of paint of the valley fell over, and nobody has cleaned it up since.
      k.within(2.5, 4.7, -2.4, 0, k => {
        k.lathe(0, 0, 0, [[0, 0], [1.02, 0], [1.02, 0.1], [0.97, 0.14], [0.97, 2.3], [1.05, 2.34], [1.05, 2.46], [0.9, 2.46], [0.88, 0.3], [0, 0.3]], 'metal c8ced4', { sides: 32 }).lathe(0, 0.45, 0, [[0.985, 0], [0.985, 1.5]], 'ff5d3a', { sides: 32 }).drum(0, 1.7, 0, 0.88, 0.02, 'wet ff5d3a', { sides: 30, bevel: 0 })
        for (let i = 0; i < 10; i++) { const a = i / 10 * PI - PI / 2; k.bar([1.06 * cos(a), 2.2 + 0.5 * cos(a), 1.06 * sin(a)], [1.06 * cos(a + 0.314), 2.2 + 0.5 * cos(a + 0.314), 1.06 * sin(a + 0.314)], 0.03, STEEL, 7) }
      }, { tip: 80 })
      k.box(2.5, 3.6, -1.1, 1.9, 0.09, 2.3, 'wet ff5d3a', { bevel: 0.04 }).box(2.5, 3.9, 0.02, 2.5, 0.12, 0.34, 'wet ff5d3a', { bevel: 0.05 })
      k.solid(1.4, -4.6, 3.6, -0.4, 3.5, 5.6)
      // Somebody on the corner of the roof waits for the others to pass by.
      k.within(-3.3, 3.62, -1.0, 24, k => {
        const fur = 'fff0d4', ear = 'a8683c'
        for (const [x, y, z, r] of [[-0.75, 0, 0.3, 0.5], [0, 0, 0.55, 0.5], [0.75, 0, 0.3, 0.5], [-0.4, 0.38, 0.4, 0.42], [0.42, 0.38, 0.4, 0.42]]) k.ball(x, y + 0.16, z, r, 'cloth 8a8a5a', { tall: 0.5, sides: 14 })
        k.ball(0, 0.6, -0.35, 0.42, '3f7a4a', { tall: 1.2, sides: 16 }).ball(0, 1.2, -0.2, 0.42, fur, { sides: 18 }).ball(0, 1.08, 0.14, 0.2, fur, { sides: 12 }).ball(0, 1.16, 0.32, 0.065, INK, { sides: 8 }).box(0, 1.2, 0.08, 0.66, 0.2, 0.26, '2e2e38', { bevel: 0.08 }).box(0, 1.23, 0.2, 0.52, 0.14, 0.06, 'glow ffc21e', { bevel: 0.03 })
        for (const s of [-1, 1]) k.ball(s * 0.36, 1.32, -0.24, 0.16, ear, { tall: 1.7, sides: 10 }).bar([s * 0.36, 0.8, -0.2], [s * 0.12, 0.86, 0.42], 0.09, fur, 9)
        k.within(0, 0.72, 0.5, 180, gun('2f8fe0'), { size: 3.4 })
      })
    },
    out(k) {
      k.box(0, 2.42, 0.08, 8.2, 0.74, 0.1, '2f4a3c').sign(0, 2.79, 0.14, 7.2, 0.62, 'SPLAT HAPPENS  PAINTBALL', { as: 'splat', paper: '#2f4a3c', ink: '#fff3d0', glow: true })
      // The tin runs down the front.
      for (const [x, w, l] of [[1.5, 0.2, 0.7], [1.86, 0.3, 1.15], [2.26, 0.22, 0.6], [2.62, 0.34, 0.85], [3.04, 0.2, 1.35], [3.42, 0.3, 0.75]]) k.within(x, 3.95, 0.23, 0, k => k.board([[-w / 2, 0], [-w / 2, -l], [-w * 0.35, -l - w * 0.42], [0, -l - w * 0.6], [w * 0.35, -l - w * 0.42], [w / 2, -l], [w / 2, 0]], -0.05, 0.03, 'wet ff5d3a'))
      for (const [x, y, r, c, n] of [[-4.65, 1.5, 0.34, '2f8fe0', 1], [-2.95, 1.2, 0.42, 'ffc21e', 2], [-0.05, 1.65, 0.36, '4db04a', 3], [4.55, 1.25, 0.4, 'f27aa8', 4], [0.28, 0.75, 0.24, '8a4fc0', 5], [-3.1, 2.15, 0.2, 'ff5d3a', 6], [4.5, 2.15, 0.22, '2f8fe0', 7]]) k.within(x, y, 0.005, 0, blot(r, c, n))
      // Bags and drums to hide behind while the others are still tying their shoes.
      for (const [x, y, z] of [[3.1, 0, 1.0], [3.75, 0, 1.0], [4.4, 0, 1.0], [3.4, 0.24, 1.0], [4.08, 0.24, 1.0]]) k.ball(x, y + 0.08, z, 0.36, 'cloth b8a070', { tall: 0.42, sides: 12 })
      k.solid(2.75, 0.75, 4.75, 1.25, -0.05, 0.5)
      k.drum(-3.6, -0.05, 0.62, 0.27, 0.78, 'dirty 2f8fe0', { sides: 20, solid: true }).drum(-4.25, -0.05, 0.7, 0.27, 0.78, 'dirty ffc21e', { sides: 20, solid: true })
      k.within(0.35, -0.05, 1.35, 8, k => board(k, 'WEAR\nSOMETHING\nYOU HATE'))
    },
    fill(k, h) {
      const green = '2f4a3c', inks = ['ff5d3a', '2f8fe0', 'ffc21e', '4db04a', 'f27aa8', '8a4fc0']
      // The table with a field on it: a yellow house, a green one, a bus between them.
      k.box(-1.4, 0, -3.5, 1.5, 0.5, 0.95, `planks ${green}`, { solid: true }).box(-1.4, 0.5, -3.5, 1.7, 0.07, 1.15, 'grain e8c890').box(-1.4, 0.57, -3.5, 1.56, 0.014, 1.0, 'leaf 8fc06a', FLAT).box(-1.4, 0.58, -3.5, 0.5, 0.01, 1.0, '6a6a74', FLAT)
      for (const [x, c, r] of [[-1.98, 'ffd84d', 'c8503a'], [-0.82, '7fc4b8', '5a5a78']]) k.box(x, 0.58, -3.5, 0.26, 0.17, 0.36, c, { bevel: 0.01 }).within(x, 0.75, -3.5, 0, k => k.board([[-0.17, 0], [0.17, 0], [0, 0.12]], -0.2, 0.2, r)).box(x, 0.58, -3.31, 0.06, 0.1, 0.01, INK, FLAT)
      k.box(-1.4, 0.605, -3.42, 0.12, 0.1, 0.34, 'ffb01e', { bevel: 0.02 }).box(-1.28, 0.6, -3.8, 0.1, 0.06, 0.18, 'f27aa8', { bevel: 0.015 })
      for (const [i, [x, z]] of [[-1.68, -3.15], [-1.12, -3.1], [-1.7, -3.88], [-1.1, -3.85], [-1.52, -3.62]].entries()) k.lathe(x, 0.585, z, [[0.022, 0], [0.012, 0.03], [0.016, 0.05], [0, 0.07]], inks[i], { sides: 8 })
      k.use('Pick an arena', 'paint', -1.4, 0, -3.5, 1.5)
      // Markers on the wall, one for every taste.
      k.within(h.w / 2 - 0.24, 0, -5.4, -90, k => { k.box(0, 0.95, 0.02, 3.7, 1.5, 0.04, 'planks b98a55'); for (let i = 0; i < 12; i++) { const x = -1.42 + (i % 4) * 0.95, y = 1.24 + (i / 4 | 0) * 0.45; k.box(x + 0.02, y - 0.075, 0.09, 0.4, 0.02, 0.1, OAK, FLAT).within(x + 0.05, y, 0.1, 90, gun(inks[(i * 5 + 1) % 6]), { size: 1.75 }) } })
      counter(k, 3.0, -4.4, -90, { w: 3.0, colour: `planks ${green}`, till: 0.9 })
      for (const [i, c] of inks.slice(0, 4).entries()) k.within(2.98, 0.56, -5.45 + i * 0.27, 0, k => { k.lathe(0, 0, 0, [[0, 0], [0.09, 0], [0.105, 0.2], [0.09, 0.2], [0.08, 0.12]], 'glass d8ecf0', { sides: 14 }); for (let n = 0; n < 9; n++) k.ball(0.055 * cos(n * 2.4) * (n % 3) / 2, 0.05 + n * 0.014, 0.055 * sin(n * 2.4) * (n % 3) / 2, 0.032, c, { sides: 8 }) })
      // Three to practise on. They have seen worse.
      for (const [i, x] of [-3.6, -2.1, -0.6].entries()) k.within(x, 0, -8.1, 0, k => {
        k.box(0, 0, 0, 0.5, 0.05, 0.4, OAK).bar([0, 0, -0.03], [0, 0.6, -0.03], 0.035, OAK).within(0, 1.05, 0, 0, k => { for (const [r, c] of [[0.55, 'fff6e4'], [0.42, 'c23c34'], [0.29, 'fff6e4'], [0.15, 'c23c34']]) k.drum(0, 0, (0.55 - r) * 0.06, r, 0.05, c, { tip: 90, sides: 30, bevel: 0 }) })
        for (const [a, r, s] of [[1, 0.38, 0.13], [2.7, 0.3, 0.17], [4.4, 0.42, 0.12], [5.6, 0.2, 0.1]]) k.within(cos(a + i) * r, 1.05 + sin(a + i) * r, 0.085, 0, blot(s, inks[(i * 2 + (a | 0)) % 6], i + a))
        k.solid(-0.5, -0.2, 0.5, 0.15, 0, 1.6)
      })
      for (const [x, y, r, c, n] of [[-4.3, 1.9, 0.3, 'ffc21e', 1], [-2.85, 2.35, 0.36, '2f8fe0', 2], [-1.35, 1.95, 0.32, 'f27aa8', 3], [0.3, 1.4, 0.4, '4db04a', 4], [1.0, 2.3, 0.26, 'ff5d3a', 5], [1.4, 1.2, 0.3, '8a4fc0', 6], [4.0, 2.2, 0.32, 'ffc21e', 8]]) k.within(x, y, -8.755, 0, blot(r, c, n))
      k.within(-h.w / 2 + 0.24, 0, -4.6, 90, k => { for (const [i, c] of ['ffd84d', '9ae8e4', 'ff9a5a'].entries()) k.box((i - 1) * 1.15, 1.35, 0.03, 1.06, 0.72, 0.06, INK, { bevel: 0.03 }).sign((i - 1) * 1.15, 1.71, 0.07, 0.96, 0.62, ['NAP TOWN', 'SHIPMEANT', 'CASUAL\nFRIDAY'][i], { as: 'lamp', font: 'stencil', paper: '#' + c, ink: '#2e1e1a', glow: true }) })
      // A rail of overalls, washed. Mostly.
      for (const z of [-7.6, -5.9]) k.bar([4.35, 0, z], [4.35, 0.01, z], 0.02, STEEL)
      sofa(k, -4.1, -1.9, 90, { w: 1.6, colour: `cloth ${green}`, cushions: 'cloth ffc21e' }); plant(k, -4.45, -0.65, 0)
      for (const [x, z, c] of [[0.9, -7.9, '2f8fe0'], [1.5, -8.1, 'ff5d3a'], [1.25, -7.4, '4db04a']]) k.drum(x, 0, z, 0.26, 0.6, `dirty ${c}`, { sides: 18, solid: true })
      picture(k, 2.0, 2.0, -8.74, 1.3, 0.62, 'IT WASHES OUT\n(EVENTUALLY)', { paper: '#ffd84a', ink: '#2e1e1a' })
      for (const [x, z] of [[-1.4, -3.5], [2.2, -2.2], [-2.0, -6.6]]) pendant(k, x, z, { from: 3.3, colour: 'ff5d3a' })
      k.dog(3.85, -4.0, -90, { name: 'Dab', look: LOOKS.mechanic, doing: { loop: 'talk' }, lines: ['Eight arenas, two and a half minutes each. Whoever paints the most wins. Pick one at the table!', 'Three hits and you are out for a moment. One to the head does it at once.', 'A sponge wipes you clean, the bolt makes you quick, the three balls make you three times the problem.', 'Alone you meet my regulars. They learn. I wish they would learn to pay.'] })
      k.dog(-0.3, -5.6, 200, { name: 'Smudge', look: LOOKS.guest, doing: { loop: 'talk' }, lines: ['I came in here white all over.', 'That one house in Nap Town? I have never left it alive. Clean, I mean. Never left it clean.'] })
    }
  },
  // The dodgeball hall, see game/dodgeball.js.
  dodgeball: {
    closed: 'grain 3a5f9a', wall: 'brick c8705a', base: 'slabs 4a4a58', inner: 'plaster f6ecd8', dado: 'planks 3a5f9a', trim: 'fff6e4', floor: 'planks d8a462', ceiling: 'plaster fdf6e8', height: 3.3, corner: 'plain', crest: false, lamp: false,
    front: [door(1.3, 1.9, 1.95, { pair: '3a5f9a' }), pane(3.7, 1.5, 0.6, 2.05, { bars: 1 })], left: [pane(1.4, 1.5)], right: [pane(1.4, 1.5)],
    top(k, h) {
      flatRoof(k, h.w, h.d, 3.4, 'brick c8705a', 'fff6e4', 0.4)
      // The ball that came down on the roof, and the one that still owes the front an apology.
      k.within(2.6, 3.5, -4.6, 25, k => { k.ball(0, 1.45, 0, 1.55, 'matt e2483f', { sides: 34 }); for (const t of [0, 90]) k.within(0, 1.45, 0, t, k => k.lathe(0, -0.05, 0, [[1.557, 0], [1.566, 0.05], [1.557, 0.1]], '8f2420', { sides: 44 }), { tip: 90 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + 0.3; k.box(1.25 * cos(a), 0.02, 1.25 * sin(a), 0.42, 0.12, 0.3, 'slabs b9b0a0', { turn: i * 47, tip: 14 }) } }).solid(1.5, -5.7, 3.7, -3.5, 3.5, 6.2)
      // Whoever ducks, wins. In plaster, on the corner of the roof, for ever.
      k.within(-2.9, 3.62, -1.1, 14, k => {
        const fur = 'ffe2ac', ear = 'a8683c'
        k.box(0, 0, 0, 1.7, 0.16, 1.5, 'fff6e4', { bevel: 0.03 }).ball(0, 0.62, -0.22, 0.52, '3a6fc0', { tall: 0.86, sides: 20 }).ball(0, 0.86, 0.36, 0.42, fur, { sides: 20 }).ball(0, 0.74, 0.7, 0.19, fur, { sides: 12 }).ball(0, 0.82, 0.87, 0.062, INK, { sides: 8 })
        k.lathe(0, 0.96, 0.34, [[0.428, 0], [0.436, 0.05], [0.424, 0.1]], 'cloth e2483f', { sides: 22 })
        for (const s of [-1, 1]) k.ball(s * 0.36, 1.0, 0.14, 0.15, ear, { tall: 1.5, sides: 10 }).bar([s * 0.42, 0.62, -0.1], [s * 0.52, 1.1, 0.2], 0.1, fur, 9).bar([s * 0.52, 1.1, 0.2], [s * 0.16, 1.3, 0.34], 0.1, fur, 9).ball(s * 0.16, 1.32, 0.35, 0.13, fur, { sides: 10 }).ball(s * 0.4, 0.24, 0.3, 0.2, fur, { tall: 0.7, sides: 10 }).bar([s * 0.1, 0.97, 0.75], [s * 0.24, 0.93, 0.7], 0.022, INK, 6)
      })
    },
    out(k) {
      k.box(0, 2.42, 0.08, 7.4, 0.74, 0.1, '3a5f9a').sign(0, 2.79, 0.14, 6.6, 0.62, 'DUCK & COVER  DODGEBALL', { as: 'sport', font: 'slab', paper: '#3a5f9a', ink: '#fff6e4', glow: true })
      k.within(-2.45, 1.32, 0.02, 0, k => {
        // It stuck. Cracks all around, a plaster on the worst of them.
        for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI + 0.2 * sin(i * 3), r = 1.05 + 0.32 * sin(i * 5.3); k.board([[0.6 * cos(a - 0.09), 0.6 * sin(a - 0.09)], [r * cos(a), r * sin(a)], [0.6 * cos(a + 0.09), 0.6 * sin(a + 0.09)]], 0, 0.014, '5a2e28') }
        k.ball(0, 0, 0.12, 0.74, 'matt e2483f', { sides: 30, flat: 0.8 }); k.lathe(0, 0, 0.09, [[0.742, 0], [0.75, 0.03], [0.742, 0.06]], '8f2420', { sides: 34, tip: 90 })
        k.box(0.98, -0.72, 0.03, 0.62, 0.2, 0.03, 'cloth f2c8a0', { bevel: 0.01, roll: 28 }).box(0.98, -0.7, 0.045, 0.2, 0.16, 0.02, 'cloth ffe8cc', { bevel: 0.01, roll: 28 })
      }).solid(-3.15, 0, -1.75, 0.68, 0.55, 2.05)
      // Balls nobody came back for.
      for (const [x, z, r, c] of [[-4.5, 0.55, 0.2, 'e2483f'], [-4.05, 0.85, 0.17, 'f08a3a'], [4.75, 0.6, 0.22, 'e2483f']]) k.ball(x, r - 0.05, z, r, `matt ${c}`, { sides: 18 })
      k.within(-0.35, -0.05, 1.35, 8, k => board(k, 'MIND\nYOUR\nHEAD'))
    },
    fill(k, h) {
      const blue = '3a5f9a', red = 'e2483f'
      const ball = (x, y, z, r = 0.14, c = red) => k.ball(x, y + r, z, r, `matt ${c}`, { sides: 18 })
      // The lines of a hall that was larger once.
      k.box(1.3, 0, -4.4, 0.07, 0.008, 8.6, 'fff6e4', FLAT).lathe(1.3, 0, -3.6, [[1.52, 0], [1.52, 0.009], [1.44, 0.009]], 'fff6e4', { sides: 40 })
      // The table with a court on it, six dogs as big as skittles, and the smallest ball of the valley.
      k.box(1.3, 0, -3.6, 1.5, 0.5, 0.95, `planks ${blue}`, { solid: true }).box(1.3, 0.5, -3.6, 1.7, 0.07, 1.15, 'grain e8c890').box(1.3, 0.57, -3.6, 1.5, 0.014, 0.95, 'planks d8a462', FLAT).box(1.3, 0.584, -3.6, 0.015, 0.003, 0.95, 'fff6e4', FLAT)
      for (const [i, [x, z]] of [[0.78, -3.3], [0.7, -3.65], [0.9, -3.9], [1.72, -3.35], [1.9, -3.6], [1.76, -3.92]].entries()) k.lathe(x, 0.584, z, [[0.03, 0], [0.018, 0.045], [0.024, 0.07], [0, 0.1]], i < 3 ? red : '3f7fd0', { sides: 10 })
      for (const [x, y, z] of [[1.34, 0.7, -3.56], [1.2, 0.584, -3.85], [1.42, 0.584, -3.28]]) ball(x, y, z, 0.022)
      for (const s of [-1, 1]) k.box(1.3, 0.58, -3.6 + s * 0.5, 1.6, 0.09, 0.03, '3f7fd0', { bevel: 0.008 })
      k.use('Pick a court', 'dodge', 1.3, 0, -3.6, 1.5)
      // Balls by the shelf, balls in a cage, balls everywhere.
      k.within(-h.w / 2 + 0.24, 0, -4.3, 90, k => {
        for (const y of [0.35, 0.95, 1.55]) { k.box(0, y, 0.2, 3.4, 0.05, 0.36, OAK); for (let i = 0; i < 9; i++) if ((i * 7 + y * 20 | 0) % 6) k.ball(-1.48 + i * 0.37, y + 0.21, 0.2, 0.16, `wet ${['e2483f', 'e2483f', 'f08a3a', 'e2483f', 'ffc93a'][(i + y * 9 | 0) % 5]}`, { sides: 16 }) }
        for (const x of [-1.72, 0, 1.72]) k.box(x, 0, 0.2, 0.06, 1.95, 0.38, OAK); k.solid(-1.75, 0, 1.75, 0.4, 0, 1.95)
      })
      k.within(-3.6, 0, -7.7, 0, k => {
        for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * 0.6, 0, b * 0.5], [a * 0.6, 1.15, b * 0.5], 0.025, STEEL)
        for (const y of [0.1, 0.45, 0.8, 1.13]) { for (const b of [-1, 1]) k.bar([-0.6, y, b * 0.5], [0.6, y, b * 0.5], 0.014, STEEL, 6); for (const a of [-1, 1]) k.bar([a * 0.6, y, -0.5], [a * 0.6, y, 0.5], 0.014, STEEL, 6) }
        for (let i = 0; i < 18; i++) k.ball(-0.4 + (i % 3) * 0.4 + 0.03 * sin(i * 3), 0.26 + (i / 6 | 0) * 0.33, i % 6 < 3 ? -0.24 : 0.22, 0.185, `wet ${i % 7 === 3 ? 'ffc93a' : red}`, { sides: 16 })
        k.solid(-0.64, -0.54, 0.64, 0.54, 0, 1.2)
      })
      // Three made of wood to practise on, and what practice does to a wall.
      for (const [i, x] of [-1.7, -0.2, 1.3].entries()) k.within(x, 0, -8.2, 0, k => {
        const c = ['ffd45a', 'f6c8a0', 'b9b8c4'][i]
        k.box(0, 0, 0, 0.6, 0.05, 0.4, OAK).bar([0, 0, 0], [0, 0.5, 0], 0.035, OAK).board([[-0.2, 0.45], [0.2, 0.45], [0.24, 0.8], [0.14, 1.0], [-0.14, 1.0], [-0.24, 0.8]], -0.02, 0.02, ['3f7fd0', 'e2483f', '4cb35c'][i])
        k.within(0, 1.22, 0, 0, k => k.drum(0, -0.02, 0, 0.27, 0.05, c, { tip: 90, sides: 24, bevel: 0.01 })); for (const s of [-1, 1]) k.board([[s * 0.1, 1.42], [s * 0.3, 1.36], [s * 0.27, 1.72]].sort((a, b) => s * (a[0] - b[0])), -0.02, 0.02, c).ball(s * 0.1, 1.27, 0.04, 0.035, INK, { sides: 8 })
        k.ball(0, 1.15, 0.05, 0.045, INK, { sides: 8 }).solid(-0.28, -0.12, 0.28, 0.12, 0, 1.6)
      })
      for (const [x, y, r] of [[-2.4, 2.1, 0.2], [-0.9, 1.9, 0.17], [0.5, 2.3, 0.2], [2.2, 1.6, 0.18], [2.5, 2.35, 0.21]]) k.within(x, y, -8.755, 0, k => k.lathe(0, 0, 0, [[r, 0], [r, 0.008], [r * 0.72, 0.008]], 'd8a898', { sides: 24, tip: 90 }))
      counter(k, 3.5, -5.6, -90, { w: 2.8, colour: `planks ${blue}`, till: 0.8 })
      // Lockers. One of them is never opened.
      for (let i = 0; i < 4; i++) k.within(2.9 + i * 0.52, 0, -8.5, 0, k => { k.box(0, 0, 0, 0.5, 1.9, 0.5, `metal ${['3f7fd0', 'e2483f', '3f7fd0', 'ffc93a'][i]}`, { bevel: 0.02, solid: true }); for (let n = 0; n < 3; n++) k.box(0, 1.5 + n * 0.09, 0.252, 0.26, 0.03, 0.01, INK, FLAT); k.ball(0.17, 0.95, 0.27, 0.03, STEEL, { sides: 8 }) })
      k.within(4.46, 1.05, -8.23, 0, k => k.sign(0, 0, 0.012, 0.36, 0.3, 'LUNCH\n(2009)', { as: 'note', paper: '#fff6e4', ink: '#c23c34' }))
      k.within(h.w / 2 - 0.24, 0, -2.2, -90, k => { k.box(0, 1.5, 0.03, 2, 0.95, 0.08, '2b2735', { bevel: 0.03 }).sign(0, 1.98, 0.08, 1.84, 0.8, 'HOME 07 · AWAY 06\nDUCKED 212', { as: 'dots', paper: '#2b2735', ink: '#ffb43a', glow: true }) })
      k.box(-4.1, 0.34, -1.2, 0.36, 0.07, 1.6, 'grain c8965a').solid(-4.28, -2, -3.92, -0.4, 0, 0.41); for (const z of [-1.8, -0.6]) k.box(-4.1, 0, z, 0.3, 0.34, 0.08, STEEL)
      plant(k, 4.4, -0.7, 0); picture(k, -4.7 + 1.35, 2.35, -8.74, 1.5, 0.62, 'ONE HIT\nAND YOU SIT', { paper: '#ffd84a', ink: '#2e1e1a' })
      for (const [x, z] of [[1.3, -3.6], [-2.4, -5.8], [-1.6, -2.2]]) pendant(k, x, z, { from: 3.3, colour: red })
      k.dog(4.3, -5.3, -90, { name: 'Flinch', look: LOOKS.lifter, doing: { loop: 'talk' }, lines: ['Six courts, two minutes each. Walk over a ball and it is yours. Hold to swing, let go to throw. Pick one at the table!', 'One hit and you are out for a moment. A ball that touched the floor bites nobody.', 'Paws empty and a ball coming? Press at the right moment and you catch it. Then they are out.', 'I have never been hit. I have also never opened my eyes in there.'] })
      k.dog(-1.5, -5.4, 165, { name: 'Dodger', look: LOOKS.runner, doing: { loop: 'talk' }, lines: ['Duck, dip, dive and… what was the fifth one again?', 'The swimming pool one is dry. I dived anyway.'] })
    }
  },
  cottage: {
    closed: 'grain 4f8a5a', wall: 'plaster f3e8cc', base: 'slabs a89c88', inner: 'paper f8ebcc 2', dado: 'planks a8784a', trim: 'grain 7a4a2c', floor: 'planks a8743f', over: 'wood', corner: 'plain', crest: false, beams: ['beams', 'grain 7a4a2c'], drapes: 'cloth e8a0a8',
    front: [door(0.9, 1.3, 1.7, { leaf: 'planks 4f8a5a' }), pane(-2.4, 1.6, 0.62, 1.8, { shut: 'planks 4f8a5a', box: true })], left: [pane(-2.2, 1.3, 0.62, 1.8, { shut: 'planks 4f8a5a' }), pane(2, 1.3, 0.62, 1.8, { shut: 'planks 4f8a5a' })], right: [pane(2, 1.3, 0.62, 1.8, { shut: 'planks 4f8a5a' })], back: [pane(-2, 1.5, 0.62, 1.8, { shut: 'planks 4f8a5a', box: true })],
    top(k, h) { gable(k, h.w, h.d, 2.9, 2.9, 'tiles c9a050', 'plaster f3e8cc', 'grain 7a4a2c', { over: 0.55, attic: 'back' }); k.solid(2.68, -4.92, 3.52, -4.08, 3.0, 5.8); k.box(3.1, 2.4, -4.5, 0.8, 3.3, 0.8, 'brick a8674a').box(3.1, 5.7, -4.5, 0.92, 0.1, 0.92, 'slabs c8bfae').drum(3.1, 5.8, -4.5, 0.15, 0.25, 'c8683f'); k.smoke(3.1, 6.1, -4.5); k.box(0, 3.7, 0.02, 0.8, 0.8, 0.06, 'grain 7a4a2c').box(0, 3.76, 0.04, 0.66, 0.66, 0.05, 'glass 5b6f86') },
    out(k) {
      flowers(k, -2.4, -0.05, 0.5, 1.8); flowers(k, 3.2, -0.05, 0.5, 1.8, ['f6c945', 'ffffff', '9f7fd0'])
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) if (i !== 4) k.box(-4 + i, -0.05, 2.35, 0.09, 0.5, 0.05, 'fff8ec', { bevel: 0.012 })
      for (const s of [-1, 1]) for (const y of [0.1, 0.3]) k.box(s * 2.5, y, 2.35, 3, 0.05, 0.03, 'fff8ec').solid(s * 2.5 - 1.5, 2.32, s * 2.5 + 1.5, 2.38, -0.05, 0.45)
      k.box(1.3, -0.05, 2.7, 0.06, 0.55, 0.06, OAK).box(1.3, 0.48, 2.7, 0.24, 0.2, 0.36, 'c7352a').ball(1.3, 0.68, 2.7, 0.12, 'c7352a', { flat: 1.5, tall: 0.6 })
    },
    fill(k, h, inner, trim) {
      part(k, -4.26, -5.4, 4.26, -5.4, 2.9, [door(-1.6, 1.2, 1.7)], inner, trim, 'planks a8784a'); part(k, 1.2, -8.76, 1.2, -5.47, 2.9, [door(0.7, 1.1, 1.7)], inner, trim, 'planks a8784a')
      // The hearth.
      k.box(3.9, 0, -3.1, 0.55, 1.2, 1.7, 'brick a8674a', { solid: true }).box(3.75, 1.2, -3.1, 0.9, 0.08, 1.95, 'grain 7a4a2c').box(3.95, 1.28, -3.1, 0.45, 1.6, 1.2, 'brick a8674a').box(3.6, 0.1, -3.1, 0.06, 0.62, 0.95, '2a1c1c', { bevel: 0 }); for (const z of [-3.35, -3.1, -2.85]) k.ball(3.56, 0.28, z, 0.13, `neon ff9a30 ${z * 9}`, { tall: 1.7, sides: 8 }); k.bar([3.5, 0.13, -3.5], [3.5, 0.17, -2.7], 0.05, DARK).bar([3.52, 0.2, -3.4], [3.5, 0.13, -2.75], 0.045, DARK)
      picture(k, 0, 1.5, -5.32, 1.0, 0.75, 'bone', { draw: 'child' }); mug(k, 3.6, 1.28, -2.5, 'd8707f'); k.ware('Vase', 3.55, 1.28, -3.75, { hue: HUES[6] }); k.ware('Flowers', 3.55, 1.33, -3.75); k.ware('Candle', 3.55, 1.28, -3.3); k.ware('Book', 3.6, 1.28, -2.85, { turn: -80, hue: '8a5fb0' })
      ring(k, 1.6, -3.0, 1.2, 'cloth c7584a', 'cloth f3e6cc'); sofa(k, 0.2, -3.1, 90, { w: 1.7, colour: 'cloth 4f7a8a', cushions: 'cloth e6b23a' }); chair(k, 2.0, -4.6, 0, { pad: 'cloth c7584a' })
      // The kitchen corner.
      counter(k, -3.9, -2.4, 90, { w: 3.2, colour: 'planks 5f9a8a', top: PALE }); k.box(-3.9, 0.565, -3.4, 0.44, 0.02, 0.5, '3a3a40'); k.ware('Teapot', -3.9, 0.585, -3.52, { hue: 'd9483f', turn: 60 }); k.ware('Pan', -3.88, 0.585, -3.2, { turn: 100 }); plate(k, -3.85, 0.56, -1.6, 'Cookie'); k.ware('Loaf', -3.9, 0.56, -2.3, { turn: 80 }); mug(k, -3.85, 0.56, -2.75, '5f9a8a'); k.within(-4.2, 0, -2.4, 90, k => shelf(k, 0, 0, 0, { w: 2.4, h: 0.5, d: 0.16, y: 1.95, rows: 1, of: ['jars'], back: false }))
      table(k, -1.9, -1.6, 0, { w: 1.1, d: 0.8 }); chair(k, -1.9, -0.95, 180); chair(k, -1.9, -2.25, 0); k.ware('Bowl', -1.9, 0.48, -1.6, { hue: '5fa0c8', size: 1.5 }); for (let i = 0; i < 3; i++) k.ware(['Apple', 'Pear', 'Orange'][i], -1.9 + 0.05 * sin(i * 2.1), 0.505, -1.6 + 0.05 * cos(i * 2.1), { turn: i * 80 }); plate(k, -1.62, 0.48, -1.42, 'Loaf'); mug(k, -2.2, 0.48, -1.7, 'd8708f')
      bed(k, -3.4, -8.0, 0, { quilt: 'cloth d8708f' }); k.box(-2.5, 0, -8.5, 0.4, 0.42, 0.35, OAK, { solid: true }).drum(-2.5, 0.42, -8.5, 0.06, 0.03, 'metal c8a050').lathe(-2.5, 0.55, -8.5, [[0.13, 0], [0.08, 0.15], [0, 0.16]], 'fff3d0').bar([-2.5, 0.44, -8.5], [-2.5, 0.6, -8.5], 0.012, 'metal c8a050'); rug(k, -1.8, -7.2, 1.6, 1.4, 'cloth 7fae7a'); shelf(k, -0.2, -8.6, 0, { w: 1.6, h: 1.2, of: ['books', 'cloths'], rows: 3 })
      // The bath, next to the bedroom.
      k.within(2.9, 0, -7.2, 0, k => { k.box(0, 0.08, 0, 1.0, 0.42, 1.9, 'ffffff', { bevel: 0.07 }).box(0, 0.44, 0, 0.8, 0.05, 1.7, 'wet 8fd0e0').solid(-0.5, -0.95, 0.5, 0.95, 0, 0.5); for (let i = 0; i < 14; i++) k.ball(-0.3 + (i * 37 % 60) / 100, 0.52, -0.7 + i * 0.1, 0.09, 'ffffff', { sides: 8 }) })
      for (const [x, z] of [[1.4, -3], [-1.9, -1.6], [-2, -7.4], [2.9, -7.2]]) pendant(k, x, z, { colour: 'cloth e6b23a' })
      k.dog(0.24, -3.45, 90, { name: 'Granny Woolf', look: LOOKS.granny, doing: { sit: 1, loop: 'talk' }, lines: ['What big ears you have!', 'Warm your paws, dear. The kettle is always on.', 'In my day we WALKED up that mountain. In snow. Both ways.'] }, 0.3)
    }
  },
  garage: {
    closed: 'grain 4a5a68', wall: 'brick 9a5a44', base: 'slabs 8a8a90', inner: 'plaster d8d4c8', trim: '4a5a68', floor: 'slabs 8f8d8a', height: 3.3, over: 'brick', crest: false,
    front: [door(-0.9, 5.6, 2.75), pane(3.7, 1.4, 0.7, 1.9)], right: [pane(0, 2)],
    top(k, h) { flatRoof(k, h.w, h.d, 3.4, 'brick 9a5a44', '4a5a68', 0.4); k.solid(-0.62, -0.55, 0.62, -0.25, 3.68, 4.92); k.within(0, 4.3, -0.4, 0, k => { k.lathe(0, 0, 0, [[0.42, -0.14], [0.62, -0.1], [0.66, 0], [0.62, 0.1], [0.42, 0.14], [0.38, 0]], '2b2830', { tip: 90, sides: 22 }).lathe(0, 0, 0, [[0, -0.05], [0.4, -0.06], [0.4, 0.06], [0, 0.05]], STEEL, { tip: 90, sides: 14 }) }) },
    out(k) {
      k.box(-0.9, 2.95, 0.07, 5.4, 0.5, 0.08, '4a5a68').sign(-0.9, 3.2, 0.12, 5.2, 0.42, 'GARAGE · TYRES · TREATS', { as: 'speed', paper: '#4a5a68', ink: '#ffd84a' })
      k.within(4.2, -0.05, 2.2, 0, k => k.box(0, 0, 0, 0.55, 0.12, 0.55, 'slabs b9b0a0').box(0, 0.12, 0, 0.42, 0.95, 0.32, 'd9483f', { bevel: 0.04, solid: true }).box(0, 0.72, 0.165, 0.3, 0.2, 0.01, 'glow d8f0c8').ball(0, 1.22, 0, 0.15, 'glow fff3d0').bar([0.21, 0.7, 0], [0.32, 0.35, 0.05], 0.02, '2b2830').bar([0.32, 0.35, 0.05], [0.23, 0.55, 0.12], 0.02, '2b2830'))
      for (let i = 0; i < 3; i++) k.lathe(-4.5, -0.05 + i * 0.17, 0.6, [[0.2, 0.02], [0.32, 0], [0.36, 0.085], [0.32, 0.17], [0.2, 0.15]], '2b2830', { sides: 18 }); k.solid(-4.78, 0.32, -4.22, 0.88, -0.05, 0.46)
    },
    fill(k) {
      counter(k, 1.2, -9.4, 0, { w: 5, colour: 'planks 6a5a4a', top: 'grain a8784a' }); k.box(1.2, 1.05, -9.72, 4.8, 1.15, 0.04, 'planks b98a55')
      for (let i = 0; i < 9; i++) { const x = -0.9 + i * 0.52; k.box(x, 1.42, -9.68, 0.14, 0.02, 0.05, STEEL).ware(i % 2 ? 'Wrench' : 'Hammer', x, 1.44, -9.665, { hue: HUES[i % 6], size: 1.25 }) }
      k.ware('Wrench', 0.9, 0.56, -9.3, { tip: 90, turn: 40 }); k.ware('Hammer', 3.2, 0.56, -9.3, { tip: 90, turn: -60, hue: 'd9483f' }); mug(k, -0.6, 0.56, -9.4, 'e6b23a')
      k.box(2.6, 0.56, -9.4, 0.5, 0.24, 0.3, 'd9483f').bar([2.4, 0.86, -9.4], [2.8, 0.86, -9.4], 0.018, STEEL); k.box(0.2, 0.56, -9.35, 0.24, 0.2, 0.2, '4a5a68').box(0.2, 0.7, -9.2, 0.3, 0.1, 0.1, '4a5a68')
      // The lift, marked out for whatever wants mending.
      lift(k, -0.9, -4.6)
      for (const x of [-2.3, 0.5]) k.box(x, 0, -3.9, 0.12, 0.008, 6, 'ffe36a', { bevel: 0 })
      for (const [x, z] of [[-4.4, -8.6], [-4.4, -7.7], [-4.4, -6.8]]) { for (let i = 0; i < 4; i++) { const y = i * 0.17, u = x + 0.02 * Math.sin(i * 2.7 + z), v = z + 0.02 * Math.cos(i * 3.1); k.lathe(u, y, v, [[0.19, 0.16], [0.19, 0.01], [0.21, 0], [0.31, 0.004], [0.348, 0.03], [0.35, 0.14], [0.31, 0.166], [0.21, 0.17], [0.19, 0.16]], '2b2830', { sides: 24 }); for (let n = 0; n < 24; n++) k.box(u + 0.347 * Math.sin(n * PI / 12), y + 0.03 + 0.055 * (n % 2), v + 0.347 * Math.cos(n * PI / 12), 0.055, 0.055, 0.02, '3d3942', { ...FLAT, turn: n * 15 }) }; k.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 0.68) }
      for (const [z, c] of [[-1.6, '3f7fbf'], [-2.3, 'd9483f']]) k.drum(4.4, 0, z, 0.26, 0.72, c, { sides: 18, solid: true }).drum(4.4, 0.24, z, 0.27, 0.03, c, { sides: 18 }).drum(4.4, 0.48, z, 0.27, 0.03, c, { sides: 18 })
      shelf(k, 4.6, -7, -90, { w: 2.4, h: 1.5, of: ['boxes', 'tins', 'bottles'], colour: STEEL }); sofa(k, 4.3, -4.4, -90, { w: 1.4, colour: 'cloth 6a5a4a', cushions: 'cloth 8a745c' })
      for (const z of [-2.5, -6.5]) for (const x of [-2.5, 1.6]) k.within(0, 0.4, 0, 0, () => strip(k, x, z, 1.6))
      picture(k, -3.2, 1.7, -9.74, 1.3, 0.9, 'truck', { draw: 'poster' })
      k.dog(3.0, -3.0, -40, { name: 'Sprocket', keeper: 'car', look: LOOKS.mechanic, doing: { loop: 'talk' }, lines: ['On grass she slides like butter. Steer early, brake earlier.', 'Muddy? Drive her through the lake\'s edge.'] })
      k.ware(ROPE, 1.4, 0.56 + 0.05, -9.35); k.ware(LIGHTER, 1.9, 0.56 + 0.026, -9.3)
    }
  },
  hangar: {
    wall: 'metal b8c4c0', base: 'slabs a8a29a', inner: 'metal c8d0cc', trim: 'd8803a', floor: 'slabs a8a49c', height: 4.2, over: 'metal', corner: 'plain', crest: false, ceiling: 'metal c8d0cc',
    front: [door(0, 13, 3.7)], left: [pane(0, 3, 1, 2.4)], right: [pane(0, 3, 1, 2.4)],
    top(k, h) {
      // A barrel of a roof.
      const n = 10, r = h.w / 2 + 0.3, rise = 2.2, at = i => [-r * cos(i / n * PI), 4.25 + rise * sin(i / n * PI)]
      for (let i = 0; i < n; i++) { const [a, b] = [at(i), at(i + 1)]; k.board([a, b, [b[0], b[1] + 0.12], [a[0], a[1] + 0.12]], -h.d - 0.25, 0.25, i % 2 ? 'metal a8b8b4' : 'metal b4c2be'); }
      k.roof(-h.d - 0.25, 0.25, 4.2, Array.from({ length: n + 1 }, (_, i) => { const [x, y] = at(i); return [x, y + 0.12] }))
      k.board(Array.from({ length: n + 1 }, (_, i) => at(n - i)), -0.2, 0, 'metal b8c4c0').board(Array.from({ length: n + 1 }, (_, i) => at(n - i)), -h.d, -h.d + 0.2, 'metal b8c4c0')
    },
    out(k) {
      k.sign(0, 5.0, 0.03, 9, 1.0, 'SUNVALE AIRFIELD', { as: 'steel', font: 'stencil', paper: '#b8c4c0', ink: '#a8502a' })
      k.bar([9.6, -0.1, 1.2], [9.6, 3.6, 1.2], 0.05, 'ffffff').solid(9.5, 1.1, 9.7, 1.3, 0, 3.6); for (let i = 0; i < 5; i++) k.lathe(9.6 + 0.05 + i * 0.32, 3.5, 1.2, [[0.24 - i * 0.025, 0], [0.24 - (i + 1) * 0.025, 0.32]], i % 2 ? 'cloth ffffff' : 'cloth e8602a', { roll: -96, sides: 12 }).lathe(9.6 + 0.05 + i * 0.32, 3.5, 1.2, [[0.235 - (i + 1) * 0.025, 0.32], [0.235 - i * 0.025, 0]], i % 2 ? 'cloth e0e0e0' : 'cloth c85020', { roll: -96, sides: 12 })
    },
    fill(k) {
      table(k, 6.8, -9.6, 0, { w: 2.2, d: 0.9 }); chair(k, 6.8, -8.9, 180); mug(k, 6.15, 0.48, -9.85, 'e0803a'); k.ware('Pencil', 6.9, 0.496, -9.45, { tip: 90, turn: 60 }); k.box(6.8, 0.485, -9.6, 1.5, 0.01, 0.7, 'c8dca8').box(6.4, 0.5, -9.5, 0.4, 0.008, 0.03, 'd9483f', { bevel: 0, turn: 30 }); picture(k, 6.6, 1.7, -12.72, 2.4, 1.5, 'map', { draw: 'map' })
      for (const [x, z, s, y] of [[-7.4, -11.6, 1, 0], [-6.2, -11.8, 0.8, 0], [-7.3, -11.6, 0.7, 1], [-7.4, -10.2, 0.8, 0]]) k.box(x, y, z, s, s, s, 'planks b98a55', { solid: true }).box(x, y + s * 0.42, z, s + 0.02, s * 0.12, s + 0.02, 'planks 8a5a3a')
      for (const z of [-3, -4]) k.drum(7.7, 0, z, 0.3, 0.8, '4f9a57', { sides: 18, solid: true }); shelf(k, 8.05, -6.4, -90, { w: 2.6, h: 1.5, of: ['boxes', 'tins'], colour: STEEL })
      sofa(k, -7.7, -3.4, 90, { w: 1.7, colour: 'cloth a86a3a', cushions: 'cloth c88a5a' }); k.within(0, 1.35, 0, 0, () => { for (const x of [-4, 0, 4]) for (const z of [-3.5, -8.5]) strip(k, x, z, 2) })
      for (let i = 0; i < 6; i++) k.box(-5 + i * 2, 3.95, -6.4, 0.12, 0.2, 12.4, 'metal 8a9894')
      k.within(-2.4, 2.8, -12.7, 0, k => { k.bar([-1.3, 0, 0.12], [1.3, 0, 0.12], 0.06, 'grain a8743f').ball(0, 0, 0.14, 0.12, 'metal e2b85a') }, { roll: 14 })
      k.dog(4.6, -2.2, 0, { name: 'Ace', keeper: 'plane', look: LOOKS.pilot, doing: { loop: 'talk' }, lines: ['Hold W for power. At the end of the strip, look up. That is all there is to flying.', 'Landing: look down a bit, less power, and hope.'] })
      k.ware(BINOCULARS, 7.2, 0.48 + 0.04, -9.4); k.ware(6, 5.9, 0.15, -11.8); k.ware(PARACHUTE, 5.3, 0.15, -11.8)
    }
  }
}
// A board on two legs in the street.
const board = (k, text) => { for (const s of [-1, 1]) k.box(0, 0, s * 0.13, 0.62, 0.85, 0.03, DARK, { tip: -s * 12 }); k.within(0, 0.43, 0.15, 0, k => k.sign(0, 0, 0.018, 0.54, 0.7, text, { as: 'chalk', paper: '#33303a', ink: '#fff0c8', size: 0.1 }), { tip: -12 }); k.solid(-0.3, -0.2, 0.3, 0.2, 0, 0.8) }

// ---- Streets ---------------------------------------------------------------------------
function streets(k) {
  const tub = (x, z) => k.within(x, 1, z, 0, k => { k.lathe(0, 0, 0, [[0, 0], [0.4, 0], [0.5, 0.42], [0.54, 0.42], [0.54, 0.5], [0.44, 0.5], [0.42, 0.42], [0, 0.42]], 'slabs c8bfae', { sides: 8 }).solid(-0.42, -0.42, 0.42, 0.42, 0, 0.5); for (let i = 0; i < 9; i++) k.ball(0.26 * sin(i * 2.4), 0.56 + 0.05 * (i % 3), 0.26 * cos(i * 2.4), 0.17, 'leaf 5c9a45', { sides: 9 }).ball(0.32 * sin(i * 2.4 + 0.5), 0.70 + 0.03 * (i % 3), 0.32 * cos(i * 2.4 + 0.5), 0.05, ['e8574a', 'f6c945', 'ffffff', 'f3a0c0'][i % 4], { sides: 7 }) })
  for (const [x, z] of [[-5.2, 100], [5.2, 100.4], [-5.2, 112.4], [5.2, 112.4], [15.5, 102.4], [22, 110], [44.5, 109.8]]) tub(x, z)
  const b = (x, z, t) => bench(k, x, z, t, { y: 1 })
  b(-7.7, 106, 90); b(18.5, 109.9, 180); b(5.4, 103.3 - 1.6, -40); b(-5.2, 86, 90); b(5.2, 127.4 + 0.9, -90); b(-5.1, 113.2 - 2, 60)
  // Trampolines in the alleys: the way up to the roofs. From one house to the next it is a jump.
  for (const [x, z] of [[35, 98.4], [39.45, 118.6], [10, 127.5], [10, 86], [-10, 85], [-10, 127.2]]) trampoline(k, x, 1, z, 1.7, 1.7)
  // Where everybody arrives, at the end of the street: a stand with something for every trip.
  k.within(61, 1, 101.8, 0, k => {
    counter(k, 0, 0, 0, { w: 3.2, d: 0.6, h: 0.5, colour: 'planks d9864a' })
    for (const s of [-1, 1]) for (const [z, y] of [[-0.55, 1.95], [0.55, 1.7]]) k.bar([s * 1.72, 0, z], [s * 1.72, y, z], 0.035, OAK).solid(s * 1.72 - 0.05, z - 0.05, s * 1.72 + 0.05, z + 0.05, 0, y)
    k.within(0, 1.83, 0, 0, k => { for (let i = 0; i < 9; i++) k.box((i - 4) * 0.42, 0, 0.06, 0.42, 0.04, 1.6, i % 2 ? 'cloth fff3dc' : 'cloth e8602a', { bevel: 0 }).box((i - 4) * 0.42, -0.16, 0.85, 0.42, 0.18, 0.02, i % 2 ? 'cloth fff3dc' : 'cloth e8602a', { bevel: 0 }) }, { tip: 11 })
    k.box(0, 2.02, 0.3, 2.3, 0.4, 0.05, 'planks 3f7a86').sign(0, 2.22, 0.33, 2.2, 0.32, 'TAKE WHAT YOU NEED', { as: 'enamel', font: 'cave', paper: '#3f7a86', ink: '#fff3d0' })
    ;[[PARACHUTE, -1.35, 0.13], [6, -0.88, 0.13], [PARACHUTE, -0.41, 0.13], [ROPE, 0.08, 0.05], [BINOCULARS, 0.5, 0.04], [RADIO, 0.9, 0.032], [LIGHTER, 1.3, 0.026]].forEach(([kind, x, up]) => k.ware(kind, x, 0.5 + up - 0.02, 0.06))
  })
  // The round square: a basin, and the first Huahua on a stone in the middle.
  k.within(CROSS.x, 1, CROSS.z, 0, k => {
    k.lathe(0, 0, 0, [[1.5, 0.05], [2.0, 0.05], [2.05, 0], [2.1, 0.4], [2.2, 0.42], [2.2, 0.52], [1.9, 0.52], [1.88, 0.2], [1.5, 0.2]], 'slabs d2c8b4', { sides: 32 }).drum(0, 0.3, 0, 1.92, 0.09, 'wet 5fb4c4', { sides: 32, bevel: 0 })
    k.lathe(0, 0, 0, [[0, 0], [0.75, 0], [0.7, 0.5], [0.52, 0.56], [0.48, 1.0], [0.6, 1.08], [0.6, 1.18], [0, 1.18]], 'slabs d2c8b4', { sides: 8 })
    k.solid(-0.42, -0.42, 0.42, 0.42, 0, 1.18); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; k.solid(2.05 * sin(a) - 0.2, 2.05 * cos(a) - 0.2, 2.05 * sin(a) + 0.2, 2.05 * cos(a) + 0.2, 0, 0.52) }
    k.within(0, 0.78, 0.5, 0, k => k.box(0, -0.14, 0.02, 0.62, 0.28, 0.03, 'metal c8a050').sign(0, 0, 0.037, 0.58, 0.24, 'HUAHUA\nfirst of us', { as: 'brass', paper: '#c8a050', ink: '#4a3420' }))
    k.dog(0, 0, 0, { name: 'Statue', statue: true, look: tidy({ coat: 'gold', marks: 'plain' }), doing: { wave: 1 }, lines: ['HUAHUA. First of us.'] }, 1.18)
  })
  course(k)
  k.dog(39.3, 125, 35, { name: 'Coach', look: LOOKS.runner, doing: { wave: 1 }, lines: ['The Zoomie Run! Flag to flag, all the way up to the arch.', 'The red bar? Jump it. The red balls? Wait, then go.', 'Too high to jump? Jump at the edge and keep pushing, you will pull yourself up.', 'Jump twice and you fly a little farther. It hurts, but only your belly.', 'Fell off? Go back to your flag. The clock is patient. A little.'] }, 1)
  // Crossings, the marks on the strip, a post that shows the way.
  for (const [x, z, t] of [[0, 97.6, 0], [0, 114.8, 0], [9.2, 106, 1]]) for (let i = 0; i < 6; i++) k.box(x + (t ? 0 : -2.5 + i), 1, z + (t ? -2 + i * 0.8 : 0), t ? 1.6 : 0.5, 0.006, t ? 0.45 : 1.6, 'f4efe2', { bevel: 0 })
  for (let x = -54; x <= 54; x += 9) k.box(x, 1, STRIP.z, 4, 0.006, 0.3, 'f4efe2', { bevel: 0 })
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.box(s * 61, 1, STRIP.z - 3.6 + i * 1.44, 3.4, 0.006, 0.6, 'f4efe2', { bevel: 0 }); for (let x = -60; x <= 60; x += 12) k.drum(x, 1, STRIP.z + s * 5.4, 0.07, 0.14, `lamp ${s > 0 ? 'bfe8ff' : 'ffe0a0'}`, { sides: 8 }) }
  post(k, 3.9, 1, 68.2, [['VILLAGE', 0, 106], ['MOUNTAIN', 0, -60], ['LAKE', LAKE.x, LAKE.z], ['AIRFIELD', 0, STRIP.z]])
  // By the fountain: where the games are.
  post(k, 3.9, 1, 97.0, [['TOWN HOWL', -33.5, 103.4], ['DODGEBALL', -25.6, 107], ['LAND OFFICE', -23.5, 104], ['PARKOUR', 53.5, 104], ['KARTS', 61.5, 108], ['PAINTBALL', 65.5, 104]])
  // The ways out: to the sea, into the desert, into the jungle.
  post(k, 63.6, 1, 102.4, [['BEACH', 260, 112], ['PYRAMIDS', 20, 170], ['JUNGLE', -30, 108], ['AIRFIELD', 0, STRIP.z]])
  post(k, 16.2, 1, 166.4, [['PYRAMIDS', 30, 560], ['OASIS', OASIS.x, OASIS.z], ['VILLAGE', 0, 106]])
  post(k, -28.4, 1, 108.6, [['JUNGLE', -300, 132], ['VILLAGE', 0, 106]])
  k.dog(-4.4, 116.5, 200, { name: 'Sunny', look: LOOKS.walkerby, doing: { wave: 1 }, lines: ['New here? Every door in the village is open.', 'Want to play? Dodgeball is west of the fountain, in the red brick hall. The other games are east.', 'Want a garden of your own? Ask at Home Turf, west of the fountain, across from the dodgeball.', 'The club is the purple one. You will hear it.', 'East is the sea, with boats at a jetty. South, pyramids.', 'West, a camp in the trees and an old temple. Follow the posts.', 'Caves? Never saw a sign for one. But in some places the ground breathes. Go and look what it breathes out of.'] }, 1)
  // Where the way to the king begins, see ages.js.
  k.dog(-4.4, 97.4, 28, { name: 'Old Murmur', look: LOOKS.teller, doing: { loop: 'talk', nod: 1 }, lines: ['Psst. You look like somebody who finishes things.', 'There was a king once, with paws like you. He lies under the highest mountain, far in the north, behind Howlhorn.', 'Nobody gets up there alone. Take a friend and a rope. When one falls, both begin again.', 'At the very top is a hole. Not any hole. THAT one.', 'And take a lighter. It is darker in there than in my pockets.', 'What the king wants? His own things back. He forgot nothing in his life, from the first year to the last.', 'My knees, you know. Otherwise I would have gone myself. Long ago.'] }, 1)
}

// ---- All of it ---------------------------------------------------------------------------
// `building` stops after every house and place and says how far it is, so that a page can show it.
export const village = () => finish(building())
export function* building() {
  const shared = { solids: [], seats: [], folk: [], wares: [], vines: [], signs: [], uses: [], songs: [], smokes: [] }
  const kit = house => {
    const k = new Kit(shared)
    k.house = house
    k.song = (name, x, z) => shared.songs.push({ name, house, at: k.spot(x, 1, z) })
    k.smoke = (x, y, z, breath) => shared.smokes.push([...k.spot(x, y, z), breath])
    return k
  }
  const houses = []
  for (const h of HOUSES) {
    const b = BUILD[h.key], shell = kit(h.key), inside = kit(h.key), blind = kit(h.key), high = b.height ?? 2.8
    inside.indoor = b.indoor ?? 1
    // The three pictures of a house move together.
    const kits = [shell, inside, blind], home = new Matrix4().makeRotationY(h.turn * PI / 2).setPosition(h.x, FLOOR, h.z)
    const paints = { out: b.wall, base: b.base, inner: b.inner, dado: b.dado, trim: b.trim, over: b.over, drapes: b.drapes, crest: b.crest, lamp: b.lamp, frames: b.frames, moulds: b.moulds }
    // Outside walls of plaster show their years: how high they are and where they stand, for the paint.
    if (b.wall.startsWith('plaster')) paints.out += ` ${high + 0.1} ${FLOOR}`
    shell.holes = {}
    for (const [name, x, z, turn, length] of [['front', 0, 0, 0, h.w], ['back', 0, -h.d, 180, h.w], ['left', -h.w / 2, -h.d / 2, -90, h.d - 2 * T], ['right', h.w / 2, -h.d / 2, 90, h.d - 2 * T]]) {
      const side = home.clone().multiply(new Matrix4().makeRotationY(turn * PI / 180).setPosition(x, 0, z))
      for (const k of kits) k.matrix = side.clone()
      wall(shell, inside, blind, length, high + 0.1, b[name] ?? [], paints)
      if (name === 'front') continue
      // Where nobody can look in there are shutters, and they are closed.
      const shut = b.closed ? blanks(length, b[name] ?? []) : []
      for (const c of shut) closed(shell, c.x, 0.72, c.w, 1.15, b.closed, b.over ?? 'stone', b.frames ?? b.trim, b.wall)
      if (x) shell.holes[Math.sign(x)] = [...b[name] ?? [], ...shut].map(c => ({ z: -h.d / 2 - Math.sign(x) * c.x, w: c.w }))
    }
    for (const k of kits) k.matrix = home.clone()
    for (const [x, z] of [[-1, 0], [1, 0], [-1, -1], [1, -1]]) {
      if (b.corner === 'round') shell.drum(x * (h.w / 2 - 0.05), -0.5, z * h.d + (z ? 0.05 : -0.05), 0.17, high + 0.6, b.trim, { sides: 14 })
      else if (b.corner === 'plain') shell.box(x * (h.w / 2 - 0.05), -0.5, z * h.d + (z ? 0.05 : -0.05), 0.2, high + 0.6, 0.2, b.trim)
      else quoins(shell, x * h.w / 2, z * h.d, x, z ? -1 : 1, high + 0.1, b.stones ?? b.trim)
    }
    inside.box(0, -0.12, -h.d / 2, h.w - T, 0.12, h.d - T, b.floor, { bevel: 0 }).box(0, high, -h.d / 2, h.w - T, 0.08, h.d - T, b.ceiling ?? 'plaster fbf4e4', { bevel: 0 })
    if (b.beams) inside.within(0, 0, -T, 0, k => ceiling(k, h.w - 2 * T, h.d - 2 * T, high, ...b.beams))
    inside.solid(-h.w / 2, -h.d, h.w / 2, 0.06, -0.5, 0)
    b.top?.(shell, h); b.out?.(shell, h); b.fill(inside, h, b.inner, b.trim)
    const more = DETAILS[h.key]
    more.top?.(shell, h, S); more.out?.(shell, h, S); more.fill?.(inside, h, S)
    for (const k of kits) k.fit()
    houses.push({ h, high, dim: b.indoor ?? 1, shell, inside, blind })
    yield 0.4 * houses.length / HOUSES.length
  }
  const street = kit(null)
  streets(street)
  street.fit()
  yield 0.45
  const work = raising(() => kit(null))
  let step
  while (!(step = work.next()).done) yield 0.45 + 0.55 * step.value
  const old = step.value
  const used = sheet(shared.signs, 2048, 170)
  return { houses, street, ruins: old, glows: old.flatMap(r => r.glows), used, ...shared }
}
