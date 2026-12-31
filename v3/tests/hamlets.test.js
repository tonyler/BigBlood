import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { SITES, way } from '../src/world/lands.js'
import { ground } from '../src/world/terrain.js'
import { Blocks, topAt } from '../src/world/blocks.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'

const town = village(), spots = new Spots(town), walls = new Float32Array(0), { sin, cos, PI, hypot, max, atan2 } = Math
walls.blocks = new Blocks(town.solids)
const [, , , , , WOODS, SEA, ALPS, REEDS, FARM] = SITES, HAMLETS = { woods: WOODS, sea: SEA, alps: ALPS, reeds: REEDS, farm: FARM }
const put = (x, z, foot = ground(x, z)) => { const w = new Walker(walls); w.helps = true; w.x = x; w.z = z; w.foot = foot; return w }
const spot = w => `${w.x.toFixed(1)} ${w.z.toFixed(1)}, ${w.foot.toFixed(2)} high`
// In a hamlet's own square: from its middle and its height.
const at = ([a, b], points) => points.map(([x, z]) => [a + x, b + z])
function go(w, points, seconds = 40) {
  for (const [x, z] of points) {
    let n = 0
    for (; n < seconds * 60; n++) {
      const dx = x - w.x, dz = z - w.z
      if (hypot(dx, dz) < 0.3 && w.grounded) break
      w.yaw = atan2(dx, -dz); w.update(1 / 60, 0, 1)
    }
    if (n >= seconds * 60) return `stuck at ${spot(w)}, on the way to ${x} ${z}`
  }
  return ''
}
// The highest thing underfoot there, not much above the walker.
const under = (x, z, foot) => max(ground(x, z), ...town.solids.filter(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]).map(b => topAt(b, x, z)).filter(y => y < foot + 1.2))
// Runs to a place and jumps where the floor ends or a step comes; done once it stands there, or is thrown up there.
function hop(w, x, z, seconds = 14) {
  let from = w.rise
  for (let n = 0; n < seconds * 60; n++) {
    const dx = x - w.x, dz = z - w.z, far = hypot(dx, dz)
    if (w.rise - from > 4.7 && far < 1.7 || far < 0.45 && w.grounded) return ''
    from = w.rise
    w.yaw = atan2(dx, -dz)
    if (w.grounded) { const s = under(w.x + dx / far * 0.42, w.z + dz / far * 0.42, w.foot) - w.foot; w.jump = s < -0.5 || s > 0.3 }
    const speed = hypot(w.go[0], w.go[1]) * 60
    w.sprint = far > 1.6 ? 1 : 0
    w.update(1 / 60, 0, !w.grounded && far < 0.25 + speed * 0.12 ? -0.4 : 1)
    w.jump = false
  }
  return `stuck at ${spot(w)}, on the way to ${x} ${z}`
}
function climb(w, v) {
  w.yaw = atan2(v.at[0] - w.x, w.z - v.at[1])
  const near = spots.look(w); assert.equal(near?.word, 'Climb'); spots.grab(w, near.vine)
  for (let n = 0; n < 60 * 14 && w.climb; n++) w.update(1 / 60, 0, 1)
  assert.equal(w.climb, null); w.update(1 / 60, 0, 0)
}
const vine = (site, x, z) => spots.vines.find(v => hypot(v.at[0] - site[0] - x, v.at[1] - site[1] - z) < 0.3)

