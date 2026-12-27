// Seeded 2D gradient noise. Same lattice hash as the Blood standard library
// (PCG RXS-M-XS), so the same seed grows the same hills.
const HX = 0x9e3779b1, HY = 0x85ebca77
const S = 0.70710678
const GX = [1, -1, 0, 0, S, -S, S, -S]
const GY = [0, 0, 1, -1, S, S, -S, -S]

function mix(h) {
  const s = (Math.imul(h, 747796405) + 2891336453) >>> 0
  const m = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0
  return ((m >>> 22) ^ m) >>> 0
}
const fade = t => t * t * t * (t * (t * 6 - 15) + 10)

export function perlin2(seed, x, y) {
  const cx = Math.floor(x), cy = Math.floor(y)
  const u = x - cx, w = y - cy
  const a = (Math.imul(cx, HX) + Math.imul(cy, HY)) | 0
  const g00 = mix(seed ^ a) & 7, g10 = mix(seed ^ (a + HX)) & 7
  const g01 = mix(seed ^ (a + HY)) & 7, g11 = mix(seed ^ (a + HY + HX)) & 7
  const v00 = GX[g00] * u + GY[g00] * w, v10 = GX[g10] * (u - 1) + GY[g10] * w
  const v01 = GX[g01] * u + GY[g01] * (w - 1), v11 = GX[g11] * (u - 1) + GY[g11] * (w - 1)
  const f = fade(u), top = v00 + f * (v10 - v00), bottom = v01 + f * (v11 - v01)
  return (top + fade(w) * (bottom - top)) * 1.41421356
}
