// More places with a soul, on the islands and in the corners of the toes that had none: see places.js
// for what makes one. Each stands on a level spot, from ISLANDS or SPOTS in lands.js.
import { ISLANDS, SPOTS } from './lands.js'
import { arms, dome, plan, spring } from './places.js'
import { BLUE, GOLDEN, LILAC, PINK, chest, mushroom } from './caves.js'
import { OAK, STEEL, WHITE, bench, bone, plate } from './furniture.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, RADIO, ROPE } from '../game/kinds.js'
import { tidy } from '../character/looks.js'

const { sin, cos, PI, max, min, sqrt, abs, hypot, atan2 } = Math
const INK = '2c2430', LEAF = 'leaf 5f9a4f'
const flat = n => { const p = ISLANDS[n]; return [p[0], p[1], p[4], p[5]] }
export const CHESS = flat(15), RAIL = flat(14), POINT = flat(16), REPLY = flat(17), BOTTLE = flat(18), ROOM = flat(19), WASH = flat(20), SKYEYE = flat(12)
export const [CHEWED, FENCE, SMELLS] = SPOTS.slice(8, 11)
const board = (k, x, y, z, w, h, text, more) => k.box(x, 0, z, 0.09, y + h / 2, 0.09, OAK).box(x, y - h / 2 - 0.03, z + 0.05, w + 0.1, h + 0.06, 0.05, OAK).sign(x, y, z + 0.085, w, h, text, { paper: '#fff4dc', ink: '#3a3050', ...more })

// ---- The Unfinished Game -----------------------------------------------------------------
// Nobody may touch a piece before the other one has moved. Both have waited since the spring.
const SQUARE = 2.4, on = i => (i - 3.5) * SQUARE
// How high each stands, from the rook to the king: a stair of hops.
const TALL = { pawn: 0.95, rook: 1.8, knight: 2.65, bishop: 3.5, queen: 4.35, king: 5.2 }
function piece(k, kind, x, z, c, turn) {
  const h = TALL[kind], d = c === 'fbf3e2' ? 'e2cfa8' : '55404e'
  k.within(x, 0.3, z, turn, k => {
    k.lathe(0, 0, 0, kind === 'pawn' ? [[0.74, 0], [0.74, 0.12], [0.5, 0.26], [0.36, 0.5], [0.6, 0.62]] : [[0.98, 0], [0.98, 0.16], [0.72, 0.34], [0.5, h * 0.5], [0.52, h - 0.5], [0.86, h - 0.26]], c, { sides: 14 }).lathe(0, 0.12, 0, [[kind === 'pawn' ? 0.75 : 1, 0], [kind === 'pawn' ? 0.72 : 0.96, 0.08]], d, { sides: 14 })
    if (kind === 'pawn') k.ball(0, 0.66, 0, 0.5, c, { sides: 12, tall: 0.62 })
    else k.lathe(0, h - 0.28, 0, [[0.86, 0], [0.92, 0.1], [0.92, 0.28], [0, 0.28]], c, { sides: 14 })
    // Every one of them is a dog, of course.
    const r = kind === 'pawn' ? 0.5 : 0.66, y = kind === 'pawn' ? 0.62 : h * 0.62
    k.ball(0, y, r * 0.8, r * 0.5, d, { sides: 9, tall: 0.8 }).ball(0, y + r * 0.24, r * 1.24, r * 0.16, INK, { sides: 7 }); for (const s of [-1, 1]) k.ball(s * r * 0.42, y + r * 0.42, r * 0.8, r * 0.15, INK, { sides: 7 }).within(s * r * 0.85, y + r * 0.5, 0, 0, k => k.board([[-0.2 * r, -0.7 * r], [0.2 * r, -0.7 * r], [0.26 * r, 0.3 * r], [-0.26 * r, 0.3 * r]], -0.1, 0.12, d), { roll: s * 14 })
    if (kind === 'rook') for (let i = 0; i < 6; i++) k.within(0, h, 0, i * 60, k => k.box(0, 0, 0.78, 0.42, 0.26, 0.26, c, { bevel: 0.03 }))
    if (kind === 'knight') k.board([[-0.06, 0], [0.06, 0], [0.5, 0.5], [0.4, 0.62], [-0.4, 0.62], [-0.5, 0.5]], 0.5, 0.62, d)
    if (kind === 'king' || kind === 'queen') for (let i = 0; i < 7; i++) { const a = i * 0.8976; k.ball(0.84 * sin(a), h + 0.08, 0.84 * cos(a), kind === 'king' ? 0.17 : 0.12, 'metal f2bc3c', { sides: 7 }) }
    k.solid(kind === 'pawn' ? -0.55 : -0.8, kind === 'pawn' ? -0.55 : -0.8, kind === 'pawn' ? 0.55 : 0.8, kind === 'pawn' ? 0.55 : 0.8, 0, h)
  })
}
function chess(shell, inside) {
  inside.indoor = 0
  const W = 'fbf3e2', B = '3a2c38'
  shell.box(0, -0.4, 0, 21, 0.68, 21, 'planks 7a4a34', { bevel: 0.05, solid: true }).box(0, 0.26, 0, 19.2, 0.04, 19.2, 'f0e2c4', { bevel: 0, solid: true })
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (i + j & 1) { const x = on(i), z = on(j), s = SQUARE / 2; shell.face([x - s, 0.306, z + s], [x + s, 0.306, z + s], [x + s, 0.306, z - s], [x - s, 0.306, z - s], '7d9a5c') }
  const row = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']
  row.forEach((kind, i) => { if (i !== 5) piece(shell, kind, on(i), on(0), B, 0); if (i !== 1 && i !== 6) piece(shell, kind, on(i), on(7), W, 180) })
  // One move each. The horse is out, a bishop has seen something, one pawn is a pepper mill.
  for (let i = 0; i < 8; i++) { if (i !== 4) piece(shell, 'pawn', on(i), on(1), B, 0); if (i !== 3 && i !== 6) piece(shell, 'pawn', on(i), on(6), W, 180) }
  piece(shell, 'pawn', on(4), on(3), B, 0); piece(shell, 'pawn', on(3), on(4), W, 180); piece(shell, 'knight', on(5), on(5), W, 150); piece(shell, 'bishop', on(1), on(4), B, 90)
  shell.lathe(on(6), 0.3, on(6), [[0.6, 0], [0.62, 0.5], [0.4, 0.95], [0.52, 1.35]], 'grain 9a5a34', { sides: 12 }).ball(on(6), 1.8, on(6), 0.34, 'metal d8d4cc', { sides: 10 }).solid(on(6) - 0.55, on(6) - 0.55, on(6) + 0.55, on(6) + 0.55, 0.3, 1.95)
  spring(shell, on(4) - 0.5, on(0) - 0.5, on(4) + 0.5, on(0) + 0.5, 5.4, 5.55, 11); shell.ball(on(4), 5.42, on(0), 0.62, 'cloth d9483f', { sides: 12, tall: 0.42 })
  // The clock, with two faces that both say: you.
  shell.box(13, 0, 0, 1.3, 2.5, 5.4, 'planks 8a5a3a', { bevel: 0.08, solid: true })
  for (const z of [-1.3, 1.3]) { inside.within(12.32, 1.35, z, -90, k => { k.drum(0, 0, -0.04, 0.95, 0.08, WHITE, { tip: 90, sides: 22 }); k.within(0, 0, 0.09, 0, k => { for (let i = 0; i < 12; i++) k.box(0.78 * sin(i * PI / 6), 0.78 * cos(i * PI / 6) - 0.04, 0, 0.06, 0.08, 0.02, INK, { bevel: 0 }) }); k.bar([0, 0, 0.1], [0.1, 0.62, 0.1], 0.03, INK, 5).bar([0, 0, 0.1], [z > 0 ? 0.42 : -0.42, 0.1, 0.1], 0.04, 'd9483f', 5) }); shell.drum(13, 2.5, z, 0.3, z > 0 ? 0.3 : 0.12, 'metal f2bc3c', { sides: 12 }) }
  for (const [z, turn, name, look, lines] of [
    [-12.2, 0, 'Gambit', { coat: 'logo', glasses: 'round', neck: 'scarf', neckColour: 'plum', brows: 'cross' }, ['Do not hurry me. I have been about to move since April.', 'My king can throw you quite far. It is in the rules, near the end.', 'That pepper mill is a pawn. We do not talk about it.']],
    [12.2, 180, 'Rochade', { coat: 'cream', hat: 'straw', beard: 'moustache', hairColour: 'ash', brows: 'bushy' }, ['It is their move. It has been their move for a while now.', 'We had thirty-two pieces. Then we had a picnic.', 'If you win from up there, tell nobody. We are not ready.']]
  ]) { inside.within(0, 0, z, turn, k => { k.box(0, 0, 0, 1.3, 0.42, 0.7, 'planks 8a5a3a', { solid: true }).box(0, 0.42, -0.3, 1.3, 0.7, 0.1, 'planks 8a5a3a') }); inside.dog(0, z, turn, { name, look: tidy(look), doing: { sit: 0, loop: 'look', calm: true }, lines }, 0.42) }
  board(inside, -11.6, 1.1, 5, 1.8, 0.6, 'QUIET PLEASE\ngame in progress')
  inside.ware('Trophy', 12.9, 2.5, 0, { size: 1.2 }).ware('Mug', 1.3, 0.05, -12, { hue: '8a5fb0' }).ware('Mug', -1.3, 0.05, 12).ware('Cookie', on(5) + 0.4, 0.36, on(0)).ware(PARACHUTE, on(3), 4.8, on(0)).ware('Book', 1.7, 0.04, 12.3, { tip: 90, turn: 30 })
  arms(inside, CHESS, -12, -9, [['VILLAGE', 0, 100], ['PYRAMIDS', 60, 640], ['ALREADY GONE', RAIL[0], RAIL[1]]])
}

