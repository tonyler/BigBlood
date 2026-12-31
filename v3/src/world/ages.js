import { THRONE, at, cave } from './under.js'
import { SUMMIT } from './mountain.js'
import { STAGES, sculpt } from './sculpt.js'
import { paw } from './paw.js'

// In the hall in the heart of the mountain five stones show the same dog, from its first year to its last,
// but they do not stand in that order. Before each is a basin. A stone at the door tells what he had when.
// The things lie about in the dark, and some that nobody asked for. What the basins hold is watched in
// game/ages.js; which thing belongs where is written down nowhere, on purpose.
const { sin, cos, PI } = Math, [X, Z] = SUMMIT
const STONE = 'slabs 7f879c', DARK = 'slabs 565d72', EDGE = 'slabs 969fb4'
// Where each stands: x, z in the hall, which way it looks, which age it is, and how high its basin hangs.
const PLACES = [[-14.2, -5.4, 62, 3, 0.45], [14.6, -4.6, -66, 0, 0.45], [-13.4, 6.4, 118, 1, 2.05], [12.6, 7.4, -122, 4, 0.45], [5.6, 10.6, -158, 2, 0.45]]
const TALL = [1.7, 2, 2.4, 2.9, 1.2]
// Half as wide as a basin is within, the high one wider, for one has to throw; and how far before the stone its middle is.
const wide = up => up > 1 ? 0.66 : 0.42, OUT = 1.55
const floor = (x, z) => { cave(X + x, THRONE[1] + z); return at.f }
export const BASINS = PLACES.map(([x, z, turn, stage, up]) => {
  const a = turn * PI / 180, u = x + OUT * sin(a), v = z + OUT * cos(a)
  return { x: X + u, z: THRONE[1] + v, y: floor(u, v) + up, half: wide(up), stage, eyes: [X + x, floor(x, z), THRONE[1] + z, turn] }
}).sort((a, b) => a.stage - b.stage)
// The gate behind the hall, in the way down.
export const GATE = { x: X, z: Z + 15, y: 29.4, half: 1.5, high: 3.1, thick: 0.4 }

function basin(k, up) {
  const h = wide(up), w = 0.16, r = 0.3
  if (up > 1) k.lathe(0, -0.5, 0, [[0.34, 0], [0.24, 0.4], [0.2, up * 0.6], [0.3, up + 0.3], [0, up + 0.3]], STONE, { sides: 8 }).solid(-0.24, -0.24, 0.24, 0.24, -0.5, up - 0.2)
  else k.box(0, -0.5, 0, 0.8, up + 0.35, 0.8, DARK, { solid: true })
  k.box(0, up - 0.16, 0, 2 * h + 0.1, 0.16, 2 * h + 0.1, DARK, { solid: true })
  for (const s of [-1, 1]) k.box(s * (h + w / 2), up - 0.16, 0, w, r + 0.16, 2 * h + 2 * w, EDGE, { solid: true }).box(0, up - 0.16, s * (h + w / 2), 2 * h, r + 0.16, w, EDGE, { solid: true })
}
export function ages(k, F) {
  for (const [x, z, turn, stage, up] of PLACES) {
    const y = F(x, z)
    k.within(x, y, z, turn, k => { k.box(0, -0.5, -0.1, 1.7, 1.25, 1.7, STONE); sculpt(k, stage) })
    // Solid is only what lies square to the world, see kit.js.
    k.solid(x - 0.85, z - 0.85, x + 0.85, z + 0.85, y - 0.5, y + 0.75).solid(x - 0.6, z - 0.6, x + 0.6, z + 0.6, y + 0.75, y + 0.4 + TALL[stage])
    const a = turn * PI / 180, u = x + OUT * sin(a), v = z + OUT * cos(a)
    k.within(u, F(u, v), v, 0, k => basin(k, up))
  }
  // What he had when. It stands where one comes in, on the left.
  k.within(-4.7, F(-4.7, -9.4), -9.4, 24, k => {
    k.box(0, -0.4, 0, 3.7, 2.75, 0.4, STONE, { solid: true }).box(0, 2.35, 0, 3.9, 0.16, 0.56, EDGE)
    k.sign(0, 1.22, 0.215, 3.5, 2.2, STAGES.join('\n'), { as: 'stone', font: 'book', paper: '#dfe6f2', ink: '#20283a' })
  })
  const low = (kind, x, z, more) => k.ware(kind, x, F(x, z) + 0.02, z, more)
  // On the stump of the broken pillar, by the walls, behind the rocks.
  low('Mug', -17, 1.2); low('Trophy', -7.6, -10.2, { turn: 40 }); low('Book', 16.6, 1.6, { turn: 20 }); low('Teddy', -16.8, 0.2, { turn: 100, size: 1.5 })
  low('Bone', 1.8, 5.2, { turn: 70 }); low('Candle', 16.2, 2.6, { size: 1.5 }); low('Dumbbell', -10.9, 9.2); low('Flowers', 8.2, -9.4, { size: 1.3 }); low('Ball', -2.6, 10.6, { size: 1.3 }); low('Hat', 10.8, -8.6)
}

// A stone with the king's paw stands at some places in the world. Only one of them has something to say, and
// only to whoever knows the verse.
export function kingstone(k, x, z, turn, name, y = 0) {
  k.within(x, y, z, turn, k => {
    k.box(0, -0.5, 0, 0.72, 1.35, 0.3, STONE, { solid: true }).box(0, 0.85, 0, 0.84, 0.1, 0.42, EDGE); paw(k, 0, 0.45, 0.15, 0.24, 'metal d8a84a')
    k.within(0, 0.95, 0, 0, k => k.board([[-0.16, 0], [0.16, 0], [0.2, 0.2], [0.09, 0.11], [0, 0.25], [-0.09, 0.11], [-0.2, 0.2]], -0.03, 0.03, 'metal d8a84a'))
    k.use('Read', `paw ${name}`, 0, 0, 0.45, 1.1)
  })
}
