// Places with a soul: each has one idea, one shape that is seen from far off, one dog that has
// something to say, one thing to do and one to find. Their spots are SPOTS in lands.js; a list of
// plans like the one in ruins.js. What shows from afar goes into the shell, all the rest into the inside.
import { CLAWS, ISLANDS, ISLE, SPOTS, SUMMIT } from './lands.js'
import { hill } from './terrain.js'
import { cottage, door, pane, ring } from './cottage.js'
import { BLUE, GOLDEN, PINK, chest, mushroom } from './caves.js'
import { DARK, OAK, STEEL, WHITE, bench, bone, counter, pendant, picture, plate, rug, shelf } from './furniture.js'
import { heap } from './relics.js'
import { post } from './craft.js'
import { trampoline } from './course.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, RADIO } from '../game/kinds.js'
import { tidy } from '../character/looks.js'

const { sin, cos, PI, max, min, sqrt, abs } = Math
const [GIANT, BUS, STONES, PICNIC, CINEMA, CASTLE, CRUMBS, MARSH] = SPOTS
const INK = '2c2430', LEAF = 'leaf 5f9a4f'
// A round back to walk on: strips across it, each as high as the ball is there.
export function dome(k, x, y, z, r, { tall = 1, n = 8, low = 0, wide = 0.9 } = {}) {
  const each = 2 * r * 0.95 / n
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * each - r * 0.95, w = sqrt(r * r - c * c) * wide, line = []
    for (let j = 0; j <= 8; j++) { const u = (j / 4 - 1) * w; line.push([x + u, y + r * tall * sqrt(max(0, 1 - (u * u + c * c) / r / r))]) }
    k.roof(z + c - each / 2, z + c + each / 2, low, line)
  }
}
// Arms on a post that point at places in the world, from inside a plan.
export const arms = (k, [a, b], x, z, to, y = 0) => post(k, x, y, z, to.map(([text, u, w]) => [text, u - a, w - b]))
// A solid box that throws up whoever lands on it.
export const spring = (k, x0, z0, x1, z1, low, top, speed) => { k.solid(x0, z0, x1, z1, low, top); k.solids[k.solids.length - 1].bounce = speed }

// ---- The Sleeping Giant ------------------------------------------------------------------
// A dog lay down for five minutes. Then came the moss, then the trees.
function giant(shell, inside) {
  inside.indoor = 0
  const F = 'c9935a', L = 'ecc998', D = 'a8733f', MOSS = 'leaf 6f9a48'
  for (const [y, z, r, tall] of [[1.6, -7, 4.2, 1], [1.8, -2, 4.6, 1], [1.7, 3.5, 4.1, 1], [2.2, 9.6, 3.1, 1]]) { shell.ball(0, y, z, r, F, { sides: 20, tall }); dome(shell, 0, y, z, r) }
  shell.ball(0, 1.8, 6.6, 3.0, F, { sides: 16 }).ball(0, 1.35, 12.3, 1.75, L, { sides: 16, tall: 0.8 }).ball(0, 2.35, 13.7, 0.62, `wet ${INK}`, { sides: 12, tall: 0.8 })
  dome(shell, 0, 1.35, 12.3, 1.75, { tall: 0.8, n: 5 }); spring(shell, -0.6, 13.3, 0.6, 14.3, 1.7, 2.75, 12.5)
  for (const s of [-1, 1]) {
    // Ears that hang down, paws under the chin, hind legs folded.
    shell.within(s * 2.0, 4.35, 8.7, 0, k => k.board([[-1.35, 0], [1.35, 0], [s * 0.5 + 0.35, 3.3], [s * 0.5 - 0.35, 3.3]], -0.22, 0.22, D).board([[-0.9, 0.3], [0.9, 0.3], [s * 0.4, 2.7]], 0.2, 0.27, 'd99a86'), { roll: -s * 118 })
    shell.ball(s * 2.5, 0.55, 13, 1.05, F, { sides: 12, tall: 0.75, flat: 1.9 }).solid(s * 2.5 - 0.8, 11.4, s * 2.5 + 0.8, 14.6, 0, 1.2)
    shell.ball(s * 3.7, 1.3, -7.4, 2.5, F, { sides: 14, tall: 0.95 }).ball(s * 4.9, 0.4, -4.6, 0.95, L, { sides: 10, tall: 0.75, flat: 1.8 }).solid(s * 4.6 - 1.4, -9, s * 4.6 + 1.4, -3.2, 0, 1.1)
    for (let i = -1; i < 2; i++) shell.ball(s * 2.5 + i * 0.62, 0.42, 14.75, 0.34, L, { sides: 8 })
    // Closed eyes, and brows that know nothing of it.
    const eye = t => [s * 1.42 + 0.62 * t, 3.18 + 0.26 * t * t, 12.28 - 0.18 * abs(s * 1.42 + 0.62 * t) + 0.12]
    for (let i = 0; i < 4; i++) shell.bar(eye(i / 2 - 1), eye((i + 1) / 2 - 1), 0.085, INK, 6)
    shell.ball(s * 1.35, 4.35, 11.65, 0.42, L, { sides: 9, tall: 0.6 })
  }
  // The tail, rolled up round its side.
  for (let i = 0; i < 9; i++) { const a = PI + i * 0.2; shell.ball(6.1 * sin(a) + 0.2, 0.9 + 0.35 * sin(i), -5.6 + 6.3 * cos(a) + 0.15 * i, 1.15 - i * 0.05, i > 6 ? L : F, { sides: 10 }) }
  shell.solid(-6.4, -12.6, 0.8, -10.6, 0, 1.6)
  // What has grown on it.
  for (const [x, y, z, r] of [[-0.4, 5.75, -2, 2.9], [0.8, 5.2, -7.4, 2.3], [0, 5.15, 3.4, 2.3], [0.3, 4.75, 9.2, 1.6], [3.4, 3.6, -7.6, 1.2]]) shell.ball(x, y, z, r, MOSS, { sides: 12, tall: 0.26 })
  for (const [x, y, z, h, r] of [[1.6, 5.6, -3.2, 3.4, 1.5], [-1.4, 5.3, -7.6, 2.6, 1.2], [1.2, 5.2, 4.4, 1.9, 0.95]]) shell.bar([x, y, z], [x + 0.2, y + h, z], 0.15, 'grain 7a5638', 6).ball(x + 0.2, y + h + r * 0.5, z, r, LEAF, { sides: 9, tall: 0.9 }).ball(x + 0.9 * r, y + h, z + 0.3, r * 0.65, 'leaf 74ab56', { sides: 8 })
  // Mushrooms on its flank: a stair.
  for (const [i, [x, y, z]] of [[-5.3, 0.85, -4.6], [-5.45, 1.75, -2.9], [-5.3, 2.65, -1.2], [-4.95, 3.55, 0.4], [-4.2, 4.4, 2]].entries()) {
    const c = [PINK, GOLDEN, BLUE][i % 3]
    shell.lathe(x, y - 0.62, z, [[0, 0], [0.35, 0], [1.08, 0.38], [1.12, 0.46], [0.9, 0.6], [0, 0.63]], c[0], { sides: 12 }); shell.solid(x - 0.85, z - 0.85, x + 1, z + 0.85, y - 0.4, y)
  }
  // The collar, and what is written on it.
  shell.lathe(0, 1.9, 6, [[3.3, -0.42], [3.56, -0.42], [3.56, 0.42], [3.3, 0.42]], 'cloth d9483f', { sides: 24, tip: 90 })
  shell.within(3.75, 1.25, 6.2, 82, k => { k.drum(0, 0, -0.1, 1.15, 0.16, 'metal f2bc3c', { tip: 90, sides: 20 }).lathe(0, 1.25, 0, [[0.16, -0.04], [0.26, -0.04], [0.26, 0.04], [0.16, 0.04]], 'metal c99a3c', { sides: 10, tip: 90 }); k.sign(0, 0, 0.075, 1.7, 1.2, 'SUNVALE\nif found: he is not lost', { paper: '#f2bc3c', ink: '#5a3a18' }) })
  // Its dream goes up over the trees.
  for (const [x, y, z, s] of [[1.4, 5.9, 12.6, 0.9], [2.5, 7.7, 13, 1.3], [4.1, 10.2, 13.4, 1.9]]) shell.within(x, y, z, 0, k => k.box(0, 0.85, 0, 0.9, 0.2, 0.16, 'glow e8f4ff', { bevel: 0 }).box(0, -0.05, 0, 0.9, 0.2, 0.16, 'glow e8f4ff', { bevel: 0 }).bar([-0.33, 0.06, 0], [0.33, 0.94, 0], 0.1, 'glow e8f4ff', 5), { size: s, roll: 9 })
  inside.smoke?.(0.3, 2.5, 14.6)
  // An alarm clock as high as a house, on which somebody has put a hope.
  shell.within(-6.6, 0, 12.5, 28, k => {
    k.drum(0, 1.95, -0.45, 1.6, 0.9, 'metal d9483f', { tip: 90, sides: 22 }).drum(0, 1.95, 0.42, 1.38, 0.06, 'fff8ea', { tip: 90, sides: 22 })
    for (const s of [-1, 1]) k.bar([s * 0.8, 0, 0], [s * 0.62, 0.75, 0], 0.12, STEEL, 6).ball(s * 0.85, 3.7, 0, 0.6, 'metal f2bc3c', { sides: 12, tall: 0.75 })
    k.bar([0, 3.4, 0], [0, 4.05, 0], 0.07, STEEL, 6).box(0, 3.95, 0, 0.8, 0.2, 0.2, STEEL)
    k.sign(0, 1.95, 0.5, 2.1, 1.5, 'NOT YET', { paper: '#fff8ea', ink: '#3a2430', sharp: 0.6 })
  }).solid(-8.1, 11.2, -5.1, 13.8, 0, 3.5)
  // Behind the ear lies what every dog hides there.
  inside.ware('Bone', 3.3, 0.02, 9.6, { tip: 90, turn: 40, size: 2.4 }).ware('Teddy', -3.6, 0.02, 8.2, { turn: -60 })
  inside.ware(PARACHUTE, 0.3, 5.35, 9.4).ware(BINOCULARS, -0.6, 6.45, -1.2)
  inside.sign(5.2, 1.05, 12.6, 1.5, 0.5, 'QUIET PLEASE\nsince forever', { paper: '#7a4a2c', ink: '#ffe9b8' }).box(5.2, 0, 12.52, 0.09, 1.3, 0.09, OAK).box(5.2, 0.76, 12.56, 1.6, 0.58, 0.05, OAK)
  inside.dog(4.6, 15.8, -30, { name: 'Hush', look: tidy({ coat: 'cream', hat: 'beanie', hatColour: 'plum', neck: 'scarf', neckColour: 'plum', eyes: 'sleepy' }), doing: { sit: 1, calm: true }, lines: ['Shh. He lay down for five minutes.', 'That was before the trees.', 'You may climb him. The mushrooms on his side are a stair. When it tickles, he dreams of squirrels.', 'The nose? Nobody jumps on the nose. Everybody jumps on the nose.', 'Some say the whole world is his paw. Fly high enough and look down.'] })
  arms(inside, GIANT, 8.4, 17, [['TEMPLE', -760, -150], ['BONGO BEND', -905, 146]])
}