// ---- The Backwards Railway ---------------------------------------------------------------
// Forty metres of track, one train, and a timetable that is very sorry.
function railway(shell, inside) {
  inside.indoor = 0
  shell.box(0, -0.2, 0, 41, 0.32, 3.4, 'rock 9a9088', { bevel: 0.08, solid: true })
  for (let i = 0; i < 27; i++) shell.box(-19.5 + i * 1.5, 0.12, 0, 0.36, 0.09, 2.5, 'grain 6a4a34', { bevel: 0 })
  for (const s of [-1, 1]) { shell.box(0, 0.2, s * 0.8, 40.4, 0.13, 0.1, 'metal 8a8f98', { bevel: 0 }); for (const z of [-0.8, 0.8]) shell.box(s * 20.4, 0.12, z, 0.4, 1.1, 0.3, 'planks 8a4a34', { bevel: 0.02 }); shell.box(s * 20.2, 0.82, 0, 0.3, 0.4, 2.6, 'd9483f', { bevel: 0.03 }).solid(s * 20.4 - 0.3, -1.3, s * 20.4 + 0.3, 1.3, 0, 1.25) }
  // The engine looks the wrong way, and is happy with it.
  const wheels = (k, xs, r, c) => { for (const x of xs) for (const s of [-1, 1]) k.drum(x, 0.33 + r, s * 0.82 - 0.07, r, 0.14, c, { tip: 90, sides: 14 }).drum(x, 0.33 + r, s * 0.9 - 0.06, r * 0.3, 0.12, 'metal f2bc3c', { tip: 90, sides: 8 }) }
  shell.within(-9, 0, 0, 0, k => {
    const G = '3f8a6a'
    k.box(0.4, 0.7, 0, 7.2, 0.36, 2, 'd9483f', { bevel: 0.04 }).drum(-3.1, 2, 0, 0.98, 4.4, G, { roll: -90, sides: 18 }).drum(-3.3, 2, 0, 1.04, 0.24, INK, { roll: -90, sides: 18 })
    for (const x of [-1.9, -0.6, 0.7]) k.drum(x, 2, 0, 1.0, 0.1, 'metal f2bc3c', { roll: -90, sides: 18 })
    k.box(2.6, 1.06, 0, 2.6, 0.9, 2.2, G, { bevel: 0.05 }); for (const [x, z] of [[1.4, -1], [1.4, 1], [3.8, -1], [3.8, 1]]) k.box(x, 1.9, z, 0.16, 1.5, 0.16, G, { bevel: 0 }); k.box(2.6, 3.4, 0, 3.1, 0.18, 2.7, 'd9483f', { bevel: 0.06 })
    k.lathe(-2.4, 2.8, 0, [[0.34, 0], [0.3, 0.7], [0.62, 1.3], [0.62, 1.44], [0.42, 1.44], [0.38, 1.2], [0, 1.2]], INK, { sides: 14 }).ball(-0.7, 2.95, 0, 0.5, 'metal f2bc3c', { sides: 12, tall: 0.9 })
    // Its face: a dog, a little sooty.
    for (const s of [-1, 1]) k.ball(-3.36, 2.35, s * 0.4, 0.2, WHITE, { sides: 10 }).ball(-3.5, 2.36, s * 0.38, 0.1, INK, { sides: 8 }).within(-3.1, 2.75, s * 0.7, 90, k => k.board([[-0.3, 0], [0.3, 0], [s * 0.1, 0.75]], -0.08, 0.08, INK), { roll: 0 })
    k.ball(-3.4, 1.75, 0, 0.42, 'ecc998', { sides: 10, tall: 0.75 }).ball(-3.75, 1.9, 0, 0.14, INK, { sides: 7 })
    wheels(k, [-2.4, -0.7], 0.55, 'd9483f'); wheels(k, [2.6], 0.72, 'd9483f')
    k.solid(-3.4, -1, 1.3, 1, 0.3, 2.95).solid(1.3, -1.1, 3.9, 1.1, 0.3, 1.96).solid(1.05, -1.35, 4.15, 1.35, 3.4, 3.58)
    spring(k, -3, -0.6, -1.8, 0.6, 2.95, 4.15, 13)
  })
  // Two waggons: one for those who sit, one for those who do not want to.
  for (const [x, c, i] of [[-1.5, '3f7fbf', 0], [6.8, 'e8a02c', 1]]) shell.within(x, 0, 0, 0, k => {
    k.box(0, 0.7, 0, 7.4, 0.3, 2.3, INK, { bevel: 0.03, solid: true }).box(0, 1, -1.06, 7.2, 0.8, 0.12, c, { bevel: 0, solid: true })
    for (const s of [-1, 1]) k.box(s * 2.2, 1, 1.06, 2.8, 0.8, 0.12, c, { bevel: 0, solid: true }).box(s * 3.55, 1, 0, 0.12, 0.8, 2.1, c, { bevel: 0, solid: true })
    for (const u of [-3.5, 0, 3.5]) for (const s of [-1, 1]) if (u || s < 0) k.box(u, 1.8, s * 1.06, 0.12, 1.2, 0.12, WHITE, { bevel: 0 })
    k.box(0, 3, 0, 7.9, 0.16, 2.8, i ? 'd9483f' : 'f4e6d0', { bevel: 0.05, solid: true }); wheels(k, [-2.4, 2.4], 0.42, INK)
  })
  for (const [x, z, t] of [[-3.6, -0.55, 0], [-1.4, -0.55, 0], [1, -0.55, 0], [5, -0.55, 0], [8.6, -0.55, 0]]) inside.within(x, 1, z, t, k => k.box(0, 0, 0, 1.1, 0.4, 0.5, 'cloth 8a3a4a', { solid: true }).box(0, 0.36, -0.24, 1.1, 0.5, 0.1, 'cloth 8a3a4a').seat(0, 0.42, 0))
  // The platform, its roof, and a way up: trunks that wait to be sent.
  shell.box(1.5, -0.2, 3.7, 17, 0.9, 3.4, 'slabs c8b8a4', { bevel: 0.05, solid: true }).box(1.5, 3.2, 4.4, 13, 0.16, 2.6, 'tiles b5503f', { bevel: 0.03, solid: true }); shell.solid(10, 3, 11.4, 4.4, -0.2, 0.36)
  for (const x of [-4.4, -0.4, 3.4, 7.4]) shell.bar([x, 0.7, 4.8], [x, 3.2, 4.8], 0.08, '3f8a6a', 8)
  shell.box(10.7, -0.2, 3.7, 1.4, 0.56, 2, 'planks 9a6a42', { bevel: 0.02 })
  for (const [x, z, h, c] of [[8.4, 4.8, 0.85, '8a5a3a'], [7.3, 5.05, 1.7, '9a4a3a']]) inside.box(x, 0.7, z, 1, h, 0.9, `planks ${c}`, { solid: true, bevel: 0.04 }).box(x, 0.7 + h * 0.5, z + 0.46, 0.2, 0.14, 0.03, 'metal f2bc3c')
  inside.within(1.5, 2.75, 5.0, 0, k => k.box(0, -0.3, 0, 4.6, 0.6, 0.1, '2f4a6a').sign(0, 0, 0.06, 4.4, 0.5, 'ALREADY GONE', { as: 'enamel', paper: '#2f4a6a', ink: '#fff4dc' }).within(0, 0, -0.06, 180, k => k.sign(0, 0, 0, 4.4, 0.5, 'ALREADY GONE', { as: 'enamel', paper: '#2f4a6a', ink: '#fff4dc' })))
  inside.within(-3.2, 1.9, 5.1, 180, k => k.box(0, -0.65, -0.06, 1.9, 1.3, 0.08, INK).sign(0, 0, 0, 1.8, 1.2, 'TODAY\n08:15  late\n09:15  later\n10:15  latest\n11:15  ask the dog', { as: 'dots', paper: '#1c1a20', ink: '#ffb82e' }))
  bench(inside, 0.8, 5, 180, 0.7); 
  inside.dog(3.2, 3.3, 180, { name: 'Tock', look: tidy({ coat: 'ginger', hat: 'cap', hatColour: 'coral', top: 'vest', topColour: 'navy', bottom: 'trousers', bottomColour: 'navy', beard: 'moustache', hairColour: 'ink' }), doing: { loop: 'talk' }, lines: ['Every train is late since Tuesday. This one is so late that it is early for tomorrow.', 'All aboard! No, do not hurry. No. Really.', 'It goes backwards. That way one always sees where one has been.', 'Stand on the chimney if you want the express.'] }, 0.7)
  board(inside, -21.6, 1.2, 2.4, 1.5, 0.5, 'END OF THE LINE'); board(inside, 21.6, 1.2, 2.4, 1.5, 0.5, 'START OF THE LINE\n(also the end)')
  inside.ware('Teapot', -6.1, 1.98, 0.7).ware('Letter', 1.1, 1.42, -0.5, { tip: 90 }).ware('Hat', 5, 1.42, -0.5, { hue: '3f7fbf' }).ware('Loaf', 8.4, 1.56, 4.8).ware(RADIO, 0, 0.75, 5).ware(PARACHUTE, -6.4, 3.74, 0).ware(BINOCULARS, 1.5, 3.42, 4.4)
  arms(inside, RAIL, 12.6, 6, [['CHESS', CHESS[0], CHESS[1]], ['SANDCASTLE', 60, 950], ['VILLAGE', 0, 100]])
}

