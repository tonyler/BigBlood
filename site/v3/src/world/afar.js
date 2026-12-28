// Trees as they look from far away: a few big lobes of leaves and a trunk. One table for the trees near
// by, which are drawn like this beyond a certain distance, and for all others up to the horizon, which
// are read from woods.bin: every tree of the lands in ten bytes, written by scripts/woods.mjs.
const { sin, cos, PI } = Math
export const SORTS = ['oak', 'birch', 'pine', 'fir', 'maple', 'willow', 'giant', 'kapok', 'fig', 'firlet', 'poplar', 'oakling', 'palm', 'bamboo', 'cactus']

// How far the top of a trunk leans over in barkVert, `half` as long as it.
export const tip = (half, t) => 0.4 * half * (0.105 * sin(33 * t) + 0.084 * sin(17 * t))
// The tints of trunk and leaves, from two numbers between 0 and 1.
export const TINT = {
  oak: r => 0.32 + 0.5 * r, birch: r => 4 + r, pine: r => 6 + r, fir: r => 0.15 * r, maple: r => 8 + r, willow: r => r, giant: r => 10 + r, kapok: r => r, fig: r => r,
  firlet: r => 0.16 * r, poplar: r => 0.16 + 0.15 * r, oakling: r => 0.31 + 0.69 * r, palm: r => 2 + r, bamboo: r => r, cactus: r => r
}
const LEAF = { fir: (r, h) => -0.35 - 0.3 * h, willow: r => 0.62 + 0.2 * r, giant: (r, h) => 10 + h, kapok: (r, h) => 10 + h, fig: (r, h) => 10 + h, firlet: () => -0.5, poplar: () => 1.6 }
export const leafOf = (sort, r, h) => (LEAF[sort] ?? TINT[sort])(r, h)
// Its lobes from its foot: x, y, z and three radii each, for a tree of size one.
const still = list => () => list
const LOBES = {
  oak: t => [[t * 12, 1.1, 4.4, 2.5], [t * 12 + 2.6, 1.2, 4.9, 2.2]].map(([a, out, up, r]) => [out * sin(a), up, out * cos(a), r, 1.6, r]),
  birch: t => [[0, 5.2, 0, 1.6, 1.75, 1.6], [tip(3.9, t), 7.7, 0, 1.15, 1.6, 1.15]],
  pine: t => [[tip(5.6, t), 8.6, 0, 2.7, 1.1, 2.7], [tip(5.6, t), 10.7, 0, 1.9, 0.95, 1.9]],
  fir: still([[0, 2.5, 0, 2.3, 2.5, 2.3], [0, 5.6, 0, 1.65, 2.5, 1.65], [0, 8.6, 0, 0.95, 2.4, 0.95]]),
  maple: still([[0, 4.7, 0, 2.6, 1.7, 2.6], [0, 6.5, 0, 1.8, 1.5, 1.8]]),
  willow: still([[0, 4.9, 0, 3, 1.7, 3], [0, 2.9, 0, 2.9, 1.9, 2.9]]),
  giant: still([[0, 7.8, 0, 3.5, 1.4, 3.5], [0.7, 5.5, 0, 2.5, 1, 2.5]]),
  kapok: still([[0.5, 14, 0, 4.9, 1.6, 4.7], [-1, 14.9, 0.8, 3.2, 1.4, 3.2]]),
  fig: still([[0, 7.4, 0, 4.1, 1.6, 4.1], [0.3, 8.5, 0, 2.6, 1.3, 2.6]]),
  // The smaller trees of the open hills and the mountains, those of limbs() in plants.js.
  firlet: still([[0.06, 2.4, 0, 1.85, 1.75, 1.85], [0.13, 4, 0, 1.35, 1.7, 1.35], [0.04, 5.6, 0, 0.85, 1.65, 0.85]]),
  poplar: still([[0.04, 2.9, 0, 0.86, 2.1, 0.86], [0.1, 5, 0, 0.66, 2.1, 0.66]]),
  oakling: t => [[t * 6.28 + 2.4, 0.9, 4.1, 2.35], [t * 6.28 + 5.2, 0.8, 4.7, 2.1]].map(([a, out, up, r]) => [out * sin(a), up, out * cos(a), r, 1.5, r])
}
export const lobes = (sort, r) => LOBES[sort]?.(TINT[sort](r)) ?? []
// Its trunk: middle, how thick, half as long.
export const TRUNK = {
  oak: [1.4, 0.33, 2.35], birch: [3.6, 0.125, 3.9], pine: [5.3, 0.23, 5.6], fir: [3.4, 0.25, 4], maple: [1.9, 0.25, 2.7], willow: [1.5, 0.42, 2.3], giant: [3.4, 0.42, 4.3],
  kapok: [6, 0.95, 6.4], fig: [3.2, 0.9, 3.7], firlet: [1.4, 0.33, 2.35], poplar: [1.4, 0.33, 2.35], oakling: [1.4, 0.33, 2.35], palm: [2.7, 0.165, 2.7]
}

// ---- woods.bin ---------------------------------------------------------------
export const BLOCK = 200, ACROSS = 20       // metres, and blocks along each side of the world
export const blockOf = (x, z) => Math.floor(x / BLOCK + ACROSS / 2) * ACROSS + Math.floor(z / BLOCK + ACROSS / 2)
// [sort, x, y, z, size, r, h] to five short numbers and back.
export function pack(trees) {
  // Rounded first: a tree may stand right on the border of two blocks.
  const snap = v => Math.min(BLOCK * ACROSS / 2 - 1 / 16, Math.round(v * 16) / 16)
  const all = trees.map(([sort, x, y, z, ...more]) => [sort, snap(x), y, snap(z), ...more]).sort((a, b) => blockOf(a[1], a[3]) - blockOf(b[1], b[3])), out = new Uint16Array(all.length * 5), byte = v => Math.min(255, Math.floor(v * 256))
  all.forEach(([sort, x, y, z, s, r, h = 0], n) => out.set([Math.round((x + 2048) * 16), Math.round((z + 2048) * 16), Math.round((y + 30) * 256), SORTS.indexOf(sort) | Math.round(s * 1024) << 4, byte(r) | byte(h) << 8], n * 5))
  return out
}
export function unpack(data, n) {
  const a = data[n * 5 + 3], b = data[n * 5 + 4]
  return [SORTS[a & 15], data[n * 5] / 16 - 2048, data[n * 5 + 2] / 256 - 30, data[n * 5 + 1] / 16 - 2048, (a >> 4) / 1024, ((b & 255) + 0.5) / 256, ((b >> 8) + 0.5) / 256]
}
