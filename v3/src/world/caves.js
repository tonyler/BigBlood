import { SITES } from './lands.js'
import { perlin2 } from './noise.js'
import { ground } from './terrain.js'
import { Rock, boulder, dark, dice, rgb, tooth, turned } from './rock.js'
import { heap, jar } from './relics.js'
import { tidy } from '../character/looks.js'
import { BINOCULARS, CORN, LIGHTER, PARACHUTE, ROPE } from '../game/kinds.js'

// Three hollow hills: mushrooms glow in the woods, an old shrine sleeps in the jungle, and a hermit
// lives in the ice. rock.js makes the stone; this file is where the chambers are and what is in them.
// In a hill's own square north is negative z, and height 0 is the ground around it.
const { sin, cos, abs, floor, hypot, max, min, PI } = Math
// How high the land lies around a hill, in the hill's own square.
const land = ([a, b, , high]) => (x, z) => ground(a + x, b + z) - high
const smooth = t => { t = max(0, min(1, t)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
const blend = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t)

// What the stone looks like: two shades for each of its faces, by how level it is and what grows on it.
function skin({ stone, moss, wall, earth, seed, grows = 0.62 }) {
  const [s0, s1, m0, m1, w0, w1, e0, e1] = [...stone, ...moss, ...wall, ...earth].map(rgb)
  return (x, y, z, up, air, day) => {
    const n = perlin2(seed, x * 0.23 + y * 0.1, z * 0.23 - y * 0.13), fine = perlin2(seed + 1, x * 0.8 + y * 0.6, z * 0.8 - y * 0.5), layer = 0.5 + 0.32 * sin(y * 2.3 + 3 * n) + 0.5 * fine
    const out = blend(blend(s0, s1, max(0, min(1, layer))), blend(m0, m1, 0.5 + 0.8 * fine), smooth((up - grows + 0.5 * n) / 0.16))
    return air ? blend(blend(blend(w0, w1, max(0, min(1, layer))), blend(e0, e1, 0.5 + n + 0.5 * fine), smooth((up - 0.55) / 0.25)), out, 0.75 * day) : out
  }
}
// Everything that stands in a cave gets the light of its place.
const lit = (k, rock, x, y, z, make) => { k.indoor = rock.day(x, y, z); make(k); k.indoor = 0.27 }
// Places in a chamber, always the same: away from its middle and from the ways that lead through it.
function* spots(rock, { at: [a, b], wide: [rx, rz] }, many, roll, from = 0.62, to = 0.95, room = 1.2) {
  for (let i = 0, n = 0; i < many * 14 && n < many; i++) {
    const t = roll() * 2 * PI, d = from + (to - from) * roll(), x = a + rx * d * sin(t), z = b + rz * d * cos(t)
    if (rock.plan.ways.some(({ from: [ax, az, , r], to: [bx, bz] }) => { const u = bx - ax, w = bz - az, k = max(0, min(1.25, ((x - ax) * u + (z - az) * w) / (u * u + w * w))); return hypot(x - ax - u * k, z - az - w * k) < min(r, 2.4) * 0.6 + room })) continue
    const c = rock.ceiling(x, z)
    if (c === null) continue
    n++; yield [x, rock.floor(x, z), z, c]
  }
}
// Teeth from the ceiling in every chamber, and some that grow up to meet them.
function teeth(k, rock, roll, colour, tip, { hang = 9, stand = 4 } = {}) {
  for (const o of rock.plan.rooms) {
    for (const [x, y, z, c] of spots(rock, o, hang, roll, 0.1, 0.92, -9)) {
      const room = c - y - 2.7
      if (room <= 0.5 || c > 99) continue
      // The ceiling is uneven: its root reaches to the highest place around it.
      const r = 0.2 + 0.22 * roll(), long = min(room, 0.7 + 2 * roll()), around = [0, 1, 2, 3, 4, 5].map(i => rock.ceiling(x + 2 * r * sin(i), z + 2 * r * cos(i)) ?? 99), root = max(c, ...around) - c + 0.4
      if (root < 1) lit(k, rock, x, c, z, k => tooth(k, x, c, z, r, -long, colour, tip, roll() * 9, root))
    }
    for (const [x, y, z] of spots(rock, o, stand, roll)) { const r = 0.3 + 0.2 * roll(), h = 0.8 + 1.5 * roll(); lit(k, rock, x, y, z, k => tooth(k, x, y, z, r, h, colour, tip, roll() * 9)); k.solid(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, y - 0.5, y + h * 0.7) }
  }
}
// Boulders that came down and lie at the foot of the hill. `clear` are the places they leave free.
function foot(k, rock, roll, tint, many, clear) {
  for (let i = 0; i < many; i++) {
    const a = (i + 0.7 * roll()) / many * 2 * PI
    let d = 39
    while (d > 8 && rock.top(d * sin(a), d * cos(a)) < rock.ground(d * sin(a), d * cos(a)) + 0.1) d -= 0.4
    const r = 0.45 + 1.5 * roll() ** 2, out = d + r * 0.4 + 2.2 * roll() ** 2, x = out * sin(a), z = out * cos(a)
    if (clear.some(([p, q, s]) => hypot(x - p, z - q) < s + r)) continue
    boulder(k, x, rock.ground(x, z) + r * 0.2, z, r, tint, i + 1)
    if (r > 0.8) { const b = a + 0.09 * (roll() < 0.5 ? -1 : 1), u = out + 0.4, p = u * sin(b), q = u * cos(b); if (!clear.some(([m, n, s]) => hypot(p - m, q - n) < s + 1)) boulder(k, p, rock.ground(p, q) + 0.1, q, r * 0.45, tint, i + 40) }
  }
}
// Far off nobody can look in: a dark board stands a little inside the mouth.
const plug = (k, x, y, z, r, turn, colour) => k.within(x, y, z, turn, k => k.board(Array.from({ length: 12 }, (_, i) => [r * cos(i / 6 * PI), r * sin(i / 6 * PI)]), 0, 0.05, colour))
// A chest of planks, its lid open.
export function chest(k, x, y, z, turn, wood = 'planks 8a5a34') {
  k.within(x, y, z, turn, k => {
    k.box(0, 0, 0, 1.0, 0.44, 0.62, wood, { bevel: 0.03 }).box(0, 0.4, 0, 0.88, 0.05, 0.5, 'metal f2bc3c', { bevel: 0 })
    for (const s of [-1, 1]) k.box(s * 0.36, 0, 0, 0.1, 0.46, 0.66, 'metal c99a3c', { bevel: 0.01 })
    k.within(0, 0.44, -0.3, 0, k => { k.box(0, 0, 0.3, 1.02, 0.2, 0.62, wood, { bevel: 0.06 }); for (const s of [-1, 1]) k.box(s * 0.36, -0.01, 0.3, 0.1, 0.23, 0.66, 'metal c99a3c', { bevel: 0.03 }) }, { tip: -105 })
    k.solid(-0.5, -0.31, 0.5, 0.31, 0, 0.5)
  })
  heap(k, x, y + 0.42, z, 0.3, 3)
}

const GLOW = 1, LEAF = 11, WET = 13
// A mushroom that shines: a pale stem, light under the cap, spots on it. Large ones can be stood on, and throw one up.
export function mushroom(k, x, y, z, r, tall, [cap, rim, gill], salt = 1, { lean = [0.1 * sin(salt * 3), 0.1 * cos(salt * 5)], spots = r > 0.35, sides = r > 0.5 ? 14 : 6, bounce = 0 } = {}) {
  const [a, b, c] = [cap, rim, gill].map(rgb), stem = rgb('efe6da'), foot = rgb('b8a8b0'), w = r * 0.24, h = r * 0.62
  turned(k, x, y, z, [[w * 1.5, -0.15, foot], [w * 1.05, tall * 0.2, foot], [w * 0.85, tall * 0.6, stem], [w * 1.1, tall, stem]], r > 0.5 ? 9 : 4, { lean })
  const cx = x + lean[0] * tall, cz = z + lean[1] * tall
  turned(k, cx, y + tall - r * 0.02, cz, [[w * 0.9, 0.05 * r, c, GLOW], [r * 0.96, -r * 0.13, c, GLOW], [r, -r * 0.04, b, GLOW], [r * 0.93, h * 0.36, b, GLOW], [r * 0.72, h * 0.72, a, GLOW], [r * 0.38, h * 0.95, a, GLOW], [0, h, a, GLOW]], sides, { salt })
  if (spots) for (let i = 0; i < 9; i++) { const t = i * 2.4 + salt, d = i ? 0.35 + 0.5 * ((i * 0.37) % 1) : 0, q = r * d, up = h * (1 - (q / r) ** 2.6) + tall - r * 0.02; turned(k, cx + q * sin(t), y + up - 0.015, cz + q * cos(t), [[r * 0.13, -0.03 * r, rgb('fff6e6'), GLOW], [r * 0.09, 0.035 * r, rgb('fff6e6'), GLOW], [0, 0.045 * r, rgb('fff6e6'), GLOW]], 6, { lean: [0, 0] }) }
  if (r > 0.5) {
    const e = r * 0.72; k.solid(cx - e, cz - e, cx + e, cz + e, y + tall - r * 0.1, y + tall + h * 0.86); if (bounce) k.solids[k.solids.length - 1].bounce = bounce
    k.solid(x - w, z - w, x + w, z + w, y - 0.2, y + tall)
  }
}
export const BLUE = ['2fd8cf', '8ffff0', 'd8fff6'], PINK = ['f05fb8', 'ffa8dc', 'ffe4f4'], GOLDEN = ['ff9a3c', 'ffd070', 'fff2c8'], LILAC = ['9a6af0', 'c8a4ff', 'f0e4ff']
// Crystals that grow out of one place, leaning away from each other.
export function crystals(k, x, y, z, size, [dark, light], salt = 1, many = 6) {
  const a = rgb(dark), b = rgb(light)
  for (let i = 0; i < many; i++) {
    const t = i * 2.4 + salt, s = size * (i ? 0.45 + 0.4 * ((i * 0.618 + salt * 0.31) % 1) : 1), r = s * 0.17, d = i ? size * 0.3 : 0, far = i ? 0.5 : 0.08
    turned(k, x + d * sin(t), y - 0.1, z + d * cos(t), [[r * 0.8, 0, a, GLOW], [r, s * 0.62, blend(a, b, 0.55), GLOW], [0, s, b, GLOW]], 6, { lean: [far * sin(t), far * cos(t)], salt: t, sharp: true })
  }
  const e = size * 0.28; k.solid(x - e, z - e, x + e, z + e, y - 0.3, y + size * 0.75)
}
// A block one can stand on: `r` wide and exactly `tall` high.
function stump(k, x, y, z, r, tall, side, top, { sides = 7, salt = 1, rough = 0.1, kind = 0 } = {}) {
  turned(k, x, y, z, [[r * 1.16, -0.4, side, kind], [r * 1.02, tall * 0.5, side, kind], [r, tall - 0.12, top, kind], [r * 0.88, tall, top, kind], [0, tall, top, kind]], sides, { salt, rough, sharp: true })
  k.solid(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, y - 0.5, y + tall)
}
// A sheet of still water, seen from above.
export const water = (k, x, y, z, r, colour, sides = 20) => turned(k, x, y, z, [[r, 0, rgb(colour), WET], [0, 0.001, rgb(colour), WET]], sides)
// Leaves that hang down from `y`, `long` metres.
export function creeper(k, x, y, z, long, turn, colour, salt = 1, wide = 1) {
  k.within(x, y, z, turn, k => {
    const n = max(2, Math.round(long / 0.34))
    k.bar([0, 0.1, 0], [0.06 * sin(salt), -long, 0], 0.018, 'grain 5a6a34', 4)
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, w = 0.24 * wide * (1 - 0.45 * i / n), b = 0.06 * sin(salt) * i / n; k.within(b, -long * (i + 0.4) / n, 0.03, s * 25, k => k.board([[0, 0.04], [s * w * 0.6, 0.12], [s * w * 1.35, -0.12], [s * w * 0.5, -0.12]].map(p => p).slice()[s > 0 ? 'reverse' : 'slice'](), -0.012, 0.012, colour), { tip: 18 }) }
  })
}
// Green tufts where the hill is level enough to hold them.
function bushes(k, rock, roll, colours, many, room = 2) {
  for (let i = 0, n = 0; i < many * 9 && n < many; i++) {
    const a = 2 * PI * roll(), d = 30 * Math.sqrt(roll()), x = d * sin(a), z = d * cos(a), h = rock.top(x, z)
    if (h < 2 || rock.steep(rock.high, x, z) > 0.75 || [[1, 1], [-1, 1], [1, -1], [-1, -1]].some(([p, q]) => rock.top(x + p, z + q) < h - 1.6)) continue
    if ((rock.plan.path ?? []).some(([p, q], i, all) => { const [u, w] = all[i + 1] ?? [p, q]; for (let t = 0; t <= 1; t += 0.2) if (hypot(x - p - (u - p) * t, z - q - (w - q) * t) < room) return true; return false })) continue
    if ((rock.plan.holes ?? []).some(([p, q, r]) => hypot(x - p, z - q) < r + 1.6)) continue
    n++; bush(k, x, h, z, 0.5, roll, colours[n % colours.length], n, a)
  }
}
function bush(k, x, y, z, size, roll, colour, n, a = n) {
  const c = rgb(colour)
  for (let e = 0; e < 3; e++) { const t = e * 2.1 + a, r = size * (1 + roll()), g = c.map(v => v * (0.9 + 0.2 * roll())); g.kind = LEAF; boulder(k, x + 0.7 * r * sin(t) * (e ? 1 : 0), y + r * 0.32, z + 0.7 * r * cos(t) * (e ? 1 : 0), r, () => g, n * 3 + e, { solid: false, kind: LEAF, flat: 0.85 }) }
}
const heat = (k, x, y, z) => { k.lathe(x, y, z, [[0.42, -0.1], [0.46, 0.1], [0.3, 0.06], [0, 0.05]], '4a4048', { sides: 9 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; k.ball(x + 0.45 * sin(a), y + 0.06, z + 0.45 * cos(a), 0.12, i % 2 ? '8a8498' : '767088', { sides: 6 }) } for (let i = 0; i < 3; i++) k.bar([x + 0.3 * sin(i * 2.1), y + 0.05, z + 0.3 * cos(i * 2.1)], [x - 0.18 * sin(i * 2.1), y + 0.3, z - 0.18 * cos(i * 2.1)], 0.05, 'grain 6a4428', 6); k.ball(x, y + 0.36, z, 0.17, 'glow ffa038', { tall: 1.8, sides: 8 }).ball(x, y + 0.3, z, 0.1, 'glow fff0b8', { tall: 1.7, sides: 7 }).ball(x + 0.14, y + 0.24, z + 0.08, 0.1, 'glow ff8a30', { tall: 1.7, sides: 7 }).solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, y - 0.2, y + 0.3) }

