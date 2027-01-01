import { SITES } from './lands.js'
import { flight, mound } from './mounds.js'
import { ground } from './terrain.js'
import { GOLD, TORCH, fallen, gate, heap, jar, torch, watcher } from './relics.js'
import { tidy } from '../character/looks.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, ROPE } from '../game/kinds.js'

// What stands in the jungle: a camp up in three old trees, a long rope bridge over the river,
// and behind it the temple that the trees have taken back. North is negative z, east is x.
const { sin, cos, PI, max, min, hypot } = Math
const MOSSY = 'blocks 84946f 1.5 1', DAMP = 'blocks 6d7f60 1.3 1', WALL = 'blocks 7f8a72 1.2 .5', FLOOR = 'slabs 8f967e'
const BARK = 'grain 6b5138', PLANK = 'planks a07848', CORD = 'grain a98a52', GREENS = ['leaf 4f8a3a', 'leaf 5f9a42', 'leaf 3f7a38']

// ---- Things that grow and hang ----------------------------------------------------------------
const moss = (k, x, y, z, r, n = 0) => k.ball(x, y, z, r, GREENS[n % 3], { sides: 8, tall: 0.42 })
// A creeper down a wall, with leaves; it only hangs there.
const creeper = (k, x, z, top, long, n) => { k.bar([x, top, z], [x + 0.1 * sin(n), top - long, z], 0.03, '5a6b3a', 5); for (let i = 0; i < long / 0.45; i++) k.ball(x + 0.12 * sin(i * 2.4 + n), top - i * 0.45, z + 0.07 * cos(i * 3), 0.17 - 0.012 * i, GREENS[(i + n) % 3], { sides: 6, tall: 0.6 }) }
// A giant: a trunk to bump into, roots, and a wide crown from `high` on.
function giant(k, x, y, z, r, high, salt = 0, roots = 6) {
  k.lathe(x, y - 0.8, z, [[r * 1.5, 0], [r * 1.12, 1.6], [r * 0.9, 4], [r * 0.72, high * 0.8], [r * 0.5, high + 2.5]], BARK, { sides: 12, smooth: true })
  k.solid(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, y - 1, y + high + 1)
  for (let i = 0; i < roots; i++) { const a = i / roots * 2 * PI + salt, s = sin(a), c = cos(a); k.bar([x + s * r * 0.7, y + 1.7, z + c * r * 0.7], [x + s * r * 2.5, y - 0.25, z + c * r * 2.5], r * 0.3, BARK, 7) }
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + salt, out = 2.6 + 0.8 * sin(i * 5 + salt); k.bar([x, y + high * 0.86, z], [x + out * sin(a), y + high + 0.9 + 0.5 * cos(i * 3), z + out * cos(a)], r * 0.2, BARK, 6) }
  for (let i = 0; i < 11; i++) { const a = i * 2.4 + salt, out = i ? 1.6 + 2.5 * ((i * 0.37) % 1) : 0; k.ball(x + out * sin(a), y + high + 2.3 - out * 0.28 + 0.6 * sin(i * 7 + salt), z + out * cos(a), 1.9 + 0.5 * cos(i * 4 + salt), GREENS[i % 3], { sides: 11, tall: 0.58 }) }
}
// A bridge of planks on ropes, straight along x or z, from one height to another; it hangs through by `sag`.
export function planks(k, [ax, az, ay], [bx, bz, by], wide, sag, { rails = true } = {}) {
  const long = hypot(bx - ax, bz - az), u = (bx - ax) / long, w = (bz - az) / long, high = t => ay + (by - ay) * t - sag * 4 * t * (1 - t)
  const at = (t, side, up) => [ax + (bx - ax) * t - w * side, high(t) + up, az + (bz - az) * t + u * side], turn = u ? 90 : 0
  const many = Math.round(long / 0.46)
  for (let i = 0; i < many; i++) { const [x, y, z] = at((i + 0.5) / many, 0.05 * sin(i * 5), -0.07); k.box(x, y, z, wide + 0.12 * sin(i * 3), 0.07, 0.38, PLANK, { bevel: 0, turn: turn + 2.5 * sin(i * 7) }) }
  const parts = Math.ceil(long / 2.4)
  for (let i = 0; i < parts; i++) {
    const a = at(i / parts, -wide / 2, 0), b = at((i + 1) / parts, wide / 2, 0), first = u + w > 0 ? a[1] : b[1], last = u + w > 0 ? b[1] : a[1]
    k.solid(min(a[0], b[0]), min(a[2], b[2]), max(a[0], b[0]), max(a[2], b[2]), min(first, last) - 0.16, first, u ? last - first : 0, u ? 0 : last - first)
  }
  for (const s of [-1, 1]) for (let i = 0; i < parts; i++) {
    const a = i / parts, b = (i + 1) / parts, side = s * wide / 2
    k.bar(at(a, side, -0.05), at(b, side, -0.05), 0.035, CORD, 6)
    if (rails) k.bar(at(a, side * 1.04, 0.78), at(b, side * 1.04, 0.78), 0.03, CORD, 6).bar(at(b, side, -0.05), at(b, side * 1.04, 0.78), 0.018, CORD, 5).bar(at((a + b) / 2, side, -0.05), at((a + b) / 2, side * 1.04, 0.78), 0.018, CORD, 5)
  }
}

