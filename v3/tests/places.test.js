import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { CLAWS, ISLANDS, ISLE, SPOTS, SUMMIT } from '../src/world/lands.js'
import { PLACES as FIRST } from '../src/world/places.js'
import { BOTTLE, CHESS, CHEWED, FENCE, ISLES, POINT, RAIL, REPLY, ROOM, SKYEYE, SMELLS, WASH } from '../src/world/isles.js'
import { BOWS, CONTEST, COURT, FIELD, HOWL, KITE, LIFT, PADDLE, PIPES, QUEUE, ROPES, SOULS, SPRINGS, STALKS, WAITING, WEATHER, bow, pipe, stalk, wait } from '../src/world/souls.js'
import { ruins } from '../src/world/ruins.js'
import { HORN } from '../src/world/horn.js'
import { ground } from '../src/world/terrain.js'
import { plot } from '../src/world/flora.js'
import { TILE } from '../src/world/terrain.js'
import { Blocks, topAt } from '../src/world/blocks.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'

const PLACES = [...FIRST, HORN[0], ...ISLES, ...SOULS]
const town = village(), spots = new Spots(town), walls = new Float32Array(0), { hypot, max, atan2, abs, sin, cos, PI } = Math
walls.blocks = new Blocks(town.solids)
const [GIANT, BUS, STONES, PICNIC, CINEMA, CASTLE, CRUMBS, MARSH] = SPOTS, END = ISLANDS[8], TOP = [SUMMIT[0], SUMMIT[1], 9, SUMMIT[2]]
const spot = w => `${w.x.toFixed(1)} ${w.z.toFixed(1)}, ${w.foot.toFixed(2)} high`
const at = ([a, b], points) => points.map(([x, z]) => [a + x, b + z])
const put = (x, z, foot = ground(x, z)) => { const w = new Walker(walls); w.helps = true; w.x = x; w.z = z; w.foot = foot; return w }
const start = (site, x, z) => put(site[0] + x, site[1] + z)
const hops = (w, site, points) => { for (const [x, z] of points) { const s = hop(w, site[0] + x, site[1] + z); if (s) return `${s} (${x} ${z})` } return '' }
// How high it is thrown when it comes down there.
const thrown = (w, seconds = 3) => { let top = w.foot; for (let n = 0; n < seconds * 60; n++) { w.update(1 / 60, 0, 0); top = max(top, w.foot) } return top }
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
function climb(w, v, seconds = 14) {
  w.yaw = atan2(v.at[0] - w.x, w.z - v.at[1])
  const near = spots.look(w); assert.equal(near?.word, 'Climb'); spots.grab(w, near.vine)
  for (let n = 0; n < 60 * seconds && w.climb; n++) w.update(1 / 60, 0, 1)
  assert.equal(w.climb, null); w.update(1 / 60, 0, 0)
}
const vine = (site, x, z) => spots.vines.find(v => hypot(v.at[0] - site[0] - x, v.at[1] - site[1] - z) < 0.3)

