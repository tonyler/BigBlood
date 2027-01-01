// What stands on the Top of the Top: the camp from which one climbs, the four walls across the way, and what
// waits at the end of it. Where all of that lies, and why, is in mountain.js.
import { BASE, CAMP, HIGH_HOLE, RIM, SUMMIT, TRACK, WALLS, spot, winding } from './mountain.js'
import { OAK, WHITE, bench, bone } from './furniture.js'
import { arms, plan } from './places.js'
import { boulder, dice, rgb, tooth } from './rock.js'
import { fire } from './hollows.js'
import { perlin2 } from './noise.js'
import { land } from './terrain.js'
import { BINOCULARS, LIGHTER, PARACHUTE, ROPE } from '../game/kinds.js'
import { tidy } from '../character/looks.js'

const { sin, cos, PI, max, min, hypot, ceil } = Math
const SNOW = rgb('eef4fb'), ROCK = rgb('6f7488'), PALE = rgb('9aa3b8'), ICE = rgb('b9d6ea')
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
// Snow lies on whatever looks up; the rest is grey rock with ice in it.
const frost = (up, h = 0, x = 0, y = 0, z = 0) => up > 0.62 ? SNOW : mix(mix(ROCK, PALE, max(0, up) + 0.35 + 0.35 * perlin2(33, x * 0.8 + z * 0.8, y * 0.7)), ICE, max(0, perlin2(34, x * 0.5 - z * 0.5, y * 0.25)) * 1.3)

// A block of rock from `low` up to `top`, which may rise along x and z: broken sides, and snow lies on it.
// One stands on it and bumps into it exactly where it is drawn.
// The snow that hangs over its edges and the icicles are `fine`: from afar nobody can tell, so they are not drawn there.
function crag(k, fine, [x0, z0, x1, z1], low, top, riseX = 0, riseZ = 0) {
  const high = (x, z) => top + riseX * (x - x0) / (x1 - x0) + riseZ * (z - z0) / (z1 - z0), o = k.spot(0, 0, 0)
  const side = (ax, az, bx, bz, nx, nz) => {
    const n = max(1, ceil(hypot(bx - ax, bz - az) / 1.5)), most = high(ax, az) - low, m = max(1, ceil(most / 1.55))
    // Nothing of it stands in rows: every point within lies somewhere near its place, and before or behind the others.
    const at = (i, j) => {
      const q = i * 7.31 + o[0] + ax, r = j * 5.17 + o[2] + az, loose = i > 0 && i < n ? 1 : 0, t = (i + loose * 0.75 * perlin2(36, q, r)) / n
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, h = high(x, z), y = j === m ? h : h - (m - j - loose * 0.7 * perlin2(37, q, r)) / m * most
      const out = j === m ? 0 : loose * (0.07 + 0.34 * perlin2(35, q * 1.3, r * 1.3))
      return [x + nx * out, max(low, y), z + nz * out]
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1)
      if (i + j & 1) { face(k, a, b, c); face(k, a, c, d) } else { face(k, a, b, d); face(k, b, c, d) }
    }
    // The snow hangs over its edge.
    const lip = (i, a) => { const t = i / n / 2, x = ax + (bx - ax) * t, z = az + (bz - az) * t, out = [0, 0.13, 0.05][a]; return [x + nx * out, high(x, z) - [0, 0.04, 0.2 + 0.32 * max(0, perlin2(38, (x + z + o[0]) * 1.9, o[2]) + 0.2)][a], z + nz * out] }
    for (let i = 0; i < 2 * n; i++) for (const a of [0, 1]) quad(fine, lip(i, a + 1), lip(i + 1, a + 1), lip(i + 1, a), lip(i, a))
  }
  side(x0, z1, x1, z1, 0, 1); side(x1, z0, x0, z0, 0, -1); side(x1, z1, x1, z0, 1, 0); side(x0, z0, x0, z1, -1, 0)
  quad(k, [x0, high(x0, z1), z1], [x1, high(x1, z1), z1], [x1, high(x1, z0), z0], [x0, high(x0, z0), z0])
  k.solid(x0, z0, x1, z1, low, top, riseX, riseZ)
}
const across = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], from = (a, b) => b.map((v, i) => v - a[i])
function quad(k, ...q) {
  const m = across(from(q[0], q[2]), from(q[1], q[3])), e = q.map(p => k.corner(...p, ...m, { kind: 0, colour: SNOW, u: 0, v: 0 }))
  k.index.push(e[0], e[1], e[2], e[0], e[2], e[3])
}
// One flat piece of the rock; its colours run on into the next.
function face(k, ...q) {
  const m = across(from(q[0], q[1]), from(q[0], q[2])), l = hypot(...m)
  // What lies in the mountain is never seen, so it is not made.
  if (l > 1e-6 && q.some(p => { const [x, y, z] = k.spot(...p); return y > land(x, z) - 0.7 })) k.index.push(...q.map(p => k.corner(...p, ...m, { kind: 0, colour: frost(m[1] / l, 0, ...k.spot(...p)), u: 0, v: 0 })))
}
const lump = (k, x, y, z, r, salt, more) => boulder(k, x, y, z, r, frost, salt, more)
// Icicles, or teeth of ice that stand.
const spike = (k, x, y, z, r, tall, salt, sides) => tooth(k, x, y, z, r, tall, rgb('8fb4d0'), rgb('f2faff'), salt, undefined, sides)

