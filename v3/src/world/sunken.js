import { tidy } from '../character/looks.js'
import { BINOCULARS, CORN, LIGHTER } from '../game/kinds.js'
import { VENTS } from './air.js'
import { SUNK } from './lands.js'
import { heap, jar } from './relics.js'
import { boil, coral, dice, garden, kelp, near, shoal, trinket, vent } from './sealife.js'

// The cities that went under: at the bottom of the bay, at the places SUNK in lands.js.
// A list of plans like the one in ruins.js; those marked `deep` are only drawn for whoever is under water.
// The air down there, the bubbles one breathes and the dry places, is in air.js. Height 0 is the sea floor.
const { sin, cos, tan, hypot, sqrt, PI, max, min, abs } = Math
const [[AX, AZ, , AY], [BX, BZ, , BY]] = SUNK, SEA = -AY, SEA2 = -BY
const STONE = 'blocks e8dcc0 1.6 .8', PLAIN = 'plaster e8dcc0', SHADE = 'plaster cbbd9e', FLOOR = 'slabs d6c8a6', GOLD = 'metal f2bc3c', TEAL = '4fa39c', NIGHT = '2f4f86', LAMP = [0.55, 1, 0.92], WARM = [1, 0.74, 0.42]
const FISH = [['ff8a3c', 'ffc23c'], ['4fb0f0', '3f78d8'], ['f2705c', 'f7a0b8'], ['f6d24a', 'f6f0d8']]

// ---- Bricks --------------------------------------------------------------------------------
// A wall along x or z (`along` 0 or 1), its middle at `at`, with square holes [from, to, low, high] in it.
function wall(k, along, at, from, to, high, holes, colour, { thick = 0.5, low = 0, foot = -0.5 } = {}) {
  const piece = (a, b, y0, y1) => { if (b - a < 0.02 || y1 - y0 < 0.02) return; along ? k.box(at, y0, (a + b) / 2, thick, y1 - y0, b - a, colour, { bevel: 0.05, solid: true }) : k.box((a + b) / 2, y0, at, b - a, y1 - y0, thick, colour, { bevel: 0.05, solid: true }) }
  let u = from
  // Holes above each other have the same sides.
  for (const [a, b] of [...new Map(holes.map(h => [h[0], h])).values()].sort((p, q) => p[0] - q[0])) {
    piece(u, a, low + foot, high)
    let y = low + foot
    for (const [, , y0, y1] of holes.filter(h => h[0] === a)) { if (y0 > low) piece(a, b, y, y0); y = y1 }
    piece(a, b, y, high)
    u = b
  }
  piece(u, to, low + foot, high)
}
// Something round to stand on, out of square pieces.
const round = (k, x, z, r, low, top) => { for (const a of [0.3, PI / 4, PI / 2 - 0.3]) k.solid(x - r * sin(a), z - r * cos(a), x + r * sin(a), z + r * cos(a), low, top) }
// A column that stands or leans: `lean` degrees towards `turn`. Without its head it is broken off.
function column(k, x, z, high, { r = 0.52, lean = 0, turn = 0, head = true, y = 0 } = {}) {
  k.box(x, y - 0.43, z, r * 3.1, 0.73, r * 3.1, PLAIN, { bevel: 0.06 }).solid(x - r * 1.55, z - r * 1.55, x + r * 1.55, z + r * 1.55, y - 0.4, y + 0.3)
  k.within(x, y + 0.2, z, turn, k => {
    const n = max(1, Math.round(high / 1.5))
    for (let i = 0; i < n; i++) { const a = r * (1 - 0.14 * i / n), b = r * (1 - 0.14 * (i + 1) / n), h = high / n; k.lathe(0, i * h, 0, [[a - 0.05, 0], [a, 0.05], [b, h - 0.05], [b - 0.05, h]], i % 3 === 1 ? SHADE : PLAIN, { sides: 10, turn: i * 11 }) }
    if (head) k.lathe(0, high, 0, [[r * 0.82, 0], [r * 1.25, 0.32], [r * 1.25, 0.4]], PLAIN, { sides: 10 }).box(0, high + 0.4, 0, r * 2.9, 0.3, r * 2.9, PLAIN, { bevel: 0.05 })
    else k.lathe(0, high, 0, [[r * 0.8, 0], [r * 0.45, 0.3], [0, 0.12]], SHADE, { sides: 6 })
  }, { tip: lean })
  const t = turn * PI / 180, parts = lean ? 4 : 1, all = high + (head ? 0.7 : 0.1)
  for (let i = 0; i < parts; i++) { const d = tan(lean * PI / 180) * all * (i + 0.5) / parts, a = x + d * sin(t), b = z + d * cos(t); k.solid(a - r * 0.9, b - r * 0.9, a + r * 0.9, b + r * 0.9, y + all * i / parts, y + 0.2 + all * (i + 1) / parts) }
}
// Its drums, lying in the sand one behind the other.
function toppled(k, x, z, turn, n, r = 0.5) {
  const s = sin(turn * PI / 180), c = cos(turn * PI / 180)
  for (let i = 0; i < n; i++) {
    const d = i * 1.75, a = x + d * s, b = z + d * c
    k.within(a, r * 0.72, b, turn + (i % 2 ? 7 : -5), k => k.lathe(0, 0, 0, [[0, 0], [r - 0.05, 0], [r, 0.05], [r, 1.5], [r - 0.05, 1.55], [0, 1.55]], i % 2 ? SHADE : PLAIN, { sides: 10 }), { tip: 90 })
    k.solid(min(a, a + 1.55 * s) - r * 0.8 * abs(c), min(b, b + 1.55 * c) - r * 0.8 * abs(s), max(a, a + 1.55 * s) + r * 0.8 * abs(c), max(b, b + 1.55 * c) + r * 0.8 * abs(s), -0.5, r * 1.65)
  }
}
// Half or all of an arch over a gap that is `wide`, its feet at height y, `deep` thick. The solid is one lintel.
function arch(k, y, wide, rise, deep, colour, from = 0, to = 8) {
  const r = wide / 2, top = y + r + rise, at = i => { const a = PI - PI * i / 8; return [r * cos(a), y + r * sin(a)] }
  for (let i = from; i < to; i++) { const [a, b] = at(i), [c, d] = at(i + 1), up = i % 2 ? 0 : 0.05; k.board([[a, b], [c, d], [c, top + up], [a, top + up]], -deep / 2 - up, deep / 2 + up, i % 2 ? SHADE : PLAIN); k.solid(a, -deep / 2, c, deep / 2, min(b, d), top) }
}
// Stones that lie about.
const rubble = (k, x, z, n, r, salt) => { const roll = dice(salt * 577 + 3); for (let i = 0; i < n; i++) { const a = roll() * 6.28, d = r * sqrt(roll()), s = 0.35 + 0.45 * roll(), px = x + d * sin(a), pz = z + d * cos(a); k.box(px, -0.2 * s, pz, 1.4 * s, 0.9 * s, 1.1 * s, i % 2 ? SHADE : PLAIN, { bevel: 0.07, turn: roll() * 90, tip: 14 * roll() - 7, roll: 14 * roll() - 7 }).solid(px - 0.5 * s, pz - 0.5 * s, px + 0.5 * s, pz + 0.5 * s, -0.5, 0.62 * s) } }
// Flat stones in the sand, some of them gone.
const paving = (k, x0, z0, x1, z1, salt) => { const roll = dice(salt * 131 + 17); for (let x = x0; x < x1 - 1; x += 2.6) for (let z = z0; z < z1 - 1; z += 2.6) if (roll() > 0.2) k.box(x + 1.3, -0.24, z + 1.3, 2.5, 0.28 + 0.03 * roll(), 2.5, FLOOR, { bevel: 0.04, turn: 6 * roll() - 3 }) }