// ---- The Lost Bus ------------------------------------------------------------------------
// It wanted to go two stops. The jungle had time.
function bus(shell, inside, blind) {
  inside.indoor = 0
  const Y = 'metal f0b92c', S = 'metal 3f4048', W = 'glass 9fc6d0'
  // Long along x, its nose to the east, sunk in a little; the doors are on the south side.
  shell.within(0, -0.18, 0, 0, k => {
    k.box(0, 0.35, 0, 9.2, 0.16, 2.7, S, { bevel: 0 }).solid(-4.6, -1.35, 4.6, 1.35, 0, 0.5)
    // Walls: north whole, south with two doors; a band of windows between belt and roof.
    const wall = (z, from, to) => { const x = (from + to) / 2, w = to - from; k.box(x, 0.4, z, w, 0.75, 0.12, Y, { bevel: 0.03 }).box(x, 0.86, z + (z > 0 ? 0.065 : -0.065), w, 0.09, 0.02, INK, { bevel: 0 }).box(x, 2.05, z, w, 0.35, 0.12, Y, { bevel: 0 }).solid(from, z - 0.08, to, z + 0.08, 0, 2.4); for (let p = from; p <= to + 0.01; p += w / Math.round(w / 1.15)) k.box(min(max(p, from + 0.06), to - 0.06), 1.1, z, 0.12, 1, 0.12, Y, { bevel: 0 }) }
    wall(-1.29, -4.6, 4.6); wall(1.29, -4.6, -3.7); wall(1.29, -2.5, 2.5); wall(1.29, 3.7, 4.6)
    for (const x of [-3.1, 3.1]) k.solid(x - 0.6, 1.21, x + 0.6, 1.37, 2.02, 2.4).box(x, 2.05, 1.29, 1.2, 0.35, 0.12, Y, { bevel: 0 })
    k.box(4.56, 0.4, 0, 0.12, 0.8, 2.6, Y, { bevel: 0.03 }).box(4.56, 2.05, 0, 0.12, 0.35, 2.6, Y, { bevel: 0 }).box(4.56, 1.15, 0, 0.07, 0.92, 2.3, W, { bevel: 0 }).solid(4.5, -1.35, 4.64, 1.35, 0, 2.4)
    k.box(-4.56, 0.4, 0, 0.12, 2, 2.6, Y, { bevel: 0.03 }).solid(-4.64, -1.35, -4.5, 1.35, 0, 2.4)
    // The roof, open where the tree went.
    for (const [a, b, c, d] of [[-4.65, -1.4, -2.3, 1.4], [-0.9, -1.4, 4.65, 1.4], [-2.3, -1.4, -0.9, -0.7], [-2.3, 0.7, -0.9, 1.4]]) k.box((a + c) / 2, 2.38, (b + d) / 2, c - a, 0.14, d - b, Y, { bevel: 0.03 }).solid(a, b, c, d, 2.34, 2.52)
    for (const x of [-3.2, 0.4, 3.2]) for (const z of [-1.3, 1.3]) k.drum(x, 0.42, z - 0.16, 0.46, 0.32, INK, { tip: 90, sides: 14 }).drum(x, 0.42, z - 0.18, 0.2, 0.36, STEEL, { tip: 90, sides: 10 })
    k.ball(4.66, 0.78, -0.85, 0.17, 'glow fff0b0', { sides: 10 }).ball(4.66, 0.78, 0.85, 0.17, 'glass 8a8f98', { sides: 10 }).box(4.68, 0.42, 0, 0.12, 0.18, 2.4, STEEL)
    k.within(4.64, 2.24, 0, 90, k => k.sign(0, 0, 0, 1.9, 0.3, 'THURSDAY', { paper: '#1c1a20', ink: '#ffb82e', glow: true }))
    k.within(-4.63, 1.5, 0, -90, k => k.sign(0, 0, 0, 1.7, 0.5, 'HOW AM I DRIVING?\nI am not.', { paper: '#f0b92c', ink: '#2c2430' }))
  })
  // The tree in its middle, a fig with all its roots, and a floor up in it.
  shell.lathe(-1.6, -0.3, 0, [[1.5, 0], [0.85, 0.9], [0.62, 2.6], [0.55, 6.4], [0.75, 8.2]], 'grain 8a6a48', { sides: 10 }).solid(-2.15, -0.55, -1.05, 0.55, -0.3, 7.8)
  for (const [x, z, y, r, c] of [[-1.6, 0, 10, 3.4, 'leaf 4f8f3f'], [0.9, 1.4, 9.2, 2.2, 'leaf 5fa04a'], [-4, -1, 9.3, 2.3, 'leaf 5fa04a'], [-1.4, -2.6, 9.4, 2.1, 'leaf 458238'], [-2.2, 2.6, 9.1, 1.9, 'leaf 6aad52']]) shell.ball(x, y, z, r, c, { sides: 11, tall: 0.62 })
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; shell.bar([-1.6 + 0.5 * sin(a), 2.55, 0.5 * cos(a)], [-1.6 + 1.6 * sin(a), 2.3, 1.42 * cos(a)], 0.11, 'grain 8a6a48', 5) }
  for (const [x0, z0, x1, z1] of [[-3.7, 0.55, 0.5, 2], [-3.7, -2, 0.5, -0.55], [-3.7, -0.55, -2.15, 0.55], [-1.05, -0.55, 0.5, 0.55]]) shell.box((x0 + x1) / 2, 6.28, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, 'planks a87a4c', { bevel: 0 }).solid(x0, z0, x1, z1, 6.2, 6.42)
  for (const s of [-1, 1]) shell.bar([-1.6, 5, 0], [-1.6 + s * 1.9, 6.3, s], 0.1, 'grain 7a5638', 6)
  shell.vine(-1.6, 2.13, 0, 6.42, 8.4, [0, 1])
  // Up there: the seat it took along, and who sat in it.
  inside.within(-0.4, 6.42, -1.1, 0, k => { k.box(0, 0, 0, 1.1, 0.36, 0.5, 'cloth 3f7fbf', { solid: true }).box(0, 0.3, -0.24, 1.1, 0.6, 0.12, 'cloth 3f7fbf').sign(0.3, 0.7, -0.17, 0.2, 0.16, '12') })
  inside.dog(-0.65, -1.05, 0, { name: 'Patience', look: tidy({ coat: 'silver', glasses: 'round', hat: 'straw', neck: 'scarf', neckColour: 'rose', cheeks: 'blush' }), doing: { sit: 1, calm: true }, lines: ['I only wanted to go two stops.', 'I was sitting in seat 12. Then the tree came. I am still sitting in seat 12.', 'The view got better. The driver did not notice.', 'If you see my grandchildren, tell them I am nearly there.'] }, 6.8)
  inside.ware(BINOCULARS, -3.2, 6.45, -1.5).ware('Letter', 0.2, 6.42, -0.3, { tip: 90, turn: 20 }).ware('Teapot', -3.1, 6.42, 1.3, { hue: 'd9708f' }).ware('Mug', -2.8, 6.42, 1.5)
  // Down in the bus: seats, a wheel, and what the passengers forgot.
  for (const x of [-3.9, 0.35, 1.55]) inside.within(x, 0.32, -0.85, 90, k => k.box(0, 0, 0, 0.62, 0.38, 0.5, 'cloth 3f7fbf', { solid: true }).box(0, 0.32, -0.22, 0.62, 0.58, 0.1, 'cloth 3f7fbf').seat(0, 0.4, 0))
  inside.within(3.55, 0.32, -0.7, 90, k => k.box(0, 0, 0, 0.6, 0.4, 0.5, 'cloth 7a4a3a', { solid: true }).box(0, 0.32, -0.22, 0.6, 0.6, 0.1, 'cloth 7a4a3a').seat(0, 0.42, 0))
  inside.lathe(4.2, 1.02, -0.7, [[0.2, -0.02], [0.25, 0], [0.2, 0.02]], INK, { sides: 14, roll: 62 }).bar([4.45, 0.7, -0.7], [4.2, 1.02, -0.7], 0.03, INK, 5)
  inside.box(2.2, 0.32, -0.95, 0.9, 0.42, 0.5, 'planks 9a6a42', { solid: true }).sign(2.2, 0.55, -0.69, 0.8, 0.2, 'LOST PROPERTY', { paper: '#9a6a42', ink: '#fff0d0' })
  for (const [n, x, z, more] of [['Hat', 1.95, -0.95, { hue: 'd9483f' }], ['Teddy', 2.2, -1.0, {}], ['Globe', 2.5, -0.95, { size: 0.8 }]]) inside.ware(n, x, 0.74, z, more)
  inside.ware('Banana', 0.4, 0.33, 0.6, { tip: 90 }).ware('Book', -3.2, 0.33, -1, { tip: 90, turn: 15 }).ware(RADIO, 3.9, 0.36, 0.7)
  for (const [x, z, h] of [[-4.2, 0.9, 0.5], [0.9, -1.1, 0.35], [4.2, 1.0, 0.4]]) inside.lathe(x, 0.3, z, [[0.02, 0], [0.24, h * 0.7], [0.05, h]], LEAF, { sides: 5 })
  // The bus stop, with a timetable one can rely on.
  inside.bar([5.4, 0, 4.2], [5.4, 2.4, 4.2], 0.05, STEEL).solid(5.33, 4.13, 5.47, 4.27, 0, 2.4).drum(5.4, 2.6, 4.16, 0.36, 0.06, 'f0b92c', { tip: 90, sides: 18 }).sign(5.4, 2.6, 4.24, 0.42, 0.24, 'BUS', { paper: '#f0b92c' }).box(5.4, 1.15, 4.2, 0.74, 0.86, 0.06, WHITE).sign(5.4, 1.58, 4.24, 0.68, 0.8, 'TIMETABLE\nTHU 8:10\nTHU 8:10\nTHU 8:10', { paper: '#fff8ea' })
  bench(inside, 3.4, 4.1, 0)
  inside.dog(6.4, 3.4, 30, { name: 'Axle', look: tidy({ coat: 'choco', hat: 'cap', hatColour: 'navy', top: 'vest', topColour: 'navy', bottom: 'trousers', bottomColour: 'ink', hair: 'curls', beard: 'moustache', weight: 0.5 }), doing: { loop: 'look', nod: 1 }, lines: ['We are a little late. Do not panic. I am panicking for all of us.', 'The timetable says Thursday. It does not say which one.', 'It is only a small tree, I said. In the year of the big rain.', 'All aboard who want to stay here!'] })
  arms(inside, BUS, 7.6, 1.2, [['BONGO BEND', -905, 146], ['SHRINE CAVE', -805, 295]])
  blind.box(0, 0.95, 0, 8.9, 0.98, 2.3, '2c2030', { bevel: 0 })
}