// ---- The walls -----------------------------------------------------------------------------
// The way goes on 2.45 m higher. A block closes it, too high for one dog alone; behind its edge there is
// room to turn round and let a rope down. On the side of the mountain a pillar stands beside it, and on the
// other the block hangs over the drop, so there is no way round.
const FRONT = -2.1, INNER = -1.9, OUTER = 5.8
const wall = (w, n) => (shell, fine) => {
  const roll = dice(311 + n * 7), rise = w.on - w.top
  // From the middle of the way: `o` metres outwards, `p` along it.
  const at = (o, p) => [w.out[0] * o + w.go[0] * p, w.out[1] * o + w.go[1] * p]
  const span = (o0, o1, p0, p1) => { const [a, b] = at(o0, p0), [c, d] = at(o1, p1); return [min(a, c), min(b, d), max(a, c), max(b, d)] }
  const top = w.top - w.low
  crag(shell, fine, span(INNER, OUTER, FRONT, 0), -13, top)
  // Behind it, up to where the way lies again.
  const up = w.go[0] + w.go[1] > 0 ? [top, rise] : [top + rise, -rise], along = w.go[0] !== 0
  crag(shell, fine, span(INNER, 2.7, 0, 2.6), -6, up[0], along ? up[1] : 0, along ? 0 : up[1])
  crag(shell, fine, span(-9.5, INNER, FRONT - 1.3, 0.6), -4, 9.4)
  const [px, pz] = at(-4.6, -1.6); lump(shell, px, 9.6, pz, 2.1, n + 3, { solid: false })
  const [qx, qz] = at(-7.4, -0.6); lump(shell, qx, 9.8, qz, 2.6, n + 8, { solid: false })
  // Loose rock at its end, over the drop, and icicles along its edge.
  for (const [o, p, y, r] of [[OUTER, FRONT + 0.4, 0.4, 1.25], [OUTER - 0.3, -0.3, 0.1, 1.5], [OUTER + 0.2, -1, -2.4, 1.9]]) { const [x, z] = at(o, p); lump(shell, x, y, z, r, o * 3 + p + n, { solid: false, n: 2 }) }
  for (let i = 0; i < 9; i++) { const [x, z] = at(INNER + 0.3 + i * 0.52 + roll() * 0.3, FRONT - 0.03); spike(fine, x, top - 0.12, z, 0.035 + 0.035 * roll(), -(0.25 + 0.6 * roll() ** 2), i, 4) }
}

