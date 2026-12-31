// The last places with a soul, in the corners between all the others: see places.js for what makes
// one. Their spots are SPOTS in lands.js.
import { SPOTS } from './lands.js'
import { arms, dome, plan, spring } from './places.js'
import { heap } from './relics.js'
import { OAK, STEEL, WHITE, bench } from './furniture.js'
import { BINOCULARS, CORN, PARACHUTE, RADIO, ROPE } from '../game/kinds.js'
import { tidy } from '../character/looks.js'

const { sin, cos, PI, max, min, sqrt, abs } = Math
const INK = '2c2430', SNOW = 'f4fbff'
export const [SPRINGS, PADDLE, COURT, CONTEST, LIFT, HOWL, KITE, FIELD, WEATHER, ROPES, QUEUE] = SPOTS.slice(11)
const board = (k, x, y, z, w, h, text, more) => k.box(x, 0, z, 0.09, y + h / 2, 0.09, OAK).box(x, y - h / 2 - 0.03, z + 0.05, w + 0.1, h + 0.06, 0.05, OAK).sign(x, y, z + 0.085, w, h, text, { paper: '#fff4dc', ...more })
// A round step with a flat top, and a square one.
const step = (k, x, z, r, y, h, c, sides = 10) => k.drum(x, y - h, z, r, h, c, { sides }).solid(x - r * 0.85, z - r * 0.85, x + r * 0.85, z + r * 0.85, y - h, y)
const eyes = (k, y, z, wide, r, c = INK) => { for (const s of [-1, 1]) k.ball(s * wide, y, z, r, c, { sides: 9 }) }

// ---- The Hot Springs of the Capybark -----------------------------------------------------
// It has sat here so long that it is warm all the way through. Nobody ever saw it hurry.
function springs(shell, inside) {
  inside.indoor = 0
  const F = 'a87a52', L = 'c49a6c', R = 'rock 9a948c', W = 'wet 7fd0c8'
  shell.drum(0, 0.28, 0, 7.6, 0.1, W, { sides: 26, bevel: 0 })
  for (let i = 0; i < 22; i++) { const a = i * 2 * PI / 22 + 0.14; if (i === 0 || i === 21) continue; shell.ball(7.7 * sin(a), 0.2, 7.7 * cos(a), 0.85 + 0.25 * sin(i * 3.1), R, { sides: 8, tall: 0.75 }).solid(7.7 * sin(a) - 0.6, 7.7 * cos(a) - 0.6, 7.7 * sin(a) + 0.6, 7.7 * cos(a) + 0.6, 0, 0.7) }
  // Up to the belly in it.
  shell.ball(0, 1, -2.6, 3.2, F, { sides: 20 }).ball(0, 4.3, 0.4, 1.7, F, { sides: 18 }).ball(0, 3.85, 1.7, 1.25, L, { sides: 14, tall: 0.9 }).ball(0, 4.45, 2.72, 0.42, `wet ${INK}`, { sides: 10, tall: 0.6 }).bar([0, 4.2, 2.86], [0, 3.6, 2.86], 0.05, INK, 5)
  dome(shell, 0, 1, -2.6, 3.2); dome(shell, 0, 4.3, 0.4, 1.7); shell.solid(-1, 0.6, 1, 2.7, 2.9, 4.7)
  for (const s of [-1, 1]) {
    shell.ball(s * 1.25, 5.65, -0.1, 0.45, 'd99a86', { sides: 10 }).ball(s * 2, 0.6, 0.9, 0.8, L, { sides: 10, tall: 0.8, flat: 1.4 }).solid(s * 2 - 0.6, 0, s * 2 + 0.6, 1.8, 0, 1.2)
    for (let i = 0; i < 4; i++) { const eye = t => [s * 1.05 + 0.4 * t, 4.95 + 0.14 * t * t, 2.0 - 0.2 * abs(s * 1.05 + 0.4 * t)]; shell.bar(eye(i / 2 - 1), eye((i + 1) / 2 - 1), 0.07, INK, 5) }
  }
  // A folded towel, and on top of everything an orange. It throws, who would have thought.
  shell.box(0, 3.9, -1.35, 2.1, 0.8, 0.9, 'cloth f4f0e6', { bevel: 0.12, solid: true }).box(0, 4.1, -1.35, 2.13, 0.16, 0.93, 'cloth e8574a', { bevel: 0 })
  shell.ball(0, 6.5, 0.4, 0.8, 'f29a2e', { sides: 14, tall: 0.86 }).ball(0.12, 7.25, 0.4, 0.2, 'leaf 5f9a4f', { sides: 7, tall: 0.4 }); spring(shell, -0.6, -0.2, 0.6, 1, 5.9, 6.95, 12.5)
  for (const [x, z, y] of [[5.6, 1.4, 0.75], [5.2, -0.9, 1.4], [4.1, -2.6, 2]]) step(shell, x, z, 0.8, y, y, R, 9)
  // Two small ones, who learn it.
  for (const [x, z, t, s] of [[-4.2, -1.8, 60, 0.3], [-4.9, 0.6, 95, 0.24]]) inside.within(x, 0.3, z, t, k => { k.ball(0, 1, -2.6, 3, F, { sides: 10 }).ball(0, 3.6, 0.4, 1.7, F, { sides: 10 }).ball(0, 3.2, 1.7, 1.2, L, { sides: 9 }).ball(0, 3.7, 2.75, 0.4, INK, { sides: 7 }).ball(0, 5.7, 0.4, 0.75, 'f29a2e', { sides: 8 }); eyes(k, 4.2, 1.75, 0.9, 0.2) }, { size: s })
  for (const [x, y, z, r] of [[-2.6, 1.6, 3.6, 0.5], [3.4, 2.2, 3.2, 0.62], [-5.6, 2.6, -3.4, 0.7], [1, 3.1, 5.2, 0.45]]) inside.ball(x, y, z, r, 'glass f4fbff', { sides: 9, tall: 0.8 })
  inside.dog(-2.6, 3.8, 10, { name: 'Soak', look: tidy({ coat: 'choco', marks: 'plain', eyes: 'sleepy', hat: 'band', hatColour: 'cream', weight: 0.7 }), doing: { calm: true }, lines: ['Mmmmm.', 'I came in for five minutes. My paws have been wrinkled since autumn.', 'The big one has never said a word. It is the best talk I ever had.', 'An orange on the head is good for thinking. For not thinking it is better.'] })
  inside.within(6.3, 0, 7.4, 30, k => { for (const s of [-1, 1]) k.box(s * 0.8, 0, 0, 0.09, 1.2, 0.09, OAK); k.box(0, 1.1, 0, 1.8, 0.08, 0.08, OAK); for (const [x, c] of [[-0.45, 'f4f0e6'], [0.1, 'e8574a'], [0.55, '6fb0d8']]) k.box(x, 0.55, 0, 0.4, 0.62, 0.12, `cloth ${c}`, { bevel: 0.03 }) })
  board(inside, -2.6, 1.2, 9.2, 1.9, 0.6, 'NO HURRYING\nin the water')
  inside.ware('Orange', -1.1, 0.03, 9.6).ware('Orange', 5, 0.04, 8.4).ware('Teapot', 4.4, 0.03, 8.8).ware('Mug', 4.8, 0.03, 9.2, { hue: '7fd0c8' }).ware('Cloth', 6.2, 0.06, 8.2, { hue: 'f4f0e6' })
  arms(inside, SPRINGS, 2.6, 10.6, [['BONGO BEND', -905, 146], ['ROPES', ROPES[0], ROPES[1]], ['THE BUS', -900, 360]])
}