// ---- The Barking Stones ------------------------------------------------------------------
// Ten stones, each with a face, and all of them have waited for four thousand years.
const many = 10, wait = 6.1, tall = i => 0.95 + i * 0.6
function stones(shell, inside) {
  inside.indoor = 0
  const S = ['a39a90', '948c88', 'aaa294'], M = 'leaf 7a9a50'
  const stone = (k, h, i, w = 1.7) => {
    const c = S[i % 3], q = max(0, h - 1.5)
    k.box(0, -0.4, 0, w, h + 0.4, 1.35, c, { bevel: 0.16 })
    // Ears on its sides, brows, eyes that never blink, the snout.
    for (const s of [-1, 1]) k.within(s * w * 0.46, h - 0.12, -0.1, 0, k => k.board([[-0.3, 0], [0.3, 0], [s * 0.12, 0.82]], -0.14, 0.14, c), { roll: -s * (i % 4 === 2 ? 118 : 38) }).ball(s * 0.4, q + 0.98, 0.66, 0.17, WHITE, { sides: 9, tall: 1.1 }).ball(s * 0.37, q + 0.99, 0.78, 0.085, INK, { sides: 7 })
    k.ball(0, q + 0.55, 0.72, 0.4, 'c4bcae', { sides: 10, tall: 0.75 }).ball(0, q + 0.72, 1.06, 0.13, INK, { sides: 8 }).ball(-0.3 + (i % 3) * 0.25, h - 0.02, -0.2, 0.62, M, { sides: 9, tall: 0.14 })
  }
  for (let i = 0; i < many; i++) { const a = i * 2 * PI / 11 + 0.3, x = wait * sin(a), z = wait * cos(a), h = tall(i); shell.within(x, 0, z, a * 180 / PI + 180, k => stone(k, h, i)); shell.solid(x - 0.8, z - 0.8, x + 0.8, z + 0.8, -0.4, h) }
  // The ball.
  shell.ball(0, 1.95, 0, 2.05, 'cloth d3e64a', { sides: 22 }); dome(shell, 0, 1.95, 0, 2.05, { n: 5 }); spring(shell, -0.7, -0.7, 0.7, 0.7, 3, 4.05, 12)
  for (const s of [-1, 1]) { const p = t => { const a = t * 2 * PI, u = 0.55 + 0.35 * cos(2 * a); return [s * 2.07 * u, 1.95 + 2.07 * sqrt(1 - u * u) * sin(a), 2.07 * sqrt(1 - u * u) * cos(a)] }; for (let i = 0; i < 16; i++) shell.bar(p(i / 16), p((i + 1) / 16), 0.06, WHITE, 4) }
  // One of them looks the other way. It has seen something.
  shell.within(12.5, 0, -7.4, 95, k => stone(k, 1.5, 2, 1.4)); shell.solid(11.8, -8.1, 13.2, -6.7, -0.4, 1.5)
  inside.lathe(17.2, 0, -7.8, [[0, 0], [0.34, 0], [0.38, 0.5], [0.2, 1.0], [0, 1.02]], 'a39a90', { sides: 8 }).ball(17.0, 1.1, -7.8, 0.25, 'a39a90', { sides: 8 }).ball(17.6, 0.75, -7.8, 0.32, 'a39a90', { sides: 8, tall: 1.9 }).solid(16.9, -8.1, 17.6, -7.5, 0, 1.3).ware('Ball', 17.1, 0, -7.1, { hue: 'd3e64a' })
  const [tx, tz] = [wait * sin(9 * 2 * PI / 11 + 0.3), wait * cos(9 * 2 * PI / 11 + 0.3)]
  shell.ware(PARACHUTE, tx, tall(9) + 0.14, tz)
  inside.box(-2.6, 0, 9.6, 0.09, 1.2, 0.09, OAK).box(-2.6, 0.72, 9.64, 1.9, 0.52, 0.05, OAK).sign(-2.6, 0.98, 9.68, 1.8, 0.44, 'PLEASE DO NOT\nTHROW THE BALL', { paper: '#7a4a2c', ink: '#ffe9b8' })
  inside.box(4.6, 0, 9.4, 1.1, 0.46, 0.6, 'planks 9a6a42', { solid: true, turn: 0 }).ware('Book', 4.35, 0.46, 9.4, { tip: 90, turn: 20 }).ware('Brush', 4.75, 0.46, 9.3, { tip: 90, turn: 70 }).ware('Mug', 4.95, 0.46, 9.5)
  inside.dog(2.8, 10, 10, { name: 'Professor Woof', look: tidy({ coat: 'ginger', glasses: 'round', hat: 'straw', beard: 'beard', hairColour: 'ash', top: 'vest', topColour: 'bark', bottom: 'shorts', bottomColour: 'sun' }), doing: { loop: 'talk', nod: 1 }, lines: ['For four thousand years they have watched that ball.', 'My theory: somebody said "wait". And then forgot to say "go".', 'The lowest one is a step. So is the next one. You see where this goes. Up.', 'That one over there? It saw a squirrel. In the year 312. It is still thinking about it.'] })
  arms(inside, STONES, 7, 10.4, [['VILLAGE', 0, 100], ['OASIS', -120, 520]])
}

// ---- The Picnic of the Giants ------------------------------------------------------------
function picnic(shell, inside) {
  inside.indoor = 0
  shell.box(0, -0.3, 0, 21, 0.36, 21, 'checks e0524a 0.5', { bevel: 0, solid: true })
  shell.within(0, 0.06, 0, 0, k => {
    // A plate, and on it a sandwich in three steps.
    k.lathe(-3.6, 0, -2.6, [[0, 0], [2.9, 0], [4.7, 0.52], [4.6, 0.6], [2.8, 0.12], [0, 0.12]], 'metal f4f1ea', { sides: 28 }).lathe(-3.6, 0.005, -2.6, [[4.35, 0.46], [4.5, 0.585]], '4f8fc0', { sides: 28 }).solid(-6.4, -5.4, -0.8, 0.2, 0, 0.12)
    k.box(-3.6, 0.12, -2.6, 5, 0.82, 5, 'e9c388', { bevel: 0.2, solid: true }).box(-3.6, 0.9, -2.6, 4.9, 0.05, 4.9, 'fbeed0', { bevel: 0 })
    k.box(-3.9, 0.94, -2.9, 4.7, 0.13, 4.7, 'leaf 74b84a', { bevel: 0.05, turn: 3 }).box(-4, 1.06, -3, 4.1, 0.3, 4.1, 'e88f92', { bevel: 0.05 }).box(-4, 1.36, -3, 4.3, 0.2, 4.3, 'f7c83c', { bevel: 0.03, turn: -4 })
    for (const [x, z] of [[-5.1, -1.9], [-2.9, -1.8], [-5.2, -4.1], [-2.9, -4.1]]) k.drum(x, 1.55, z, 1.02, 0.28, 'wet d9382c', { sides: 14 })
    k.solid(-6, -5, -2, -1, 0.94, 1.85).box(-4.4, 1.83, -3.4, 3.4, 0.85, 3.4, 'e0b272', { bevel: 0.24 }).solid(-6.1, -5.1, -2.7, -1.7, 1.8, 2.68)
    k.bar([-4.4, 2.6, -3.4], [-4.4, 6.6, -3.4], 0.075, 'grain e8c890', 6).ball(-4.4, 3.4, -3.4, 0.42, 'wet 7f9a3c', { sides: 12, tall: 1.2 }).solid(-4.5, -3.5, -4.3, -3.3, 2.6, 6.6)
    k.within(-4.4, 5.9, -3.4, 0, k => { k.board([[0.06, -0.6], [2.1, 0], [0.06, 0.6]], -0.03, 0.03, 'cloth d9483f'); k.sign(0.6, 0, 0.04, 0.5, 0.5, 'S.', { paper: '#d9483f', ink: '#fff8ea' }) })
    // A mug of cocoa with sugar to climb on, and marshmallows that do what marshmallows do.
    k.lathe(5.2, 0, -5, [[0, 0], [1.75, 0], [1.9, 0.2], [1.9, 3.1], [1.72, 3.1], [1.72, 2.9], [0, 2.9]], 'metal 4f8fc0', { sides: 24 }).drum(5.2, 2.87, -5, 1.72, 0.08, 'wet 6a4028', { sides: 20, bevel: 0 }).solid(3.6, -6.6, 6.8, -3.4, 0, 2.95)
    for (let i = 0; i < 7; i++) { const a = -0.4 + i * 0.57; k.ball(5.2 + 1.85 + 0.85 * sin(a), 1.6 + 0.95 * cos(a), -5, 0.24, 'metal 4f8fc0', { sides: 8 }) }
    for (const [x, z] of [[4.6, -5.3], [5.8, -4.6]]) { k.box(x, 2.8, z, 1.0, 0.7, 1.0, 'fff4ee', { bevel: 0.2 }); spring(k, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 2.8, 3.47, 10.5) }
    for (const [x, z, n, t] of [[2.2, -1.5, 2, 12], [2.9, -2.8, 3, -8], [0.9, -0.6, 1, 40]]) for (let i = 0; i < n; i++) k.box(x, i * 0.86, z, 0.92, 0.86, 0.92, 'fbfaf6', { bevel: 0.07, turn: t + i * 20 }).solid(x - 0.44, z - 0.44, x + 0.44, z + 0.44, i * 0.86, (i + 1) * 0.86)
    // A strawberry, a fork, a slice of melon.
    k.lathe(4.6, 0, 3.9, [[0, 0], [0.5, 0.12], [1.2, 1.1], [1.25, 1.7], [0.8, 2.1], [0, 2.15]], 'wet e03a3c', { sides: 14, smooth: true }); spring(k, 3.7, 3, 5.5, 4.8, 0, 2.1, 11.5)
    for (let i = 0; i < 6; i++) k.within(4.6, 2.12, 3.9, i * 60, k => k.board([[-0.2, 0], [0.2, 0], [0, 0.85]], -0.03, 0.03, 'leaf 5fa04a'), { tip: 74 })
    k.within(0.4, 0, 5.8, 8, k => { k.box(-2.4, 0.02, 0, 5.4, 0.2, 0.55, STEEL, { bevel: 0.08 }).box(0.9, 0.02, 0, 1.4, 0.2, 1.5, STEEL, { bevel: 0.08 }); for (let i = 0; i < 4; i++) k.box(2.5, 0.02, -0.6 + i * 0.4, 2, 0.16, 0.18, STEEL, { bevel: 0.05 }) }).solid(-4.7, 5.4, 3.8, 6.4, 0, 0.22)
    k.within(-7.2, 0, 5.4, 25, k => { k.board([[-2.4, 1.5], [-1.7, 0.45], [0, 0], [1.7, 0.45], [2.4, 1.5]], -0.35, 0.35, '4f9a4a').board([[-2.15, 1.52], [-1.5, 0.62], [0, 0.22], [1.5, 0.62], [2.15, 1.52]], -0.37, 0.37, 'e8544c'); for (const x of [-1.2, -0.4, 0.4, 1.2]) k.ball(x, 1.05, 0.37, 0.09, INK, { sides: 6, tall: 1.4 }) }).solid(-8.9, 4.4, -5.5, 6.4, 0, 1.45)
  })
  // The basket: whoever is small goes in through the hole somebody gnawed.
  const B = 'planks b98a4a'
  shell.within(-0.6, 0.06, -8.2, 0, k => {
    k.box(0, 0, -1.6, 6, 2.2, 0.2, B, { bevel: 0, solid: true }).box(-2.9, 0, 0, 0.2, 2.2, 3.4, B, { bevel: 0, solid: true }).box(2.9, 0, 0, 0.2, 2.2, 3.4, B, { bevel: 0, solid: true }).box(-1.9, 0, 1.6, 2.2, 2.2, 0.2, B, { bevel: 0, solid: true }).box(1.6, 0, 1.6, 2.8, 2.2, 0.2, B, { bevel: 0, solid: true }).box(-0.3, 1.5, 1.6, 1.1, 0.7, 0.2, B, { bevel: 0, solid: true })
    for (const y of [0.5, 1.2, 1.9]) k.box(-1.95, y, 1.72, 2.2, 0.16, 0.08, 'planks 9a6c34', { bevel: 0 }).box(1.65, y, 1.72, 2.7, 0.16, 0.08, 'planks 9a6c34', { bevel: 0 })
    k.box(0, 2.2, 0, 6.3, 0.2, 3.7, 'planks a67838', { bevel: 0.05, solid: true })
    for (let i = 0; i < 9; i++) { const p = t => [2.9 * cos(t * PI), 2.2 + 2.3 * sin(t * PI), 0]; k.bar(p(i / 9), p((i + 1) / 9), 0.15, 'planks 9a6c34', 6) }
    k.board([[-0.95, 1.3], [-0.72, 1.62], [-0.3, 1.52], [0.1, 1.66], [0.32, 1.3]], 1.71, 1.74, INK)
  })
  inside.within(-0.6, 0.06, -8.2, 0, k => {
    k.box(0, 0.01, 0, 5.6, 0.02, 3, 'cloth f4e6d0', { bevel: 0 }).drum(1.7, 0, -0.7, 0.8, 0.9, 'd98a5a', { top: 1, sides: 14, solid: true }).ball(1.7, 1.05, -0.7, 1, 'f7a8c4', { sides: 14, tall: 0.55 }).ball(1.7, 1.65, -0.7, 0.2, 'wet d9382c', { sides: 9 })
    for (const [n, x, z] of [['Cupcake', -2.3, -1], ['Cupcake', -2, -1.1], ['Donut', -2.2, -0.6], ['Cookie', -1.8, -0.8], ['Cupcake', -1.5, -1.1], ['Bun', -2.4, -0.2]]) k.ware(n, x, 0.03, z)
    k.ware('Candle', 0.4, 0.03, -1.1).ware(LIGHTER, 0.1, 0.05, -1.1).sign(0, 1.2, -1.48, 2.4, 0.5, 'EMERGENCY CAKE', { paper: '#fff0d8' })
  })
  // The card, as large as a door.
  inside.within(1.4, 0.06, 8.6, 180, k => { k.board([[-1.3, 0], [1.3, 0], [1.3, 1.6], [-1.3, 1.6]], -0.02, 0.02, 'fffaf0'); k.sign(0, 0.8, 0.03, 2.4, 1.4, 'Back in a minute.\nDo not touch my sandwich.\nS.', { paper: '#fffaf0', ink: '#3a3050' }) }, { tip: -10 }).within(1.4, 0.06, 8.6, 0, k => k.sign(0, 0.8, 0.03, 2.4, 1.4, 'Back in a minute.\nDo not touch my sandwich.\nS.', { paper: '#fffaf0', ink: '#3a3050' }), { tip: 6 }).solid(0.1, 8.4, 2.7, 8.8, 0, 1.6)
  const ant = tidy({ coat: 'choco', hat: 'band', hatColour: 'ink', neck: 'bandana', neckColour: 'coral' })
  inside.dog(-1.2, 1.6, 90, { name: 'Ant One', look: ant, doing: { pace: 3.6, way: 0, spot: true }, lines: ['The ants were here first. We are the ants.', 'One crumb at a time. We will be done in the spring of never.'] }, 0.06)
  inside.dog(2.6, 1.8, 200, { name: 'Ant Two', look: ant, doing: { loop: 'talk' }, lines: ['We have only touched the sandwich. We have not touched it much.', 'S. said a minute. We think S. has a very large watch.', 'Jump on the strawberry. For science.', 'There is cake in the basket. I did not say that. The hole was there before.'] }, 0.06)
  inside.dog(-4.2, -2.4, 160, { name: 'Ant Three', look: ant, doing: { dance: 1 }, lines: ['I am the queen of the bread!', 'Up here it smells of victory. And mustard.'] }, 2.75)
  shell.ware(PARACHUTE, -5.5, 2.75 + 0.14, -4.4)
  arms(inside, PICNIC, 9.2, 11.6, [['SALTPAW', 1066, -130], ['DRIVE-IN', ...CINEMA]])
}

