import { BONES, CRYSTAL, GROVE, HILLWAYS, HOARD, HOLLOW, LANES, MINE, NOOK, POSTS, SHAFTS, TEMPLE, VEIN, WAYS, at, cave } from './under.js'
import { BLUE, GOLDEN, LILAC, PINK, chest, creeper, crystals, mushroom } from './caves.js'
import { barrel, bouncy, log, ring } from './cottage.js'
import { column, post, sack } from './craft.js'
import { bone, picture, stool, table } from './furniture.js'
import { GOLD, heap, jar, watcher } from './relics.js'
import { boulder, dice, rgb, tooth } from './rock.js'
import { ground } from './terrain.js'
import { tidy } from '../character/looks.js'
import { CORN, LIGHTER, ROPE } from '../game/kinds.js'

// What lies in the caves of under.js outside the city, and what stands at their mouths. Every hall
// has its own square with its middle at 0, 0 and its floor at height 0. Lamps are told to the kit as
// `glows`; graphics/under.js works out where their light gets to. Mostly it is dark, and meant to be.
const { sin, cos, hypot, atan2, min, max, PI } = Math
export const WARM = [1, 0.74, 0.42], SUN = [1, 0.84, 0.6]
export const FIRE = [1, 0.58, 0.26], TEAL = [0.25, 0.85, 0.8], ROSE = [0.95, 0.4, 0.75], VIOLET = [0.62, 0.42, 1], AMBER = [1, 0.66, 0.3]
export const glow = (k, x, y, z, reach, tint = WARM) => k.glows.push([...k.spot(x, y, z), reach, tint])
// The floor and the walls in the square of a hall.
export const floorOf = o => (x, z) => { cave(o[0] + x, o[1] + z); return at.f - o[4] }
export const wallOf = o => (x, z) => cave(o[0] + x, o[1] + z)
const look = (coat, more) => tidy({ coat, marks: 'plain', ...more })
const TINT = (a, b) => (up, h) => { const v = 0.78 + 0.22 * up, t = min(1, max(0, 0.5 + 0.4 * h)); return a.map((c, i) => (c + (b[i] - c) * t) * v) }

