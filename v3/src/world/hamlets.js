// Small villages here and there: in the woods, by the sea, in the mountains, at the river.
// Their places are SITES[5] to SITES[8] in lands.js.
// A list of plans like the one in ruins.js.
import { SITES } from './lands.js'
import { ground } from './terrain.js'
import { planks } from './jungle.js'
import { trampoline } from './course.js'
import { DARK, OAK, PALE, STEEL, WHITE, bed, bench, bone, chair, counter, mug, pendant, picture, plate, rug, shelf, sofa, stool, table } from './furniture.js'
import { barrel, bouncy, cottage, deck, door, flags, gable, log, pane, pile, rail, ring, set, stack, steps } from './cottage.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, RADIO, ROPE } from '../game/kinds.js'
import { tidy } from '../character/looks.js'

const { sin, cos, PI, max, min, hypot } = Math
const [, , , , , WOODS, SEA, ALPS, REEDS] = SITES
// How high the ground lies in a hamlet's own square.
export const floor = ([a, b, , high]) => (x, z) => ground(a + x, b + z) - high
const BARK = 'grain 7d5a3c', HEART = 'e8c288', CORD = 'grain c9ac70', SNOW = 'f4f6fb'

// A window box, planted with a light hand.
export const blooms = (k, x, y, z, w, colours = ['e8574a', 'f6c945', 'f3a0c0']) => { k.box(x, y, z, w, 0.12, 0.16, 'planks 8a5a3a', { bevel: 0 }).box(x, y + 0.1, z, w - 0.04, 0.07, 0.2, 'leaf 5f9a4f', { bevel: 0 }); const n = Math.round(w / 0.2); for (let i = 0; i < n; i++) k.ball(x + ((i + 0.5) / n - 0.5) * w, y + 0.17 + 0.025 * (i % 2), z + 0.05 * (i % 3 - 1), 0.085, colours[i % colours.length], { sides: 6, tall: 0.75 }) }
// A fire between stones; its smoke goes up.
export function fire(k, x, z, y = 0) {
  ring(9, 0.62, (a, b, t, i) => k.ball(x + a, y + 0.07, z + b, 0.17 + 0.03 * (i % 3), ['8d8894', 'a39ba0', '7c7886'][i % 3], { sides: 7, tall: 0.75 }))
  for (const t of [10, 75, 130]) k.within(x, y + 0.1, z, t, k => log(k, [-0.42, 0, 0], [0.42, 0.06, 0], 0.075, 'grain 4c372b', '6b4a35'))
  for (const [a, b, r, h, c] of [[0, 0, 0.2, 0.62, 'glow ff9a3c'], [0.12, 0.08, 0.13, 0.42, 'glow ffc04a'], [-0.12, 0.05, 0.12, 0.36, 'glow ff7a30'], [0.02, 0.1, 0.09, 0.3, 'glow ffe89a']]) k.lathe(x + a, y + 0.1, z + b, [[0, 0], [r, h * 0.22], [r * 0.6, h * 0.6], [0, h]], c, { sides: 7 })
  k.solid(x - 0.45, z - 0.45, x + 0.45, z + 0.45, y, y + 0.3); k.smoke?.(x, y + 0.9, z)
}
// A stove with a pipe through the ceiling.
export function stove(k, x, z, turn, top, colour = '4a4650') {
  k.within(x, 0, z, turn, k => {
    k.box(0, 0.1, 0, 0.56, 0.62, 0.46, colour, { bevel: 0.04 }).box(0, 0.7, 0, 0.64, 0.05, 0.54, '2f2c36').box(0, 0.24, 0.235, 0.34, 0.26, 0.02, 'glow ff9a3c').box(0, 0.36, 0.25, 0.36, 0.02, 0.02, '2f2c36').box(0, 0.24, 0.25, 0.02, 0.26, 0.02, '2f2c36')
    for (const s of [-1, 1]) k.box(s * 0.2, 0, 0, 0.07, 0.12, 0.36, '2f2c36')
    k.bar([0, 0.72, -0.08], [0, top, -0.08], 0.075, colour, 9).drum(0.14, 0.75, 0.08, 0.1, 0.12, 'c8574a', { sides: 10 })
    k.solid(-0.3, -0.25, 0.3, 0.25, 0, 0.75)
  })
}
const chimney = (k, x, z, low, top, colour) => { k.box(x, low, z, 0.62, top - low, 0.62, colour, { bevel: 0 }).box(x, top, z, 0.78, 0.12, 0.78, '8d8894').drum(x, top + 0.1, z, 0.17, 0.2, 'b5674a', { sides: 9 }).solid(x - 0.31, z - 0.31, x + 0.31, z + 0.31, low, top + 0.12); k.smoke?.(x, top + 0.35, z) }