// ---- The bridge over the river -----------------------------------------------------------------
// `y`: as high as its lower bank wants it. The other bank is higher, and there it ends over the ground too.
export const BRIDGE = { x: -581, z: -20, half: 44, y: 4.6 }
function bridge(shell) {
  const { x, z, half } = BRIDGE, over = s => Math.max(BRIDGE.y, ground(x + s * (half + 1), z) + 0.4)
  planks(shell, [half, 0, over(1)], [-half, 0, over(-1)], 2, 2.3)
  for (const s of [-1, 1]) {
    const y = over(s), foot = ground(x + s * (half + 4.6), z), low = ground(x + s * half, z)
    // A landing of stone, stairs up to it, and two posts with a dog's head each that hold the ropes.
    shell.box(s * (half + 1), low - 2, 0, 2.4, y - low + 2, 3.6, MOSSY, { bevel: 0.08, solid: true })
    shell.within(s * (half + 5.4), foot - 0.1, 0, -s * 90, k => flight(k, 2.4, y - foot + 0.1, 3.2, 'blocks 98a48a 1.2 .25', { cheek: 0 }))
    for (const t of [-1, 1]) {
      shell.lathe(s * (half + 0.4), y, t * 1.35, [[0.3, 0], [0.24, 0.25], [0.2, 1.7], [0.3, 1.75], [0.3, 1.9], [0, 1.9]], DAMP, { sides: 8 }).solid(s * (half + 0.4) - 0.22, t * 1.35 - 0.22, s * (half + 0.4) + 0.22, t * 1.35 + 0.22, y, y + 1.9)
      shell.within(s * (half + 0.4), y + 1.9, t * 1.35, s * 90, k => { k.ball(0, 0.22, 0, 0.26, '8c9880', { sides: 12 }).ball(0, 0.14, 0.23, 0.11, '9aa68e', { sides: 8 }); for (const e of [-1, 1]) k.within(e * 0.15, 0.4, 0, 0, k => k.board([[-0.1, 0], [0.1, 0], [e * 0.1, 0.36]], -0.04, 0.04, '8c9880'), { roll: -e * 20 }) })
      shell.bar([s * (half + 0.4), y + 1.5, t * 1.35], [s * (half - 2.4), y + 0.72, t * 1.04], 0.03, CORD, 6)
      moss(shell, s * (half + 1.6), y, t * 1.5, 0.42, t + 1); creeper(shell, s * (half - 0.25), t * 0.9, y - 0.1, 2.1, t + 2)
    }
  }
}