export function lamppost(k, x, y, z, { reach = 13, tint = WARM, arms = 1, turn = 0, h = 2.3 } = {}) {
  k.within(x, y, z, turn, k => {
    k.lathe(0, 0, 0, [[0, -0.1], [0.16, -0.1], [0.16, 0.1], [0.07, 0.2], [0.05, h], [0, h]], '3b4450', { sides: 9 }).solid(-0.09, -0.09, 0.09, 0.09, -0.1, h)
    for (let i = 0; i < arms; i++) k.within(0, 0, 0, i * 360 / arms, k => { k.bar([0, h - 0.15, 0], [0, h + 0.08, 0.36], 0.03, '3b4450', 6).lathe(0, h - 0.1, 0.4, [[0.05, -0.05], [0.13, 0.02], [0.16, 0.24], [0, 0.24]], 'glow ffdf98', { sides: 8 }).lathe(0, h + 0.13, 0.4, [[0.22, 0], [0.05, 0.13], [0, 0.18]], '3b4450', { sides: 8 }) })
  })
  glow(k, x, y + h, z, reach, tint)
}
// Places in a hall, always the same ones, off the ways that lead through it: x, z, floor, ceiling.
export function* spots(o, many, roll, { from = 0.4, to = 4, clear = 1 } = {}) {
  for (let i = 0, n = 0; i < many * 30 && n < many; i++) {
    const a = 2 * PI * roll(), d = Math.sqrt(roll()), x = o[2] * d * sin(a), z = o[3] * d * cos(a), w = cave(o[0] + x, o[1] + z)
    if (w < from || w > to || at.v > -2) continue
    const f = at.f - o[4], c = at.c - o[4], p = o[0] + x, q = o[1] + z
    if (POSTS.some(([u, v, r]) => hypot(p - u, q - v) < r + 0.8)) continue
    if (clear && [...WAYS, ...HILLWAYS, ...LANES].some(way => way.slice(1).some(([bx, bz, , r], n) => { const [ax, az] = way[n], u = bx - ax, v = bz - az, t = max(0, min(1, ((p - ax) * u + (q - az) * v) / (u * u + v * v))); return hypot(p - ax - u * t, q - az - v * t) < min(r, way.wings ? 7 : 3) + clear }))) continue
    n++; yield [x, z, f, c]
  }
}
// Glowworms on threads under the ceiling.
export function worms(k, o, many, seed, colours = ['ffe9a0', 'b8f4ff', 'd8ffc0'], high = 4, size = 0.075) {
  let n = 0
  const roll = dice(seed)
  for (const [x, z, f, c] of spots(o, many, roll, { from: 2.5, to: 99, clear: 0 })) {
    if (c - f < high) continue
    const long = 0.5 + 1.6 * roll() ** 2
    n++; k.bar([x, c - long, z], [x, c + 0.3, z], 0.008, '8a90a0', 3).ball(x, c - long, z, size, 'glow ' + colours[n % colours.length], { sides: 5 })
  }
}
// Teeth of stone from above and below, and what broke off.
export function teeth(k, o, seed, colour, tip, { hang = 40, stand = 14, rocks = 12, long = 3.5 } = {}) {
  const roll = dice(seed), a = rgb(colour), b = rgb(tip)
  for (const [x, z, f, c] of spots(o, hang, roll, { to: 7, clear: 0 })) { const room = c - f - 2.2; if (room > 0.4) tooth(k, x, c + 0.1, z, 0.16 + 0.26 * roll(), -min(room, 0.6 + long * roll()), a, b, roll() * 9, 1.2) }
  for (const [x, z, f, c] of spots(o, stand, roll, { from: 0.8 })) { const r = 0.24 + 0.3 * roll(), h = min(c - f, 0.7 + long * 0.7 * roll()); tooth(k, x, f - 0.05, z, r, h, a, b, roll() * 9, 0.4); k.solid(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, f - 0.5, f + h * 0.7) }
  for (const [x, z, f] of spots(o, rocks, roll)) { const r = 0.3 + 0.7 * roll() ** 2; boulder(k, x, f + r * 0.25, z, r, TINT(a.map(v => v * 0.8), a), roll() * 99, { kind: 26 }) }
}
export function patch(k, o, x, z, many, r, colours, salt, reach = 8, tint = TEAL) {
  const F = floorOf(o), W = wallOf(o), roll = dice(salt)
  for (let i = 0; i < many; i++) { const a = i * 2.4 + salt, d = (0.4 + r * 0.55) * Math.sqrt(i), u = x + d * sin(a), v = z + d * cos(a), s = r * (0.35 + 0.65 * roll()); if (W(u, v) > 0.3) mushroom(k, u, F(u, v), v, s, s * (1.2 + 1.2 * roll()), colours[i % colours.length], salt + i) }
  glow(k, x, F(x, z) + 0.9, z, reach, tint)
}
// A handful of tongues, the lightest in the middle.
const flames = (k, x, y, z, s) => [[0, 0, 0.2, 0.9, 'ffc04a'], [0.17, 0.08, 0.13, 0.55, 'ff9a3c'], [-0.16, 0.09, 0.14, 0.66, 'ff8a34'], [0.05, -0.17, 0.13, 0.5, 'ff7a30'], [-0.04, 0.2, 0.11, 0.42, 'ffd878'], [0.13, -0.12, 0.1, 0.36, 'ffe89a']].forEach(([a, b, r, h, c], i) => k.lathe(x + a * s, y, z + b * s, [[0, 0], [r * 0.8 * s, h * 0.1 * s], [r * s, h * 0.28 * s], [r * 0.62 * s, h * 0.58 * s], [r * 0.2 * s, h * 0.86 * s], [0, h * s]], 'glow ' + c, { sides: 9, smooth: true }))
export function fire(k, x, z, y = 0) {
  ring(9, 0.62, (a, b, t, i) => k.ball(x + a, y + 0.07, z + b, 0.17 + 0.03 * (i % 3), ['8d8894', 'a39ba0', '7c7886'][i % 3], { sides: 7, tall: 0.75 }))
  for (const t of [10, 75, 130]) k.within(x, y + 0.1, z, t, k => log(k, [-0.42, 0, 0], [0.42, 0.06, 0], 0.075, 'grain 4c372b', '6b4a35'))
  flames(k, x, y + 0.1, z, 0.75)
  k.solid(x - 0.45, z - 0.45, x + 0.45, z + 0.45, y, y + 0.3); k.smoke?.(x, y + 0.9, z)
  glow(k, x, y + 1, z, 13, FIRE)
}
export const board = (k, x, y, z, turn, text, { w = 1.4, h = 0.5, paper = '#b98a55', ink = '#3a2418' } = {}) => k.within(x, y, z, turn, k => {
  for (const s of [-1, 1]) k.bar([s * w * 0.36, -0.2, 0], [s * w * 0.36, 0.7 + h, 0], 0.045, 'grain 6b4229')
  k.box(0, 0.62, 0.05, w, h, 0.05, 'planks b98a55').sign(0, 0.62 + h / 2, 0.08, w - 0.08, h - 0.08, text, { paper, ink }); k.solid(-w * 0.4, -0.08, w * 0.4, 0.1, -0.2, 0.62 + h)
})
// A post in a hall that shows where things are: its arms are in the map's numbers.
export const guide = (k, o, x, z, arms) => { const y = floorOf(o)(x, z); k.within(-o[0], -o[4], -o[1], 0, k => post(k, o[0] + x, o[4] + y, o[1] + z, arms)) }

