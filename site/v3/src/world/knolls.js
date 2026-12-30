import { DEN, GEMS, HILLWAYS, ICE, ROOTS, SHAFTS, SHRINE, at, cave, hole } from './under.js'
import { BLUE, GOLDEN, LILAC, chest, creeper, crystals, stump } from './caves.js'
import { AMBER, TEAL, VIOLET, ROSE, board, fire, floorOf, glow, patch, teeth, wallOf, worms } from './hollows.js'
import { bed, stool } from './furniture.js'
import { heap, jar } from './relics.js'
import { dice, rgb, tooth } from './rock.js'
import { HILLS } from './lands.js'
import { land } from './terrain.js'
import { tidy } from '../character/looks.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, ROPE } from '../game/kinds.js'

// What lies under the two hollow hills of lands.js: an old shrine in the jungle, and a hall of ice in
// the mountains with a hermit above it. From outside they are hills like all the others. A plane fits
// in on one side and out on the other, so the middle of both halls stays free (LANES in under.js).
const { sin, cos, abs, hypot, atan2, max, min, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
const VIO = ['7a4af0', 'e0c8ff'], CYAN = ['2fb8e8', 'd0fbff'], RED = ['e84fb0', 'ffd4f0'], COLD = ['4fa8f0', 'e4f8ff'], SKY = [0.35, 0.75, 1], DAY = [0.95, 1, 0.75]
const STONE = 'slabs c8bc94'
// Crystals with their light, where the wall leaves room for them.
const gem = (k, o, x, z, size, colour, tint, salt, many = 7) => {
  if (wallOf(o)(x, z) < 0.5) return
  const y = floorOf(o)(x, z)
  crystals(k, x, y, z, size, colour, salt, many); glow(k, x + (size * 0.5 + 0.4) * sin(salt + 3), y + 1.2, z + (size * 0.5 + 0.4) * cos(salt + 3), 4.5 + size * 2.2, tint)
}
const hanging = (k, o, x, z, size, colour, salt) => { if (wallOf(o)(x, z) < 1) return; const c = at.c - o[4]; k.within(x, c + 0.3, z, 0, k => { k.solid = () => k; crystals(k, 0, 0, 0, size, colour, salt, 5); delete k.solid }, { tip: 180 }) }

// ---- In the jungle: the shrine ------------------------------------------------------------------
function shrine(k) {
  const o = SHRINE, F = floorOf(o), [sx, sz, sr] = SHAFTS[1], X = sx - o[0], Z = sz - o[1]
  teeth(k, o, 23, 'a8ae94', 'dcdcc0', { hang: 46, stand: 9, rocks: 14, long: 2 })
  // Steps, an old dog of stone upon them with the sun on its face, columns to both sides.
  const x = -8, z = -12.2, y = F(x, z)
  k.within(x, y, z, 12, k => {
    k.box(0, -0.6, 0, 6.2, 0.9, 5, STONE, { bevel: 0.06, solid: true }).box(0, 0.3, -0.2, 4.8, 0.3, 3.6, STONE, { bevel: 0.05, solid: true }).box(0, 0.6, -0.5, 3.2, 0.5, 2.4, 'slabs d8cca0', { bevel: 0.06, solid: true })
    idol(k, 0, 1.1, -0.6); chest(k, 1.8, 0.6, 0.9, -20); jar(k, -1.9, 0.6, 0.9, 1.5, 'd8a860'); jar(k, -2.3, 0.3, 1.7, 1.1)
  })
  glow(k, x + 0.8, y + 3.4, z + 3.4, 13, DAY)
  const col = (x, z, h, whole, i) => {
    if (wallOf(o)(x, z) < 0.8) return
    const f = F(x, z), t = whole ? min(h, at.c - o[4] - f - 0.6) : h
    k.box(x, f - 0.4, z, 1.5, 0.65, 1.5, STONE, { bevel: 0.08 }).lathe(x, f + 0.25, z, [[0.56, 0], [0.5, t - 0.25], [0, t - 0.25]], 'slabs d0c49a', { sides: 8, turn: i * 20 })
    if (whole) k.box(x, f + t, z, 1.4, 0.4, 1.4, STONE, { bevel: 0.1 })
    k.solid(x - 0.75, z - 0.75, x + 0.75, z + 0.75, f - 0.5, f + 0.25).solid(x - 0.46, z - 0.46, x + 0.46, z + 0.46, f, f + t + (whole ? 0.4 : 0))
  }
  col(-13.6, -9, 5.6, true, 1); col(-3.4, -14, 5.6, true, 2); col(6.6, -11.6, 5.6, true, 3); col(-6, 12.6, 5.6, true, 4); col(1, 14, 1.2, false, 5); col(12.6, 11.4, 5.6, true, 6); col(-18, -6.4, 1.9, false, 7)
  // One of them lies where it fell.
  k.within(16.4, F(16.4, -7.6) + 0.45, -7.6, 62, k => k.lathe(0, 0, 0, [[0, -2], [0.54, -2], [0.5, 2], [0, 2]], 'slabs d0c49a', { sides: 8, tip: 90 })); k.solid(14.6, -8.6, 18.2, -6.6, -0.5, 0.9)
  // A tree fell across the hole in the roof, and from it hangs the rope.
  const rope = X + 3, up = land(o[0] + rope, o[1] + Z) - o[4], deck = max(land(o[0] + rope, o[1] + Z - 6.4), land(o[0] + rope, o[1] + Z + 6.4), up) - o[4], over = land(o[0] + rope + 3, o[1] + Z) - o[4]
  k.bar([rope, deck + 0.12, Z - 7.6], [rope, deck + 0.3, Z + 7.6], 0.32, 'grain 7a5a3c', 9).ball(rope, deck + 0.4, Z + 5, 0.5, 'leaf 5aa040', { sides: 8, tall: 0.5 }).ball(rope + 0.1, deck + 0.3, Z - 5.6, 0.42, 'leaf 3f8a3c', { sides: 8, tall: 0.5 }).solid(rope - 0.28, Z - 7.6, rope + 0.28, Z + 7.6, deck - 0.15, deck + 0.55)
  k.vine(rope, Z, F(rope, Z), over + 0.02, deck + 0.1, [-1, 0], 3)
  // Green hangs in where the light does.
  for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI + 0.1 * sin(i * 7), r = sr - 0.3, u = X + r * sin(a), w = Z + r * cos(a); if (abs(u - rope) < 1 && abs(w - Z) < 1.6) continue; creeper(k, u, 13.6 + 0.6 * sin(i * 3), w, 1.6 + 2.6 * (0.5 + 0.5 * sin(i * 5)), a * 180 / PI + 180, i % 3 ? 'leaf 5aa040' : 'leaf 3f8a3c', i, 1.6) }
  // The water shines from its shore.
  for (const [a, b, n, c, t, s] of [[-19.4, 9.6, 5, [BLUE], TEAL, 3], [-9, 14.4, 5, [GOLDEN], AMBER, 6], [18.6, 9, 5, [GOLDEN, LILAC], AMBER, 9], [17.4, -9.8, 4, [LILAC], VIOLET, 12]]) patch(k, o, a, b, n, 0.4, c, s, 9, t)
  worms(k, o, 60, 7, ['e8ffb0', 'ffe9a0', 'd8ffc0'], 7)
  k.dog(-2.6, -8.2, 300, { name: 'Professor Pip', look: tidy({ coat: 'cream', marks: 'plain', hat: 'straw', glasses: 'round', neck: 'bandana', neckColour: 'coral', top: 'vest', topColour: 'bark' }), doing: { wave: 1 }, lines: ['Look at that face! Nine hundred years old, and still a good boy.', 'When the sun comes through the roof, it smiles. I have notes. So many notes.', 'The rope leads up through the hole. My hat went that way, once.', 'Planes come through here now. In one side, out the other. My notes are everywhere.'] }, F(-2.6, -8.2))
  k.ware(ROPE, -4.6, F(-4.6, -7.4) + 0.07, -7.4).ware(CORN, -9, F(-9, 12.6) + 0.07, 12.6)
}
function gems(k) {
  const o = GEMS, F = floorOf(o)
  for (const [x, z, s, c, t, n] of [[-5.4, -3.6, 2.6, VIO, VIOLET, 1], [0.4, -5, 2.1, CYAN, TEAL, 2], [5.8, -2.6, 1.8, RED, ROSE, 3], [6.4, 2.6, 0.9, VIO, VIOLET, 4], [1.6, 4.6, 1.1, CYAN, TEAL, 5]]) gem(k, o, x, z, s, c, t, n)
  for (const [x, z, s, c, n] of [[-2, -1.6, 1, VIO, 2], [3, -1, 0.8, RED, 3], [0.6, 1.8, 0.7, CYAN, 4]]) hanging(k, o, x, z, s, c, n)
  k.ware(BINOCULARS, 2.6, F(2.6, -2.2) + 0.07, -2.2)
}
// Where the trees above have their feet.
function roots(k) {
  const o = ROOTS, F = floorOf(o), roll = dice(9)
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + 1, d = 2.6 + 4.4 * roll(), x = d * sin(a), z = d * cos(a)
    if (wallOf(o)(x, z) < 0.7 || hypot(x + 1, z + 5) < 3) continue
    // Each winds down, gets thinner and splits in two before it reaches the floor.
    const c = at.c - o[4], f = at.f - o[4], thick = 0.1 + 0.06 * roll(), p = (t, s = 0) => [x + (0.34 * sin(t * 5 + i) + 0.7 * s * max(0, t - 0.5)) * min(1, 3 * t), mix(c + 0.4, f - 0.25, t), z + (0.34 * cos(t * 4 + i * 2) + 0.7 * (s && 1 - abs(s) * 0.6) * max(0, t - 0.5)) * min(1, 3 * t)]
    for (let n = 0; n < 7; n++) for (const s of n < 4 ? [0] : [-1, 1]) k.bar(p(n / 7, s), p((n + 1.12) / 7, s), thick * (1 - 0.08 * n) * (s ? 0.75 : 1), n % 2 ? 'grain 8a6a48' : 'grain 80623f', 6)
  }
  jar(k, -5.4, F(-5.4, 3), 3, 1.6, 'c8794a'); jar(k, -4.3, F(-4.3, 4), 4, 1.2, 'd8a860'); heap(k, -5.8, F(-5.8, 1.2), 1.2, 0.6, 4)
  patch(k, o, 4.6, 3, 5, 0.4, [GOLDEN], 4, 9, AMBER); patch(k, o, -1, 5.4, 4, 0.3, [BLUE], 8, 7, TEAL)
  k.ware(CORN, 1.4, F(1.4, 2.6) + 0.07, 2.6)
}