// ---- The Dog Paddle Club -----------------------------------------------------------------
// Everything was ready for the water. Then came the balls.
const HUES = ['e8574a', 'f2bc3c', '5f9ac8', '5fae7a', 'd9708f', 'f4f0e6']
function paddle(shell, inside) {
  inside.indoor = 0
  const T = 'tiles 7fc4d8', P = 'plaster f4f0e6', B = 'planks e8c890'
  for (const [x, z, w, d] of [[1, 4.3, 13.2, 0.6], [1, -4.3, 13.2, 0.6], [7.3, 0, 0.6, 8], [-5.3, 0, 0.6, 8]]) shell.box(x, 0, z, w, 0.95, d, P, { bevel: 0.03, solid: true }).box(x, 0.5, z, w + 0.04, 0.2, d + 0.04, T, { bevel: 0 })
  shell.box(1, 0, 0, 12, 0.5, 8, '5f9ac8', { bevel: 0 }); spring(shell, -5, -4, 7, 4, 0, 0.72, 8.5)
  for (let i = 0; i < 150; i++) { const x = -4.6 + (i % 15) * 0.8, z = -3.5 + (i / 15 | 0) * 0.78; (i % 3 ? inside : shell).ball(x + 0.2 * sin(i * 7.3), 0.52 + 0.08 * sin(i * 3.7), z + 0.18 * cos(i * 5.1), 0.42, HUES[(i * 7 + (i / 15 | 0)) % 6], { sides: 7 }) }
  // The tower: two boards, two ropes.
  for (const [x, z] of [[-9.8, -1], [-9.8, 1], [-8.1, -1], [-8.1, 1]]) shell.bar([x, 0, z], [x, 10.2, z], 0.13, 'metal e8574a', 8)
  for (const y of [2.2, 6.2]) for (const s of [-1, 1]) shell.bar([-9.8, y, s], [-8.1, y + 1.8, s], 0.06, WHITE, 5)
  shell.box(-7.9, 4.02, 0, 4.2, 0.18, 2.5, B, { bevel: 0.03, solid: true }).box(-5, 4.08, -0.2, 2.2, 0.12, 0.8, 'f4f0e6', { bevel: 0.03, solid: true })
  shell.box(-8.95, 8.02, 0, 2.1, 0.18, 2.5, B, { bevel: 0.03, solid: true }).box(-6.3, 8.08, -0.75, 3.8, 0.12, 0.8, 'f4f0e6', { bevel: 0.03, solid: true })
  shell.vine(-10.3, 0, 0, 4.2, 6.4, [-1, 0], 1.2).bar([-9.8, 6.4, -1], [-10.3, 6.4, 0], 0.05, STEEL, 5).bar([-9.8, 6.4, 1], [-10.3, 6.4, 0], 0.05, STEEL, 5)
  shell.vine(-7.55, 0.65, 4.2, 8.2, 10.2, [1, 0], 1.3).bar([-8.1, 10.2, 1], [-7.55, 10.2, 0.65], 0.05, STEEL, 5).bar([-9.8, 10.2, -1], [-8.1, 10.2, -1], 0.06, 'metal e8574a', 6).bar([-9.8, 10.2, 1], [-8.1, 10.2, 1], 0.06, 'metal e8574a', 6)
  shell.within(-9.95, 9.5, 0, -90, k => k.sign(0, 0, 0, 1.9, 0.7, 'DEEP END', { as: 'enamel', font: 'block', paper: '#e8574a', ink: '#fff4dc' }))
  // A parasol, a ring to be saved with, and the board with the news.
  for (const [x, z, c] of [[3.4, 7.2, 'e8574a'], [-1.6, 7.4, '5f9ac8']]) shell.bar([x, 0, z], [x, 2.5, z], 0.06, WHITE, 6).lathe(x, 2.1, z, [[1.7, 0], [1.1, 0.42], [0, 0.72]], `cloth ${c}`, { sides: 12 }).lathe(x, 2.04, z, [[0, 0.62], [1.05, 0.38], [1.68, 0]], 'cloth f4f0e6', { sides: 12 })
  for (const x of [3.4, -1.6]) inside.within(x, 0, 8.1, 180, k => { k.box(0, 0.24, 0, 0.8, 0.1, 1.7, 'cloth f4f0e6', { solid: true }).box(0, 0.3, -0.85, 0.8, 0.1, 0.8, 'cloth f4f0e6', { tip: -48 }).seat(0, 0.38, 0.1); for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * 0.33, 0, t * 0.7, 0.07, 0.26, 0.07, OAK) })
  inside.within(7.66, 0.75, 1.8, 90, k => { for (let i = 0; i < 10; i++) { const at = i => [0.42 * sin(i * PI / 5), 0.42 * cos(i * PI / 5), 0.05]; k.bar(at(i), at(i + 1), 0.11, i % 5 < 2 ? 'e8574a' : 'f4f0e6', 7) } })
  board(inside, 5.8, 1.2, 5.6, 2.2, 0.8, 'DOG PADDLE CLUB\nwater arrives: soon')
  inside.dog(0.8, 5.6, -10, { name: 'Splash', look: tidy({ coat: 'blue', hat: 'band', hatColour: 'coral', glasses: 'shades', bottom: 'shorts', bottomColour: 'coral' }), doing: { loop: 'talk' }, lines: ['We ordered water in spring. They sent balls. So far no complaints.', 'Lesson one: move all four paws. Lesson two: it does not matter which way.', 'From the top board you must jump. The way down is not finished.', 'Nobody has ever been wet in this club. We are very proud of it.'] })
  inside.ware('Dodgeball', -1.4, 0.18, 5.4).ware('Ball', 2.4, 0.12, 5.4, { hue: '5f9ac8' }).ware(PARACHUTE, -9.4, 8.35, -0.6).ware('Cloth', 3.4, 0.4, 8.3, { hue: 'f2bc3c' }).ware('Glass', 4.3, 0.03, 7.9)
  arms(inside, PADDLE, -4, 8.6, [['TICKETS', 262, 122], ['COURT', COURT[0], COURT[1]], ['PICNIC', 880, 175]])
}

// ---- The Court of the Squirrels ----------------------------------------------------------
// Every dog comes before it some day.
function court(shell, inside) {
  inside.indoor = 0
  const F = 'c8743a', L = 'f0d0a0', O = 'planks 7a4a30', D = 'planks 5a3424'
  // The judge, larger than remembered.
  shell.ball(0, 2.6, -4.6, 2.3, F, { sides: 18, tall: 1.25 }).ball(0, 2.7, -3.5, 1.6, L, { sides: 14, tall: 1.3 }).ball(0, 6.2, -4.2, 1.5, F, { sides: 16 }).ball(0, 5.75, -3.05, 0.8, L, { sides: 12, tall: 0.8 }).ball(0, 6.05, -2.4, 0.22, INK, { sides: 8 })
  shell.solid(-1.9, -6.4, 1.9, -2.9, 0, 5.2).solid(-1.2, -5.3, 1.2, -3.1, 5.2, 7.5)
  eyes(shell, 6.6, -2.9, 0.62, 0.24); for (const s of [-1, 1]) shell.ball(s * 0.95, 7.6, -4.5, 0.45, F, { sides: 9, tall: 1.7 }).box(s * 0.13, 5.15, -2.42, 0.22, 0.4, 0.08, WHITE).bar([s * 1.7, 4.2, -3.6], [s * 0.7, 3.3, -1.9], 0.42, F, 9).bar([s * 0.95, 7.05, -2.95], [s * 0.35, 6.9, -2.78], 0.08, INK, 5)
  for (let i = 0; i < 12; i++) { const t = i / 11, a = 0.3 + t * 3.9; shell.ball(2.3 * sin(min(1, t * 1.6) * PI / 2), 4.5 - 3.7 * cos(a) * (1 - 0.28 * t), -7.7 - 1.7 * sin(a - 0.5) * (0.6 + t), 1.05 + 0.75 * sin(t * PI), i % 3 ? F : 'd98a4c', { sides: 11 }) }
  shell.solid(-0.4, -9.6, 3.6, -6.4, 0, 8.4)
  // White curls, for the dignity.
  for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.375; shell.ball(1.35 * sin(a), 7.35 + 0.42 * cos(a), -4.1, 0.42, 'f4f0e6', { sides: 8 }) }
  // The bench, law books to climb, and the evidence. Drop it and see.
  shell.box(0, 0, -1.5, 7, 2.1, 1.5, O, { bevel: 0.05, solid: true }).box(0, 2.1, -1.5, 7.4, 0.16, 1.8, D, { bevel: 0.04, solid: true }); for (const x of [-2.6, 0, 2.6]) shell.box(x, 0.4, -0.73, 1.9, 1.3, 0.06, D, { bevel: 0.02 })
  for (const [i, [x, z, h]] of [[4.9, 0.6, 0.75], [4.7, -1.1, 1.5]].entries()) for (let j = 0; j <= i; j++) shell.box(x + 0.08 * j, j * 0.75, z, 1.5, 0.72, 1.3, ['8a3a34', '3a5a7a', '4a6a42'][(i + j) % 3], { bevel: 0.04, solid: true, turn: 0 }).box(x + 0.08 * j - 0.04, j * 0.75 + 0.09, z + 0.03, 1.46, 0.54, 1.3, 'f4ead0', { bevel: 0 })
  shell.ball(0, 2.86, -1.6, 0.72, 'c89048', { sides: 12, tall: 0.95 }).lathe(0, 3, -1.6, [[0.8, 0], [0.76, 0.34], [0.3, 0.56], [0.08, 0.6], [0.06, 0.78], [0, 0.78]], 'cloth 7a5230', { sides: 12 }); spring(shell, -0.6, -2.2, 0.6, -1, 2.26, 3.2, 11.5)
  inside.within(2.4, 2.26, -1.4, 0, k => k.drum(0, 0, 0, 0.3, 0.08, D, { sides: 10 }).bar([-0.25, 0.3, 0], [0.25, 0.3, 0], 0.14, O, 9).bar([0, 0.3, 0], [0.5, 0.3, 0.45], 0.05, O, 6))
  // Twelve acorns of the jury, all of one opinion.
  for (let r = 0; r < 2; r++) {
    shell.box(-6.2 - r * 1.3, 0, 0.8, 1.1, 0.4 + r * 0.45, 6.4, r ? D : O, { bevel: 0.03, solid: true })
    for (let i = 0; i < 6; i++) inside.within(-6.2 - r * 1.3, 0.4 + r * 0.45, -1.8 + i * 1.04, 90 + 6 * sin(i * 5 + r), k => { k.ball(0, 0.32, 0, 0.32, 'd8a058', { sides: 9 }).lathe(0, 0.4, 0, [[0.37, 0], [0.32, 0.2], [0.05, 0.28], [0.04, 0.38], [0, 0.38]], 'cloth 7a5230', { sides: 9 }); eyes(k, 0.36, 0.28, 0.1, 0.045); k.bar([-0.08, 0.2, 0.29], [0.08, 0.2 - 0.03 * (i % 2), 0.29], 0.02, INK, 4) })
  }
  // Where one stands and is sorry.
  for (const [x, z, w, d] of [[1, 3.1, 2.6, 0.1], [-0.3, 3.9, 0.1, 1.7], [2.3, 3.9, 0.1, 1.7]]) shell.box(x, 0, z, w, 0.62, d, O, { solid: true }).box(x, 0.62, z, w + 0.1, 0.07, d + 0.1, D)
  inside.dog(1, 3.9, 180, { name: 'Innocent', look: tidy({ coat: 'ginger', marks: 'patch', brows: 'worried', ears: 'floppy', neck: 'tag' }), doing: { calm: true }, lines: ['They say I barked up the wrong tree.', 'It was the right tree. I barked up it twice, to be sure.', 'The jury has not blinked since Tuesday.', 'If they ask you, we were together all evening. We looked at a ball.'] })
  inside.dog(4.6, 3.2, 215, { name: 'Clause', look: tidy({ coat: 'silver', glasses: 'round', top: 'vest', topColour: 'ink', neck: 'scarf', neckColour: 'cream', beard: 'moustache' }), doing: { loop: 'talk' }, lines: ['My client was asleep. My client is always asleep. I call it a habit.', 'Please do not touch the evidence. It goes off.', 'The usual sentence is one nut. Nobody ever has one with them.'] })
  board(inside, -3, 1.3, 7.6, 2.2, 0.8, 'COURT OF SQUIRRELS\nplease do not chase the judge')
  inside.ware('Book', 3.2, 2.29, -1.5, { tip: 90, turn: 20 }).ware('Letter', -1.6, 2.28, -1.3).ware('Book', 5.6, 0.04, 3.4, { tip: 90, turn: 70 }).ware('Hammer', -2.6, 2.3, -1.6, { tip: 90 }).ware('Mug', 5.3, 0.03, 2.4)
  arms(inside, COURT, 3.4, 8.2, [['VILLAGE', 0, 100], ['ELDERWOOD', 330, -690], ['PADDLE CLUB', PADDLE[0], PADDLE[1]]])
}