// ---- Barkwood, where the woodcutters live ------------------------------------------------
const NEST = { x: -12, z: 14.4, y: 6 }     // the great maple with the lookout in it
function woods(shell, inside, blind) {
  const kits = [shell, inside, blind], under = () => 0
  inside.indoor = 1
  const LOGS = { skin: 'logs', base: 'blocks 8e8a94 .55 .3', inner: 'planks c08c56', floor: 'planks a8753f', ceiling: 'planks b07f4c', high: 2.4 }
  const MOSS = { colour: 'tiles 7d8f4e', trim: 'grain 6a4630', over: 0.55 }
  // Timber's own cabin, with a pile of logs beside it to climb its roof.
  cottage(kits, 8, 0.16, -9, 0, { ...LOGS, w: 6.6, d: 5.4, out: 'grain a8703e', trim: 'e8cf9c', front: [door(-1.2, 1.4, 1.8, { leaf: 'planks 4f7a52' }), pane(1.6, 1.5, 0.6, 1.8, { shut: 'planks 4f7a52' })], left: [pane(0, 1.2)], right: [pane(0, 1.2)], roof: { ...MOSS, rise: 2.1, across: true },
    fit(k, out) {
      stove(k, 2.6, -4.6, 0, 2.4); bed(k, -2.45, -4.35, 0, { quilt: 'cloth c8504a' }); rug(k, -0.2, -2.6, 2, 1.4, 'cloth 8a4a3a'); table(k, 1.5, -2.5, 0, { w: 1.1, d: 0.8 }); chair(k, 1.5, -3.25, 0, { pad: 'cloth c8504a' }); chair(k, 1.5, -1.75, 180, { pad: 'cloth c8504a' })
      plate(k, 1.35, 0.48, -2.5, 'Loaf'); k.ware('Pear', 1.55, 0.48, -2.72); mug(k, 1.8, 0.48, -2.35); shelf(k, 0.4, -5, 0, { w: 1.3, h: 1.2, of: ['jars', 'books', 'tins'], rows: 3 }); picture(k, -0.7, 1.45, -5.14, 0.7, 0.5, 'bone', { draw: 'child' }); pendant(k, 0.2, -2.6, { from: 2.32 })
      chimney(out, 2.6, -4.8, 2.4, 5.1, 'blocks 9a949c .5 .28')
    } })
  shell.box(6.8, 0, -8.55, 1.5, 0.1, 0.7, 'slabs a8a2a8', { solid: true })
  // Birch's cabin: the workshop where they carve bones.
  cottage(kits, -8.4, 0.16, 2, 90, { ...LOGS, w: 6, d: 5.2, out: 'grain b98350', trim: '7a4a30', front: [door(1.1, 1.4, 1.8, { leaf: 'planks c8693a' }), pane(-1.4, 1.4)], left: [pane(0, 1.2)], back: [pane(0, 1.6)], roof: { ...MOSS, colour: 'tiles b0653f', rise: 2.1, across: true },
    fit(k) {
      counter(k, -2.2, -2.6, 90, { w: 2.6, d: 0.6, h: 0.52, colour: 'planks 9a6a3c' }); for (const [i, z] of [-3.45, -3.2, -2.95, -2.3, -2.1].entries()) k.ware('Bone', -2.2 + 0.05 * (i % 2), 0.52, z, { tip: 90, turn: 60 + i * 23, hue: ['e8b27a', 'd9a868', 'f6edd8'][i % 3], ...i === 3 && { size: 1.5 } }); k.ware('Hammer', -2.05, 0.52, -2.7, { tip: 90, turn: 30 }); k.ware('Brush', -2.35, 0.52, -2.75, { tip: 90, turn: 80 }); k.ware('Paint', -2.35, 0.52, -2.6, { hue: 'd9483f' }); log(k, [-2.4, 0.66, -1.75], [-1.95, 0.66, -1.75], 0.12); stool(k, -1.45, -2.6, 90, { pad: 'c8693a' })
      shelf(k, 1.9, -4.8, 0, { w: 1.5, h: 1.3, of: ['tins', 'boxes', 'bottles'], rows: 3 }); bed(k, 2.4, -2.6, 0, { quilt: 'cloth 5a8a6a' }); rug(k, 0.4, -2.6, 1.7, 1.7, 'cloth c8a050'); picture(k, -1.6, 1.5, -4.94, 0.7, 0.55, 'sun', { draw: 'child' }); pendant(k, 0.2, -2.6, { from: 2.32, colour: '4f8a6a' })
      for (const [x, z] of [[-1.7, -1.1], [-1.2, -3.9], [-1.9, -4.2]]) k.ball(x, 0.02, z, 0.16, 'e8c070', { tall: 0.2, sides: 7 })
    } })
  shell.box(-8, 0, 0.9, 0.7, 0.1, 1.5, 'slabs a8a2a8', { solid: true })
  // The cookhouse: soup for everybody.
  cottage(kits, 9, 0.16, 11, 180, { ...LOGS, w: 7, d: 5.6, out: 'grain 9a6238', trim: 'f0dcb0', front: [door(0, 1.5, 1.8, { leaf: 'planks b8433a' }), pane(-2.2, 1.3, 0.6, 1.8, { shut: 'planks b8433a' }), pane(2.2, 1.3, 0.6, 1.8, { shut: 'planks b8433a' })], left: [pane(0, 1.4)], right: [pane(0, 1.4)], roof: { ...MOSS, rise: 2.5, over: 0.6 },
    fit(k, out) {
      for (const x of [-1.9, 1.9]) { table(k, x, -2.3, 0, { w: 1.3, d: 0.8, cloth: undefined }); chair(k, x - 0.3, -1.55, 180); chair(k, x + 0.3, -3.05, 0); k.ware('Bowl', x - 0.25, 0.48, -2.15, { hue: 'c8642f' }); k.ware('Bun', x, 0.48, -2.42); mug(k, x + 0.3, 0.48, -2.4, 'd9684a') }
      counter(k, -1.2, -4.5, 0, { w: 2.8, h: 0.52, colour: 'planks b8433a' }); plate(k, -1.8, 0.52, -4.5, 'Carrot'); plate(k, -1.2, 0.52, -4.45, 'Tomato'); for (let i = 0; i < 4; i++) k.ware('Carrot', -2.3 + i * 0.06, 0.52, -4.42, { tip: 84, turn: 8 * i }); k.ware(CORN, -0.5, 0.6, -4.5)
      stove(k, 1.6, -5, 0, 2.4, '5a5560'); k.lathe(1.52, 0.75, -5.05, [[0, 0], [0.2, 0], [0.24, 0.24], [0.2, 0.24], [0.18, 0.2], [0, 0.2]], 'metal b87850', { sides: 12 }); shelf(k, -1.6, -5.2, 0, { w: 1.6, h: 1.5, of: ['jars', 'loaves', 'bottles'], rows: 4 }); pendant(k, -1.9, -2.3, { from: 2.32 }); pendant(k, 1.9, -2.3, { from: 2.32 })
      chimney(out, 1.6, -5.1, 2.4, 5.6, 'blocks 9a949c .5 .28')
    } })
  shell.box(9, 0, 10.55, 1.7, 0.1, 0.7, 'slabs a8a2a8', { solid: true })
  // The smallest house of all.
  cottage(kits, 17.6, 0.12, 2.4, -90, { w: 1.5, d: 1.5, high: 1.95, deep: 0.3, out: 'planks a5744a', inner: 'planks b98a5c', trim: '7a4a30', floor: 'planks 8a5e3a', front: [door(0, 0.9, 1.65)], roof: { ...MOSS, rise: 0.7, over: 0.25 },
    fit(k, out) { k.box(0, 0, -1.02, 1.0, 0.4, 0.44, 'planks c89a62', { solid: true }).drum(0, 0.395, -1.02, 0.14, 0.012, '3a2a28', { sides: 14 }).seat(0, 0.42, -0.98); out.board([[0, -0.14], [0.15, 0.02], [0.13, 0.12], [0.05, 0.13], [0, 0.07], [-0.05, 0.13], [-0.13, 0.12], [-0.15, 0.02]].map(([a, b]) => [a, b + 2.18]), 0, 0.04, 'c8433a') } })
  mill(shell)
  nest(kits)
  // The yard: a fire, logs to sit on, the block where wood is split.
  fire(shell, 2.6, 2.2)
  for (const [x, z, t] of [[2.6, 0, 0], [0.5, 2.6, 90], [2.8, 4.4, 180]]) shell.within(x, 0, z, t, k => { log(k, [-0.85, 0.2, 0], [0.85, 0.2, 0], 0.22); k.solid(-0.8, -0.18, 0.8, 0.18, 0, 0.4).seat(-0.35, 0.42, 0).seat(0.35, 0.42, 0) })
  shell.within(13.6, 0, 4.4, 20, k => { k.drum(0, 0, 0, 0.36, 0.42, BARK, { sides: 11 }).drum(0, 0.41, 0, 0.31, 0.02, HEART, { sides: 11 }); k.bar([0.05, 0.5, 0], [0.62, 0.92, 0.1], 0.028, OAK, 6).box(0.03, 0.42, 0, 0.05, 0.22, 0.2, STEEL, { roll: -38 }); for (const [x, z, t] of [[0.7, -0.3, 20], [-0.6, 0.4, 70], [0.3, 0.75, 130]]) k.within(x, 0.09, z, t, k => log(k, [-0.22, 0, 0], [0.22, 0, 0], 0.09)) }).solid(13.3, 4.1, 13.9, 4.7, 0, 0.44)
  shell.within(15.9, 0, 13.8, 90, k => stack(k, 2.6, 1.2))
  shell.within(12.9, 0, -9.9, 90, k => pile(k, 3.4, 4, 3, 0.27))
  // Over the roofs: stumps from the cabin to the mill, a drum skin on a stump to the next roof.
  for (const [x, z, h, r] of [[2.7, -11.6, 3.2, 0.8], [-0.4, -12.9, 2.7, 0.75], [-3.9, -14.6, 3.1, 0.8]]) stump(shell, x, z, h, r)
  springy(shell, -10.5, -5.4, 1.5, 0.95, 9.6); springy(shell, -11.2, 8.4, 2.6, 0.95, 10.4)
  shell.dog(4.4, 0.2, 60, { name: 'Timber', look: tidy({ coat: 'choco', beard: 'beard', hairColour: 'bark', hat: 'beanie', hatColour: 'coral', top: 'stripes', topColour: 'coral', bottom: 'trousers', bottomColour: 'navy', weight: 0.7, brows: 'bushy' }), doing: { wave: 1 }, lines: ['Welcome to Barkwood. We bark, it is wood. Took us a year to find that name.', 'The log steps go up to the lookout. Count them. I always fall asleep at twelve.', 'Far east of here is a hill with a cave in it. I went in once. I came out faster.', 'Soup is ready in the cookhouse. It is always ready. It is always the same soup.'] })
  shell.sign(8.9, 2.02, 10.86, 1.5, 0.3, 'SOUP', { as: 'burnt', font: 'brush', paper: '#7a3a2c', ink: '#ffe9b8' })
}
function stump(k, x, z, h, r) {
  k.lathe(x, -0.3, z, [[r * 1.35, 0], [r * 1.05, 0.7], [r, h + 0.3 - 0.04], [r * 0.95, h + 0.3], [0, h + 0.3]], BARK, { sides: 12 }).drum(x, h - 0.02, z, r * 0.86, 0.035, HEART, { sides: 12, bevel: 0 }).drum(x, h + 0.005, z, r * 0.5, 0.02, 'd9a868', { sides: 12, bevel: 0 }).drum(x, h + 0.012, z, r * 0.3, 0.02, HEART, { sides: 10, bevel: 0 })
  k.lathe(x, h - 0.5, z, [[r * 1.0, 0.1], [r * 1.09, 0], [r * 1.06, 0.4], [r * 0.99, 0.515], [r * 0.9, 0.51]], 'leaf 7f9a4a', { sides: 12 })
  for (const [a, y] of [[0.7, 0.9], [1.3, 1.35], [3.6, 1.1], [5.2, 1.7]]) k.ball(x + sin(a) * r * 1.02, y, z + cos(a) * r * 1.02, 0.2, y > 1.2 ? 'e2604a' : 'f0c878', { tall: 0.4, sides: 7 })
  k.solid(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, -0.3, h)
}
// A stump with a skin stretched over it.
const springy = (k, x, z, h, r, speed, bark = BARK, skin = 'cloth e2604a') => bouncy(k, x, 0, z, r * 1.75, r * 1.75, h, speed, k => {
  k.lathe(x, -0.3, z, [[r * 1.2, 0], [r * 0.95, 0.6], [r * 0.95, h + 0.2]], bark, { sides: 12 }).lathe(x, h - 0.26, z, [[r * 1.02, 0], [r * 1.04, 0.22], [r * 0.9, 0.26], [0, 0.24]], skin, { sides: 14 }).drum(x, h - 0.02, z, r * 0.5, 0.012, 'cloth fff0d0', { sides: 14, bevel: 0 })
  k.lathe(x, h - 0.2, z, [[r * 1.05, 0], [r * 1.09, 0.035], [r * 1.05, 0.07]], CORD, { sides: 14 })
})
// The sawmill: a long roof on posts, a blade as tall as a dog.
function mill(shell) {
  shell.within(-12, 0, -10, 0, k => {
    for (const x of [-4.4, 0, 4.4]) for (const z of [-0.3, -5.7]) { k.box(x, -0.4, z, 0.26, 3.2, 0.26, 'grain 8a5e3c').solid(x - 0.13, z - 0.13, x + 0.13, z + 0.13, 0, 2.8); if (x) k.bar([x, 1.9, z], [x - Math.sign(x) * 0.8, 2.75, z], 0.06, 'grain 8a5e3c', 6) }
    for (const z of [-0.3, -5.7]) k.box(0, 2.68, z, 9.4, 0.22, 0.24, 'grain 8a5e3c')
    gable(k, 9.2, 5.8, 2.86, 1.7, { colour: 'planks b08050', fill: 'planks 9c6c42', trim: 'grain 6a4630', over: 0.5, across: true })
    k.box(0, 0.36, -3, 5.2, 0.14, 0.9, 'planks b98a5a', { solid: true }); for (const x of [-2.3, 0.7, 2.3]) k.box(x, 0, -3, 0.16, 0.38, 0.8, 'grain 7a5638')
    log(k, [-2.3, 0.76, -3], [-0.35, 0.76, -3], 0.26); k.box(1.3, 0.5, -3.14, 1.8, 0.09, 0.46, 'planks f0d09a').box(1.45, 0.59, -3.1, 1.8, 0.09, 0.46, 'planks e8c288').solid(-2.3, -3.25, -0.35, -2.75, 0.4, 1)
    // The blade and its teeth.
    k.within(-0.1, 0.62, -3, 0, k => { k.drum(0, -0.02, 0, 0.62, 0.04, 'metal d2d6dc', { sides: 24, bevel: 0 }).drum(0, -0.05, 0, 0.14, 0.1, 'c8433a', { sides: 12 }); ring(16, 0.63, (a, b, t) => k.within(a, 0, b, t + 18, k => k.box(0, -0.02, 0, 0.1, 0.04, 0.12, 'metal d2d6dc', { bevel: 0 }))) }, { tip: 90 }); k.solid(-0.7, -3.06, 0.5, -2.94, 0.4, 1.24)
    k.ball(-0.4, 0.02, -2.1, 0.75, 'f0cd8a', { tall: 0.42, sides: 11 }).ball(0.4, 0.02, -1.9, 0.5, 'e8c07a', { tall: 0.4, sides: 10 })
    // New boards, laid to dry.
    for (const [x, z, n] of [[3.2, -5, 7], [-3.2, -5, 5]]) { for (let i = 0; i < n; i++) k.box(x + 0.04 * sin(i * 3), i * 0.13 + 0.03, z, 2.2, 0.08, 0.86, i % 2 ? 'planks f0d09a' : 'planks e2b87c', { bevel: 0 }); for (const s of [-0.8, 0.8]) k.box(x + s, 0, z, 0.08, n * 0.13 - 0.05, 0.8, 'grain 8a5e3c', { bevel: 0 }); k.solid(x - 1.1, z - 0.43, x + 1.1, z + 0.43, 0, n * 0.13) }
  })
  shell.within(-19.4, 0, -13, 90, k => pile(k, 4.2, 5, 4, 0.3))
  shell.within(-6.2, 0, -6.6, 0, k => { for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) k.bar([s * 0.8 - 0.3, 0, z], [s * 0.8 + 0.3, 0.8, z], 0.045, OAK, 6).bar([s * 0.8 + 0.3, 0, z], [s * 0.8 - 0.3, 0.8, z], 0.045, OAK, 6); log(k, [-1.2, 0.62, 0], [1.2, 0.62, 0], 0.2); k.solid(-1.2, -0.3, 1.2, 0.3, 0, 0.8) })
}
// The lookout: a maple that stays golden, a deck in it, a hut on the deck; steps of standing logs and a rope lead up.
function nest(kits) {
  const [shell] = kits, { x, z, y } = NEST, FALL = ['leaf e08a3a', 'leaf f0a848', 'leaf d8703a', 'leaf e89a40']
  shell.lathe(x, -0.8, z, [[1.75, 0], [1.2, 1.4], [0.95, 3.4], [0.8, 7], [0.62, 12.6]], BARK, { sides: 12, smooth: true }).solid(x - 0.75, z - 0.75, x + 0.75, z + 0.75, -0.8, 12)
  ring(6, 1, (a, b) => shell.bar([x + a * 0.6, 1.2, z + b * 0.6], [x + a * 2.1, -0.25, z + b * 2.1], 0.3, BARK, 7), 0.4)
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, out = 3 + 0.5 * sin(i * 5); shell.bar([x, 9.8, z], [x + out * sin(a), 12 + 0.6 * cos(i * 3), z + out * cos(a)], 0.17, BARK, 6) }
  for (let i = 0; i < 13; i++) { const a = i * 2.4, out = i ? 1.4 + 3.1 * ((i * 0.37) % 1) : 0; shell.ball(x + out * sin(a), 13.8 - out * 0.3 + 0.7 * sin(i * 7), z + out * cos(a), 1.95 + 0.4 * cos(i * 4), FALL[i % 4], { sides: 10, tall: 0.66 }) }
  const x0 = x - 3.8, x1 = x + 3.8, z0 = z - 2.6, z1 = z + 5.6
  deck(shell, x0, z0, x1, z1, y, () => 0, { pile: 'grain 7a5236', step: 4, r: 0.14 })
  for (const [a, b] of [[-3, -2], [3, -2], [-3, 2.4], [3, 2.4]]) shell.bar([x + a * 0.2, 3.9, z + b * 0.2], [x + a, y - 0.2, z + b], 0.13, 'grain 7a5236', 6)
  rail(shell, y, [[x0 + 0.1, z0 + 0.1], [x0 + 0.1, z1 - 0.1], [x1 - 0.1, z1 - 0.1], [x1 - 0.1, z + 5]]); rail(shell, y, [[x1 - 0.1, z + 3.4], [x1 - 0.1, z + 0.6]]); rail(shell, y, [[x1 - 0.1, z - 0.9], [x1 - 0.1, z0 + 0.1]])
  cottage(kits, x, y + 0.12, z + 2, 180, { w: 4.4, d: 0.01 + 3.2, high: 2.1, deep: 0.12, out: 'planks c08a52', inner: 'planks d0a068', trim: 'f0dcb0', floor: 'planks a8753f', front: [], back: [], left: [], right: [], roof: { colour: 'tiles c85a3a', trim: 'grain 6a4630', rise: 1.7 }, ...NESTHUT })
  // Up by rope, from the north; it hangs from the lowest branch.
  shell.bar([x, 9.4, z], [x - 2.7, 10.3, z0 - 0.12], 0.15, BARK, 6).vine(x - 2.7, z0 - 0.12, 0, y, 10.25, [0, -1])
  // Up by foot: a stair of standing logs, each as tall as the last and a paw.
  for (let i = 0; i < 19; i++) {
    const t = (18 - i) / 18, a = x1 + 0.42 + t * 11.4, b = z + 4.2 + 2.3 * sin(PI * t), h = 0.3 * (i + 1)
    shell.drum(a, -0.4, b, 0.44, h + 0.4, i % 2 ? BARK : 'grain 8a6444', { sides: 10, bevel: 0 }).drum(a, h - 0.01, b, 0.37, 0.022, i % 3 ? HEART : 'f0d09c', { sides: 10, bevel: 0 }).solid(a - 0.38, b - 0.4, a + 0.38, b + 0.4, -0.4, h)
  }
  // Down by air: a board to jump from, a heap of sawdust to land in.
  shell.box(x1 + 1, y - 0.1, z - 0.15, 2.6, 0.1, 0.8, 'planks f0c878', { solid: true }).box(x1 + 2.1, y - 0.005, z - 0.15, 0.3, 0.012, 0.8, 'e2604a', { bevel: 0 }).bar([x1, y - 1.4, z - 0.15], [x1 + 1.4, y - 0.1, z - 0.15], 0.07, 'grain 7a5236', 6)
  bouncy(shell, x1 + 4.2, 0, z - 0.4, 3, 3, 0.8, 9, k => { k.ball(x1 + 4.2, 0, z - 0.4, 1.95, 'f0cd8a', { tall: 0.42, sides: 13 }); for (const [a, b, r] of [[1.5, 0.9, 0.7], [-1.3, 1.2, 0.8], [0.4, -1.7, 0.75]]) k.ball(x1 + 4.2 + a, 0, z - 0.4 + b, r, 'e4bd74', { tall: 0.4, sides: 9 }) })
  shell.dog(x + 2.2, z - 1.5, 160, { name: 'Birch', look: tidy({ coat: 'cream', hair: 'tuft', hairColour: 'bark', hat: 'cap', hatColour: 'leaf', neck: 'scarf', neckColour: 'sun', top: 'vest', topColour: 'leaf', shoes: 'boots', shoesColour: 'bark' }), doing: { loop: 'look' }, lines: ['Shh. I am looking out. Nobody told me for what.', 'North-east, above the hills: a village in the sky. I have stopped drinking the soup.', 'The yellow board is the quick way down. The sawdust is soft. I checked. Twice.', 'Take the binoculars. South-east you can see the tops of the pyramids.'] }, y)
}
const NESTHUT = {
  front: [door(-0.9, 1.3, 1.7), pane(1.1, 1.1, 0.6, 1.6)], left: [pane(0, 1.1, 0.6, 1.6)], right: [pane(0, 1.1, 0.6, 1.6)], back: [pane(0, 1.8, 0.6, 1.6)],
  fit(k) {
    bed(k, 1.6, -2.3, 0, { quilt: 'cloth e0a03a' }); table(k, -0.7, -2.65, 0, { w: 1.2, d: 0.55 }); stool(k, -0.7, -2.05, 0, { pad: '4f8a6a' }); rug(k, -0.6, -1.3, 1.4, 1, 'cloth c8504a'); shelf(k, -1.85, -1.3, 90, { w: 1.1, h: 0.9, of: ['books', 'boxes'], rows: 2 }); pendant(k, 0, -1.6, { from: 2.02, h: 0.4 })
    k.ware(BINOCULARS, -0.95, 0.53, -2.65).ware(PARACHUTE, 0.5, 0.14, -2.7)
  }
}

