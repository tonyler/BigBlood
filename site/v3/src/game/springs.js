import { KIND } from '../world/plants.js'
import { clamp } from '../world/terrain.js'

export const bends = k => k === KIND.grass || k === KIND.corn || k === KIND.ear || k === KIND.shrub || k === KIND.shrubSpray

// One damped spring per plant: lean x, lean z and their speeds, four numbers from `a`.
// x and z point from the walker to the root.
export function flex(springs, a, kind, x, z, dt, lift) {
  const grass = kind === KIND.grass, woody = kind === KIND.shrub || kind === KIND.shrubSpray
  const reach = woody ? 1.16 : grass ? 0.68 : 0.89
  const dist = Math.sqrt(x * x + z * z), touch = clamp(1 - dist / reach, 0, 1)
  const press = touch * touch * (3 - 2 * touch) * clamp(1 - lift * (grass ? 2.4 : 0.25), 0, 1) / Math.max(0.13, dist)
  const stiffness = woody ? 88 : grass ? 265 : 135, drag = woody ? 10 : grass ? 18 : 12
  for (let left = Math.min(dt, 0.1); left > 1e-7; left -= 0.008333334) {
    const h = Math.min(left, 0.008333334)
    for (let j = 0; j < 2; j++) {
      springs[a + j + 2] += h * ((press * (j ? z : x) - springs[a + j]) * stiffness - springs[a + j + 2] * drag)
      springs[a + j] += h * springs[a + j + 2]
    }
  }
}