// ---- The Island That Points, and the one that points back --------------------------------
const pointing = (from, to, name, c, words, dog) => (shell, inside) => {
  inside.indoor = 0
  const a = atan2(to[0] - from[0], to[1] - from[1]), u = sin(a), w = cos(a), D = 'a88a70', q = [u, w], p = (d, side = 0) => [d * u + side * w, d * w - side * u]
  // An arm out of the ground, a cuff, a paw as big as a house, one finger.
  shell.lathe(0, -0.6, 0, [[4.4, 0], [2.5, 1.5], [1.9, 5], [2.1, 8.4]], c, { sides: 14 }).lathe(0, 5.4, 0, [[2.1, 0], [2.7, 0.2], [2.7, 1.3], [2.1, 1.5]], 'cloth f4e6d0', { sides: 14 }).ball(0, 9.6, 0, 2.9, c, { sides: 16, tall: 0.85 })
  shell.solid(-1.7, -1.7, 1.7, 1.7, -0.6, 8).solid(-2, -2, 2, 2, 8, 11.9)
  shell.bar([1.6 * u, 10.6, 1.6 * w], [9.2 * u, 10.9, 9.2 * w], 1.05, c, 12).ball(9.2 * u, 10.9, 9.2 * w, 1.08, c, { sides: 12 }).ball(9.9 * u, 11.25, 9.9 * w, 0.55, INK, { sides: 9, tall: 0.6 })
  for (let d = 2; d < 10; d += 0.8) shell.solid(d * u - 0.72, d * w - 0.72, d * u + 0.72, d * w + 0.72, 10.6 + d * 0.03, 11.68 + d * 0.03)
  for (const s of [-1.7, 0, 1.7]) { const [x, z] = p(2.4, s); shell.ball(x, 8.7, z, 1.02, c, { sides: 10 }) }
  { const [x, z] = p(0.6, 2.9); shell.ball(x, 9.4, z, 1.05, c, { sides: 10, tall: 1.2 }) }
  // Up on mushrooms, round the arm.
  for (let i = 0; i < 13; i++) { const t = a + PI + i * 0.55; mushroom(shell, 4.6 * sin(t), 0, 4.6 * cos(t), 0.95, 0.35 + i * 0.86, [GOLDEN, LILAC][i & 1], i, { spots: false, lean: [0.03 * sin(i), 0.03 * cos(i)] }) }
  const by = (t, r, make) => inside.within(r * sin(a + t), 0, r * cos(a + t), (a + t) * 180 / PI, make)
  by(2.2, 7.4, k => board(k, 0, 1.2, 0, 1.7, 0.5, words)); by(-2.4, 7.4, k => k.dog(0, 0, 0, dog)); by(0, 6.6, k => { chest(k, 0, 0, 0, 0); k.ware('Pear', 0.3, 0.52, 0) })
  inside.ware(BINOCULARS, 0.5, 11.95, 0.5).ware(PARACHUTE, -0.7, 12.04, -0.6).ware('Globe', 0.8, 11.92, -0.7)
  arms(inside, from, 7.5 * sin(a + 1.4), 7.5 * cos(a + 1.4), [['THAT WAY', to[0], to[1]], [name, ...(name === 'PICNIC' ? [880, 175] : [60, 950])]])
}

// ---- The Message in the Bottle -----------------------------------------------------------
// It asked for help. It never said that the cork was out.
function bottle(shell, inside) {
  inside.indoor = 0
  const G = 'glass a8dcc8', R = 3.2, Y = 2.7, rib = 'metal bfeadb'
  // The belly lies along x. What is below is glass, what is above only its shine.
  const at = (r, a, x) => [x, Y + r * cos(a), r * sin(a)]
  const line = [[-8, 0.6], [-8, R], [4, R], [6.4, 1.6], [9, 1.35]]
  for (let n = 1; n < 4; n++) for (let i = 0; i < 8; i++) { const a = 1.95 + i * 0.298, b = a + 0.298, [x0, r0] = line[n], [x1, r1] = line[n + 1]; shell.face(at(r0, a, x0), at(r0, b, x0), at(r1, b, x1), at(r1, a, x1), G).face(at(r1, a, x1), at(r1, b, x1), at(r0, b, x0), at(r0, a, x0), G) }
  for (const [x, r] of [[-8, R], [-5, R], [-2, R], [1, R], [4, R], [6.4, 1.6], [9, 1.35]]) for (let i = 0; i < 13; i++) { const a = -1.95 - 0.38 + i * 0.3583, b = a + 0.3583; shell.bar(at(r, a, x), at(r, b, x), x === 9 ? 0.16 : 0.06, rib, 5) }
  for (const a of [-1.2, -0.4, 0.4, 1.2]) for (let n = 1; n < 4; n++) shell.bar(at(line[n][1], a, line[n][0]), at(line[n + 1][1], a, line[n + 1][0]), 0.05, rib, 5)
  shell.drum(-8.1, Y, 0, R, 0.16, G, { roll: -90, sides: 20 }).solid(-8.3, -R, -7.9, R, 0, 5.8)
  // Sand for a floor, water for a sea, and a neck to walk in through.
  shell.box(-1.9, 0.2, 0, 11.6, 0.5, 4.2, 'cloth e8cf98', { bevel: 0.1, solid: true }).box(6.6, 1.1, 0, 5.4, 0.4, 1.7, G, { bevel: 0.05, solid: true }).box(4.3, 0.7, 0, 0.9, 0.4, 1.7, 'cloth e8cf98', { solid: true })
  for (const s of [-1, 1]) shell.solid(-8, s * 2.75 - 0.2, 4.2, s * 2.75 + 0.2, 0, 3.4).solid(4.2, s * 1.4 - 0.2, 9, s * 1.4 + 0.2, 1, 2.6)
  dome(shell, -2, 0, 0, 0.01, { n: 1 }); shell.solid(-7.8, -1, 4, 1, 5.75, 5.95)
  shell.box(9.9, 0, 0, 1.4, 0.75, 1.8, 'planks c89a64', { solid: true }).box(11, 0, 0, 1.2, 0.36, 1.8, 'planks c89a64', { solid: true })
  shell.lathe(12.5, 0.9, -3.6, [[0, 0], [1.1, 0], [1.3, 1.7], [0, 1.7]], 'grain c8a070', { sides: 14, tip: 76 }).solid(11.6, -4, 13.4, -2, 0, 1.9)
  // The ship.
  shell.within(-2.6, 0.7, 0, 0, k => {
    k.lathe(0, 0.95, 0, [[0, -2.9], [0.7, -2.4], [1.05, -1], [1.05, 1], [0.6, 2.4], [0, 3]], 'planks 9a5a34', { sides: 14, tip: 90, turn: 90, flat: 0.8 }).box(0, 1, 0, 4.6, 0.14, 1.5, 'planks c89a64', { bevel: 0, solid: true }).solid(-2.3, -0.8, 2.3, 0.8, 0, 1)
    for (const [x, h] of [[-0.9, 3.4], [1, 2.9]]) k.bar([x, 1, 0], [x, 1 + h, 0], 0.06, OAK, 6)
    for (const [x, y, s] of [[-0.9, 1.9, 1.5], [-0.9, 3.05, 1], [1, 1.8, 1.25]]) k.within(x, y, 0, 90, k => k.board([[-s * 0.62, 0], [s * 0.62, 0], [s * 0.48, s * 0.66], [-s * 0.48, s * 0.66]], -0.03, 0.03, 'cloth fbf3e2')).bar([x, y + s * 0.68, -s * 0.55], [x, y + s * 0.68, s * 0.55], 0.035, OAK, 5)
    k.within(1, 4, 0, 0, k => k.board([[0, 0], [0.7, 0.2], [0, 0.4]], -0.02, 0.02, 'd9483f'))
  })
  inside.box(1.5, 0.7, 1.4, 0.5, 0.42, 0.5, 'planks 9a6a42', { solid: true })
  inside.dog(1.6, 0.2, 90, { name: 'Cork', look: tidy({ coat: 'cream', hat: 'cap', hatColour: 'navy', top: 'stripes', topColour: 'sky', beard: 'goatee', hairColour: 'ink' }), doing: { wave: 1 }, lines: ['At last! I wrote three hundred letters. In which order did you read them?', 'Out? Through the neck? Well. That was always there, yes.', 'I built the ship first. Then I built the bottle round it. That is the whole trick.', 'I shall leave tomorrow. The light is so nice in here.'] }, 0.7)
  // The letters came back. All of them.
  for (const [i, [x, z]] of [[6, 5.5], [2.4, 6.6], [-3, 5.8], [9.6, 4], [-7.4, 5.6], [-10.4, 1.5], [5, -6]].entries()) { shell.within(x, 0.22, z, i * 53, k => k.lathe(0, 0, 0, [[0, -0.5], [0.24, -0.5], [0.24, 0.25], [0.09, 0.45], [0.09, 0.68]], ['glass 8fd0b0', 'glass b8dcf0', 'glass d8c890'][i % 3], { sides: 9, tip: 90 })) }
  for (const [x, z, t] of [[5.4, 5.2, 0], [1.6, 6.2, 60], [-2.6, 6.4, 130]]) inside.ware('Letter', x, 0.07, z, { tip: 90, turn: t })
  inside.ware('Bottle', 1.5, 1.14, 1.4).ware('Pencil', 1.7, 1.16, 1.3, { tip: 90 }).ware(LIGHTER, -4, 1.88, 0.3).ware('Book', -5.8, 0.74, 1.2, { tip: 90, turn: 40 })
  board(inside, 7.4, 1.1, 5.6, 1.7, 0.6, 'HELP!\n(please knock)')
  arms(inside, BOTTLE, 11, 3.4, [['SALTPAW', 1066, -130], ['PICNIC', 880, 175], ['LIGHT FOUR', 1260, -300]])
}