// ---- In the mountains: the ice ------------------------------------------------------------------
function ice(k) {
  const o = ICE, F = floorOf(o), I0 = rgb('6fb8ec'), I1 = rgb('eafaff')
  teeth(k, o, 13, '8fd0f6', 'f0fbff', { hang: 80, stand: 12, rocks: 10, long: 2.6 })
  for (const [x, z, s, c, t, n] of [[-16, -5.6, 3, COLD, SKY, 1], [-10.6, 10, 2.2, COLD, SKY, 2], [15.6, 5, 2.4, COLD, SKY, 3], [-17.4, 5, 1.6, VIO, VIOLET, 4], [7.4, -13, 1.8, COLD, SKY, 5], [17.6, -3.4, 1.2, CYAN, TEAL, 6], [-1, 14.4, 1.3, CYAN, TEAL, 7]]) gem(k, o, x, z, s, c, t, n)
  for (const [x, z, s, n] of [[-9, -3, 1.2, 1], [11, 3, 1, 2], [2, -11, 1.1, 3]]) hanging(k, o, x, z, s, COLD, n)
  // Blocks of ice up to a shelf with something on it.
  const block = (x, z, r, h, i) => { const f = F(x, z); stump(k, x, f, z, r, h - f, I0, I1, { sides: r > 1 ? 9 : 6, salt: i, rough: 0.06 }) }
  block(7.4, 1.6, 0.85, 0.9, 1); block(9.2, 0, 0.82, 1.75, 2); block(9.8, -2.3, 0.82, 2.6, 3); block(11.6, -5.4, 2.1, 3.4, 4)
  heap(k, 12.4, 3.38, -6.2, 0.55, 5); k.ware(PARACHUTE, 11, 3.42, -5.6).ware(PARACHUTE, 11.8, 3.42, -4.6); glow(k, 11.4, 5, -4.4, 8, SKY)
  worms(k, o, 70, 15, ['b8f4ff', 'e4f8ff', '8fe8ff'], 8)
  board(k, -12.6, F(-12.6, 1.8), 1.8, 60, 'UP TO FLAKE\nknock. he is counting', { w: 1.6 }); glow(k, -11.8, 1.6, 2.4, 6)
}
// A round rug that lies on the floor as it goes, up and down.
function rug(k, F, x, z, r, colour, edge) {
  const n = 26, rows = [0, 0.3, 0.6, 0.94, 1], at = (i, s) => { const a = x + r * rows[i] * sin(s / n * 2 * PI), b = z + r * rows[i] * cos(s / n * 2 * PI); return [a, F(a, b) + (i === 4 ? -0.02 : 0.035), b] }
  for (let i = 0; i < 4; i++) for (let s = 0; s < n; s++) k.face(at(i + 1, s), at(i + 1, s + 1), at(i, s + 1), at(i, s), i === 3 ? edge : colour)
}
function den(k) {
  const o = DEN, F = floorOf(o)
  rug(k, F, 0.4, -2.4, 1.7, 'cloth c8506a', 'cloth f2d8a0')
  fire(k, 0.4, -2.4, F(0.4, -2.4)); stool(k, -1.2, -3.4, 30, { y: F(-1.2, -3.4) }); stool(k, 2, -3.6, 0, { y: F(2, -3.6) })
  bed(k, 4, -3.4, -60, { y: F(4, -3.4), quilt: 'checks 5a8ac0 3' }); chest(k, -2.6, F(-2.6, 3.4), 3.4, 150)
  k.within(4.6, F(4.6, -0.4), -0.4, -90, k => { for (const h of [0.5, 1.15]) k.box(0, h, 0, 1.3, 0.06, 0.4, 'planks 9a6a42', { bevel: 0.01 }); for (const s of [-1, 1]) k.box(s * 0.62, -0.2, 0, 0.07, 1.75, 0.4, 'planks 8a5a36', { bevel: 0.01 }); jar(k, -0.35, 0.56, 0, 0.6); jar(k, 0.1, 0.56, 0, 0.5, '5a9ac0'); k.box(0.3, 1.21, 0, 0.3, 0.2, 0.24, 'c84a4a', { bevel: 0.03 }).box(-0.2, 1.21, 0, 0.36, 0.14, 0.26, 'e0b040', { bevel: 0.03 }).solid(-0.66, -0.22, 0.66, 0.22, 0, 1.5) })
  k.dog(-1, -1, 200, { name: 'Old Flake', look: tidy({ coat: 'silver', marks: 'plain', hat: 'beanie', hatColour: 'coral', neck: 'scarf', neckColour: 'sky', beard: 'beard', brows: 'bushy', top: 'hoodie', topColour: 'navy' }), doing: { wave: 1 }, lines: ['A guest! Sit by the fire. Mind the beard, it is mostly frost.', 'I moved up here for the quiet. Then I built a slide. Out by the back, you will like it.', 'Those bags on the high shelf open like a flower. Jump from my roof with one.', 'I count snowflakes. I am at eleven. I keep starting over.'] }, F(-1, -1))
  k.ware(LIGHTER, 1.8, F(1.8, -1.2) + 0.07, -1.2).ware(CORN, -3.4, F(-3.4, -2) + 0.07, -2)
}
// A sitting dog, worn by nine hundred years. It looks along +z.
function idol(k, x, y, z) {
  const S = 'c8c098', M = '7fa95c'
  k.within(x, y, z, 0, k => {
    k.box(0, 0, -0.1, 1.5, 0.5, 1.7, S, { bevel: 0.16 }).lathe(0, 0.3, -0.25, [[0.8, 0], [0.78, 0.5], [0.52, 1.3], [0.4, 1.7], [0, 1.8]], S, { sides: 12, smooth: true })
    for (const s of [-1, 1]) {
      k.box(s * 0.3, 0.1, 0.42, 0.3, 1.15, 0.34, S, { bevel: 0.12 }).ball(s * 0.3, 0.2, 0.62, 0.22, S, { sides: 9, tall: 0.7 }).ball(s * 0.66, 0.42, -0.1, 0.42, S, { sides: 9 })
      k.within(s * 0.42, 2.72, -0.1, 0, k => k.board([[-0.3, 0], [0.32, 0], [s * 0.3, 1.05], [s * 0.1, 1.12]], -0.1, 0.1, S), { roll: -s * 24 })
      k.ball(s * 0.27, 2.36, 0.46, 0.13, 'glow 7dffe0', { sides: 10 })
    }
    k.ball(0, 2.3, -0.05, 0.68, S, { sides: 14, tall: 0.92 }).ball(0, 2.08, 0.55, 0.27, 'd8d0a8', { sides: 10, tall: 0.8 }).ball(0, 2.2, 0.8, 0.09, '5a5a48', { sides: 7 })
    k.lathe(0, 1.5, -0.12, [[0.56, 0], [0.6, 0.1], [0.5, 0.2]], 'metal f2bc3c', { sides: 14, smooth: true }).ball(0, 1.42, 0.46, 0.14, 'glow ff8ac8', { sides: 8 })
    k.ball(-0.2, 2.86, -0.2, 0.34, `leaf ${M}`, { sides: 8, tall: 0.35 }).ball(0.72, 0.75, -0.2, 0.3, `leaf ${M}`, { sides: 8, tall: 0.45 })
  })
  k.solid(x - 0.75, z - 0.95, x + 0.75, z + 0.75, y, y + 2.9)
}

