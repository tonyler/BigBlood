import { topAt } from '../src/world/blocks.js'
import { ground } from '../src/world/terrain.js'

// Whether what stands on a plot shuts somebody in, be it one house or four fences that came one after the other.
const { max, min, round } = Math
const STEP = 0.25, BODY = 0.27, HEAVE = 1, LOW = 0.55   // metres: from look to look, half a dog, as high as anybody gets up with ease, and as low as it ducks

// The highest thing to stand on that is in reach from `foot`, or null where nobody fits in.
function next(blocks, x, z, foot) {
  const near = blocks.near(x, z); let y = ground(x, z)
  for (const b of near) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) { const top = topAt(b, x, z); if (top > y && top <= foot + HEAVE) y = top }
  if (y > foot + HEAVE) return null
  for (const b of near) {
    if (x <= b[0] - BODY || x >= b[2] + BODY || z <= b[1] - BODY || z >= b[3] + BODY) continue
    if (b[4] < y + LOW && topAt(b, max(b[0], min(b[2], x)), max(b[1], min(b[3], z))) > y + HEAVE) return null
  }
  return y
}
// No way from here over the edge of [x0, z0, x1, z1]. It may say so where a clever dog gets out, never the other way round.
export function penned(blocks, { x, z, foot }, [x0, z0, x1, z1]) {
  const seen = new Set(), todo = [[0, 0, foot]]
  while (todo.length) {
    const [i, j, y] = todo.pop()
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + (i + u) * STEP, b = z + (j + v) * STEP
      if (a < x0 || a > x1 || b < z0 || b > z1) return false
      const to = next(blocks, a, b, y), k = `${i + u} ${j + v} ${to === null ? '' : round(to * 2)}`
      if (to === null || seen.has(k)) continue
      seen.add(k); todo.push([i + u, j + v, to])
    }
  }
  return true
}