// ---- The Big Echo: so large that a plane may turn in it ----------------------------------------
function hollow(k) {
  const o = HOLLOW, F = floorOf(o)
  teeth(k, o, 21, '6f7f88', '9fb0b8', { hang: 90, stand: 26, rocks: 24, long: 6 })
  // The lake shines from its shore.
  for (const [x, z, n, r, c, t, s] of [[9.6, -14.5, 7, 0.75, [BLUE], TEAL, 3], [13, -3, 6, 0.6, [BLUE, LILAC], TEAL, 8], [27.6, -12, 5, 0.6, [LILAC], VIOLET, 5], [-25, 6, 7, 0.7, [PINK, LILAC], ROSE, 11], [2, 20, 6, 0.55, [GOLDEN], AMBER, 13], [-8, -20, 5, 0.6, [BLUE], TEAL, 17]]) patch(k, o, x, z, n, r, c, s, 11, t)
  worms(k, o, 190, 5, ['8fe8ff', 'b8f4ff', 'd8ffe8'], 9)
  // Someone went to see how deep it is, and stayed for the soup.
  const y = F(-4, 12); fire(k, -4, 12, y)
  for (const [x, z] of [[-5.6, 12.4], [-3.2, 13.6]]) stool(k, x, z, 0, { y: F(x, z) })
  k.within(-8.4, F(-8.4, 14.6), 14.6, 30, k => { for (const s of [-1, 1]) k.within(s * 0.66, 0, 0, 0, k => k.box(0, 0, 0, 0.05, 1.9, 2.4, 'cloth d9a03f', { bevel: 0.01 }), { roll: s * 38 }); k.box(0, 0, 0, 1.6, 0.08, 2.1, 'cloth 3f6f9a').ball(0, 0.16, -0.8, 0.26, 'cloth fff3dc', { tall: 0.5 }) })
  k.solid(-9.3, 13.4, -7.4, 15.8, y - 0.3, y + 1); k.box(-6.6, F(-6.6, 10.6), 10.6, 0.8, 0.45, 0.6, 'planks 8a5a34', { solid: true, turn: 0 }).ware(LIGHTER, -6.8, F(-6.6, 10.6) + 0.47, 10.6).ware(ROPE, -6.4, F(-6.6, 10.6) + 0.47, 10.6)
  k.dog(-3.2, 10.6, 200, { name: 'Marco', look: look('ginger', { beard: 'beard', hat: 'beanie', hatColour: 'sea', top: 'vest', topColour: 'sun' }), doing: { wave: 1 }, lines: ['They call it the Big Echo. Shout something. Go on. I shout "Polo".', 'A plane fits through the great ramp from the desert. It also fits through here. My soup did not enjoy it.', 'There is a crack in the wall behind my tent. I crawled in. I crawled out faster. Bring a light.'] }, F(-3.2, 10.6))
  guide(k, o, 22.5, 1.5, [['TO THE DESERT', 118, 556], ['UNDERPAW', -86, 408], ['DEEP ROAD', 70, 419]]); glow(k, 22.5, 2.6, 1.5, 7)
  guide(k, o, -20.5, 3.4, [['UNDERPAW', -118, 393], ['BIG ECHO', -20, 446]]); glow(k, -20.5, 2.6, 3.4, 7)
  // A boat and a rod, for whoever has the patience.
  k.ware('Fishing rod', 19.2, F(19.2, -3.2) + 0.04, -3.2, { tip: 90, turn: 190, hue: '3f8f9a' }).ware('Candle', 18.3, F(18.3, -2.6), -2.6); glow(k, 18.3, 0.9, -2.6, 5)
  board(k, 9.4, F(9.4, -7), -7, 60, 'NO DIVING\n(it is colder than it looks)', { w: 1.6 })
}

