import { way } from './lands.js'

// The farmland round the desert: which field lies where, what stands on it and in which rows. Plain numbers
// only: the plants, the eyes, the ears and the feet all read them. All fields lie on one grid that is turned a
// little, as if somebody had paced it out long ago; between them run strips of grass, wide enough for a cart.
const { sin, cos, abs, floor, hypot, max, min, round, PI } = Math
const MID = [180, 520], LEAN = -0.14, C = cos(LEAN), S = sin(LEAN)
// From the world to the grid and back.
export const paced = (x, z) => [(x - MID[0]) * C + (z - MID[1]) * S, (z - MID[1]) * C - (x - MID[0]) * S]
export const placed = (u, w) => [MID[0] + u * C - w * S, MID[1] + u * S + w * C]

export const CROP = { maize: 0, wheat: 1, sunflower: 2, straw: 3, pumpkin: 4, cabbage: 5, lavender: 6, orchard: 7 }
const { maize, wheat, sunflower, straw, pumpkin, cabbage, lavender, orchard } = CROP
// How high each stands, for whoever sees it from afar.
export const TALL = [1.62, 0.64, 1.5, 0.05, 0.26, 0.24, 0.4, 0]
// On the grid: from u, from w, to u, to w, and what grows there. A number is a field for ever: they may be let one day.
export const FIELDS = [
  [-366, -2, -336, 30, lavender], [-370, 34, -336, 80, maize], [-332, 14, -270, 30, cabbage], [-332, 34, -270, 66, wheat],
  [-312, 258, -270, 274, lavender], [-294, 278, -270, 298, orchard], [-244, -90, -216, -66, orchard], [-242, -62, -216, -12, lavender],
  [-252, -8, -216, 30, maize], [-266, 34, -240, 74, straw], [-236, 34, -220, 52, pumpkin], [-240, 204, -216, 224, orchard],
  [-266, 228, -216, 252, straw], [-266, 278, -216, 304, pumpkin], [-212, -88, -156, -66, wheat], [-212, -62, -172, -12, maize],
  [-168, -62, -156, -30, pumpkin], [-212, -8, -190, 8, cabbage], [-212, 206, -156, 224, sunflower], [-212, 228, -156, 266, wheat],
  [-212, 278, -156, 302, maize], [-152, -86, -128, -66, sunflower], [-152, -62, -128, -40, cabbage], [-120, -62, -108, -40, orchard],
  [-152, 228, -116, 260, maize], [-152, 278, -108, 314, straw], [-84, -52, -46, -12, maize], [-104, -62, -88, -34, pumpkin],
  [-62, -8, -42, 30, cabbage], [-104, 200, -82, 224, cabbage], [-98, 250, -66, 274, cabbage], [-104, 278, -42, 318, sunflower],
  [-38, -8, -10, 30, sunflower], [0, 8, 12, 30, lavender], [-34, 34, -16, 76, wheat], [-2, 34, 12, 80, pumpkin],
  [-12, 84, 12, 128, wheat], [-28, 132, 12, 158, lavender], [-38, 288, -26, 312, orchard], [16, 36, 38, 80, orchard],
  [16, 84, 54, 128, maize], [16, 132, 58, 158, straw]
]
export const MAZE = 15, PRINT = 19

// A field is planted bed by bed, about 2.4 metres each way; its rows run along its longer side.
export const BED = 2.4
export const BEDS = FIELDS.map(([a, b, c, d]) => {
  const long = c - a > d - b, n = round((c - a) / BED), m = round((d - b) / BED)
  return { n, m, wide: (c - a) / n, deep: (d - b) / m, long }
})
// How a bed is turned: its rows run along z before that.
export const turned = f => LEAN * -1 + (BEDS[f].long ? PI / 2 : 0)

// Found by the square they lie in.
const SIDE = 32, squares = new Map(), key = (u, w) => floor(u / SIDE) * 4096 + floor(w / SIDE)
FIELDS.forEach(([a, b, c, d], f) => {
  for (let i = floor((a - 4) / SIDE); i <= floor((c + 4) / SIDE); i++) for (let j = floor((b - 4) / SIDE); j <= floor((d + 4) / SIDE); j++) {
    const k = i * 4096 + j
    squares.has(k) ? squares.get(k).push(f) : squares.set(k, [f])
  }
})
const NONE = []
// The number of the field at a place, or -1; `room` metres round it count too, up to four.
export function field(x, z, room = 0) {
  if (z < 400 || z > 880 || x < -260 || x > 300) return -1
  const u = (x - MID[0]) * C + (z - MID[1]) * S, w = (z - MID[1]) * C - (x - MID[0]) * S
  for (const f of squares.get(key(u, w)) ?? NONE) { const [a, b, c, d] = FIELDS[f]; if (u > a - room && u < c + room && w > b - room && w < d + room) return f }
  return -1
}
// The fields that reach into a square of the world.
export function around(x0, z0, x1, z1, room = 0) {
  if (z1 < 400 || z0 > 880 || x1 < -260 || x0 > 300) return NONE
  const [u, w] = paced((x0 + x1) / 2, (z0 + z1) / 2), half = ((x1 - x0) + (z1 - z0)) / 4 * (C - S) + room, all = []
  FIELDS.forEach(([a, b, c, d], f) => { if (u + half > a && u - half < c && w + half > b && w - half < d) all.push(f) })
  return all
}