test('every place stands on level ground, on dry land, and no tree grows through it', () => {
  assert.equal(PLACES.length, 37)
  for (const { name, site: [x, z, r, high] } of PLACES) {
    for (let a = 0; a < 12; a++) for (const d of name === 'top of the top' ? [0, 0.5] : [0, 0.5, 0.9]) { const h = ground(x + r * d * sin(a * PI / 6), z + r * d * cos(a * PI / 6)); assert.ok(abs(h - high) < 0.15, `${name}: ${h} instead of ${high}`) }
    const grown = []; for (let i = Math.floor((x - r) / TILE); i <= (x + r) / TILE; i++) for (let j = Math.floor((z - r) / TILE); j <= (z + r) / TILE; j++) plot(i, j, grown)
    assert.deepEqual(grown.filter(t => hypot(t[1] - x, t[3] - z) < r * 0.6).map(t => t[1]), [], name)
  }
})
test('in every place somebody has something to say, and something lies about', () => {
  for (const { name, site: [x, z, r] } of PLACES) {
    const near = ([a, b]) => hypot(a - x, b - z) < r + 6
    const folk = town.folk.filter(f => near([f.at[0], f.at.at(-1)]) || near([f.at[0], f.at[1]]))
    assert.ok((folk.length > 0 || /light [234]/.test(name)) && folk.length < 4 && folk.every(f => f.lines.length > 1), `${name}: ${folk.length}`)
    assert.ok(town.wares.filter(([, a, , b]) => near([a, b])).length > 2, name)
  }
})
test('one climbs the sleeping giant, walks along its back, and its nose throws one up', () => {
  const w = start(GIANT, -7.6, -6)
  assert.equal(hops(w, GIANT, [[-5.3, -4.6], [-5.45, -2.9], [-5.3, -1.2], [-4.95, 0.4], [-4.2, 2], [0, 1.6], [0, 3.4], [0, 9.4]]), '')
  assert.ok(w.foot > GIANT[3] + 5, spot(w)); hop(w, GIANT[0], GIANT[1] + 13.8, 4)
  assert.ok(thrown(w) > GIANT[3] + 7, spot(w))
})
test('one gets into the bus and out again, and up the rope to seat 12', () => {
  const w = start(BUS, 3.1, 3); assert.equal(hops(w, BUS, [[3.1, 0.4], [0.9, 0.3], [3.1, 0.4], [3.1, 3]]), '')
  const v = vine(BUS, -1.6, 2.13); assert.ok(v); const c = start(BUS, -1.6, 2.7); climb(c, v); assert.ok(abs(c.foot - BUS[3] - 6.42) < 0.1, spot(c))
})
test('stone by stone one comes to the highest, and from there onto the ball', () => {
  const w = start(STONES, 6.1 * sin(0.3), 9), a = i => i * 2 * PI / 11 + 0.3
  assert.equal(hops(w, STONES, Array.from({ length: 10 }, (_, i) => [6.1 * sin(a(i)), 6.1 * cos(a(i))])), '')
  assert.ok(w.foot > STONES[3] + 6, spot(w)); hop(w, STONES[0], STONES[1], 3); assert.ok(thrown(w) > STONES[3] + 8, spot(w))
})
test('the sandwich, the sugar and the mug are there to be climbed, and the basket has a way in', () => {
  const w = start(PICNIC, -1, 3); assert.equal(hops(w, PICNIC, [[-1.5, -0.5], [-2.4, -0.6], [-2.4, -2.4], [-4.2, -3]]), ''); assert.ok(w.foot > PICNIC[3] + 2.6, spot(w))
  const m = start(PICNIC, -0.5, 1); hops(m, PICNIC, [[0.9, -0.6], [2.2, -1.5], [2.9, -2.8], [4.6, -5.3]]); assert.ok(thrown(m) > PICNIC[3] + 6, spot(m))
  const b = start(PICNIC, -0.9, -4.5); assert.equal(go(b, at(PICNIC, [[-0.9, -8], [-0.9, -4.5]]), 8), '')
})
test('over the boxes into the popcorn, and out of it again', () => {
  const w = start(CINEMA, 5.9, -5.2); hops(w, CINEMA, [[7.1, -4], [8, -4.7], [9.4, -3]]); assert.ok(thrown(w) > CINEMA[3] + 8, spot(w))
})
test('through the gate of the castle to the king, and round on its walls', () => {
  const w = start(CASTLE, 0, -14); assert.equal(go(w, at(CASTLE, [[0, -8], [0, -3], [0, -0.6]]), 12), ''); assert.equal(go(w, at(CASTLE, [[0, -4], [4.3, -4], [4.3, 5.6], [6.2, 5.3]]), 12), '')
  assert.equal(hops(w, CASTLE, [[6.3, 3.4], [6.25, 2.2], [6.2, 1.1], [6.1, 0], [8, 0], [8, -5.9], [8, -8], [5.9, -8], [0, -8], [-5.9, -8], [-8, -8], [-8, -5.9], [-8, 0]]), ''); assert.ok(w.foot > CASTLE[3] + 2.2, spot(w))
})
test('at the end one comes in by the door, and up to the slot of the mailbox', () => {
  const w = start(END.slice(0, 2), -4.4, 1.5); assert.equal(go(w, at(END, [[-4.4, -2.6], [-4.4, 1.5]]), 8), '')
  const v = vine(END, 4.86, -2.4); assert.ok(v); const c = start(END, 4.3, -2.4); climb(c, v); assert.ok(c.foot > END[5] + 4.2, spot(c))
  for (let n = 0; n < 120; n++) c.update(1 / 60, 0, 0)
  assert.ok(c.foot > END[5] + 5.2, 'and it stays up there: ' + spot(c))
})
test('the last two metres of the highest mountain are a ladder', () => {
  const w = put(TOP[0] - 2.6, TOP[1] - 1.8); assert.equal(hops(w, TOP, [[-2.6, -3.25], [-2.6, -3.8]]), ''); assert.ok(w.foot > TOP[3] + 2, spot(w))
})
test('up the mushrooms round the night tree, and over the leaves on the lake', () => {
  const w = put(ISLE[0], ISLE[1] + 7), a = i => i * 0.72
  assert.equal(hops(w, ISLE, [...Array.from({ length: 10 }, (_, i) => [4.3 * sin(a(i)), 4.3 * cos(a(i))]), [2.3, 2.2]]), ''); assert.ok(w.foot > ISLE[3] + 9.4, spot(w))
  const l = put(ISLE[0], ISLE[1] + 19); assert.equal(hops(l, ISLE, Array.from({ length: 12 }, (_, i) => [1.4 * sin(i * 1.3), 21 + i * 3.1])), '')
})
test('into the house in the swamp, and onto the one that stands on its head', () => {
  const w = start(MARSH, -4.6, 0.5); assert.equal(go(w, at(MARSH, [[-4.6, -3], [-4.6, 0.5]]), 8), '')
  const j = start(MARSH, 1.1, 0.5); hop(j, MARSH[0] + 1.1, MARSH[1] - 2.6, 3); assert.ok(thrown(j, 1.2) > MARSH[3] + 4.4, spot(j))
})
test('from the beach up to every light, along its jetty, and up its rope', () => {
  for (const [i, p] of CLAWS.entries()) {
    const [u, q] = [[1, 0], [0, 1], [0, 1], [-1, 0]][i], up = vine(p, 36.2 * u, 36.2 * q), b = put(p[0] + 36.8 * u, p[1] + 36.8 * q); assert.ok(up)
    climb(b, up, 40); assert.ok(b.foot > p[5] + 0.2, spot(b)); assert.equal(go(b, [[p[0] + 6 * u, p[1] + 6 * q]]), '')
    const v = vine(p, 3.02, 0); assert.ok(v); const c = put(p[0] + 3.6, p[1]); climb(c, v); assert.ok(c.foot > p[5] + 10.9, spot(c)) }
})
const board = i => (i - 3.5) * 2.4
test('over the pawns and up the pieces to the king, who throws', () => {
  const w = start(CHESS, board(0), 11.5)
  assert.equal(go(w, at(CHESS, [[board(0) + 1.2, 9.9], [board(0) + 1.2, 6]]), 10), '')
  const k = start(CHESS, board(0), board(2)); assert.equal(hops(k, CHESS, [[board(0), board(1)], [board(0), board(0)], [board(1), board(0)], [board(2), board(0)], [board(3), board(0)]]), '', spot(k))
  hop(k, CHESS[0] + board(4), CHESS[1] + board(0), 3); assert.ok(thrown(k, 1.5) > CHESS[3] + 10, spot(k))
})
test('onto the platform, over the trunks, and along the roofs of the train to its chimney', () => {
  const w = start(RAIL, 13, 3.7); assert.equal(go(w, at(RAIL, [[10.7, 3.7], [9.3, 3.7]]), 10), ''); assert.equal(hops(w, RAIL, [[8.4, 4.8], [7.3, 5.0]]), '')
  assert.equal(hop(w, RAIL[0] + 6.6, RAIL[1] + 3.9), ''); assert.ok(w.foot > RAIL[3] + 3.2, spot(w))
  assert.equal(hops(w, RAIL, [[5.5, 0.9], [1, 0.4], [-3, 0], [-6.4, 0]]), ''); assert.ok(w.foot > RAIL[3] + 3, spot(w))
  hop(w, RAIL[0] - 11.4, RAIL[1], 4); assert.ok(thrown(w, 1.6) > RAIL[3] + 9, spot(w))
})
test('up round both stone arms and out to the tip of the finger', () => {
  for (const [p, q] of [[POINT, REPLY], [REPLY, POINT]]) {
    const a = atan2(q[0] - p[0], q[1] - p[1]), r = i => a + PI + i * 0.55, w = put(p[0] + 7 * sin(r(0)), p[1] + 7 * cos(r(0)))
    assert.equal(hops(w, p, Array.from({ length: 13 }, (_, i) => [4.6 * sin(r(i)), 4.6 * cos(r(i))])), ''); assert.equal(hops(w, p, [[1.2 * sin(a), 1.2 * cos(a)]]), '')
    assert.ok(w.foot > p[3] + 11.6, spot(w)); assert.equal(go(w, at(p, [[9 * sin(a), 9 * cos(a)]]), 8), ''); assert.ok(w.foot > p[3] + 11.5, spot(w))
  }
})
test('through the neck into the bottle, and onto the ship', () => {
  const w = start(BOTTLE, 13, 0); assert.equal(go(w, at(BOTTLE, [[9.9, 0], [6.6, 0], [3, 0], [2.6, 1.6]]), 10), '', spot(w)); assert.ok(w.foot > BOTTLE[3] + 0.6)
  assert.equal(hops(w, BOTTLE, [[-0.6, 0.3]]), ''); assert.ok(w.foot > BOTTLE[3] + 1.6, spot(w))
})
test('up the books and the biscuits into the good chair, and off its back', () => {
  const w = start(ROOM, 4.2, 5); assert.equal(hops(w, ROOM, [[4.2, 1.6], [4.2, -0.7], [4.4, -2.8], [2.4, -3]]), ''); assert.ok(w.foot > ROOM[3] + 3.6, spot(w))
  assert.equal(hops(w, ROOM, [[1, -3]]), ''); assert.ok(w.foot > ROOM[3] + 2.8 && w.foot < ROOM[3] + 3.1, spot(w))
})
test('up the rope to the laundry line, along it, and down into the warm heap', () => {
  const v = vine(WASH, -10, 0); assert.ok(v); const w = start(WASH, -10.6, 0); climb(w, v); assert.ok(w.foot > WASH[3] + 7.3, spot(w))
  assert.equal(go(w, at(WASH, [[-7.6, 0], [0, 0], [7.8, 0]]), 14), ''); assert.ok(w.foot > WASH[3] + 7.3, spot(w))
  const h = start(WASH, -3.3, 9); assert.equal(hops(h, WASH, [[-3.3, 6.6]]), ''); hop(h, WASH[0] - 3.4, WASH[1] + 4.4, 3); assert.ok(thrown(h, 1.6) > WASH[3] + 7, spot(h))
})
test('up the stars to the deck of the observatory', () => {
  const s = i => [6.3 * sin(1.3 + i * 0.42), 6.3 * cos(1.3 + i * 0.42)], w = start(SKYEYE, 8.6, 1.9)
  assert.equal(hops(w, SKYEYE, [0, 1, 2, 3, 4, 5].map(s)), ''); assert.equal(hops(w, SKYEYE, [[-1, -4.2]]), ''); assert.ok(w.foot > SKYEYE[3] + 4.4, spot(w))
})
test('up the great chewed tree by chips and fungus', () => {
  const f = i => [4.1 * sin(1.62 + i * 0.6), 4.1 * cos(1.62 + i * 0.6)], w = start(CHEWED, -2.4, 6.6)
  assert.equal(hops(w, CHEWED, [[-0.4, 5.6], [1.8, 5.1], [3.6, 3.9], [4.6, 2.1], ...Array.from({ length: 16 }, (_, i) => f(i)), [2.4, 1.4]]), ''); assert.ok(w.foot > CHEWED[3] + 17.6, spot(w))
})
test('not through the fence, but round it', () => {
  assert.notEqual(go(start(FENCE, 1, 2), at(FENCE, [[1, -2]]), 3), ''); assert.equal(go(start(FENCE, 6, 2), at(FENCE, [[9, 1], [9, -2.6], [2, -2.8]]), 12), '')
})
test('in under the nose into the library, and up onto its shelves', () => {
  assert.equal(go(start(SMELLS, 0, 11), at(SMELLS, [[0, 6.6], [0, 1]]), 10), '')
  const v = vine(SMELLS, 3.2, -5.3), w = start(SMELLS, 3.2, -4.7); assert.ok(v); climb(w, v); assert.ok(w.foot > SMELLS[3] + 4.7, spot(w)); assert.equal(go(w, at(SMELLS, [[0.4, -6]]), 6), '')
})