// ---- The Contest of the Snow Dogs --------------------------------------------------------
// First prize: a place out of the sun.
const scarf = (k, y, z, r, c) => k.lathe(0, y, z, [[r, 0], [r * 1.14, r * 0.12], [r * 1.14, r * 0.34], [r, r * 0.46]], `cloth ${c}`, { sides: 14 }).box(r * 0.5, y - r * 0.85, z + r * 0.95, r * 0.42, r * 1.05, r * 0.14, `cloth ${c}`, { bevel: 0, tip: -8 })
function snowdog(k, c, sides = 12) {
  k.ball(0, 0.62, -0.5, 1, SNOW, { sides, tall: 0.95 }).ball(0, 1.95, 0, 0.66, SNOW, { sides }).ball(0, 1.8, 0.5, 0.36, SNOW, { sides: sides - 3, tall: 0.8 }).ball(0, 1.88, 0.83, 0.13, INK, { sides: 7 }).ball(0, 0.7, -1.5, 0.3, SNOW, { sides: 7 })
  eyes(k, 2.16, 0.54, 0.26, 0.085); scarf(k, 1.3, -0.02, 0.62, c)
  for (const s of [-1, 1]) k.within(s * 0.42, 2.4, 0, 0, k => k.board([[-0.24, 0], [0.24, 0], [s * 0.1, 0.62]], -0.09, 0.09, SNOW), { roll: -s * 12 }).ball(s * 0.45, 0.16, 0.45, 0.24, SNOW, { sides: 7, tall: 0.7, flat: 1.4 })
}
function contest(shell, inside) {
  inside.indoor = 0
  // The favourite.
  const B = [0, 1.6, -6, 2.7], H = [0, 5.2, -4.8, 1.65]
  shell.ball(...B, SNOW, { sides: 20 }).ball(...H, SNOW, { sides: 18 }).ball(0, 4.85, -3.5, 0.95, SNOW, { sides: 13, tall: 0.8 }).ball(0, 5.1, -2.65, 0.34, INK, { sides: 9 }).ball(0, 1.9, -8.7, 0.8, SNOW, { sides: 10 })
  dome(shell, ...B); dome(shell, ...H, { low: 3.6 }); eyes(shell, 5.75, -3.4, 0.62, 0.22); scarf(shell, 3.75, -4.9, 1.5, 'd9483f'); shell.box(0, 4.3, -6.4, 2.6, 0.9, 0.9, 'cloth d9483f', { bevel: 0.2, solid: true }).box(0, 3.8, -7.25, 2.5, 0.85, 0.9, 'cloth d9483f', { bevel: 0.2, solid: true })
  for (const s of [-1, 1]) shell.within(s * 1.15, 6.15, -4.9, 0, k => k.board([[-0.6, 0], [0.6, 0], [s * 0.2, 1.6]], -0.2, 0.2, SNOW).board([[-0.32, 0.15], [0.32, 0.15], [s * 0.12, 1.1]], 0.2, 0.25, 'f3b8c0'), { roll: -s * 16 }).ball(s * 1.6, 0.4, -3.2, 0.85, SNOW, { sides: 10, tall: 0.75, flat: 1.4 }).solid(s * 1.6 - 0.7, -4, s * 1.6 + 0.7, -2.2, 0, 1)
  shell.drum(0, 6.75, -4.8, 0.95, 0.14, INK, { sides: 14 }).drum(0, 6.85, -4.8, 0.6, 0.85, INK, { sides: 14 }).drum(0, 6.92, -4.8, 0.63, 0.2, 'cloth d9483f', { sides: 14 }); spring(shell, -0.6, -5.4, 0.6, -4.2, 6.7, 7.7, 13)
  // Snowballs, left over, in order.
  for (const [x, z, y] of [[4.6, -2.8, 0.8], [4.9, -4.7, 1.6], [3.8, -6.3, 2.35]]) shell.ball(x, y - 0.62, z, 0.95, SNOW, { sides: 11, tall: 0.72 }).solid(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0, y); shell.ball(4.9, 0.4, -4.7, 1, SNOW, { sides: 10, tall: 0.7 }).ball(3.8, 0.6, -6.3, 1.1, SNOW, { sides: 10 })
  // The others, each with what it has won.
  for (const [i, [x, z, t, s, c, w]] of [[-6.2, -1.6, 40, 0.8, '5f9ac8', 'BEST EARS'], [-6.9, 2, 65, 0.62, 'f2bc3c', 'BEST SITTING'], [-5, 5, 110, 0.72, '5fae7a', 'MOST ROUND'], [6.5, 1.4, -70, 0.42, 'd9708f', 'LOUDEST']].entries()) {
    (i === 3 ? inside : shell).within(x, 0, z, t, k => snowdog(k, c, i === 3 ? 9 : 11), { size: s }); shell.solid(x - s, z - s, x + s, z + s, 0, 2.3 * s)
    const u = sin(t * PI / 180), q = cos(t * PI / 180); inside.within(x + u * (s + 0.75), 0, z + q * (s + 0.75), t, k => k.box(0, 0, 0, 0.06, 0.4, 0.06, OAK).sign(0, 0.45, 0.04, 1.2, 0.3, w, { paper: '#fff4dc' }))
  }
  inside.drum(5.4, 0, 5, 1.1, 0.05, 'wet bfe0f0', { sides: 14, bevel: 0 }).lathe(5.2, 0.05, 4.9, [[0.4, 0], [0.4, 0.12], [0.3, 0.12]], 'cloth 8a5fb0', { sides: 12 }).ball(5.8, 0.1, 5.3, 0.1, INK, { sides: 6 }).ball(5.5, 0.1, 5.5, 0.07, INK, { sides: 6 })
  inside.within(5.4, 0, 6.6, 0, k => k.box(0, 0, 0, 0.06, 0.4, 0.06, OAK).sign(0, 0.5, 0.04, 1.7, 0.42, 'WINNER 1994\nvery tall then', { as: 'brass', paper: '#d2a850' }))
  inside.dog(1.7, 2.6, 160, { name: 'Frost', look: tidy({ coat: 'cream', hat: 'beanie', hatColour: 'navy', neck: 'scarf', neckColour: 'coral', top: 'vest', topColour: 'navy', glasses: 'round' }), doing: { loop: 'look', calm: true }, lines: ['Points for ears, for sitting still and for not melting.', 'The big one wins every year. It is also the only one that enters every year.', 'I gave last year\'s winner a fire to warm up. I do not talk about it.', 'Do not eat the yellow scarf. I mean the snow. No, both.'] })
  board(inside, -1.6, 1.3, 7, 2.4, 0.7, 'SNOW DOG CONTEST\nplease do not breathe on them')
  inside.ware('Carrot', 5, 0.07, 5.4, { tip: 90, turn: 30 }).ware('Trophy', 3.3, 0.03, 2.2).ware('Pencil', 2.3, 0.07, 3.6, { tip: 90 }).ware('Hat', 6, 0.09, 4.4).ware(PARACHUTE, 0.8, 5.34, -6.4)
  arms(inside, CONTEST, 1.8, 8.8, [['LIFT', LIFT[0], LIFT[1]], ['VILLAGE', 0, 100], ['HOWLHORN', -330, -690]])
}