// A maze in the corn: one bed wide are its hedges and its paths. Grown from the middle by always turning
// somewhere new, the same for everybody; two ways in, and the clearing in its middle is what one looks for.
const maze = (() => {
  const { n, m } = BEDS[MAZE], cut = new Uint8Array(n * m), open = (i, j) => { cut[i * m + j] = 1 }, inside = (i, j) => i > 0 && j > 0 && i < n - 1 && j < m - 1
  let seed = 2027
  const roll = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const ci = (n >> 2) * 2 + 1, cj = (m >> 2) * 2 + 1, path = [[ci, cj]]
  open(ci, cj)
  while (path.length) {
    const [i, j] = path.at(-1), ways = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => inside(i + a, j + b) && !cut[(i + a) * m + j + b])
    if (!ways.length) { path.pop(); continue }
    const [a, b] = ways[floor(roll() * ways.length)]
    open(i + a / 2, j + b / 2); open(i + a, j + b); path.push([i + a, j + b])
  }
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) open(ci + a, cj + b)
  return { cut, m, n, ci, cj }
})()
export const HEART = placed(FIELDS[MAZE][0] + (maze.ci + 0.5) * BEDS[MAZE].wide, FIELDS[MAZE][1] + (maze.cj + 0.5) * BEDS[MAZE].deep)
// Where one goes in: the first and the last cell of its paths, through the hedge.
maze.cut[1 * maze.m] = 1; maze.cut[(maze.n - 1 - (maze.n % 2 ? 1 : 2)) * maze.m + maze.m - 1] = 1
if (maze.m % 2 === 0) maze.cut[(maze.n - 1 - (maze.n % 2 ? 1 : 2)) * maze.m + maze.m - 2] = 1
// A paw in the wheat, as big as a house. Nobody knows who made it: a pad and four toes [u, w, how wide, how deep].
const PAW = [[0, 5, 9.4, 7.2], [-12.6, -3.4, 3.9, 5.6], [-4.8, -9.6, 4, 6], [4.8, -9.6, 4, 6], [12.6, -3.4, 3.9, 5.6]]
const mid = [0, 1].map(k => (FIELDS[PRINT][k] + FIELDS[PRINT][k + 2]) / 2)
// How far a place is from where a course goes through the crops, in metres; what stands there is mown.
const MOWN = 3.8
export const uncut = (x, z) => way(x, z)[5] - MOWN
// How far inside a place is of where nothing stands, though the field goes on: above 0 it is trodden down.
export function trodden(f, u, w) {
  if (uncut(...placed(u, w)) < 0) return 1
  if (f === MAZE) {
    const i = floor((u - FIELDS[f][0]) / BEDS[f].wide), j = floor((w - FIELDS[f][1]) / BEDS[f].deep)
    return i >= 0 && j >= 0 && i < maze.n && j < maze.m && maze.cut[i * maze.m + j] ? 1 : -1
  }
  if (f !== PRINT) return -1
  let best = -9
  for (const [a, b, r, s] of PAW) best = max(best, 1 - hypot((u - mid[0] - a) / r, (w - mid[1] - b) / s))
  return best
}

// Whether somebody goes through a crop that brushes against them there.
export function brushed(x, z) {
  const f = field(x, z)
  return f >= 0 && TALL[FIELDS[f][4]] > 0.35 && trodden(f, ...paced(x, z)) < 0
}

// Fences stand where a field meets a way, with a gate in the middle: [x, z, x, z] for each length of them.
const LENGTH = 2.4
export function fences(f) {
  const [a, b, c, d] = FIELDS[f], out = 1.25, all = []
  for (const [u0, w0, u1, w1] of [[a - out, b - out, c + out, b - out], [a - out, d + out, c + out, d + out], [a - out, b - out, a - out, d + out], [c + out, b - out, c + out, d + out]]) {
    const n = round((abs(u1 - u0) + abs(w1 - w0)) / LENGTH), at = k => placed(u0 + (u1 - u0) * k / n, w0 + (w1 - w0) * k / n)
    for (let k = 0; k < n; k++) {
      if (abs(k + 0.5 - n / 2) < 1.2) continue
      const [x, z] = at(k), [p, q] = at(k + 1), near = way((x + p) / 2, (z + q) / 2)
      if (near[0] < 8.5 && near[4] > 2.3 && near[5] > 7) all.push([x, z, p, q])
    }
  }
  return all
}
// Floors and beds in the yard of the farm, see farmstead.js: no grass comes up through them.
export const FLOORS = [[212.4, 472.5, 225.8, 483.5], [193.2, 461.2, 202.8, 471.2], [186.8, 488.3, 196.2, 494.6], [183.6, 483.6, 189.4, 487.2]]
export const roofed = (x, z) => FLOORS.some(f => x > f[0] && z > f[1] && x < f[2] && z < f[3])
