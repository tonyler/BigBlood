import test from 'node:test'
import assert from 'node:assert/strict'
import { Walker } from '../src/game/walker.js'
import { village } from '../src/world/village.js'
import { Blocks } from '../src/world/blocks.js'
import { ground } from '../src/world/terrain.js'
import { BASE, CAMP, GUST, HIGH_HOLE, ROAD, SUMMIT, TRACK, WALLS, spot, winding } from '../src/world/mountain.js'
import { below } from '../src/world/under.js'
import { EXITS } from '../src/world/burrows.js'
import { CORD, Pair, brink } from '../src/game/pair.js'
import { Friend, picture, read } from '../src/game/friends.js'
import { Hand, stock } from '../src/game/items.js'
import { Doing } from '../src/character/moves.js'
import { ROPE } from '../src/game/kinds.js'
import { Dive } from '../src/game/sky.js'
import { Plane } from '../src/game/rides.js'
import { plot } from '../src/world/flora.js'
import { TILE } from '../src/world/terrain.js'

// The one mountain nobody climbs alone.
const { hypot, atan2, sin, cos, PI, min, max, floor, random } = Math
const walls = new Float32Array(0), [X, Z, HIGH] = SUMMIT
walls.blocks = new Blocks(village().solids)
const put = (x, z, foot = ground(x, z)) => Object.assign(new Walker(walls), { x, z, foot })
const told = w => `${(w.x - X).toFixed(1)} ${(w.z - Z).toFixed(1)}, ${w.foot.toFixed(1)} high`
// How far round the way one is: 0 at the camp.
const round = w => ((-PI / 4 - atan2(w.x - X, Z - w.z)) % (2 * PI) + 2 * PI) % (2 * PI)
const rolls = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
function walk(w, x, z, seconds = 30, near = 0.3) {
  for (let n = 0; n < seconds * 60; n++) { if (hypot(x - w.x, z - w.z) < near && w.grounded) return true; w.yaw = atan2(x - w.x, w.z - z); w.update(1 / 60, 0, 1) }
  return false
}

