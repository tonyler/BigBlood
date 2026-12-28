// Air at the bottom of the bay. Only numbers, so that the water (terrain.js), the walker, the
// pictures and the cities themselves (sunken.js) can all ask here. Heights are those of the world; the sea is at 0.
const { hypot } = Math

// Great bubbles that stay: x, y and z of the middle, how wide. In them it is dry down to the ground.
export const DOMES = [[816, -23, 105, 19.5], [606, -13.5, -160, 8.5]]
// Rooms that kept their air when they went under: x0, z0, x1, z1, how high the water stands in them, the ceiling.
export const BELLS = [[752.6, 123.6, 759.4, 130.4, -7.6, -4.4], [577.4, -185.6, 584.6, -176.4, -7.6, -4]]
// Columns of bubbles, from the ground to the top: x, z, how wide. Whoever swims in one gets its breath back.
export const VENTS = [
  [766, 117, 1.5], [773, 105, 1.5], [788, 74, 1.5], [776, 141, 1.5], [806, 146, 1.5], [842, 71, 1.5], [848, 128, 1.5],
  [590, -148, 1.4], [612, -184, 1.4], [577, -164, 1.4], [624, -160, 1.4]
]
const DRY = -99
// How high the water stands at a place out at sea, for whoever is `y` high there.
export function level(x, z, y) {
  if (x < 560 || x > 900 || y > 0) return 0
  for (const [a, b, c, d, h, top] of BELLS) if (x > a && x < c && z > b && z < d && y < top) return h
  for (const [a, b, c, r] of DOMES) if ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < r * r) return DRY
  return 0
}
export const vented = (x, z) => x > 560 && x < 900 && VENTS.some(([a, b, r]) => hypot(x - a, z - b) < r)