// ---- Old Barkley Mine --------------------------------------------------------------------------
const TIMBER = 'grain 7a5236'
function rails(k, o, line) {
  const F = floorOf(o)
  let left = 0
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = hypot(bx - ax, bz - az), u = (bx - ax) / l, w = (bz - az) / l, deg = atan2(u, w) * 180 / PI
    for (let d = 0; d < l - 0.01; d += 2) { const e = min(l, d + 2), p = [ax + u * d, az + w * d], q = [ax + u * e, az + w * e]; for (const s of [-0.36, 0.36]) k.bar([p[0] - w * s, F(...p) + 0.1, p[1] + u * s], [q[0] - w * s, F(...q) + 0.1, q[1] + u * s], 0.032, 'metal 9a8478', 4) }
    for (; left < l; left += 0.7) { const x = ax + u * left, z = az + w * left; k.within(x, F(x, z) - 0.03, z, deg, k => k.box(0, 0, 0, 1.05, 0.09, 0.16, 'grain 5a4232', { bevel: 0 })) }
    left -= l
  }
}
function minecart(k, x, y, z, turn, load) {
  k.within(x, y, z, turn, k => {
    k.box(0, 0.32, 0, 0.86, 0.1, 1.3, '4a4650').box(0, 0.42, 0, 0.92, 0.6, 1.36, 'metal 8a6a58', { bevel: 0.05 }).box(0, 1.0, 0, 1.0, 0.07, 1.44, 'metal 5f5560'); k.solid(-0.5, -0.7, 0.5, 0.7, 0, 1.05)
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.lathe(a * 0.36, 0.29, b * 0.42, [[0, -0.05], [0.16, -0.05], [0.16, 0.05], [0, 0.05]], '3b3640', { sides: 12, tip: 90, turn: 90 })
    if (load) for (let i = 0; i < 9; i++) k.ball(0.26 * sin(i * 2.4), 1.05 + 0.05 * (i % 3), 0.42 * cos(i * 1.9), 0.19, load === 'gold' ? (i % 2 ? GOLD : 'metal f2bc3c') : ['6a6472', '7d7684'][i % 2], { sides: 7, flat: true })
  })
}
// Two posts and a beam, as wide as the passage is at this place.
function frame(k, x, z, turn, F, wide, high) {
  k.within(x, F(x, z), z, turn, k => { for (const s of [-1, 1]) k.box(s * wide / 2, -0.3, 0, 0.2, high + 0.3, 0.2, TIMBER, { solid: true }).bar([s * wide / 2, high - 0.7, 0], [s * (wide / 2 - 0.6), high + 0.05, 0], 0.06, TIMBER, 6); k.box(0, high, 0, wide + 0.5, 0.22, 0.24, TIMBER) })
}
function mine(k) {
  const o = MINE, F = floorOf(o)
  teeth(k, o, 31, '9a7458', 'c09a78', { hang: 30, stand: 8, rocks: 22, long: 2 })
  const line = [[-22, 3.4], [-12, 2.6], [-2, 1.6], [8, -2.6], [16, -7], [28, -15], [40, -23]]
  rails(k, o, line); rails(k, o, [[-2, 1.6], [2, 5], [8, 6.6], [13, 6.8]])
  minecart(k, -9, F(-9, 2.3), 2.3, 95, 'stone'); minecart(k, 5, F(5, -1.3), -1.3, 115, 'gold'); minecart(k, 11.6, F(11.6, 6.8), 6.8, 90); k.within(-14.6, F(-14.6, 6.4) + 0.42, 6.4, 40, k => minecart(k, 0, 0, 0, 0), { roll: 88 })
  // The lift that was never fetched up again.
  k.within(1, F(1, -7), -7, 0, k => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 1.3, -0.3, b * 1.3, 0.2, 6.2, 0.2, TIMBER, { solid: true })
    for (const s of [-1, 1]) k.box(s * 1.3, 5.8, 0, 0.22, 0.22, 2.9, TIMBER).box(0, 5.8, s * 1.3, 2.9, 0.22, 0.22, TIMBER); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.bar([-1.3, 0.6 + i * 1.8, s * 1.3], [1.3, 2.2 + i * 1.8, s * 1.3], 0.045, TIMBER, 5)
    k.lathe(0, 6.3, 0, [[0, -0.09], [0.62, -0.09], [0.52, 0], [0.62, 0.09], [0, 0.09]], 'metal 8a6a58', { sides: 18, tip: 90 }).bar([0, 6.2, 0.1], [0, 1.9, 0.1], 0.03, '3b3640', 5)
    k.box(0, 0.05, 0, 2, 0.12, 2, 'planks 8a6a4a', { solid: true }).box(0, 1.85, 0, 2, 0.08, 2, 'planks 8a6a4a'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * 0.95, 0.1, b * 0.95], [a * 0.95, 1.9, b * 0.95], 0.04, 'metal 8a6a58', 6)
  }); board(k, 2.9, F(2.9, -5), -5, 20, 'LIFT OUT OF ORDER\nsince always', { w: 1.5 })
  for (const [x, z] of [[-6, 9.6], [-4.8, 10], [-5.4, 8.9]]) k.box(x, F(x, z), z, 0.8, 0.66, 0.8, 'planks 9a6a40', { solid: true, bevel: 0.03 })
  k.box(-5.4, F(-5.4, 9.6) + 0.66, 9.6, 0.8, 0.6, 0.8, 'planks a8743f', { solid: true, bevel: 0.03 }).sign(-5.4, F(-5.4, 9.6) + 0.97, 10.01, 0.6, 0.3, 'BOOM', { as: 'stencil', paper: '#d9483f', ink: '#fff0c8' }); barrel(k, -3.2, F(-3.2, 9.4), 9.4); barrel(k, 14.6, F(14.6, 4), 4)
  sack(k, 6, 9.4, 20, { y: F(6, 9.4) }); k.ware('Hammer', -4.7, F(-4.8, 10) + 0.68, 10).ware('Helmet', -6, F(-6, 9.6) + 0.68, 9.6, { hue: 'f6c945' }).ware(LIGHTER, -5.8, F(-6, 9.6) + 0.68, 9.8)
  table(k, 7.6, 10, 0, { y: F(7.6, 10) }); k.ware('Mug', 7.4, F(7.6, 10) + 0.49, 10); stool(k, 8.6, 10.2, 0, { y: F(8.6, 10.2) })
  lamppost(k, -11, F(-11, -2), -2, { reach: 10, h: 2 }); lamppost(k, 9.8, F(9.8, 4), 4, { reach: 11, h: 2 })
  guide(k, o, -3.6, -3.2, [['BIG ECHO', 36, 429], ['GALLERY', 192, 377], ['STAFF ONLY', 150, 370], ['LOW CEILING', 200, 414]])
  k.dog(8.6, 9.2, 160, { name: 'Clink', look: look('silver', { eyes: 'sleepy', beard: 'moustache', hat: 'cap', hatColour: 'sun', top: 'vest', topColour: 'bark' }), doing: { sit: 0 }, lines: ['Zzz... five more minutes... it is still night...', 'You see the narrow way to the south-east? On the other side it glitters. My belly says no.', 'We dug for gold. We found a lot of down.'] }, F(8.6, 9.2))
  // Timber in the galleries, so that the hill stays where it is.
  for (const [way, wide, high] of [[WAYS[5], 4.1, 2.75], [WAYS[6], 3.9, 2.65]]) { let n = 0; for (let i = 1; i < way.length; i++) { const [ax, az] = way[i - 1], [bx, bz] = way[i], l = hypot(bx - ax, bz - az); for (let d = 5; d < l - 2; d += 7) { const x = ax + (bx - ax) * d / l, z = az + (bz - az) * d / l; frame(k, x - o[0], z - o[1], atan2(bx - ax, bz - az) * 180 / PI, F, wide, high); if (++n % 3 === 1) { const y = F(x - o[0], z - o[1]) + high - 0.35; k.bar([x - o[0], y + 0.4, z - o[1]], [x - o[0], y, z - o[1]], 0.012, '3b3640', 4).ball(x - o[0], y - 0.08, z - o[1], 0.1, 'glow ffd890', { sides: 8 }); glow(k, x - o[0], y, z - o[1], 6) } } } }
}
function vein(k) {
  const o = VEIN, F = floorOf(o), W = wallOf(o)
  // Gold runs through the wall like fat through ham.
  for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, y = 0.5 + 1.9 * (0.5 + 0.5 * sin(i * 1.3)); let d = 1; while (d < 12 && W(d * sin(a), d * cos(a)) > 0.35) d += 0.1; if (W(d * sin(a), d * cos(a)) < -0.2 || hypot(d * sin(a), d * cos(a)) > 7.6) continue; boulder(k, d * sin(a), y, d * cos(a), 0.3 + 0.18 * (i % 3), () => [246, 190, 66], i, { solid: false }) }
  for (const [x, z, r] of [[-4, 2, 0.9], [3.4, 3, 0.7]]) { boulder(k, x, F(x, z) + 0.2, z, r, () => [246, 190, 66], x); heap(k, x + 1, F(x + 1, z), z, 0.5, x) }
  minecart(k, 3.6, F(3.6, -2) - 0.13, -2, 30, 'gold'); lamppost(k, -3, F(-3, -2.4), -2.4, { reach: 10, h: 1.8 })
  board(k, 0.4, F(0.4, 4), 4, 180, 'THE VEIN\nplease leave some', { w: 1.4 }); k.ware('Hammer', -2.2, F(-2.2, 1), 1)
}