// A house without its roof. The door is in the front, at +z; `turn` in quarter turns of 90 degrees.
const COATS = ['plaster e8c9a0', 'plaster e3a68e', 'plaster a8c4c0', 'plaster e6d6a8', 'plaster c9b2cc']
function house(k, x, z, w, d, high, turn, salt) {
  const roll = dice(salt * 397 + 31), coat = COATS[salt % 5], a = w / 2, b = d / 2
  k.within(x, 0, z, turn, k => {
    const tops = [high, high * (0.7 + 0.3 * roll()), high * (0.45 + 0.5 * roll()), high * (0.75 + 0.25 * roll())]
    wall(k, 0, b - 0.25, -a, a, tops[0], [[-0.75, 0.75, 0, 2.3], [a - 2, a - 1, 1.1, 2.2]], coat)
    wall(k, 0, 0.25 - b, -a, a, tops[1], [[-a + 1.2, -a + 2.3, 1.1, 2.2], [a - 2.3, a - 1.2, 1.1, 2.2]].filter(h => h[3] < tops[1] - 0.2), coat)
    wall(k, 1, a - 0.25, 0.5 - b, b - 0.5, tops[2], tops[2] > 2.5 ? [[-0.55, 0.55, 1.1, 2.2]] : [], coat); wall(k, 1, 0.25 - a, 0.5 - b, b - 0.5, tops[3], [[-0.55, 0.55, 1.1, 2.2]], coat)
    // The frame of the door, and what still sticks up from the walls.
    k.box(0, 2.27, b, 2.1, 0.29, 0.72, PLAIN, { bevel: 0.05 }); for (const s of [-1, 1]) k.box(s * 0.86, -0.3, b, 0.26, 2.57, 0.68, PLAIN, { bevel: 0.05 })
    for (const [n, long, put] of [[0, a, (t, h) => k.box(t, tops[0] - 0.1, b - 0.25, 0.9, h, 0.46, coat, { bevel: 0.06 })], [1, a, (t, h) => k.box(t, tops[1] - 0.1, 0.25 - b, 0.9, h, 0.46, coat, { bevel: 0.06 })], [3, b - 0.5, (t, h) => k.box(0.25 - a, tops[3] - 0.1, t, 0.46, h, 0.9, coat, { bevel: 0.06 })]])
      for (let i = 0; i < 3; i++) put(-long + 0.5 + (2 * long - 1) * roll(), 0.35 + 0.55 * roll() + n * 0.03)
    // One corner still carries a piece of the roof.
    if (salt % 2) k.box(a - w * 0.22, high - 0.02, b - d * 0.24, w * 0.44, 0.2, d * 0.48, 'planks 7a5a40', { solid: true, bevel: 0.03 }).box(a - w * 0.22, high + 0.18, b - d * 0.24, w * 0.48, 0.14, d * 0.52, 'tiles c8674a', { bevel: 0.04 })
    k.box(-a + 1.5, -0.1, 0.4 - b + 0.9, 1.5, 0.85, 0.8, 'planks 6f5236', { solid: true, bevel: 0.04 }); jar(k, a - 1.1, 0, 1.1 - b, 1.5); jar(k, a - 1.7, 0, 1.0 - b, 1.1, '4f7f96')
    k.box(0, -0.28, 0, w - 0.9, 0.31, d - 0.9, FLOOR, { bevel: 0 })
  })
  return [x - (turn % 180 ? b : a), z - (turn % 180 ? a : b), x + (turn % 180 ? b : a), z + (turn % 180 ? a : b)]
}
// The part of a room that kept its air: walls within, a ceiling, the water, a floor along the north side and steps up to it.
function aired(k, [x0, z0, x1, z1], level, ceiling, colour, trim) {
  const e = 0.012, low = level - 0.6, X0 = x0 + e, X1 = x1 - e, Z0 = z0 + e, Z1 = z1 - e, w = (x0 + x1) / 2, edge = z0 + (z1 - z0) * 0.52, top = level + 0.25
  k.indoor = 0.27
  k.face([X0, low, Z0], [X1, low, Z0], [X1, ceiling, Z0], [X0, ceiling, Z0], colour).face([X1, low, Z1], [X0, low, Z1], [X0, ceiling, Z1], [X1, ceiling, Z1], colour)
  k.face([X0, low, Z1], [X0, low, Z0], [X0, ceiling, Z0], [X0, ceiling, Z1], colour).face([X1, low, Z0], [X1, low, Z1], [X1, ceiling, Z1], [X1, ceiling, Z0], colour)
  k.face([x0, ceiling - e, z0], [x1, ceiling - e, z0], [x1, ceiling - e, z1], [x0, ceiling - e, z1], trim)
  for (let i = 1; i < 4; i++) k.box(x0 + (x1 - x0) * i / 4, ceiling - 0.24, (z0 + z1) / 2, 0.2, 0.24, z1 - z0 - 0.1, trim, { bevel: 0.03 })
  // The water, seen from above and from below.
  for (const [y, up] of [[level, 1], [level - 0.02, 0]]) { const q = [[X0, y, Z1], [X1, y, Z1], [X1, y, edge], [X0, y, edge]]; k.face(...up ? q : q.reverse(), 'wet 4f9fb0') }
  k.box(w, top - 0.35, (z0 + edge) / 2, x1 - x0 - 0.03, 0.35, edge - z0 - 0.03, 'planks a87c50', { bevel: 0.03 }).solid(x0, z0, x1, edge, top - 0.35, top)
  k.indoor = 0
  // Steps along the west wall, from under the water up to the boards.
  for (let i = 0; i < 6; i++) k.box(x0 + 0.65, top - 0.3 * (i + 1) - 0.12, edge + 0.2 + i * 0.4, 1.2, 0.2, 0.42, 'planks 8f6840', { bevel: 0.03 })
  k.solid(x0, edge, x0 + 1.25, edge + 2.4, top - 2.1, top, 0, -1.8)
  return { top, edge }
}

