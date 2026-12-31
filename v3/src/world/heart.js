// The heart of the highest mountain. Whoever climbed to its top and went down the hole there stands in the
// dark, before a door that no dog opens alone: there is a plate for a paw in a nook on either side of it, too
// far apart for one. Behind it lie the hall and the vault, and a way out at the foot that is blown shut from
// outside. What moves in there is told in game/heart.js; here is all that stands still. In every room 0, 0 is
// the middle and 0 the floor. It is dark, and meant to be: only the door and its plates have a lamp of their own.
import { LANDING, ROAR, THRONE, VAULT } from './under.js'
import { SUMMIT } from './mountain.js'
import { board, floorOf, glow, teeth } from './hollows.js'
import { GATE, ages } from './ages.js'
import { paw } from './paw.js'
import { barrel } from './cottage.js'
import { sack } from './craft.js'
import { boulder, dice, rgb } from './rock.js'

const { sin, cos, PI } = Math, [X, Z] = SUMMIT
const STONE = 'slabs 7f879c', DARK = 'slabs 565d72', EDGE = 'slabs 969fb4', BRONZE = 'metal b98a4a', COLD = [0.42, 0.62, 0.95]
// The door: where its middle is, how wide and how high, and how thick its leaf. It goes up into the rock.
export const DOOR = { x: X, z: Z - 37, y: 34.6, half: 1.35, high: 2.9, thick: 0.25 }
// The plates: where each is, where one stands to press it, and which way its lamps look. The third opens the door from behind.
const nook = s => ({ x: X + s * 7.1, z: Z - 30.5, y: 36, turn: s * 90 })
export const PLATES = [nook(-1), nook(1), { x: X + 2.6, z: Z - 19.6, y: 31, turn: 0 }]
// Snow lies in the way out, just inside the mouth, from wall to wall.
export const DRIFT = { x: X - 6.5, z: Z + 106, y: 26, half: 7.5, thick: 0.9, high: 8 }
// Lamps that are only lit now and then, x, y, z: two over the door on both sides, and on each plate its own and its partner's.
export const LAMPS = [0, 1].map(n => {
  const s = n ? 1 : -1, over = [-1, 1].map(e => [DOOR.x + s * 0.55, DOOR.y + 3.35, DOOR.z + e * 0.62])
  return [...over, ...[0, 1].map(m => { const p = PLATES[m], a = p.turn * PI / 180, out = n === m ? -0.3 : 0.3; return [p.x + 0.17 * sin(a) + out * cos(a), p.y + 1.62, p.z + 0.17 * cos(a) - out * sin(a)] })]
})

const rough = rgb('6c7388'), frosted = rgb('dfe9f4')
const grey = up => up > 0.7 ? frosted : rough.map(v => v * (0.75 + 0.3 * up))
// A pedestal with a tilted plate that shows a paw, and behind it a stone with two lamps.
function plate(k, { x, y, z, turn }, n, o) {
  const lamps = n < 2
  k.within(x - o[0], y - o[4], z - o[1], turn, k => {
    k.box(0, -0.4, 0.35, 0.86, 0.5, 0.74, DARK, { solid: true }).box(0, 0.08, 0.32, 0.58, 0.52, 0.46, STONE, { solid: true }).box(0, 0.58, 0.34, 0.78, 0.1, 0.62, EDGE, { solid: true, tip: 14 })
    k.within(0, 0.68, 0.34, 0, k => paw(k, 0, -0.06, 0.012, 0.3, 'metal d8b070'), { tip: 14 - 90 })
    k.box(0, -0.4, -0.12, 1.3, 2.35, 0.36, STONE, { solid: true })
    if (lamps) for (const s of [-1, 1]) k.lathe(s * 0.3, 1.62, 0.05, [[0, 0], [0.15, 0], [0.15, 0.07], [0.09, 0.09], [0, 0.04]], BRONZE, { sides: 12, tip: 90 }).ball(s * 0.3, 1.62, 0.1, 0.07, 'glass 3a4558', { sides: 8 })
    k.use('Press', `heart ${n + 1}`, 0, 0, 0.55, 1.1)
    glow(k, 0, 1.75, 0.9, lamps ? 5.5 : 4.5, COLD); k.ball(0, 2.0, 0.12, 0.055, 'glow 9cc8ff', { sides: 7 })
  })
}
// Built stone from the floor into the rock, and in it an opening as wide as the door that goes in there.
function frame(k, o, { x, y, z, half, high }, more) {
  k.within(x - o[0], y - o[4], z - o[1], 0, k => {
    for (const s of [-1, 1]) {
      k.box(s * (half + 0.95), -1.6, 0, 1.9, high + 1.6, 1.1, STONE, { solid: true }).box(s * (half + 2.9), -1.6, 0, 2.2, high + 5, 1.5, DARK, { solid: true })
      k.box(s * (half + 0.16), -0.2, 0, 0.3, high + 0.2, 1.24, EDGE)
      if (more) for (const e of [-1, 1]) k.lathe(s * 0.55, 3.35, e * 0.57, [[0, 0], [0.19, 0], [0.19, 0.06], [0.1, 0.09], [0, 0.04]], BRONZE, { sides: 12, tip: e * 90 }).ball(s * 0.55, 3.35, e * 0.62, 0.08, 'glass 3a4558', { sides: 8 })
    }
    k.box(0, high, 0, 2 * half + 6, 3, 1.1, STONE, { solid: true }).box(0, high, 0, 2 * half + 0.6, 0.24, 1.24, EDGE)
    k.box(0, -1.2, 0, 2 * half, 1.2, 1.1, DARK, { solid: true })
    if (!more) return
    k.sign(0, 4.1, 0.56, 2.2, 0.42, 'TWO PAWS\nONE MOMENT', { as: 'stone', paper: '#7f879c', ink: '#20283a' }); k.within(0, 0, 0, 180, k => k.sign(0, 4.1, 0.56, 2.2, 0.42, 'TWO PAWS\nONE MOMENT', { as: 'stone', paper: '#7f879c', ink: '#20283a' }))
    for (const e of [-1, 1]) glow(k, 0, 3, e * 1.4, 7, COLD)
  })
}

