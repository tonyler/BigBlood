import { Kit, round } from './kit.js'
import { ground } from './terrain.js'
import { slope, raise, unfold } from '../game/works.js'
import { plot } from '../game/land.js'
import { names } from '../game/estate.js'
import { faces } from '../graphics/cover.js'

// Everything that players have built on one plot, laid as one shape: { lists, about, veils, solids, seats, bare }.
// `works` as `standing` in land.js has them; one that is not on the land yet has its pieces in `list`.
export async function lays(id, works) {
  const k = new Kit(), p = plot(id)
  for (const w of works) { const list = w.list ?? await unfold(w.data), from = k.seats.length; raise(k, p, w, list); names(k.seats, w.work, from) }
  const { solids, seats } = k, lists = k.take()
  // Of a sloping top only its numbers travel.
  for (const b of solids) if (b[8]) b[8] = { of: b[8].of }
  return { lists, about: round(lists.position).map(plain), veils: faces(lists.position, lists.index), bare: bare(p.at, lists), solids, seats }
}
const plain = o => o.center ? [...o.center.toArray(), o.radius] : [...o.min.toArray(), ...o.max.toArray()]
// What came from the other thread is whole again.
export function whole(made) { for (const b of made.solids) if (b[8]) b[8] = slope(...b[8].of); return made }

// Where no grass grows any more, because something lies on the ground there: half metres of the plot, row by row.
export const HALVES = 2
const LOW = 0.7, WIDE = 0.2
function bare([x0, z0, x1, z1], { position: p, index }) {
  const w = (x1 - x0) * HALVES, l = (z1 - z0) * HALVES, out = new Uint8Array(w * l), high = new Float32Array(w * l).fill(NaN), { min, max, floor, ceil, hypot } = Math
  const apart = (x, z, ax, az, bx, bz) => { const u = bx - ax, v = bz - az, t = max(0, min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); return hypot(x - ax - t * u, z - az - t * v) }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3, low = min(p[a + 1], p[b + 1], p[c + 1])
    const from = max(0, ceil((min(p[a], p[b], p[c]) - WIDE - x0) * HALVES - 0.5)), to = min(w - 1, floor((max(p[a], p[b], p[c]) + WIDE - x0) * HALVES - 0.5)), first = max(0, ceil((min(p[a + 2], p[b + 2], p[c + 2]) - WIDE - z0) * HALVES - 0.5)), last = min(l - 1, floor((max(p[a + 2], p[b + 2], p[c + 2]) + WIDE - z0) * HALVES - 0.5))
    const ux = p[b] - p[a], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vz = p[c + 2] - p[a + 2], all = ux * vz - uz * vx
    for (let j = first; j <= last; j++) for (let k = from; k <= to; k++) {
      const n = j * w + k
      if (out[n]) continue
      const x = x0 + (k + 0.5) / HALVES, z = z0 + (j + 0.5) / HALVES
      if (Number.isNaN(high[n])) high[n] = ground(x, z)
      if (low > high[n] + LOW) continue
      const s = all && ((x - p[a]) * vz - (z - p[a + 2]) * vx) / all, t = all && ((z - p[a + 2]) * ux - (x - p[a]) * uz) / all, inside = Math.abs(all) > 1e-6 && s >= 0 && t >= 0 && s + t <= 1
      const y = inside ? p[a + 1] + s * (p[b + 1] - p[a + 1]) + t * (p[c + 1] - p[a + 1]) : low
      if (y < high[n] + LOW && (inside || min(apart(x, z, p[a], p[a + 2], p[b], p[b + 2]), apart(x, z, p[b], p[b + 2], p[c], p[c + 2]), apart(x, z, p[c], p[c + 2], p[a], p[a + 2])) < WIDE)) out[n] = 1
    }
  }
  return out
}
