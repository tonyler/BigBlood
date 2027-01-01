import { Vector3 } from '../../vendor/three.core.js'
import { topAt } from '../world/blocks.js'

// A cord cannot go through what stands there. Where one of its ends went round a corner or over a wall it keeps a bend at
// that edge, and loses it again as soon as the straight line is free. So it never has to search for a way: between two
// ticks a cord moves only a little, and the edge it runs into is the nearest one.
const { abs, hypot, max, min, floor } = Math
const SKIN = 0.03, OFF = 0.05          // metres the cord may press into an edge, and how far beside it its bend lies
export const MOST = 7                  // bends in one cord
const WIDE = 0.74                      // of a round trunk, which counts as the square within it

// The first thing between two points: { box: [x0, z0, x1, z1, low, top], from, to } with the part of the line within, or null.
export function between(a, b, walls) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, long = hypot(dx, dz)
  if (!long) return null
  let best = null
  const asks = (x0, z0, x1, z1, low, top, block) => {
    let s = 0, e = 1
    for (const [p, d, lo, hi] of [[a.x, dx, x0 + SKIN, x1 - SKIN], [a.z, dz, z0 + SKIN, z1 - SKIN]]) {
      if (abs(d) < 1e-9) { if (p <= lo || p >= hi) return; continue }
      const u = (lo - p) / d, v = (hi - p) / d
      s = max(s, min(u, v)); e = min(e, max(u, v))
    }
    if (s >= e || best && s >= best.from) return
    // Stairs and roofs are not equally high everywhere: it counts how high they are where the line comes in and goes out.
    const high = t => block ? topAt(block, a.x + dx * t, a.z + dz * t) : top, over = [s, (s + e) / 2, e].map(t => a.y + dy * t - high(t) + SKIN)
    if (min(...over) >= 0) return
    if (min(a.y + dy * s, a.y + dy * e) > high(s) && max(...over) >= 0) return
    if (max(a.y + dy * s, a.y + dy * e) <= low + SKIN) return
    // Whoever is inside of it already, such as a paw that reaches into a wall, is not held by it.
    if (s <= 0 && a.y > low && a.y < high(0) || e >= 1 && b.y > low && b.y < high(1)) return
    best = { box: [x0, z0, x1, z1, low, high((s + e) / 2)], from: s, to: e }
  }
  const { blocks } = walls
  if (blocks) {
    const seen = new Set(), many = max(1, Math.ceil(long / 1.9))
    for (let k = 0; k <= many; k++) {
      const all = blocks.near(a.x + dx * k / many, a.z + dz * k / many)
      if (seen.has(all)) continue
      seen.add(all)
      for (const o of all) asks(o[0], o[1], o[2], o[3], o[4], o[5], o)
    }
  }
  const x0 = min(a.x, b.x) - 2, x1 = max(a.x, b.x) + 2, z0 = min(a.z, b.z) - 2, z1 = max(a.z, b.z) + 2
  for (let k = 0; k < walls.length; k += 7) {
    const x = walls[k], z = walls[k + 1]
    if (x < x0 || x > x1 || z < z0 || z > z1 || walls[k + 4] <= 0 || hypot(walls[k + 2], walls[k + 3]) > 0.4) continue
    const r = walls[k + 4] * WIDE
    asks(x - r, z - r, x + r, z + r, -1e3, walls[k + 5])
  }
  return best
}
// The edge of it that the line has just gone over: the nearest one, upright at a corner or lying along the top.
function edge(a, b, { box: [x0, z0, x1, z1, low, top], from, to }) {
  const t = (from + to) / 2, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t
  const wide = hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / wide, nz = (a.x - b.x) / wide
  // How far the line would have to go aside for each of the corners; those on the same side as most of the others are not it.
  let best = null
  for (const side of [1, -1]) {
    let far = -1, at = null
    for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const d = ((cx - x) * nx + (cz - z) * nz) * side; if (d > far) { far = d; at = [cx, cz] } }
    if (!best || far < best.far) best = { far, at }
  }
  if (top - y < best.far) return new Vector3(x, top + OFF, z)
  const [cx, cz] = best.at
  return new Vector3(cx + (cx === x0 ? -OFF : OFF), y, cz + (cz === z0 ? -OFF : OFF))
}

// Puts the `bends` of a cord right, between its near end `a` and its far end `b`.
export function bent(bends, a, b, walls) {
  // First those that it needs no more.
  for (let k = bends.length - 1; k >= 0; k--) if (!between(bends[k - 1] ?? a, bends[k + 1] ?? b, walls)) bends.splice(k, 1)
  for (let n = 0; n < 4 && bends.length < MOST; n++) {
    let more = false
    for (let k = 0; k <= bends.length && bends.length < MOST; k++) {
      const p = bends[k - 1] ?? a, q = bends[k] ?? b, hit = between(p, q, walls)
      if (!hit) continue
      const at = edge(p, q, hit)
      if (at.distanceTo(p) < 0.04 || at.distanceTo(q) < 0.04) continue
      bends.splice(k, 0, at); more = true; k++
    }
    if (!more) break
  }
  return bends
}
// How long the way along it is.
export function long(a, bends, b) { let d = 0, p = a; for (const q of bends) { d += p.distanceTo(q); p = q } return d + p.distanceTo(b) }
// How high something lies under a place of the cord, if that is not more than `deep` above it.
export function lies(x, y, z, walls, deep = 0.9) {
  let best = -1e3
  for (const o of walls.blocks?.near(x, z) ?? []) if (x > o[0] && x < o[2] && z > o[1] && z < o[3]) { const top = topAt(o, x, z); if (top > y && top < y + deep && top > best) best = top }
  return best
}