// ---- Shroomwood: a hole in the sky, and a wood that needs none ----------------------------------
function grove(k) {
  const o = GROVE, F = floorOf(o), W = wallOf(o), [sx, sz, sr] = SHAFTS[0]
  teeth(k, o, 41, '7c6a96', 'a896c0', { hang: 60, stand: 12, rocks: 16, long: 3 })
  for (const [x, z, r, h, c, n, b] of [[8, -2, 2.6, 5.6, BLUE, 1], [16, 6, 2.2, 4.4, PINK, 2], [20, -8, 1.9, 3.8, LILAC, 3], [4, -14, 2.1, 4.8, LILAC, 4], [-6, 10, 1.9, 3.6, BLUE, 5], [24, 2, 1.5, 2.6, BLUE, 6], [12, 14, 1.7, 3, LILAC, 7],
    // The golden ones throw: from one to the next, and from the last onto the great blue one.
    [-1.4, 5, 1.1, 0.15, GOLDEN, 8, 9.5], [2.4, 1.6, 1.2, 1.6, GOLDEN, 9, 11.5], [11.6, 2.4, 1.1, 1, GOLDEN, 10, 9.5], [16.4, 0.8, 1.1, 0.15, GOLDEN, 11, 10.5]]) {
    if (W(x, z) < 1.2) continue
    mushroom(k, x, F(x, z), z, r, h, c, n, { lean: [0.03, 0.02], bounce: b }); glow(k, x + (r + 0.6) * sin(n), F(x, z) + h * 0.7, z + (r + 0.6) * cos(n), 6 + r * 2.6, c === BLUE ? TEAL : c === PINK ? ROSE : c === LILAC ? VIOLET : AMBER)
  }
  for (const [x, z, c, n] of [[-22, 6, [BLUE], 3], [0.6, -10, [PINK], 6], [22, 10, [GOLDEN, PINK], 9], [-16, 15.5, [LILAC], 12]]) patch(k, o, x, z, 7, 0.45, c, n, 8, c[0] === BLUE ? TEAL : c[0] === PINK ? ROSE : c[0] === LILAC ? VIOLET : AMBER)
  // Green hangs in where the light does.
  for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI + 0.1 * sin(i * 7), r = sr - 0.35, x = sx - o[0] + r * sin(a), z = sz - o[1] + r * cos(a); creeper(k, x, 13.4 + 0.6 * sin(i * 3), z, 2.4 + 2.6 * (0.5 + 0.5 * sin(i * 5)), a * 180 / PI + 180, i % 3 ? 'leaf 5c9a45' : 'leaf 7fb04a', i, 1.7) }
  worms(k, o, 120, 9, ['ffd0f0', 'd8c0ff', 'b8f4ff'], 7)
  board(k, 6.6, F(6.6, 11), 11, 150, 'SHROOMWOOD\ngolden ones throw. hats off', { w: 1.8, h: 0.56 }); guide(k, o, -1, 13, [['UP AND OUT', 248, 351], ['OLD MINE', 206, 352], ['THE TANGLE', 188, 322]]); glow(k, -1, 2.4, 13, 6)
  k.dog(0.6, 7.6, 160, { name: 'Enoki', look: look('pink', { hair: 'curls', hairColour: 'plum', hat: 'straw', eyes: 'happy', bottom: 'skirt', bottomColour: 'leaf' }), doing: { wave: 1 }, lines: ['Do you see the hole up there? A cow fell in once. She landed on a golden one and was home before supper.', 'Jump on the small golden ones. Then the taller one. Then do not look down.', 'The water under the hole is deep enough. Ask me how I know.'] }, F(0.6, 7.6))
  k.ware('Fishing rod', -12.6, F(-12.6, 5.2) + 0.04, 5.2, { tip: 90, turn: 250, hue: 'e07a3a' })
  k.dog(-11.5, 4.9, 60, { name: 'Morel', look: look('choco', { hat: 'straw', neck: 'scarf', neckColour: 'leaf', top: 'vest', topColour: 'bark' }), doing: { sit: 0 }, lines: ['Shhh. They glow brighter when it is quiet.', 'I came for one mushroom. That was four years ago.', 'Do not eat the blue ones. I did, and I could smell music for a week.'] }, F(-11.5, 4.9)); k.ware(CORN, -13.6, F(-13.6, 3.6) + 0.02, 3.6)
}