// ---- In the woods: the mushroom cave ----------------------------------------------------------
const TEAL = [0.35, 1, 0.9], ROSE = [1, 0.45, 0.85], AMBER = [1, 0.75, 0.35], VIOLET = [0.7, 0.5, 1]
const WOODS = {
  ground: land(SITES[9]),
  seed: 11,
  rooms: [
    { at: [0, -9], wide: [8, 7], floor: 0.5, up: 6.6 }, { at: [-12, 4], wide: [7.8, 7.5], floor: 0.95, up: 6 },
    { at: [12.5, -1], wide: [5.2, 5], floor: 2.3, up: 5 }, { at: [2, 11.5], wide: [9, 7], floor: 1, up: 8.6 }],
  ways: [
    { from: [1, -33, -2.1, 4], to: [0, -12, 0.5, 3.4], up: 5.4, open: 0.42 },
    { from: [-4, -7, 0.5, 2.5], to: [-9, 0, 0.95, 2.5], up: 4.2 }, { from: [4, -7.5, 0.5, 2.4], to: [10.5, -2.5, 2.3, 2.4], up: 4.2 },
    { from: [-8.5, 7.5, 0.95, 2.6], to: [-1, 11, 1, 2.6], up: 4.3 }, { from: [11.5, 1, 2.3, 2.3], to: [6.5, 8, 1, 2.4], up: 4.2 },
    { from: [12, 33, -0.6, 2.9], to: [5.5, 17.5, 4.6, 2.5], up: 4.3, open: 0.3 }],
  crags: [[-9, -15, 12, 8, 4], [10, -15, 11, 9.5, 4], [15, 9, 13, 11, 3], [-3, 5, 15, 14, 2.4], [-17, 12, 9, 6, 3], [-10, -14, 8, 12, 1.8], [12, -14, 8, 16, 1.7], [-6, 6, 7, 17, 1.8]],
  path: [[17, 30, -0.3], [23, 23, 2.6], [26, 13, 6], [25, 3, 8.6], [17, -6, 10.4], [8, -6, 11.6], [-1, 1, 14]],
  dips: [[-13.5, 5, 5.2, 0.62]],
  days: [[1, 1.5, -25, 15, 1], [11, 1.5, 28, 12, 1]],
  glows: [[-15, 2, 8, 9, TEAL], [-8, 2, -1, 6, VIOLET], [2, 4, 14, 10, ROSE], [8, 2, 10, 7, AMBER], [12.5, 4, -1, 7, ROSE], [-5, 2, -9, 6, TEAL], [5, 2, -12, 6, VIOLET]]
}
function woods(shell, inside, blind) {
  const rock = new Rock(WOODS), roll = dice(5), paint = skin({ stone: ['a39a90', '7c7a80'], moss: ['86b04e', '5f9446'], wall: ['b9aed0', '8f88b8'], earth: ['a88a70', '86a07a'], seed: 21 }), F = (x, z) => rock.floor(x, z)
  rock.draw(shell, inside, paint); rock.solid(shell)
  foot(shell, rock, roll, (up, y, x, h, z) => paint(x, h, z, up, false, 1), 46, [[1, -30, 6], [12, 32, 5], [18, 32, 5]])
  bushes(shell, rock, roll, ['6f9f42', '86b04c', '4f8440'], 26)
  teeth(inside, rock, roll, rgb('a79cc4'), rgb('ded4f0'))
  plug(blind, 0.6, 2, -22.5, 5, 180, '2a2438'); plug(blind, 9.6, 3, 27, 4, 20, '2a2438')
  // Two of them have come out to show the way.
  shell.indoor = 0
  for (const [x, z, r, tall, c, i] of [[-5.8, -28, 1.7, 3.4, BLUE, 2], [6.8, -28.5, 1.15, 2.1, PINK, 3], [-7.9, -29.8, 0.6, 1, BLUE, 5], [8.6, -29.9, 0.55, 0.9, PINK, 6], [15.5, 31, 0.9, 1.6, GOLDEN, 4]]) mushroom(shell, x, max(rock.top(x, z), rock.ground(x, z)), z, r, tall, c, i)
  // Small ones in families along the walls, big ones where there is room.
  const kinds = [[BLUE, LILAC], [BLUE, BLUE], [PINK, GOLDEN], [PINK, GOLDEN, LILAC]]
  rock.plan.rooms.forEach((o, i) => { for (const [x, y, z] of spots(rock, o, [7, 9, 5, 9][i], roll, 0.6, 1.0, 0.6)) { const c = kinds[i][floor(roll() * kinds[i].length)]; for (let e = 0; e < 4; e++) { const a = e * 2.2 + x, r = 0.12 + 0.17 * roll(), p = x + (e ? 0.45 : 0) * sin(a), q = z + (e ? 0.45 : 0) * cos(a); if (rock.ceiling(p, q)) mushroom(inside, p, F(p, q), q, r, 0.18 + r * (1 + 1.4 * roll()), c, a) } } })
  const big = (x, z, r, tall, c, salt, more) => mushroom(inside, x, F(x, z), z, r, tall, c, salt, more)
  big(-5.6, -11.5, 1.0, 2.1, BLUE, 3); big(5.7, -11, 0.75, 1.5, LILAC, 4); big(-17.3, 2.6, 1.25, 2.7, BLUE, 5); big(-16.6, 8.6, 0.8, 1.5, LILAC, 6); big(15.6, -2.8, 0.8, 1.6, PINK, 7); big(-4.2, 14.5, 1.5, 3.6, PINK, 8); big(9, 12.6, 1.0, 2.3, GOLDEN, 9)
  // The pond, with stones across it.
  water(inside, -13.5, 0.76, 5, 5.4, '3fc8d0')
  for (const [x, z, r, i] of [[-10.6, 3.4, 0.5, 1], [-12.2, 4.6, 0.46, 2], [-13.9, 5.5, 0.55, 3], [-15.4, 6.9, 0.44, 4]]) stump(inside, x, 0.4, z, r, 0.55, rgb('9a90b4'), rgb('b8c8a8'), { salt: i })
  // Caps that throw one up to the way out in the south.
  const up = { lean: [0, 0], spots: true }
  big(1.7, 14.7, 0.85, 0.2, GOLDEN, 11, { ...up, bounce: 7.4 }); big(3.9, 15.2, 1.0, 1.1, GOLDEN, 12, { ...up, bounce: 8.8 })
  stump(inside, 1.5, F(1.5, 13.6), 13.6, 0.75, 0.33, rgb('9a90b4'), rgb('b8c8a8'))
  chest(inside, -2.8, F(-2.8, 16.2), 16.2, 160)
  inside.dog(4.6, 9.8, 200, { name: 'Morel', look: tidy({ coat: 'choco', marks: 'plain', hat: 'straw', neck: 'scarf', neckColour: 'leaf', top: 'vest', topColour: 'bark' }), doing: { wave: 1 }, lines: ['Shhh. They glow brighter when it is quiet.', 'The orange caps are springy. They throw you right up to the back door.', 'I came for one mushroom. That was four years ago.', 'Do not eat the blue ones. I did, and I could smell music for a week.'] }, F(4.6, 9.8))
  inside.ware(LIGHTER, -1.6, F(-1.6, 15.8) + 0.02, 15.8).ware(CORN, 14.2, F(14.2, 0.6) + 0.02, 0.6)
  shell.ware(BINOCULARS, -2, rock.top(-2, 2), 2)
}