// ---- The camp ------------------------------------------------------------------------------
// The last level place. Everybody gets as far as this.
function tent(shell, x, z, turn, cloth, stripe) {
  shell.within(x, 0, z, turn, k => {
    k.board([[-1.35, 0], [1.35, 0], [0, 1.75]], -1.5, 1.35, `cloth ${cloth}`).board([[-0.62, 0], [0.62, 0], [0, 1.3]], 1.35, 1.37, '2c2430').board([[-1.5, -0.02], [-1.36, -0.02], [0.05, 1.86], [-0.05, 1.86]], -1.56, 1.46, `cloth ${stripe}`).board([[1.5, -0.02], [0.05, 1.86], [-0.05, 1.86], [1.36, -0.02]], -1.56, 1.46, `cloth ${stripe}`)
    k.roof(-1.5, 1.35, 0, [[-1.35, 0.05], [0, 1.75], [1.35, 0.05]])
    for (const s of [-1, 1]) for (const e of [-1.5, 1.4]) k.bar([s * 0.9, 0.62, e], [s * 2.0, 0, e * 1.35], 0.018, WHITE, 4)
  })
}
function camp(shell, inside) {
  inside.indoor = 0
  // The way comes in from the northeast and goes on to the southwest right through the middle, so nothing stands there:
  // tents and fire on the side of the mountain, what one takes along on the other.
  tent(shell, 5.8, 0.6, -73, 'e8663c', 'f4e6d0'); tent(shell, 2.4, 5.2, 190, '3f8f9f', 'f4e6d0')
  fire(inside, 2.4, 1.65); inside.glows.length = 0    // the caves alone work out lamps, see graphics/under.js
  for (const [x, z, t] of [[3.35, 0.35, -37], [1.4, 2.95, 143]]) inside.within(x, 0, z, t, k => k.box(0, 0, 0, 1.7, 0.36, 0.4, 'grain 7a5638', { bevel: 0.08, solid: true }).seat(0, 0.36, 0.05))
  // What one needs up there lies ready.
  const X = -3.1, Z = -1.6
  shell.box(X, 0, Z, 1.0, 0.62, 1.9, 'planks 9a6a42', { solid: true })
  for (const d of [-0.6, 0, 0.6]) shell.ware(ROPE, X, 0.67, Z + d)
  for (const [x, z] of [[-0.25, -0.3], [0.25, -0.3], [-0.25, 0.3], [0.25, 0.3]]) shell.ware(LIGHTER, X + x, 0.65, Z + z)
  shell.within(-3.9, 0, -4.4, 0, k => {
    k.bar([0, -0.2, 0], [0, 5.4, 0], 0.07, WHITE, 7).solid(-0.08, -0.08, 0.08, 0.08, 0, 5.4).board([[0.08, 4], [2.1, 4.3], [2.1, 5], [0.08, 5.2]], -0.03, 0.03, 'cloth d9483f')
    for (const s of [0, 1]) k.within(1.1, 4.63, 0, s * 180, k => bone(k, 0, 0, 0.05, 0.75, WHITE))
  })
  // Where the way up begins, a board that says it all.
  const [x, z] = [TRACK[4][0] - CAMP[0], TRACK[4][1] - CAMP[1]], l = hypot(x, z), u = x / l, v = z / l, turn = Math.atan2(-u, -v) * 180 / PI
  inside.within(u * 4.6 - v * 2.6, 0, v * 4.6 + u * 2.6, turn, k => {
    for (const s of [-1, 1]) k.box(s * 0.85, 0, 0, 0.1, 1.9, 0.1, OAK)
    k.box(0, 0.75, 0.05, 2.1, 1.15, 0.05, OAK).sign(0, 1.33, 0.085, 2, 1.05, 'THE TOP OF THE TOP\nNever alone. Bring a rope.\nIf it whistles, LIE LOW\nor hold on to each other', { as: 'burnt', font: 'cave', paper: '#7a4a2c', ink: '#ffe9b8' })
  })
  inside.dog(0.4, 2.3, 143, { name: 'Piton', look: tidy({ coat: 'cream', hat: 'beanie', hatColour: 'coral', neck: 'scarf', neckColour: 'sky', top: 'hoodie', topColour: 'sea', weight: 0.6 }), doing: { wave: 1 }, lines: [
    'Up there it goes four times straight up. One stands on the other. Then a rope comes down.', 'Whoever gets up first turns round at the edge and lets the rope down. Whoever forgets that gets shouted at.',
    'First it whistles, then it blows. Lie low when it whistles, or stand close together.', 'I have been here alone since spring. It is a very nice camp.', 'Some come with a plane. One finds them further down.', 'If you slip, you will pass me. I will wave.'] })
  arms(inside, CAMP, -1.0, -5.3, [['HOWLHORN', -330, -690], ['DOWN', -300, -676]])
}
// A row of teeth across the way right behind the camp: a dog walks through, a buggy does not.
const GATE = 0.17, [GD, GY] = winding(GATE), GO = spot(GATE, GD)
function gate(shell) {
  const [a, b] = spot(GATE, GD + 1), u = a - GO[0], v = b - GO[1]
  for (let i = -3; i <= 3; i++) {
    const o = i * 2.3 + 0.25, x = u * o, z = v * o, tall = 2.2 + 0.7 * sin(i * 2.7) + (i < -1 ? 2 : 0)
    // Each stands in the ground where it is, for beside the way that goes steeply up and down.
    const foot = land(GO[0] + x, GO[1] + z) - GY, low = min(0, foot - 0.45), rock = [[0.95, low - 1.15], [0.74, low + 0.25], [0.6, foot + tall * 0.5], [0.36, foot + tall * 0.86], [0, foot + tall]]
    shell.lathe(x, 0, z, rock, 'rock 8b93a8', { sides: 6, turn: i * 47 }).lathe(x, foot + tall * 0.8, z, [[0.45, 0], [0.3, tall * 0.13], [0, tall * 0.24]], 'eef4fb', { sides: 6, turn: i * 47 }).solid(x - 0.52, z - 0.52, x + 0.52, z + 0.52, low - 1.6, foot + tall * 0.9)
  }
}