// ---- The tower: its top still looks out of the sea -----------------------------------------
const T = 4.2, IN = 3.4                // half of it, outside and inside
const BUOYS = [[-262, -196], [-200, -150], [-134, -104], [-72, -52]]
const buoy = (k, x, y, z, colour) => k.lathe(x, y - 0.35, z, [[0.12, 0], [0.42, 0.18], [0.46, 0.42], [0.3, 0.62], [0.13, 1.1], [0.1, 1.25], [0, 1.28]], colour, { sides: 12, smooth: true }).lathe(x, y + 0.32, z, [[0.29, 0], [0.24, 0.17]], 'f6f0e0', { sides: 12 }).ball(x, y + 1.05, z, 0.12, 'glow ffd77a', { sides: 8 }).solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y - 1, y + 0.9)
function beacon(shell) {
  const deck = SEA + 0.45
  shell.box(0, 11, 0, 2 * T, deck - 11.6, 2 * T, STONE, { bevel: 0.08, solid: true })
  shell.box(0, deck - 0.5, 0, 11, 0.5, 11, 'blocks e8dcc0 1.8 .5', { bevel: 0.08, solid: true }).box(0, deck - 1.1, 0, 9.8, 0.6, 9.8, SHADE, { bevel: 0.1, solid: true })
  // Steps into the water on two sides, for swimmers and for those who come by boat.
  for (const turn of [0, 180]) shell.within(0, 0, 0, turn, k => { for (let i = 0; i < 6; i++) k.box(0, deck - 0.28 * (i + 1) - 0.5, 5.5 + 0.2 + i * 0.4, 3.4, 0.5, 0.44, SHADE, { bevel: 0.04 }); k.solid(-1.7, 5.5, 1.7, 7.9, deck - 2.2, deck, 0, -1.68) })
  // Four piers and what is left of the vault they carried.
  for (const [x, z, h] of [[-1, -1, 5.6], [1, -1, 5.6], [-1, 1, 5.6], [1, 1, 3.3]]) shell.box(x * 2.7, deck - 0.1, z * 2.7, 1.5, h + 0.1, 1.5, STONE, { bevel: 0.07, solid: true }).box(x * 2.7, deck, z * 2.7, 1.8, 0.4, 1.8, PLAIN, { bevel: 0.06, solid: true })
  shell.within(0, 0, -2.7, 0, k => arch(k, deck + 3.65, 3.9, 0.55, 1.3, PLAIN)).within(-2.7, 0, 0, 90, k => arch(k, deck + 3.65, 3.9, 0.55, 1.3, PLAIN))
  shell.within(2.7, 0, 0, 90, k => arch(k, deck + 3.65, 3.9, 0.55, 1.3, PLAIN, 4, 8)).within(0, 0, 2.7, 0, k => arch(k, deck + 3.65, 3.9, 0.55, 1.3, PLAIN, 0, 3))
  // A golden Huahua sits on the corner and looks towards the harbour; under the arches burns the old light.
  shell.within(-2.7, deck + 5.5, -2.7, -90, k => k.box(0, 0, 0, 1.9, 0.35, 1.9, PLAIN, { bevel: 0.06, solid: true }).ball(0, 0.85, -0.1, 0.55, GOLD, { sides: 10, tall: 1.1 }).ball(0, 1.75, 0.1, 0.46, GOLD, { sides: 10 }).ball(0, 1.62, 0.52, 0.2, GOLD, { sides: 8 }).box(-0.24, 0.35, 0.42, 0.2, 0.75, 0.2, GOLD).box(0.24, 0.35, 0.42, 0.2, 0.75, 0.2, GOLD).within(-0.28, 2.05, 0.05, 0, k => k.board([[-0.2, 0], [0.2, 0], [-0.06, 0.72]], -0.06, 0.06, GOLD), { roll: 12 }).within(0.28, 2.05, 0.05, 0, k => k.board([[-0.2, 0], [0.2, 0], [0.06, 0.72]], -0.06, 0.06, GOLD), { roll: -12 }))
  shell.lathe(0, deck, 0, [[0.95, 0], [0.95, 0.35], [0.5, 0.5], [0.4, 1.0], [0.85, 1.25], [0.85, 1.4], [0, 1.3]], PLAIN, { sides: 12 }).ball(0, deck + 1.75, 0, 0.48, 'glow 9ffbe8', { sides: 12 }).ball(0, deck + 1.75, 0, 0.62, 'neon 6fe8dc .2 0', { sides: 4, tall: 1.5 }).solid(-0.75, -0.75, 0.75, 0.75, deck, deck + 1.4)
  for (const [x, z, s] of [[3.9, 3.2, 0.7], [4.3, -0.4, 0.5], [-3.9, 4.2, 0.55]]) shell.box(x, deck - 0.05, z, 1.3 * s, 0.9 * s, s, SHADE, { bevel: 0.08, turn: x * 40, tip: 6 }).solid(x - s / 2, z - s / 2, x + s / 2, z + s / 2, deck, deck + 0.75 * s)
  // Bubbles come up all over the city, buoys show the way from the harbour.
  VENTS.slice(0, 7).forEach(([x, z, r], i) => boil(shell, x - AX + 44, SEA, z - AZ - 22, r * 1.9, i + 1))
  BUOYS.forEach(([x, z], i) => buoy(shell, x + 44, SEA, z - 22, i % 2 ? 'f2b632' : 'e2553f'))
}
function tower(shell, inside) {
  inside.indoor = 0
  const door = [-1.1, 1.1, 0, 3], high = [-1.1, 1.1, 3.9, 6.1]
  for (const s of [-1, 1]) wall(shell, 1, s * 3.8, -T, T, 11, [door, high], STONE, { thick: 0.8 })
  for (const s of [-1, 1]) wall(shell, 0, s * 3.8, -IN, IN, 11, s > 0 ? [high] : [], STONE, { thick: 0.8 })
  // Two bands around it, and the frames of its doors.
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (const [y, h] of [[3.25, 0.4], [6.5, 0.4], [10.7, 0.5]]) t > 0 ? shell.box(0, y, s * 4.25, 8.9, h, 0.3, PLAIN, { bevel: 0.05 }) : shell.box(s * 4.25, y, 0, 0.3, h, 8.2, PLAIN, { bevel: 0.05 })
  for (const s of [-1, 1]) { shell.box(s * 5, -0.3, -1.7, 1.2, 1, 1.1, SHADE, { bevel: 0.08, solid: true }).box(s * 5, -0.3, 1.7, 1.2, 0.8, 1.1, SHADE, { bevel: 0.08, solid: true }) }
  const { top } = aired(inside, [-IN, -IN, IN, IN], 7.4, 10.6, 'blocks c9a878 1.1 .5', 'planks 7a5638')
  inside.indoor = 0.27
  inside.ball(1.4, top + 1.95, -3.1, 0.17, 'glow 9ffbe8', { sides: 8 }).bar([1.4, top + 2.15, -3.1], [1.4, 10.4, -3.1], 0.02, GOLD, 5).box(2.6, top, -2.9, 1.3, 0.5, 0.7, 'planks 8a5a34', { solid: true, bevel: 0.04 }).ware(LIGHTER, 2.4, top + 0.56, -2.85)
  jar(inside, -2.9, top, -2.9, 1.2); jar(inside, -2.4, top, -3.0, 0.9, '4f7f96'); heap(inside, 3, top, -1.6, 0.36, 3)
  inside.dog(0.4, -2.3, 0, { name: 'Gulper', look: tidy({ coat: 'blue', glasses: 'round', hat: 'beanie', hatColour: 'coral' }), doing: { loop: 'talk' }, lines: ['Air! The old tower kept a roomful. Breathe as much as you like.', 'Rising bubbles are as good as air. Swim into them and your breath comes back.', 'Follow the bubbles east. At the end stands a whole temple in a bubble!'] }, top)
  inside.indoor = 0
  const free = (x, z) => !near(x, z, [[-T, -T, T, T], [-9, -2, 9, 2], [8, -12, 12, -8]], 1.2)
  vent(inside, VENTS[0][0] - AX + 44, VENTS[0][1] - AZ - 22, SEA, 1.5, 1)
  garden(inside, 17, 20, free, 3, 6)
  shoal(inside, -8, 7, 5, 14, 3.4, FISH[1], 0.45, 2); shoal(inside, 7, 11, 6, 12, 5, FISH[3], 0.5, 5)
}

// ---- The avenue ----------------------------------------------------------------------------
function avenue(shell, inside) {
  inside.indoor = 0
  // The gate in the west: one side of its arch came down.
  for (const s of [-1, 1]) shell.box(-28, -0.6, s * 4.6, 3, 8.1 + s, 3, STONE, { bevel: 0.1, solid: true }).box(-28, 5.1, s * 4.6, 3.5, 0.45, 3.5, PLAIN, { bevel: 0.07 }).box(-28, -0.5, s * 4.6, 3.6, 1.3, 3.6, SHADE, { bevel: 0.1, solid: true })
  shell.within(-28, 0, 0, 90, k => arch(k, 5.5, 6.2, 1.1, 2.6, PLAIN, 0, 5))
  rubble(shell, -24.6, -4.8, 6, 2.2, 5)
  paving(inside, -26, -3.9, 30, 3.9, 8)
  const rows = [[7.2, 0, 0], [7.2, 9, 90], null, [7.2, 0, 0], [7.2, 0, 0], [3.1, 0, 0, 1], [7.2, 13, 70], [7.2, 0, 0]], south = [[7.2, 7, -20], [4.2, 0, 0, 1], [7.2, 0, 0], [7.2, 0, 0], [7.2, 15, 130], null, [7.2, 0, 0], [2.2, 0, 0, 1]]
  for (const [s, list] of [[-1, rows], [1, south]]) list.forEach((c, i) => { if (c) column(shell, -20 + i * 6, s * 6, c[0], { lean: c[1], turn: c[2], head: !c[3] }) })
  // What still lies across two that stand.
  shell.box(1, 8.1, -6, 7.6, 0.9, 1.5, STONE, { bevel: 0.07, solid: true }).box(-5, 8.1, 6, 7.6, 0.9, 1.5, STONE, { bevel: 0.07, solid: true })
  toppled(shell, -6, -9.6, 62, 4); toppled(shell, 11, 9.4, 100, 4); rubble(shell, 24, 8.5, 5, 2, 9); rubble(shell, -10, 10, 5, 2.4, 11)
  const free = (x, z) => abs(z) > 4.4 && !near(x, z, [[-30.5, -7, -25.5, 7], ...[-1, 1].map(s => [-21, s * 6 - 0.8, 23, s * 6 + 0.8]), [-24, 9, -14, 26], [-6, 10, -2, 14]], 0.6)
  vent(inside, VENTS[1][0] - AX + 30, 0, SEA, 1.5, 2)
  garden(inside, 27, 46, free, 7, 5)
  for (const [x, z, k] of [[-20, -7.4, 0], [-8, 4.6, 3], [4, -7.3, 1], [10, 4.7, 2], [16, -4.7, 4]]) coral(inside, x, z, 1.2, k, x + 40)
  for (const [x, z] of [[-17, -4.6], [-11, 4.7], [-1, -4.6], [13, -4.8], [19, 4.8]]) trinket(inside, x, z, 2, x + 60)
  shoal(inside, -6, 5, -3, 16, 4.5, FISH[0], 0.5, 7); shoal(inside, 14, 9, 4, 12, 6, FISH[2], 0.55, 9)
}