// ---- The Lift to Nowhere -----------------------------------------------------------------
// The mountain was cancelled. The lift was already paid for.
function lift(shell, inside) {
  inside.indoor = 0
  const M = 'metal 5a7a8a', R = 'planks c8504a', at = i => [-7.6 + i * 2.1, 0.8 + i * 0.83], cable = x => 3.75 + (x + 7.6) * 0.83 / 2.1
  // Station and pylons.
  shell.box(-11.6, 0, 0, 4, 2.9, 4.6, 'planks a87850', { bevel: 0.04, solid: true }).box(-11.6, 0, 0, 4.2, 0.5, 4.8, 'rock 8a8a92', { bevel: 0.04 }); for (const s of [-1, 1]) shell.box(-11.6, 3.35, s * 1.35, 4.9, 0.18, 3.3, 'f4fbff', { tip: s * 24 })
  shell.box(-9.58, 0.9, -1, 0.06, 1.1, 1.3, 'glow ffd890').box(-9.6, 0, 1.1, 0.08, 1.9, 1, R, { bevel: 0.02 })
  for (const x of [-9, -0.2, 9]) { const y = cable(x) + 0.2; shell.bar([x, 0, -1.9], [x, y, -1.9], 0.24, M, 9).bar([x, y, -2.1], [x, y, -0.5], 0.13, M, 7).solid(x - 0.25, -2.2, x + 0.25, -1.6, 0, y).ball(x, y - 0.14, -0.62, 0.3, STEEL, { sides: 9, flat: 0.5 }) }
  shell.bar([-9.6, cable(-9.6), -0.62], [11.6, cable(11.6), -0.62], 0.055, INK, 6)
  // The chairs. They have waited, so do they still.
  for (let i = 0; i < 8; i++) { const [x, y] = at(i), c = i % 2 ? R : 'planks e0a53a'; shell.box(x, y - 0.14, 0, 1.3, 0.14, 1.1, c, { bevel: 0.03, solid: true }).box(x, y, -0.55, 1.3, 0.55, 0.08, c, { bevel: 0.02 }).bar([x, y - 0.1, -0.62], [x, cable(x), -0.62], 0.05, STEEL, 5); if (i) inside.within(x, y + 0.34, -0.5, 0, k => k.sign(0, 0, 0, 0.42, 0.28, String(i), { paper: '#fff4dc' })) }
  // Nowhere: a floor, a bell, a bench and a view.
  const Y = at(8)[1]
  shell.box(10.7, Y - 0.2, 0.4, 3.6, 0.2, 4, 'planks b0803f', { bevel: 0.03, solid: true }); for (const [x, z] of [[9.4, 2.1], [12.2, 2.1], [12.2, -1.3]]) shell.bar([x, 0, z], [x, Y - 0.1, z], 0.16, OAK, 7)
  shell.bar([12.2, 3, 2.1], [12.2, Y - 0.8, -1.3], 0.08, OAK, 5).bar([9.4, 2, 2.1], [12.2, Y - 1, 2.1], 0.08, OAK, 5)
  shell.within(12.1, Y, -0.9, 0, k => k.box(0, 0, 0, 0.12, 2.4, 0.12, OAK).box(-0.35, 2.3, 0, 0.9, 0.1, 0.12, OAK).lathe(-0.6, 1.62, 0, [[0.34, 0], [0.24, 0.2], [0.2, 0.46], [0, 0.56]], 'metal f2bc3c', { sides: 12 }).ball(-0.6, 1.6, 0, 0.08, INK, { sides: 6 }))
  inside.within(10.6, Y, 2, 180, k => bench(k, 0, 0, 0, 0, { w: 1.5 }))
  inside.within(11.2, Y + 1.5, 2.36, 180, k => k.box(0, -0.33, -0.03, 2, 0.66, 0.05, OAK).sign(0, 0, 0.01, 1.9, 0.6, 'NOWHERE\n1 dog, no hurry')); inside.box(11.9, Y, 2.36, 0.08, 1.6, 0.06, OAK).box(10.5, Y, 2.36, 0.08, 1.6, 0.06, OAK)
  inside.dog(-7.9, 3, 20, { name: 'Valley Joe', look: tidy({ coat: 'gold', hat: 'cap', hatColour: 'coral', top: 'vest', topColour: 'coral', beard: 'moustache' }), doing: { loop: 'talk' }, lines: ['One way up? It does not move. You will have to do that part.', 'They built the lift first and then went to look for the mountain.', 'Chair four squeaks. We are fond of it.', 'At the top is Nowhere. People tell me it is worth it.'] })
  inside.dog(11.6, 0.8, -60, { name: 'Norbert', look: tidy({ coat: 'silver', marks: 'socks', hat: 'beanie', hatColour: 'sky', neck: 'scarf', neckColour: 'sun', eyes: 'happy' }), doing: { loop: 'look', calm: true }, lines: ['You are Nowhere now. Nice, is it not?', 'I got off here nine years ago. I was looking for exactly this.', 'Ring the bell if you like. Nobody comes. That is the beauty of it.'] }, Y)
  board(inside, -8.4, 1.3, 5.4, 2.2, 0.7, 'LIFT TO NOWHERE\none way: 1 bone')
  inside.ware(PARACHUTE, 10, Y + 0.14, -0.6).ware('Mug', 9.7, Y + 0.03, 1.4, { hue: 'd9483f' }).ware('Bone', -6.6, 0.05, 3.6).ware(BINOCULARS, 9.6, Y + 0.05, 0.5).ware('Helmet', -9, 0.1, 4)
  arms(inside, LIFT, -4.6, 6.6, [['SNOW DOGS', CONTEST[0], CONTEST[1]], ['HOWLHORN', -330, -690], ['VILLAGE', 0, 100]])
}

