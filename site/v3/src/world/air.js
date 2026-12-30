import { SUNK } from './lands.js'

// Air at the bottom of the bay. Only numbers, so that the water (terrain.js), the walker, the
// pictures and the cities themselves (sunken.js) can all ask here. Heights are those of the world; the sea is at 0.
const { hypot } = Math

const [[AX, AZ], [BX, BZ]] = SUNK, a = (x, z, ...more) => [AX + x, AZ + z, ...more], b = (x, z, ...more) => [BX + x, BZ + z, ...more]
// Great bubbles that stay: x, y and z of the middle, how wide. In them it is dry down to the ground.
export const DOMES = [[AX + 16, -23, AZ, 19.5], [BX + 8, -13.5, BZ + 8, 8.5]]
// Rooms that kept their air when they went under: x0, z0, x1, z1, how high the water stands in them, the ceiling.
export const BELLS = [[...a(-47.4, 18.6), ...a(-40.6, 25.4), -7.6, -4.4], [...b(-20.6, -17.6), ...b(-13.4, -8.4), -7.6, -4]]
// Columns of bubbles, from the ground to the top: x, z, how wide. Whoever swims in one gets its breath back.
export const VENTS = [
  a(-34, 12, 1.5), a(-27, 0, 1.5), a(-12, -31, 1.5), a(-24, 36, 1.5), a(6, 41, 1.5), a(42, -34, 1.5), a(48, 23, 1.5),
  b(-8, 20, 1.4), b(14, -16, 1.4), b(-21, 4, 1.4), b(26, 8, 1.4)
]
const DRY = -99, X0 = Math.min(AX, BX) - 100, X1 = Math.max(AX, BX) + 100, Z0 = Math.min(AZ, BZ) - 100, Z1 = Math.max(AZ, BZ) + 100
// How high the water stands at a place out at sea, for whoever is `y` high there.
export function level(x, z, y) {
  if (x < X0 || x > X1 || z < Z0 || z > Z1 || y > 0) return 0
  for (const [x0, z0, x1, z1, h, top] of BELLS) if (x > x0 && x < x1 && z > z0 && z < z1 && y < top) return h
  for (const [u, v, w, r] of DOMES) if ((x - u) ** 2 + (y - v) ** 2 + (z - w) ** 2 < r * r) return DRY
  return 0
}
export const vented = (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1 && VENTS.some(([u, w, r]) => hypot(x - u, z - w) < r)
