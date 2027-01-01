import { topAt } from '../src/world/blocks.js'
import { REACH } from '../src/world/lands.js'
import { ground, pool } from '../src/world/terrain.js'
import { lot } from '../src/game/works.js'
import { penned } from './pen.js'

// Where somebody can be put down on its feet: at the gate of a plot, or where it was the last time it played.
const { abs, cos, max, min, sin, PI } = Math
const BODY = 0.3, HIGH = 0.8, STEP = 0.6

// In front of a plot's gate; `n` is for several at once, so that they stand side by side.
export function gateway(p, n = 0) {
  const { quarter } = lot(p), s = [0, 1, 0, -1][quarter], c = [1, 0, -1, 0][quarter], side = ((n % 5) - 2) * 0.7, x = p.gate[0] + 1.4 * s + side * c, z = p.gate[1] + 1.4 * c - side * s
  return { x, z, foot: ground(x, z) }
}
// The place itself or one right beside it. It may look different there by now: a house stands on it, or the raft it stood
// on is gone. Null where nobody can stand, or would not get away again.
export function footing(blocks, [x0, foot0, z0]) {
  for (const r of [0, 1.5, 3, 5]) for (let k = 0; k < (r ? 8 : 1); k++) {
    const x = x0 + r * cos(k * PI / 4), z = z0 + r * sin(k * PI / 4)
    if (!(abs(x) < REACH && abs(z) < REACH)) continue
    const near = blocks.near(x, z); let foot = ground(x, z, foot0)
    for (const b of near) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) { const top = topAt(b, x, z); if (top > foot && top < foot0 + 0.5) foot = top }
    if (pool(x, z, foot) > foot + 0.5 || near.some(b => x > b[0] - BODY && x < b[2] + BODY && z > b[1] - BODY && z < b[3] + BODY && b[4] < foot + HIGH && topAt(b, max(b[0], min(b[2], x)), max(b[1], min(b[3], z))) > foot + STEP)) continue
    // Walled in is only who stands on the ground itself: from a roof one gets down, and in the caves nobody builds.
    if (abs(foot - ground(x, z)) < 1 && penned(blocks, { x, z, foot }, [x - 8, z - 8, x + 8, z + 8])) continue
    return { x, z, foot }
  }
  return null
}