// ---- Howling Hall ------------------------------------------------------------------------
// The mountains sing the second voice.
const PIPES = 13, pipe = i => { const a = -1.95 + i * 0.29; return [7.4 * sin(a), -7.4 * cos(a) + 1.6, 0.8 + i * 0.78, a] }
function hall(shell, inside) {
  inside.indoor = 0
  for (let i = 0; i < PIPES; i++) {
    const [x, z, h, a] = pipe(i), c = ['metal d8b058', 'metal c89a48', 'metal e4c478'][i % 3]
    shell.drum(x, -0.2, z, 0.86, h + 0.2, c, { sides: 14, bevel: 0.04 }).drum(x, h - 0.32, z, 0.92, 0.12, 'metal a87a38', { sides: 14, bevel: 0 }).drum(x, h - 0.02, z, 0.66, 0.03, '4a3a34', { sides: 12, bevel: 0 }).solid(x - 0.72, z - 0.72, x + 0.72, z + 0.72, -0.2, h)
    // The mouth of a pipe is a mouth.
    if (h > 1.6) shell.within(x, min(1.1, h * 0.4), z, -a * 180 / PI, k => { k.board([[-0.4, 0], [0.4, 0], [0.26, 0.5], [-0.26, 0.5]], 0.8, 0.88, INK).box(0, -0.12, 0.84, 0.86, 0.12, 0.12, 'metal f2d488', { bevel: 0.02 }); eyes(k, 0.86, 0.82, 0.22, 0.09) })
  }
  const [x, z, h] = pipe(PIPES - 1); spring(shell, x - 0.7, z - 0.7, x + 0.7, z + 0.7, h - 0.2, h + 0.02, 14)
  // The organ, with keys of bone, and rows of stone for whoever listens.
  shell.box(0, 0, -1.6, 3.4, 0.8, 1, 'planks 6a4030', { bevel: 0.04, solid: true }).box(0, 0.8, -2, 3.4, 0.75, 0.3, 'planks 6a4030', { bevel: 0.03, solid: true }); for (let i = 0; i < 14; i++) inside.box(-1.4 + i * 0.215, 0.8, -1.45, 0.18, 0.06, 0.56, 'f8f0dc', { bevel: 0.01 }); for (let i = 0; i < 10; i++) inside.box(-1.29 + i * 0.29, 0.86, -1.6, 0.1, 0.06, 0.32, INK, { bevel: 0.01 })
  for (let r = 0; r < 2; r++) for (const s of [-1, 0, 1]) shell.within(s * (3.1 + r * 0.5), 0, 5 + r * 1.8 - abs(s) * 0.8, 0, k => { k.box(0, 0, 0, 2.6, 0.36 + r * 0.3, 0.8, 'rock a8a4a0', { bevel: 0.06, solid: true }); for (const u of [-0.7, 0.7]) k.seat(u, 0.4 + r * 0.3, 0, 180) })
  inside.within(0, 1.2, -1.82, 0, k => k.sign(0, 0, 0, 1.6, 0.4, 'A-OOOO IN A MINOR', { paper: '#fff4dc' }))
  inside.dog(0.2, 0.6, 0, { name: 'Aria', look: tidy({ coat: 'logo', hair: 'long', hairColour: 'plum', neck: 'scarf', neckColour: 'rose', eyes: 'starry', cheeks: 'blush' }), doing: { loop: 'jump' }, lines: ['Tonight: A-oooo. Then a pause. Then, if you are good, A-oooo again.', 'I sing the first voice. The mountain comes in a little late, as always.', 'The tall pipe plays so low that only moles applaud.', 'You need no ticket. You need a lung.'] })
  board(inside, -4.4, 1.3, 8.4, 2.2, 0.7, 'HOWLING HALL\nevery night, all night')
  inside.ware('Letter', -1.1, 1.58, -2).ware('Flowers', 1.4, 0.03, 1.4).ware('Glass', 1.3, 0.87, -1.3).ware(RADIO, 3.2, 0.42, 4.2).ware(PARACHUTE, pipe(8)[0], pipe(8)[2] + 0.12, pipe(8)[1])
  arms(inside, HOWL, 5, 8.4, [['TOP OF THE TOP', -243, -900], ['HOWLHORN', -330, -690], ['LIGHT TWO', -430, -1235]])
}

// ---- The Kite That Wants to Go -----------------------------------------------------------
const BOWS = 15, bow = i => { const a = -PI / 2 + (i - BOWS + 1) * 0.86; return [-4.6 + 2.4 * sin(a), 2.4 * cos(a), 0.8 + i * 0.81] }
function kite(shell, inside) {
  inside.indoor = 0
  // Four fields of cloth and a face, leaning on the wind.
  const C = ['cloth e8574a', 'cloth f2bc3c', 'cloth 5f9ac8', 'cloth 5fae7a'], at = (x, z, d = 0) => [x, 14.2 + x * 0.42 + d, z], T = at(-4.8, 0), H = at(5.4, 0), M = 1.2, L = at(M, -4), R = at(M, 4), O = at(M, 0)
  const flat = (a, b, c, i) => { const p = c.map((v, n) => (v + a[n]) / 2); shell.face(a, b, c, p, C[i]); const u = v => [v[0], v[1] - 0.07, v[2]]; shell.face(u(c), u(b), u(a), u(p), C[i]) }
  flat(O, T, R, 0); flat(O, R, H, 1); flat(O, H, L, 2); flat(O, L, T, 3)
  shell.bar(T, H, 0.1, OAK, 6).bar(L, R, 0.1, OAK, 6); for (const [a, b] of [[T, R], [R, H], [H, L], [L, T]]) shell.bar(a, b, 0.05, WHITE, 5)
  for (let i = 0; i < 9; i++) { const x = -4.8 + i * 10.2 / 9, u = x + 10.2 / 9, w = 4 * min(1, min((x + u) / 2 < M ? ((x + u) / 2 + 4.8) / 6 : (5.4 - (x + u) / 2) / 4.2, 1)); shell.roof(-max(0.55, w), max(0.55, w), 14.05 + x * 0.42, [[x, 14.24 + x * 0.42], [u, 14.24 + u * 0.42]]) }
  // It smiles downwards, for whoever holds it.
  for (const s of [-1, 1]) shell.ball(2.6, 14.1 + 2.6 * 0.42, s * 1.1, 0.34, INK, { sides: 9, tall: 0.6 }); for (let i = 0; i < 6; i++) { const p = t => at(1 - 0.9 * cos(t * 1.1), 1.7 * sin(t * 1.1), -0.16); shell.bar(p(i / 3 - 1), p((i + 1) / 3 - 1), 0.08, INK, 5) }
  // The tail comes down to the ground, bow by bow, and every bow is a step.
  let last = [-4.6, 0, 0.1]
  for (let i = 0; i < BOWS; i++) {
    const [x, z, y] = bow(i), c = C[i % 4]
    shell.within(x, y - 0.3, z, i * 49, k => { for (const s of [-1, 1]) k.board([[0, -0.12], [s * 0.85, -0.42], [s * 0.85, 0.42], [0, 0.12]], -0.02, 0.28, c); k.ball(0, 0.12, 0, 0.26, WHITE, { sides: 8 }) }).solid(x - 0.62, z - 0.62, x + 0.62, z + 0.62, y - 0.32, y).bar([last[0], i ? last[2] : 0, last[1]], [x, y - 0.2, z], 0.035, WHITE, 4); last = [x, z, y - 0.2]
  }
  shell.bar([last[0], last[2], last[1]], T, 0.035, WHITE, 4).bar(O, [4.3, 0.75, 5.2], 0.025, WHITE, 4)
  shell.bar([4.4, 0, 6.4], [4.4, 0.8, 6.4], 0.12, OAK, 7); inside.drum(4.9, 0, 6, 0.16, 0.34, 'planks c89a64', { sides: 9 })
  inside.dog(4.3, 5.6, 200, { name: 'Tug', look: tidy({ coat: 'yellow', marks: 'socks', hat: 'cap', hatColour: 'sky', bottom: 'shorts', bottomColour: 'navy', brows: 'soft' }), doing: { loop: 'look' }, lines: ['If I let go, it flies away. I have been holding it since second grade.', 'It is not heavy. It is only always about to leave.', 'You can go up its tail. It tickles, but it is too polite to say so.', 'Would you hold it for a minute? No? Nobody ever does.'] })
  board(inside, -0.6, 1.2, 7.4, 1.9, 0.6, 'PLEASE DO NOT\nCHEER IT UP')
  inside.ware(PARACHUTE, 3.6, 14.2 + 3.6 * 0.42 + 0.18, 0.4).ware('Letter', 1.2, 14.2 + 1.2 * 0.42 + 0.16, -0.7).ware(ROPE, 5.4, 0.1, 6.8).ware('Cookie', 3.7, 0.07, 6.4).ware('Carton', 5.6, 0.03, 5.4)
  arms(inside, KITE, 7.8, 3, [['PADDLE CLUB', PADDLE[0], PADDLE[1]], ['THE FENCE', 475, 725], ['ISLAND', 930, 480]])
}