// ---- Grandma's Other House ---------------------------------------------------------------
// The wind took the roof, then the walls. She kept the good chair.
function parlour(shell, inside) {
  inside.indoor = 0
  const C = 'cloth c8605a', D = 'cloth a84a4a'
  shell.box(0, -0.3, 0, 19, 0.42, 16, 'planks b0784a', { bevel: 0.05, solid: true }).drum(0, 0.12, 1, 5.4, 0.05, 'cloth 4f8a8a', { sides: 26, bevel: 0 }).drum(0, 0.17, 1, 4.5, 0.02, 'cloth f0dcae', { sides: 26, bevel: 0 }).drum(0, 0.19, 1, 3.6, 0.02, 'cloth c8605a', { sides: 24, bevel: 0 })
  // One wall is left, with its window, its clock and its paper with bones.
  shell.box(-6.4, 0.12, -7.6, 5, 9, 0.5, 'plaster e8d8b0', { bevel: 0.04, solid: true }).box(3.6, 0.12, -7.6, 9.6, 9, 0.5, 'plaster e8d8b0', { bevel: 0.04, solid: true }).box(-2.6, 0.12, -7.6, 2.8, 2.4, 0.5, 'plaster e8d8b0', { bevel: 0, solid: true }).box(-2.6, 7, -7.6, 2.8, 2.12, 0.5, 'plaster e8d8b0', { bevel: 0, solid: true }).box(-0.3, 0.12, -7.28, 17.4, 0.7, 0.16, OAK, { bevel: 0.03 })
  for (const x of [-4, -2.6, -1.2]) shell.box(x, 2.5, -7.5, 0.16, 4.6, 0.4, WHITE, { bevel: 0 }); shell.box(-2.6, 4.7, -7.5, 2.8, 0.16, 0.4, WHITE, { bevel: 0 }).box(-2.6, 2.4, -7.2, 3.4, 0.16, 1.1, WHITE, { bevel: 0.03, solid: true })
  for (const [x, w] of [[-4.6, 1.1], [-0.6, 1.1]]) shell.box(x, 2.1, -7.15, w, 5.3, 0.16, 'cloth 6f9fc0', { bevel: 0.05 })
  inside.within(5.6, 5.6, -7.33, 0, k => k.box(0, -1.2, 0, 2.6, 2.4, 0.1, 'metal c99a3c').sign(0, 0, 0.06, 2.2, 2, 'cat', { draw: 'poster' }))
  inside.within(1.8, 6.4, -7.3, 0, k => { k.drum(0, 0, -0.06, 1, 0.12, OAK, { tip: 90, sides: 20 }).drum(0, 0, 0.02, 0.84, 0.08, WHITE, { tip: 90, sides: 20 }).bar([0, 0, 0.12], [0, 0.6, 0.12], 0.03, INK, 5).bar([0, 0, 0.12], [0.36, 0.2, 0.12], 0.04, INK, 5).box(0, -2.3, 0, 0.1, 1.4, 0.04, 'metal c99a3c').drum(0, -2.5, 0, 0.3, 0.08, 'metal f2bc3c', { tip: 90, sides: 12 }) })
  // The good chair. She is up there.
  shell.box(0, 0.12, -3.6, 5.2, 2.1, 4.4, D, { bevel: 0.2, solid: true }).box(0, 2.2, -3.3, 3.6, 0.7, 3.8, C, { bevel: 0.28, solid: true }).box(0, 1.6, -5.5, 5.2, 5.4, 1.1, C, { bevel: 0.35, solid: true })
  for (const s of [-1, 1]) shell.box(s * 2.4, 1.4, -3.4, 1.1, 2.3, 4.4, C, { bevel: 0.35, solid: true }); spring(shell, -2, -6, 2, -5, 6.6, 7.05, 11.5)
  // Up on what she has read: three books, a footstool, a biscuit tin.
  for (const [x, y, z, w, h, d, c] of [[4.2, 0.12, 1.6, 2.2, 0.72, 1.6, '4f7fae'], [4.3, 0.12, -0.6, 2.1, 0.84, 1.5, 'd9a03c'], [4.2, 0.96, -0.6, 1.9, 0.8, 1.4, '5f9a5a'], [4.4, 0.12, -2.8, 2, 2.62, 1.8, 'b0503f']]) shell.box(x, y, z, w, h, d, c, { bevel: 0.06, solid: true }).box(x, y + h * 0.16, z + 0.03, w * 0.94, h * 0.68, d + 0.02, 'f4ead2', { bevel: 0 })
  inside.sign(4.4, 1.5, -1.85, 1.5, 0.5, 'BISCUITS\n(buttons)', { as: 'enamel', font: 'diner', paper: '#b0503f', ink: '#fff0d0' })
  // A lamp as high as a tree, slippers to sleep in, a ball of wool that got away.
  shell.drum(-5.6, 0.12, -4.6, 1.2, 0.24, 'metal c99a3c', { sides: 18 }).bar([-5.6, 0.3, -4.6], [-5.6, 9, -4.6], 0.13, 'metal c99a3c', 8).lathe(-5.6, 8.6, -4.6, [[2.1, 0], [1.2, 2.2]], 'glow ffd890', { sides: 18 }).lathe(-5.6, 8.6, -4.6, [[1.18, 2.18], [2.08, 0.02]], 'glow fff0c8', { sides: 18 }).solid(-5.75, -4.75, -5.45, -4.45, 0, 10.5)
  for (const [x, z, t] of [[-2.2, 4.6, 12], [0.2, 5.1, -8]]) shell.within(x, 0.12, z, t, k => k.box(0, 0, 0, 1.5, 0.18, 3, 'cloth 7a5a80', { bevel: 0.06 }).ball(0, 0.3, 0.75, 0.86, 'cloth 9a78a4', { sides: 12, tall: 0.75, flat: 0.95 }).ball(0, 0.85, 1.1, 0.3, 'fff4e8', { sides: 8 })).solid(x - 0.7, z + 0.1, x + 0.7, z + 1.5, 0.12, 0.85)
  shell.ball(6.4, 1.1, 4.6, 1, 'cloth e88fb0', { sides: 16 }); spring(shell, 5.7, 3.9, 7.1, 5.3, 0.1, 1.9, 9.5); for (const [t, r] of [[20, 0], [70, 40], [120, 80]]) shell.within(6.4, 1.1, 4.6, t, k => k.lathe(0, 0, 0, [[1.0, -0.05], [1.04, 0], [1.0, 0.05]], 'cloth d9708f', { sides: 18 }), { roll: r })
  for (let i = 0; i < 9; i++) inside.bar([5.6 - i * 0.75, 0.2, 4.6 + 0.5 * sin(i * 1.3)], [4.85 - i * 0.75, 0.2, 4.6 + 0.5 * sin((i + 1) * 1.3)], 0.04, 'cloth d9708f', 5)
  inside.dog(-0.7, -3.4, 0, { name: 'Nana', look: tidy({ coat: 'silver', glasses: 'round', hair: 'bun', hairColour: 'ash', neck: 'scarf', neckColour: 'rose', top: 'hoodie', topColour: 'plum', cheeks: 'blush' }), doing: { sit: 1, calm: true, nod: 1 }, lines: ['Wipe your paws, dear. No, not on the island.', 'The other house is for visitors. This one is for when they stay.', 'The wind took the roof. It never brings anything back, that one.', 'You are too thin. Have a button.'] }, 2.9)
  inside.ware('Cookie', 0.9, 2.95, -2.6).ware('Mug', 1.2, 2.93, -3.2, { hue: 'e88fb0' }).ware('Teapot', -2.4, 3.72, -2.6, { hue: '6f9fc0' }).ware('Donut', 4.4, 2.8, -2.8).ware('Flowers', -2.6, 2.56, -7.1).ware(PARACHUTE, 2.4, 3.86, -3.6)
  arms(inside, ROOM, -8.4, 6.6, [['HER FIRST HOUSE', 0, 100], ['DRIVE-IN', 900, -290], ['BARKWOOD', 330, -690]])
}