// ---- The camp in the trees -----------------------------------------------------------------------
// Three trees, each with a floor higher than the last: x, z, how high the floor is.
export const TREES = [[-7, 6, 6], [7, 6, 9], [7, -7, 12]]
function camp(shell) {
  const k = shell, HALF = 2.3
  TREES.forEach(([x, z, y], i) => {
    giant(k, x, 0, z, 1.05 - i * 0.05, y + 5, i * 1.7)
    k.box(x, y - 0.16, z, HALF * 2, 0.16, HALF * 2, PLANK, { bevel: 0.02, solid: true })
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      k.bar([x + s * 0.6, y - 1.7, z + t * 0.6], [x + s * 1.9, y - 0.16, z + t * 1.9], 0.09, BARK, 7)
      k.bar([x + s * HALF * 0.96, y, z + t * HALF * 0.96], [x + s * HALF * 0.96, y + 0.75, z + t * HALF * 0.96], 0.05, BARK, 7)
    }
  })
  const [A, B, C] = TREES
  planks(k, [A[0] + HALF, A[1], A[2]], [B[0] - HALF, B[1], B[2]], 1.5, 0.35)
  planks(k, [B[0], B[1] - HALF, B[2]], [C[0], C[1] + HALF, C[2]], 1.5, 0.3)
  // Ropes: up into the first tree, and from the ground right up into the last one.
  k.vine(A[0], A[1] - HALF - 0.12, 0, A[2], A[2] + 4.2, [0, -1])
  k.vine(C[0] - HALF - 0.12, C[1], 0, C[2], C[2] + 4.2, [-1, 0])
  k.vine(A[0] - HALF - 0.12, A[1], 0, A[2], A[2] + 4.2, [-1, 0])
  // On the floors: something to look through, something to fly with, a place to rest.
  k.ware(PARACHUTE, C[0] + 1.6, C[2] + 0.14, C[1] - 1.5).ware(PARACHUTE, C[0] + 1.6, C[2] + 0.14, C[1] + 1.4).ware(BINOCULARS, C[0] - 1.5, C[2] + 0.05, C[1] - 1.6).ware(CORN, B[0] + 1.6, B[2] + 0.07, B[1] + 1.6).ware(ROPE, B[0] + 1.6, B[2] + 0.05, B[1] - 1.4)
  k.within(B[0], B[2], B[1] + 1.75, 0, k => { for (const s of [-1, 1]) k.bar([s * 1.6, 0, 0], [s * 1.6, 1.25, 0], 0.05, BARK, 7); k.lathe(0, 0, 0, [[0.26, 0], [0.34, 0.2], [0.36, 0.21], [0, 0.1]], 'cloth d9864a', { sides: 12 }) })
  // Lanterns under the bridges, and a fire with logs round it.
  for (const [x, y, z] of [[-3, 6.7, 6.7], [3, 8, 6.7], [6.3, 10, 1.6], [6.3, 11, -2]]) k.ball(x, y + 0.1, z, 0.13, 'glow ffc060', { sides: 9 }).drum(x, y + 0.21, z, 0.09, 0.05, '4a3a2a', { sides: 8 })
  k.within(-1, 0, -3.5, 0, k => {
    for (let i = 0; i < 9; i++) k.ball(0.75 * sin(i * 0.7), 0.06, 0.75 * cos(i * 0.7), 0.17, '8f968c', { sides: 7, tall: 0.8 })
    for (let i = 0; i < 4; i++) k.bar([0.45 * sin(i * 1.57), 0.08, 0.45 * cos(i * 1.57)], [0.05 * sin(i), 0.42, 0.05 * cos(i)], 0.055, BARK, 6)
    k.ball(0, 0.34, 0, 0.2, 'glow ff9a30', { tall: 1.7, sides: 9 }).ball(0, 0.28, 0, 0.11, 'glow fff0b0', { tall: 1.7, sides: 8 }).solid(-0.55, -0.55, 0.55, 0.55, 0, 0.4)
    for (const [x, z, turn] of [[-2.1, 0, 90], [0.4, 2.2, 0], [1.9, -1.1, 60]]) k.within(x, 0.2, z, turn, k => k.bar([-0.9, 0, 0], [0.9, 0, 0], 0.22, BARK, 10)).solid(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0, 0.4)
  })
  k.box(-4.2, 0, -5.4, 1.1, 0.5, 0.7, PLANK, { solid: true }).ware(LIGHTER, -4.4, 0.53, -5.4).ware(ROPE, -3.95, 0.55, -5.4)
  k.dog(-2.4, -1.6, 150, { name: 'Ranger', look: tidy({ coat: 'choco', hat: 'straw', top: 'vest', topColour: 'leaf', bottom: 'shorts', bottomColour: 'bark' }), doing: { wave: 1 }, lines: ['Take a rope and climb! One goes into the low tree, one all the way up.', 'Over the bridge stands the old temple. Nobody has cleaned there for a thousand years.', 'From the highest floor a parachute carries you nearly to the river.', 'Fell off? The river is soft. The ground is not.'] }, 0)
}