// ---- The Scarecrow Who Is Not ------------------------------------------------------------
const STALKS = 8, stalk = i => { const a = 2.2 - i * 0.52; return [4.9 * sin(a) + 0.4, 4.9 * cos(a) - 3, 0.8 + i * 0.82] }
function field(shell, inside) {
  inside.indoor = 0
  // Sunflowers that look at the sun, or at whoever comes up.
  for (let i = 0; i < STALKS; i++) {
    const [x, z, y] = stalk(i)
    shell.bar([x + 0.3 * sin(i), 0, z + 0.3 * cos(i)], [x, y - 0.2, z], 0.13 + 0.02 * i, 'leaf 5a9a44', 7).lathe(x, y - 0.22, z, [[0, 0], [0.9, 0.06], [0.95, 0.2], [0, 0.22]], 'cloth 7a5230', { sides: 12 }).solid(x - 0.75, z - 0.75, x + 0.75, z + 0.75, y - 0.3, y)
    for (let j = 0; j < 11; j++) { const a = j * 2 * PI / 11, b = a + 0.3, c = a - 0.3; shell.face([x + 0.85 * sin(c), y - 0.08, z + 0.85 * cos(c)], [x + 0.85 * sin(b), y - 0.08, z + 0.85 * cos(b)], [x + 1.2 * sin(a + 0.16), y + 0.05, z + 1.2 * cos(a + 0.16)], [x + 1.55 * sin(a), y + 0.12, z + 1.55 * cos(a)], j % 2 ? 'f6c945' : 'f0b030').face([x + 1.55 * sin(a), y + 0.1, z + 1.55 * cos(a)], [x + 1.2 * sin(a + 0.16), y + 0.03, z + 1.2 * cos(a + 0.16)], [x + 0.85 * sin(b), y - 0.1, z + 0.85 * cos(b)], [x + 0.85 * sin(c), y - 0.1, z + 0.85 * cos(c)], 'd99a28') }
    if (y > 2) shell.ball(x + 0.55, y * 0.5, z + 0.2, 0.6, 'leaf 6fae4e', { sides: 7, tall: 0.25 }).ball(x - 0.5, y * 0.35, z - 0.2, 0.55, 'leaf 6fae4e', { sides: 7, tall: 0.25 })
  }
  const [X, Z, Y] = stalk(STALKS - 1); spring(shell, X - 0.7, Z - 0.7, X + 0.7, Z + 0.7, Y - 0.3, Y + 0.02, 12.5)
  // Rows of corn and pumpkins.
  for (let i = 0; i < 40; i++) { const x = -9 + (i % 10) * 0.75, z = -7.4 + (i / 10 | 0) * 1.3, h = 1.7 + 0.25 * sin(i * 3.3); (i % 2 ? inside : shell).bar([x, 0, z], [x + 0.06, h, z], 0.045, 'leaf 7fae4a', 4).board([[x - 0.42, h * 0.62], [x, h * 0.42], [x + 0.46, h * 0.74], [x, h * 0.5]], z - 0.02, z + 0.02, 'leaf 6f9f42').ball(x + 0.09, h * 0.62, z + 0.05, 0.1, 'f2c444', { sides: 6, tall: 1.8 }) }
  for (const [x, z, r] of [[-3.2, 4.4, 0.6], [-4.6, 5.2, 0.8], [-1.9, 5.7, 0.42], [6.9, 2.4, 0.7]]) { for (let i = 0; i < 6; i++) shell.ball(x + r * 0.38 * sin(i * 1.047), r * 0.6, z + r * 0.38 * cos(i * 1.047), r * 0.66, i % 2 ? 'e8822e' : 'd8701f', { sides: 8, tall: 0.95 }); shell.bar([x, r, z], [x + 0.1, r * 1.55, z], 0.07, 'leaf 5a7a3a', 5).solid(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, 0, r * 1.2) }
  // The one on the post. Do not look too closely.
  shell.box(-1.5, 0, 0, 0.14, 2.9, 0.14, OAK).box(-1.5, 1.1, 0.35, 1, 0.12, 0.8, OAK, { solid: true }).box(-1.5, 2.62, -0.1, 3.4, 0.12, 0.12, OAK)
  for (const s of [-1, 1]) { shell.board([[-1.5 + s * 1.05, 1.85], [-1.5 + s * 1.7, 1.75], [-1.5 + s * 1.7, 2.7], [-1.5 + s * 0.5, 2.7]], -0.16, -0.04, 'cloth 7a6a9a'); for (let i = 0; i < 4; i++) inside.bar([-1.5 + s * 1.68, 2.66, -0.1], [-1.5 + s * (1.95 + 0.05 * i), 2.5 + 0.12 * i, -0.1 + 0.08 * (i - 1.5)], 0.02, 'e8cc7a', 4) }
  for (const [x, t] of [[-2.75, 20], [-0.4, -30], [-0.05, 10]]) inside.within(x, 2.74, -0.1, t, k => { k.ball(0, 0.16, 0, 0.17, INK, { sides: 8, flat: 1.3 }).ball(0, 0.36, 0.13, 0.12, INK, { sides: 7 }).bar([0, 0.35, 0.22], [0, 0.32, 0.4], 0.035, 'f2a02e', 5); eyes(k, 0.39, 0.23, 0.05, 0.022, 'f4f0e6') })
  inside.dog(-1.5, 0.4, 0, { name: 'Straw', look: tidy({ coat: 'gold', hat: 'straw', hair: 'tuft', hairColour: 'sun', top: 'stripes', topColour: 'plum', bottom: 'trousers', bottomColour: 'bark', brows: 'worried' }), doing: { calm: true }, lines: ['...', 'Shh. I am made of straw. Straw does not talk. You heard nothing.', 'The last one ran off with a broom, and I needed the work.', 'The crows know. They bring me lunch, and I do not scare them. It is a system.'] }, 1.22)
  board(inside, 2.2, 1.2, 6, 2, 0.6, 'BEWARE OF THE\nSCARECROW')
  inside.ware(CORN, -4.4, 0.06, 1.2).ware(CORN, -2.6, 0.06, 1.6).ware('Carrot', 0.8, 0.07, 3, { tip: 90 }).ware('Loaf', -1.1, 0.04, 1.6).ware('Hat', 6.9, 0.92, 2.4)
  arms(inside, FIELD, 5.8, 7, [['OASIS', -120, 520], ['BARKING STONES', -380, 420], ['VILLAGE', 0, 100]])
}