// ---- The Yeti's Laundry ------------------------------------------------------------------
function laundry(shell, inside) {
  inside.indoor = 0
  const H = 7.4, sag = x => H - 0.9 * (1 - (x / 9) ** 2)
  for (const s of [-1, 1]) { shell.lathe(s * 9, -0.4, 0, [[0.5, 0], [0.3, 0.8], [0.24, 9]], 'grain 8a6a4c', { sides: 9 }).bar([s * 9, 7.6, -1.5], [s * 9, 7.6, 1.5], 0.14, 'grain 8a6a4c', 6).solid(s * 9 - 0.25, -0.25, s * 9 + 0.25, 0.25, 0, 8.6).box(s * 7.9, H - 0.1, 0, 1.7, 0.14, 1.5, 'planks a8794c', { solid: true }).bar([s * 9, 6.2, 0], [s * 7.3, 7.3, 0], 0.08, OAK, 5); for (const z of [-1.3, 1.3]) shell.bar([s * 9, 7.6, z], [s * 13.4, 0, z * 1.7], 0.03, 'f4e6d0', 4) }
  // A line that a dog can walk, with what hangs from it.
  for (let i = 0; i < 14; i++) { const a = -7.1 + i * 14.2 / 14, b = a + 14.2 / 14; shell.bar([a, sag(a), 0], [b, sag(b), 0], 0.07, 'f4e6d0', 5); shell.solid(a, -0.3, b, 0.3, sag((a + b) / 2) - 0.14, sag((a + b) / 2) + 0.05) }
  const hang = (x, make) => { shell.within(x, sag(x) - 0.05, 0, 0, make, { tip: 5 * sin(x) }); for (const s of [-1, 1]) shell.box(x + s * 0.5, sag(x) - 0.25, 0, 0.12, 0.42, 0.2, ['d9483f', '3f7fbf', 'f2bc3c'][abs(x | 0) % 3], { bevel: 0 }) }
  const sock = (c, d) => k => k.board([[-0.55, -2.4], [0.55, -2.4], [0.55, 0], [-0.55, 0]], -0.07, 0.07, `cloth ${c}`).board([[-0.55, -3.3], [1.1, -3.3], [1.45, -2.95], [1.1, -2.4], [-0.55, -2.4]], -0.07, 0.07, `cloth ${d}`).box(0, -0.5, 0, 1.14, 0.4, 0.18, `cloth ${d}`, { bevel: 0 })
  hang(-5.8, sock('5f9ac8', 'f4f0e6')); hang(5.7, sock('5fae7a', 'f2bc3c')); hang(3.6, sock('d9708f', '8a5fb0'))
  hang(-2.8, k => { k.board([[-1.2, -0.5], [1.2, -0.5], [1.2, 0], [-1.2, 0]], -0.08, 0.08, 'cloth f4f0e6').board([[-1.3, -2.1], [0, -1.3], [0, -0.5], [-1.2, -0.5]], -0.07, 0.07, 'cloth f4f0e6').board([[0, -1.3], [1.3, -2.1], [1.2, -0.5], [0, -0.5]], -0.07, 0.07, 'cloth f4f0e6'); for (const [x, y] of [[-0.8, -0.9], [0.7, -1.1], [0.1, -0.8], [-0.9, -1.6], [0.9, -1.7]]) k.within(x, y, 0.09, 0, k => k.ball(-0.09, 0, 0, 0.07, 'd9483f', { sides: 6 }).ball(0.09, 0, 0, 0.07, 'd9483f', { sides: 6 }).ball(0, -0.09, 0, 0.09, 'd9483f', { sides: 6 })) })
  hang(0.6, k => { k.board([[-1.1, -3.6], [1.1, -3.6], [1.1, 0], [-1.1, 0]], -0.08, 0.08, 'cloth c8504a'); for (const s of [-1, 1]) k.within(s * 1.1, -0.4, 0, 0, k => k.board([[-0.4, -2.2], [0.4, -2.2], [0.4, 0.3], [-0.4, 0.3]], -0.06, 0.06, 'cloth c8504a'), { roll: s * 14 }); for (const y of [-1, -1.8, -2.6]) k.ball(0, y, 0.1, 0.11, INK, { sides: 7 }) })
  shell.vine(-10.0, 0, 0, H + 0.04, 8.3, [-1, 0], 1.9).bar([-9, 8.3, 0], [-10.1, 8.3, 0], 0.08, OAK, 5)
  // A tub, a mangle, and a heap that is still warm.
  shell.lathe(1.2, 0, 5.2, [[0, 0.1], [1.7, 0.1], [2, 1.1], [2.1, 1.1], [1.8, 0], [0, 0]].slice(1, 5), 'planks 9a6a42', { sides: 18 }).drum(1.2, 0.85, 5.2, 1.86, 0.06, 'wet 9fd0e0', { sides: 18, bevel: 0 }).solid(-0.3, 3.7, 2.7, 6.7, 0, 0.9)
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1.5 * sqrt(i / 9); shell.ball(1.2 + r * sin(a), 0.98, 5.2 + r * cos(a), 0.36 + 0.12 * (i % 3), 'f4fbff', { sides: 8 }) }
  for (const [x, y, z, r, c] of [[-3.4, 0.7, 3.6, 1.7, 'f4f0e6'], [-4.6, 0.5, 4.6, 1.2, '5f9ac8'], [-2.2, 0.5, 4.4, 1.2, 'd9708f'], [-3.5, 0.5, 5.2, 1.2, 'f2bc3c']]) shell.ball(x, y, z, r, `cloth ${c}`, { sides: 11, tall: 0.62 }); shell.ball(-3.3, 0.25, 6.6, 1, 'cloth 5fae7a', { sides: 11, tall: 0.62 }).solid(-4, 5.9, -2.6, 7.3, 0, 0.8); spring(shell, -4.7, 2.5, -2.1, 5.7, 0, 1.55, 12)
  inside.dog(4.2, 4.6, -20, { name: 'Fluff', look: tidy({ coat: 'cream', marks: 'plain', hair: 'long', hairColour: 'cream', beard: 'beard', brows: 'bushy', weight: 1 }), doing: { loop: 'talk' }, lines: ['A yeti? Here? No, no. These are simply very large socks.', 'They have looked for me for a hundred years. Nobody thought of asking at the laundry.', 'I had six of each. The mountain eats one a week. Always the left.', 'You may walk on the line. Please do not wear the trousers.'] })
  board(inside, 6.4, 1.1, 3.4, 1.6, 0.6, 'LOST: 1 SOCK\nsize 212')
  inside.within(-7, 0, 4.4, 30, k => k.box(0, 0, 0, 1.2, 0.5, 0.8, 'planks c89a64', { bevel: 0.03 }).sign(0, 0.26, 0.41, 0.9, 0.3, 'SINGLES')); inside.solid(-7.6, 3.9, -6.4, 4.9, 0, 0.5)
  inside.ware('Cloth', -7, 0.52, 4.4, { hue: 'd9483f' }).ware('Cloth', -6.8, 0.6, 4.3, { hue: '5fae7a' }).ware('Brush', 3.6, 0.05, 6.4, { tip: 90 }).ware('Mug', 5, 0.03, 5.6).ware(PARACHUTE, 7.9, H + 0.2, 0.3).ware('Teddy', 7.6, H + 0.06, -0.4)
  arms(inside, WASH, 8.6, -5.4, [['HOWLHORN', -330, -690], ['LIGHT ONE', -1235, -200], ['TOP OF THE TOP', -243, -900]])
}