// Every house: its front's middle, how it is turned, how high its floor lies, where its door is.
const under0 = (site, x, z) => ground(site[0] + x, site[1] + z) - site[3]
const HOUSES = [
  [WOODS, 8, -9, 0, 0.16, -1.2], [WOODS, -8.4, 2, 90, 0.16, 1.1], [WOODS, 9, 11, 180, 0.16, 0], [WOODS, 17.6, 2.4, -90, 0.12, 0, 0.55], [WOODS, -12, 16.4, 180, 6.12, -0.9],
  [SEA, 32, 1.2, 0, 1, 1.2], [SEA, 41.5, 1.2, 0, 1, -1.2], [SEA, 37, 6.8, 180, 1, 0], [SEA, 11, -9, 90, under0(SEA, 11, -9) + 0.14, 0], [SEA, 14, 12, 180, under0(SEA, 14, 12) + 0.14, 0],
  [ALPS, -11, -9, 0, 0.12, 0], [ALPS, 8.5, -10, 0, 0.12, -1.4], [ALPS, 14.5, 3, -90, 0.12, 1.2], [ALPS, -15, 5, 90, 0.12, 0], [ALPS, 4, 13.4, 180, 0.36, 0],
  [REEDS, -14.2, -4, 90, 2, -0.6], [REEDS, 14.2, -5.1, -90, 2, 0.8], [REEDS, -9.2, -15.4, 0, 2, 1.2],
  [FARM, 8, -2, -90, 0.14, 0], [FARM, -7, -12, 0, 0.42, 0]
]
for (const [name, site] of Object.entries(HAMLETS)) test(`every house of ${name} can be entered and left, and has its furniture`, () => {
  for (const [, x, z, turn, y, door, deep = 1.1] of HOUSES.filter(h => h[0] === site)) {
    const c = cos(turn * PI / 180), s = sin(turn * PI / 180), place = (u, v) => [site[0] + x + u * c + v * s, site[1] + z - u * s + v * c]
    const w = put(...place(door, 1.5), under(...place(door, 1.5), site[3] + y))
    assert.equal(go(w, [place(door, -deep)], 8), '')
    assert.ok(Math.abs(w.foot - site[3] - y) < 0.03, `${w.foot - site[3]} in the house at ${x} ${z}`)
    // From the sides and the back one bumps into a wall.
    for (const u of [-1, 1]) { const v = put(w.x, w.z, w.foot); for (let n = 0; n < 420; n++) { v.yaw = atan2(u * c, u * s); v.update(1 / 60, 0, 1) } assert.ok(hypot(v.x - w.x, v.z - w.z) < 7.2, `out through a wall at ${x} ${z}`) }
    assert.equal(go(w, [place(door, 1.5)], 8), '')
  }
})

test('two dogs in each hamlet, on their feet and brief', () => {
  for (const [a, b, , high] of Object.values(HAMLETS)) {
    const here = town.folk.filter(f => hypot(f.at[0] - a, f.at[2] - b) < 65 && f.name && f.at[1] > high - 20)
    assert.equal(here.length, 2)
    for (const f of here) { for (const l of f.lines) assert.ok(l.length < 120, l); assert.ok(Math.abs(under(f.at[0], f.at[2], f.at[1]) - f.at[1]) < 0.35, `${f.name} floats: ${f.at[1] - high} over ${under(f.at[0], f.at[2], f.at[1]) - high}`) }
  }
})

test('a way leads into every hamlet, gently', () => {
  for (const [name, points] of Object.entries({
    woods: [[330, 108], [342, 40], [342, -40], [326, -130], [296, -210], [280, -290], [284, -350], [304, -420], [330, -490], [372, -570], [404, -650], [396, -712], [357, -711], [342, -698]],
    sea: [[342, -40], [400, -62], [470, -72], [530, -74], [600, -76], [680, -86], [780, -104], [880, -108], [980, -84], [1060, -80], [1082, -94], [1089, -126]],
    alps: [[-445, 60], [-400, 20], [-350, -60], [-306, -150], [-276, -230], [-270, -300], [-280, -350], [-304, -410], [-340, -480], [-384, -560], [-424, -640], [-400, -678], [-352, -687]],
    reeds: [[-470, 24], [-540, 60], [-604, 112], [-700, 175], [-760, 165], [-860, 150], [-900, 153]],
    farm: [[17, 340], [44, 440], [74, 441], [110, 447], [146, 464], [168, 482], [169, 484], [184, 480], [203, 480]]
  })) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1], [c, d] = points[i], n = Math.ceil(hypot(c - a, d - b) / 2); let last = ground(a, b)
      for (let k = 1; k <= n; k++) { const x = a + (c - a) * k / n, z = b + (d - b) * k / n, y = ground(x, z); assert.ok(way(x, z)[0] < 0.5, `off the way at ${x} ${z}`); assert.ok(y > 0.4, `wet at ${x} ${z}`); assert.ok(Math.abs(y - last) < 1.1, `steep at ${x} ${z}: ${y - last}`); last = y }
    }
    // The last stretch on foot, past whatever stands there.
    const [p, q] = points.slice(-2), t = 14 / hypot(q[0] - p[0], q[1] - p[1]), w = put(q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t)
    assert.equal(go(w, [q], 20), '', name)
  }
})