// ---- Outside: a board beside each mouth, and what grows or freezes over it -------------------------
// Where the sky ends over a way, `s` metres to the side of its middle: x, height, z.
function lip([[ax, az], [bx, bz]], s) {
  const l = hypot(bx - ax, bz - az), u = (bx - ax) / l, w = (bz - az) / l
  for (let d = -4; d < l + 8; d += 0.25) { const x = ax + u * d - w * s, z = az + w * d + u * s; if (cave(x, z) < 0.4) continue; const c = at.c, h = land(x, z); if (at.f < h - 2 && c < h - 0.05) { cave(x + u * 1.3, z + w * 1.3); return [x + u * 0.5, min(c, at.c), z + w * 0.5] } }
  return null
}
const front = (way, text, side, cold) => k => {
  const [[ax, az, , r], [bx, bz]] = way, l = hypot(bx - ax, bz - az), u = (bx - ax) / l, w = (bz - az) / l, turn = atan2(-u, -w) * 180 / PI, roll = dice(way.length + 40 + side)
  const x = ax - w * side * (r + 3.4), z = az + u * side * (r + 3.4), y = land(x, z)
  board(k, x, y, z, turn, text, { w: 2, h: 0.62 })
  const p = x - w * side * 1.7, q = z + u * side * 1.7, h = land(p, q); k.box(p, h - 0.2, q, 0.7, 0.6, 0.5, 'planks 8a5a34', { bevel: 0.03, solid: true }).ware(LIGHTER, p - 0.2, h + 0.42, q).ware(LIGHTER, p, h + 0.42, q + 0.06).ware(LIGHTER, p + 0.2, h + 0.42, q)
  for (let i = 0; i < 25; i++) {
    const s = (i - 12) / 12 * r * 0.95, e = lip(way, s)
    if (!e) continue
    if (cold) tooth(k, e[0], e[1] - 0.25, e[2], 0.1 + 0.09 * roll(), -(0.6 + 1.6 * roll()), rgb('8fd0f6'), rgb('f0fbff'), i, 0.35)
    else creeper(k, e[0], e[1] + 0.15, e[2], 0.9 + 1.9 * abs(sin(i * 2.3)), turn, i % 3 ? 'leaf 5aa040' : 'leaf 3f8a3c', i, 1.6)
  }
}
// A view for whoever climbs to the top, and at the end of the slide a word to whoever stands there.
const tops = k => { for (const [x, z] of [[HILLS[1][0] + 8, HILLS[1][1] + 6], [HILLS[2][0] + 4, HILLS[2][1] - 6], [302, 472]]) k.ware(BINOCULARS, x, land(x, z) + 0.07, z) }
const landing = k => { const [x, z] = [HILLWAYS[7].at(-1)[0] + 4.4, HILLWAYS[7].at(-1)[1] + 2]; board(k, x, land(x, z), z, 20, 'STAND CLEAR\nguests arrive fast', { w: 1.6 }) }

const hall = (name, o, build) => ({ name, site: [o[0], o[1], o[2], o[4]], wide: o[2], build })
const outside = (name, x, z, wide, build) => ({ name, site: [0, 0, 0, 0], middle: [x, z], wide, open: true, build })
const mouth = (name, way, ...more) => outside(name, way[0][0], way[0][1], 26, front(way, ...more))
export const KNOLLS = [
  hall('old shrine', SHRINE, shrine), hall('gems', GEMS, gems), hall('roots', ROOTS, roots), hall('ice hall', ICE, ice), hall('den', DEN, den),
  mouth('shrine door east', HILLWAYS[0], 'THE OLD SHRINE\nplanes: straight through', 1), mouth('shrine door west', [...HILLWAYS[1]].reverse(), 'THE OLD SHRINE\nplanes: straight through', -1),
  mouth('ice door south', HILLWAYS[4], 'HALL OF ICE\nplanes: mind the icicles', 1, true), mouth('ice door north', [...HILLWAYS[5]].reverse(), 'HALL OF ICE\nplanes: mind the icicles', 1, true),
  outside('tops', 0, 0, 1000, tops), outside('landing', HILLWAYS[7].at(-1)[0], HILLWAYS[7].at(-1)[1], 6, landing)
]