// ---- Saltpaw, the fishers by the sea -------------------------------------------------------
// Half a boat's side: from the rim at height 0 to the keel at height 1, for a boat 1 wide to each side.
const RIBS = [[1, 0], [0.97, 0.34], [0.8, 0.68], [0.46, 0.92], [0, 1]]
const beam = t => Math.pow(1 - Math.pow(Math.abs(t), 3.2), 0.75)
// The skin of a boat along z, keel up when `high` is above 0; `long`, `wide` and `high` from its middle.
function hull(k, long, wide, high, paints, { n = 10, both = true } = {}) {
  const at = (i, j, s, thin = 0) => { const t = -1 + 2 * i / n, [a, b] = RIBS[j], w = max(0.02, beam(t)); return [s * max(0, wide * w * a - thin), (high - thin * Math.sign(high)) * b * (1 - 0.22 * t * t) + 0.16 * Math.abs(high) * Math.sign(high) * -t * t * (1 - b), long * t] }
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const q = [at(i, j, s), at(i + 1, j, s), at(i + 1, j + 1, s), at(i, j + 1, s)], out = (s > 0) === (high > 0)
    k.face(...(out ? [q[1], q[0], q[3], q[2]] : q), paints[j])
    if (both) { const q = [at(i, j, s, 0.05), at(i + 1, j, s, 0.05), at(i + 1, j + 1, s, 0.05), at(i, j + 1, s, 0.05)]; k.face(...(out ? q : [q[1], q[0], q[3], q[2]]), 'planks 9a7048') }
  }
}
function boat(k, x, y, z, turn, long, wide, high, paints, tip = {}) {
  k.within(x, y, z, turn, k => {
    hull(k, long, wide, -high, paints, { n: 8 })
    for (const t of [-0.45, 0.25]) k.box(0, -high * 0.35, t * long, wide * 1.8 * beam(t), 0.05, 0.3, 'planks c89a62')
    for (const s of [-1, 1]) k.bar([s * wide * 0.5, 0.06, -long * 0.6], [s * wide * 0.4, 0.02, long * 0.5], 0.025, PALE, 5)
  }, tip)
}
const TEAL = ['planks 3f8f9a', 'planks fff0d4', 'planks 3f8f9a', 'planks d2553f'], CORAL = ['planks e8704a', 'planks fff0d4', 'planks e8704a', 'planks 6a4a5a']
const fish = (k, x, y, z, turn, colour = 'b8c4d0') => k.within(x, y, z, turn, k => k.board([[0, -0.34], [0.085, -0.18], [0.06, -0.06], [0.085, 0.02], [-0.085, 0.02], [-0.06, -0.06], [-0.085, -0.18]], -0.012, 0.012, 'metal ' + colour))
function rack(k, x, z, turn, w, salt = 0) {
  k.within(x, 0, z, turn, k => {
    for (const s of [-1, 1]) { k.bar([s * w / 2, 0, -0.45], [s * w / 2, 1.75, 0.03], 0.045, OAK, 6).bar([s * w / 2, 0, 0.45], [s * w / 2, 1.75, -0.03], 0.045, OAK, 6).bar([s * w / 2, 0.95, -0.24], [s * w / 2, 0.95, 0.24], 0.035, OAK, 5); k.solid(s * w / 2 - 0.08, -0.4, s * w / 2 + 0.08, 0.4, 0, 1.7) }
    for (const [y, a] of [[1.68, 0], [0.96, -0.22], [0.96, 0.22]]) { k.bar([-w / 2 - 0.15, y, a], [w / 2 + 0.15, y, a], 0.03, OAK, 5); for (let i = 0; i < w / 0.24 - 1; i++) if ((i * 5 + salt) % 7) fish(k, -w / 2 + 0.24 * (i + 0.8), y - 0.04, a, 70 + 25 * sin(i * 3 + salt), ['b8c4d0', 'd8a890', '9fb4c4'][(i + salt) % 3]) }
  })
}
// A net hung over a bar between two posts, with floats along its foot.
function net(k, x, z, turn, w, h = 1.6) {
  k.within(x, 0, z, turn, k => {
    for (const s of [-1, 1]) k.bar([s * w / 2, -0.6, 0], [s * w / 2, h + 0.12, 0], 0.055, 'grain 8a6440', 7).solid(s * w / 2 - 0.08, -0.08, s * w / 2 + 0.08, 0.08, 0, h)
    k.bar([-w / 2, h, 0], [w / 2, h, 0], 0.04, 'grain 8a6440', 6)
    const at = (u, v) => [u * w * 0.47, h - v * (h - 0.25) - 0.16 * (1 - u * u) * (1 - v), 0.05 + 0.4 * v * v], n = 9
    for (let i = -n; i <= n; i += 1.5) for (const s of [-1, 1]) { let a = i / n, v = 0; const to = min(1, (1 - s * a) / 1.1); if (to > 0.05) k.bar(at(a, v), at(a + s * to * 1.1, to), 0.009, 'c8d8b0', 3) }
    for (let i = 0; i < 7; i++) { const p = at(-0.95 + i * 0.316, 1); k.ball(p[0], p[1], p[2], 0.075, i % 2 ? 'e8604a' : 'f6c945', { sides: 7 }) }
  })
}
const crate = (k, x, y, z, s, turn = 0, colour = 'planks c09058') => { k.box(x, y, z, s, s, s, colour, { bevel: 0.03, turn }).solid(x - s / 2, z - s / 2, x + s / 2, z + s / 2, y, y + s); for (const t of [0.04, s - 0.12]) k.box(x, y + t, z, s + 0.04, 0.08, s + 0.04, 'planks 8a6038', { bevel: 0, turn }) }
// A net stretched over a ring of cork: it throws.
const netted = (k, x, y, z, r, h, speed, colour = 'e8604a') => bouncy(k, x, y, z, r * 1.8, r * 1.8, h, speed, k => {
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; k.bar([x + r * 0.9 * sin(a), y, z + r * 0.9 * cos(a)], [x + r * 0.9 * sin(a), y + h - 0.05, z + r * 0.9 * cos(a)], 0.05, OAK, 6) }
  k.lathe(x, y + h - 0.16, z, [[r * 0.86, 0.03], [r, 0], [r * 1.05, 0.1], [r * 0.95, 0.17], [r * 0.84, 0.13]], colour, { sides: 16 }).drum(x, y + h - 0.05, z, r * 0.88, 0.02, '4f7f86', { sides: 16, bevel: 0 })
  for (let i = -3; i <= 3; i++) { const l = r * 0.86 * Math.sqrt(1 - (i / 4) ** 2); k.box(x + i * r * 0.22, y + h - 0.035, z, 0.03, 0.012, l * 2, 'e8dcb0', { bevel: 0 }).box(x, y + h - 0.034, z + i * r * 0.22, l * 2, 0.012, 0.03, 'e8dcb0', { bevel: 0 }) }
})
const LIGHT = { x: 50, z: -14, y: 6.6 }
const QUAY = -1.85                         // the pier, less than a metre above the sea
function sea(shell, inside, blind) {
  const kits = [shell, inside, blind], under = floor(SEA), Y = 0.9
  inside.indoor = 1
  const WOOD = { colour: 'planks b08a62', pile: 'grain 80624a' }
  // The street on piles, three houses along it.
  deck(shell, 26, 2, 56, 6, Y, under, { ...WOOD, step: 3.8 })
  deck(shell, 26.4, -3.5, 35.6, 1.97, Y, under, { ...WOOD, step: 4.4 }); deck(shell, 38, -3.5, 45, 1.97, Y, under, { ...WOOD, step: 4.4 }); deck(shell, 33.4, 6.03, 48.6, 11.6, Y, under, { ...WOOD, step: 4.4 })
  shell.within(26, Y, 4, -90, k => steps(k, 3, Y - under(23.8, 4), { ...WOOD, side: WOOD.pile, low: 0.2 }))
  const HOUSE = { high: 2.4, deep: 0.1, floor: 'planks c8a070', ceiling: 'planks e8d8b8', trim: 'fff6e6' }, SHINGLE = { trim: 'fff6e6', over: 0.5 }
  cottage(kits, 32, Y + 0.1, 1.2, 0, { ...HOUSE, w: 6, d: 4.4, out: 'planks 5fa3b0', inner: 'planks f0e4c8', front: [door(1.2, 1.4, 1.8, { leaf: 'planks f2b844' }), pane(-1.3, 1.5, 0.6, 1.8, { shut: 'planks f2b844' })], left: [pane(0, 1.1)], back: [pane(0, 1.8)], roof: { ...SHINGLE, colour: 'tiles 6d7f92', rise: 2 },
    fit(k) {
      bed(k, -2.4, -3.35, 0, { quilt: 'cloth 4f8fc0' }); rug(k, 0.3, -1.6, 1.8, 1.3, 'cloth 4f9fb0'); table(k, 1.9, -2.6, 0, { w: 1.2, d: 0.8 }); chair(k, 1.9, -3.4, 0, { pad: 'cloth f2b844' }); chair(k, 1.9, -1.8, 180, { pad: 'cloth f2b844' }); plate(k, 2, 0.48, -2.6, 'Fish', '4f9fb0'); k.ware('Lemon', 2.12, 0.48, -2.36, { roll: 90, turn: 30 })
      shelf(k, -0.6, -3.98, 0, { w: 1.2, h: 0.55, of: ['tins', 'jars'], rows: 1 }); plate(k, 1.5, 0.48, -2.5, 'Bun'); pendant(k, 0.3, -1.8, { from: 2.32, colour: '4f9fb0' }); mug(k, 2.35, 0.48, -2.8, 'e8604a')
      netted(k, -2.35, 0, -1.3, 0.4, 0.28, 5)
    } })
  cottage(kits, 41.5, Y + 0.1, 1.2, 0, { ...HOUSE, w: 6, d: 4.4, out: 'planks e07a5a', inner: 'planks f4ead4', front: [door(-1.2, 1.4, 1.8, { leaf: 'planks 3f7a86' }), pane(1.3, 1.5, 0.6, 1.8, { shut: 'planks 3f7a86' })], right: [pane(0, 1.1)], left: [pane(0, 1.1)], back: [pane(0, 1.8)], roof: { ...SHINGLE, colour: 'tiles 4f6f80', rise: 2 },
    fit(k) {
      counter(k, 1.2, -3.2, 0, { w: 2.8, h: 0.52, colour: 'planks 3f7a86', till: -0.9 }); for (let i = 0; i < 14; i++) k.ware('Fish', 0.7 + (i % 7) * 0.27, 0.52, -3.28 + (i / 7 | 0) * 0.17, { tip: 90, turn: 25 + i * 7 % 13, hue: ['7fa8c0', 'd8a890', 'b8c4d0', 'e0a04a'][i * 3 % 4] })
      shelf(k, -1.9, -3.98, 0, { w: 1.4, h: 1.4, of: ['tins', 'boxes', 'tins', 'jars'], rows: 4 }); stool(k, 0.6, -2.5, 180, { pad: 'e8604a' }); stool(k, 1.5, -2.5, 180, { pad: 'e8604a' }); barrel(k, 2.4, 0, -1); picture(k, 1.85, 1.5, -4.14, 1, 0.55, 'FRESH\nor nearly', { paper: '#2f5f6a', ink: '#fff0d0' }); pendant(k, 0.3, -1.8, { from: 2.32, colour: 'e8604a' }); k.ware(CORN, 0.2, 0.6, -3.1)
    } })
  cottage(kits, 37, Y + 0.1, 6.8, 180, { ...HOUSE, w: 6.4, d: 4.4, out: 'planks f2cf7a', inner: 'planks f4ead4', front: [door(0, 1.4, 1.8, { leaf: 'planks c85a48' }), pane(-2, 1.1, 0.6, 1.8), pane(2, 1.1, 0.6, 1.8)], left: [pane(0, 1.1)], right: [pane(0, 1.1)], back: [pane(-1.2, 1.4)], roof: { ...SHINGLE, colour: 'tiles 6d7f92', rise: 2.1 },
    fit(k) {
      sofa(k, -2.7, -2.2, 90, { w: 1.5, colour: 'cloth 4f7f9a', cushions: 'cloth 7fb4c4' }); table(k, -1.5, -2.2, 0, { w: 0.8, d: 0.8, round: true }); mug(k, -1.4, 0.48, -2.1); bed(k, 2.6, -3.35, 0, { quilt: 'cloth e8705a' }); shelf(k, 1.2, -3.98, 0, { w: 1.2, h: 1.3, of: ['books', 'bottles', 'books'], rows: 3 }); rug(k, 0, -1.8, 1.4, 1.8, 'cloth e8a050'); pendant(k, 0, -2.2, { from: 2.32, colour: 'f2b844' }); k.ware(RADIO, -1.65, 0.53, -2.4)
    } })
  keel(kits, 11, under(11, -9) + 0.14, -9)
  // Where the fish is smoked, down on the sand.
  cottage(kits, 14, under(14, 12) + 0.14, 12, 180, { w: 3.8, d: 3.6, high: 2.2, out: 'planks 5a4a52', inner: 'planks 6a5148', trim: 'e8d0a0', floor: 'slabs 8a8088', base: 'blocks a39ba0 .5 .28', front: [door(0, 1.3, 1.75, { leaf: 'planks c85a48' })], left: [pane(0, 0.9, 0.9, 1.7)], roof: { colour: 'tiles 8a5648', trim: 'e8d0a0', rise: 1.7 },
    fit(k, out) { stove(k, -1.2, -3, 0, 2.2, '5a4640'); for (const z of [-1.4, -2.3]) { k.bar([-1.7, 1.85, z], [1.7, 1.85, z], 0.03, OAK, 5); for (let i = 0; i < 9; i++) if (i !== 4) fish(k, -1.3 + i * 0.33, 1.82, z, 60, ['c89060', 'b87a4a'][i % 2]) } table(k, 1.2, -2.9, 0, { w: 0.9, d: 0.6 }); plate(k, 1.2, 0.48, -2.9, 'Fish'); chimney(out, -1.2, -3.1, 2.2, 4.4, 'brick a5604a') } })
  light(shell, under)
  // Racks, nets and boats on the beach.
  shell.within(0, under(20, 12), 0, 0, k => { rack(k, 20, 12.5, 90, 3.2); rack(k, 22.4, 12.5, 90, 3.2, 3) })
  shell.within(0, under(20, -8), 0, 0, k => { net(k, 20.4, -7, -25, 3.4); net(k, 18.6, -13, 20, 3) })
  boat(shell, 54, under(54, 13) + 0.62, 13, 70, 2.3, 0.85, 0.6, CORAL, { roll: 9 }); shell.solid(52.4, 12, 55.6, 14, -3, under(54, 13) + 0.45)
  boat(shell, 77, -2.62, 9.2, 86, 2.6, 0.95, 0.6, TEAL); shell.solid(74.8, 8.5, 79.2, 9.9, -4, -2.75).bar([76.5, -2.6, 8.4], [76, QUAY + 0.3, 5.3], 0.02, CORD, 5)
  // Crates to climb the first roof, and on over all three; a net to throw one up to the crow's nest.
  crate(shell, 27.3, Y, 1, 0.8, 0, 'planks c8945a'); crate(shell, 27.45, Y, -0.3, 0.8, 0); crate(shell, 27.45, Y + 0.8, -0.3, 0.75, 0, 'planks d8a870'); barrel(shell, 27.3, Y, -2.2); barrel(shell, 26.8, Y, -2.8, { colour: 'planks 4f8a90' })
  netted(shell, 43.4, Y, 8.8, 0.95, 0.4, 10.6)
  for (const [a, b] of [[46.2, 7.6], [48.2, 7.6], [46.2, 9.6], [48.2, 9.6]]) shell.bar([a, Y, b], [47.2 + (a - 47.2) * 0.8, 5.5, 8.6 + (b - 8.6) * 0.8], 0.08, WOOD.pile, 7)
  deck(shell, 46, 7.4, 48.4, 9.8, 5.5, () => 9, { colour: 'planks d8a870', pile: WOOD.pile }); rail(shell, 5.5, [[46.1, 9.7], [48.3, 9.7], [48.3, 7.5], [46.1, 7.5]], { colour: 'fff6e6', high: 0.5 })
  shell.bar([48.2, 5.4, 9.6], [48.2, 8.6, 9.6], 0.06, 'fff6e6', 7).ware(PARACHUTE, 47.7, 5.64, 8.9)
  flags(shell, [48.2, 8.5, 9.6], [41.5, 5.8, 1.6], 0.5, ['e8604a', 'fff0d0', '4f9fb0', 'f6c945']); flags(shell, [41.5, 5.75, -3], [50, 7.4, -13], 0.7, ['f6c945', '4f9fb0', 'fff0d0', 'e8604a'])
  // The pier: down to the water and out to where it is deep.
  shell.within(56, Y, 4, 90, k => steps(k, 2.6, Y - QUAY, { ...WOOD, side: WOOD.pile }))
  deck(shell, 60, 2.7, 90, 5.3, QUAY, under, { ...WOOD, step: 4.2, r: 0.12 }); deck(shell, 90, 0, 96, 8, QUAY, under, { ...WOOD, step: 3.4, over: 0.75 })
  shell.within(96, QUAY, 4, 90, k => steps(k, 3, 1.7, { ...WOOD, side: WOOD.pile }))
  crate(shell, 91, QUAY, 7.2, 0.7, 0); crate(shell, 91.8, QUAY, 7.3, 0.55, 0, 'planks d8a870'); barrel(shell, 90.8, QUAY, 0.8, { colour: 'planks 4f8a90' }); barrel(shell, 91.5, QUAY, 0.7); shell.within(0, QUAY, 0, 0, k => rack(k, 94.4, 7.2, 0, 2.2, 2)); crate(shell, 62.6, QUAY, 3.2, 0.55, 0, 'planks d8a870'); shell.ware(ROPE, 62.6, QUAY + 0.6, 3.2)
  for (const [x, z, c, turn] of [[95.2, 1.6, 'd9483f', 86], [95.1, 5.9, '3f8f9a', 94], [91.2, 1.3, 'f6c945', 20]]) shell.ware('Fishing rod', x, QUAY + 0.01, z, { tip: 90, turn, hue: c })
  // Floats to hop along, to a raft with something on it.
  for (let i = 0; i < 4; i++) { const z = -2.4 - i * 2.5, x = 93 + (i % 2 ? 0.5 : -0.3); bouncy(shell, x, -3.3, z, 1.7, 1.7, 0.95, 5.6, k => k.lathe(x, -3.3, z, [[0.4, 0], [0.98, 0.3], [1.02, 0.55], [0.94, 0.82], [0.7, 0.95], [0, 0.93]], i % 2 ? 'fff0d4' : 'e8604a', { sides: 16 }).lathe(x, -2.84, z, [[1.03, 0], [1.05, 0.1], [1.03, 0.2]], i % 2 ? 'e8604a' : 'fff0d4', { sides: 16 })) }
  for (let i = 0; i < 7; i++) log(shell, [91.4, -2.72, -13.6 - i * 0.42], [94.8, -2.72, -13.6 - i * 0.42], 0.21, 'grain a8845c'); shell.solid(91.4, -16.4, 94.8, -13.4, -3.4, -2.52); crate(shell, 92, -2.52, -15.6, 0.7, 0, 'planks f2b844'); shell.ware(BINOCULARS, 92, -1.76, -15.6); shell.bar([94.3, -2.6, -15.9], [94.3, -0.4, -15.9], 0.05, OAK, 6).board([[94.3, -0.45], [94.32, -1.1], [95.3, -0.75]], -15.91, -15.89, 'cloth e8604a')
  shell.dog(30, 4.9, 170, { name: 'Captain Barnacle', look: tidy({ coat: 'silver', beard: 'beard', hairColour: 'cream', hat: 'cap', hatColour: 'navy', top: 'stripes', topColour: 'navy', bottom: 'trousers', bottomColour: 'navy', shoes: 'boots', shoesColour: 'sun', weight: 0.6 }), doing: { wave: 1 }, lines: ['Ahoy! This is Saltpaw. My house is a boat. It sails very slowly.', 'East in the bay, under the waves, lies a city. Dive and look. Wipe your paws first.', 'Climb the lighthouse by its rope. I would show you, but I am a captain, not a monkey.', 'Crates, roof, roof, roof, net, crow’s nest. That is my way to breakfast.'] }, Y)
  shell.dog(64.4, 3.2, -90, { name: 'Nell', look: tidy({ coat: 'mint', hat: 'straw', neck: 'bandana', neckColour: 'coral', top: 'tee', topColour: 'cream', bottom: 'shorts', bottomColour: 'sky', cheeks: 'freckles' }), doing: { sit: 0, loop: 'look' }, lines: ['I am fishing. The rod is at home. So is the bait.', 'I dropped my binoculars on the raft at the far end. The floats are bouncy. I am not.', 'On calm days you can see roofs down there, further out to the east.'] }, QUAY)
  shell.sign(33.2, Y + 2.05, 1.32, 1.4, 0.26, 'ON LAND', { as: 'burnt', font: 'round', paper: '#2f5f6a', ink: '#fff0d0' })
}
// A house that was a boat: turned over, set on short walls, its bow over the door.
function keel(kits, x, y, z) {
  const long = 4.9, wide = 2.9, high = 2.1, D = 5
  cottage(kits, x, y, z, 90, { w: 4.6, d: D, high: 1.9, out: 'planks e8d8b0', inner: 'planks d8b888', trim: '3f7a86', floor: 'planks b08050', base: 'blocks a39ba0 .5 .28', front: [door(0, 1.4, 1.75, { leaf: 'planks d2553f' })], back: [pane(0, 1.6)], left: [pane(0, 1.1), pane(-1.6, 0.7)], right: [pane(0, 1.1), pane(1.6, 0.7)],
    fit(k, out) {
      out.within(0, 1.72, -D / 2, 0, k => {
        hull(k, long, wide, high, TEAL, { n: 12 })
        k.board([[-2.32, 0.16], [2.32, 0.16], [2.45, high * 0.34], [2.05, high * 0.64], [1.15, high * 0.87], [0, high * 0.94], [-1.15, high * 0.87], [-2.05, high * 0.64], [-2.45, high * 0.34]], -D / 2, D / 2, 'planks e8d8b0')
        k.box(0, high - 0.12, 0, 0.16, 0.24, long * 1.5, 'planks 8a4a40').box(0, 0.06, -long * 0.97, 0.16, high * 0.91, 0.7, 'planks 8a4a40')
        // What one walks on, in slices as wide as the boat is there.
        for (const [a, b] of [[-0.86, -0.62], [-0.62, 0.62], [0.62, 0.86]]) { const t = Math.abs(a + b) / 2, m = a * b < 0 ? 0 : t, w = wide * beam(m), h = high * (1 - 0.22 * m * m); k.roof(a * long, b * long, 0.05, [[-w, 0.1], [-w * 0.8, h * 0.68], [-w * 0.46, h * 0.92], [0, h + 0.02], [w * 0.46, h * 0.92], [w * 0.8, h * 0.68], [w, 0.1]]) }
        for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.ball(s * wide * 0.83, high * 0.62 + 0.1 * (i % 2), -2.6 + i * 1.3 + 0.3 * sin(i * 3), 0.07, 'f4ecd8', { sides: 6 })
      })
      for (const s of [-1, 1]) out.bar([s * 1.3, -0.5, 1.7], [s * 1.3, 1.95, 1.7], 0.08, 'planks 9a7048', 7).solid(s * 1.3 - 0.1, 1.6, s * 1.3 + 0.1, 1.8, 0, 1.9)
      out.lathe(0.95, 1.3, 0.1, [[0.2, 0], [0.27, 0.05], [0.2, 0.1], [0.14, 0.05], [0.2, 0]], 'e8604a', { tip: 90, sides: 14 })
      sofa(k, -1.8, -2, 90, { w: 1.4, colour: 'cloth c8574a', cushions: 'cloth f0a070' }); bed(k, 1.75, -4, 0, { quilt: 'cloth 3f8f9a' }); table(k, 0.1, -3.4, 0, { w: 0.9, d: 0.7, round: true }); chair(k, 0.1, -4.1, 0); mug(k, 0.2, 0.48, -3.4); shelf(k, -1.5, -4.62, 0, { w: 1.2, h: 1.1, of: ['books', 'jars', 'boxes'], rows: 3 }); rug(k, 0.1, -1.7, 1.4, 1.9, 'cloth 4f8fa0'); pendant(k, 0.1, -2.4, { from: 1.82, h: 0.35 })
    } })
  kits[0].box(x + 0.45, y - 0.2, z, 0.8, 0.12, 1.7, 'slabs a8a2a8', { solid: true })
}
// The lighthouse: a rope up to the gallery round the lamp.
function light(k, under) {
  const { x, z, y } = LIGHT, foot = under(x, z)
  k.within(x, 0, z, 0, k => {
    k.lathe(0, foot - 0.7, 0, [[2.5, 0], [2.3, 1.1], [2.05, 1.5], [0, 1.5]], 'blocks a8a2aa .7 .4', { sides: 16 }).solid(-1.8, -1.8, 1.8, 1.8, foot - 0.7, foot + 0.8)
    const low = foot + 0.75, r = t => 1.62 - 0.5 * t
    for (let i = 0; i < 5; i++) k.lathe(0, low + (y - low) * i / 5, 0, [[r(i / 5), 0], [r((i + 1) / 5), (y - low) / 5]], i % 2 ? 'plaster fff4e4' : 'plaster d9503f', { sides: 18 })
    k.solid(-1.2, -1.2, 1.2, 1.2, foot, y - 0.1)
    for (const [t, a] of [[0.3, 40], [0.62, 200], [0.7, 20]]) k.within(0, low + (y - low) * t, 0, a, k => k.box(0, 0, r(t) - 0.04, 0.5, 0.7, 0.16, 'fff4e4').box(0, 0.08, r(t) + 0.02, 0.34, 0.5, 0.12, 'glass 5b6f86', { bevel: 0 }))
    k.lathe(0, y - 0.5, 0, [[1.1, 0], [1.9, 0.36], [2.05, 0.4], [2.05, 0.5], [0, 0.5]], 'fff4e4', { sides: 18 }).solid(-1.78, -1.78, 1.78, 1.78, y - 0.2, y)
    // The rail leaves a gap where the rope is.
    ring(14, 1.93, (a, b, t, i) => { if (i) k.bar([a, y, b], [a, y + 0.6, b], 0.035, '3f4a56', 5) })
    for (let i = 1; i < 13; i++) { const p = i / 14 * 2 * PI, q = (i + 1) / 14 * 2 * PI; k.bar([1.93 * sin(p), y + 0.58, 1.93 * cos(p)], [1.93 * sin(q), y + 0.58, 1.93 * cos(q)], 0.035, '3f4a56', 5) }
    k.drum(0, y, 0, 0.85, 0.35, 'd9503f', { sides: 14 }).drum(0, y + 0.34, 0, 0.78, 1.15, 'glow ffe9a8', { sides: 12, bevel: 0 }); ring(6, 0.82, (a, b) => k.bar([a, y + 0.3, b], [a, y + 1.5, b], 0.035, '3f4a56', 5))
    k.lathe(0, y + 1.46, 0, [[1.1, 0], [1.12, 0.08], [0.6, 0.62], [0.12, 0.9], [0.1, 1.1], [0, 1.12]], 'd9503f', { sides: 14 }).ball(0, y + 2.62, 0, 0.13, 'metal e8c060', { sides: 9 }).solid(-0.72, -0.72, 0.72, 0.72, y, y + 2)
    k.bar([0, y + 1.75, 0.6], [0, y + 2.7, 2.1], 0.06, '3f4a56', 6).vine(0, 1.92, foot + 0.02, y, y + 2.62, [0, 1])
    k.box(0, foot + 1.55, 1.72, 1.1, 0.46, 0.06, 'planks 3f7a86', { tip: -5 }).within(0, foot + 1.78, 1.77, 0, k => k.sign(0, 0, 0, 1.02, 0.36, 'UP? ROPE!', { as: 'burnt', font: 'cave', paper: '#3f7a86', ink: '#fff3d0' }), { tip: -5 })
    k.ware(PARACHUTE, 1.25, y + 0.14, -1.1)
  })
}