test('the woods: up the logs into the maple, by rope too, and down by the yellow board', () => {
  const [a, b, , high] = WOODS, stair = Array.from({ length: 19 }, (_, i) => { const t = (18 - i) / 18; return [-12 + 3.8 + 0.42 + t * 11.4, 14.4 + 4.2 + 2.3 * sin(PI * t)] })
  const w = put(a + 4.6, b + 18.4)
  assert.equal(go(w, at(WOODS, [...stair, [-9.5, 18.4]])), ''); assert.ok(Math.abs(w.foot - high - 6) < 0.05, spot(w))
  const v = vine(WOODS, -14.7, 11.68), u = put(v.at[0], v.at[1] - 0.9); climb(u, v); assert.ok(Math.abs(u.foot - high - 6) < 0.05, spot(u))
  assert.equal(go(u, at(WOODS, [[-9.6, 13.4], [-9, 14.25], [-5.9, 14.25]])), ''); assert.equal(hop(u, ...at(WOODS, [[-4, 14]])[0]), ''); assert.ok(u.rise > 5)
})
test('the woods: over the roofs', () => {
  const [a, b, , high] = WOODS, w = put(a + 15.6, b - 8.8)
  for (const p of [[13, -8.8], [11.4, -8.9], [9.5, -11.5], [5.2, -11.7], [2.7, -11.6], [-0.4, -12.9], [-3.9, -14.6], [-8, -15.2], [-9, -13]]) { assert.equal(hop(w, a + p[0], b + p[1]), ''); if (p[0] < 9) assert.ok(w.foot > high + 2.4, spot(w)) }
})
test('the sea: down the pier, off the end and up again, and into the lighthouse', () => {
  const [a, b] = SEA, w = put(a + 20, b + 4)
  assert.equal(go(w, at(SEA, [[27, 4], [54, 4], [61, 4], [89, 4], [95, 4]])), ''); assert.ok(!w.swimming)
  const u = put(a + 101, b + 4, -0.6); assert.equal(go(u, at(SEA, [[95, 4]]), 30), ''); assert.ok(u.foot > 0.8, spot(u))
  const v = spots.vines.find(v => hypot(v.at[0] - a - 50, v.at[1] - b + 14) < 4); assert.ok(v)
  const [ox, oz] = v.out, k = put(v.at[0] + ox * 0.9, v.at[1] + oz * 0.9, under(v.at[0] + ox * 0.9, v.at[1] + oz * 0.9, v.floor + 0.2)); climb(k, v); assert.ok(k.foot > SEA[3] + 6, spot(k))
})
test('the sea: crates, three roofs', () => {
  const [a, b, , high] = SEA, w = put(a + 27.3, b + 3.2, high + 0.9)
  for (const p of [[27.3, 1], [27.45, -0.3], [30.5, -1.2], [34.6, -1.4], [39.5, -1.2]]) assert.equal(hop(w, a + p[0], b + p[1]), '')
  assert.ok(w.foot > high + 3, spot(w))
})
test('the mountains: up to the bell, and all the way round without touching the snow', () => {
  const [a, b, , high] = ALPS, v = vine(ALPS, -1.5, -11.93), u = put(v.at[0], v.at[1] + 0.9)
  climb(u, v); assert.ok(Math.abs(u.foot - high - 6) < 0.05, spot(u))
  const w = put(a - 16.2, b - 8.8); let low = 99
  for (const p of [[-16.2, -10.6], [-16.15, -12.1], [-13.6, -12.5], [-11, -13.3], [-5, -13.3], [-1.5, -12.9], [-0.7, -13.4], [2, -14], [8.4, -14], [11.8, -10.4], [15.2, -5.6], [14.9, 1], [14.6, 5.6], [13.2, 8.6], [10.9, 10.6], [8.7, 13], [6, 14.4], [2, 14.4], [-0.9, 13.6], [-6, 13.2], [-10.6, 12.6], [-15.6, 6.8], [-16.4, 2.6], [-16.4, -3.2], [-13.6, -10.4]]) {
    assert.equal(hop(w, a + p[0], b + p[1]), ''); if (p[1] !== -10.6) low = Math.min(low, w.foot - high)
  }
  assert.ok(low > 0.6, `${low}`)
})
test('the river: up the stairs, over the bridges to every house, down to the raft', () => {
  const [a, b, , high] = REEDS, w = put(a, b + 9)
  assert.equal(go(w, at(REEDS, [[0, 3], [0, -0.4], [-4.8, -3], [-13, -3], [-4.8, -3], [-5, -8], [-5, -14.4], [-4.8, -16.6], [2, -16.6], [4, -15], [4, -8], [4.6, -4], [13, -4], [4.6, -4], [4, -8.4], [4, -14.6], [2.4, -17.9], [3.2, -20.6], [4, -21.8], [4, -36], [4, -41], [11.4, -41], [14, -40.6]])), '')
  assert.ok(Math.abs(w.foot - high + 1.69) < 0.06, spot(w)); assert.ok(!w.swimming)
  // Out of the water: over the raft, whose floor lies low.
  const u = put(a + 14.1, b - 47.5, -0.6); assert.equal(go(u, at(REEDS, [[14.1, -42.6]]), 20), ''); assert.ok(u.foot > 0.1, spot(u))
})
test('the river: drum, roof, drum, roof, and over the leaves to the frog', () => {
  const [a, b, , high] = REEDS, w = put(a - 13, b - 6, high + 1.9); let low = 99
  for (const p of [[-13, -7.7], [-15, -5.4], [-14.4, -4], [-6, -4], [6, -4], [14.4, -4.6], [14.6, -7.6], [12.6, -12], [8.4, -15], [5.5, -18.6], [1.6, -18.6], [-1.9, -19.6], [-7, -18], [-9.2, -16.4], [-11.6, -15], [-13.6, -11], [-15.4, -5.4]]) { assert.equal(hop(w, a + p[0], b + p[1]), ''); low = Math.min(low, w.foot - high) }
  assert.ok(low > 2.3, `${low}`)
  const u = put(a + 5.4, b - 42, high - 1.5)
  for (const p of [[5.4, -46.4], [4.2, -49.8], [6.4, -53.2], [5, -56.6], [7.2, -60], [8, -63], [9, -67.3]]) { assert.equal(hop(u, a + p[0], b + p[1]), ''); assert.ok(!u.swimming, spot(u)) }
})
test('the farm: up the bales into the loft, out of the hatch, and the hay throws one back up', () => {
  const [a, b, , high] = FARM, w = put(a + 5, b - 2)
  assert.equal(go(w, at(FARM, [[9, -2], [15, -3.6]])), '')
  for (const p of [[15.75, -5.75], [14.8, -5.75], [13.85, -5.75], [12.4, -5.6]]) assert.equal(hop(w, a + p[0], b + p[1]), '')
  assert.ok(Math.abs(w.foot - high - 2.89) < 0.05, spot(w))
  assert.equal(go(w, at(FARM, [[10, -4.2], [9.4, -2]])), ''); assert.equal(hop(w, a + 4.2, b - 4.4), ''); assert.ok(w.rise > 5, spot(w))
})
test('the farm: up the rope, over the barn, and from hay to hay to the wind pump', () => {
  const [a, b, , high] = FARM, v = vine(FARM, 12.6, 9.59), u = put(v.at[0], v.at[1] + 0.9); climb(u, v); assert.ok(Math.abs(u.foot - high - 6.1) < 0.05, spot(u))
  assert.equal(go(u, at(FARM, [[10.1, 8.9], [10.1, 4.2], [12.6, 4], [12.6, -1.4], [12.6, -2], [7.8, -2]])), ''); assert.ok(u.foot > high + 6.2, spot(u))
  for (const p of [[3.4, -5.4], [0.4, -10.4], [-3.6, -13], [-11, -15], [-14.2, -14.6], [-18.3, -13.6]]) { assert.equal(hop(u, a + p[0], b + p[1]), '', spot(u)); }
  assert.ok(Math.abs(u.foot - high - 4.1) < 0.05, spot(u))
})