test('over the stones, the back and the towel to the orange, which throws', () => {
  const w = start(SPRINGS, 7, 9.4); w.x = SPRINGS[0] + 0.4; assert.equal(hops(w, SPRINGS, [[0.4, 7], [5.6, 1.4], [5.2, -0.9], [4.1, -2.6], [1.8, -3], [0, -1.4], [0, -0.6]]), ''); assert.ok(w.foot > SPRINGS[3] + 5, spot(w))
  hop(w, SPRINGS[0], SPRINGS[1] + 0.4, 3); assert.ok(thrown(w) > SPRINGS[3] + 9, spot(w))
})
test('up both ropes of the diving tower, and from the high board into the balls', () => {
  const v = vine(PADDLE, -10.3, 0), u = vine(PADDLE, -7.55, 0.65); assert.ok(v && u); const w = start(PADDLE, -10.9, 0); climb(w, v); assert.ok(w.foot > PADDLE[3] + 4.1, spot(w))
  assert.equal(go(w, at(PADDLE, [[-6.9, 0.65]]), 8), ''); climb(w, u); assert.ok(w.foot > PADDLE[3] + 8.1, spot(w))
  assert.equal(go(w, at(PADDLE, [[-8.6, -0.75], [-4.8, -0.75]]), 10), ''); hop(w, PADDLE[0] - 2, PADDLE[1] - 0.75, 4); assert.ok(thrown(w) > PADDLE[3] + 2.8, spot(w))
})
test('over the law books onto the bench of the judge, and the evidence goes off', () => {
  const w = start(COURT, 4.9, 2.6); assert.equal(hops(w, COURT, [[4.9, 0.6], [4.8, -1.1], [2.8, -1.5], [1.4, -1.5]]), ''); assert.ok(w.foot > COURT[3] + 2.2, spot(w))
  hop(w, COURT[0], COURT[1] - 1.6, 3); assert.ok(thrown(w) > COURT[3] + 6, spot(w))
})
test('up the snowballs and the scarf onto the hat of the favourite', () => {
  const w = start(CONTEST, 4.6, -0.8); assert.equal(hops(w, CONTEST, [[4.6, -2.8], [4.9, -4.7], [3.8, -6.3], [1.7, -7], [0, -7.25], [0, -6.4], [0, -5.7]]), ''); assert.ok(w.foot > CONTEST[3] + 5.9, spot(w))
  hop(w, CONTEST[0], CONTEST[1] - 4.8, 3); assert.ok(thrown(w) > CONTEST[3] + 12, spot(w))
})
test('chair by chair up to Nowhere', () => {
  const w = start(LIFT, -7.6, 2.2); assert.equal(hops(w, LIFT, [...Array.from({ length: 8 }, (_, i) => [-7.6 + i * 2.1, 0]), [9.8, 0]]), ''); assert.ok(w.foot > LIFT[3] + 7.4, spot(w))
})
test('up the pipes of the organ, and the lowest note throws', () => {
  const w = start(HOWL, pipe(0)[0] + 1.6, pipe(0)[1] + 1.6); assert.equal(hops(w, HOWL, Array.from({ length: PIPES - 1 }, (_, i) => pipe(i))), ''); assert.ok(w.foot > HOWL[3] + 9, spot(w))
  hop(w, HOWL[0] + pipe(PIPES - 1)[0], HOWL[1] + pipe(PIPES - 1)[1], 3); assert.ok(thrown(w) > HOWL[3] + 15, spot(w))
})
test('bow by bow up the tail of the kite, and to its nose', () => {
  const w = start(KITE, bow(0)[0] - 1.6, bow(0)[1] + 1.6); assert.equal(hops(w, KITE, Array.from({ length: BOWS }, (_, i) => bow(i))), ''); assert.equal(hops(w, KITE, [[-4, 0], [0, 0], [4.4, 0]]), ''); assert.ok(w.foot > KITE[3] + 15.5, spot(w))
})
test('up the sunflowers, and the highest throws', () => {
  const w = start(FIELD, stalk(0)[0] + 1.6, stalk(0)[1]); assert.equal(hops(w, FIELD, Array.from({ length: STALKS - 1 }, (_, i) => stalk(i))), ''); assert.ok(w.foot > FIELD[3] + 5.5, spot(w))
  hop(w, FIELD[0] + stalk(STALKS - 1)[0], FIELD[1] + stalk(STALKS - 1)[1], 3); assert.ok(thrown(w) > FIELD[3] + 11, spot(w))
})
test('over the rainbow, under it, and from its top onto the cloud', () => {
  const w = start(WEATHER, -12.6, 2); assert.equal(go(w, at(WEATHER, [[0, 2]]), 14), ''); assert.ok(w.foot > WEATHER[3] + 5.4, spot(w)); assert.equal(go(w, at(WEATHER, [[12.4, 2]]), 14), ''); assert.ok(w.foot < WEATHER[3] + 0.6, spot(w))
  assert.equal(go(start(WEATHER, 0, 5), at(WEATHER, [[0, 0]]), 6), ''); const c = start(WEATHER, -12.6, 1.4); assert.equal(go(c, at(WEATHER, [[0, 1.4]]), 14), ''); hop(c, WEATHER[0], WEATHER[1] - 1.8, 3); assert.ok(thrown(c) > WEATHER[3] + 9, spot(c))
})
test('up the rope that works, and along the longest one to the far post', () => {
  const v = vine(ROPES, 5, 0.55); assert.ok(v); const w = start(ROPES, 5, 1.2); climb(w, v); assert.ok(w.foot > ROPES[3] + 4.4, spot(w)); assert.equal(go(w, at(ROPES, [[0, -0.4], [-7, -0.4], [-13.6, -0.4]]), 20), ''); assert.ok(w.foot > ROPES[3] + 5, spot(w))
})
test('over the heads of the queue to the roof of the window, and up to the number', () => {
  const w = start(QUEUE, wait(0)[0], wait(0)[1] + 1.5); assert.equal(hops(w, QUEUE, [...Array.from({ length: WAITING }, (_, i) => wait(i)), [-7.2, 1.6]]), ''); assert.ok(w.foot > QUEUE[3] + 3, spot(w))
  const v = vine(QUEUE, 1.6, -4), c = start(QUEUE, 2.2, -4); assert.ok(v); climb(c, v); assert.ok(c.foot > QUEUE[3] + 9.7, spot(c))
})

test('every sign of the world can be painted, the posters too', async () => {
  const { draw } = await import('../src/graphics/signs.js'), nothing = () => pen, pen = new Proxy(nothing, { get: (_, k) => k === 'measureText' ? () => ({ width: 10, actualBoundingBoxAscent: 5, actualBoundingBoxDescent: 1 }) : nothing, set: () => true })
  globalThis.document = { createElement: () => ({ getContext: () => pen }) }
  for (const s of town.signs) assert.doesNotThrow(() => draw([s], town.used), `${s.draw ?? 'sign'}: ${s.text}`)
  delete globalThis.document
})
// A face without a direction gets no light and is black: the underside of the kite was.
test('No wall, roof or cloth of any building is black for want of a direction', () => {
  const bad = []
  for (const b of ruins()) for (const part of ['shell', 'inside', 'blind']) {
    const { index, ways } = b[part] ?? {}
    if (index?.some(t => !ways[t * 3] && !ways[t * 3 + 1] && !ways[t * 3 + 2])) bad.push(`${b.name} (${part})`)
  }
  assert.deepEqual(bad, [])
})