// ---- The Shed Where the Weather Is Made --------------------------------------------------
const ARC = 11.5, HIGH = 5.6, bent = x => HIGH * (1 - (x / ARC) ** 2)
function weather(shell, inside) {
  inside.indoor = 0
  // A rainbow with a floor. Up on one side, down on the other.
  const N = 16, C = ['glow e8574a', 'glow f29a3a', 'glow f6d045', 'glow 6fbf5a', 'glow 5aa0dc', 'glow 9a6ac8']
  for (let i = 0; i < N; i++) {
    const x = -ARC + i * 2 * ARC / N, u = x + 2 * ARC / N, y = bent(x), v = bent(u), z = j => 3.2 - j * 0.42
    for (let j = 0; j < 6; j++) shell.face([x, y, z(j)], [u, v, z(j)], [u, v, z(j + 1)], [x, y, z(j + 1)], C[j]).face([x, y - 0.3, z(j + 1)], [u, v - 0.3, z(j + 1)], [u, v - 0.3, z(j)], [x, y - 0.3, z(j)], C[j])
    shell.face([x, y - 0.3, z(0)], [u, v - 0.3, z(0)], [u, v, z(0)], [x, y, z(0)], C[0]).face([u, v - 0.3, z(6)], [x, y - 0.3, z(6)], [x, y, z(6)], [u, v, z(6)], C[5])
    shell.roof(z(6), z(0), min(y, v) - 0.3, [[x, y], [u, v]])
  }
  for (const s of [-1, 1]) for (const [a, r, z] of [[0.4, 0.8, 2], [1.1, 0.6, 3.3], [-0.5, 0.55, 0.9]]) shell.ball(s * (ARC + 0.4 + a * 0.6), 0.15, z + (z > 2 ? 0.5 : -0.4), r, 'foam f4fbff', { sides: 9, tall: 0.7 })
  // The shed, four chimneys, and what comes out of them.
  shell.box(0, 0, -4.6, 6.4, 2.6, 3.6, 'planks 7a9ab0', { bevel: 0.04, solid: true }).box(0, 0, -4.6, 6.6, 0.3, 3.8, 'rock 8a8a92', { bevel: 0.03 }); for (const s of [-1, 1]) shell.box(0, 2.95, -4.6 + s * 1.05, 7, 0.16, 2.5, 'tiles c8604a', { tip: s * 22 })
  shell.solid(-3.3, -6.4, 3.3, -2.8, 2.6, 3.3).box(0, 0, -2.78, 1, 1.8, 0.08, 'planks e0a53a', { bevel: 0.02 }).ball(0.32, 0.9, -2.7, 0.06, 'metal f2bc3c', { sides: 6 })
  for (const [x, c, h] of [[-2.5, 'd9483f', 1.5], [-0.8, '5f9ac8', 1.1], [0.9, 'f2bc3c', 1.8], [2.6, 'f4f0e6', 1.2]]) shell.drum(x, 2.7, -4.9, 0.3, h + 0.5, `metal ${c}`, { sides: 10 }).drum(x, 3.1 + h, -4.9, 0.38, 0.14, INK, { sides: 10 })
  // A cloud, soft, and it can be stood on for a very short time.
  for (const [x, y, z, r] of [[0, 6, -1.6, 1.3], [-1.4, 5.9, -1.9, 1], [1.4, 5.9, -1.8, 1.05], [-0.6, 6.3, -2.6, 1.1], [0.8, 6.2, -2.7, 1.1]]) shell.ball(x, y, z, r, 'foam f4fbff', { sides: 11, tall: 0.62 }); spring(shell, -2, -3.4, 2, -0.7, 5.4, 6.5, 10.5)
  for (let i = 0; i < 14; i++) { const x = -1.8 + (i * 0.37) % 3.6, z = -1.3 - (i * 0.53) % 1.3, y = 3.9 + (i * 0.61) % 1.2; inside.bar([x, y, z], [x, y + 0.34, z], 0.025, 'glass 7fc0e8', 4) }
  shell.ball(0.9, 7.6, -5.2, 0.8, 'glow ffd84a', { sides: 14 }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; shell.bar([0.9 + sin(a), 7.6 + cos(a), -5.2], [0.9 + 1.5 * sin(a), 7.6 + 1.5 * cos(a), -5.2], 0.09, 'glow ffb63a', 5) } shell.bar([0.9, 4.9, -4.9], [0.9, 6.9, -5.2], 0.04, STEEL, 4)
  // At the end stands the pot, of course.
  shell.lathe(9.8, 0, 0.2, [[0.4, 0], [0.75, 0.35], [0.6, 0.8], [0.72, 0.95], [0.56, 0.95], [0.5, 0.7]], 'metal 3a3a44', { sides: 14 }).solid(9.2, -0.4, 10.4, 0.8, 0, 0.8); heap(inside, 9.8, 0.72, 0.2, 0.5, 6)
  for (const [i, w] of ['SUN', 'RAIN', 'WIND', 'THURSDAY'].entries()) inside.within(-2.5 + i * 1.65 + (i > 1 ? 0.35 : -0.35), 1, -2.76, 0, k => k.box(0, 0, 0, 0.5, 0.7, 0.08, STEEL, { bevel: 0.02 }).bar([0, 0.35, 0.05], [0, i === 1 ? 0.08 : 0.62, 0.3], 0.035, INK, 5).ball(0, i === 1 ? 0.08 : 0.62, 0.3, 0.08, 'd9483f', { sides: 7 }).sign(0, 0.9, 0.05, 0.72, 0.2, w, { paper: '#fff4dc' }))
  inside.dog(1.7, -0.9, 25, { name: 'Drizzle', look: tidy({ coat: 'blue', hat: 'beanie', hatColour: 'sun', top: 'hoodie', topColour: 'sun', shoes: 'boots', shoesColour: 'sun' }), doing: { loop: 'talk' }, lines: ['Sun is easy. Rain is easy. It is Thursday that takes all week.', 'The rainbow holds. I tested it with a piano.', 'Everyone wants a white winter and dry paws. Then please decide.', 'Do not pull the third lever. Now you will think of nothing else. Sorry.'] })
  board(inside, -4.6, 1.2, 6, 1.9, 0.6, 'TODAY:\nYES')
  inside.ware('Bone', 8.4, 0.05, 0.8).ware('Jar', 3.6, 0.03, -2.2, { hue: '7fc0e8' }).ware('Jar', 4, 0.03, -1.9, { hue: 'f6d045' }).ware('Wrench', 2.9, 0.05, -1.4, { tip: 90 }).ware('Paint', -3.6, 0.03, -2, { hue: '9a6ac8' })
  arms(inside, WEATHER, -1.6, 7.4, [['SANDY PAWS', 1066, -130], ['DRIVE-IN', 900, -290], ['ELDERWOOD', 330, -690]])
}

// ---- The Museum of Ropes -----------------------------------------------------------------
// Three kilometres of it, and a very long afternoon.
function ropes(shell, inside) {
  inside.indoor = 0
  const R = 'grain c8a068', D = 'planks 6a4a34'
  // The knot of the house. No end was ever found.
  const S = 1.25, tie = t => [S * (sin(t) + 2 * sin(2 * t)), 5.3 + S * (cos(t) - 2 * cos(2 * t)), -6.2 - 1.1 * sin(3 * t)]
  for (let i = 0; i < 54; i++) { const a = tie(i * 2 * PI / 54), b = tie((i + 1.12) * 2 * PI / 54); shell.bar(a, b, 0.52, i % 2 ? R : 'grain b88c54', 9); if (i % 3 === 0) shell.solid(a[0] - 0.5, a[2] - 0.5, a[0] + 0.5, a[2] + 0.5, a[1] - 0.5, a[1] + 0.5) }
  shell.box(0, 0, -6.2, 3.6, 1.3, 3, 'rock 9a948c', { bevel: 0.08, solid: true }); inside.sign(0, 0.85, -4.68, 2.6, 0.5, 'KNOT KNOWN', { as: 'card', font: 'carved', paper: '#fff4dc' })
  // The hall is a frame: five ropes hang in it, and one leads somewhere.
  for (const x of [-7.4, 0, 7.4]) for (const z of [-0.9, 1.5]) shell.box(x, 0, z, 0.3, 6, 0.3, D, { bevel: 0.03, solid: true }); for (const z of [-0.9, 1.5]) shell.box(0, 6, z, 15.4, 0.3, 0.34, D, { bevel: 0.03 })
  for (const s of [-1, 1]) shell.box(0, 6.75, 0.3 + s * 0.95, 16, 0.14, 2.3, 'cloth c8504a', { tip: s * 26, bevel: 0 })
  shell.box(0, 4.4, -0.4, 15, 0.16, 1.2, 'planks b0803f', { bevel: 0.02, solid: true })
  for (const [i, [x, y, c, w]] of [[-6, 1.6, 'd8b888', 'ROPE\n(short)'], [-4.2, 0.7, 'a87a4a', 'ROPE\n(long)'], [-2.2, 2.3, 'd9708f', 'ROPE\n(on loan)'], [2.4, 1.1, '6a9a5a', 'SNAKE\n(by mistake)']].entries()) {
    inside.bar([x, y, 0.75], [x, 6, 0.75], 0.05 + 0.02 * (i % 3), `grain ${c}`, 7).ball(x, y, 0.75, 0.13, `grain ${c}`, { sides: 7 }); if (i === 3) inside.within(x, y, 0.75, 0, k => { eyes(k, 0.05, 0.11, 0.06, 0.03, 'f4f0e6'); k.bar([0, -0.05, 0.1], [0, -0.09, 0.3], 0.015, 'd9483f', 4) })
    inside.within(x, 0, 2.1, 0, k => k.box(0, 0, 0, 0.7, 0.5, 0.4, D, { bevel: 0.03, solid: true }).within(0, 0.5, 0.05, 0, k => k.sign(0, 0.05, 0.16, 0.8, 0.4, w, { paper: '#fff4dc' }), { tip: -30 }))
  }
  shell.vine(5, 0.55, 0, 4.56, 6, [0, 1], 0.95); inside.within(5, 0, 2.1, 0, k => k.box(0, 0, 0, 0.7, 0.5, 0.4, D, { bevel: 0.03, solid: true }).within(0, 0.5, 0.05, 0, k => k.sign(0, 0.05, 0.16, 0.8, 0.4, 'ROPE\n(please climb)', { paper: '#fff4dc' }), { tip: -30 }))
  // From the floor above, the longest exhibit: tight, and forty paws wide open to both sides.
  shell.bar([-7.5, 4.5, -0.4], [-13, 5.1, -0.4], 0.12, R, 8); shell.roof(-0.7, -0.1, 4.3, [[-13, 5.2], [-7.4, 4.58]])
  shell.bar([-13.6, 0, -0.4], [-13.6, 5, -0.4], 0.24, D, 8).drum(-13.6, 5, -0.4, 1.05, 0.2, 'planks b0803f', { sides: 12 }).solid(-14.5, -1.3, -12.75, 0.5, 5, 5.2).bar([-14.4, 5.2, -0.4], [-14.4, 7.4, -0.4], 0.05, STEEL, 5).board([[-14.4, 6.7], [-13.2, 7.05], [-14.4, 7.4]], -0.42, -0.38, 'cloth e8574a')
  // The match. The score is one afternoon to one afternoon.
  inside.bar([-1.7, 0.42, 6], [1.7, 0.42, 6], 0.045, R, 7).ball(0, 0.42, 6, 0.11, 'd9483f', { sides: 8 }).box(0, 0.0, 6, 0.08, 0.03, 1.6, WHITE, { bevel: 0 })
  inside.dog(-1.95, 6, 90, { name: 'Left', look: tidy({ coat: 'gold', hat: 'band', hatColour: 'coral', top: 'tee', topColour: 'coral', brows: 'cross', mouth: 'grin' }), doing: { calm: true }, lines: ['Nobody has let go since 1911. My grandfather started this.', 'I am not tired. He is tired. Look at him.', 'If I win I get the rope. Then I would give it to him. But first I win.'] })
  inside.dog(1.95, 6, -90, { name: 'Right', look: tidy({ coat: 'silver', hat: 'band', hatColour: 'sky', top: 'tee', topColour: 'sky', brows: 'cross', mouth: 'grumpy' }), doing: { calm: true }, lines: ['He blinked. You saw it, he blinked.', 'We have lunch at noon. One holds, the other eats. We are not animals.', 'My best friend? Him, of course. Who else would hold the other end?'] })
  board(inside, -5.2, 1.3, 5.4, 2.1, 0.7, 'MUSEUM OF ROPES\ndo not pull. pull.')
  inside.ware(ROPE, 3.4, 0.1, 3.6).ware(ROPE, 7, 4.66, -0.4).ware(PARACHUTE, -13.9, 5.34, 0).ware('Mug', 2.4, 0.03, 6.8).ware('Mug', -2.4, 0.03, 6.8, { hue: 'd9483f' })
  arms(inside, ROPES, 6, 6.8, [['HOT SPRINGS', SPRINGS[0], SPRINGS[1]], ['BONGO BEND', -905, 146], ['TEMPLE', -760, -150]])
}

