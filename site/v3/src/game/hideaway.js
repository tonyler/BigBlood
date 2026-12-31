import { ground } from '../world/terrain.js'
import { HOUSES, box, houseAt, housed, runway } from '../world/plan.js'
import { topAt } from '../world/blocks.js'

// Hide & Sniff, what page and referee both know: how long everything takes, what one can turn into, and where
// in the village a chair or a barrel could stand without anybody wondering.
export const HIDE = {
  wait: 20, soon: 3, hide: 25, seek: 150, show: 11, // seconds: for others to join, once somebody says go, to hide, to sniff, for the score
  most: 20,                            // dogs in one round
  thick: 34,                           // things that are only things
  few: 4,                              // with fewer hiders than that, dogs of the village hide as well
  reach: 1.7,                          // metres from a nose to what it sniffs at
  numb: 4,                             // seconds a nose needs after a wrong thing
  sees: 45,                            // metres from which on a page is told of a thing
  sneeze: [18, 14],                    // seconds until a hider sneezes, and how many more by chance
  stray: 6,                            // seconds a hider may be outside of the village
  points: { held: 5, find: 3, every: 15 } // never found, for each find, and one for so many seconds hidden
}
export const SHAPES = ['chair', 'plant', 'beans', 'barrel', 'crate', 'sack', 'stool']
export const NAMES = { chair: 'a chair', plant: 'a plant', beans: 'a tin of beans', barrel: 'a barrel', crate: 'a crate', sack: 'a sack of flour', stool: 'a stool' }
export const ROAM = [-46, 62, 70, 154]            // the village: x and z from, x and z to
export const within = ({ x, z, foot }) => x > ROAM[0] && z > ROAM[1] && x < ROAM[2] && z < ROAM[3] && foot > -2 && foot < 12
export const HOME = box(HOUSES.find(h => h.key === 'inn'))
export const home = ({ x, z, foot }) => houseAt(x, z, foot)?.key === 'inn'

const { abs, atan2, max, min } = Math, WIDE = 0.36
// The floor at a place, if something as large as a chair can stand there; else null.
export function floor(blocks, x, z) {
  const near = blocks.near(x, z), low = ground(x, z)
  let y = low
  for (const b of near) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) { const top = topAt(b, x, z); if (top > y && top < low + 0.45 && !b[6] && !b[7]) y = top }
  for (const b of near) if (x > b[0] - WIDE && x < b[2] + WIDE && z > b[1] - WIDE && z < b[3] + WIDE && b[4] < y + 1.1 && topAt(b, x, z) > y + 0.06) return null
  return y
}
// The way out from the nearest wall within reach, as [x, z], or nothing.
export function wall(blocks, x, z, y, far = 0.75) {
  let best = far, way = null
  for (const b of blocks.near(x, z)) {
    if (b[4] > y + 0.3 || b[5] < y + 1.2) continue
    const dx = x - min(b[2], max(b[0], x)), dz = z - min(b[3], max(b[1], z)), d = Math.hypot(dx, dz)
    if (d < best) { best = d; way = abs(dx) > abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)] }
  }
  return way
}
// `n` places [x, floor, z, yaw] all over the village, most of them at a wall and looking away from it, none close
// to another one. `some()` is chance from 0 to 1.
export function nooks(blocks, n, some, [x0, z0, x1, z1] = ROAM, apart = 2.4) {
  const all = []
  for (let tries = 0; all.length < n && tries < n * 400; tries++) {
    const x = x0 + some() * (x1 - x0), z = z0 + some() * (z1 - z0)
    if (housed(x, z) > 7 || runway(x, z) < 1 || all.some(o => Math.hypot(o[0] - x, o[2] - z) < apart)) continue
    const y = floor(blocks, x, z)
    if (y === null || y < 0) continue
    const out = wall(blocks, x, z, y)
    if (!out && some() > 0.03) continue
    all.push([x, y, z, out ? atan2(...out) + (some() < 0.25 ? some() - 0.5 : 0) : some() * 6.28])
  }
  return all
}