// ---- The top -------------------------------------------------------------------------------
// It is hardly a place at all: a crown of ice round a few metres of snow. The way comes in from the northwest.
function top(shell, inside) {
  inside.indoor = 0
  const roll = dice(905)
  for (let i = 0; i < 26; i++) {
    const a = -PI / 4 + (i + 0.5) / 26 * 2 * PI, near = Math.abs(((a + PI / 4 + PI) % (2 * PI)) - PI)
    if (near < 0.42) continue
    const d = 7.9 + 0.9 * roll(), x = d * sin(a), z = -d * cos(a), tall = 2.6 + 3.4 * roll(), r = 0.62 + 0.35 * roll()
    spike(shell, x, -0.4, z, r, tall, i, 5); shell.solid(x - r * 0.75, z - r * 0.75, x + r * 0.75, z + r * 0.75, -2, tall * 0.55)
  }
  // Three rocks lean together, and what is under them only shows from close by.
  const [hx, hz] = [HIGH_HOLE[0] - SUMMIT[0], HIGH_HOLE[1] - SUMMIT[1]]
  lump(shell, hx + 1.5, 0.5, hz + 1.1, 1.35, 3, { flat: 1.3 }); lump(shell, hx - 0.5, 0.35, hz + 1.75, 1.0, 5); lump(shell, hx + 1.55, 0.3, hz - 0.95, 0.95, 7)
  lump(shell, hx + 0.95, 2.35, hz + 1.0, 1.25, 11, { solid: false, flat: 0.55, wide: 1.25 })
  for (const [x, z, r, s] of [[-3.6, 3.4, 1.0, 2], [0.4, -4.9, 0.8, 9], [-5, 0.6, 0.75, 4]]) lump(shell, x, 0.2, z, r, s)
  shell.bar([-0.6, 0, -0.4], [-0.6, 7, -0.4], 0.09, WHITE, 8).ball(-0.6, 7.05, -0.4, 0.2, 'metal f2bc3c', { sides: 9 }).solid(-0.7, -0.5, -0.5, -0.3, 0, 7).board([[-0.5, 5.2], [2.6, 5.5], [2.6, 6.5], [-0.5, 6.8]], -0.43, -0.37, 'cloth d9483f')
  for (const s of [0, 1]) inside.within(1.05, 6, -0.4, s * 180, k => bone(k, 0, 0, 0.06, 1.1, WHITE))
  // A ladder on the highest place there is, for those who are not satisfied.
  shell.within(-2.6, 0, -3.6, 180, k => {
    for (const s of [-1, 1]) for (const t of [-1, 1]) k.bar([s * 0.5, 0, t * 0.85], [s * 0.36, 2.0, t * 0.16], 0.05, 'grain d8a860', 5)
    for (let i = 1; i < 5; i++) k.box(0, i * 0.4, -0.85 + i * 0.13, 0.95 - i * 0.04, 0.05, 0.16, 'planks d8a860', { bevel: 0 })
    k.box(0, 2, 0, 0.95, 0.07, 0.55, 'planks d8a860').solid(-0.48, -0.95, 0.48, -0.1, 0, 0.9).solid(-0.48, -0.5, 0.48, 0.3, 0, 2.07)
    k.within(0, 1.35, 0.42, 0, k => k.sign(0, 0, 0, 1.0, 0.34, 'THE TOP OF THE\nTOP OF THE TOP', { as: 'burnt', font: 'cave', paper: '#fff4dc' }), { tip: -19 })
  })
  bench(inside, 4.2, -3.4, 230); inside.box(2.6, 0, -4.9, 0.5, 0.4, 0.5, 'planks 9a6a42', { solid: true }).ware(BINOCULARS, 2.6, 0.45, -4.9)
  for (const x of [-0.2, 0.7, 1.6]) shell.ware(PARACHUTE, x, 0.14, 5.4)
  inside.box(0.5, 0, 0.6, 0.08, 1.2, 0.08, OAK).box(0.5, 0.86, 0.64, 1.9, 0.44, 0.05, OAK).sign(0.5, 1.08, 0.675, 1.8, 0.38, `TOP OF THE TOP  ${SUMMIT[2]} m\n(${SUMMIT[2] + 2} with the ladder)`, { as: 'burnt', font: 'farm', paper: '#7a4a2c', ink: '#ffe9b8' })
  inside.dog(-3.4, 0.8, -60, { name: 'Summit', look: tidy({ coat: 'ginger', hat: 'beanie', hatColour: 'sky', neck: 'scarf', neckColour: 'coral', beard: 'beard', hairColour: 'ash', top: 'hoodie', topColour: 'coral' }), doing: { wave: 1 }, lines: [
    'So there are at least two of you. Up here nobody has ever been alone.', 'I came up for the view. It came up with me.', 'The mountain breathes. Put a paw by those three rocks: it is warm.', 'Look down. Four toes, one pad. You have been walking on somebody all the time.', 'Down is easy. Everybody can do down.'] })
}

const [X, Z, HIGH] = SUMMIT
// The walls and the gate are one shape: together they are drawn once, each by itself they were five.
const way = (shell, inside) => {
  inside.indoor = 0
  shell.within(GO[0] - X, GY - BASE, GO[1] - Z, 0, gate)
  WALLS.forEach((w, n) => shell.within(w.x - X, w.low - BASE, w.z - Z, 0, k => inside.within(w.x - X, w.low - BASE, w.z - Z, 0, fine => wall(w, n)(k, fine))))
}
export const HORN = [
  plan('top of the top', [X, Z, 9, HIGH], top), plan('camp under the horn', [CAMP[0], CAMP[1], CAMP[2], CAMP[3]], camp),
  plan('way up the horn', [X, Z, RIM - 10, BASE], way, { sunk: true })
]
