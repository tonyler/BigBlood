// Furniture for dogs half as tall as people. Every piece stands with its front towards +z
// and takes [kit, x, z, turn in degrees, choices].
const turned = make => (k, x, z, turn = 0, o = {}) => k.within(x, o.y ?? 0, z, turn, k => make(k, o))
const legs = (k, w, d, h, colour, r = 0.022) => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * (w / 2 - r * 1.6), 0, b * (d / 2 - r * 1.6), r * 2, h, r * 2, colour, { bevel: 0.006 }) }
const OAK = 'grain b0793f', DARK = 'grain 6b4229', PALE = 'grain dcb27c', STEEL = 'metal aeb6bf', WHITE = 'fbf6ea'

export const chair = turned((k, { colour = OAK, pad, sit = true }) => {
  legs(k, 0.36, 0.36, 0.26, colour)
  k.box(0, 0.24, 0, 0.38, 0.045, 0.38, colour).solid(-0.17, -0.17, 0.17, 0.17, 0, 0.28)
  if (pad) k.box(0, 0.28, 0.01, 0.33, 0.035, 0.33, pad)
  for (const a of [-1, 1]) k.box(a * 0.155, 0.28, -0.165, 0.045, 0.36, 0.045, colour)
  k.box(0, 0.53, -0.165, 0.36, 0.11, 0.035, colour, { tip: -3, bevel: 0.016 }).box(0, 0.33, -0.165, 0.30, 0.035, 0.03, colour)
  for (const x of [-0.08, 0, 0.08]) k.box(x, 0.35, -0.165, 0.028, 0.19, 0.018, colour, { bevel: 0.006 })
  for (const a of [-1, 1]) k.box(a * 0.143, 0.1, 0, 0.022, 0.028, 0.26, colour, { bevel: 0.006 }); k.box(0, 0.115, 0, 0.27, 0.026, 0.022, colour, { bevel: 0.006 })
  if (sit) k.seat(0, 0.28, 0.02)
})
export const stool = turned((k, { colour = STEEL, pad = 'd9483f', h = 0.36 }) => {
  k.lathe(0, 0, 0, [[0, 0], [0.13, 0], [0.13, 0.015], [0.05, 0.035], [0.024, 0.06], [0.022, h - 0.05], [0, h - 0.05]], colour).lathe(0, h * 0.36, 0, [[0.09, 0], [0.1, 0.007], [0.09, 0.014]], colour).bar([-0.09, h * 0.36 + 0.007, 0], [0.09, h * 0.36 + 0.007, 0], 0.008, colour, 5).drum(0, h - 0.055, 0, 0.152, 0.022, STEEL, { bevel: 0.006 }).drum(0, h - 0.035, 0, 0.145, 0.045, pad, { bevel: 0.02 })
  k.solid(-0.12, -0.12, 0.12, 0.12, 0, h).seat(0, h + 0.01, 0)
})
export const table = turned((k, { w = 0.9, d = 0.7, h = 0.48, colour = OAK, cloth, round }) => {
  if (round) {
    k.lathe(0, 0, 0, [[0, 0], [0.21, 0], [0.21, 0.02], [0.08, 0.05], [0.04, 0.09], [0.055, 0.17], [0.035, 0.24], [0.04, h - 0.09], [0.1, h - 0.04], [0, h - 0.04]], colour).drum(0, h - 0.04, 0, w / 2, 0.045, cloth ?? colour, { sides: 20 })
    if (cloth) k.drum(0, h - 0.2, 0, w / 2 + 0.012, 0.18, cloth, { top: w / 2 - 0.005, sides: 20 })
    k.solid(-w * 0.36, -w * 0.36, w * 0.36, w * 0.36, 0, h)
  } else {
    legs(k, w, d, h - 0.04, colour, 0.026)
    k.box(0, h - 0.045, 0, w, 0.05, d, colour, { bevel: 0.014 }).box(0, h - 0.12, 0, w - 0.1, 0.08, d - 0.1, colour)
    for (const a of [-1, 1]) k.box(a * (w / 2 - 0.045), 0.1, 0, 0.026, 0.035, d - 0.1, colour, { bevel: 0.007 }); k.box(0, 0.105, 0, w - 0.1, 0.026, 0.035, colour, { bevel: 0.007 }).solid(-w / 2, -d / 2, w / 2, d / 2, 0, h)
    if (cloth) k.box(0, h - 0.14, 0, w + 0.02, 0.15, d + 0.02, cloth)
  }
})
// Seats for two or three.
export const sofa = turned((k, { w = 1.3, colour = 'cloth c7584a', cushions = 'cloth e0826f' }) => {
  k.box(0, 0.05, 0, w, 0.18, 0.62, colour, { bevel: 0.03 }).box(0, 0.12, -0.25, w, 0.5, 0.16, colour, { bevel: 0.05, tip: -6 })
  for (const a of [-1, 1]) k.box(a * (w / 2 - 0.07), 0.05, 0, 0.16, 0.36, 0.62, colour, { bevel: 0.05 }).box(a * (w / 2 - 0.1), 0, 0.22, 0.05, 0.06, 0.05, DARK).box(a * (w / 2 - 0.1), 0, -0.22, 0.05, 0.06, 0.05, DARK)
  const n = w > 1.5 ? 3 : 2, each = (w - 0.3) / n
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * each; k.box(x, 0.21, 0.04, each - 0.015, 0.09, 0.5, cushions, { bevel: 0.03 }).seat(x, 0.3, 0.04) }
  // Cushions against the back, a seam along the front.
  for (let i = 0; i < n; i++) k.box((i - (n - 1) / 2) * each, 0.3, -0.13, each - 0.03, 0.25, 0.09, cushions, { bevel: 0.035, tip: -10 }).ball((i - (n - 1) / 2) * each, 0.43, -0.09, 0.014, colour, { sides: 6 })
  k.box(0, 0.075, 0.314, w - 0.34, 0.014, 0.008, cushions, { bevel: 0.003 })
  k.solid(-w / 2, -0.31, w / 2, 0.31, 0, 0.3).solid(-w / 2, -0.33, w / 2, -0.17, 0, 0.6)
})
export const bench = turned((k, { w = 1.3, colour = 'planks a8703f', iron = 'metal 3f4a52' }) => {
  for (const a of [-1, 1]) k.box(a * (w / 2 - 0.12), 0, 0, 0.05, 0.25, 0.32, iron).box(a * (w / 2 - 0.12), 0.2, -0.17, 0.04, 0.38, 0.04, iron, { tip: -8 })
  for (const z of [-0.12, 0, 0.12]) k.box(0, 0.25, z, w, 0.035, 0.1, colour)
  for (const y of [0.38, 0.5]) k.box(0, y, -0.2 - (y - 0.38) * 0.14, w, 0.08, 0.03, colour, { tip: -8 })
  k.solid(-w / 2, -0.22, w / 2, 0.18, 0, 0.285).seat(-w * 0.23, 0.29, 0.02).seat(w * 0.23, 0.29, 0.02)
})
// A counter with a top, and what stands on it: a till if asked.
export const counter = turned((k, { w = 2.4, d = 0.5, h = 0.56, colour = 'planks b0793f', top = 'grain e8c890', till, kick = '4b3a34' }) => {
  k.box(0, 0, -0.02, w - 0.04, 0.07, d - 0.06, kick).box(0, 0.06, 0, w - 0.02, h - 0.1, d - 0.04, colour).box(0, h - 0.045, 0, w + 0.05, 0.05, d + 0.06, top, { bevel: 0.015 })
  // Panels in front, drawers and doors behind, a rail under the top.
  const n = Math.max(1, Math.round(w / 0.62)), each = (w - 0.06) / n, y = 0.1, tall = h - 0.2
  k.box(0, h - 0.075, 0, w + 0.015, 0.03, d + 0.02, top, { bevel: 0.008 })
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * each, z = d / 2 - 0.02
    for (const s of [-1, 1]) k.box(x + s * (each / 2 - 0.03), y, z, 0.05, tall, 0.026, colour, { bevel: 0.007 }).box(x, s < 0 ? y : y + tall - 0.045, z, each - 0.05, 0.045, 0.024, colour, { bevel: 0.007 })
    k.box(x, y + 0.09, z, each - 0.2, tall - 0.18, 0.022, colour, { bevel: 0.009 }).box(x, y, -z, each - 0.03, tall * 0.62, 0.02, colour, { bevel: 0.008 }).box(x, y + tall * 0.67, -z, each - 0.03, tall * 0.31, 0.02, colour, { bevel: 0.008 }).box(x, y + tall * 0.8, -z - 0.018, 0.1, 0.014, 0.016, STEEL, { bevel: 0.004 }).box(x + each * 0.32, y + tall * 0.36, -z - 0.018, 0.014, 0.08, 0.016, STEEL, { bevel: 0.004 })
  }
  k.solid(-w / 2, -d / 2, w / 2, d / 2, 0, h)
  if (till !== undefined) k.within(till, h, 0, 180, k => k.box(0, 0, 0, 0.24, 0.07, 0.24, 'd8d2c4').box(0, 0.06, -0.05, 0.2, 0.13, 0.06, '4a4f57', { tip: -20 }).box(0, 0.09, -0.015, 0.16, 0.07, 0.01, 'glow 9fe8a0', { tip: -20 }))
})
// Shelves with rows of things, in many colours. Every one of them can be taken along.
const HUES = ['d9483f', '3f7fbf', 'e6b23a', '4f9a57', '8a5fb0', 'e0803a', '3aa0a0', 'd8708f', 'f0e6cc', '6b4a3a']
const pick = (list, roll) => list[roll() * list.length | 0]
// A row of one kind, or of several by turns: how far apart, how crooked, and with a gap here and there.
const row = (kinds, step, hues, { crooked = 20, gaps = 0.1, more } = {}) => (k, x, y, w, roll) => {
  const n = Math.max(1, Math.floor((w - 0.02) / step)), first = roll() * kinds.length | 0
  for (let i = 0; i < n; i++) {
    const gone = roll() < gaps, turn = (roll() - 0.5) * 2 * crooked, hue = hues && pick(hues, roll), kind = kinds[(first + i) % kinds.length]
    if (!gone) k.ware(kind, x + (i - (n - 1) / 2) * step, y, 0.012 * (roll() - 0.5), { turn, hue, ...more?.(roll) })
  }
}
export const goods = {
  // Books stand in groups with their backs to the front; the last one of a group leans.
  books: (k, x, y, w, roll) => {
    for (let a = x - w / 2 + 0.02, left = 3 + roll() * 6 | 0; ; left--) {
      const t = 0.036 + roll() * 0.03, h = 0.92 + roll() * 0.3, hue = pick(HUES, roll), lean = left === 0
      if (a + t + (lean ? 0.06 : 0) > x + w / 2 - 0.01) break
      k.ware('Book', a + t / 2 + (lean ? 0.03 : 0), y, 0.02, { turn: 90, tip: lean ? -13 : 0, hue, size: [1, h, t / 0.04] })
      a += t + 0.003
      if (lean) { a += 0.1 + roll() * 0.08; left = 4 + roll() * 6 | 0 }
    }
  },
  tins: row(['Tin'], 0.118, HUES.slice(0, 9)),
  jars: row(['Jar'], 0.135, ['f2a33a', 'c8433f', '9fc25a', 'f6dc7a']),
  bottles: row(['Bottle'], 0.1, ['3f7a4a', 'c8742f', '7a4fa8', 'd9d2b8', 'b23a4a', '3f7fbf']),
  loaves: row(['Loaf'], 0.23, null, { crooked: 8 }),
  boxes: row(['Packet', 'Packet', 'Carton'], 0.132, HUES.slice(0, 9), { crooked: 6, more: roll => ({ size: [0.85 + roll() * 0.3, 0.8 + roll() * 0.35, 1] }) }),
  cloths: (k, x, y, w, roll) => { for (let a = x - w / 2 + 0.13; a < x + w / 2 - 0.08; a += 0.235) for (let n = 0, high = 2 + roll() * 2 | 0; n < high; n++) k.ware('Cloth', a, y + n * 0.0445, 0, { turn: (roll() - 0.5) * 8, hue: pick(HUES, roll) }) },
  mugs: row(['Mug'], 0.12, ['f4f0e6', 'd8708f', '5a8a86', 'e6b23a', '3f7fbf'], { crooked: 40 }),
  plates: (k, x, y, w, roll) => { for (let a = x - w / 2 + 0.12, i = 0; a < x + w / 2 - 0.09; a += 0.21, i++) for (let n = 0; n < (i % 2 ? 2 : 4); n++) i % 2 ? k.ware('Bowl', a, y + n * 0.03, 0, { hue: pick(HUES, roll) }) : k.ware('Plate', a, y + n * 0.0165, 0, { hue: HUES[1 + (i >> 1) % 3] }) },
  cakes: row(['Cupcake', 'Donut', 'Bun', 'Cookie'], 0.115, ['f3a0b8', '6b3f24', 'fbe8c0', '9fd8c8']),
  fruit: row(['Apple', 'Orange', 'Pear', 'Lemon', 'Tomato'], 0.1, ['d9483f', '9fc24a', 'e6b23a'], { gaps: 0.05, crooked: 90 }),
  toys: row(['Teddy', 'Ball', 'Teddy', 'Globe'], 0.17, ['c08a55', 'd9483f', '3f7fbf', 'e6b23a', 'd8708f'], { crooked: 25 }),
  paints: row(['Paint'], 0.1, HUES.slice(0, 8), { crooked: 5 }),
  cups: row(['Trophy'], 0.15, ['e8b53c', 'e8b53c', 'c3ccd4', 'c8824a'], { crooked: 8, gaps: 0 }),
  hats: row(['Hat'], 0.26, HUES, { crooked: 30, gaps: 0 })
}
// Every shelf is filled from its own place, so everybody finds the same things on it, always.
let seed = 77
const roll = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
export const shelf = (k, x, z, turn = 0, o = {}) => { seed = Math.imul(Math.round(x * 100) + 7919 * Math.round(z * 100) + 104729 * turn + 77, 2654435761) >>> 0; return stacked(k, x, z, turn, o) }
const stacked = turned((k, { w = 1.4, h = 1.3, d = 0.26, colour = OAK, of = ['books'], rows = 4, back = true }) => {
  for (const a of [-1, 1]) k.box(a * (w / 2 - 0.02), 0, 0, 0.04, h, d, colour)
  if (back) k.box(0, 0, -d / 2 + 0.01, w - 0.05, h, 0.02, colour, { bevel: 0 })
  for (let i = 0; i <= rows; i++) {
    const y = 0.05 + i * (h - 0.09) / rows
    k.box(0, y, 0, w - 0.05, 0.03, d - 0.01, colour, { bevel: 0.006 })
    if (i < rows) k.within(0, y + 0.03, 0.01, 0, k => goods[of[i % of.length]](k, 0, 0, w - 0.08, roll))
  }
  k.solid(-w / 2, -d / 2, w / 2, d / 2, 0, h)
})
export const bed = turned((k, { quilt = 'cloth 6fa8d6', frame = OAK, clinic }) => {
  const f = clinic ? STEEL : frame
  legs(k, 0.72, 1.24, 0.2, f, 0.024)
  k.box(0, 0.17, 0, 0.74, 0.06, 1.26, f).box(0, 0.22, 0, 0.70, 0.12, 1.2, WHITE, { bevel: 0.04 }).box(0, 0.33, -0.44, 0.46, 0.08, 0.24, 'ffffff', { bevel: 0.035 }).box(0, 0.235, 0.17, 0.735, 0.125, 0.86, quilt, { bevel: 0.03 }).box(0, 0.345, -0.22, 0.738, 0.025, 0.12, WHITE, { bevel: 0.01 })
  if (clinic) for (const z of [-0.63, 0.63]) { k.bar([-0.33, 0.2, z], [-0.33, 0.56, z], 0.014, f).bar([0.33, 0.2, z], [0.33, 0.56, z], 0.014, f).bar([-0.33, 0.55, z], [0.33, 0.55, z], 0.014, f).bar([-0.33, 0.42, z], [0.33, 0.42, z], 0.01, f) }
  else k.box(0, 0.1, -0.64, 0.8, 0.52, 0.06, f, { bevel: 0.025 }).box(0, 0.1, 0.64, 0.8, 0.28, 0.05, f, { bevel: 0.02 })
  k.solid(-0.37, -0.64, 0.37, 0.64, 0, 0.34)
})
export const plant = turned((k, { h = 0.7, pot = 'c8683f', leaf = 'leaf 4f8f3f' }) => {
  k.lathe(0, 0, 0, [[0, 0], [0.09, 0], [0.13, 0.17], [0.145, 0.17], [0.145, 0.21], [0.11, 0.21], [0.1, 0.18], [0, 0.18]], pot)
  k.bar([0, 0.17, 0], [0, h * 0.7, 0], 0.014, DARK, 6)
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.09 + 0.05 * (i % 2), y = h * (0.52 + 0.07 * i); k.ball(r * Math.sin(a), y, r * Math.cos(a), 0.12 - 0.006 * i, leaf, { sides: 10 }) }
  k.solid(-0.1, -0.1, 0.1, 0.1, 0, h * 0.8)
})
// Lamps hang from the ceiling or stand about; `lit` is their light.
export const pendant = (k, x, z, { from = 2.76, h = 0.62, colour = 'e8b23a', lit = 'glow fff0c0', r = 0.17 } = {}) => {
  k.bar([x, from - h, z], [x, from, z], 0.007, '4a4048', 5).lathe(x, from - h - 0.13, z, [[r, 0], [r * 0.82, 0.06], [0.05, 0.14], [0, 0.15]], colour, { sides: 16 }).ball(x, from - h - 0.1, z, 0.062, lit, { sides: 10 })
  k.lathe(x, from - h - 0.128, z, [[0, 0.1], [r * 0.8, 0.05], [r * 0.985, 0]], 'glow ffe9b0', { sides: 16 })
}
export const strip = (k, x, z, w = 1.2, turn = 0) => k.within(x, 2.7, z, turn, k => k.box(0, 0, 0, w, 0.05, 0.16, 'e6e6e2').box(-w / 2, -0.012, 0, 0.03, 0.07, 0.18, STEEL, { bevel: 0.008 }).box(w / 2, -0.012, 0, 0.03, 0.07, 0.18, STEEL, { bevel: 0.008 }).box(0, 0.05, 0, 0.18, 0.05, 0.1, STEEL, { bevel: 0.008 }).box(0, -0.012, 0, w - 0.06, 0.02, 0.1, 'glow f4fbff'))
export const rug = (k, x, z, w, d, colour, edge = 'cloth f3e6cc') => k.box(x, 0, z, w, 0.012, d, edge, { bevel: 0.005 }).box(x, 0.004, z, w - 0.16, 0.012, d - 0.16, colour, { bevel: 0.004 })
export const ring = (k, x, z, r, colour, edge) => k.drum(x, 0, z, r, 0.012, edge ?? colour, { sides: 26, bevel: 0.004 }).drum(x, 0.004, z, r - 0.1, 0.012, colour, { sides: 26, bevel: 0.004 })
// Something on a wall: a frame and what is in it. z is where the wall is.
export const picture = (k, x, y, z, w, h, text, { frame = DARK, ...more } = {}) => k.box(x, y - h / 2 - 0.03, z + 0.012, w + 0.06, h + 0.06, 0.024, frame, { bevel: 0.008 }).sign(x, y, z + 0.027, w, h, text, more)
export const mug = (k, x, y, z, hue = 'f4f0e6') => k.ware('Mug', x, y, z, { hue, turn: (x * 97 + z * 61) % 360 })
// A plate with something on it: a kind of food by its name, and what colour the rim is.
export const plate = (k, x, y, z, food = 'Bun', hue = '6f9fd0') => { k.ware('Plate', x, y, z, { hue }); if (food) k.ware(food, x, y + (food === 'Fish' ? 0.012 : 0.0085), z, { turn: (x * 83 + z * 47) % 360, ...food === 'Fish' && { tip: 90 } }); return k }
export const bone = (k, x, y, z, size, colour, turn = 0, tip = 0) => k.within(x, y, z, turn, k => { k.bar([-0.5, 0, 0], [0.5, 0, 0], 0.13, colour, 10); for (const a of [-1, 1]) for (const b of [-1, 1]) k.ball(a * 0.56, b * 0.14, 0, 0.18, colour, { sides: 10 }) }, { size, tip })
export const flowers = (k, x, y, z, w, colours = ['e8574a', 'f6c945', 'f3a0c0']) => { k.box(x, y, z, w, 0.12, 0.16, 'planks 8a5a3a'); for (let a = -w / 2 + 0.07, i = 0; a < w / 2 - 0.03; a += 0.09, i++) k.ball(x + a, y + 0.13, z + 0.03 * (i % 2 ? 1 : -1), 0.055, 'leaf 5c9a45', { sides: 7 }).ball(x + a, y + 0.19 + 0.02 * (i % 3), z + 0.03 * (i % 2 ? -1 : 1), 0.034, colours[i % colours.length], { sides: 7 }) }
export { OAK, DARK, PALE, STEEL, WHITE, HUES, legs, turned }