// ---- The Drive-In ------------------------------------------------------------------------
function cinema(shell, inside) {
  inside.indoor = 0
  // The screen looks north; whoever comes over the hill sees it shine.
  shell.within(0, 0, 9, 180, k => {
    k.box(0, 2.2, -0.35, 14.6, 7.6, 0.5, 'planks 5a4660', { bevel: 0.05 }).solid(-7.3, -0.6, 7.3, -0.1, 0, 9.8)
    k.sign(0, 6, 0, 13.8, 6.9, 'cat', { draw: 'poster', glow: true, sharp: 0.22 })
    for (const x of [-6, -2, 2, 6]) k.bar([x, 0, -0.4], [x, 2.4, -0.4], 0.17, 'grain 5a4030', 6).bar([x, 0, -3.4], [x, 7, -0.6], 0.14, 'grain 5a4030', 6)
    k.box(0, 9.8, -0.3, 5.4, 1.1, 0.24, 'd9483f', { bevel: 0.05 }).sign(0, 10.35, -0.17, 5, 0.9, 'STARLIGHT', { paper: '#d9483f', ink: '#fff0b8', glow: true, sharp: 0.5 })
  })
  // Cars of cardboard. One brings one's own legs.
  const cars = [['d9483f', -5, 0], ['3f7fbf', -1.7, -0.6], ['f2bc3c', 1.7, -0.6], ['4f9a57', 5, 0], ['8a5fb0', -3.4, -5], ['e0803a', 0, -5.4], ['3aa0a0', 3.4, -5]]
  cars.forEach(([c, x, z], i) => inside.within(x, 0, z, 0, k => {
    const box = (a, y, b, w, h, d, s = c) => k.box(a, y, b, w, h, d, s, { bevel: 0.015 })
    for (const s of [-1, 1]) { box(s * 0.72, 0.22, 0, 0.07, 0.56, 2.5); k.solid(s * 0.72 - 0.05, -1.25, s * 0.72 + 0.05, 1.25, 0, 0.78); for (const b of [-0.8, 0.8]) k.drum(s * 0.76 - 0.035, 0.3, b, 0.3, 0.07, INK, { roll: -90, sides: 12 }).drum(s * 0.76 - 0.045, 0.3, b, 0.12, 0.09, 'fff8ea', { roll: -90, sides: 9 }) }
    box(0, 0.22, 1.25, 1.5, 0.5, 0.07); box(0, 0.7, 0.98, 1.5, 0.05, 0.55); k.solid(-0.75, 1.2, 0.75, 1.3, 0, 0.75)
    for (const s of [-1, 1]) k.ball(s * 0.48, 0.52, 1.3, 0.13, 'fff3b0', { sides: 9 })
    k.sign(0, 0.36, 1.292, 0.62, 0.16, ['VROOM 1', 'NOT A BOX', 'FAST', 'THIS SIDE UP', 'BRUMM', 'FRAGILE', 'TAXI'][i])
    k.box(0, 0, -0.35, 1.2, 0.36, 0.5, 'cloth c8a874', { solid: true }).seat(-0.3, 0.38, -0.3).seat(0.3, 0.38, -0.3)
    if (i === 1) k.within(0, 0.72, -1.25, 180, k => k.sign(0, 0.12, 0.01, 0.8, 0.2, 'JUST MARRIED (again)'))
  }))
  // Popcorn for a giant.
  shell.lathe(9.4, 0, -3, [[0, 0], [1.35, 0], [1.9, 3], [1.75, 3], [1.7, 2.6], [0, 2.6]], 'f4f0e6', { sides: 16 }).solid(7.9, -4.5, 10.9, -1.5, 0, 2.6)
  for (let i = 0; i < 8; i++) shell.within(9.4, 0, -3, i * 45, k => k.within(0, 0.1, 1.46, 0, k => k.board([[-0.27, 0], [0.27, 0], [0.38, 2.86], [-0.38, 2.86]], -0.06, 0.03, 'd9483f'), { tip: 10.4 }))
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.5 * sqrt(i / 16); shell.ball(9.4 + r * sin(a), 3 + 0.5 * (1 - r / 1.6) + 0.1 * (i % 3), -3 + r * cos(a), 0.46, ['fff6d8', 'ffeaa8', 'fffaf0'][i % 3], { sides: 7 }) }
  spring(shell, 8.2, -4.2, 10.6, -1.8, 2.6, 3.4, 12.5)
  for (const [x, z, r] of [[7.6, -1.2, 0.42], [11.6, -3.4, 0.5], [8.2, -5.2, 0.36]]) inside.ball(x, r * 0.8, z, r, 'fff6d8', { sides: 8 }).solid(x - r * 0.7, z - r * 0.7, x + r * 0.7, z + r * 0.7, 0, r * 1.5)
  for (const [x, h] of [[7.4, 0.75], [7.1, 0.75]]) inside.box(x, 0, -4 + (7.4 - x) * 6, 1, h, 1, 'planks c8504a', { solid: true })
  inside.box(8, 0.75, -4.7, 0.9, 0.95, 0.9, 'planks c8504a', { solid: true })
  // The projector, and who turns it.
  shell.box(0, 0, -11, 3, 2.3, 2.4, 'planks 7a5a80', { bevel: 0.04, solid: true }).box(0, 2.3, -11, 3.4, 0.14, 2.8, '4a3a50', { solid: true })
  inside.drum(0, 1.55, -9.85, 0.2, 0.3, STEEL, { tip: 90, sides: 12 }).ball(0, 1.55, -9.55, 0.15, 'glow fff6d0', { sides: 10 }); for (const x of [-0.5, 0.5]) shell.drum(x, 2.95, -11, 0.5, 0.14, INK, { tip: 90, sides: 14 })
  inside.sign(0, 0.8, -9.78, 2.2, 0.5, 'FREE POPCORN\nif you can reach it', { paper: '#ffe08a' })
  inside.dog(2.4, -9.2, 0, { name: 'Reel', look: tidy({ coat: 'blue', glasses: 'shades', hat: 'cap', hatColour: 'plum', neck: 'scarf', neckColour: 'coral' }), doing: { sit: 0, loop: 'look', nod: 1 }, lines: ['Tonight: the film about the cat. Nobody has seen the end. Everybody falls asleep.', 'The cars are made of cardboard. That is why we park so well.', 'There is a second film behind the screen. It is shorter. It is a beetle.', 'Jump into the popcorn if you must. Everybody must.'] })
  // Behind the screen: the second film.
  inside.within(3, 0, 13.4, 0, k => { k.box(0, 0, 0, 0.7, 0.42, 0.4, 'planks 9a6a42', { solid: true }).sign(0, 0.24, 0.21, 0.6, 0.3, 'TONIGHT:\nTHE BEETLE', { paper: '#26305e', ink: '#ffe6a0' }); k.within(0, 0.42, 0.7, 0, k => k.ball(0, -0.3, 0, 0.1, 'wet 2f8a6a', { sides: 8, tall: 0.7, flat: 1.4 }).ball(0, -0.32, 0.15, 0.055, INK, { sides: 6 })) }).ware('Popcorn', 3.6, 0, 13.6).ware('Popcorn', 2.4, 0, 13.7).ware('Glass', -1.4, 0.38, -0.95, { hue: 'c8503a' }).ware('Glass', 4.6, 0.38, -0.35, { hue: 'c8503a' }).ware('Book', 1.0, 2.44, -10.4, { tip: 90, turn: 25 }).ware(PARACHUTE, -0.9, 2.58, -10.3)
  arms(inside, CINEMA, -5, -12, [['SALTPAW', 1066, -130], ['PICNIC', ...PICNIC]])
}