test('everybody walks up to the camp', () => {
  const w = put(ROAD[0][0], ROAD[0][1])
  for (const [x, z] of ROAD.slice(1, -1)) assert.ok(walk(w, x, z, 60, 1.5), told(w))
  assert.ok(Math.abs(w.foot - CAMP[3]) < 3)
})
test('no single dog gets past a wall, however it runs and jumps', () => {
  WALLS.forEach((wall, k) => {
    const roll = rolls(77 + k), from = k ? WALLS[k - 1].a + 0.12 : 0.2
    for (let n = 0; n < 45; n++) {
      const a = wall.a - 0.08 - roll() * min(0.5, wall.a - from - 0.1), [d] = winding(a), w = put(...spot(a, d + (roll() - 0.5) * 4)), every = 2 + floor(roll() * 60), wide = roll() < 0.5 ? 14 : 34
      let off = (roll() - 0.5) * wide
      w.helps = roll() < 0.7; w.sprint = 1
      for (let i = 0; i < 60 * 12; i++) {
        if (i % 45 === 0 && roll() < 0.5) off = (roll() - 0.5) * wide
        const t = round(w), goal = t + 0.12, [x, z] = spot(goal, max(4, winding(min(6.2, goal))[0] + (t < wall.a + 0.04 ? off : 0)))
        w.yaw = atan2(x - w.x, w.z - z) + (roll() - 0.5) * 0.6; w.jump = i % every === 0
        w.update(1 / 60, 0, 1)
        assert.ok(!(w.grounded && !w.sliding && t > wall.a && t < wall.a + 0.5 && w.foot > wall.top - 0.2), `past wall ${k + 1}: ${told(w)}`)
      }
    }
  })
})
// Two players as in pair.test.js: what one does the other hears of twelve times a second.
function player() {
  const w = new Walker(walls), items = stock(), hand = new Hand(items, walls)
  w.helps = true
  return { w, hand, items, pair: new Pair(w), doing: new Doing(), friend: new Friend('x'), t: 0, press: {}, go: [0, 0] }
}
function run(a, b, seconds, until) {
  for (let i = 0; i < seconds * 60; i++) {
    for (const p of [a, b]) {
      const other = p === a ? b : a
      p.t += 1 / 60; p.friend.update(1 / 60, null, p.w); p.pair.before([p.friend])
      p.w.update(1 / 60, ...p.go); p.hand.update(p.w, 1.7, 1 / 60, p.press); p.press = {}
      const doing = p.doing.read(p.w, p.hand, 1 / 60)
      if (Math.round(p.t * 60) % 5 === 0) other.friend.reel.add(read(picture(p.t, p.w, { ...doing, calm: 0 }, { list: [] }).buffer))
    }
    if (until?.()) return true
  }
  return !until
}
test('two dogs with a rope get over all four of them', () => {
  for (const wall of WALLS) {
    const a = player(), b = player(), at = (o, p) => [wall.x + wall.out[0] * o + wall.go[0] * p, wall.z + wall.out[1] * o + wall.go[1] * p], along = atan2(wall.go[0], -wall.go[1])
    const [x, z] = at(0.5, -2.55), stands = { x, z, foot: ground(x, z), yaw: along }
    Object.assign(a.w, stands); Object.assign(b.w, stands, { foot: stands.foot + 1 })
    run(a, b, 0.8)
    assert.ok(b.w.foot - a.w.foot > 0.75, 'one stands on the other')
    b.go = [0, 1]; b.w.jump = true
    assert.ok(run(a, b, 3, () => b.w.grounded && b.w.foot > wall.top - 0.1), `one jumps up from there: ${told(b.w)}`)
    run(a, b, 0.25); b.go = [0, 0]; b.w.yaw = along + PI; run(a, b, 0.4)
    // It turns round, goes to the edge and lets the rope down.
    b.hand.grasp(b.items.find(o => o.kind === ROPE))
    b.go = [0, 1]; b.w.crouch = true; run(a, b, 4, () => brink(b.w)); b.go = [0, 0]; b.w.crouch = false; run(a, b, 0.2)
    b.press = { use: true }; run(a, b, 0.8)
    assert.equal(a.friend.line.kind, CORD.down, `the rope hangs at wall ${WALLS.indexOf(wall) + 1}`)
    assert.ok(a.pair.near && a.pair.take(), 'the other one finds it')
    a.go = [0, 1]; assert.ok(run(a, b, 8, () => !a.w.climb)); a.go = [0, 0]; run(a, b, 0.5)
    assert.ok(a.w.foot > wall.top - 0.1, `both are up: ${told(a.w)}`)
    // And on it goes, to the foot of the next.
    const t = min(wall.a + PI / 2 - 0.12, 2 * PI - 0.1)
    for (let s = wall.a + 0.12; s < t; s += 0.08) { const [d] = winding(s); assert.ok(walk(a.w, ...spot(s, d), 12, 0.8), `behind wall ${WALLS.indexOf(wall) + 1}: ${told(a.w)}`) }
  }
  const w = put(...spot(2 * PI - 0.1, 16)); assert.ok(walk(w, X - 4, Z - 4), told(w)); assert.ok(walk(w, X - 1.5, Z + 1), told(w)); assert.ok(w.foot > HIGH - 0.3)
})
test('whoever slips goes down on its belly, all the way', () => {
  for (const [k, wall] of WALLS.entries()) for (const more of [0.25, 0.7, 1.2]) {
    const a = wall.a + more; if (a > 6) continue
    const [d] = winding(a), w = put(...spot(a, d)), roll = rolls(k * 9 + 1); let slid = 0
    for (let n = 0; n < 60 * 30; n++) { w.yaw = atan2(w.x - X, Z - w.z); w.jump = n > 120 && roll() < 0.05; w.update(1 / 60, 0, n < 90 ? 1 : 0); if (w.sliding) slid++ }
    assert.ok(w.foot < BASE + 4, `${more} behind wall ${k + 1}: ${told(w)}`)
    assert.ok(slid > 30 || w.oofs, `${more} behind wall ${k + 1}: ${slid} on its belly`)
  }
})
test('a gust sweeps the way, but not who lies low or stands by a friend, and it whistles before', () => {
  const [d] = winding(1.6), from = spot(1.6, d), worst = GUST.warn + GUST.last / 2
  const blown = more => { const w = put(...from); for (let n = 0; n < 60; n++) { w.now = GUST.every * 7 + worst - 0.5 + n / 60; Object.assign(w, more); w.update(1 / 60, 0, 0) } return hypot(w.x - X, w.z - Z) - d }
  assert.ok(blown({}) > 1.5, `${blown({})}`); assert.ok(blown({ crouch: true }) < 0.1); assert.ok(blown({ held: true }) < 0.1)
  const w = put(...from); for (let n = 0; n < 180; n++) { w.now = GUST.every * 7 + n / 60; w.update(1 / 60, 0, 0) } assert.ok(hypot(w.x - from[0], w.z - from[1]) < 0.1)
})
test('nobody lands up there: not on the wind, not under a parachute, and hardly ever with a plane', () => {
  const roll = rolls(4242)
  let landed = 0
  for (let n = 0; n < 160; n++) {
    const a = roll() * 2 * PI, chute = n % 2, far = n % 5 ? roll() * (chute ? 160 : 60) : 0, w = put(X + far * sin(a), Z + far * cos(a), HIGH + 12 + roll() * (chute ? 120 : 260))
    w.now = 1000 + roll() * 100; w.dive = new Dive(w, [0, -5, 0]); if (chute) w.dive.open('chute', w)
    for (let i = 0; i < 60 * 60 && w.dive; i++) { const d = hypot(X - w.x, Z - w.z); w.now += 1 / 60; w.yaw = atan2(X - w.x, w.z - Z); w.update(1 / 60, 0, d > 3 ? 1 : 0) }
    if (hypot(w.x - X, w.z - Z) < 9 && w.foot > HIGH - 1) landed++
  }
  assert.ok(landed <= 3, `${landed} of 160`)
})
test('three rocks at the top hide a hole, and it leads down', () => {
  const w = put(X - 1, Z - 1); w.chute = false
  assert.ok(!walk(w, ...HIGH_HOLE, 8, 0.1) && w.slip, told(w))
  for (let n = 0; n < 60 * 12 && w.slip; n++) w.update(1 / 60, 0, 0)
  const [, x, z] = EXITS.find(e => e[0] === 'heart'); assert.ok(hypot(w.x - x, w.z - z) < 4 && w.foot < 40 && below(w.x, w.z, w.foot), told(w))
})
test('nothing grows on the horn that one could climb or throw a rope at', () => {
  const grown = []
  for (let i = floor((X - 60) / TILE); i <= (X + 60) / TILE; i++) for (let j = floor((Z - 60) / TILE); j <= (Z + 60) / TILE; j++) plot(i, j, grown)
  assert.deepEqual(grown.filter(t => hypot(t[1] - X, t[3] - Z) < 58 && t[2] > BASE + 3), [])
})