// ---- The Observatory ---------------------------------------------------------------------
// It looks for a planet with dogs on it. It found one. Someone there is waving.
function observatory(shell, inside) {
  inside.indoor = 0
  const S = 'plaster ece4d4', B = 'metal 5a86a8'
  shell.drum(0, -0.4, 0, 5, 4.8, S, { sides: 24, bevel: 0.08 }).lathe(0, 4.1, 0, [[5.1, 0], [5.6, 0.12], [5.6, 0.36], [5, 0.42]], 'planks a8794c', { sides: 24 }).lathe(0, 0.9, 0, [[5.01, 0], [5.06, 0.05], [5.06, 0.3], [5.01, 0.36]], '5a86a8', { sides: 24 })
  shell.solid(-4.6, -2.4, 4.6, 2.4, -0.4, 4.46).solid(-2.4, -4.6, 2.4, 4.6, -0.4, 4.46).solid(-3.7, -3.7, 3.7, 3.7, -0.4, 4.46)
  // The dome has a slit, and out of the slit looks the great eye.
  for (let i = 0; i < 20; i++) { if (i === 0 || i === 19) continue; const a = i * PI / 10 - 0, b = a + PI / 10, at = (t, h) => [4 * cos(h) * sin(t), 4.4 + 4 * sin(h), 4 * cos(h) * cos(t)]; for (let j = 0; j < 4; j++) { const p = j * PI / 8, q = p + PI / 8; shell.face(at(a, p), at(b, p), at(b, q), at(a, q), i % 2 ? B : 'metal 6a96b8') } }
  shell.solid(-2.8, -2.8, 2.8, 2.8, 4.4, 7).box(0, 4.4, 1.6, 2.2, 0.6, 3, INK, { bevel: 0 })
  shell.within(0, 6.3, 1.2, 0, k => k.drum(0, 0, 0, 0.72, 3.2, 'metal f2bc3c', { sides: 16 }).drum(0, 3.1, 0, 0.92, 2.2, 'metal 3a4a6a', { sides: 16 }).drum(0, 5.3, 0, 0.98, 0.14, 'metal f2bc3c', { sides: 16 }).drum(0, 5.42, 0, 0.82, 0.05, 'glow bfe8ff', { sides: 16 }), { tip: 52 })
  // Round it goes a stair of stars.
  for (let i = 0; i < 6; i++) { const a = 1.3 + i * 0.42, x = 6.3 * sin(a), z = 6.3 * cos(a), h = 0.7 + i * 0.74; shell.drum(x, 0, z, 0.2, h - 0.2, STEEL, { sides: 7 }); shell.within(x, h - 0.22, z, i * 30, k => { const s = []; for (let n = 0; n < 5; n++) { const p = r => t => [r * sin(t), r * cos(t)], [u, v] = p(1.15)(n * 1.2566), [c, d] = p(0.56)(n * 1.2566 + 0.6283), [e, f] = p(0.56)(n * 1.2566 - 0.6283); k.face([0, 0.22, 0], [e, 0.2, f], [u, 0.2, v], [c, 0.2, d], 'glow ffe08a') } k.lathe(0, 0, 0, [[0.2, 0], [0.62, 0.18]], 'metal f2bc3c', { sides: 10 }) }).solid(x - 0.7, z - 0.7, x + 0.7, z + 0.7, h - 0.3, h) }
  ring(22, 5.35, (x, z, i) => { if (i < 15 || i > 18) inside.bar([x, 4.5, z], [x, 5.2, z], 0.03, 'metal f2bc3c', 4) })
  inside.box(0, 0, 4.92, 1.2, 1.9, 0.24, 'planks 5a4634', { bevel: 0.04 }).within(0, 2.6, 5.05, 0, k => k.sign(0, 0, 0, 2.6, 0.5, 'PLEASE LOOK UP', { as: 'dots', paper: '#2c3a5a', ink: '#ffe08a', glow: true }))
  // The planets, in the order they were found under the sofa.
  let far = 7.4; for (const [r, c, n] of [[0.95, 'glow ffc850', 'SUN'], [0.3, 'c8a080', 'ONE'], [0.42, '6a9ad0', 'US'], [0.36, 'd0705a', 'RED'], [0.72, 'e0b888', 'BIG']]) { far += r; shell.ball(far, r + 0.3, 6 - far * 0.2, r, c, { sides: 12 }).bar([far, 0, 6 - far * 0.2], [far, 0.35, 6 - far * 0.2], 0.05, STEEL, 5); far += r + 0.35 }
  inside.dog(4.6, 1.4, 80, { name: 'Nebula', look: tidy({ coat: 'logo', glasses: 'round', eyes: 'starry', neck: 'scarf', neckColour: 'navy', hair: 'tuft' }), doing: { loop: 'look', calm: true }, lines: ['I found a planet with a dog on it! It has a telescope too. It waves whenever I wave.', 'Go straight on for three kilometres and you are behind yourself. I have the numbers.', 'The moon is kept in a tree at night. By day. One of the two.', 'There are more stars than balls. I checked twice, I was so sad.'] }, 4.47)
  inside.ware(BINOCULARS, 5, 4.5, -0.9).ware('Globe', 4.2, 4.48, -2.1).ware('Mug', 4.9, 4.48, 2.3, { hue: '3a4a6a' }).ware(PARACHUTE, 3.3, 4.6, 3.4).ware('Book', 1.6, 0.04, 6.2, { tip: 90, turn: 20 })
  arms(inside, SKYEYE, -4, 7.6, [['THE BUS', -900, 360], ['BONGO BEND', -905, 146], ['PYRAMIDS', 60, 640]])
}
const ring = (n, r, make) => { for (let i = 0; i < n; i++) make(r * sin(i * 2 * PI / n), r * cos(i * 2 * PI / n), i) }