// ---- The Sandcastle ----------------------------------------------------------------------
const WET_SAND = 'd3ae6c', DRY = 'ecd09a'
// Walls, towers and a keep with a door to the north. In the keep stands the same castle, and in that one, too.
function castle(k, fine) {
  const n = fine > 1 ? 14 : 7, half = 8, high = 2.3
  const merlons = (x0, z0, x1, z1) => { if (fine < 1) return; const m = fine > 1 ? 5 : 3; for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; k.box(x0 + (x1 - x0) * t, high, z0 + (z1 - z0) * t, x0 === x1 ? 0.3 : 0.75, 0.42, x0 === x1 ? 0.75 : 0.3, DRY, { bevel: fine > 1 ? 0.05 : 0 }) } }
  for (const [x, z, w, d] of [[0, half, 13, 1.5], [-half, 0, 1.5, 13], [half, 0, 1.5, 13], [-4.35, -half, 4.7, 1.5], [4.35, -half, 4.7, 1.5]]) k.box(x, -0.4, z, w, high + 0.4, d, WET_SAND, { bevel: fine > 1 ? 0.12 : 0, solid: fine > 1 })
  k.box(0, 1.85, -half, 4.2, 0.45, 1.5, WET_SAND, { bevel: 0, solid: fine > 1 })
  merlons(-6, half + 0.6, 6, half + 0.6); merlons(-half - 0.6, -6, -half - 0.6, 6); merlons(half + 0.6, -6, half + 0.6, 6); merlons(-6, -half - 0.6, 6, -half - 0.6)
  for (const a of [-half, half]) for (const b of [-half, half]) {
    // Each fell out of a bucket.
    k.lathe(a, -0.4, b, [[2.15, 0], [1.75, 4.6], [1.75, 4.62], [0, 4.62]], WET_SAND, { sides: n + 2 })
    // A step on either side, so that one gets round on the walls.
    if (fine > 1) for (const [x, z] of [[a, b * 0.735], [a * 0.735, b]]) k.box(x, high, z, 1.2, 0.95, 1.2, WET_SAND, { bevel: 0.08, solid: true })
    if (fine > 1) { k.solid(a - 1.5, b - 1.5, a + 1.5, b + 1.5, -0.4, 4.22); ring(6, 1.5, (x, z, t) => k.box(a + x, 4.2, b + z, 0.7, 0.5, 0.42, DRY, { turn: t, bevel: 0.05 })) }
    else k.lathe(a, 4.2, b, [[1.6, 0], [0, 1.9]], 'd9605a', { sides: 6 })
  }
  // The keep.
  for (const [x, z, w, d] of [[0, 4.1, 6.2, 0.6], [-2.8, 1.4, 0.6, 5], [2.8, 1.4, 0.6, 5], [-1.9, -1.3, 2.4, 0.6], [1.9, -1.3, 2.4, 0.6]]) k.box(x, -0.4, z, w, 4, d, DRY, { bevel: 0, solid: fine > 1 })
  k.box(0, 1.9, -1.3, 1.4, 1.7, 0.6, DRY, { bevel: 0, solid: fine > 1 }).box(0, 3.6, 1.4, 6.8, 0.4, 6.2, WET_SAND, { bevel: fine > 1 ? 0.1 : 0, solid: fine > 1 }).lathe(0, 4, 1.4, [[2.2, 0], [1.9, 2.2], [0, 2.2]], DRY, { sides: n }).bar([0, 6.1, 1.4], [0, 9.2, 1.4], 0.07, 'grain e8d8b0', 5).board([[0.05, 8.2], [1.7, 8.7], [0.05, 9.2]], 1.37, 1.43, 'cloth 3f7fbf')
  if (fine > 1) k.solid(-1.7, -0.3, 1.7, 3.1, 4, 6.2)
}
function sandcastle(shell, inside, blind) {
  inside.indoor = 0
  castle(shell, 2)
  inside.within(0, 0.04, 1.7, 0, k => { castle(k, 1); k.within(0, 0, 1.7, 0, k => castle(k, 0), { size: 0.15 }) }, { size: 0.2 }).solid(-1.75, 0, 1.75, 3.45, 0, 0.46).solid(-0.45, 1.75, 0.45, 2.4, 0.4, 1.2)
  // Up onto the walls, round them, and over the gate.
  for (let i = 0; i < 4; i++) shell.box(6.4 - 0.05 * i, -0.2, 3.4 - i * 1.15, 1.7, 0.78 + i * 0.57, 1.2, WET_SAND, { bevel: 0.08, solid: true })
  // The moat was deeper in the morning.
  for (const [x, z, w, d] of [[0, 11.7, 24.6, 1.5], [-11.7, 0, 1.5, 22], [11.7, 0, 1.5, 22], [-6.8, -11.7, 11, 1.5], [6.8, -11.7, 11, 1.5]]) shell.box(x, 0, z, w, 0.03, d, 'wet 4fa8c8', { bevel: 0 })
  // Shells and starfish that were pressed into the walls.
  for (const [x, z, t, c] of [[-4.6, -8.8, 180, 'f3a0a8'], [4.6, -8.8, 180, 'f3a0a8'], [-2.6, -8.8, 180, 'f6d0a0'], [2.6, -8.8, 180, 'f6d0a0']]) inside.within(x, 1.3, z, t, k => { for (let i = -2; i < 3; i++) k.within(0, -0.2, 0, 0, k => k.board([[-0.05, 0], [0.05, 0], [0.12, 0.5], [-0.12, 0.5]], 0, 0.07, c), { roll: i * 24 }) })
  inside.dog(1.2, 0.1, 150, { name: 'King Grain', look: tidy({ coat: 'gold', hat: 'crown', neck: 'scarf', neckColour: 'coral', brows: 'bushy', weight: 0.6 }), doing: { calm: true, nod: 1 }, lines: ['Welcome to my castle. Mind the floor. And the walls. Best not to touch the king either.', 'The tide comes twice a day. I have written to it.', 'Here is a plan of my castle. In its keep stands a plan of my castle. I have not dared to look further.', 'Do not sneeze.'] })
  // A bucket and a shovel, left by somebody larger.
  shell.within(16.5, 1.95, -6, -28, k => { k.lathe(0, 0, 0, [[0, 0], [1.6, 0], [2.15, 4.1], [2.3, 4.1], [2.3, 4.35], [2.05, 4.35], [1.5, 0.2], [0, 0.2]], 'metal d9382c', { sides: 20, tip: 96 }); for (let i = 0; i < 8; i++) { const p = t => [2.35 * cos(t * PI), 0.2 - 2.6 * sin(t * PI) * 0.3, 4 + 2.6 * sin(t * PI) * 0.6]; k.bar(p(i / 8), p((i + 1) / 8), 0.07, STEEL, 5) } })
  shell.solid(13.2, -6.4, 14.6, -2.6, 0, 3).solid(16.6, -5.6, 18, -1.8, 0, 3).solid(14.4, -7.2, 18.2, -5.9, 0, 3).solid(13.9, -6.2, 17.4, -2.6, 3.4, 4)
  heap(inside, 15.9, 0.25, -4.3, 0.9, 2); inside.ware('Trophy', 15.3, 0.12, -3.2).ware('Hat', 16.2, 0.12, -3)
  shell.within(-15, 0, -5, 35, k => { k.bar([0, 1.6, 0], [0, 6.6, 0], 0.24, 'metal 3f8fd0', 9).box(0, 6.4, 0, 1.6, 0.5, 0.5, 'metal 3f8fd0', { bevel: 0.15 }).board([[-1.1, -0.6], [1.1, -0.6], [1.25, 1.6], [0.6, 2.3], [-0.6, 2.3], [-1.25, 1.6]], -0.1, 0.1, 'metal 3f8fd0') }, { tip: 14 }).solid(-16, -5.6, -14, -4.2, 0, 2.2).ball(-15, 0, -4.6, 1.9, DRY, { sides: 10, tall: 0.32 })
  inside.ware(PARACHUTE, -7.7, 4.36, -7.8).ware(BINOCULARS, 7.9, 4.25, -7.8)
  arms(inside, CASTLE, 4.6, -14, [['PYRAMIDS', 60, 640], ['OASIS', -120, 520], ['VILLAGE', 0, 100]])
  blind.box(0, 0, -1.55, 1.4, 1.9, 0.04, '6a4c30', { bevel: 0 })
}

// ---- The Very Small Village --------------------------------------------------------------
function crumbs(shell, inside) {
  inside.indoor = 0
  // A magnifying glass, planted in the ground: from afar one sees that, and not the village.
  shell.within(-6.6, 0, -4.4, 32, k => {
    k.bar([0, -0.5, 0], [0, 2.6, 0], 0.26, 'planks 7a3f2c', 9).drum(0, 2.5, 0, 0.32, 0.3, 'metal f2bc3c', { sides: 10 }).lathe(0, 4.9, 0, [[2.05, -0.16], [2.4, -0.16], [2.4, 0.16], [2.05, 0.16], [2.05, -0.16]], 'metal f2bc3c', { sides: 26, tip: 90 })
  }, { roll: 8 }).solid(-6.95, -4.75, -6.25, -4.05, 0, 2.7)
  inside.within(-6.6, 0, -4.4, 32, k => { for (const [a, b, l] of [[-0.9, 5.6, 0.9], [-0.5, 5.4, 1.3]]) k.box(a, b, 0, 0.07, l, 0.03, 'glow ffffff', { roll: -38, bevel: 0 }) }, { roll: 8 })
  // Streets like ribbons.
  const way = (x, z, w, d) => inside.box(x, 0, z, w, 0.02, d, 'slabs c9bba4', { bevel: 0 })
  way(0, 0, 10, 0.36); way(-1.6, 0, 0.3, 7.4); way(2.2, -0.4, 0.3, 6.6); inside.drum(0.2, 0, 0, 0.75, 0.025, 'slabs d8ccb8', { sides: 16 })
  const W = ['f3dfc0', 'f0c8b0', 'c8dce4', 'e8e0a8', 'd8c8e4'], R = ['tiles c8503f', 'tiles 5a7fa8', 'tiles 7a5a8a', 'tiles 4f8a5f']
  const house = (x, z, t, i, h = 0.36) => shell.within(x, 0, z, t, k => {
    const w = 0.66 + 0.08 * (i % 3), d = 0.56
    k.box(0, 0, 0, w, h, d, W[i % 5], { bevel: 0, solid: true }).within(0, 0, 0, 0, k => k.board([[-w / 2 - 0.06, h], [w / 2 + 0.06, h], [0, h + 0.3]], -d / 2 - 0.06, d / 2 + 0.06, R[i % 4]))
    inside.within(0, 0, 0, 0, q => q)
    k.box(-0.12, 0, d / 2, 0.12, 0.2, 0.012, '6a4430', { bevel: 0 }).box(0.15, 0.13, d / 2, 0.13, 0.12, 0.012, 'glow ffe0a0', { bevel: 0 }).box(w * 0.3, h + 0.1, -0.1, 0.08, 0.26, 0.08, 'b5674a', { bevel: 0 })
  })
  const at = [[-3.4, -0.75, 0], [-4.4, -0.75, 0], [-0.7, -1.3, 0], [0.7, -1.3, 0], [3.4, -0.75, 0], [4.4, -0.8, 0], [-4.2, 0.8, 180], [-3.1, 0.8, 180], [1.1, 1.1, 180], [3.2, 0.8, 180], [4.3, 0.8, 180], [-2.3, -2.2, 90], [-2.3, -3.2, 90], [-0.9, 2.4, -90], [-2.3, 2.6, 90], [1.5, -2.7, 90], [2.9, -2.4, -90], [2.9, 2.2, -90]]
  at.forEach(([x, z, t], i) => house(x, z, t, i, i % 4 === 1 ? 0.5 : 0.36))
  // The town hall, in its whole height of a chair, with a clock that is a coin.
  shell.within(-0.4, 0, 1.35, 180, k => k.box(0, 0, 0, 0.5, 0.8, 0.5, 'e8dcc8', { bevel: 0, solid: true }).lathe(0, 0.8, 0, [[0.4, 0], [0, 0.5]], 'tiles 5a7fa8', { sides: 4, turn: 45 }).drum(0, 0.62, 0.25, 0.13, 0.02, 'metal f2bc3c', { tip: 90, sides: 14 }))
  inside.ball(0.2, 0.12, 0, 0.13, 'wet 8ac8e0', { sides: 10, tall: 0.6 }).drum(0.2, 0, 0, 0.24, 0.1, 'a8a2a8', { sides: 12 })
  for (const [x, z] of [[-4.8, 0.28], [-2.6, 0.28], [1.2, 0.28], [3.6, 0.28], [4.8, 0.28], [-1.3, -2.8], [-1.3, 3.2], [2.5, 3], [2.5, -3.2]]) inside.bar([x, 0, z], [x, 0.3, z], 0.014, INK, 5).ball(x, 0.33, z, 0.045, 'glow ffe6a0', { sides: 7 })
  for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 5.4 + 0.7 * sin(i * 3); inside.lathe(r * sin(a), 0, r * 0.8 * cos(a), [[0.13, 0.05], [0, 0.42]], LEAF, { sides: 6 }) }
  // A railway round it all, and a train that a Dog could lose in a pocket.
  for (let i = 0; i < 30; i++) { const a = i / 30 * 2 * PI; inside.box(6.7 * sin(a), 0, 5.5 * cos(a), 0.09, 0.02, 0.34, 'grain 6a4a34', { turn: Math.atan2(6.7 * cos(a), -5.5 * sin(a)) * 180 / PI - 90, bevel: 0 }) }
  for (const s of [0.965, 1.035]) for (let i = 0; i < 24; i++) { const p = t => [6.7 * s * sin(t / 12 * PI), 0.035, 5.5 * s * cos(t / 12 * PI)]; inside.bar(p(i), p(i + 1), 0.013, STEEL, 4) }
  for (let i = 0; i < 4; i++) { const a = 0.5 - i * 0.075; inside.within(6.7 * sin(a), 0.05, 5.5 * cos(a), 90 + a * 180 / PI, k => { k.box(0, 0.02, 0, 0.18, 0.2, 0.38, i ? ['3f7fbf', 'f2bc3c', '4f9a57'][i - 1] : 'd9382c', { bevel: 0.02 }); if (!i) k.drum(0, 0.2, 0.1, 0.035, 0.1, INK, { sides: 7 }).box(0, 0.2, -0.1, 0.19, 0.1, 0.16, 'd9382c') }) }
  inside.sign(1.2, 1.02, 7.6, 2.3, 0.66, 'VERY SMALL VILLAGE\npopulation 212\nplease count your paws', { paper: '#fff4dc', ink: '#3a2a40' }).box(1.2, 0.68, 7.57, 2.4, 0.7, 0.05, OAK).box(0.3, 0, 7.55, 0.08, 1.3, 0.08, OAK).box(2.1, 0, 7.55, 0.08, 1.3, 0.08, OAK)
  inside.dog(-1.8, 7.4, 20, { name: 'Mayor Crumb', look: tidy({ coat: 'cream', hat: 'cap', hatColour: 'rose', neck: 'tag', glasses: 'round', top: 'vest', topColour: 'plum', weight: 0.4 }), doing: { calm: true, loop: 'talk' }, lines: ['Careful. Population 212. It was 214 before the tourists.', 'They think you are the weather.', 'I was elected because I stood very still.', 'Our train is on time. It is the only one in the world. It is eleven centimetres late.'] })
  inside.ware('Globe', -6.1, 0.03, -2.6).ware('Cookie', 5.2, 0.05, 4.2, { size: 2 }).ware('Pencil', 5.8, 0.06, -4.6, { tip: 90, turn: 30, size: 3 })
  arms(inside, CRUMBS, 4.4, 8.6, [['BARKWOOD', 330, -690], ['LAKE', 440, -892]])
}