// ---- In the jungle: the shrine ------------------------------------------------------------------
const SHRINE = {
  ground: land(SITES[10]),
  seed: 23,
  rooms: [
    { at: [12, 0], wide: [6.5, 6], floor: 0.5, up: 6 }, { at: [3, -13], wide: [7.5, 6], floor: 1.7, up: 6 },
    { at: [5, 13], wide: [5, 5], floor: 0.5, up: 5 }, { at: [-9, 1], wide: [10.5, 9.5], floor: 0.7, up: 10 }],
  ways: [
    { from: [34, 1, -0.6, 4], to: [13, 0, 0.5, 3.5], up: 5.6, open: 0.4 },
    { from: [10, -3, 0.5, 2.4], to: [6, -10, 1.7, 2.5], up: 4.3 }, { from: [10, 3, 0.5, 2.3], to: [7, 10, 0.5, 2.3], up: 4.2 },
    { from: [0, -10.5, 1.7, 2.5], to: [-5, -4, 0.7, 2.6], up: 4.4 }, { from: [3, 11, 0.5, 2.3], to: [-4, 5, 0.7, 2.5], up: 4.3 }],
  holes: [[-5, -1.5, 3, 7]],
  crags: [[14, -9, 11, 10, 4], [15, 8, 10, 9, 4], [-14, 9, 13, 11, 3], [-14, -10, 12, 9, 3], [12, -11, 9, 15, 1.8], [13, 11, 7, 12, 1.8], [-14, 10, 8, 16, 1.8]],
  path: [[-6, 28, -0.3], [-15, 24, 2.6], [-22, 16, 5.6], [-23, 6, 8.4], [-17, -1, 11], [-9, -4, 12.6]],
  days: [[27, 1.5, 0.5, 15, 1], [-11, 4, 1.5, 15, 0.62]],
  glows: [[3, 2, -13, 9, VIOLET], [5, 2, 13, 7, TEAL], [-16, 3, 4, 8, [1, 1, 0.6]]]
}
function shrine(shell, inside, blind) {
  const rock = new Rock(SHRINE), roll = dice(9), paint = skin({ stone: ['a89f80', '7d7f70'], moss: ['6cab44', '46883e'], wall: ['c4c4a8', '98a290'], earth: ['b8a478', '7fa95c'], seed: 31, grows: 0.3 }), F = (x, z) => rock.floor(x, z)
  rock.draw(shell, inside, paint); rock.solid(shell)
  foot(shell, rock, roll, (up, y, x, h, z) => paint(x, h, z, up, false, 1), 46, [[31, 1, 6], [30, -10, 6], [-7, 29, 4]])
  bushes(shell, rock, roll, ['3f8a3c', '5aa040', '2f7440'], 40)
  teeth(inside, rock, roll, rgb('a8ae94'), rgb('dcdcc0'), { hang: 7, stand: 2 })
  plug(blind, 23, 2.2, 0.6, 5, 90, '20281f')
  // Water comes down over the stone beside the mouth, into a basin.
  shell.indoor = 0
  const [fz, wide] = [-9.5, 1.9], line = []
  for (let x = 13; x < 40; x += 0.5) { const h = max(rock.top(x, fz - 1), rock.top(x, fz), rock.top(x, fz + 1)) + 0.16; line.push([x, line.length ? min(line[line.length - 1][1], h) : h]); if (h < 0.35) break }
  const end = line[line.length - 1][0] + 1.6
  line.forEach(([x, y], i) => { if (!i) return; const [p, q] = line[i - 1], n = 6; for (let s = 0; s < n; s++) { const z0 = fz - wide + 2 * wide * s / n, z1 = z0 + 2 * wide / n, w = (z, i) => 0.12 * sin(z * 5 + i * 0.6) - 0.28 * abs((z - fz) / wide) ** 3, steep = min(1, (q - y) * 0.8), c = blend(rgb('6fcbe0'), rgb('f2fcff'), min(1, 0.25 + 0.5 * steep + 0.35 * ((s * 7 + 3) % 5 % 2))), paint = { kind: WET, colour: c, u: 0, v: 0 }, l = hypot(q - y, 0.5), e = [[x, y + w(z0, i), z0], [x, y + w(z1, i), z1], [p, q + w(z1, i - 1), z1], [p, q + w(z0, i - 1), z0]].map(a => shell.corner(...a, (q - y) / l, 0.5 / l, 0, paint)); shell.index.push(e[2], e[1], e[0], e[3], e[2], e[0]) } })
  water(shell, end, 0.24, fz, 3.5, '5cc4dc')
  for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI, x = end + 3.7 * sin(a), z = fz + 3.7 * cos(a); if (rock.top(x, z) < 0.6) boulder(shell, x, 0.12, z, 0.62 + 0.2 * sin(i * 5), (up, y, x, h, z) => paint(x, h, z, up, false, 1), i + 80) }
  for (let i = 0; i < 9; i++) shell.ball(end - 1.3 + 0.4 * sin(i * 2.4), 0.22, fz - 1.7 + i * 0.42, 0.26 + 0.1 * sin(i * 3.7), 'f4fcff', { sides: 7, tall: 0.7 })
  // Leaves hang into the mouth, and down the front of the hill.
  for (let i = 0; i < 17; i++) { const z = -3.8 + 0.55 * i, [x, y] = lip(rock, 18, z, 1, 0); if (y) creeper(shell, x - 0.15, y + 0.1, z, (0.9 + 1.7 * abs(sin(i * 2.3))) * (abs(z - 0.7) < 1.8 ? 0.55 : 1), 90, i % 3 ? 'leaf 5aa040' : 'leaf 3f8a3c', i, 1.5) }
  for (const [x, z, s, i] of [[28.4, -4.6, 0.8, 1], [29.8, -5.6, 0.5, 2], [27.6, 6, 0.85, 3], [29.4, 6.6, 0.5, 4], [21.5, -3.4, 0.6, 5], [22, 1.6, 0.55, 6], [21, 5, 0.65, 7]]) bush(shell, x, max(rock.top(x, z), rock.ground(x, z)), z, s, roll, ['3f8a3c', '5aa040', '2f7440'][i % 3], i + 60)
  // A tree fell across the hole in the roof, and from it hangs the rope.
  shell.bar([-6.9, 12.85, -6], [-6.9, 13.05, 3.6], 0.3, 'grain 7a5a3c', 9).ball(-6.9, 13.1, 2.6, 0.5, 'leaf 5aa040', { sides: 8, tall: 0.5 }).ball(-6.8, 12.9, -5.2, 0.42, 'leaf 3f8a3c', { sides: 8, tall: 0.5 }).solid(-7.15, -6, -6.65, 3.6, 12.5, 13.25)
  inside.indoor = 0.5; inside.vine(-6.9, -1.5, F(-6.9, -1.5), rock.top(-9, -1.5) + 0.02, 12.8, [1, 0], 2.1); inside.indoor = 0.27
  // What is left of its gate: one post stands, the other broke.
  const STONE = 'slabs c8bc94', carve = (k, x, y, z, h, broken) => { k.box(x, y - 0.4, z, 1.25, 0.75, 1.25, STONE, { bevel: 0.08 }).box(x, y + 0.35, z, 0.9, h, 0.9, STONE, { bevel: 0.07, turn: 0 }).box(x, y + 0.35 + h * 0.55, z, 1.02, 0.24, 1.02, '6f9a58', { bevel: 0.04 }); if (!broken) k.box(x, y + 0.35 + h, z, 1.3, 0.34, 1.3, STONE, { bevel: 0.08 }); k.solid(x - 0.62, z - 0.62, x + 0.62, z + 0.62, y - 1, y + 0.35).solid(x - 0.48, z - 0.48, x + 0.48, z + 0.48, y, y + h + (broken ? 0.35 : 0.69)) }
  carve(shell, 32, 0, -4.4, 3.4); carve(shell, 32, 0, 6.2, 1.5, true)
  shell.box(30.4, -0.1, 7.6, 0.85, 0.8, 1.9, STONE, { bevel: 0.08, turn: 35, roll: 8 }).solid(29.7, 6.9, 31.1, 8.3, -0.3, 0.6)
  // Crystals in the north, roots and jars in the south.
  const V = ['7a4af0', 'e0c8ff'], C = ['2fb8e8', 'd0fbff'], R = ['e84fb0', 'ffd4f0'], gem = (x, z, s, c, i, n) => crystals(inside, x, F(x, z), z, s, c, i, n)
  gem(-1.6, -15.6, 2.6, V, 1, 8); gem(3.4, -17.6, 2.0, C, 2, 7); gem(8.4, -15.6, 1.7, R, 3, 6); gem(9.2, -11.4, 0.9, V, 4, 5); gem(-3.0, -11.6, 1.1, C, 5, 5); gem(15.6, -3.4, 0.8, V, 6, 5); gem(-17.4, -4, 1.2, C, 7, 5); gem(-1.4, 2.4, 0.8, R, 8, 5)
  for (const [x, z, s, c, i] of [[0.5, -14.5, 1.0, V, 2], [6, -14, 0.8, R, 3], [3, -11, 0.7, C, 4]]) { const c0 = rock.ceiling(x, z); if (c0) inside.within(x, c0 + 0.25, z, 0, k => { k.solid = () => k; crystals(k, 0, 0, 0, s, c, i, 5); delete k.solid }, { tip: 180 }) }
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, x = 5 + 3.5 * sin(a), z = 13 + 3.5 * cos(a), c = rock.ceiling(x, z)
    if (!c) continue
    // Each winds down, gets thinner and splits in two before it reaches the floor.
    const thick = 0.1 + 0.06 * roll(), f = F(x, z), at = (t, s = 0) => [x + (0.34 * sin(t * 5 + i) + 0.7 * s * max(0, t - 0.5)) * min(1, 3 * t), mix(c + 0.5, f - 0.25, t), z + (0.34 * cos(t * 4 + i * 2) + 0.7 * (s && 1 - abs(s) * 0.6) * max(0, t - 0.5)) * min(1, 3 * t)]
    for (let n = 0; n < 7; n++) for (const s of n < 4 ? [0] : [-1, 1]) inside.bar(at(n / 7, s), at((n + 1.12) / 7, s), thick * (1 - 0.08 * n) * (s ? 0.75 : 1), n % 2 ? 'grain 8a6a48' : 'grain 80623f', 6)
  }
  jar(inside, 3.2, F(3.2, 15.4), 15.4, 1.6, 'c8794a'); jar(inside, 4.1, F(4.1, 16.2), 16.2, 1.2, 'd8a860')
  // The shrine: steps, an old dog of stone upon them with the sun on its face, columns to both sides.
  const y = F(-14, 3), Y = y + 0.9
  inside.within(-14.6, y, 3.2, 80, k => {
    k.box(0, -0.6, 0.2, 6.4, 0.9, 5.2, STONE, { bevel: 0.06, solid: true }).box(0, 0.3, 0, 5.0, 0.3, 3.8, STONE, { bevel: 0.05, solid: true }).box(0, 0.6, -0.3, 3.2, 0.5, 2.6, 'slabs d8cca0', { bevel: 0.06, solid: true })
    idol(k, 0, 1.1, -0.4)
    chest(k, 1.75, 0.6, 0.9, -20); jar(k, -1.9, 0.6, 1.1, 1.5, 'd8a860'); jar(k, -2.3, 0.3, 1.9, 1.1)
  })
  const col = (x, z, h, whole, i) => { const f = F(x, z); inside.box(x, f - 0.4, z, 1.5, 0.65, 1.5, STONE, { bevel: 0.08 }).lathe(x, f + 0.25, z, [[0.56, 0], [0.5, h - 0.25], [0, h - 0.25]], 'slabs d0c49a', { sides: 8, turn: i * 20 }); if (whole) inside.box(x, f + h, z, 1.4, 0.4, 1.4, STONE, { bevel: 0.1 }); inside.solid(x - 0.75, z - 0.75, x + 0.75, z + 0.75, f - 0.5, f + 0.25).solid(x - 0.46, z - 0.46, x + 0.46, z + 0.46, f, f + h + (whole ? 0.4 : 0)) }
  col(-11.6, -3.4, 4.4, true, 1); col(-8.6, 6.8, 4.4, true, 2)
  // Broken ones are steps up to a shelf.
  col(-6.0, 5.4, 0.9, false, 3); col(-6.9, 7.7, 1.7, false, 4)
  inside.dog(-9.4, 0.2, 60, { name: 'Professor Pip', look: tidy({ coat: 'cream', marks: 'plain', hat: 'straw', glasses: 'round', neck: 'bandana', neckColour: 'coral', top: 'vest', topColour: 'bark' }), doing: { wave: 1 }, lines: ['Look at that face! Nine hundred years old, and still a good boy.', 'When the sun comes through the roof, it smiles. I have notes. So many notes.', 'The rope leads up through the hole. My hat went that way, once.', 'The crystals hum if you put your ear on them. Mine is large, so it is loud.'] }, F(-9.4, 0.2))
  inside.ware(ROPE, -11.6, F(-11.6, 0.8) + 0.02, 0.8).ware(BINOCULARS, 2, F(2, -15) + 0.02, -15).ware(CORN, 5.4, F(5.4, 15) + 0.02, 15)
}
// Where the roof of a mouth ends, going from x, z along dx, dz: [how far, how high].
function lip(rock, x, z, dx, dz) {
  let y = 0
  for (let i = 0; i < 80; i++) { const c = rock.ceiling(x + dx * i * 0.2, z + dz * i * 0.2); if (c === Infinity) return [dx ? x + i * 0.2 * dx : z + i * 0.2 * dz, y]; if (c) y = c }
  return [0, 0]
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

// ---- In the mountains: the ice ------------------------------------------------------------------
const ICE = {
  ground: land(SITES[11]),
  seed: 37,
  rooms: [
    { at: [6, 2], wide: [8.5, 7.5], floor: 0.6, up: 8 }, { at: [-9, -9], wide: [6.5, 6], floor: 3.6, up: 5.4 },
    { at: [-13, 4], wide: [5.4, 5], floor: 5.2, up: 4.4 }, { at: [13, -4.5], wide: [2.9, 2.7], floor: 3.7, up: 3.6 }],
  ways: [
    { from: [32, 12, -0.9, 4], to: [9, 3, 0.6, 3.5], up: 5.1, open: 0.36 },
    { from: [2, -2, 0.6, 2.5], to: [-6, -8, 3.6, 2.5], up: 4.4 }, { from: [-10.5, -6, 3.6, 2.3], to: [-12.5, 2, 5.2, 2.3], up: 4.2 },
    { from: [-12, 7, 5.2, 2.4], to: [-9, 17, 3.3, 2.4], up: 4.2, slick: [0.16, 1] }, { from: [-9, 17, 3.3, 2.4], to: [0, 22, 1.5, 2.4], up: 4.2, slick: [0, 1] },
    { from: [6, 33, -1.6, 2.9], to: [0, 22, 1.5, 2.4], up: 4.3, open: 0.3, slick: [0.1, 1] }],
  crags: [[0, -3, 16, 15, 2], [9, -9, 13, 11, 3], [-14, 10, 11, 10, 3], [18.4, 9.2, 10, 10.6, 5], [5, 14, 11, 9, 3], [4, -7, 9, 20, 1.7], [18, -5, 7, 13, 1.7], [15, 14, 7, 12.5, 1.8], [-14, 9, 7, 13.5, 1.8], [-7, 12, 8, 10.5, 3], [16, -4, 7, 10, 3]],
  path: [[16, -26, -0.3], [6, -23, 3], [-5, -20, 6.4], [-16, -16, 9.4], [-18, -7, 11.4], [-9, -2, 13.4], [0, -3, 15.4]],
  days: [[25, 1.5, 9, 14, 1], [5, 1.5, 31, 11, 1]],
  glows: [[6, 2, 2, 10, [0.3, 0.8, 1]], [-9, 5, -9, 7, VIOLET], [-13, 6, 4, 6, AMBER], [13, 5, -5, 4, ROSE], [-10, 5, 14, 6, [0.3, 0.8, 1]], [-3, 3, 21, 7, TEAL]]
}
function ice(shell, inside, blind) {
  const rock = new Rock(ICE), roll = dice(13), paint = skin({ stone: ['8c97ae', '66738f'], moss: ['f6f9fd', 'e6eef8'], wall: ['a8dcf8', '6eb4ea'], earth: ['eef8ff', 'c4e6fa'], seed: 41, grows: 0.66 }), F = (x, z) => rock.floor(x, z), I0 = rgb('6fb8ec'), I1 = rgb('eafaff')
  rock.draw(shell, inside, paint); rock.solid(shell)
  foot(shell, rock, roll, (up, y, x, h, z) => paint(x, h, z, up, false, 1), 46, [[29, 11, 6], [6, 32, 5], [17, -27, 4]])
  teeth(inside, rock, roll, rgb('8fd0f6'), rgb('f0fbff'), { hang: 16, stand: 4 })
  plug(blind, 21.5, 2.2, 7.8, 5, 70, '1c2c48'); plug(blind, 2.6, 2.4, 27, 4, 0, '1c2c48')
  // Icicles over the mouth and clear ice beside it, so that it is seen from far.
  shell.indoor = 0
  for (let i = 0; i < 15; i++) { const z = 3.6 + 0.62 * i, [x, y] = lip(rock, 16, z, 1, 0); if (y) tooth(shell, x - 0.35, y + 0.15, z, 0.14 + 0.09 * roll(), -(0.6 + 1.3 * roll()) * (abs(z - 9.5) < 1.6 ? 0.6 : 1), I0, I1, i) }
  const J = ['4fa8f0', 'e4f8ff']
  for (const [x, z, size, i, n] of [[28.5, 3.4, 3, 1, 7], [25.5, 17.6, 2.2, 3, 6], [10.6, 31.6, 1.5, 5, 5]]) crystals(shell, x, max(rock.top(x, z), rock.ground(x, z)), z, size, J, i, n)
  const gem = (x, z, s, i, n, c = J) => crystals(inside, x, F(x, z), z, s, c, i, n)
  gem(1.2, 6.6, 1.8, 2, 7); gem(6.6, -4.2, 1.3, 4, 6); gem(-13.6, -11.6, 1.7, 6, 7, ['8a6af0', 'e8dcff']); gem(-5.6, -12.6, 1.1, 7, 6)
  // Blocks of ice up to a shelf with something on it.
  const block = (x, z, r, h, i) => stump(inside, x, F(x, z), z, r, h - F(x, z) + 0.6, I0, I1, { sides: 6, salt: i, rough: 0.06 })
  block(8.0, 0.2, 0.8, 0.9, 1); block(9.4, -1.9, 0.78, 1.75, 2); block(11.4, -0.6, 0.78, 2.6, 3)
  heap(inside, 14, F(14, -5.4), -5.4, 0.55, 5); inside.ware(PARACHUTE, 12.9, F(12.9, -4.6) + 0.02, -4.6)
  // The hermit's den.
  inside.ware(LIGHTER, -11.6, F(-11.6, 3) + 0.05, 3).ware(CORN, -9.6, F(-9.6, -11.4) + 0.02, -11.4)
  const y = F(-13, 4)
  inside.lathe(-13, y - 0.1, 4, [[1.9, 0], [1.9, 0.16], [1.45, 0.16]], 'cloth c8506a', { sides: 24 }).lathe(-13, y - 0.1, 4, [[1.45, 0.16], [0.9, 0.165]], 'cloth f2d8a0', { sides: 24 }).lathe(-13, y - 0.1, 4, [[0.9, 0.165], [0, 0.166]], 'cloth 4a78b0', { sides: 24 })
  heat(inside, -13, y + 0.06, 4)
  inside.within(-16.1, F(-16.1, 3.2), 3.2, 96, k => {
    k.box(0, -0.2, 0, 2.0, 0.55, 1.1, 'planks 9a6a42', { bevel: 0.05 }).box(0, 0.35, 0, 1.9, 0.2, 1.0, 'cloth f4ead8', { bevel: 0.08 }).box(0.25, 0.42, 0, 1.45, 0.2, 1.08, 'checks 5a8ac0 3', { bevel: 0.08 }).box(-0.72, 0.5, 0, 0.42, 0.2, 0.75, 'cloth ffffff', { bevel: 0.09 }).solid(-1, -0.55, 1, 0.55, 0, 0.6)
  })
  chest(inside, -14.6, F(-14.6, 6.9), 6.9, 150)
  inside.within(-10.4, F(-10.4, 5.6), 5.6, -110, k => { for (const h of [0.5, 1.15]) k.box(0, h, 0, 1.3, 0.06, 0.4, 'planks 9a6a42', { bevel: 0.01 }); for (const s of [-1, 1]) k.box(s * 0.62, -0.2, 0, 0.07, 1.75, 0.4, 'planks 8a5a36', { bevel: 0.01 }); jar(k, -0.35, 0.56, 0, 0.6); jar(k, 0.1, 0.56, 0, 0.5, '5a9ac0'); k.box(0.3, 1.21, 0, 0.3, 0.2, 0.24, 'c84a4a', { bevel: 0.03 }).box(-0.2, 1.21, 0, 0.36, 0.14, 0.26, 'e0b040', { bevel: 0.03 }).solid(-0.66, -0.22, 0.66, 0.22, 0, 1.5) })
  inside.dog(-13.6, 2.2, 20, { name: 'Old Flake', look: tidy({ coat: 'silver', marks: 'plain', hat: 'beanie', hatColour: 'coral', neck: 'scarf', neckColour: 'sky', beard: 'beard', brows: 'bushy', top: 'hoodie', topColour: 'navy' }), doing: { wave: 1 }, lines: ['A guest! Sit by the fire. Mind the beard, it is mostly frost.', 'I moved up here for the quiet. Then I built a slide. Out by the back, you will like it.', 'Those bags on the high shelf open like a flower. Jump from my roof with one.', 'I count snowflakes. I am at eleven. I keep starting over.'] }, F(-13.6, 2.2))
}

const LAMP = (x, y, z, r, tint) => [x, y, z, r, tint]
export const CAVES = [
  { name: 'mushrooms', site: SITES[9], build: woods, rooms: dark(WOODS), wide: 30, lamps: [LAMP(-13, 3.5, 5, 13, TEAL), LAMP(2, 5, 12, 14, ROSE), LAMP(12.5, 5, -1, 10, AMBER), LAMP(0, 4.5, -9, 12, VIOLET)] },
  { name: 'shrine', site: SITES[10], build: shrine, rooms: dark(SHRINE), wide: 30, lamps: [LAMP(12, 4, 0, 11, AMBER), LAMP(3, 5, -13, 12, VIOLET), LAMP(5, 4, 13, 10, TEAL), LAMP(-11, 6, 2, 15, [0.9, 1, 0.6])] },
  { name: 'ice', site: SITES[11], build: ice, rooms: dark(ICE), wide: 30, lamps: [LAMP(6, 5, 2, 14, [0.35, 0.8, 1]), LAMP(-9, 7, -9, 11, VIOLET), LAMP(-13, 7, 4, 9, AMBER), LAMP(-3, 4, 19, 14, [0.5, 1, 1])] }
]
// For the tests.
export const PLANS = { WOODS, SHRINE, ICE }
