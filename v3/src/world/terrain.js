import { perlin2 } from './noise.js'

// The valley: a 240 m square of metre cells. The middle 108 m can be walked.
export const SIZE = 241, HALF = 120, BOUND = 54
export const POOLS = [{ x: -12, z: -15, y: -2.46 }, { x: 28, z: 24, y: 0.6 }]
export const FIELDS = [{ x: 8, z: -20 }, { x: -24, z: 14 }]
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const smooth = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x) }

export const trail = z => 4.8 * Math.sin(z * 0.145) + 1.5 * Math.sin(z * 0.31)

// Shared shoreline field for the shallow pools and their reed beds.
export function shore(x, z) {
  const dx = x < 0 ? x + 12 : x - 28, dz = x < 0 ? z + 15 : z - 24
  if (Math.abs(dx) > 10 || Math.abs(dz) > 10) return 4
  const u = dx + 0.58 * Math.sin(dz * 0.86)
  return (u * u * 0.024 + dz * dz * 0.038) * (1 + 0.12 * Math.sin(x * 1.14 + z * 0.44))
}
export const pool = x => x < 0 ? -2.46 : 0.6
export const crops = (x, z) =>
  (Math.abs(x - 8) < 6 && Math.abs(z + 20) < 5.5) || (Math.abs(x + 24) < 6 && Math.abs(z - 14) < 5.5)

export function hill(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z))
  const ridge = clamp((edge - 61) * 0.024, 0, 1)
  const meadow = 2.8 * Math.sin(x * 0.095 + 0.2) + 1.53 * Math.sin(z * 0.136 + 0.45) + 2.5 * perlin2(754, x * 0.04, z * 0.04)
  const bank = shore(x, z)
  if (bank < 2.2) {
    const blend = clamp((bank - 1.42) / 0.78, 0, 1)
    return meadow * blend + (1 - blend) * (pool(x) + 0.58 * (bank - 1))
  }
  if (edge <= 61) return meadow
  // Broken spurs below a pair of taller summits on the north rim.
  const spurs = Math.abs(perlin2(754, x * 0.077, z * 0.049)) * 9 + perlin2(754, z * 0.18, x * 0.22) * 2.7
  const peaks = 16 + 17 * perlin2(754, x * 0.025, z * 0.026)
  const twin = Math.max(34 - Math.abs(x + 18) * 0.94, 30 - Math.abs(x - 3) * 0.81) - Math.abs(z + 103) * 0.72
  const east = 27 - Math.abs(x - 51) * 0.68 - Math.abs(z + 98) * 0.75
  return meadow * (1 - ridge) + ridge * (Math.max(peaks, Math.max(twin, east)) - spurs)
}

// Heights at the metre corners, worked out once and shared by the mesh and the feet.
export const heights = new Float32Array(SIZE * SIZE)
for (let a = 0; a < SIZE; a++) for (let b = 0; b < SIZE; b++) heights[a * SIZE + b] = hill(a - HALF, b - HALF)
const node = (x, z) => heights[clamp(x + HALF, 0, SIZE - 1) * SIZE + clamp(z + HALF, 0, SIZE - 1)]

// Match the two triangles of each metre square.
export function ground(x, z) {
  const a = Math.floor(x), b = Math.floor(z), u = x - a, w = z - b
  const l = node(a + 1, b), r = node(a, b + 1)
  return u + w < 1
    ? node(a, b) * (1 - u - w) + l * u + r * w
    : node(a + 1, b + 1) * (u + w - 1) + l * (1 - w) + r * (1 - u)
}