// ---- The Post Office at the End ----------------------------------------------------------
const END = ISLANDS[8]
function office(shell, inside, blind) {
  inside.indoor = 0
  cottage([shell, inside, blind], -3, 0.12, -1.5, 0, { w: 6.4, d: 5, high: 2.5, deep: 0.8, skin: 'logs', out: 'grain b5503f', base: 'blocks 8e8a94 .55 .3', inner: 'planks d8b088', trim: 'f4ead8', floor: 'planks 8a5e3a', ceiling: 'planks b98a5c', front: [door(-1.4, 1.4, 1.8, { leaf: 'planks 3f6a8a' }), pane(1.3, 1.6)], left: [pane(0, 1.2)], right: [pane(0, 1.2)], roof: { colour: 'tiles 4f6a8a', trim: 'f4ead8', rise: 1.9, over: 0.5, across: true },
    fit(k) {
      k.indoor = 0.45
      counter(k, 0.7, -2.9, 0, { w: 3.6, d: 0.6, h: 0.54, colour: 'planks 3f6a8a' })
      shelf(k, 1.5, -4.72, 0, { w: 2.6, h: 1.7, of: ['boxes', 'books', 'boxes'], rows: 4 }); shelf(k, -1.8, -4.72, 0, { w: 1.6, h: 1.7, of: ['boxes', 'books'], rows: 4 })
      for (let i = 0; i < 12; i++) k.ware('Letter', -2.6 + 0.09 * (i % 4), 0.02 + 0.012 * i, -3.4 + 0.07 * (i % 5), { tip: 90, turn: i * 37 })
      for (const [x, n] of [[-0.6, 'Letter'], [-0.25, 'Letter'], [1.9, 'Packet']]) k.ware(n, x, 0.54, -2.85, { tip: n === 'Letter' ? 90 : 0, turn: x * 70 }); k.ware('Pencil', 0.3, 0.55, -2.7, { tip: 90, turn: 40 })
      picture(k, 0.9, 2.02, -4.74, 1.6, 0.4, 'TO: SOMEBODY', { paper: '#fff4dc' }); pendant(k, 0.4, -2.2, { from: 2.42 }); rug(k, -1.3, -1.4, 1.6, 1.2, 'cloth c8504a')
      picture(k, -0.45, 1.3, -4.74, 0.7, 0.55, 'far', { draw: 'map' })
      k.dog(0.7, -3.75, 0, { name: 'Stamp', look: tidy({ coat: 'silver', hat: 'cap', hatColour: 'sky', top: 'vest', topColour: 'sky', glasses: 'round', beard: 'moustache', hairColour: 'ash' }), doing: { loop: 'talk', nod: 1 }, lines: ['Every letter that nobody knew where to send comes here. I read them all. Somebody should.', 'This one says "come home, the soup is warm". No address. So I am telling everybody.', 'The world ends behind the bench. Then it starts again. Sail north and you come out in the south.', 'You are the first today. There was one yesterday, too. It was me.'] })
    } })
  shell.box(-4.4, 0, -1.2, 1.7, 0.1, 0.8, 'slabs a8a2a8', { solid: true }).sign(-1.7, 2.62, -1.3, 2.6, 0.4, 'POST OFFICE AT THE END', { paper: '#fff4dc', ink: '#8a2f2a' })
  // The mailbox: every letter fits.
  const M = 'metal d9382c'
  shell.box(6.4, 0, -2.4, 0.9, 1.2, 0.9, 'grain 7a5638', { bevel: 0.03, solid: true }).box(6.4, 1.2, -2.4, 2.8, 3.2, 3.8, M, { bevel: 0.08 }).lathe(6.4, 4.38, -4.28, [[0, 0], [1.4, 0], [1.4, 3.76], [0, 3.76]], M, { tip: 90, sides: 22 }).solid(5, -4.3, 7.8, -0.5, 1.2, 4.4)
  shell.roof(-4.3, -0.5, 4.3, [[5, 4.4], [5.4, 5.35], [6.4, 5.78], [7.4, 5.35], [7.8, 4.4]])
  shell.box(6.4, 3.9, -0.5, 1.8, 0.2, 0.04, INK, { bevel: 0 }).box(6.4, 3.66, -0.42, 2.1, 0.14, 0.2, 'metal f2bc3c').sign(6.4, 2.7, -0.475, 2.1, 1.0, 'LETTERS TO\nNOBODY', { paper: '#d9382c', ink: '#fff4dc' })
  shell.bar([7.9, 3.4, -2.6], [7.9, 6.1, -2.6], 0.07, WHITE, 6).box(7.9, 5.5, -2.15, 0.06, 0.65, 0.9, 'f2bc3c')
  shell.vine(4.86, -2.4, 0, 4.4, 6.9, [-1, 0])
  shell.ware(PARACHUTE, 6.4, 5.92, -3.4).ware(BINOCULARS, 6.4, 5.83, -1.4)
  // The end of the world has a bench and a sign.
  bench(inside, 0, -10.6, 180); inside.box(1.9, 0, -10.8, 0.09, 1.7, 0.09, OAK).box(1.9, 1.14, -10.84, 1.4, 0.5, 0.05, OAK); for (const t of [0, 180]) inside.within(1.9, 1.39, -10.84, t, k => k.sign(0, 0, 0.03, 1.3, 0.42, 'NOTHING\n0 m', { paper: '#7a4a2c', ink: '#ffe9b8' }))
  inside.box(-1.5, 0, -10.8, 0.6, 0.4, 0.6, 'planks 9a6a42', { solid: true }).ware('Letter', -1.5, 0.41, -10.8, { tip: 90, turn: 12, hue: 'ffe08a' }).sign(-1.5, 0.22, -11.105, 0.5, 0.2, 'x').ware('Mug', -1.32, 0.4, -10.65)
  arms(inside, END, 1.2, 1.6, [['HOWLHORN', -330, -690], ['BARKWOOD', 330, -690], ['VILLAGE', 0, 100]])
}

// ---- The Top of the Top ------------------------------------------------------------------
function top(shell, inside) {
  inside.indoor = 0
  shell.bar([0, 0, -2.6], [0, 8, -2.6], 0.09, WHITE, 8).ball(0, 8.05, -2.6, 0.2, 'metal f2bc3c', { sides: 9 }).solid(-0.1, -2.7, 0.1, -2.5, 0, 8).board([[0.1, 6.2], [3.2, 6.5], [3.2, 7.5], [0.1, 7.8]], -2.63, -2.57, 'cloth d9483f')
  for (const s of [0, 1]) shell.within(1.65, 7, -2.6, s * 180, k => bone(k, 0, 0, 0.06, 1.1, WHITE))
  // A ladder on the highest place there is, for those who are not satisfied.
  shell.within(3.4, 0, 1.6, 0, k => {
    for (const s of [-1, 1]) for (const t of [-1, 1]) k.bar([s * 0.5, 0, t * 0.85], [s * 0.36, 2.0, t * 0.16], 0.05, 'grain d8a860', 5)
    for (let i = 1; i < 5; i++) k.box(0, i * 0.4, -0.85 + i * 0.13, 0.95 - i * 0.04, 0.05, 0.16, 'planks d8a860', { bevel: 0 })
    k.box(0, 2, 0, 0.95, 0.07, 0.55, 'planks d8a860').solid(-0.48, -0.95, 0.48, -0.1, 0, 0.9).solid(-0.48, -0.5, 0.48, 0.3, 0, 2.07)
    k.within(0, 1.35, 0.42, 0, k => k.sign(0, 0, 0, 1.0, 0.34, 'THE TOP OF THE\nTOP OF THE TOP', { paper: '#fff4dc' }), { tip: -19 })
  })
  bench(inside, -1.2, -5, 180); inside.box(2.2, 0, -5.2, 0.5, 0.4, 0.5, 'planks 9a6a42', { solid: true }).ware(BINOCULARS, 2.2, 0.45, -5.2).ware('Teapot', 3, 0, -5, { hue: '3f7fbf' }).ware('Mug', 3.2, 0.03, -4.7)
  for (const x of [-0.8, 0.2, 1.2]) shell.ware(PARACHUTE, x, 0.14, 4.4)
  trampoline(shell, -2.9, 0, 3.2, 2.2, 2.2, 15, 0.3)
  shell.ball(5.4, 0, -1.8, 1.0, 'eef4fb', { sides: 9, tall: 0.7 }).ball(5.4, 1.0, -1.8, 0.62, 'eef4fb', { sides: 9 }).solid(4.7, -2.5, 6.1, -1.1, 0, 1.5); inside.ball(5.0, 1.12, -1.36, 0.08, INK, { sides: 6 }).ball(5.35, 1.15, -1.2, 0.08, INK, { sides: 6 }).lathe(5.25, 0.95, -1.2, [[0.08, 0], [0, 0.4]], 'e0803a', { sides: 7, tip: 90 }).ware('Hat', 5.4, 1.55, -1.8, { hue: '3a3548' })
  inside.box(0.9, 0, 0.4, 0.08, 1.2, 0.08, OAK).box(0.9, 0.86, 0.44, 1.9, 0.44, 0.05, OAK).sign(0.9, 1.08, 0.475, 1.8, 0.38, `TOP OF THE TOP  ${SUMMIT[2]} m\n(${SUMMIT[2] + 2} with the ladder)`, { paper: '#7a4a2c', ink: '#ffe9b8' })
  inside.dog(-1.5, 0.6, -70, { name: 'Summit', look: tidy({ coat: 'ginger', hat: 'beanie', hatColour: 'sky', neck: 'scarf', neckColour: 'coral', beard: 'beard', hairColour: 'ash', top: 'hoodie', topColour: 'coral' }), doing: { wave: 1 }, lines: ['I came up for the view. It came up with me.', 'It is one and three quarter times round the mountain. I counted the quarter twice.', 'Look down. Four toes, one pad. You have been walking on a paw this whole time.', 'The quickest way down is a parachute. The second quickest is not.'] })
}