// ---- The temple -------------------------------------------------------------------------------------
const TEMPLE = { half: 19, step: 1.1, tiers: 12 }
// A passage in from the south, the hall of the green eyes, and a shaft with a rope up into the house on top.
export const CRYPT = [[-1.1, 4, 1.1, 18.5, 1, 3], [-5, -5, 5, 4, 1, 8], [-1.2, -4, 1.2, -1.6, 8, 12]]
function temple(shell, inside, blind) {
  const { half, step, tiers } = TEMPLE, reach = y => half - step * y, EAST = half + step
  mound(shell, inside, { ...TEMPLE, rooms: CRYPT, stone: MOSSY, walls: WALL, floor: FLOOR })
  shell.within(EAST, 0, 0, -90, k => flight(k, 3, tiers, EAST - reach(tiers - 1), 'blocks 9aa68a 1.4 .25', { cheek: 0.6, side: DAMP }))
  shell.within(0, 0, 0, 180, k => { gate(k, -reach(1), 1, 2.2, 2, MOSSY, '7a8a6a'); k.within(0, 0, -reach(1) - 2.6 - step, 0, k => flight(k, 2.6, 1, 2.6 + step - 0.2, 'blocks 9aa68a 1.3 .25', { cheek: 0.4, side: DAMP })) })
  blind.box(0, 1, reach(1) - 0.7, 2.2, 2, 0.05, '1c2a24', { bevel: 0 }).box(0, tiers - 0.3, -2.8, 2.4, 0.05, 2.4, '1c2a24', { bevel: 0 })
  // The house on top: doors to three sides, a heavy roof, a dog's face over it.
  shell.within(0, tiers, -0.9, 0, k => {
    const X = 4.4, Z = 3.9, H = 2.7, wall = (x, z, w, d) => k.box(x, 0, z, w, H, d, MOSSY, { bevel: 0.06, solid: true })
    wall(0, -Z, X * 2, 0.7)
    for (const s of [-1, 1]) { wall(s * (X / 2 + 0.6), Z, X - 1.2 + 0.7, 0.7); for (const [z, d] of [[-Z + 1.35, 2], [Z - 1.25, 1.8]]) wall(s * X, z, 0.7, d) }
    k.box(0, H, 0, X * 2 + 1.6, 0.55, Z * 2 + 1.6, DAMP, { bevel: 0.1, solid: true }).box(0, H + 0.55, 0, X * 2 - 0.4, 0.5, Z * 2 - 0.4, MOSSY, { bevel: 0.1, solid: true })
    k.box(0, H + 1.05, -1, 6.4, 2.5, 0.8, DAMP, { bevel: 0.12, solid: true })
    for (const t of [0, 180]) k.within(0, H + 2.1, -1, t, k => {
      k.ball(0, 0, 0.42, 0.85, '8c9880', { sides: 16, tall: 0.95 }).ball(0, -0.22, 1.12, 0.32, '9aa68e', { sides: 12, tall: 0.8 }).ball(0, -0.08, 1.4, 0.1, '46503e', { sides: 8 })
      for (const s of [-1, 1]) k.ball(s * 0.33, 0.12, 1.12, 0.14, 'glow 7dffb0', { sides: 10 }).within(s * 0.55, 0.6, 0.35, 0, k => k.board([[-0.36, 0], [0.36, 0], [s * 0.3, 1.2]], -0.12, 0.12, '8c9880'), { roll: -s * 24 })
    })
    for (let i = 0; i < 9; i++) moss(k, -4.6 + i * 1.15, H + 0.55, Z + 0.5 * sin(i * 3), 0.6 + 0.2 * sin(i * 5), i)
    for (const [x, n, long] of [[-3.9, 1, 1.9], [-2.2, 2, 1.1], [2.6, 3, 1.7], [4.1, 4, 1.2]]) creeper(k, x, Z + 0.82, H + 0.3, long, n)
    k.ware(PARACHUTE, -3.4, 0.14, 2.9).ware(CORN, 3.3, 0.07, -3)
  })
  shell.vine(0, -2.8, 1, tiers, tiers + 2.7, [0, -1], 1.75)
  for (const [x, z] of [[5.9, 5.6], [5.9, -5.9]]) shell.ware(PARACHUTE, x, tiers + 0.14, z)
  // What the jungle did to it: moss on the tiers, creepers down the walls, two trees that sit on it.
  for (let i = 0; i < 170; i++) {
    const y = 1 + i * 5 % (tiers - 1), h = reach(y - 1) - step * 0.45, a = sin(i * 12.9) * h, side = i % 4, r = 0.4 + 0.75 * ((i * 0.618) % 1) ** 2
    const [x, z] = [[a, h], [a, -h], [h, a], [-h, a]][side]
    if (side === 2 && Math.abs(a) < 2.6 || side === 0 && Math.abs(a) < 2.4 && y < 5) continue
    moss(shell, x, y, z, r, i)
    if (i % 2 === 0 && side < 2) creeper(shell, x + 0.5, (reach(y - 1) + 0.05) * (side ? -1 : 1), y - 0.02, 0.95, i)
  }
  for (const [x, z, y, r, high, salt] of [[-9.6, -8.8, 7, 0.85, 7, 1], [12.4, 12.2, 5, 0.7, 6, 4]]) {
    giant(shell, x, y, z, r, high, salt, 0)
    // Its roots run down over the tiers.
    for (let n = 0; n < 6; n++) {
      const out = n * 0.42 - 1.05 + (Math.abs(x) > Math.abs(z) ? 0 : PI / 2) * 0, a = Math.atan2(x, z) + out
      let from = [x + 0.5 * sin(a), y + 1.4, z + 0.5 * cos(a)]
      for (let m = 1; m < 9; m++) { const u = x + m * 1.05 * sin(a + 0.12 * sin(m * 2 + n)), w = z + m * 1.05 * cos(a + 0.12 * sin(m * 2 + n)), tier = min(y, max(0, Math.floor((half - max(Math.abs(u), Math.abs(w))) / step) + 1)), to = [u, tier + 0.1, w]; shell.bar(from, to, max(0.07, 0.27 - m * 0.022), BARK, 6); from = to; if (!tier) break }
    }
  }
  for (const s of [-1, 1]) watcher(shell, 25, s * 5, 90, 1.25, 'blocks 8c9880 1.5 .8', '8c9880', DAMP, '9aa68e')
  fallen(shell, [[24, 12, 1.2], [21.5, 14.5, 0.8], [-22, 6, 1.1], [7, 24, 1], [-8, 23, 0.8], [23, -13, 0.9]], MOSSY)
  // The passage and the hall.
  for (const [x, z, turn] of [[-1.1, 14, 90], [1.1, 9, -90]]) torch(inside, x, 2.35, z, turn)
  for (const s of [-1, 1]) {
    torch(inside, s * 3.2, 3.2, 4, 180)
    // Still water on both sides, with the light of the eyes in it.
    inside.box(s * 3.7, 1.0, 0.4, 1.9, 0.05, 5.2, 'wet 3f9a84', { bevel: 0 })
    for (const [x, z, w, d] of [[s * 2.62, 0.4, 0.26, 5.7], [s * 3.8, 3.1, 2.3, 0.26], [s * 3.8, -2.3, 2.3, 0.26]]) inside.box(x, 1, z, w, 0.2, d, DAMP, { bevel: 0.03, solid: true })
    for (let i = 0; i < 4; i++) inside.lathe(s * (3.3 + 0.8 * (i % 2)), 1.06, -1.4 + i * 1.15, [[0, 0], [0.26, 0.012], [0, 0.02]], GREENS[i % 3], { sides: 9 })
    creeper(inside, s * 4.85, -3.4, 7.9, 3.4, s + 2); creeper(inside, s * 4.85, 1.6, 7.9, 2.3, s + 5); creeper(inside, s * 1.0, -1.7, 8.3, 1.8, s + 3)
  }
  // The guardian: a face as high as the wall, eyes of green light.
  inside.within(0, 3.6, -5, 0, k => {
    k.ball(0, 0.4, 0, 1.9, '7f8a72', { sides: 22, flat: 0.42 })
    k.lathe(0, -0.25, 0.68, [[0.8, 0], [0.72, 0.25], [0, 0.4]], '8f9a80', { tip: 90, sides: 16, smooth: true })
    for (const s of [-1, 1]) {
      k.ball(s * 0.8, 0.85, 0.5, 0.38, 'glow 6dffa8', { sides: 14 }).ball(s * 0.8, 0.85, 0.77, 0.17, '16302a', { sides: 10 })
      k.within(s * 1.2, 1.75, 0.2, 0, k => k.board([[-0.75, 0], [0.75, 0], [s * 0.6, 2.2]], -0.2, 0.25, '7f8a72'), { roll: -s * 22 })
    }
    k.ball(0, 0.0, 1.1, 0.22, '2c3a30', { sides: 12, tall: 0.75 }).box(0, -2.6, 0.3, 4.6, 0.9, 1.0, DAMP, { bevel: 0.08 })
  }).solid(-2.3, -5, 2.3, -4.15, 1, 1.9)
  heap(inside, -1.9, 1, 3.2, 0.6, 3); heap(inside, 4.2, 1, -3.7, 0.75, 6); jar(inside, -4.3, 1, -3.6, 1.4, '5f8a7a'); jar(inside, -3.6, 1, -4.1, 1, GOLD)
  inside.box(-3.3, 1, -3.0, 0.8, 0.4, 0.6, 'planks 7a5a38', { solid: true }).ware(LIGHTER, -3.3, 1.42, -3.0)
}

const [, , , TEMPLES, CAMP] = SITES
export const JUNGLE = [
  { name: 'temple', site: TEMPLES, build: temple, rooms: CRYPT, wide: 24, lamps: [[0, 4.6, -3.4, 8.5, [0.42, 1, 0.66]], [-3.2, 3.5, 3.2, 7, TORCH], [3.2, 3.5, 3.2, 7, TORCH], [0, 2.6, 11.5, 8, TORCH]] },
  { name: 'camp', site: CAMP, build: camp, rooms: [], wide: 16, lamps: [] },
  { name: 'bridge', site: [BRIDGE.x, BRIDGE.z, 0, 0], build: bridge, rooms: [], wide: 50, lamps: [] }
]