// ---- The Great Chewed Tree ---------------------------------------------------------------
// Someone began, a long time ago, and is still full.
function chewed(shell, inside) {
  inside.indoor = 0
  const T = 'grain 8a6444', W = 'grain ecc890'
  shell.lathe(0, -0.5, 0, [[4.4, 0], [3.5, 1], [3.2, 2]], T, { sides: 14 }).lathe(0, 1.5, 0, [[3.2, 0], [1.5, 1.7], [1.25, 2.3], [1.6, 3], [3, 4.5]], W, { sides: 14 }).lathe(0, 6, 0, [[3, 0], [2.7, 3], [2.4, 12], [3, 16]], T, { sides: 14 })
  shell.solid(-2.3, -2.3, 2.3, 2.3, -0.5, 1.6).solid(-1.1, -1.1, 1.1, 1.1, 1.6, 5.2).solid(-1.9, -1.9, 1.9, 1.9, 5.2, 19)
  // Marks of teeth, all in one size.
  for (let i = 0; i < 16; i++) { const a = i * 0.785, up = i % 2; shell.within(0, up ? 5.2 : 2.35, 0, a * 180 / PI, k => { for (const s of [-1, 1]) k.box(s * 0.17, -0.28, up ? 2.35 : 2.42, 0.28, 0.6, 0.22, 'grain c89a5c', { bevel: 0.03, tip: up ? 42 : -42 }) }) }
  for (const [x, y, z, r, i] of [[0, 24.5, 0, 5.8, 0], [5.6, 22.4, 1.6, 4, 1], [-5.4, 22.6, 2, 4.2, 2], [1, 22, 5.8, 3.8, 1], [-1.4, 22.2, -5.6, 4.1, 2], [4, 23.4, -4, 3.4, 0]]) shell.ball(x, y, z, r, ['leaf 4f9a4a', 'leaf 5fae54', 'leaf 438a44'][i], { sides: 12, tall: 0.7 })
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; shell.bar([1.8 * sin(a), 16.6, 1.8 * cos(a)], [5.4 * sin(a), 20.6, 5.4 * cos(a)], 0.42, T, 7) }
  // Chips to climb, then shelves of fungus, round and round.
  for (const [i, [x, z, h]] of [[-0.4, 5.6, 0.7], [1.8, 5.1, 1.45], [3.6, 3.9, 2.3], [4.6, 2.1, 3.15]].entries()) shell.within(x, 0, z, 0, k => k.box(0, 0, 0, 1.6, h, 1.5, i % 2 ? W : 'grain d8b078', { bevel: 0.12, solid: true }))
  for (let i = 0; i < 16; i++) { const a = 1.62 + i * 0.6, y = 4 + i * 0.86, r = 4.1, c = [GOLDEN, PINK, BLUE][i % 3]; const x = r * sin(a), z = r * cos(a); shell.lathe(x, y - 0.62, z, [[0, 0], [0.35, 0], [1.1, 0.38], [1.14, 0.46], [0.9, 0.6], [0, 0.63]], c[0], { sides: 11 }).bar([x * 0.55, y - 0.7, z * 0.55], [x, y - 0.42, z], 0.26, T, 6).solid(x - 0.9, z - 0.9, x + 0.9, z + 0.9, y - 0.4, y) }
  // The deck where the first branch begins.
  const Y = 17.7; for (const [a, b, c, d] of [[-3.1, 1.9, 3.1, 3.1], [-3.1, -3.1, 3.1, -1.9], [-3.1, -1.9, -1.9, 1.9], [1.9, -1.9, 3.1, 1.9]]) shell.box((a + c) / 2, Y - 0.16, (b + d) / 2, c - a, 0.16, d - b, 'planks b0803f', { bevel: 0, solid: true })
  inside.dog(2.5, 2.4, 40, { name: 'Chip', look: tidy({ coat: 'choco', mouth: 'grin', ears: 'half', bottom: 'shorts', bottomColour: 'leaf', weight: 0.6 }), doing: { loop: 'eat' }, lines: ['I only wanted to taste it. That was nine years ago.', 'If it falls, it falls that way. I always stand on the other side. Which side are you on?', 'The bark is sweet, the middle tastes of Sunday.', 'My dentist sends me a card every year.'] }, Y)
  board(inside, 2.4, 1.1, 8.4, 1.8, 0.6, 'DO NOT FEED\nTHE DOG')
  inside.ware('Bone', -2.5, Y + 0.05, 2.5).ware(BINOCULARS, -2.5, Y + 0.04, -2.4).ware(PARACHUTE, 2.5, Y + 0.14, -2.5).ware('Brush', 2.5, Y + 0.04, 0.6, { tip: 90 }).ware('Plate', 0.2, Y + 0.03, 2.5)
  for (const [x, z, t] of [[-3.8, 6.2, 20], [-5.6, 3, 70], [5.6, 6.4, 130], [-5.2, -4.4, 40]]) inside.box(x, 0, z, 0.9, 0.14, 0.4, W, { turn: t, bevel: 0.03 })
  arms(inside, CHEWED, -3.4, 8.2, [['TEMPLE', -760, -150], ['THE GIANT', -810, -330], ['LIGHT ONE', -1235, -200]])
}

// ---- The Fence ---------------------------------------------------------------------------
// Sixteen metres of it. It has no sides.
function fence(shell, inside) {
  inside.indoor = 0
  const P = ['planks 9a7a5a', 'planks a88664', 'planks 8a6c50']
  for (let i = 0; i < 40; i++) { const x = -7.8 + i * 0.4, h = 2.7 + 0.12 * sin(i * 2.7); if (i === 26) { shell.box(x, 0, 0, 0.37, 0.75, 0.07, P[i % 3], { bevel: 0 }).box(x, 1.15, 0, 0.37, h - 1.15, 0.07, P[i % 3], { bevel: 0 }); continue } shell.box(x, 0, 0, 0.37, h, 0.07, P[i % 3], { bevel: 0 }) }
  for (const y of [0.5, 2]) shell.box(0, y, -0.08, 16, 0.14, 0.08, OAK, { bevel: 0 }); shell.solid(-8, -0.15, 8, 0.1, 0, 2.75)
  for (const [x, y, w, h, t, roll] of [[0, 1.75, 3.2, 0.9, 'KEEP OUT', 0], [-4.6, 1.5, 1.9, 0.5, 'REALLY', -4], [4.4, 1.9, 2, 0.5, 'NOTHING HERE', 3], [-6.6, 2.1, 1.4, 0.4, 'GO HOME', 5], [6.7, 1.2, 1.5, 0.5, 'especially\nnot cake', -5]]) inside.within(x, y, 0.07, 0, k => k.box(0, -h / 2 - 0.03, -0.01, w + 0.08, h + 0.06, 0.03, OAK).sign(0, 0, 0.03, w, h, t, { as: x ? 'card' : 'stencil', paper: x ? '#fff4dc' : '#d9483f', ink: x ? '#3a3050' : '#fff4dc' }), { roll })
  // On the other side.
  inside.within(0, 1.6, -0.14, 180, k => k.box(0, -0.63, -0.02, 4.1, 1.26, 0.04, OAK).sign(0, 0, 0.04, 4, 1.2, 'Thank you for walking round.\nNobody does that.', { as: 'card', font: 'brush', paper: '#fff4dc', ink: '#c8504a' }))
  shell.drum(0, 0, -4.4, 1.5, 0.08, 'cloth 6fae8a', { sides: 16, bevel: 0 }).drum(0, 0.04, -4.4, 0.16, 0.6, WHITE, { sides: 8 }).drum(0, 0.6, -4.4, 1.15, 0.1, WHITE, { sides: 18 }).solid(-0.95, -5.35, 0.95, -3.45, 0, 0.7)
  inside.lathe(0, 0.7, -4.4, [[0.42, 0], [0.42, 0.26], [0, 0.26]], 'f8d8dc', { sides: 16 }).lathe(0, 0.96, -4.4, [[0.28, 0], [0.28, 0.2], [0, 0.2]], 'fff4ee', { sides: 14 }).ball(0, 1.24, -4.4, 0.08, 'wet d9382c', { sides: 7 })
  for (const [x, z, t] of [[-1.7, -4.4, 90], [1.7, -4.4, -90]]) inside.within(x, 0, z, t, k => { k.box(0, 0, 0, 0.6, 0.42, 0.55, 'planks 6fae8a', { solid: true }).box(0, 0.42, -0.25, 0.6, 0.6, 0.06, 'planks 6fae8a').seat(0, 0.44, 0) })
  // A garden for whoever came, and hammocks of flowers.
  for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 3.4 + 3.4 * sqrt(i / 34), x = r * 1.1 * sin(a), z = -5.4 + r * 0.72 * cos(a); if (z > -1) continue; inside.bar([x, 0, z], [x, 0.34, z], 0.02, 'leaf 5f9a4f', 4).ball(x, 0.4, z, 0.13, ['f26a8f', 'ffd84a', 'fff4ee', '8a9af0'][i % 4], { sides: 6, tall: 0.7 }) }
  for (const s of [-1, 1]) shell.bar([s * 5.2, 0, -2], [s * 5.2, 3.4, -2], 0.09, WHITE, 7); for (let i = 0; i < 10; i++) { const p = t => [-5.2 + 10.4 * t, 3.4 - 2.6 * t * (1 - t), -2], b = p((i + 0.5) / 10); inside.bar(p(i / 10), p((i + 1) / 10), 0.018, INK, 4).ball(b[0], b[1] - 0.12, -2, 0.11, ['glow ffd070', 'glow ff9ab0', 'glow a0e0ff'][i % 3], { sides: 7 }) }
  shell.ball(7.4, 0.9, -4.6, 1.5, LEAF, { sides: 10, tall: 0.8 }).ball(-7.6, 0.8, -5, 1.4, 'leaf 6fae5a', { sides: 10, tall: 0.8 })
  inside.dog(2.8, -2.4, 180 + 20, { name: 'Gate', look: tidy({ coat: 'pink', hat: 'crown', eyes: 'happy', neck: 'bandana', neckColour: 'leaf', cheeks: 'blush' }), doing: { loop: 'jump' }, lines: ['You came round! Four years, and you are the first!', 'Everybody reads the sign and goes home. I baked a cake every day.', 'I am not keeping anyone out. I wanted to see who is curious.', 'Take a slice. Take the crown too, if it fits. It is for whoever comes.'] })
  inside.ware('Cupcake', 0.7, 0.73, -4.6).ware('Plate', -0.7, 0.72, -4.2).ware('Cupcake', 0.5, 0.73, -3.8).ware('Mug', -0.6, 0.72, -4.9, { hue: 'e88fb0' })
  arms(inside, FENCE, 9.2, 3.4, [['NOTHING', 430, 700], ['CHESS', CHESS[0], CHESS[1]], ['PYRAMIDS', 60, 640]])
}