// ---- The Night Tree ----------------------------------------------------------------------
// On the island in the lake it is always a quarter past midnight.
function night(shell, inside) {
  inside.indoor = 0
  const NAVY = 'grain 3a4270', L = ['leaf 34468c', 'leaf 2c3a78', 'leaf 45559e']
  shell.lathe(0, -0.4, 0, [[2.1, 0], [1.25, 0.8], [0.95, 3], [0.85, 9], [1.2, 12.5]], NAVY, { sides: 11 }).solid(-0.85, -0.85, 0.85, 0.85, -0.4, 12)
  for (let i = 0; i < 6; i++) { const a = i * 1.05; shell.bar([0.7 * sin(a), 0.7, 0.7 * cos(a)], [2.5 * sin(a), -0.1, 2.5 * cos(a)], 0.24, NAVY, 6).bar([0.8 * sin(a + 0.5), 10.6, 0.8 * cos(a + 0.5)], [3.9 * sin(a + 0.5), 13.4, 3.9 * cos(a + 0.5)], 0.24, NAVY, 6) }
  for (const [x, y, z, r, i] of [[0, 16.2, 0, 4.2, 0], [4.4, 14.4, 1, 2.9, 1], [-4.2, 14.6, 1.6, 3, 2], [0.8, 14.2, 4.5, 2.7, 1], [-1.2, 14.5, -4.4, 3, 0], [3.2, 15, -3.2, 2.5, 2]]) shell.ball(x, y, z, r, L[i], { sides: 11, tall: 0.72 })
  // Its fruit are lamps, and in its top the moon sits out the day.
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 2.2 + 3.6 * sqrt(i / 13), x = r * sin(a), z = r * cos(a), y = 11.1 + 0.6 * (i % 3); inside.bar([x, y, z], [x, 13.6, z], 0.02, INK, 4); shell.ball(x, y - 0.18, z, 0.22, ['glow 8fe0ff', 'glow ffe08a', 'glow d6a8ff'][i % 3], { sides: 7 }) }
  shell.ball(-1.6, 19.7, 0.6, 1.5, 'glow fff4c8', { sides: 18 }); for (const [x, y, z, r] of [[-1.9, 20.2, 1.95, 0.24], [-1.1, 19.5, 2, 0.16], [-2.3, 19.3, 1.8, 0.2]]) shell.ball(x, y, z, r, 'glow e8d49a', { sides: 8, flat: 0.4 })
  // Up around the trunk.
  for (let i = 0; i < 10; i++) { const a = i * 0.72; mushroom(shell, 4.3 * sin(a), 0, 4.3 * cos(a), 0.95, 0.35 + i * 0.86, [BLUE, PINK, BLUE, GOLDEN][i % 4], i) }
  shell.box(0, 9.3, 0, 5.6, 0.16, 5.6, 'planks 5a5488', { bevel: 0.03 })
  for (const [a, b, c, d] of [[-2.8, 0.85, 2.8, 2.8], [-2.8, -2.8, 2.8, -0.85], [-2.8, -0.85, -0.85, 0.85], [0.85, -0.85, 2.8, 0.85]]) shell.solid(a, b, c, d, 9.3, 9.46)
  // A hammock, a clock that has stopped, and supper for whoever is awake.
  inside.bar([-2.5, 9.46, -2.5], [-2.5, 10.9, -2.5], 0.07, NAVY, 6).bar([2.5, 9.46, -2.5], [2.5, 10.9, -2.5], 0.07, NAVY, 6)
  for (let i = 0; i < 8; i++) { const p = t => [-2.4 + 4.8 * t, 10.6 - 2.6 * t * (1 - t), -2.5], [ax, ay] = p(i / 8), [bx, by] = p((i + 1) / 8); inside.face([ax, ay, -2.15], [bx, by, -2.15], [bx, by + 0.12, -2.8], [ax, ay + 0.12, -2.8], ['cloth d9708f', 'cloth f4e6d0'][i % 2]).face([ax, ay + 0.12, -2.8], [bx, by + 0.12, -2.8], [bx, by, -2.15], [ax, ay, -2.15], ['cloth d9708f', 'cloth f4e6d0'][i % 2]) }
  inside.seat(0, 10, -2.42, 0)
  inside.within(0, 2.1, 0.98, 0, k => k.drum(0, 0, -0.06, 0.52, 0.12, 'metal f2bc3c', { tip: 90, sides: 20 }).sign(0, 0, 0.075, 0.76, 0.42, '00:15', { paper: '#1c1a3a', ink: '#9fe0ff', glow: true }))
  inside.ware('Candle', 1.9, 9.46, 1.9).ware('Teapot', 1.4, 9.46, 2.2, { hue: '8a5fb0' }).ware('Mug', 1.75, 9.46, 2.35).ware('Cookie', 2.2, 9.46, 1.6).ware(BINOCULARS, -2.3, 9.5, 2.3).ware(PARACHUTE, -1.7, 9.6, 2.3)
  inside.dog(2.2, 0.3, 90, { name: 'Luna', look: tidy({ coat: 'blue', hat: 'beanie', hatColour: 'navy', neck: 'scarf', neckColour: 'sky', eyes: 'sleepy', cheeks: 'freckles' }), doing: { calm: true, nod: 1 }, lines: ['Under this tree it is always a quarter past midnight. It saves going to bed.', 'By day the moon sits up there. Somebody has to put it somewhere.', 'I water the lamps on Mondays.', 'If you hear a clock strike, that is only the clock. It is wrong.'] }, 9.46)
  // Leaves lie on the lake, one jump apart.
  for (let i = 0; i < 12; i++) { const z = 21 + i * 3.1, x = 1.4 * sin(i * 1.3); shell.within(x, -3.4, z, i * 70, k => k.lathe(0, 0.02, 0, [[0, 0], [1.25, 0], [1.4, 0.2], [1.25, 0.16], [0, 0.14]], ['leaf 4f9a5f', 'leaf 5fa86a'][i % 2], { sides: 11 })).solid(x - 1.15, z - 1.15, x + 1.15, z + 1.15, -3.6, -3.24); if (i % 4 === 2) shell.ball(x + 0.8, -3.1, z + 0.5, 0.28, 'f7a8c4', { sides: 7, tall: 0.8 }) }
  arms(inside, ISLE, 5.6, 9, [['VERY SMALL', ...CRUMBS], ['BARKWOOD', 330, -690]])
}