function landing(k) {
  const o = LANDING, F = floorOf(o)
  frame(k, o, DOOR, true)
  PLATES.forEach((p, n) => plate(k, p, n, o))
  teeth(k, o, 61, '6f7a90', 'dceaf6', { hang: 34, stand: 5, rocks: 7, long: 3.2 })
  // The small hole at the back, for whoever came alone.
  board(k, -8.6, F(-8.6, -1.9), -1.9, 140, 'ALONE?\nTHIS WAY OUT')
  // What those left behind who came before.
  k.ware('Mug', 4.4, F(4.4, -3.6) + 0.02, -3.6).ware('Hat', 5, F(5, -3.1) + 0.02, -3.1)
}
// Two rows of old pillars, and the ones that did not last.
function hall(k) {
  const o = THRONE, F = floorOf(o), roll = dice(83)
  for (const s of [-1, 1]) for (const z of [-7, 0, 7]) {
    const x = s * 9.5, y = F(x, z), broken = s > 0 && z === 0, h = broken ? 2.3 : 11
    k.box(x, y - 0.4, z, 2.1, 0.8, 2.1, DARK, { solid: true }).lathe(x, y + 0.4, z, [[0.82, 0], [0.76, 0.3], [0.7, 1.2], [0.66, h]], STONE, { sides: 9, turn: 13 * z })
    k.solid(x - 0.66, z - 0.66, x + 0.66, z + 0.66, y, y + h)
    if (!broken) k.box(x, y + h, z, 1.7, 1.8, 1.7, DARK)
    else for (let i = 0; i < 5; i++) boulder(k, x + 1.7 * sin(i * 2.1) + 0.6, y + 0.15, z + 1.9 * cos(i * 2.1), 0.4 + 0.25 * roll(), grey, i)
  }
  teeth(k, o, 67, '6f7a90', 'dceaf6', { hang: 46, stand: 7, rocks: 9, long: 3.6 })
  ages(k, F); frame(k, o, GATE)
}
function vault(k) {
  const o = VAULT, F = floorOf(o), at = (x, z, make) => make(x, F(x, z), z)
  teeth(k, o, 71, '6f7a90', 'dceaf6', { hang: 20, stand: 3, rocks: 6, long: 2.4 })
  // What is written there can only be read once the gate is open, see game/ages.js.
  at(6.2, 3.5, (x, y, z) => k.within(x, y, z, -90, k => { k.box(0, -0.4, 0, 1.9, 2.3, 0.4, STONE, { solid: true }).box(0, 1.9, 0, 2.1, 0.14, 0.56, EDGE); paw(k, 0, 1.15, 0.2, 0.42, BRONZE); k.use('Read', 'verse', 0, 0, 0.5, 1.4) }))
  at(-11.5, -3, (x, y, z) => { barrel(k, x, y, z); barrel(k, x + 0.2, y, z + 1.1); sack(k, x + 1.2, y, z - 0.5) })
}
// The drift lies in the picture of game things; beside it some of it has come in for good.
function out(k) {
  const roll = dice(29)
  for (const [z, s] of [[100, 1], [101, -1], [103.5, 1], [104, -1]]) { const x = DRIFT.x + s * (4.6 + 0.4 * roll()), y = floorOf([X, Z, 0, 0, 0])(x - X, z); boulder(k, x, y + 0.1, Z + z, 0.6 + 0.4 * roll(), () => frosted, z) }
}
const room = (name, o, build) => ({ name, site: [o[0], o[1], o[2], o[4]], wide: o[2], build })
export const HEART = [
  { ...room('heart landing', LANDING, landing), wide: 24 }, room('heart hall', THRONE, hall), room('heart vault', VAULT, vault),
  { name: 'heart way out', site: [0, 0, 0, 0], middle: [ROAR.at(-3)[0], ROAR.at(-3)[1]], wide: 8, build: out }
]