// ---- The temple in the great bubble --------------------------------------------------------
function temple(shell, inside) {
  inside.indoor = 0
  const y = 1.5
  shell.lathe(0, -0.3, 0, [[17.2, 0], [17.2, 0.33], [0, 0.33]], FLOOR, { sides: 40 })
  for (let i = 0; i < 5; i++) shell.box(0, i ? i * 0.3 - 0.1 : -0.5, 0, 20 - i * 1.2, i ? 0.4 : 0.8, 20 - i * 1.2, i % 2 ? 'blocks e8dcc0 1.6 .4' : 'blocks dccfb0 1.4 .4', { bevel: 0.04, solid: true })
  // A star of many stones in its floor.
  ;[[5.1, '3f8f96'], [4.7, 'f0e6cc'], [3.3, 'd9a441'], [3.05, '2f6f8c']].forEach(([r, c], i) => shell.lathe(0, y, 0, [[r, 0], [r, 0.012 + i * 0.012], [0, 0.012 + i * 0.012]], 'plaster ' + c, { sides: 32 }))
  for (let i = 0; i < 8; i++) shell.within(0, y, 0, i * 45, k => { const h = i % 2 ? 0.064 : 0.072, l = i % 2 ? 2.4 : 2.95; k.face([-0.45, h, 1.2], [0, h, l], [0.45, h, 1.2], [0, h, 0.2], i % 2 ? 'd9a441' : 'f0e6cc') })
  for (let i = 0; i < 12; i++) { const a = (i * 30 + 15) * PI / 180; column(shell, 6.1 * sin(a), 6.1 * cos(a), 3.9, { r: 0.42, y }) }
  shell.lathe(0, 6.25, 0, [[5.45, 0], [6.9, 0], [6.9, 0.55], [7.2, 0.7], [7.2, 0.95], [5.45, 0.95], [5.45, 0]], PLAIN, { sides: 36 })
  round(shell, 0, 0, 6.9, 6.25, 7.2)
  for (let i = 0; i < 36; i++) { const a = (i + 0.5) * PI / 18; shell.within(6.92 * sin(a), 6.4, 6.92 * cos(a), i * 10 + 5, k => k.box(0, 0, 0, 0.5, 0.26, 0.08, i % 2 ? '3f8f96' : 'd9a441', { bevel: 0 })) }
  const curve = (r, h, n = 7) => Array.from({ length: n + 1 }, (_, i) => [r * cos(i / n * 1.45), h * sin(i / n * 1.45)])
  shell.lathe(0, 7.2, 0, curve(6.6, 3.3), 'tiles 5fb0a4', { sides: 28, smooth: true })
  for (let i = 0; i < 12; i++) shell.within(0, 7.2, 0, i * 30 + 15, k => { const c = curve(6.62, 3.32, 6); for (let j = 0; j < 6; j++) k.bar([0, c[j][1], c[j][0]], [0, c[j + 1][1], c[j + 1][0]], 0.1, GOLD, 5) })
  shell.lathe(0, 10.35, 0, [[0.95, 0], [0.95, 0.25], [0.4, 0.4], [0.3, 0.6]], GOLD, { sides: 12 }).ball(0, 11.05, 0, 0.3, 'glow d8fff2', { sides: 10 })
  ;[[6.3, 7.2, 8.1], [5.6, 8.1, 9], [4.4, 9, 9.7], [2.9, 9.7, 10.25], [0.9, 10.25, 10.7]].forEach(([r, a, b]) => round(shell, 0, 0, r, a, b))
  // Within, the sky as it was that night.
  inside.lathe(0, 7.18, 0, curve(5.46, 2.9).reverse(), 'plaster ' + NIGHT, { sides: 24, smooth: true })
  const roll = dice(77)
  for (let i = 0; i < 44; i++) { const a = roll() * 6.28, t = 0.12 + 1.15 * roll(), s = 0.035 + 0.05 * roll(); inside.ball(5.36 * cos(t) * sin(a), 7.18 + 2.82 * sin(t), 5.36 * cos(t) * cos(a), s, i % 4 ? 'glow ffe9a0' : 'glow 9ffbe8', { sides: 4 }) }
  // The great shell and its pearl.
  shell.lathe(0, y, 0, [[1.75, 0], [1.75, 0.3], [1.3, 0.36], [1.3, 0.62], [0, 0.62]], PLAIN, { sides: 20 }).solid(-1.3, -1.3, 1.3, 1.3, y, y + 0.3).solid(-1, -1, 1, 1, y + 0.3, y + 0.62)
  inside.within(0, y + 0.6, 0, -90, k => {
    const fan = (tip, flip) => k.within(0, 0.16, -0.75, 0, k => { for (let i = -4; i <= 4; i++) { const a = i * 0.26, l = 1.75 - 0.03 * i * i; k.within(0, 0, 0, a * 57.3, k => k.ball(0, 0, l * 0.52, 0.3, i % 2 ? 'f7b8c4' : 'fbd6d0', { sides: 8, tall: 0.42 }).box(0, -0.05 - 0.009 * abs(i), l * 0.5, 0.36 + 0.02 * abs(i), 0.12, l, i % 2 ? 'f3a0b4' : 'f8c4c4', { bevel: 0.05 })) } }, { tip })
    fan(4); fan(-62)
    k.ball(0, 0.62, 0.1, 0.42, 'glow fdf6ff', { sides: 16 }).solid(-0.9, -0.9, 0.9, 0.9, 0, 0.9)
  })
  heap(inside, 1.9, y, 1.9, 0.62, 2); heap(inside, 2.2, y, -1.7, 0.5, 5); jar(inside, 2.8, y, 2.4, 1.3); jar(inside, 2.9, y, -2.5, 1.5, '4f7f96'); jar(inside, 3.4, y, 1.6, 0.9, 'd9a441')
  inside.box(-2.6, y, 3.4, 1.7, 0.42, 0.6, PLAIN, { solid: true, bevel: 0.05 }).box(-2.6, y, -3.4, 1.7, 0.42, 0.6, PLAIN, { solid: true, bevel: 0.05 }).ware(BINOCULARS, -2.3, y + 0.5, 3.4)
  // Two Huahuas of stone at the steps, lamps around the square, and a garden that stayed dry.
  for (const s of [-1, 1]) shell.within(-11.6, 0, s * 3.4, -90, k => { k.box(0, -0.3, -0.2, 1.7, 0.9, 2.6, SHADE, { bevel: 0.06, solid: true }).box(0, 0.6, -0.5, 0.95, 0.75, 1.7, PLAIN, { bevel: 0.25 }).box(0, 0.6, 0.25, 0.85, 1.25, 0.7, PLAIN, { bevel: 0.24 }).solid(-0.45, -1.3, 0.45, 0.6, 0.6, 1.9); for (const t of [-1, 1]) k.box(t * 0.27, 0.6, 0.75, 0.22, 0.24, 0.9, PLAIN, { bevel: 0.08 }).within(t * 0.3, 2.45, 0.35, 0, k => k.board([[-0.2, 0], [0.2, 0], [t * 0.2, 0.75]], -0.06, 0.06, PLAIN), { roll: -t * 14 }).ball(t * 0.17, 2.2, 0.82, 0.075, '5a4a3c', { sides: 6 }); k.ball(0, 2.12, 0.4, 0.48, PLAIN, { sides: 12 }).ball(0, 1.98, 0.84, 0.2, PLAIN, { sides: 8, tall: 0.8 }).ball(0, 2.06, 1.03, 0.065, '5a4a3c', { sides: 6 }) })
  for (let i = 0; i < 8; i++) {
    const a = (i * 45 + 22.5) * PI / 180, x = 13.6 * sin(a), z = 13.6 * cos(a)
    shell.lathe(x, 0, z, [[0.42, 0], [0.42, 0.18], [0.16, 0.3], [0.13, 1.25], [0.4, 1.5], [0.4, 1.58], [0, 1.5]], PLAIN, { sides: 9 }).solid(x - 0.28, z - 0.28, x + 0.28, z + 0.28, 0, 1.55)
    inside.within(x, 1.52, z, i * 30, k => { for (const [u, w, h, t] of [[0, 0, 0.75, 0], [0.13, 0.06, 0.5, 16], [-0.12, 0.08, 0.42, -18]]) k.lathe(u, 0, w, [[0.1, 0], [0.13, h * 0.7], [0, h]], 'glow 8ff4e4', { sides: 5, roll: -t }) })
  }
  for (const [x, z, s] of [[8.5, 11, 1], [-7.5, 12.2, 0.9], [-7, -12.4, 1], [11.8, -7.8, 1.1], [9.5, -11.4, 0.8]]) {
    shell.lathe(x, 0, z, [[0.5 * s, 0], [0.75 * s, 0.62 * s], [0.65 * s, 0.62 * s], [0.6 * s, 0.5 * s], [0, 0.5 * s]], 'c8794a', { sides: 12 }).solid(x - 0.58 * s, z - 0.58 * s, x + 0.58 * s, z + 0.58 * s, 0, 0.6 * s)
    coral(inside, x, z, 1.2 * s, 0, x + 50, 0.55 * s); coral(inside, x + 0.3, z, 0.7 * s, 4, x + 30, 0.55 * s)
  }
  shell.box(12.6, 0, 3.4, 0.7, 0.45, 2.2, PLAIN, { solid: true, bevel: 0.05 })
  inside.dog(-1.9, 1.4, -70, { name: 'Oracle Pearl', house: 'temple', look: tidy({ coat: 'mint', hat: 'crown', neck: 'scarf', neckColour: 'plum', eyes: 'starry' }), doing: { loop: 'talk' }, lines: ['Welcome to Pawsidonia. We sank on a Tuesday. We kept the best bubble.', 'This is the Great Pearl. It hums when somebody throws a ball, anywhere in the vale.', 'The way up? Out through the skin of the bubble, then swim into the rising bubbles.'] }, y + 0.05)
  inside.dog(11.6, 3.4, -90, { name: 'Finn', house: 'temple', look: tidy({ coat: 'ginger', glasses: 'round', bottom: 'shorts', bottomColour: 'sky' }), doing: { sit: 1, loop: 'look' }, lines: ['I came for the wreck in the north-east. Somebody left gold in her belly.', 'A second city lies north-west, by three white buoys. Smaller. Very good jars.'] }, 0.03)
}