// ---- The Mirror Swamp --------------------------------------------------------------------
// Whatever stands there stands there twice. The second time nobody looked which way up.
function cabin(k) {
  k.box(0, 0, 0, 4.2, 0.16, 3.6, 'planks 6a4a34', { bevel: 0 }).box(0, 0.16, -1.7, 4, 2.2, 0.14, 'planks a8794c', { bevel: 0 })
  for (const s of [-1, 1]) k.box(s * 1.93, 0.16, 0, 0.14, 2.2, 3.4, 'planks a8794c', { bevel: 0 }).within(s * 1.93, 0, 0, 90, k => k.board([[-1.7, 2.36], [1.7, 2.36], [0, 3.5]], -0.07, 0.07, 'planks a8794c')).face(...(s > 0 ? [[-2.25, 2.2, 2.1], [2.25, 2.2, 2.1], [2.25, 3.62, 0], [-2.25, 3.62, 0]] : [[2.25, 2.2, -2.1], [-2.25, 2.2, -2.1], [-2.25, 3.62, 0], [2.25, 3.62, 0]]), 'tiles 5f8a5a').face(...(s > 0 ? [[-2.25, 3.52, 0], [2.25, 3.52, 0], [2.25, 2.1, 2.1], [-2.25, 2.1, 2.1]] : [[2.25, 3.52, 0], [-2.25, 3.52, 0], [-2.25, 2.1, -2.1], [2.25, 2.1, -2.1]]), 'planks 6a4a34')
  k.box(-1.35, 0.16, 1.7, 1.3, 2.2, 0.14, 'planks a8794c', { bevel: 0 }).box(1.35, 0.16, 1.7, 1.3, 2.2, 0.14, 'planks a8794c', { bevel: 0 }).box(0, 2, 1.7, 1.4, 0.36, 0.14, 'planks a8794c', { bevel: 0 })
  k.box(1.35, 1, 1.78, 0.7, 0.7, 0.04, 'glow ffe0a0', { bevel: 0 }).box(1.35, 1.32, 1.81, 0.7, 0.06, 0.04, WHITE, { bevel: 0 }).box(1.35, 1, 1.81, 0.06, 0.7, 0.04, WHITE, { bevel: 0 }).box(-1.2, 2.6, -0.9, 0.5, 1.5, 0.5, 'brick b5674a', { bevel: 0 })
}
function parlour(k) {
  k.box(0.9, 0.16, -0.9, 1.2, 0.46, 0.8, 'planks c89a64', { bevel: 0.02 }).drum(-1.1, 0.16, -0.8, 0.36, 0.34, 'cloth c8504a', { sides: 12 }).drum(0, 0.16, 0.5, 0.9, 0.02, 'cloth 4f8a8a', { sides: 16, bevel: 0 })
  k.sign(-0.2, 1.5, -1.62, 0.9, 0.6, 'HOME', { paper: '#fff4dc' }).bar([0, 3.3, 0], [0, 2.4, 0], 0.02, INK, 4).ball(0, 2.3, 0, 0.16, 'glow ffe0a0', { sides: 8 })
}
const UP = 3.62
function mirror(shell, inside) {
  inside.indoor = 0
  shell.within(-4.6, 0, -3, 0, cabin).within(4.6, UP, -3, 0, cabin, { roll: 180 })
  inside.within(-4.6, 0, -3, 0, parlour).within(4.6, UP, -3, 0, parlour, { roll: 180 })
  for (const [x, low] of [[-4.6, 0], [4.6, UP - 2.36]]) { shell.solid(x - 2, -4.8, x + 2, -4.6, low, low + 2.36).solid(x - 2.02, -4.8, x - 1.85, -1.2, low, low + 2.36).solid(x + 1.85, -4.8, x + 2.02, -1.2, low, low + 2.36); for (const s of [-1, 1]) shell.solid(x + s * 1.35 - 0.65, -1.38, x + s * 1.35 + 0.65, -1.22, low, low + 2.36) }
  shell.solid(-6.7, -4.8, -2.5, -1.2, 0, 0.16).solid(-6.85, -5.1, -2.35, -0.9, 2.6, 3.4).solid(2.5, -4.8, 6.7, -1.2, UP - 0.16, UP).solid(2.5, -3.6, 6.7, -2.4, 0, 0.9)
  // A tree each. One of them did not listen.
  const tree = k => { k.lathe(0, 0, 0, [[0.5, 0], [0.3, 0.7], [0.26, 3.6]], 'grain 6f5844', { sides: 8 }).ball(0, 4.6, 0, 1.7, 'leaf 5f8f4a', { sides: 10, tall: 0.8 }).ball(1, 4, 0.4, 1, 'leaf 6f9f52', { sides: 9 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.bar([0.35 * sin(a), 0.3, 0.35 * cos(a)], [1.3 * sin(a), -0.35 - 0.2 * (i % 2), 1.3 * cos(a)], 0.1, 'grain 6f5844', 5) } }
  shell.within(-8.6, 0.1, 1.6, 0, tree).solid(-8.9, 1.3, -8.3, 1.9, 0, 4).within(8.6, 5.6, 1.6, 0, tree, { roll: 180 }).solid(7.6, 0.6, 9.6, 2.6, 0, 1.9).solid(8.3, 1.3, 8.9, 1.9, 1.9, 5.6)
  // Right between the two lies the mirror.
  inside.lathe(0, 0, 0.6, [[0, 0.02], [1.5, 0.02], [1.7, 0]], 'wet 9fc4d0', { sides: 18, flat: 2.2 })
  inside.box(-1.9, 0, 4.4, 0.09, 1.3, 0.09, OAK).box(-1.9, 0.86, 4.44, 1.3, 0.46, 0.05, OAK).sign(-1.9, 1.09, 4.48, 1.2, 0.4, 'LOOK DOWN', { paper: '#7a4a2c', ink: '#ffe9b8' })
  inside.box(1.9, 0, 4.4, 0.09, 1.3, 0.09, OAK).box(1.9, 0.86, 4.44, 1.3, 0.46, 0.05, OAK).within(1.9, 1.09, 4.48, 0, k => k.sign(0, 0, 0, 1.2, 0.4, 'LOOK UP', { paper: '#7a4a2c', ink: '#ffe9b8' }), { roll: 180 })
  trampoline(shell, 1.1, 0, -2.6, 1.8, 1.8, 10.6, 0.3)
  const look = { hat: 'straw', neck: 'bandana', top: 'stripes', eyes: 'round' }
  inside.dog(-2.6, 1.3, 20, { name: 'Echo', look: tidy({ ...look, coat: 'mint', topColour: 'leaf', neckColour: 'coral' }), doing: { wave: 1 }, lines: ['Hello?', 'That one over there says everything after me. And backwards.', 'We built both houses from the same plan. One of us held it the wrong way round.', 'It was not me.'] })
  inside.dog(3.6, -3.2, -20, { name: 'Ohce', look: tidy({ ...look, coat: 'pink', topColour: 'rose', neckColour: 'sky' }), doing: { wave: 1 }, lines: ['?olleH', 'The one down there started it.', 'My carpet never gets dirty. My soup is another matter.', '.em ton saw tI'] }, UP)
  inside.ware('Mug', -3.6, 0.62, -3.9).ware('Teapot', -3.95, 0.62, -4, { hue: '4f8a8a' }).ware('Hat', 5.6, UP, -4.2).ware('Mug', 6.2, UP, -3.9, { tip: 180 }).ware(PARACHUTE, 5.9, UP + 0.14, -1.7)
  arms(inside, MARSH, 0, 7.6, [['TEMPLE', -760, -150], ['THE GIANT', ...GIANT]])
}

// ---- Four lights ------------------------------------------------------------------------
// They stand at the very tips. Of what, one sees only from above.
const LIGHTS = [['ONE', 'd9483f', 'ffd88a', 90], ['TWO', '3f7fbf', 'bfe8ff', 0], ['THREE', 'e8a02c', 'ffe08a', 0], ['FOUR', '4f9a57', 'd8ffc0', -90]]
const lighthouse = i => (shell, inside) => {
  inside.indoor = 0
  const [name, c, glow, turn] = LIGHTS[i], [x, z, , , , top] = CLAWS[i], wide = y => 2.5 - y * 0.075
  for (let n = 0; n < 5; n++) shell.lathe(0, n * 2.2 - (n ? 0 : 0.6), 0, [[wide(n * 2.2) + (n ? 0 : 0.3), 0], [wide(n * 2.2 + 2.2), n ? 2.2 : 2.8]], n % 2 ? 'plaster fbf6ea' : `plaster ${c}`, { sides: 16 })
  shell.solid(-1.9, -1.9, 1.9, 1.9, -0.6, 10.9).drum(0, 10.9, 0, 3, 0.2, 'fbf6ea', { sides: 16 }).solid(-2.5, -2.5, 2.5, 2.5, 10.9, 11.1)
  shell.drum(0, 11.1, 0, 1.15, 0.5, c, { sides: 12 }).drum(0, 11.6, 0, 1.05, 1.5, 'glass cfe8f0', { sides: 12 }).ball(0, 12.3, 0, 0.62, `glow ${glow}`, { sides: 12 }).lathe(0, 13.1, 0, [[1.45, 0], [0, 1.3]], c, { sides: 12 }).ball(0, 14.5, 0, 0.18, 'metal f2bc3c', { sides: 8 }).solid(-0.9, -0.9, 0.9, 0.9, 11.1, 13.6)
  ring(12, 2.8, (x, z) => { inside.bar([x, 11.1, z], [x, 11.75, z], 0.035, WHITE, 5) }); inside.lathe(0, 11.75, 0, [[2.76, 0], [2.84, 0], [2.84, 0.07], [2.76, 0.07], [2.76, 0]], WHITE, { sides: 20 })
  shell.vine(3.02, 0, 0, 11.1, 13.4, [1, 0]).bar([1.2, 13.4, 0], [3.2, 13.4, 0], 0.08, OAK, 5)
  // The rock is too steep to walk up: a jetty goes out into the air, and a rope hangs from its end.
  const foot = hill(x + 36.2 * sin(turn * PI / 180), z + 36.2 * cos(turn * PI / 180)) - top
  shell.within(0, 0, 0, turn, k => {
    k.box(0, -0.2, 8, 1.7, 0.36, 3, 'planks a8794c', { bevel: 0, solid: true }).box(0, 0.08, 22.2, 1.7, 0.24, 27, 'planks a8794c', { bevel: 0, solid: true })
    for (const s of [-1, 1]) k.bar([s * 0.7, 0.1, 29], [s * 0.4, -9.5, 15.5], 0.13, OAK, 6).bar([s * 0.8, 0.3, 35.5], [s * 0.8, 3, 35.5], 0.08, OAK, 6)
    k.bar([-0.8, 3, 35.5], [0.8, 3, 35.5], 0.08, OAK, 6).bar([0, 3, 35.5], [0, 3, 36.4], 0.07, OAK, 5).vine(0, 36.2, foot, 0.32, 3, [0, 1])
  })
  inside.within(0, 0, 0, turn, k => {
    for (const s of [-1, 1]) { for (let z = 12; z < 35; z += 5.5) k.box(s * 0.8, 0.3, z, 0.07, 0.75, 0.07, OAK, { bevel: 0 }); k.bar([s * 0.8, 0.98, 12], [s * 0.8, 0.98, 35.5], 0.025, 'f4e6d0', 4) }
    k.within(0, 2.6, 35.42, 180, k => k.sign(0, 0, 0, 1.4, 0.4, 'JUMPING ALLOWED', { paper: '#fff4dc', ink: '#3a3050' }))
  })
  // A door for the look of it, round windows, and its name.
  inside.box(0, 0, 2.48, 1, 1.8, 0.6, 'planks 5a4634', { bevel: 0.04 }).ball(0.34, 0.9, 2.8, 0.06, 'metal f2bc3c', { sides: 7 })
  for (const y of [4.9, 8.4]) inside.drum(0, y, wide(y) - 0.16, 0.38, 0.2, 'metal f2bc3c', { tip: 90, sides: 14 }).drum(0, y, wide(y) - 0.12, 0.28, 0.2, 'glow ffe6a8', { tip: 90, sides: 12 })
  inside.sign(0, 2.25, wide(2.25) + 0.05, 1.7, 0.4, `LIGHT ${name}`, { paper: '#fff4dc', ink: '#3a3050' })
  inside.box(-2.2, 0, 4.2, 0.5, 0.5, 0.4, 'planks 9a6a42', { solid: true }).ware('Book', -2.2, 0.5, 4.2, { tip: 90, turn: 15 }).ware('Pencil', -2.05, 0.56, 4.3, { tip: 90, turn: 60 }).sign(-2.2, 0.28, 4.41, 0.46, 0.2, ['GUESTS: 0', 'GUESTS: 1', 'GUESTS: a gull', 'GUESTS: you'][i])
  bench(inside, 2.4, 4.3, 0)
  inside.ware(PARACHUTE, 0, 11.24, 1.9).ware(BINOCULARS, 1.3, 11.14, 1.6)
  if (i === 0) inside.dog(0.2, 4.4, 0, { name: 'Beam', look: tidy({ coat: 'silver', hat: 'cap', hatColour: 'navy', top: 'stripes', topColour: 'navy', beard: 'beard', hairColour: 'ash', brows: 'bushy' }), doing: { loop: 'look', calm: true }, lines: ['Four lights, one at each tip. Of what? One cannot tell from down here.', 'I look after all four. I row. It takes me a week, and then the first one has gone out.', 'Take the rope to the top, and the parachute down. The stairs are only painted on.', 'If a light winks at you, wink back. It is polite.'] })
}

export const plan = (name, site, build, more) => ({ name, site, build, wide: site[2], rooms: [], lamps: [], ...more })
export const PLACES = [
  plan('sleeping giant', GIANT, giant), plan('lost bus', BUS, bus), plan('barking stones', STONES, stones), plan('picnic', PICNIC, picnic), plan('drive-in', CINEMA, cinema),
  plan('sandcastle', CASTLE, sandcastle, { rooms: [[-2.5, -1, 2.5, 3.8, 0, 3.6]] }), plan('very small village', CRUMBS, crumbs),
  plan('post office at the end', [END[0], END[1], END[4], END[5]], office, { lamps: [[-2.6, 2, -3.8, 6, [1, 0.8, 0.5]]] }),
  plan('night tree', [ISLE[0], ISLE[1], 5, ISLE[3]], night, { wide: 58 }), plan('mirror swamp', MARSH, mirror, { wide: 13 }),
  ...CLAWS.map((p, i) => plan(`light ${i + 1}`, [p[0], p[1], p[4], p[5]], lighthouse(i))),
  plan('top of the top', [SUMMIT[0], SUMMIT[1], 9, SUMMIT[2]], top)
]