// ---- The Queue ---------------------------------------------------------------------------
// It moves up one place every year.
const WAITING = 14, wait = i => { const t = i * 2.06; return t < 12 ? [-6.2 + t, 5.2] : t < 15.8 ? [5.8 + 1.2 * sin((t - 12) / 3.8 * PI), 3.4 + 1.8 * cos((t - 12) / 3.8 * PI)] : [5.8 - (t - 15.8), 1.6] }
function queue(shell, inside) {
  inside.indoor = 0
  const S = 'rock b0aca6', W = 'planks a8794c'
  // Whoever waits long enough becomes part of it. The last ones have sat down on their trunks.
  for (let i = 0; i < WAITING; i++) {
    const [x, z] = wait(i), [u, w] = wait(i + 1), t = Math.atan2(u - x, w - z) * 180 / PI, up = max(0, i - 9) * 0.6, s = 0.94 + 0.06 * sin(i * 4), k = i % 2 ? inside : shell
    if (up) shell.box(x, 0, z, 1.15, up, 1, ['7a4a30', '3a5a7a', '8a3a34'][i % 3], { bevel: 0.05 })
    k.within(x, up, z, t, k => {
      k.lathe(0, 0, 0, [[0.42, 0], [0.4, 0.2], [0.27, 0.5], [0.22, 0.6]], S, { sides: 10 }).ball(0, 0.72, 0, 0.32, S, { sides: 10, tall: 0.86 }).ball(0, 0.66, 0.28, 0.16, S, { sides: 8 }).ball(0, 0.7, 0.43, 0.06, INK, { sides: 6 }); for (const s of [-1, 1]) k.board([[s * 0.2 - 0.09, 0.9], [s * 0.2 + 0.09, 0.9], [s * 0.24, 1.12]], -0.05, 0.05, S)
      if (i % 3 === 1) k.lathe(0, 0.98, 0, [[0.36, 0], [0.2, 0.03], [0.17, 0.14], [0, 0.16]], 'cloth 7a5a3a', { sides: 9 }); if (i % 3 === 2) k.ball(0.1, 1.02, 0, 0.17, 'leaf 6f9a48', { sides: 7, tall: 0.4 }); if (i % 4 === 0) k.box(0.52, 0, 0, 0.2, 0.36, 0.5, ['d9483f', '5f9ac8', 'f2bc3c'][i % 3], { bevel: 0.04 })
    }, { size: s }); shell.solid(x - 0.46, z - 0.46, x + 0.46, z + 0.46, 0, up + 0.98)
  }
  // The window. Behind it there was somebody, once.
  shell.within(-7.7, 0, 1.6, 90, k => {
    k.box(0, 0, 0, 3.4, 3, 2.2, 'planks 6f9a8a', { bevel: 0.05, solid: true }).box(0, 1, 1.12, 1.7, 1.1, 0.06, INK, { bevel: 0 }).box(0, 0.9, 1.2, 2, 0.12, 0.4, W).box(0, 3, 0, 3.8, 0.2, 2.7, 'tiles c8604a', { bevel: 0.03, solid: true })
    for (let i = 0; i < 6; i++) k.box(-1.5 + i * 0.6, 2.3, 1.3, 0.6, 0.08, 0.7, i % 2 ? 'cloth f4f0e6' : 'cloth e8574a', { bevel: 0, tip: 24 })
  })
  inside.within(-6.52, 1.55, 1.6, 90, k => k.sign(0, 0, 0, 1.3, 0.5, 'BACK IN\n5 MINUTES', { as: 'note', paper: '#fff4dc' }))
  // How far it has come, to be seen from the sea.
  shell.box(-1, 0, -4, 2.2, 7.4, 1.6, 'plaster ece4d4', { bevel: 0.06, solid: true }).box(-1, 0, -4, 2.8, 0.6, 2.2, 'rock 8a8a92', { bevel: 0.05, solid: true }).box(-1, 7.4, -4, 5, 2.4, 1.2, INK, { bevel: 0.08, solid: true }).lathe(-1, 9.8, -4, [[0.6, 0], [0.5, 0.3], [0, 0.5]], 'metal f2bc3c', { sides: 12 })
  for (const s of [0, 180]) shell.within(-1, 8.6, -4, s, k => k.sign(0, 0.55, 0.62, 4.4, 0.7, 'NOW SERVING', { as: 'dots', paper: '#2c2430', ink: '#ffe08a', glow: true }).sign(0, -0.45, 0.62, 2, 1.1, '3', { as: 'dots', paper: '#2c2430', ink: '#ff8a5a', glow: true }))
  shell.vine(1.6, -4, 0, 9.8, 10.6, [1, 0], 1.1).bar([1.6, 10.6, -4], [-0.4, 10.6, -4], 0.05, STEEL, 5).bar([-0.4, 9.8, -4], [-0.4, 10.6, -4], 0.05, STEEL, 5)
  inside.dog(-8.4, 5.2, 90, { name: 'Next', look: tidy({ coat: 'pink', marks: 'spots', neck: 'bandana', neckColour: 'sky', ears: 'floppy', eyes: 'happy' }), doing: { loop: 'look' }, lines: ['Please do not push in. I only came yesterday, and already I am last.', 'What is it for? I did not want to ask. Everybody looks so sure.', 'The one in front of me has not moved. Very calm dog. A bit cold.', 'I have number four hundred and twelve. It is going to be a good day.'] })
  for (let i = 0; i < 7; i++) { const x = -6.8 + i * 2; inside.drum(x, 0, 6.3, 0.16, 0.05, 'metal c99a3c', { sides: 8 }).bar([x, 0, 6.3], [x, 0.62, 6.3], 0.03, 'metal f2bc3c', 6); if (i < 6) inside.bar([x, 0.56, 6.3], [x + 1, 0.42, 6.3], 0.035, 'cloth c8504a', 5).bar([x + 1, 0.42, 6.3], [x + 2, 0.56, 6.3], 0.035, 'cloth c8504a', 5) }
  board(inside, -8.6, 1.3, 7, 2, 0.7, 'THE QUEUE\nbegins here, ends too')
  inside.ware('Letter', -7.6, 3.23, 1.4).ware(PARACHUTE, -2.6, 9.95, -4).ware('Trophy', -8, 3.22, 2.4).ware('Book', -7.2, 0.04, 5.8, { tip: 90, turn: 30 }).ware('Mug', -8.8, 0.03, 4.4)
  arms(inside, QUEUE, 5.4, 8.6, [['ELDERWOOD', 330, -690], ['GRANDMA', 860, -640], ['LIGHT THREE', 430, -1235]])
}

export const SOULS = [
  plan('hot springs', SPRINGS, springs), plan('dog paddle club', PADDLE, paddle), plan('court of squirrels', COURT, court), plan('snow dog contest', CONTEST, contest), plan('lift to nowhere', LIFT, lift),
  plan('howling hall', HOWL, hall), plan('kite that wants to go', KITE, kite), plan('scarecrow who is not', FIELD, field), plan('weather shed', WEATHER, weather), plan('museum of ropes', ROPES, ropes), plan('the queue', QUEUE, queue)
]
export { bow, pipe, stalk, wait, BOWS, PIPES, STALKS, WAITING }