// ---- The first Huahua, who lost his head -----------------------------------------------------
function statue(shell, inside) {
  inside.indoor = 0
  const S = 'plaster dfd0ac', D = 'plaster c4b38c'
  shell.box(0, -0.6, -5, 11, 1.6, 10.5, STONE, { bevel: 0.12, solid: true }).box(0, 1, -5, 9.4, 0.8, 9, 'blocks dccfb0 1.5 .8', { bevel: 0.1, solid: true })
  shell.within(0, 1.8, -5, 0, k => {
    // He sat: haunches, back, chest and two long legs. Where the neck was the stone is torn.
    for (const s of [-1, 1]) k.ball(s * 2.3, 1.7, -1.3, 1.9, S, { sides: 14, tall: 1.05 }).box(s * 2.5, 0, 0.9, 1.5, 0.95, 3.4, S, { bevel: 0.35 }).lathe(s * 1.15, 0, 2.1, [[0.72, 0], [0.6, 1.2], [0.78, 4.4], [0.4, 5]], S, { sides: 12, smooth: true }).box(s * 1.15, 0, 2.7, 1.35, 0.7, 1.9, S, { bevel: 0.28 })
    k.lathe(0, 0, -0.6, [[2.6, 0], [2.7, 1.6], [2.35, 3.6], [1.9, 5.4], [1.55, 6.4]], S, { sides: 16, smooth: true })
    k.lathe(0, 6.35, -0.6, [[1.55, 0], [1.2, 0.5], [0.9, 0.2], [0.35, 0.75], [0, 0.4]], D, { sides: 7 })
    k.lathe(0, 5.2, -0.45, [[2.02, 0], [2.12, 0.18], [1.95, 0.5]], GOLD, { sides: 18 }).ball(0, 4.75, 1.62, 0.42, GOLD, { sides: 10 })
    k.solid(-4.2, -3.2, 4.2, 3.6, 0, 0.9).solid(-3.6, -3, 3.6, 0.7, 0.9, 3.2).solid(-1.9, -2.7, 1.9, 2.6, 3.2, 5).solid(-1.5, -2.1, 1.5, 0.9, 5, 6.7)
    k.bar([0, 0.5, -3], [1.8, 0.4, -4.1], 0.45, S, 9)
  })
  // The head, half in the sand, one ear off.
  shell.within(-5.8, 1.35, 6.2, 38, k => {
    k.ball(0, 0, 0, 2.9, S, { sides: 20, tall: 0.92 }).ball(0, -0.75, 2.55, 1.3, S, { sides: 14, tall: 0.78 }).ball(0, -0.3, 3.75, 0.4, '5d5148', { sides: 10, tall: 0.75 })
    for (const s of [-1, 1]) k.ball(s * 1.15, 0.45, 2.35, 0.52, '5d5148', { sides: 12 }).ball(s * 1.2, 0.62, 2.76, 0.15, 'fff6de', { sides: 6 }).box(s * 1.15, 1.02, 2.35, 1.1, 0.26, 0.6, S, { bevel: 0.1, roll: s * -14 })
    k.within(1.75, 1.9, -0.2, 0, k => k.board([[-1.1, 0], [1.1, 0], [0.75, 2.5], [0.3, 3.1]], -0.35, 0.35, S), { roll: -24 }).within(1.75, 1.9, -0.2, 0, k => k.board([[-0.6, 0.35], [0.62, 0.35], [0.4, 2.0]], 0.35, 0.42, 'e8a890'), { roll: -24 })
    k.lathe(-1.75, 1.7, -0.2, [[1.05, 0], [0.7, 0.5], [0.3, 0.3], [0, 0.55]], D, { sides: 6, roll: 24 })
  }, { roll: 17, tip: -6 })
  shell.solid(-8.1, 3.9, -3.5, 8.5, -1, 3.4).solid(-7.2, 3.4, -4.4, 9, 3.4, 3.9).solid(-4.9, 7.6, -2.1, 10.2, -1, 1.6)
  shell.within(2.6, -0.1, 10, 74, k => k.board([[-1.1, 0], [1.1, 0], [0.75, 2.5], [0.3, 3.1]], -0.35, 0.35, S), { tip: -80 }); shell.solid(0.2, 9, 2.6, 11, -0.5, 0.45)
  rubble(shell, 5.5, 3.5, 6, 2.6, 21); rubble(shell, -8, -3, 5, 2, 23)
  const v = [VENTS[2][0] - AX + 14, VENTS[2][1] - AZ + 36]
  vent(inside, ...v, SEA, 1.5, 3)
  garden(inside, 19, 32, (x, z) => !near(x, z, [[-5.6, -10.5, 5.6, 0.5], [-9, 3, -1.5, 10.5], [0, 8.8, 3, 11.2], [v[0] - 2, v[1] - 2, v[0] + 2, v[1] + 2]]), 13, 6)
  coral(inside, 1.6, -6.4, 1.1, 4, 5, 8.3); coral(inside, -3.6, -5.6, 1.3, 1, 6, 4.9); coral(inside, -6.6, 5.4, 1.2, 0, 9, 3.9); coral(inside, 3.4, -2.2, 0.9, 3, 12, 2.7)
  shoal(inside, 0, 9.5, -5, 18, 4.2, FISH[3], 0.5, 13); shoal(inside, 7, 5, 6, 10, 3, FISH[1], 0.45, 15)
}

// ---- Where they lived ----------------------------------------------------------------------
function homes(shell, inside) {
  inside.indoor = 0
  const full = [[-19, 10, 8, 7, 4.4, 180, 1], [-7, 11, 8, 8, 5, 180, 2], [5, 11, 7, 7, 3.8, 180, 3], [-6, -7, 8, 7, 4.2, 0, 4], [5, -8.5, 8, 7, 5.2, 0, 5], [19, 8, 8, 7, 4.6, -90, 6]].map(h => house(shell, ...h))
  paving(inside, -22, -1.6, 13, 3.6, 5)
  // A fountain where the streets meet, dry in its own way.
  shell.lathe(13.8, -0.2, -9.5, [[1.7, 0], [1.7, 0.75], [1.4, 0.75], [1.4, 0.45], [0, 0.45]], PLAIN, { sides: 14 }).lathe(13.8, 0.2, -9.5, [[0.4, 0], [0.25, 1.3], [0.85, 1.6], [0.8, 1.72], [0, 1.6]], PLAIN, { sides: 12 }).solid(12.4, -10.9, 15.2, -8.1, -0.3, 0.55).solid(13.4, -9.9, 14.2, -9.1, 0.5, 1.9)
  coral(inside, 13.8, -9.5, 0.9, 4, 3, 1.8)
  const v = [3, 5].map(i => [VENTS[i === 3 ? 3 : 4][0] - AX + 8, VENTS[i === 3 ? 3 : 4][1] - AZ - 42])
  v.forEach(([x, z], i) => vent(inside, x, z, SEA, 1.5, 4 + i))
  garden(inside, 26, 46, (x, z) => !near(x, z, [...full, [-22, -2, 13, 4], [12, -11.5, 15.5, -7.5], ...v.map(([x, z]) => [x - 2, z - 2, x + 2, z + 2])]), 19, 4.5)
  heap(inside, 6.2, 0.03, 12.6, 0.4, 8); jar(inside, -8, 0.03, 13, 1.4, 'd9a441')
  shoal(inside, -2, 5.5, 2, 16, 5, FISH[2], 0.45, 21); shoal(inside, 12, 3, 4, 10, 3.6, FISH[0], 0.4, 22)
}

