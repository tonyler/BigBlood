// Burrows: holes in the ground that nobody mentions. Whoever steps into one slides a while through the dark
// and is spat out somewhere worth being, always at the same place. With them nobody who walks is ever much
// further than 150 metres from a ride, a hamlet or a way out, see tests/burrows.test.js. Plain numbers only:
// the walker, the plants (they leave the holes free) and the referee read them.
import { HIGH_HOLE, SUMMIT } from './mountain.js'
const { hypot, sin, cos, min } = Math

// Where one comes out: a name, x, z, and which way one flies. Down in a cave also about how high that lies.
export const EXITS = [
  ['village', 69, 127, -1.2], ['airfield', -3, 146, -2.7], ['oasis', 34, 552, 2.6], ['pier', 384, 124, 1.3], ['rope bridge', -648, -36, 1.2],
  ['redwood', 366, -668, 3.6], ['cape', 1050, -92, 2.3], ['howlhorn', -348, -706, 0.6], ['bongo', -866, 132, -1.2],
  ['heart', SUMMIT[0], SUMMIT[1] - 55, Math.PI, 36.5]
]
// The holes, x and z.
const HOLES = [
  [-360, 600], [-120, 792], [288, 696], [-388, 137], [-28, -268], [793, -140], [-267, -117], [288, 390], [-417, -933], [281, -157],
  [-228, 387], [-909, -144], [280, -968], [489, 537], [-534, 378], [882, 117], [67, 814], [916, -329], [-182, -764], [-811, 377],
  [-793, -268], [177, -747], [531, -888], [146, 269], [70, -35], [-412, 782], [-660, 159], [-526, -763], [-230, -1064], [138, -315],
  [392, -601], [-108, 555], [-282, -288], [-1048, -10], [-486, -78], [-219, 39], [697, 16], [303, 102], [-476, 562], [334, 778],
  [-1000, -322], [-121, 305], [-452, -524], [995, 44], [349, -1049], [483, -738], [-326, 307], [-994, 188], [-304, -538], [-83, -44],
  [184, 574], [712, -272], [-730, -94], [347, -187], [354, 351], [65, 893], [406, 646], [951, -279]
]
export const WIDE = 0.42                 // within this of its middle one falls in
export const SKIP = 130                  // no burrow ends as near to where it began
// Each leads to the nearest way out that is worth the ride: x, z, which one, and how many seconds it takes.
export const BURROWS = HOLES.map(([x, z]) => {
  let to = -1, best = 1e9
  EXITS.forEach(([, a, b, , deep], i) => { const d = hypot(a - x, b - z); if (deep === undefined && d > SKIP && d < best) { best = d; to = i } })
  return [x, z, to, 3.4 + min(2.2, best / 220)]
})
// One hole is found by nobody who has not climbed for it: at the top of the Top of the Top, see mountain.js. It ends in
// the heart of the mountain, and there is a small one for whoever stands there alone. The last number: about how high they lie.
const to = name => EXITS.findIndex(e => e[0] === name)
export const DEEP = [[...HIGH_HOLE, to('heart'), 7.5, SUMMIT[2]], [SUMMIT[0] - 7.5, SUMMIT[1] - 53, to('howlhorn'), 6, 36.5]]
// They are found by the square they lie in, for the walker asks every tick.
const SIDE = 32, squares = new Map(), key = (x, z) => Math.floor(x / SIDE) * 4096 + Math.floor(z / SIDE)
for (const b of [...BURROWS, ...DEEP]) for (const dx of [-WIDE, WIDE]) for (const dz of [-WIDE, WIDE]) squares.set(key(b[0] + dx, b[1] + dz), b)
export function burrow(x, z, y) { const b = squares.get(key(x, z)); return b && hypot(x - b[0], z - b[1]) < WIDE && (b[4] === undefined || Math.abs(y - b[4]) < 3) ? b : null }
// Nothing grows in a hole, nor where one flies out.
const CLEAR = [...HOLES.map(([x, z]) => [x, z, 0.9]), ...EXITS.filter(e => e[4] === undefined).map(([, x, z, a]) => [x + 2 * sin(a), z - 2 * cos(a), 3])]
export const open = (x, z, room = 0) => { for (const [a, b, r] of CLEAR) { const u = x - a, w = z - b, e = r + room; if (u * u + w * w < e * e) return false } return true }