// ---- The Library of Smells ---------------------------------------------------------------
// Please sniff quietly.
const SMELLS_OF = ['MONDAY', 'THE SEA, 7 A.M.', 'OLD BALL', 'NEW BALL', 'GRANDMA\'S SOFA', 'RAIN, TOMORROW', 'THE POSTMAN 1987', 'A SECRET', 'SOMEBODY\'S LUNCH', 'HOME', 'CAT (sealed)', 'FIRST SNOW', 'THE OTHER SOCK', 'A LONG WALK', 'BACON', 'BACON II']
function library(shell, inside) {
  inside.indoor = 0
  const F = 'c9935a', L = 'ecc998', O = 'planks 8a5a3a'
  // The way in is a snout, and one goes in under the nose.
  shell.within(0, 0, 6.6, 0, k => {
    k.ball(0, 4.4, 0, 2.7, L, { sides: 16, tall: 0.62 }).ball(0, 5.15, 1.7, 1.15, `wet ${INK}`, { sides: 14, tall: 0.75 })
    for (const s of [-1, 1]) k.ball(s * 0.42, 4.95, 2.7, 0.2, '15101c', { sides: 8 }).lathe(s * 2, -0.2, -0.2, [[0.95, 0], [0.8, 1.6], [0.95, 4.3]], F, { sides: 12 }).solid(s * 2 - 0.75, -0.95, s * 2 + 0.75, 0.55, 0, 4).ball(s * 1.55, 6.3, -0.5, 0.5, WHITE, { sides: 10 }).ball(s * 1.5, 6.36, -0.1, 0.24, INK, { sides: 8 }).within(s * 2.4, 5.6, -0.9, 0, k => k.board([[-0.7, 0], [0.7, 0], [s * 0.3, 2.6]], -0.18, 0.18, F), { roll: -s * 26 })
    k.ball(0, 5.5, -1.1, 2.3, F, { sides: 14, tall: 0.7 }).solid(-2.2, -1.6, 2.2, 1.3, 3.4, 5.7); spring(k, -0.8, 1, 0.8, 2.6, 4.4, 5.95, 11)
    for (let i = 0; i < 6; i++) k.bar([(i - 2.5) * 0.3, 4.2, 2.4], [(i - 2.5) * 0.95, 3.8 - 0.1 * (i % 2), 3.3], 0.02, INK, 4)
  })
  // Three walls of shelves, and jars and jars.
  const jar = (k, i, x, y) => { const c = ['f2bc3c', '6fb0d8', 'd9708f', '7fbf6a', 'a58ad8', 'e8894a'][i * 7 % 6], r = 0.15 + 0.05 * (i % 3); k.lathe(x, y, 0.05, [[r, 0], [r, r * 2.2], [r * 0.7, r * 2.6], [r * 0.7, r * 2.8]], `glass ${c}`, { sides: 8 }).drum(x, y + r * 2.75, 0.05, r * 0.8, 0.07, 'grain c8a070', { sides: 7, bevel: 0 }) }
  for (const [n, [x, z, t]] of [[0, -6, 0], [-6.4, -0.6, 90], [6.4, -0.6, -90]].entries()) {
    shell.within(x, 0, z, t, k => {
      k.box(0, 0, -0.42, 7.4, 4.6, 0.1, O, { bevel: 0 }); for (const s of [-1, 0, 1]) k.box(s * 3.65, 0, -0.05, 0.14, 4.6, 0.8, O, { bevel: 0 }); k.box(0, 4.6, -0.05, 7.8, 0.18, 1.1, O, { bevel: 0.03 }); k.solid(-3.7, -0.45, 3.7, 0.35, 0, 4.78)
      for (const y of [0.1, 1.2, 2.3, 3.4]) k.box(0, y, -0.02, 7.2, 0.09, 0.7, 'planks b07a4a', { bevel: 0 })
      if (!n) k.box(0, 0, 0.75, 2.4, 0.8, 0.8, O, { solid: true })
    })
    inside.within(x, 0, z, t, k => { for (let i = 0; i < 28; i++) if ((i * 5 + n) % 9) jar(k, i + n * 11, -3.2 + (i % 7) * 1.0 + (i % 7 > 3 ? 0.35 : 0), 0.19 + (i / 7 | 0) * 1.1); for (let i = 0; i < 5; i++) { const w = SMELLS_OF[(n * 5 + i) % 16]; k.sign([-2.6, 1.9, -1.7, 2.7, 0.9][i], 0.145 + [1, 1, 2, 2, 0][i] * 1.1 + 0.02, 0.345, 0.95, 0.17, w, { paper: '#fff4dc' }) } })
  }
  shell.vine(3.2, -5.3, 0, 4.79, 6.4, [0, 1]).bar([3.2, 4.7, -6.3], [3.2, 6.4, -6.3], 0.07, OAK, 6).bar([3.2, 6.4, -6.3], [3.2, 6.4, -5.2], 0.07, OAK, 5)
  // The reading table. The books are blank, one is meant to hold the nose close.
  inside.drum(0, 0, -1, 1.5, 0.06, 'cloth 7a3a4a', { sides: 18, bevel: 0 }).box(0, 0.06, -1, 2, 0.6, 1.1, O, { solid: true, bevel: 0.03 }).sign(0, 0.4, -0.44, 1.6, 0.3, 'SNIFF QUIETLY', { as: 'burnt', paper: '#8a5a3a', ink: '#fff0d0' })
  inside.dog(-2, -2.2, 30, { name: 'Sniff', look: tidy({ coat: 'gold', glasses: 'round', nose: 'pink', top: 'vest', topColour: 'bark', neck: 'scarf', neckColour: 'leaf', hair: 'curls', hairColour: 'bark' }), doing: { loop: 'look', calm: true }, lines: ['Psst. In here we sniff with the inside voice.', 'You smell of a long way round. Shelf two, next to the sea.', 'Somebody opened Monday last week. We had two of them.', 'There is one jar on top of the shelves. It smells of nothing at all. It is the rarest.'] })
  inside.ware('Jar', 0, 4.82, -6, { hue: 'f4f0e6', size: 1.2 }).ware('Book', 0.5, 0.68, -1, { tip: 90, turn: 12 }).ware('Jar', -0.5, 0.68, -0.9, { hue: '6fb0d8' }).ware('Candle', 0, 0.67, -1.2).ware('Flowers', 0.6, 0.82, -5.2).ware(PARACHUTE, -2.6, 4.92, -6)
  arms(inside, SMELLS, 4.6, 7.4, [['OASIS', -120, 520], ['BARKING STONES', -380, 420], ['VILLAGE', 0, 100]])
}

export const ISLES = [
  plan('unfinished game', CHESS, chess), plan('backwards railway', RAIL, railway),
  plan('island that points', POINT, pointing(POINT, REPLY, 'PICNIC', 'c9a07a', 'NOT HERE', { name: 'Compass', look: tidy({ coat: 'yellow', hat: 'straw', neck: 'tag', brows: 'soft' }), doing: { loop: 'talk' }, lines: ['It points there. It has always pointed there. So I stay here and make sure.', 'Something wonderful must be over there. Why else would one build this?', 'If you go, come back and tell me. Nobody has come back yet.'] })),
  plan('island that points back', REPLY, pointing(REPLY, POINT, 'SANDCASTLE', '9fb0b8', 'NO, THERE', { name: 'Detour', look: tidy({ coat: 'silver', hat: 'straw', neck: 'tag', brows: 'worried' }), doing: { loop: 'talk' }, lines: ['Oh no. You came from there, did you not.', 'We built ours so that somebody over there would feel noticed.', 'Do not tell them. They are so happy, always looking this way.'] })),
  plan('message in the bottle', BOTTLE, bottle), plan('grandmas other house', ROOM, parlour), plan('yetis laundry', WASH, laundry), plan('observatory', SKYEYE, observatory),
  plan('great chewed tree', CHEWED, chewed), plan('the fence', FENCE, fence), plan('library of smells', SMELLS, library)
]