// ---- Howlhorn, high up in the snow ---------------------------------------------------------
const drift = (k, x, z, r, tall = 0.35, n = 0) => k.ball(x, 0.02, z, r, n % 2 ? 'eaf0fa' : SNOW, { tall, sides: 11 })
// Hay: a bale to climb on, and a heap that throws.
export const bale = (k, x, y, z, turn = 0) => k.within(x, y, z, turn, k => { k.box(0, 0, 0, 1.3, 0.78, 0.9, 'grain dcb452', { bevel: 0.08, solid: true }); for (const s of [-0.36, 0.36]) k.box(s, -0.005, 0, 0.05, 0.795, 0.915, 'b5633f', { bevel: 0 }) })
export const hay = (k, x, z, r, h, speed) => bouncy(k, x, 0, z, r * 1.7, r * 1.7, h, speed, k => { k.ball(x, 0.05, z, r, 'grain e2bc58', { tall: h / r * 1.02, sides: 13 }); for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.4; k.ball(x + r * 0.86 * sin(a), 0.04, z + r * 0.86 * cos(a), r * 0.34, i % 2 ? 'grain d2a546' : 'grain e8c870', { tall: 0.7, sides: 8 }) } })
const ski = (k, x, y, z, turn, colour) => k.within(x, y, z, turn, k => { for (const s of [-0.09, 0.09]) k.box(s, 0, 0, 0.1, 1.55, 0.025, colour, { bevel: 0 }).box(s, 1.52, 0.035, 0.09, 0.16, 0.025, colour, { bevel: 0, tip: 28 }).box(s, 0.6, 0.02, 0.1, 0.16, 0.05, '3f3a46', { bevel: 0 }) }, { tip: -11 })
function sled(k, x, y, z, turn, colour, tip = 0) {
  k.within(x, y, z, turn, k => {
    for (const s of [-1, 1]) k.box(s * 0.22, 0, 0, 0.05, 0.05, 1.1, OAK).bar([s * 0.22, 0.02, 0.54], [s * 0.22, 0.3, 0.7], 0.026, OAK, 6).box(s * 0.22, 0.04, -0.3, 0.05, 0.2, 0.05, OAK).box(s * 0.22, 0.04, 0.25, 0.05, 0.2, 0.05, OAK)
    for (const s of [-0.16, 0, 0.16]) k.box(s, 0.23, -0.02, 0.14, 0.035, 1, colour)
  }, { tip })
}
// A dog of snow, that sits and waits for spring.
const snowdog = (k, x, z, turn) => k.within(x, 0, z, turn, k => {
  k.ball(0, 0.42, 0, 0.52, SNOW, { sides: 14, tall: 0.9 }).ball(0, 1.06, 0.04, 0.38, SNOW, { sides: 14 }).ball(0, 0.98, 0.38, 0.16, SNOW, { sides: 10 }).ball(0, 1.02, 0.54, 0.055, '3a3444', { sides: 7 })
  for (const s of [-1, 1]) k.ball(s * 0.14, 1.16, 0.37, 0.05, '3a3444', { sides: 7 }).ball(s * 0.3, 0.12, 0.42, 0.17, SNOW, { sides: 9 }).within(s * 0.2, 1.36, 0, 0, k => k.board([[-0.12, 0], [0.12, 0], [s * 0.14, 0.4]], -0.05, 0.05, SNOW), { roll: -s * 22 })
  k.lathe(0, 0.74, 0.02, [[0.32, 0], [0.38, 0.05], [0.33, 0.13]], 'cloth d9503f', { sides: 14 }).box(0.16, 0.42, 0.4, 0.13, 0.36, 0.04, 'cloth d9503f', { tip: -14 }).solid(-0.4, -0.4, 0.4, 0.5, 0, 1.3)
})
const TOWER = { x: -1.5, z: -14, y: 6 }
function alps(shell, inside, blind) {
  const kits = [shell, inside, blind], under = floor(ALPS), GAY = ['d9503f', 'f6c945', '4f8fc0', 'fff6e6', '5f9a57']
  inside.indoor = 1
  const STONE = { out: 'blocks a9a4b2 .62 .3', inner: 'planks d2a066', floor: 'planks a06c3c', ceiling: 'planks b98048', trim: 'grain 7a4a2c', high: 2.4 }
  const ROOF = { colour: 'planks 7a5040', fill: 'planks a8683a', trim: 'grain 7a4a2c', cap: { t: 0.2, colour: SNOW }, over: 0.6 }
  const RED = { shut: 'planks c8483a' }, GREEN = { shut: 'planks 4f7f5a' }
  // A balcony under the gable, flowers on it that nobody has told of the snow.
  const balcony = (k, w, y, colours) => { k.box(0, y, 0.42, w, 0.1, 0.84, 'planks 9a6238').solid(-w / 2, 0, w / 2, 0.84, y, y + 0.1); for (const s of [-1, 1]) k.bar([s * w * 0.42, y - 0.62, 0.02], [s * w * 0.42, y, 0.66], 0.05, 'grain 7a4a2c', 6); rail(k, y + 0.1, [[-w / 2 + 0.05, 0.05], [-w / 2 + 0.05, 0.79], [w / 2 - 0.05, 0.79], [w / 2 - 0.05, 0.05]], { high: 0.5, step: 0.5, colour: 'grain 9a6238' }); blooms(k, 0, y + 0.28, 0.93, w * 0.86, colours); k.box(0, y + 0.1, 0.03, 0.8, 0.95, 0.05, 'planks 7a4a2c').box(0, y + 0.55, 0.06, 0.62, 0.4, 0.03, 'glass 5b6f86', { bevel: 0 }) }
  // Edel's kitchen, the oldest house.
  cottage(kits, -11, 0.12, -9, 0, { ...STONE, w: 7, d: 6, front: [door(0, 1.4, 1.8, { leaf: 'planks c8483a' }), pane(-2.2, 1.1, 0.7, 1.8, RED), pane(2.2, 1.1, 0.7, 1.8, RED)], left: [pane(0, 1.2)], right: [pane(0.6, 1.2)], back: [pane(-1.6, 1.1)], roof: { ...ROOF, rise: 2.9 },
    fit(k, out) {
      stove(k, 2.7, -5.1, 0, 2.4, '4f7f8a'); table(k, -1.4, -2.6, 0, { w: 1.5, d: 0.9, cloth: 'checks d9503f 7' }); for (const [x, z, t] of [[-1.8, -3.45, 0], [-1, -3.45, 0], [-1.8, -1.75, 180], [-1, -1.75, 180]]) chair(k, x, z, t); k.lathe(-1.4, 0.48, -2.6, [[0, 0], [0.14, 0], [0.19, 0.12], [0.16, 0.12], [0.14, 0.09], [0, 0.09]], 'c8483a', { sides: 12 }).drum(-1.4, 0.565, -2.6, 0.145, 0.01, 'f6d26a', { sides: 12, bevel: 0 }); plate(k, -1.85, 0.48, -2.4, 'Loaf', 'd9503f'); plate(k, -0.95, 0.48, -2.8, 'Bun', 'd9503f')
      bed(k, 2.75, -3, 0, { quilt: 'cloth d9503f' }); shelf(k, -0.6, -5.6, 0, { w: 1.7, h: 1.5, of: ['jars', 'loaves', 'tins', 'jars'], rows: 4 }); rug(k, 1, -1.7, 1.6, 1.3, 'cloth 4f7f8a'); picture(k, 1.6, 1.5, -5.74, 0.8, 0.6, 'mountain', { draw: 'child' }); pendant(k, -1.4, -2.6, { from: 2.32, h: 0.5, colour: 'c8483a' })
      chimney(out, 2.7, -5.46, 2.4, 5.5, 'blocks a9a4b2 .4 .25'); out.within(0, 0, 0, 0, k => balcony(k, 3.4, 2.55)); for (const x of [-2.2, 2.2]) blooms(out, x, 0.5, 0.16, 1.1)
    } })
  // The inn: long tables and cheese.
  cottage(kits, 8.5, 0.12, -10, 0, { ...STONE, w: 8.4, d: 6.6, out: 'plaster f4e8d2', base: 'blocks a39eac .55 .3', front: [door(-1.4, 1.5, 1.85, { leaf: 'planks 4f7f5a' }), pane(1, 1.2, 0.7, 1.8, GREEN), pane(3, 1, 0.7, 1.8)], left: [pane(0, 1.4)], right: [pane(0, 1.4)], back: [pane(0, 1.6)], roof: { ...ROOF, rise: 3.2 },
    fit(k, out) {
      for (const z of [-2.2, -4.2]) { table(k, 1.9, z, 0, { w: 2.6, d: 0.75 }); for (const s of [-1, 1]) bench(k, 1.9, z + s * 0.66, s > 0 ? 180 : 0, { w: 2.3, colour: 'planks b0793f', iron: '6b4229' }); mug(k, 1.2, 0.48, z, 'fbf6ea'); mug(k, 2.6, 0.48, z + 0.1, 'fbf6ea'); plate(k, 1.9, 0.48, z, 'Loaf', '4f7f5a'); k.ware('Candle', 2.2, 0.48, z) }
      counter(k, -2.6, -4.9, 0, { w: 2.6, h: 0.54, colour: 'planks 4f7f5a', till: 0.8 }); shelf(k, -2.6, -6.2, 0, { w: 2.4, h: 1.5, of: ['bottles', 'loaves', 'jars', 'bottles'], rows: 4 }); wheel(k, -3.2, 0.54, -4.9, 0.24); wheel(k, -2.6, 0.54, -4.85, 0.2, true); stove(k, -3.6, -2.6, 90, 2.4); rug(k, -1.4, -1.6, 1.4, 1.7, 'cloth 4f7f5a'); pendant(k, 1.9, -2.2, { from: 2.32, h: 0.5, colour: '4f7f5a' }); pendant(k, 1.9, -4.2, { from: 2.32, h: 0.5, colour: '4f7f5a' }); picture(k, 2.4, 1.5, -6.34, 0.9, 0.62, 'sun', { draw: 'child' }); k.ware(CORN, -2, 0.62, -4.9)
      chimney(out, -3, -5.6, 2.4, 6, 'blocks a9a4b2 .4 .25'); out.within(0, 0, 0, 0, k => balcony(k, 4.4, 2.55, ['f6c945', 'e8574a', 'f3a0c0'])); blooms(out, 1, 0.5, 0.16, 1.2, ['f6c945', 'ffffff', 'e8574a'])
      out.sign(2.95, 2.03, 0.07, 1.5, 0.28, 'CHEESE INN', { as: 'brush', font: 'farm', paper: '#f4e8d2', ink: '#7a3020' })
    } })
  // Where Yodel sleeps, when Yodel sleeps.
  cottage(kits, 14.5, 0.12, 3, -90, { ...STONE, w: 6.2, d: 5.6, out: 'planks 9a6238', skin: 'logs', base: 'blocks a39eac .55 .3', front: [door(1.2, 1.4, 1.8, { leaf: 'planks 4f8fc0' }), pane(-1.4, 1.3, 0.6, 1.8, { shut: 'planks 4f8fc0' })], left: [pane(0, 1.2)], right: [pane(0, 1.2)], back: [pane(0, 1.5)], roof: { ...ROOF, rise: 2.6 },
    fit(k, out) {
      for (const [x, z, c] of [[-2.5, -4.75, '4f8fc0'], [-1.5, -4.75, 'd9503f']]) bed(k, x, z, 0, { quilt: 'cloth ' + c }); sofa(k, -2.55, -1.9, 90, { w: 1.4, colour: 'cloth 4f7f5a', cushions: 'cloth f0e0c0' }); stove(k, 2.5, -4.8, 0, 2.4, '6a4a4a'); rug(k, 0, -2.6, 2, 1.8, 'cloth 4f8fc0'); table(k, 1.9, -2.7, 0, { w: 0.9, d: 0.9, round: true }); stool(k, 1.2, -2.7, 0, { pad: '4f8fc0', colour: OAK }); mug(k, 1.9, 0.48, -2.6)
      // The horn that is longer than its player.
      k.bar([0.2, 1.3, -5.28], [1.3, 1.75, -5.28], 0.035, PALE, 8).bar([1.3, 1.75, -5.28], [1.62, 1.72, -5.28], 0.06, PALE, 8); pendant(k, 0, -2.6, { from: 2.32, colour: '4f8fc0' }); chimney(out, 2.2, -4.9, 2.4, 5.2, 'blocks a9a4b2 .4 .25'); blooms(out, -1.4, 0.4, 0.2, 1.3)
    } })
  // The cheese cellar: wheels up to the ceiling.
  cottage(kits, -15, 0.12, 5, 90, { ...STONE, w: 6, d: 5.4, front: [door(0, 1.4, 1.8, { leaf: 'planks e0a63a' }), pane(-2, 0.9, 0.9, 1.7)], right: [pane(0, 1)], back: [pane(0, 1)], roof: { ...ROOF, rise: 2.5 },
    fit(k) {
      for (const [x, z, t] of [[-2.55, -2.6, 90], [0, -4.95, 0]]) k.within(x, 0, z, t, k => { for (const s of [-1.1, 0, 1.1]) k.box(s, 0, 0, 0.07, 1.75, 0.5, OAK); for (const y of [0.25, 0.78, 1.31]) { k.box(0, y, 0, 2.3, 0.05, 0.52, OAK); for (let i = 0; i < 4; i++) wheel(k, -0.83 + i * 0.555, y + 0.05, 0, 0.22 + 0.02 * ((i + y * 4 | 0) % 2), (i + (y * 10 | 0)) % 4 === 1) } k.solid(-1.15, -0.26, 1.15, 0.26, 0, 1.75) })
      table(k, 1.7, -2.4, 90, { w: 1.4, d: 0.8 }); wheel(k, 1.7, 0.48, -2.7, 0.3, true); plate(k, 1.7, 0.48, -2, 'Pear'); barrel(k, 2.35, 0, -4.6); barrel(k, 1.7, 0, -4.75, { colour: 'planks b0793f' }); pendant(k, 0.2, -2.6, { from: 2.32, colour: 'e0a63a' })
    } })
  // The ski shed; it is open to the front.
  cottage(kits, 4, 0.36, 13.4, 180, { ...STONE, w: 5, d: 4, high: 2.2, out: 'planks a8683a', base: undefined, front: [door(0, 2.6, 1.85)], left: [pane(0, 0.9)], roof: { ...ROOF, rise: 2, over: 0.5 },
    fit(k) { bench(k, -1.9, -2, 90, { w: 1.6 }); for (const [i, c] of ['d9503f', '4f8fc0', 'f6c945', '5f9a57'].entries()) ski(k, -1.2 + i * 0.5, 0, -3.42, 0, c); sled(k, 1.75, 0.08, -2.5, 0, 'planks d9503f'); sled(k, 1.75, 0.36, -2.5, 0, 'planks 4f8fc0'); k.solid(1.4, -3.1, 2.1, -1.8, 0, 0.68); pendant(k, 0, -2, { from: 2.12, h: 0.4, colour: 'd9503f' }) } })
  for (const [i, c] of ['f6c945', 'd9503f'].entries()) ski(shell, -13.9 + i * 0.42, 0.05, -8.72, 180, c)
  belfry(shell)
  // Flags from the bell to every roof.
  { const { x, z, y } = TOWER, h = y + 2.5; for (const [a, b, c, sag] of [[-10.8, 5.7, -8.45, 0.5], [8.3, 6, -9.45, 0.6], [14.1, 5.4, 3, 1.1], [-14.6, 5.3, 5, 1.1]]) flags(shell, [x + Math.sign(a) * 1.4, h, z + 1.4], [a, b, c], sag, GAY) }
  // The well.
  shell.within(-1.5, 0, -1, 0, k => {
    k.lathe(0, -0.3, 0, [[0.98, 0], [0.95, 0.96], [1.02, 0.98], [1.02, 1.1], [0.68, 1.1], [0.66, 0.5]], 'blocks a9a4b2 .5 .3', { sides: 14 }).drum(0, 0.24, 0, 0.7, 0.04, 'wet 5fa4c4', { sides: 14, bevel: 0 }).solid(-0.8, -0.8, 0.8, 0.8, -0.3, 0.8)
    for (const s of [-1, 1]) k.box(s * 0.86, 0.6, 0, 0.14, 1.6, 0.14, 'grain 8a5a34'); k.bar([-0.95, 1.62, 0], [1.1, 1.62, 0], 0.07, 'grain 8a5a34', 7).bar([1.1, 1.62, 0], [1.1, 1.35, 0.12], 0.03, STEEL, 5).bar([0, 1.62, 0], [0, 1, 0], 0.016, CORD, 5).lathe(0, 0.72, 0, [[0, 0], [0.13, 0], [0.17, 0.27], [0.14, 0.27], [0, 0.2]], 'planks b0793f', { sides: 10 })
    k.within(0, 0, 0.75, 0, k => gable(k, 2, 1.5, 2.12, 0.8, { colour: ROOF.colour, trim: ROOF.trim, cap: { t: 0.14, colour: SNOW }, over: 0.25 }))
  })
  // A pen for goats. The goats have other plans.
  shell.within(0, 0, 0, 0, k => {
    rail(k, 0, [[-9, 14.4], [-9, 10.6], [-7.1, 10.6]]); rail(k, 0, [[-5.3, 10.6], [-3, 10.6], [-3, 16.4], [-9, 16.4], [-9, 14.4]])
    k.within(-5.3, 0, 10.6, 62, k => rail(k, 0, [[0, 0], [1.6, 0.01]])); k.box(-6, 0, 15.5, 2.2, 0.34, 0.6, 'planks 9a6238', { solid: true }).box(-6, 0.26, 15.5, 2, 0.12, 0.44, 'grain e2bc58'); k.box(-4, 0, 12, 0.9, 0.5, 0.9, 'blocks a9a4b2 .5 .3', { solid: true })
    k.box(-8, 0.02, 10.52, 1.3, 0.62, 0.05, 'planks c89a62').within(-8, 0.33, 10.48, 180, k => k.sign(0, 0, 0, 1.16, 0.48, 'GOATS\nback at five', { as: 'burnt', font: 'cave', paper: '#c89a62', ink: '#3a2418' }))
  })
  // Over the roofs, all the way round: bales up, the bridges of the bell, hay in between, posts of ice.
  bale(shell, -16.2, 0, -12, 90); bale(shell, -16.2, 0, -10.6, 90); bale(shell, -16.15, 0.78, -12.1, 90); bale(shell, -17.3, 0, -12.1, 90)
  planks(shell, [-10.9, -13.3, 5.8], [TOWER.x - 1.95, -13.3, TOWER.y], 1.1, 0.1); planks(shell, [TOWER.x + 1.95, -14, TOWER.y], [8.45, -14, 6.08], 1.1, 0.25)
  hay(shell, 15.2, -5.6, 1.6, 0.9, 8.8); hay(shell, -0.9, 13.6, 1.4, 0.85, 8.8); hay(shell, -10.6, 12.6, 1.4, 0.85, 8.8); hay(shell, -16.4, -3.2, 1.4, 0.85, 8.8)
  bale(shell, -6, 0, 12.75); bale(shell, -6, 0, 13.65); bale(shell, -6, 0.78, 13.2)
  for (const [x, z, h] of [[13.2, 8.6, 2.5], [10.9, 10.6, 2.3], [8.7, 13, 2.2]]) shell.lathe(x, -0.3, z, [[0.95, 0], [0.72, 0.5], [0.66, h * 0.7], [0.8, h + 0.1], [0.72, h + 0.3], [0, h + 0.3]], 'a9d4ea', { sides: 7 }).drum(x, h - 0.04, z, 0.74, 0.05, SNOW, { sides: 11 }).solid(x - 0.6, z - 0.6, x + 0.6, z + 0.6, -0.3, h)
  snowdog(shell, 4.4, -5.4, -20); sled(shell, 3, 0.05, -3.2, 60, 'planks 4f8fc0')
  fire(shell, 6.2, 3); for (const [x, z, t] of [[6.2, 0.9, 0], [4.1, 3.2, 90], [6.4, 5.1, 180]]) shell.within(x, 0, z, t, k => { log(k, [-0.85, 0.2, 0], [0.85, 0.2, 0], 0.22); k.solid(-0.8, -0.18, 0.8, 0.18, 0, 0.4).seat(-0.35, 0.42, 0).seat(0.35, 0.42, 0) })
  shell.within(-7.2, 0, -14.4, 90, k => stack(k, 2, 1.1)); shell.within(20.32, 0.05, 3, 90, k => stack(k, 2.2, 1.2))
  for (const [i, [x, z, r]] of [[-15, -8.7, 0.8], [-7.2, -9, 0.7], [4, -9.6, 0.7], [13, -9.9, 0.9], [14.3, 6.6, 0.7], [-15, 1.8, 0.7], [-14.8, 8.3, 0.6], [1, 13.6, 0.6], [6.9, 17, 0.8], [-3.6, -12.4, 0.6], [0.7, -12.2, 0.5], [21, -2, 1.3], [-21, 10, 1.4]].entries()) drift(shell, x, z, r, 0.4, i)
  shell.dog(-3.4, 1.2, 20, { name: 'Grandma Edel', look: tidy({ coat: 'cream', neck: 'scarf', neckColour: 'coral', hat: 'beanie', hatColour: 'cream', top: 'sweater', topColour: 'leaf', bottom: 'skirt', bottomColour: 'coral', weight: 0.8, cheeks: 'blush' }), doing: { wave: 1 }, lines: ['Welcome to Howlhorn, pup! You are too thin. There is cheese in every house.', 'The goats? Gone since Tuesday. They left a note. They ate the note.', 'Far to the east, behind the high peaks, is a cave. Wear a scarf.', 'The rope goes up to the bell. The view is free, the cheese is not. The cheese is free too.'] })
  shell.dog(TOWER.x + 1.2, TOWER.z + 1.2, 25, { name: 'Yodel', look: tidy({ coat: 'choco', hat: 'cap', hatColour: 'leaf', neck: 'bandana', neckColour: 'sun', top: 'vest', topColour: 'bark', bottom: 'shorts', bottomColour: 'bark', shoes: 'boots', shoesColour: 'bark' }), doing: { loop: 'look' }, lines: ['Aroo-hoo! ... Wait for it. ... The mountain is busy.', 'South, over the woods, a village floats in the sky. I yodelled. Somebody waved.', 'Walk the bridges, jump in the hay, and you can go round Howlhorn without touching snow.'] }, TOWER.y)
}
// A wheel of cheese, perhaps with a piece gone.
function wheel(k, x, y, z, r, cut) {
  if (!cut) { k.drum(x, y, z, r, r * 0.62, 'eec14e', { sides: 14 }); return }
  const n = 12, at = i => [r * sin(i / n * 2 * PI), r * cos(i / n * 2 * PI)], h = r * 0.62
  k.within(x, y, z, 0, k => k.board([[0, 0], ...Array.from({ length: n - 1 }, (_, i) => at(-i))], 0, h, 'f6d978'), { tip: -90 })
}
function belfry(k) {
  const { x, z, y } = TOWER
  k.within(x, 0, z, 0, k => {
    k.box(0, -0.5, 0, 3.5, 1.1, 3.5, 'blocks 938e9e .7 .36', { bevel: 0.05 }).box(0, 0.6, 0, 3.1, y - 0.95, 3.1, 'blocks a9a4b2 .62 .3', { bevel: 0.04 }).solid(-1.75, -1.75, 1.75, 1.75, -0.5, 0.6).solid(-1.55, -1.55, 1.55, 1.55, 0.6, y - 0.2)
    for (const s of [-1, 1]) for (const t of [-1, 1]) { k.box(s * 1.45, 0.6, t * 1.45, 0.3, y - 0.95, 0.3, 'blocks 938e9e .4 .4', { bevel: 0.03 }); k.box(s * 1.35, y, t * 1.35, 0.2, 2.5, 0.2, 'grain 8a5a34').solid(s * 1.35 - 0.1, t * 1.35 - 0.1, s * 1.35 + 0.1, t * 1.35 + 0.1, y, y + 2.5) }
    k.box(0, y - 0.35, 0, 3.6, 0.2, 3.6, 'grain 7a4a2c').box(0, y - 0.15, 0, 3.9, 0.15, 3.9, 'planks a8683a').solid(-1.95, -1.95, 1.95, 1.95, y - 0.35, y)
    // A clock that is always at breakfast.
    for (const t of [0, 90, -90, 180]) k.within(0, 4.3, 0, t, k => { k.drum(0, 0, 0, 0.72, 0.08, 'grain 7a4a2c', { sides: 20 }).drum(0, 0.05, 0, 0.62, 0.05, 'fff6e6', { sides: 20 }); for (let i = 0; i < 12; i++) k.box(0.5 * sin(i * PI / 6), 0.095, 0.5 * cos(i * PI / 6), 0.05, 0.02, 0.05, '7a4a2c', { bevel: 0 }); k.bar([0, 0.12, 0], [0.3, 0.12, -0.17 * 0 + 0.12], 0.025, '3a3444', 5).bar([0, 0.12, 0], [0, 0.12, -0.46], 0.02, 'c8483a', 5) }, { tip: 90 })
    for (const t of [0, 90]) k.within(0, 2.2, 0, t, k => { for (const s of [-1, 1]) k.box(0, 0, s * 1.55, 0.5, 0.9, 0.08, 'grain 7a4a2c').box(0, 0.08, s * 1.6, 0.34, 0.74, 0.03, 'glass 5b6f86', { bevel: 0 }) })
    k.within(0, 1.2, 1.55, 0, k => k.box(0, -0.16, 0, 1.2, 0.36, 0.06, 'planks c89a62').sign(0, 0.02, 0.035, 1.1, 0.3, 'HOWLHORN', { as: 'burnt', font: 'carved', paper: '#c89a62', ink: '#3a2418' }))
    // The bell and what it hangs from.
    k.box(0, y + 2.4, 0, 3, 0.2, 0.2, 'grain 7a4a2c').box(0, y + 2.4, 0, 0.2, 0.2, 3, 'grain 7a4a2c').lathe(0, y + 1.2, 0, [[0.5, 0], [0.56, 0.02], [0.52, 0.12], [0.36, 0.4], [0.3, 0.85], [0.2, 1], [0, 1.03]], 'metal e8b84a', { sides: 16 }).ball(0, y + 1.2, 0, 0.11, '6b4a3a', { sides: 9 }).bar([0, y + 2.2, 0], [0, y + 2.45, 0], 0.05, '4a4650', 6).solid(-0.35, -0.35, 0.35, 0.35, y + 1.15, y + 2.4)
    for (const [r, h, c, s] of [[2.55, y + 2.5, ROOFWOOD, 0], [2.45, y + 2.66, SNOW, 0]]) k.within(0, h, 0, 45, k => k.lathe(0, 0, 0, [[r * 0.98, 0], [r, 0.1], [r * 0.42, 1.5], [0.07, 3.5 + s], [0, 3.5 + s]], c, { sides: 4 }))
    k.box(0, y + 2.45, 0, 3.2, 0.12, 3.2, 'grain 7a4a2c').solid(-1.5, -1.5, 1.5, 1.5, y + 2.5, y + 4)
    k.bar([0, y + 6, 0], [0, y + 6.9, 0], 0.04, '4a4650', 6).ball(0, y + 6.9, 0, 0.12, 'metal e8b84a', { sides: 9 }); bone(k, 0, y + 6.6, 0, 0.5, 'metal e8b84a', 30)
    // The rail leaves the rope and the bridges free.
    const e = 1.88
    rail(k, y, [[-e, e], [-0.6, e]]); rail(k, y, [[0.6, e], [e, e]]); rail(k, y, [[-e, -e], [e, -e]]); rail(k, y, [[e, 0.65], [e, e]]); rail(k, y, [[e, -e], [e, -0.65]]); rail(k, y, [[-e, -e], [-e, 0.05]]); rail(k, y, [[-e, 1.35], [-e, e]])
    k.bar([0, y + 2.45, 1.35], [0, y + 2.62, 2.3], 0.07, 'grain 7a4a2c', 6).vine(0, 2.07, 0, y, y + 2.55, [0, 1])
    k.ware(PARACHUTE, -1.3, y + 0.14, -1.1).ware(BINOCULARS, 1.1, y + 0.05, -1.3)
  })
}
const ROOFWOOD = 'planks 7a5040'