// ---- The ship that came to look for it -------------------------------------------------------
function hull(k, from, to, deck) {
  // Ribs of a ship 22 metres long, its keel along x: how wide and how deep it is there.
  const L = 22, st = i => { const t = i / 11 * 2 - 1, w = 3 * (1 - max(0, t) ** 3) * (1 - 0.35 * max(0, -t) ** 3) + 0.06, low = 0.9 * max(0, t) ** 4 + 0.35 * max(0, -t) ** 4, top = 3.6 + 1.0 * t * t; return { x: t * L / 2, p: j => { const a = j / 6; return [low + (top - low) * a * a * 0.9 + (top - low) * 0.1 * a, w * sin(min(1, a * 1.12) * PI / 2)] } } }
  for (let i = from; i < to; i++) for (const s of [-1, 1]) for (let j = 0; j < 6; j++) {
    if ((i * 7 + j * 5 + (s > 0 ? 3 : 0)) % 13 === 0 && j > 1 && j < 5) continue // planks that are gone
    const a = st(i), b = st(i + 1), [ay, az] = a.p(j), [by, bz] = b.p(j), [cy, cz] = b.p(j + 1), [dy, dz] = a.p(j + 1), q = [[a.x, ay, s * az], [b.x, by, s * bz], [b.x, cy, s * cz], [a.x, dy, s * dz]], c = j === 5 ? 'planks a8483a' : j === 4 ? 'planks d8b878' : j % 2 ? 'planks 80583a' : 'planks 8f6644'
    const inner = q.map(([x, y, z]) => [x, y + 0.03, z - s * 0.09])
    s > 0 ? k.face(...q, c).face(...inner.reverse(), 'planks 6b4a32') : k.face(...q.reverse(), c).face(...inner, 'planks 6b4a32')
  }
  for (let i = from; i <= to; i++) { const a = st(i); for (const s of [-1, 1]) for (let j = 0; j < 6; j += 2) { const [y0, z0] = a.p(j), [y1, z1] = a.p(min(6, j + 2) ); k.bar([a.x, y0, s * (z0 - 0.08)], [a.x, y1 + (j === 4 ? 0.25 : 0), s * (z1 - 0.08)], 0.1, 'planks 5f422c', 5) } }
  for (let i = from; i < to; i++) { const a = st(i), b = st(i + 1); k.bar([a.x, a.p(0)[0], 0], [b.x, b.p(0)[0], 0], 0.2, 'planks 5f422c', 6) }
  if (deck) for (let i = deck[0]; i < deck[1]; i++) { const a = st(i), w = min(a.p(5)[1], st(i + 1).p(5)[1]) - 0.1; k.box(a.x + 1, 2.7, 0, 1.96, 0.14, 2 * w, 'planks a27a50', { bevel: 0.02 }) }
}
function wreck(shell, inside) {
  inside.indoor = 0
  // She broke in two on the ground: the stern stands nearly straight, the bow lies on its side.
  shell.within(-1.5, -0.7, 4, 0, k => hull(k, 0, 5, [0, 3]), { tip: 9 })
  shell.within(3.5, -0.9, 5.4, 0, k => hull(k, 6, 11, [9, 11]), { tip: -17 })
  // Both can be swum into where they broke. What stops a swimmer: the sides, the deck, the floor.
  shell.solid(-12.6, 0.6, -2.6, 1.7, -1, 2.9).solid(-12.6, 6.3, -2.6, 7.4, -1, 2.4).solid(-13, 1.6, -12.2, 6.6, -1, 2.8).solid(-12.6, 1.2, -6.8, 6.8, 2.0, 2.45)
  shell.solid(4.6, 2.5, 12.5, 3.5, -1, 2.2).solid(4.6, 7.3, 11, 8.6, -1, 3).solid(11.6, 3.4, 14.4, 6.8, -1, 3)
  // Her mast, her wheel, a chest, and what fell out of it.
  shell.bar([-7.6, 1.8, 4], [-7.2, 9.2, 2.6], 0.22, 'planks 7a5638', 8).bar([-7.4, 7.2, 0.4], [-7.3, 7.5, 5.4], 0.12, 'planks 7a5638', 6).solid(-7.8, 3, -7, 4.2, 2.4, 9)
  shell.bar([1.5, 0.2, -6.5], [9.5, 0.45, -3.2], 0.2, 'planks 7a5638', 8).solid(1.5, -6.6, 5.5, -4.7, -0.5, 0.45).solid(5.5, -5, 9.5, -3.1, -0.5, 0.6)
  inside.face([-7.35, 4.2, 0.6], [-7.35, 4.6, 5.1], [-7.3, 7.4, 5.2], [-7.4, 7.1, 0.5], 'cloth d8cfb8').face([-7.4, 7.1, 0.5], [-7.3, 7.4, 5.2], [-7.35, 4.6, 5.1], [-7.35, 4.2, 0.6], 'cloth d8cfb8')
  inside.box(-9.6, 0.05, 4, 1.3, 0.6, 0.8, 'planks 8a5a34', { solid: true, bevel: 0.05 }).box(-9.6, 0.62, 3.55, 1.3, 0.14, 0.8, 'planks 9a6a42', { bevel: 0.05, tip: -64 }).box(-9.6, 0.1, 4.42, 0.24, 0.3, 0.06, GOLD); heap(inside, -9.6, 0.56, 4, 0.46, 4); heap(inside, -7.7, 0.02, 4.4, 0.55, 6); heap(inside, 0.8, 0, 4.6, 0.7, 9)
  for (const [x, z, t] of [[0.2, 1.6, 20], [1.6, 7.4, 70], [-0.6, 7.6, 130]]) inside.within(x, 0.36, z, t, k => k.lathe(0, 0, -0.5, [[0, 0], [0.3, 0], [0.39, 0.5], [0.3, 1], [0, 1]], 'planks a5733f', { sides: 10 }).lathe(0, 0, -0.32, [[0.36, 0], [0.38, 0.08]], '5f5a60', { sides: 10 }).lathe(0, 0, 0.24, [[0.38, 0], [0.36, 0.08]], '5f5a60', { sides: 10 }), { tip: 90 }).solid(x - 0.38, z - 0.38, x + 0.38, z + 0.38, -0.3, 0.7)
  // Her anchor.
  shell.within(10.5, 0.2, 0, 35, k => k.bar([0, 0, -1.2], [0, 0.35, 1.1], 0.1, 'metal 6b6f7c', 7).bar([-0.6, 0.4, 0.9], [0.6, 0.4, 0.9], 0.07, 'metal 6b6f7c', 6).bar([0, 0, -1.2], [0.85, 0.25, -0.6], 0.09, 'metal 6b6f7c', 6).bar([0, 0, -1.2], [-0.85, 0.05, -0.6], 0.09, 'metal 6b6f7c', 6))
  const v = [VENTS[5][0] - AX - 44, VENTS[5][1] - AZ + 30]
  vent(inside, ...v, SEA, 1.5, 6)
  garden(inside, 19, 30, (x, z) => !near(x, z, [[-13.5, -0.5, 15, 9], [1, -7, 10, -2.5], [v[0] - 2, v[1] - 2, v[0] + 2, v[1] + 2]]), 23, 6.5)
  coral(inside, -10.8, 6.6, 0.9, 0, 4, 2.5); coral(inside, 8, 8, 1, 2, 7, 3); coral(inside, 12.6, 5, 1.1, 1, 8, 3)
  shoal(inside, -2, 6.5, 4, 20, 5.5, FISH[1], 0.5, 31); shoal(inside, -8, 1.4, 4, 5, 1.5, FISH[0], 0.35, 33)
}

// ---- The arches that brought the water -------------------------------------------------------
function arches(shell, inside) {
  inside.indoor = 0
  // Piers from north to south, seven metres apart; between some of them the arch still stands.
  const zs = [-28, -21, -14, -7, 0, 7, 14, 21, 28], high = [6, 6, 6, 3.4, 6, 6, 6, 6, 2.2], spans = [1, 1, [0, 3], 0, 1, 1, [4, 8], 0]
  zs.forEach((z, i) => shell.box(0, -0.6, z, 2.2, high[i] + 0.6, 2, STONE, { bevel: 0.08, solid: true }).box(0, -0.5, z, 2.7, 1.1, 2.5, SHADE, { bevel: 0.08, solid: true }).box(0, high[i] - 0.1, z, 2.5, 0.35, 2.3, PLAIN, { bevel: 0.05, solid: true }))
  spans.forEach((s, i) => { if (s) shell.within(0, 0, zs[i] + 3.5, 90, k => arch(k, 6.25, 5, 0.6, 1.9, PLAIN, ...s === 1 ? [] : s)) })
  // The channel on top.
  for (const [a, b] of [[-29.2, -13], [-1.2, 15.2]]) { shell.box(0, 9.35, (a + b) / 2, 2.3, 0.3, b - a, STONE, { bevel: 0.06, solid: true }); for (const s of [-1, 1]) shell.box(s * 0.95, 9.65, (a + b) / 2, 0.4, 0.7, b - a, 'blocks dccfb0 1.4 .7', { bevel: 0.06, solid: true }) }
  for (const z of [-28, -21, -14, 0, 7, 14]) shell.box(0, 6.2, z, 1.9, 3.2, 1.98, STONE, { bevel: 0.05, solid: true })
  rubble(shell, 1.5, -7, 8, 3.4, 41); rubble(shell, -1, 24.5, 9, 3.6, 43)
  const v = [VENTS[6][0] - AX - 58, VENTS[6][1] - AZ - 6]
  vent(inside, ...v, SEA, 1.5, 7)
  garden(inside, 31, 44, (x, z) => abs(x) < 17 && !near(x, z, [[-1.7, -30, 1.7, 30], [v[0] - 2, v[1] - 2, v[0] + 2, v[1] + 2]]), 29, 6)
  coral(inside, 0.2, -20, 1, 4, 4, 10.3); coral(inside, -0.2, 5, 1, 0, 5, 10.3)
  shoal(inside, 0, 4, -10, 16, 6, FISH[0], 0.55, 41); shoal(inside, 0, 8, 10, 14, 5, FISH[2], 0.5, 43)
}