// ---- The Glimmer --------------------------------------------------------------------------------
const VIO = ['7a4af0', 'e0c8ff'], CYAN = ['2fb8e8', 'd0fbff'], RED = ['e84fb0', 'ffd4f0']
function glimmer(k) {
  const o = CRYSTAL, F = floorOf(o), W = wallOf(o)
  teeth(k, o, 51, '58889a', '9cc8d8', { hang: 34, stand: 0, rocks: 14, long: 2.4 })
  for (const [x, z, s, c, t, n] of [[8, -5, 4.6, VIO, VIOLET, 1], [-3, 8, 3.6, CYAN, TEAL, 2], [12.5, 3, 3, RED, ROSE, 3], [-11, 5, 2.4, VIO, VIOLET, 4], [2, -9.6, 2.6, CYAN, TEAL, 5], [6, 9, 2.2, RED, ROSE, 6], [-9.6, -3.6, 1.2, CYAN, TEAL, 7], [14.6, -2.6, 2, CYAN, TEAL, 8]]) if (W(x, z) > 0.6) { crystals(k, x, F(x, z), z, s, c, n, 9); glow(k, x + (s * 0.5 + 0.4) * sin(n + 3), F(x, z) + 1.4, z + (s * 0.5 + 0.4) * cos(n + 3), 5 + s * 2.2, t) }
  // They grow out of the walls too.
  const roll = dice(77)
  for (const [x, z, f, c] of spots(o, 26, roll, { from: 0.2, to: 0.9, clear: 0.4 })) { const [a, b] = [VIO, CYAN, RED][roll() * 3 | 0]; crystals(k, x, f, z, 0.35 + 0.7 * roll(), [a, b], roll() * 9, 4) }
  board(k, -12.4, F(-12.4, -1.4), -1.4, 60, 'THE GLIMMER\nlook, do not lick', { w: 1.4 })
  k.dog(-1.6, 1.4, 300, { name: 'Facet', look: look('blue', { eyes: 'starry', glasses: 'round', hair: 'quiff', hairColour: 'plum' }), doing: { sit: 0, loop: 'look' }, lines: ['Shh. If you are very quiet they hum. It is mostly my stomach.', 'I came to count them. I am at seven. I keep starting again.', 'You crawled all this way? So did I. In spring.'] }, F(-1.6, 1.4))
}

// ---- He was a good boy -----------------------------------------------------------------------------
function bones(k) {
  const o = BONES, F = floorOf(o), B = 'e8dcc0', y = 0.1
  teeth(k, o, 61, '948a78', 'c4b89c', { hang: 34, stand: 10, rocks: 12, long: 2.4 })
  k.within(0.5, y, 1, 0, k => {
    // Lying on his side of the hall, nose to the east. The back goes up and comes down again.
    const back = t => [-9.5 + 14 * t, 0.5 + 3.4 * sin(PI * min(1, 0.12 + t * 0.95)), 0.6 * sin(t * 5)]
    for (let i = 0; i <= 22; i++) { const [a, b, c] = back(i / 22), r = 0.3 + 0.16 * sin(i / 22 * PI); k.ball(a, b, c, r, B, { sides: 9 }).box(a, b + r * 0.6, c, 0.16, 0.5, 0.12, B, { bevel: 0.04, roll: 14 }) }
    for (let i = 5; i < 18; i++) { const [a, b, c] = back(i / 22), w = 1.1 + 1.5 * sin((i - 4) / 14 * PI); for (const s of [-1, 1]) { let p = [a, b, c]; for (let n = 1; n <= 7; n++) { const t = n / 7, q = [a + 0.5 * t, b * (1 - t ** 1.7) + 0.05, c + s * w * sin(min(1, t * 1.15) * 2.2)]; k.bar(p, q, 0.13 - 0.05 * t, B, 7); p = q } } }
    // The tail: even now it looks as if it wagged.
    for (let i = 0; i < 9; i++) k.ball(-9.8 - 0.55 * i, 0.55 + 0.1 * i + 0.025 * i * i, 0.7 * sin(i * 0.5), 0.25 - 0.02 * i, B, { sides: 8 })
    for (const [x, z, t] of [[-7, 3, 20], [-7.4, -2.8, -30], [2.6, 3.2, -14], [2.2, -3.2, 24]]) k.within(x, 0.28, z, t, k => { bone(k, 0, 0, 0, 2.5, B); bone(k, 1.9, 0.02, 0.9, 1.9, B, 50); for (let i = 0; i < 4; i++) k.ball(2.9 + 0.12 * i, -0.02, 1.4 + 0.3 * i, 0.2, B, { sides: 7 }) })
    k.within(7.6, 1.7, 0.4, 90, k => {
      k.ball(0, 0.35, 0, 1.7, B, { sides: 18, tall: 0.86 }).box(0, -0.9, 2.1, 1.7, 1.1, 2.6, B, { bevel: 0.42 }).ball(0, 0.02, 3.3, 0.36, '4a3f44', { sides: 10 })
      for (const s of [-1, 1]) { k.ball(s * 0.82, 0.5, 1.16, 0.56, '3a3038', { sides: 12 }); for (let i = 0; i < 4; i++) k.lathe(s * (0.72 - 0.05 * i), -0.9, 1.2 + 0.62 * i, [[0, -0.42 - (i === 3 ? 0.35 : 0)], [0.17, 0], [0, 0.02]], 'f6f0e0', { sides: 6 }) }
      k.box(0, -1.75, 1.9, 1.5, 0.3, 2.9, B, { bevel: 0.14, tip: 7 }); k.solid(-1.3, -1.3, 1.3, 1.3, -2, 1.7).solid(-0.8, 1.2, 0.8, 3.4, -2, 0.15)
    })
    // His name, on a tag as large as a cart wheel.
    k.lathe(5, 0.95, 2.9, [[0, -0.05], [0.95, -0.05], [0.95, 0.05], [0, 0.05]], GOLD, { sides: 24, tip: 78 }); k.within(5, 0.95, 2.9, 0, k => k.sign(0, 0, 0.075, 1.3, 0.7, 'TINY', { as: 'burnt', font: 'cave', paper: '#e2b24a', ink: '#6a4420' }), { tip: -12 })
    for (const [a, b] of [[-6, 0], [-3, 0.4], [0, 0.4], [2.4, 0]]) k.solid(a - 1.2, b - 0.35, a + 1.2, b + 0.35, a < -5 || a > 2 ? 0 : 2.6, 4)
  })
  board(k, -4.6, F(-4.6, -8.6), -8.6, 170, 'GOOD BOY, about 40 tons.\nHe found it first.', { w: 2, h: 0.6 }); patch(k, o, 11, 7.6, 6, 0.45, [GOLDEN], 4, 9, AMBER); patch(k, o, -14, 5, 5, 0.4, [BLUE], 7, 8); lamppost(k, -7.4, F(-7.4, -8), -8, { h: 1.9, reach: 9 })
  worms(k, o, 40, 12, ['ffe9a0', 'fff3dc'], 6)
}