// ---- Bongo Bend, on stilts at the jungle's river -------------------------------------------
const CANE = 'grain c8a85a', STRAW = 'grain c99b4c'
// A tall drum: a goblet of wood on the ground, a skin over it that throws.
const DRUMS = ['c8583f', '3f8f86', 'd9953a', '7a5a9a']
const bongo = (k, x, z, foot, top, r, speed, n = 0) => bouncy(k, x, foot, z, r * 1.75, r * 1.75, top - foot, speed, k => {
  const h = top - foot, c = 'planks ' + DRUMS[n % 4], bowl = min(1.7, h * 0.6)
  k.lathe(x, foot, z, [[r * 0.86, 0], [r * 0.5, min(0.5, h * 0.24)], [r * 0.46, h - bowl], [r * 0.98, h - bowl * 0.42], [r, h - 0.14]], c, { sides: 14 })
  k.lathe(x, top - 0.26, z, [[r * 1.02, 0], [r * 1.05, 0.2], [r * 0.95, 0.26], [0, 0.25]], 'cloth f6e6c4', { sides: 16 }).drum(x, top - 0.012, z, r * 0.42, 0.016, 'cloth ' + DRUMS[(n + 2) % 4], { sides: 14, bevel: 0 })
  k.lathe(x, h - bowl * 0.45 + foot, z, [[r * 0.99, 0], [r * 1.03, 0.05], [r * 0.99, 0.1]], 'f6e6c4', { sides: 14 })
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI, b = a + PI / 9, q = r * 1.045, lo = r * 1.02; for (const [u, v] of [[a, b], [a, b - 2 * PI / 9]]) k.bar([x + q * sin(u), top - 0.1, z + q * cos(u)], [x + lo * sin(v), top - bowl * 0.42, z + lo * cos(v)], 0.014, 'f6e6c4', 3) }
})
// A hammock from one point to another along x.
function hammock(k, x0, x1, y, z, colour) {
  const n = 7, at = i => [x0 + (x1 - x0) * (0.14 + 0.72 * i / n), y - 0.62 * (1 - (2 * i / n - 1) ** 2)]
  for (let i = 0; i < n; i++) { const [a, b] = at(i), [c, d] = at(i + 1); k.within((a + c) / 2, (b + d) / 2, z, 0, k => k.box(0, 0, 0, hypot(c - a, d - b) + 0.02, 0.03, 0.72, i % 2 ? colour : 'cloth fff0d0', { bevel: 0 }), { roll: Math.atan2(d - b, c - a) * 180 / PI }) }
  for (const s of [-1, 0, 1]) k.bar([x0, y + 0.05, z], [at(0)[0], y, z + s * 0.33], 0.014, CORD, 4).bar([x1, y + 0.05, z], [at(n)[0], y, z + s * 0.33], 0.014, CORD, 4)
}
// A leaf as wide as a cart; the river carries it, and it throws whoever steps on it, or not.
const pad = (k, x, z, r, n, speed) => {
  const y = -2.02, line = Array.from({ length: 15 }, (_, i) => { const a = 0.22 + i / 14 * (2 * PI - 0.44) + n; return [-r * sin(a), r * cos(a)] })
  k.within(x, y, z, 0, k => k.board([[0, 0], ...line], 0, 0.09, n % 2 ? 'leaf 5f9f4a' : 'leaf 78b050'), { tip: -90 })
  for (let i = 0; i < 14; i++) { const [a, b] = line[i], [c, d] = line[i + 1]; k.bar([x + a, y + 0.13, z - b], [x + c, y + 0.13, z - d], 0.06, 'leaf 9cc860', 4) }
  k.solid(x - r * 0.85, z - r * 0.85, x + r * 0.85, z + r * 0.85, y - 0.25, y + 0.1); if (speed) k.solids[k.solids.length - 1].bounce = speed
}
const lotus = (k, x, y, z, s = 1) => { for (const [n, r, h, c] of [[7, 0.34, 0.2, 'f08ab0'], [5, 0.2, 0.32, 'f8b8d0']]) ring(n, r * 0.55 * s, (a, b, t) => k.within(x + a, y, z + b, t, k => k.board([[-0.1 * s, 0], [0.1 * s, 0], [0.13 * s, h * 0.6 * s], [0, h * 1.3 * s], [-0.13 * s, h * 0.6 * s]], -0.012, 0.012, 'cloth ' + c), { tip: 38 - h * 60 }), n); k.ball(x, y + 0.08 * s, z, 0.09 * s, 'f6c945', { sides: 8 }) }
const DECK = 1.9, QUAYSIDE = -1.5          // the floors on stilts, the landing by the water
function reeds(shell, inside, blind) {
  const kits = [shell, inside, blind], under = floor(REEDS), Y = DECK, L = QUAYSIDE
  inside.indoor = 1
  const WOOD = { colour: 'planks c09a58', pile: CANE, r: 0.13, step: 3.4 }, RAIL = { colour: CANE, high: 0.55, r: 0.045 }
  const HUT = { skin: 'canes', out: 'grain dcbf74', inner: 'grain e6cf94', floor: 'planks b98a50', ceiling: 'grain d9b978', trim: 'grain 8a6238', deep: 0.1, high: 2.4 }
  const THATCH = { colour: STRAW, trim: 'grain 9a7238', cap: { t: 0.2, colour: 'grain ddb766' }, over: 0.75 }
  // The square and the three house floors about it, with bridges between.
  deck(shell, -6, -9, 6, 1, Y, under, WOOD); deck(shell, -21, -8.6, -12, 0.4, Y, under, WOOD); deck(shell, 12, -9.6, 21, -0.6, Y, under, WOOD); deck(shell, -14, -22, -4, -13.4, Y, under, WOOD); deck(shell, 1, -22.4, 10, -13.4, Y, under, WOOD)
  planks(shell, [-12, -3, Y], [-6, -3, Y], 1.6, 0.2); planks(shell, [6, -4, Y], [12, -4, Y], 1.6, 0.2); planks(shell, [-5, -13.4, Y], [-5, -9, Y], 1.5, 0.12); planks(shell, [4, -13.4, Y], [4, -9, Y], 1.5, 0.12); planks(shell, [-4, -16.6, Y], [1, -16.6, Y], 1.4, 0.15)
  shell.within(0, Y, 1, 0, k => steps(k, 3, Y - under(0, 4), { colour: WOOD.colour, side: CANE, low: 0.2 }))
  const e = 0.08
  rail(shell, Y, [[1.6, 1 - e], [6 - e, 1 - e], [6 - e, -3.1]], RAIL); rail(shell, Y, [[-1.6, 1 - e], [-6 + e, 1 - e], [-6 + e, -2.1]], RAIL); rail(shell, Y, [[-6 + e, -3.9], [-6 + e, -9 + e], [-5.8, -9 + e]], RAIL); rail(shell, Y, [[-4.2, -9 + e], [3.2, -9 + e]], RAIL); rail(shell, Y, [[4.8, -9 + e], [6 - e, -9 + e], [6 - e, -4.9]], RAIL)
  rail(shell, Y, [[-12 - e, -2.1], [-12 - e, 0.4 - e], [-21 + e, 0.4 - e]], RAIL); rail(shell, Y, [[12 + e, -4.9], [12 + e, -7]], RAIL); rail(shell, Y, [[12 + e, -3.1], [12 + e, -0.6 - e], [21 - e, -0.6 - e]], RAIL)
  rail(shell, Y, [[-4.2, -13.4 - e], [-4 - e, -13.4 - e], [-4 - e, -15.8]], RAIL); rail(shell, Y, [[-5.8, -13.4 - e], [-14 + e, -13.4 - e]], RAIL); rail(shell, Y, [[1 + e, -15.8], [1 + e, -13.4 - e], [3.2, -13.4 - e]], RAIL); rail(shell, Y, [[4.8, -13.4 - e], [10 - e, -13.4 - e], [10 - e, -22.4 + e], [4.8, -22.4 + e]], RAIL); rail(shell, Y, [[3.2, -22.4 + e], [1 + e, -22.4 + e], [1 + e, -17.4]], RAIL)
  // The kitchen, west.
  cottage(kits, -14.2, Y + 0.1, -4, 90, { ...HUT, w: 7, d: 5.6, front: [door(-0.6, 1.4, 1.8, { leaf: 'planks c8583f' }), pane(1.9, 1.3, 0.6, 1.7), pane(-2.5, 0.8, 0.8, 1.6)], left: [pane(0, 1.4)], right: [pane(0, 1.4)], back: [pane(-1.6, 1.4)], roof: { ...THATCH, rise: 2.7 },
    fit(k, out) {
      stove(k, 2.7, -4.8, 0, 2.4, '8a5a44'); k.lathe(2.62, 0.75, -4.85, [[0, 0], [0.18, 0], [0.24, 0.2], [0.19, 0.24], [0.17, 0.2], [0, 0.18]], 'c8683f', { sides: 12 }); counter(k, 0.6, -4.6, 0, { w: 2.4, h: 0.52, colour: 'grain c9a45c' }); plate(k, 0.1, 0.52, -4.6, 'Banana'); plate(k, 0.7, 0.52, -4.55, 'Pear'); for (let i = 0; i < 3; i++) k.ware('Banana', -0.35 + i * 0.05, 0.52, -4.55, { tip: 86, turn: 14 * i }); k.ware(CORN, 1.3, 0.62, -4.6)
      shelf(k, 0.4, -5.22, 0, { w: 1.9, h: 1.55, of: ['jars', 'fruit', 'plates', 'bottles'], rows: 4 }); table(k, 1.6, -2.2, 0, { w: 1.4, d: 0.9, round: true }); for (const [x, z, t] of [[1.6, -1.4, 180], [0.75, -2.5, 90], [2.45, -2.5, -90]]) stool(k, x, z, t, { colour: CANE, pad: 'c8583f' }); mug(k, 1.4, 0.48, -2.1, 'd9953a'); k.ware(LIGHTER, 1.8, 0.52, -2.4); k.ware('Bowl', 1.85, 0.48, -2.1, { hue: '3f8f86' })
      rug(k, -1.6, -2.6, 1.7, 2.2, 'cloth 3f8f86'); sofa(k, -3, -2.8, 90, { w: 1.5, colour: 'cloth d9953a', cushions: 'cloth f6e6c4' }); pendant(k, 1.6, -2.2, { from: 2.32, h: 0.45, colour: 'd9b45e' }); pendant(k, -1.4, -2.6, { from: 2.32, h: 0.4, colour: 'd9b45e' }); chimney(out, 2.7, -5, 2.4, 4.7, 'c8785a')
      blooms(out, 1.9, 0.42, 0.18, 1.2, ['f08ab0', 'f6c945', 'fff0d0'])
    } })
  // The drum maker's, east.
  cottage(kits, 14.2, Y + 0.1, -5.1, -90, { ...HUT, w: 7, d: 5.6, out: 'grain cfae66', front: [door(0.8, 1.4, 1.8, { leaf: 'planks 3f8f86' }), pane(-1.8, 1.4, 0.6, 1.7)], left: [pane(0, 1.4)], right: [pane(0, 1.4)], back: [pane(1.4, 1.4)], roof: { ...THATCH, rise: 2.7 },
    fit(k, out) {
      bongo(k, -2.6, -4.6, 0, 0.95, 0.42, 6, 1); bongo(k, -1.6, -4.7, 0, 0.7, 0.36, 5, 0); bongo(k, -2.8, -3.6, 0, 0.55, 0.34, 4.5, 2); table(k, 0.4, -4.6, 0, { w: 1.6, d: 0.7 }); k.lathe(0.2, 0.48, -4.6, [[0.2, 0], [0.12, 0.12], [0.24, 0.42], [0.21, 0.42], [0, 0.3]], 'planks d9953a', { sides: 12 }).drum(0.8, 0.48, -4.6, 0.22, 0.025, 'cloth f6e6c4', { sides: 14 }); stool(k, 0.4, -3.8, 180, { colour: CANE, pad: '3f8f86' })
      bed(k, 2.9, -4.35, 0, { quilt: 'cloth 7a5a9a' }); shelf(k, 3.05, -1.9, -90, { w: 1.5, h: 1.2, of: ['boxes', 'jars', 'tins'], rows: 3 }); rug(k, 0.4, -2, 2, 1.7, 'cloth c8583f'); pendant(k, 0.4, -2.6, { from: 2.32, h: 0.4, colour: 'd9b45e' }); picture(k, -0.5, 1.5, -5.34, 0.7, 0.5, 'sun', { draw: 'child' })
      blooms(out, -1.8, 0.42, 0.18, 1.3, ['f6c945', 'f08ab0', 'c86ab0'])
    } })
  // Where everybody sleeps, north; its ridge looks at the river.
  cottage(kits, -9.2, Y + 0.1, -15.4, 0, { ...HUT, w: 7, d: 5.4, out: 'grain e0c888', front: [door(1.2, 1.4, 1.8, { leaf: 'planks d9953a' }), pane(-1.4, 1.5, 0.6, 1.7)], left: [pane(0, 1.4)], right: [pane(0, 1.4)], back: [pane(0, 2)], roof: { ...THATCH, rise: 2.7 },
    fit(k) {
      for (const [i, x] of [-2.9, -1.75].entries()) bed(k, x, -4.35, 0, { quilt: 'cloth ' + ['3f8f86', 'd9953a'][i] }); for (const x of [0.55, 2.95]) k.box(x, 0, -4.3, 0.12, 1.5, 0.12, CANE, { solid: true }); hammock(k, 0.55, 2.95, 1.25, -4.3, 'cloth c8583f'); rug(k, 0.4, -2, 2.6, 1.6, 'cloth 7a5a9a'); shelf(k, 3.05, -2.2, -90, { w: 1.3, h: 1.1, of: ['books', 'boxes', 'jars'], rows: 3 }); table(k, -2.6, -1.4, 0, { w: 1, d: 0.7 }); stool(k, -1.8, -1.4, 0, { colour: CANE, pad: 'd9953a' }); mug(k, -2.7, 0.48, -1.4); k.ware(RADIO, -2.4, 0.53, -1.5); pendant(k, 0.4, -2.2, { from: 2.32, h: 0.4, colour: 'd9b45e' })
    } })
  roundhouse(shell, 5.5, Y, -17.9)
  // The square: drums of all sizes, and mats to sit on.
  bongo(shell, 0, -5.4, Y, Y + 0.6, 1.35, 9, 0); bongo(shell, -2.6, -6.9, Y, Y + 0.95, 0.72, 8, 1); bongo(shell, 2.5, -7, Y, Y + 0.8, 0.6, 7.4, 2); bongo(shell, -4.6, -7.6, Y, Y + 0.5, 0.45, 6, 3)
  for (const [x, z, c] of [[-3.4, -1.2, '3f8f86'], [3.2, -1.4, 'd9953a'], [-1.6, -1.9, 'c8583f']]) shell.lathe(x, Y, z, [[0.42, 0], [0.46, 0.08], [0.36, 0.16], [0, 0.15]], 'cloth ' + c, { sides: 13 }).solid(x - 0.35, z - 0.35, x + 0.35, z + 0.35, Y, Y + 0.14).seat(x, Y + 0.17, z)
  for (const x of [-1.62, 1.62]) shell.bar([x, under(x, 1) - 0.3, 1.1], [x, Y + 2.3, 1.1], 0.09, CANE, 8).solid(x - 0.1, 1, x + 0.1, 1.2, -0.5, Y + 2.3)
  shell.bar([-2.1, Y + 2.2, 1.1], [2.1, Y + 2.2, 1.1], 0.08, CANE, 8).within(0, Y + 1.8, 1.16, 0, k => k.box(0, -0.21, 0, 1.9, 0.44, 0.05, 'planks 7a4a2c').sign(0, 0, 0.03, 1.8, 0.38, 'BONGO BEND', { as: 'burnt', font: 'cave', paper: '#7a4a2c', ink: '#ffe2a0' })).bar([-0.7, Y + 2.2, 1.1], [-0.7, Y + 2, 1.15], 0.02, CORD, 4).bar([0.7, Y + 2.2, 1.1], [0.7, Y + 2, 1.15], 0.02, CORD, 4)
  // Up over the straw: the drum by the kitchen, the long bridge from ridge to ridge, a drum in each gap.
  bongo(shell, -13, -7.7, Y, Y + 0.6, 0.8, 9.2, 3)
  { const top = Y + 0.1 + 2.4 + 2.7 + 0.36; planks(shell, [-13.7, -4, top], [0, -4, top - 0.95], 1.2, 0.35); planks(shell, [0, -4, top - 0.95], [13.7, -4, top], 1.2, 0.35)
    // The mast that holds the middle of it, with a flag of leaves.
    for (const s of [-1, 1]) shell.bar([s * 0.9, under(0, -4) - 0.4, -4 + s * 0.85], [s * 0.1, top + 1.5, -4 + s * 0.85], 0.1, CANE, 8).solid(s * 0.5 - 0.12, -4 + s * 0.85 - 0.12, s * 0.5 + 0.12, -4 + s * 0.85 + 0.12, -1, top - 1.2)
    flags(shell, [0.1, top + 1.4, -3.15], [-13.2, top - 0.1, -3.4], 1, ['c8583f', 'f6c945', '3f8f86', 'f6e6c4']); flags(shell, [-0.1, top + 1.4, -4.85], [13.2, top - 0.1, -5.6], 1, ['7a5a9a', 'f6c945', '3f8f86', 'c8583f']) }
  bongo(shell, 12.6, -12, under(12.6, -12) - 0.2, 3.7, 1.05, 9.6, 1); bongo(shell, -1.9, -19.6, under(-1.9, -19.6) - 0.2, 3.7, 1.05, 9.6, 2); bongo(shell, -13.6, -11, under(-13.6, -11) - 0.2, 3.7, 1, 9.6, 0)
  // Down to the river: a long bridge, the landing, a raft that lives there.
  planks(shell, [4, -37, L], [4, -22.4, Y], 1.6, 0.5); deck(shell, 0, -44, 12, -37, L, under, { ...WOOD, over: 0.6 })
  for (const x of [3.05, 4.95]) shell.bar([x, L - 1.5, -36.9], [x, L + 1, -36.9], 0.09, CANE, 7).solid(x - 0.09, -36.99, x + 0.09, -36.81, L, L + 1)
  raft(shell, 15.6, -41); shell.ware('Fishing rod', 10.9, L + 0.01, -42.6, { tip: 90, turn: 84, hue: '4f8a5a' }).ware('Fishing rod', 4.4, L + 0.01, -43.2, { tip: 90, turn: 172, hue: 'e6b23a' })
  crate(shell, 1, L, -38, 0.7, 0, 'grain c9a45c'); crate(shell, 1.75, L, -37.8, 0.5, 0, 'grain dcbf74'); barrel(shell, 0.8, L, -39.1, { colour: 'grain a8743a' }); shell.within(1.2, 0, -43.4, 0, k => { k.lathe(0, L, 0, [[0.3, 0], [0.36, 0.3], [0.28, 0.5], [0.24, 0.5], [0, 0.3]], CANE, { sides: 11 }); for (let i = 0; i < 4; i++) fish(k, 0.12 * sin(i * 2), L + 0.62, 0.12 * cos(i * 2), i * 70, ['b8c4d0', 'd8a890'][i % 2]) })
  shell.within(10.8, L + 0.12, -38, 90, k => boat(k, 0, 0.42, 0, 90, 1.9, 0.55, 0.42, ['grain b98350', 'grain b98350', 'grain a8743a', 'grain a8743a'])).solid(10.2, -39.6, 11.4, -37.1, L, L + 0.45)
  // Leaves over the river, to the one who listens to the drums.
  for (const [i, [x, z, r, v]] of [[5.4, -46.4, 1.35, 0], [4.2, -49.8, 1.4, 5.6], [6.4, -53.2, 1.3, 0], [5, -56.6, 1.45, 5.6], [7.2, -60, 1.35, 0], [8, -63, 1.2, 0]].entries()) { pad(shell, x, z, r, i, v); if (!v) lotus(shell, x + r * 0.95, -1.95, z + 0.5, 1.3) }
  for (const [x, z, r] of [[0.6, -50.6, 0.8], [10, -55.4, 0.95], [1.4, -56, 0.7], [10.8, -49.4, 0.7]]) { pad(shell, x, z, r, x * 3 | 0); lotus(shell, x, -1.94, z, 1) }
  frog(shell, 9, under(9, -69) + 0.02, -69)
  shell.dog(1.9, -1.6, 0, { name: 'Auntie Bongo', look: tidy({ coat: 'cream', hair: 'curls', hairColour: 'bark', neck: 'scarf', neckColour: 'sun', top: 'tee', topColour: 'coral', bottom: 'skirt', bottomColour: 'leaf', weight: 0.6, cheeks: 'blush' }), doing: { wave: 1 }, lines: ['Welcome to Bongo Bend! Every drum here is a door. The door is up.', 'South-east, where the hills hum, there is a cave with old lights in it.', 'Jump on a drum, not next to it. Next to it is the river. Ask my nephew.', 'Drum, roof, drum, roof. If you come round without a splash, you are family.'] }, Y)
  shell.dog(8.8, -21.2, -40, { name: 'Drift', look: tidy({ coat: 'choco', hat: 'straw', neck: 'bandana', neckColour: 'sky', top: 'vest', topColour: 'sun', bottom: 'shorts', bottomColour: 'leaf', cheeks: 'freckles' }), doing: { loop: 'look' }, lines: ['My raft lies down there. It goes downstream only, so it has not gone anywhere since.', 'Up the river, past the rope bridge, the old temple is sleeping. Tiptoe.', 'See the leaves? Hop over. The big frog on the other side says nothing. He is a good friend.'] }, Y)
}
// A round roof of straw on posts, open on all sides: the place to be when it rains. Its roof is flat enough to stroll on.
function roundhouse(k, x, y, z) {
  const H = 4.9, rise = 2.3, high = 2.6
  k.within(x, y, z, 0, k => {
    for (let i = 0; i < 8; i++) { const a = i * PI / 4, u = 3.75 * sin(a), v = 3.75 * cos(a); k.bar([u, 0, v], [u, high + 0.5, v], 0.12, CANE, 8).solid(u - 0.12, v - 0.12, u + 0.12, v + 0.12, 0, high) }
    k.bar([0, 0, 0], [0, high + rise, 0], 0.17, CANE, 9).solid(-0.17, -0.17, 0.17, 0.17, 0, high)
    // Straw in three skirts, each reaching over the next.
    const at = r => high + rise * (1 - r / H)
    for (const [a, b, c] of [[H, 3.1, 'grain cfa552'], [3.35, 1.5, 'grain ddb766'], [1.75, 0, 'grain cfa552']]) k.lathe(0, 0, 0, [[max(0, b - 0.1), at(b) - 0.12], [a, at(a) - 0.12], [a + 0.05, at(a) + 0.08], [b, at(b) + 0.1]], c, { sides: 20 })
    k.lathe(0, high + rise - 0.05, 0, [[0.34, 0], [0.26, 0.25], [0.12, 0.3], [0.2, 0.55], [0, 0.72]], 'grain 9a7238', { sides: 10 })
    for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; k.bar([0.3 * sin(a), at(0.3) - 0.14, 0.3 * cos(a)], [H * 0.98 * sin(a), at(H * 0.98) - 0.14, H * 0.98 * cos(a)], 0.045, 'grain 9a7238', 5) }
    // To walk on: strips, each as wide as the roof is there.
    for (let i = -7; i < 7; i++) { const m = Math.abs(i + 0.5) * 0.66, w = Math.sqrt(H * H - m * m), line = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map(t => [t * w, at(hypot(t * w, m)) + 0.09]); k.roof(i * 0.66, (i + 1) * 0.66, high - 0.1, line) }
    // Hammocks, a bar of cane, a fire bowl under nothing that burns.
    hammock(k, -3.68, -0.12, 1.35, 0, 'cloth 3f8f86')
    counter(k, 2.1, -2.4, 0, { w: 2.2, h: 0.54, colour: 'grain c9a45c' }); for (const s of [-0.6, 0.6]) stool(k, 2.1 + s, -1.6, 180, { colour: CANE, pad: 'd9953a' }); for (const [a, c] of [[-0.7, 'f0a04a'], [-0.3, 'e8604a'], [0.5, '8fbf5a']]) k.lathe(2.1 + a, 0.58, -2.4, [[0, 0], [0.05, 0], [0.085, 0.14], [0.07, 0.14], [0, 0.1]], c, { sides: 9 })
    for (const [u, v, c] of [[-1.9, 1.9, 'c8583f'], [-0.6, 2.7, '3f8f86'], [1.9, 1.6, '7a5a9a']]) k.lathe(u, 0, v, [[0.42, 0], [0.46, 0.08], [0.36, 0.16], [0, 0.15]], 'cloth ' + c, { sides: 13 }).seat(u, 0.17, v)
    for (const [i, a] of [0.4, 1.96, 3.53, 5.1].entries()) { const u = 2.7 * sin(a), v = 2.7 * cos(a); k.bar([u, at(2.7) - 0.15, v], [u, high - 0.35, v], 0.012, CORD, 4).ball(u, high - 0.5, v, 0.15, 'glow ffc868', { sides: 9, tall: 1.2 }).drum(u, high - 0.36, v, 0.07, 0.05, 'c8583f', { sides: 8 }) }
    k.ware(CORN, 2.9, 0.62, -2.4)
  })
}
// The raft: cane in a row, half a house on it, everything a dog needs.
function raft(k, x, z) {
  k.within(x, -1.98, z, 0, k => {
    for (let i = 0; i < 12; i++) { const v = -2.53 + i * 0.46; k.bar([-3, 0.05, v], [3 + 0.25 * sin(i * 3), 0.05, v], 0.24, i % 2 ? 'grain c9a45c' : 'grain b98f48', 8) }
    for (const s of [-2.2, 0, 2.2]) k.box(s, 0.24, 0, 0.2, 0.12, 5.4, 'grain 8a6238', { bevel: 0.02 })
    k.solid(-3, -2.75, 3, 2.75, -0.3, 0.29)
    // For wet dogs.
    k.within(-1.5, 0.29, -2.72, 180, k => steps(k, 1.1, 1.3, { colour: 'planks b98a50', side: CANE }))
    k.within(0.9, 0.34, -0.5, 0, k => {
      k.box(0, -0.05, 0, 3.2, 0.07, 3, 'planks b98a50', { solid: true })
      for (const a of [-1.45, 1.45]) for (const b of [-1.3, 1.3]) k.bar([a, 0, b], [a, 1.95, b], 0.075, CANE, 7).solid(a - 0.08, b - 0.08, a + 0.08, b + 0.08, 0, 1.95)
      k.box(0, 0.02, -1.34, 2.9, 1.7, 0.08, 'grain dcbf74', { solid: true }).box(1.49, 0.02, 0, 0.08, 1, 2.6, 'grain dcbf74', { solid: true })
      k.within(0, 0, 1.5, 0, k => gable(k, 3.1, 3, 1.95, 1.2, { colour: STRAW, trim: 'grain 9a7238', cap: { t: 0.16, colour: 'grain ddb766' }, over: 0.4 }))
      bed(k, -0.9, -0.55, 0, { quilt: 'cloth 4f9fb0' }); table(k, 0.75, -0.9, 0, { w: 0.9, d: 0.5 }); mug(k, 0.6, 0.48, -0.9); rug(k, 0.5, 0.4, 1.3, 1, 'cloth c8583f')
    })
    k.bar([-2.5, 0, -1.9], [-2.5, 3.6, -1.9], 0.07, CANE, 7).solid(-2.6, -2, -2.4, -1.8, 0, 3.6).board([[-2.46, 3.5], [-2.46, 2.6], [-1.3, 3.05]], -1.915, -1.885, 'cloth 3f8f86').bar([-3.6, -0.6, 2.2], [-0.5, 1.1, 2.5], 0.04, OAK, 6)
    k.bar([-2.8, 0.35, 0.5], [-3.6, 0.6, 0.9], 0.03, CORD, 5)
    barrel(k, -2.4, 0.29, 1.4, { colour: 'grain a8743a' })
  })
}
// He sits on the far bank and says nothing. His head is soft.
function frog(k, x, y, z) {
  k.within(x, y, z, 0, k => {
    const A = 'blocks 8fa886 1.1 .6', B = '7d9a74', C = 'b4c4a0'
    k.lathe(0, -0.5, 0, [[2.5, 0], [2.4, 0.62], [2.2, 0.72], [0, 0.72]], 'blocks 9a9c94 .8 .36', { sides: 16 }).solid(-2, -2, 2, 2, -0.5, 0.22)
    k.ball(0, 1.25, -0.35, 1.35, A, { sides: 16, tall: 0.88 }).ball(0, 1.05, 0.3, 1.02, C, { sides: 14, tall: 0.9 }).ball(0, 2.35, 0.15, 1.12, B, { sides: 16, tall: 0.62 })
    k.lathe(0, 2.2, 0.17, [[1.1, 0], [1.16, 0.05], [1.1, 0.1]], '5c7454', { sides: 18 })
    for (const s of [-1, 1]) {
      k.ball(s * 0.62, 2.95, 0.35, 0.36, B, { sides: 12 }).ball(s * 0.66, 2.98, 0.55, 0.24, 'f6e08a', { sides: 11 }).box(s * 0.68, 2.86, 0.74, 0.07, 0.24, 0.06, '33402e').ball(s * 0.2, 2.44, 1.18, 0.05, '5c7454', { sides: 6 })
      k.ball(s * 1.2, 0.72, -0.25, 0.75, A, { sides: 12, tall: 0.8 }).ball(s * 0.72, 0.7, 0.95, 0.36, B, { sides: 10, tall: 1.4 })
      for (const t of [-1, 0, 1]) k.ball(s * 0.78 + t * 0.2, 0.3, 1.42, 0.14, B, { sides: 8 }).ball(s * 1.45 + t * 0.2, 0.32, 0.66, 0.16, B, { sides: 8 })
    }
    // A crown of lotus, which is what throws.
    k.lathe(0, 2.95, -0.1, [[0.72, 0], [0.82, 0.1], [0.7, 0.2], [0, 0.18]], 'cloth f08ab0', { sides: 14 }); ring(9, 0.74, (a, b, t) => k.within(a, 3, -0.1 + b, t, k => k.board([[-0.2, 0], [0.2, 0], [0.22, 0.2], [0, 0.46], [-0.22, 0.2]], -0.02, 0.02, 'cloth f8b8d0'), { tip: 50 }))
    k.solid(-1.1, -1.2, 1.1, 1.25, 0.2, 2.6).solid(-1.75, -0.9, 1.75, 1.4, 0.2, 1.1).solid(-0.65, -0.75, 0.65, 0.55, 2.6, 3.12); k.solids[k.solids.length - 1].bounce = 10
    k.ware(PARACHUTE, 1.5, 1.24, -0.5).ware(CORN, 0, 0.29, 1.8)
  })
}

export const HAMLETS = [
  { name: 'woods', site: WOODS, build: woods, rooms: [], lamps: [], wide: 24 },
  { name: 'sea', site: SEA, build: sea, rooms: [], lamps: [], wide: 50 },
  { name: 'alps', site: ALPS, build: alps, rooms: [], lamps: [], wide: 24, sunk: true },
  { name: 'reeds', site: REEDS, build: reeds, rooms: [], lamps: [], wide: 40 }
]