// ---- The harbour town --------------------------------------------------------------------------
function amphora(k, x, z, s, colour, lies = null) {
  const make = k => { k.lathe(0, 0, 0, [[0.05, 0], [0.12, 0.12], [0.34, 0.6], [0.33, 0.82], [0.12, 1.08], [0.1, 1.3], [0.17, 1.36], [0.1, 1.33]], colour, { sides: 10, smooth: true }); for (const t of [-1, 1]) k.bar([t * 0.1, 1.24, 0], [t * 0.27, 1.16, 0], 0.03, colour, 4).bar([t * 0.27, 1.17, 0], [t * 0.28, 0.9, 0], 0.03, colour, 4) }
  lies === null ? k.within(x, -0.12, z, s * 90, make, { size: s, tip: 5 }).solid(x - 0.26 * s, z - 0.26 * s, x + 0.26 * s, z + 0.26 * s, -0.3, 1.1 * s) : k.within(x, 0.2 * s, z, lies, make, { size: s, tip: 84 })
}
const RED = 'plaster d8604a', WHITE = 'plaster f2e8d4'
function haven(shell, inside) {
  inside.indoor = 0
  const full = [[2, -26, 8, 7, 4.4, 0, 7], [-31, 3, 7, 8, 4.8, 90, 8], [-20, 20, 8, 7, 4, 180, 1], [-6, 31, 8, 7, 4.6, 180, 5], [28, 24, 8, 7, 4.2, -90, 9]].map(h => house(shell, ...h))
  // The house of the harbour master still has its roof, and under it air.
  const [x, z, a, b] = [-17, -13, 4.2, 5.2], coat = 'plaster e3a68e', window = [-0.9, 0.9, 0.9, 2.5]
  shell.within(x, 0, z, 0, k => {
    wall(k, 1, a - 0.3, -b, b, 7.4, [[0.6, 2.8, 0, 2.6]], coat, { thick: 0.6 }); wall(k, 1, 0.3 - a, -b, b, 7.4, [[1.4, 3.4, 0.6, 2.5]], coat, { thick: 0.6 })
    wall(k, 0, b - 0.3, 0.6 - a, a - 0.6, 7.4, [window], coat, { thick: 0.6 }); wall(k, 0, 0.3 - b, 0.6 - a, a - 0.6, 7.4, [window], coat, { thick: 0.6 })
    k.box(0, 7, 0, 7.3, 0.4, 9.3, SHADE, { bevel: 0, solid: true })
    k.board([[-a - 0.5, 7.3], [a + 0.5, 7.3], [0, 8.9]], -b - 0.5, b + 0.5, 'planks 9a7448').solid(-a - 0.4, -b - 0.4, a + 0.4, b + 0.4, 7.3, 7.7).solid(-a * 0.6, -b - 0.4, a * 0.6, b + 0.4, 7.7, 8.25).solid(-a * 0.3, -b - 0.4, a * 0.3, b + 0.4, 8.25, 8.7)
    for (const s of [-1, 1]) k.within(s * 2.4, 8.18, 0, 0, k => k.box(0, 0, 0, 5.2, 0.16, 11.8, 'tiles c8674a', { bevel: 0.04 }), { roll: -s * 18.8 })
    k.box(a, 2.57, 1.7, 0.3, 0.33, 2.8, PLAIN, { bevel: 0.05 }).box(a + 0.7, -0.3, 1.7, 1.2, 0.5, 2.6, SHADE, { bevel: 0.08, solid: true })
    for (const s of [-1, 1]) k.box(s * a, 4.2, -2, 0.12, 1.3, 1.4, 'planks 4f8f96', { bevel: 0.04 }).box(s * a, 4.2, 2, 0.12, 1.3, 1.4, 'planks 4f8f96', { bevel: 0.04 })
  })
  const { top } = aired(inside, [x - 3.6, z - 4.6, x + 3.6, z + 4.6], 3.4, 7, 'plaster dcb98c', 'planks 7a5638')
  inside.indoor = 0.27
  inside.within(x, top, z, 0, k => {
    k.ball(0.4, 2.3, -2.4, 0.17, 'glow ffc860', { sides: 8 }).bar([0.4, 2.45, -2.4], [0.4, 3.15, -2.4], 0.02, '6a5a50', 5)
    k.box(2.7, 0, -3.4, 1.5, 0.42, 2, 'planks 8a5a34', { solid: true, bevel: 0.05 }).box(2.7, 0.42, -3.4, 1.4, 0.16, 1.9, 'cloth 5f8fb8', { bevel: 0.06 }).box(2.7, 0.56, -4.1, 1.0, 0.14, 0.45, 'cloth f0e6d0', { bevel: 0.06 })
    k.box(-2.4, 0, -4.05, 1.9, 0.72, 0.8, 'planks 9a6a42', { solid: true, bevel: 0.04 }).ware(CORN, -2.8, 0.8, -4).ware(BINOCULARS, -2.0, 0.8, -4)
    heap(k, 2.6, 0, -0.9, 0.5, 12); jar(k, -3.1, 0, -2.6, 1.3); jar(k, -3.05, 0, -1.9, 1, '4f7f96')
    k.dog(0.2, -1.9, 0, { name: 'Old Salt', look: tidy({ coat: 'silver', beard: 'beard', hat: 'cap', hatColour: 'navy', top: 'stripes', topColour: 'navy' }), doing: { loop: 'talk' }, lines: ['Ahoy! Mind the wet floor. It is four metres deep.', 'I was harbour master here. I still am. Business is slow.', 'Jars, jars, jars. We sold olives. Nobody has ever liked olives.'] })
  })
  inside.indoor = 0
  // The lighthouse: what is left of it, and its lamp room beside it.
  ;[[3.5, 0, 2.2, WHITE], [3.25, 2.2, 2.2, RED], [3.0, 4.4, 2.2, WHITE], [2.75, 6.6, 1.1, RED]].forEach(([r, y, h, c]) => shell.lathe(28, y - (y ? 0 : 0.5), -13, [[r, 0], [r - 0.25 * h / 2.2, h + (y ? 0 : 0.5)]], c, { sides: 18, smooth: true }))
  shell.lathe(28, 7.7, -13, [[2.62, 0], [2.1, 0.75], [1.6, 0.1], [0.8, 0.6], [0, 0.2]], SHADE, { sides: 9 }).box(24.7, -0.3, -13, 0.6, 2.7, 1.5, 'planks 4f8f96', { bevel: 0.05 }).box(24.6, 2.4, -13, 0.7, 0.3, 2, PLAIN, { bevel: 0.05 })
  round(shell, 28, -13, 3.3, -1, 4.4); round(shell, 28, -13, 2.8, 4.4, 8)
  shell.within(20.5, 1.1, -20.5, 25, k => { k.lathe(0, 0, 0, [[0, 0], [1.9, 0], [1.9, 0.3], [0, 0.3]], RED, { sides: 14 }).lathe(0, 0.3, 0, [[1.3, 0], [1.3, 1.7]], 'glass bfe8e8', { sides: 10 }).lathe(0, 2, 0, [[1.7, 0], [1.7, 0.15], [0, 1.2]], RED, { sides: 14 }).ball(0, 1.1, 0, 0.55, 'glow ffe9a0', { sides: 10 }); for (let i = 0; i < 6; i++) { const t = i * PI / 3; k.bar([1.32 * sin(t), 0.3, 1.32 * cos(t)], [1.32 * sin(t), 2, 1.32 * cos(t)], 0.06, '5f5a60', 5) } }, { roll: 62 }); shell.solid(17, -22.2, 21.6, -18.6, -0.5, 2.4)
  // The quay, with steps, bollards and two boats that did not get away.
  shell.box(8, -0.6, 21.5, 26, 2, 3.4, STONE, { bevel: 0.1, solid: true }); for (let i = 0; i < 5; i++) shell.box(8, i ? i * 0.28 - 0.4 : -0.5, 19.8 - (4.5 - i) * 0.4, 4, i ? 0.68 : 0.78, 0.44, SHADE, { bevel: 0.04 }); shell.solid(6, 17.8, 10, 19.8, -0.8, 0, 0, 1.4)
  for (const u of [-3, 2, 14, 19]) shell.lathe(u, 1.4, 22.4, [[0.22, 0], [0.18, 0.4], [0.3, 0.5], [0.26, 0.66], [0, 0.7]], '5f5a60', { sides: 9 }).solid(u - 0.2, 22.2, u + 0.2, 22.6, 1.4, 2)
  for (const [u, w, t, tilt, c] of [[0, 28.6 - 1.6, 70, 14, 'planks 4f8fb8'], [18, 27.4, 105, -20, 'planks d8604a']]) { shell.within(u, 0.1, w, t, k => { const n = 6, e = i => { const s = i / n * 2 - 1; return [s * 2.1, 0.95 * sqrt(max(0, 1 - s * s * 0.98))] }; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const [a, p] = e(i), [b, q] = e(i + 1), o = [[a, 0, s * p * 0.45], [b, 0, s * q * 0.45], [b, 0.75, s * q], [a, 0.75, s * p]], m = o.map(([x, y, z]) => [x, y + 0.02, z - s * 0.06]); s > 0 ? k.face(...o, c).face(...m.reverse(), 'planks b08a5a') : k.face(...o.reverse(), c).face(...m, 'planks b08a5a') } for (const s of [-0.7, 0.6]) k.box(s, 0.45, 0, 0.35, 0.07, 1.5, 'planks a27a50', { bevel: 0.02 }) }, { tip: tilt }); shell.solid(u - 1.2, w - 1.5, u + 1.2, w + 1.5, -0.4, 0.6) }
  // Jars by the dozen: they stood ready to be shipped.
  const roll = dice(505), clay = ['c8794a', 'd88f5a', 'b5663f', 'd9a878']
  for (let i = 0; i < 12; i++) { const u = 13 + (i % 4) * 0.95, w = 14.6 + Math.floor(i / 4) * 0.95; if (i !== 5 && i !== 10) amphora(shell, u, w, 0.95 + 0.25 * roll(), clay[i % 4]) }
  for (let i = 0; i < 9; i++) amphora(shell, -4 + 9 * roll(), 13.5 + 5 * roll() - 1.2, 0.9 + 0.3 * roll(), clay[i % 4], 360 * roll())
  // The market kept a small bubble of its own.
  shell.lathe(8, -0.3, 8, [[7.6, 0], [7.6, 0.33], [0, 0.33]], FLOOR, { sides: 28 }).lathe(8, 0, 8, [[1.15, 0], [1.15, 0.7], [0.85, 0.7], [0.85, 0.3], [0, 0.3]], PLAIN, { sides: 14 }).solid(7.05, 7.05, 8.95, 8.95, 0, 0.7)
  inside.lathe(8, 0.45, 8, [[0.86, 0], [0, 0.01]], 'wet 4f9fb0', { sides: 14 })
  for (const s of [-1, 1]) shell.bar([8 + s, 0.6, 8], [8 + s, 2.1, 8], 0.07, 'planks 7a5638', 6); shell.bar([6.8, 2.05, 8], [9.2, 2.05, 8], 0.08, 'planks 7a5638', 6).bar([8, 2.05, 8], [8, 1.1, 8], 0.02, 'cloth d8cfb8', 4).lathe(8, 0.85, 8, [[0.12, 0], [0.17, 0.26], [0.14, 0.26], [0, 0.06]], 'planks a5733f', { sides: 8 })
  const stall = (u, w, turn, c) => shell.within(u, 0, w, turn, k => {
    k.box(0, 0, 0, 2.4, 0.75, 0.8, 'planks a27a50', { solid: true, bevel: 0.04 }); for (const s of [-1, 1]) k.bar([s * 1.15, -0.1, 0.35], [s * 1.15, 2.0, 0.35], 0.05, 'planks 7a5638', 6).bar([s * 1.15, -0.1, -0.75], [s * 1.15, 2.4, -0.75], 0.05, 'planks 7a5638', 6)
    for (let i = 0; i < 6; i++) k.within(-1.1 + i * 0.44, 2.2, -0.2, 0, k => k.box(0, 0, 0, 0.43, 0.05, 1.5, i % 2 ? 'cloth f2e8d4' : 'cloth ' + c, { bevel: 0.01 }), { tip: 20 })
  })
  stall(8, 2.4, 0, 'd8604a'); stall(13.4, 8, -90, '4f9f96')
  for (let i = 0; i < 5; i++) inside.ball(7.2 + i * 0.38, 0.87, 2.4, 0.12, ['f59a3e', 'f2705c', 'f6c94a'][i % 3], { sides: 7 })
  for (let i = 0; i < 3; i++) jar(inside, 13.4, 0.75, 7.2 + i * 0.75, 0.75, clay[i])
  inside.ware(CORN, 8.95, 0.82, 2.5)
  inside.dog(9.9, 5.2, 200, { name: 'Coral', look: tidy({ coat: 'pink', hat: 'straw', neck: 'bandana', neckColour: 'sun' }), doing: { wave: 1 }, lines: ['Fresh fish! They swim past all day. I have not caught one yet.', 'The house with the red roof is dry upstairs. Swim in through the door, then up.', 'Short of breath? Stand in the bubbles. We all do.'] }, 0.03)
  const v = VENTS.slice(7).map(([x, z]) => [x - BX, z - BZ])
  v.forEach(([x, z], i) => vent(inside, x, z, SEA2, 1.4, 11 + i))
  garden(inside, 41, 74, (x, z) => hypot(x - 8, z - 8) > 9 && !near(x, z, [...full, [-22.5, -19, -10.5, -7], [24, -17, 32, -9], [16.5, -23, 22.5, -18], [-6, 19, 22, 24], [-6, 11, 18, 19], [-2, 24, 3, 30], [15, 24, 21, 30], ...v.map(([x, z]) => [x - 2, z - 2, x + 2, z + 2])], 0.9), 37, 4.5)
  shoal(inside, -8, 5, 4, 18, 5, FISH[0], 0.45, 51); shoal(inside, 18, 6, 0, 14, 4.5, FISH[1], 0.45, 53); shoal(inside, -2, 6.5, -14, 14, 5, FISH[3], 0.5, 55)
}
function buoys(shell) {
  VENTS.slice(7).forEach(([x, z, r], i) => boil(shell, x - BX, SEA2, z - BZ, r * 1.9, i + 21))
  for (const [x, z] of [[-72, 96], [-46, 52], [-24, 30]]) buoy(shell, x, SEA2, z, 'f4efe2')
}