// ---- Temple of the Ball -------------------------------------------------------------------------
function temple(k) {
  const o = TEMPLE, F = floorOf(o), S = 'blocks b8a878 1.3 .7', T = 'c8b888'
  teeth(k, o, 71, '8c8464', 'b4ac84', { hang: 24, stand: 0, rocks: 10, long: 2 })
  for (const x of [-8, -3, 2, 7]) for (const z of [-5, 5]) { const y = F(x, z), whole = !(x === 2 && z === 5); column(k, x, y - 0.2, z, whole ? 6.4 : 1.7, 0.48, T, T); k.solid(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y - 0.3, y + (whole ? 6.4 : 1.7)) }
  for (const z of [-5, 5]) k.box(z < 0 ? -0.5 : -5.5, F(-4, z) + 6.2, z, z < 0 ? 16.4 : 6.4, 0.7, 1.1, S)
  k.within(3.4, F(3.4, 6.6), 6.6, 30, k => { k.lathe(0, 0.4, 0, [[0, -1.6], [0.46, -1.6], [0.46, 1.6], [0, 1.6]], T, { sides: 14, tip: 90 }) }); k.solid(2.4, 5.6, 4.4, 7.8, -0.5, 0.8)
  // Three steps, and on them what everybody is after.
  for (let i = 0; i < 3; i++) k.box(-11.4 - i * 0.3, -0.4, 0, 6 - i * 1.4, 0.7 + i * 0.3, 7 - i * 1.6, S, { bevel: 0.05, solid: true })
  k.lathe(-12, 0.9, 0, [[0.9, 0], [0.7, 0.2], [0.5, 1.0], [0.8, 1.2], [0.8, 1.35], [0, 1.35]], T, { sides: 10 }).solid(-12.6, -0.6, -11.4, 0.6, 0.9, 2.25)
  k.ball(-12, 3.0, 0, 0.8, 'glow ffc84a', { sides: 22 }); for (const t of [0, 90]) k.within(-12, 3.0, 0, t, k => k.lathe(0, 0, 0, [[0.80, -0.05], [0.83, 0], [0.80, 0.05]], 'c8743a', { sides: 26, tip: 90 })); glow(k, -10.6, 3.2, 0, 13, [1, 0.8, 0.36])
  for (const s of [-1, 1]) {
    k.within(-7.4, F(-7.4, s * 2.4), s * 2.4, 0, k => watcher(k, 0, 0, 90, 0.62, 'blocks b8a878 1.3 .7', 'b8a878', T, 'd0c090'))
    const x = 9.6, z = s * 3.2 - 1, y = F(x, z); k.lathe(x, y, z, [[0.4, 0], [0.14, 0.2], [0.12, 0.9], [0.5, 1.15], [0.52, 1.3], [0.4, 1.25], [0, 1.2]], 'metal 9a7a4a', { sides: 12 }).solid(x - 0.35, z - 0.35, x + 0.35, z + 0.35, y, y + 1.25)
    flames(k, x, y + 1.2, z, 1.1); glow(k, x - 0.8, y + 1.8, z, 11, FIRE)
  }
  k.within(-15.4, 4.2, 0, 90, k => k.sign(0, 0, 0, 4.4, 0.8, 'way', { draw: 'glyphs' })); for (const [x, z, s] of [[-9.6, 8, 1.3], [-10.4, 7.4, 0.9], [-8.6, -8, 1.2], [5, -8.4, 1]]) jar(k, x, F(x, z), z, s, s > 1 ? 'c8794a' : '4f7f96')
  board(k, 6.4, F(6.4, 7.6), 7.6, 200, 'THROW IT ONCE,\nit comes back. always.', { w: 1.6 }); k.ware('Ball', -10.2, 1.5, 1.6, { hue: 'd9483f' }).ware('Ball', -10.2, 1.5, -1.6, { hue: '3f7fbf' })
}
function hoard(k) {
  const o = HOARD, F = floorOf(o)
  for (const [x, z, t] of [[-3.6, -3, 30], [0.4, -4.6, 0], [-5, 0.8, 80]]) chest(k, x, F(x, z), z, t)
  for (const [x, z, r] of [[-1.6, -2.6, 1], [-3.4, -0.8, 0.8], [2.6, -3.4, 0.7], [-2.4, 2.8, 0.7], [-3, -4.4, 0.8]]) heap(k, x, F(x, z), z, r, x)
  jar(k, 3.8, F(3.8, -2), -2, 1.4); jar(k, -4.6, F(-4.6, 2.6), 2.6, 1.2, '4f7f96'); k.ware('Trophy', 1.8, F(1.8, -1.4), -1.4).ware('Teddy', 0.4, F(0.4, -3.6) + 0.02, -3.6); bone(k, -1.6, F(-1.6, -2.6) + 1, -2.6, 0.9, GOLD, 20, 10)
  board(k, 1.4, F(1.4, -0.2) - 0.1, -0.4, 20, 'So. You looked\nbehind the barrels.', { w: 1.5 }); glow(k, -1.6, 2.2, -1.6, 11, [1, 0.78, 0.36]); k.ball(-1.6, 3.4, -1.6, 0.13, 'glow ffd890', { sides: 8 }).bar([-1.6, 3.5, -1.6], [-1.6, 6.4, -1.6], 0.012, '3b3640', 4)
}
function nook(k) {
  const o = NOOK, F = floorOf(o); chest(k, -1.6, F(-1.6, -1), -1, 40); k.ware('Candle', 0.4, F(0.4, -2), -2).ware('Letter', 0.8, F(0.8, -1.2), -1.2).ware('Teddy', -0.4, F(-0.4, -2.2), -2.2); glow(k, 0.4, 0.6, -1.6, 6)
  board(k, 1.6, F(1.6, -2.6), -2.6, -20, 'I got lost here in spring.\nIt is nice. Please knock.', { w: 1.7 }); patch(k, o, -2.6, 1.2, 4, 0.3, [PINK], 3, 5, ROSE)
}

// ---- The mouths: up there it is day, and everybody forgets to take a light -------------------------
function entrance([x, z, u, w, side, off = -side, back = 0], name, about) {   // the box of lighters: so far to the other side, and so far back
  const s = [-w, u], turn = atan2(-u, -w) * 180 / PI
  return k => {
    const [a, b] = [x + s[0] * side, z + s[1] * side], [c, d] = [x + s[0] * off - u * back, z + s[1] * off - w * back], y = ground(a, b), q = ground(c, d)
    k.within(a, y, b, turn, k => {
      for (const p of [-1.4, 1.4]) k.bar([p, -0.6, 0], [p, 2.5, 0], 0.09, 'grain 6b4229').ball(p, 2.55, 0, 0.13, 'c99a5c', { sides: 8 })
      k.box(0, 1.15, 0.06, 3.1, 1.2, 0.07, 'planks 9a6a40').sign(0, 1.75, 0.1, 2.96, 1.06, `${name}\n${about}`, { as: 'burnt', font: 'cave', paper: '#9a6a40', ink: '#fff0c8' })
      k.lathe(0, 2.5, 0.1, [[0, -0.12], [0.13, -0.1], [0.16, 0.12], [0.05, 0.22], [0, 0.22]], 'glow ffdf98', { sides: 8 }).bar([-1.4, 2.45, 0], [1.4, 2.45, 0], 0.05, 'grain 6b4229'); k.solid(-1.4, -0.12, 1.4, 0.14, -0.5, 2.4)
    })
    k.box(c, q - 0.2, d, 1.1, 0.7, 0.7, 'planks 8a5a34', { bevel: 0.03, solid: true }).sign(c, q + 0.28, d + 0.36, 0.9, 0.3, 'TAKE ONE', { paper: '#fff3dc', ink: '#a8384a' }).ware(LIGHTER, c - 0.3, q + 0.52, d).ware(LIGHTER, c, q + 0.52, d).ware(LIGHTER, c + 0.3, q + 0.52, d)
  }
}
const GATES = [
  ['road down', [20, 374, -1, 0, 8.6], 'UNDERPAW', 'the town below. bring a light'],
  ['runway down', [121, 558, -0.763, -0.646, 13.6, 8.5, 11], 'THE BIG ECHO', 'planes: wings level, hat off'],
  ['steps down', [260, 406, -0.18, -0.984, 6.6], 'SHROOMWOOD', 'dark first, then pretty']
]
export const HALLS = [
  ...[['big echo', HOLLOW, hollow], ['old mine', MINE, mine], ['shroomwood', GROVE, grove], ['bones', BONES, bones], ['temple of the ball', TEMPLE, temple], ['glimmer', CRYSTAL, glimmer], ['hoard', HOARD, hoard], ['vein', VEIN, vein], ['nook', NOOK, nook]]
    .map(([name, o, build]) => ({ name, site: [o[0], o[1], o[2], o[4]], wide: name === 'old mine' ? 60 : o[2], build })),
  ...GATES.map(([name, o, title, about]) => ({ name, site: [0, 0, 0, 0], middle: [o[0], o[1]], wide: 15, open: true, build: entrance(o, title, about) }))
]