const at = (x, z, r) => [AX + x, AZ + z, r, AY], none = { rooms: [], lamps: [], deep: true }
export const SUNKEN = [
  { ...none, name: 'beacon', site: at(-44, 22, 9), build: beacon, wide: 12, deep: false },
  { name: 'tower', site: at(-44, 22, 9), build: tower, wide: 17, deep: true, rooms: [[-IN, -IN, IN, IN, 7.3, 10.6]], lamps: [[1.4, 9.6, -2.7, 6.5, LAMP], [-1.5, 9.2, 1.5, 6, [0.4, 0.7, 0.75]]] },
  { ...none, name: 'avenue', site: at(-30, 0, 32), build: avenue, wide: 28 },
  { ...none, name: 'temple', site: at(16, 0, 20), build: temple, wide: 18 },
  { ...none, name: 'statue', site: at(-14, -36, 20), build: statue, wide: 19 },
  { ...none, name: 'homes', site: at(-8, 42, 27), build: homes, wide: 26 },
  { ...none, name: 'wreck', site: at(44, -30, 20), build: wreck, wide: 19 },
  { ...none, name: 'arches', site: at(58, 6, 32), build: arches, wide: 31 },
  { ...none, name: 'buoys', site: [BX, BZ, 44, BY], build: buoys, wide: 40, deep: false },
  { name: 'haven', site: [BX, BZ, 44, BY], build: haven, wide: 40, deep: true, rooms: [[-20.6, -17.6, -13.4, -8.4, 3.3, 7]], lamps: [[-16.6, 5.8, -15, 7.5, WARM], [-17, 5.2, -10.4, 5, [0.4, 0.62, 0.7]]] }
]
