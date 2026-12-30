import test from 'node:test'
import assert from 'node:assert/strict'
import { REACH, ROUND, nearest } from '../src/world/lands.js'
import { ground } from '../src/world/terrain.js'
import { Round, image, over } from '../src/game/round.js'
import { Rides } from '../src/game/rides.js'
import { Walker } from '../src/game/walker.js'
import { Haze } from '../src/graphics/haze.js'
import { Globe, RADIUS, curve } from '../src/graphics/globe.js'
import { placeOf } from '../src/world/arenas.js'

// The world is a ball, and nobody is told: see src/game/round.js.
const close = (a, b, what, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}, ${b}`)
function far() {
  const walls = new Float32Array(0), walker = new Walker(walls), rides = new Rides(walls), watch = { mid: [0, 0, 0], was: null }, marks = { bits: [{ x: 0, z: 0 }], marks: [] }
  return { walker, rides, watch, marks, round: new Round({ walker, rides, watch, traces: () => marks }) }
}
const sit = (g, name, x, z, seat = 0) => { const r = g.rides.get(name); Object.assign(r, { x, z }); r.pose(); assert.ok(g.rides.board(g.walker, r, seat)); return r }

test('whoever sails on over the open water comes back on the other side, with the boat and all around it', () => {
  const g = far(), { walker, rides, round, marks, watch } = g, boat = rides.list.find(r => r.family === 'boat')
  Object.assign(boat, { x: REACH - 3, z: 200, yaw: Math.PI / 2 }); boat.pose()
  assert.ok(rides.board(walker, boat, 0))
  for (let n = 0; n < 240; n++) rides.update(1 / 60, walker, {})
  let passed = 0, last = null
  for (let n = 0; n < 900; n++) {
    rides.update(1 / 60, walker, { gas: 1 })
    const before = { boat: boat.x, me: walker.x, seen: [...walker.was ?? []], mid: watch.mid[0] = walker.x, mark: marks.bits[0].x = walker.x - 2, speed: boat.speed, y: boat.y }
    if (round.update([])) {
      passed++
      close(boat.x, before.boat - ROUND, 'the boat'); close(walker.x, before.me - ROUND, 'who sits in it'); close(watch.mid[0], before.mid - ROUND, 'the view'); close(marks.bits[0].x, before.mark - ROUND, 'the spray')
      assert.equal(boat.speed, before.speed); assert.equal(boat.y, before.y); close(round.roll[0], ROUND, 'the waves')
    }
    if (last !== null) assert.ok(Math.abs(nearest(boat.x, last) - last) < 1, 'it never jumps')
    last = boat.x
  }
  assert.equal(passed, 1); assert.ok(boat.x < -REACH + 400 && boat.x > -REACH, `${boat.x}`)
})
test('nobody flickers to and fro on the line, and nobody is moved in a mini game', () => {
  assert.equal(over(REACH), 0); assert.equal(over(REACH + 6), -ROUND); assert.equal(over(-REACH - 6), ROUND); assert.equal(over(REACH + 6 - ROUND), 0)
  const { walker, round } = far()
  for (let i = 0; i < 40; i++) { const [x, y, z] = placeOf(i); walker.x = x; walker.foot = y; walker.z = z; assert.equal(round.update([]), false); assert.equal(walker.x, x) }
})
test('friends and rides close by are seen across the line, all others where they are', () => {
  close(image(-REACH + 30, REACH - 20), REACH + 30, 'just over there'); close(image(REACH - 30, -REACH + 20), -REACH - 30, 'and back')
  close(image(100, REACH - 20), 100, 'the village stays where it is'); close(image(-900, 1500), -900, 'and so does what is far from both')
  for (let v = -REACH; v <= REACH; v += 37) for (let me = -REACH; me <= REACH; me += 41) { const n = image(v, me); assert.ok(Math.abs(n - v) < 1e-6 || Math.abs(Math.abs(n - v) - ROUND) < 1e-6); if (Math.abs(nearest(v, me) - me) < 700) assert.ok(Math.abs(n - me) < 700) }
  const g = far(), { walker, rides, round } = g, other = rides.list.at(-1), friend = { x: -REACH + 40, z: 10, foot: 0, borne: [0, 0] }
  walker.x = REACH + 7; walker.z = 0; other.x = -REACH + 60
  assert.equal(round.update([friend]), true)
  close(walker.x, -REACH + 7, 'me'); close(friend.x, -REACH + 40, 'the friend'); close(other.x, -REACH + 60, 'the ride')
  walker.x = REACH - 7; round.update([friend]); close(other.x, REACH + 60, 'seen from this side')
  for (let n = 0; n < 3; n++) round.update([friend])
  close(other.x, REACH + 60, 'and it stays there')
})
test('a passenger is carried once, not twice', () => {
  const g = far(), plane = g.rides.get('truck'); sit(g, 'truck', REACH + 9, 0, 1)
  g.walker.x = REACH + 9; g.walker.z = 0
  assert.equal(g.round.update([]), true); close(plane.x, -REACH + 9, 'the ride'); close(g.walker.x, -REACH + 9, 'who rides along')
  assert.equal(g.round.update([]), false); close(plane.x, -REACH + 9, 'the ride')
})
test('where the sides meet there is fog on the water, and only there and only down there', () => {
  for (const near of [0, 200]) {
    const haze = new Haze(near), at = (x, z, y = 2) => { haze.from(y, 1, x, z); return haze.reach(0) }
    const plain = at(0, 0)
    assert.equal(at(1150, 0), plain); assert.equal(at(-900, 900), plain)
    for (const [x, z] of [[1500, 0], [0, -1590], [-1599, 1599]]) assert.ok(at(x, z) < 360, `${at(x, z)} at ${x}, ${z}`)
    assert.ok(at(1599, 0, 300) < 700 && at(1599, 0, 720) > 1000)
    close(at(1599, 5), at(-1599, 5), 'the same on both sides')
    const [x, y, z] = placeOf(3); assert.equal(at(x, z, y), (haze.from(y), haze.reach(0)))
  }
})
test('one sees that it is a ball only from very high up', () => {
  for (const y of [0, 40, 120, 170]) assert.equal(curve(y), 0)
  close(curve(480), 1 / RADIUS, 'all of it'); assert.ok(ground(-40, 330) + 140 < 170, 'nor from the sky village')
  const globe = new Globe({}); globe.from(700)
  close(globe.place(0, -700, 0)[1], -700, 'right below nothing moves', 1e-3)
  let deeper = 0
  for (const d of [100, 300, 500, 800]) { const y = globe.place(d, -700, 0)[1]; assert.ok(y < deeper - 700 + 700 && y < -700); deeper = y }
  assert.ok(globe.reach(0) > 400 && globe.reach(0) < 700 && globe.reach(36) > globe.reach(0), `${globe.reach(0)}`)
  // Half way round it hangs right below, on the other side of the ball.
  close(globe.place(ROUND / 2, -700, 0)[1], -700 - 2 * RADIUS, 'the far side', 5)
})
test('up there a plane and the dog in it stay one, and what flies further off keeps its size', () => {
  const globe = new Globe({}), spot = (...p) => [...globe.place(...p)]
  for (const y of [180, 260, 350, 480, 700, 1200]) {
    globe.from(y)
    // Close by, all of it is where it is.
    for (const p of [[0, -1, -6], [5, 0.4, -7], [-5, 1.8, -7], [0, -3, 30]]) spot(...p).forEach((v, i) => close(v, p[i], `close by, ${y} m up`))
    // A friend's plane, seen from far: as wide and as far as it is.
    if (y > 440) for (const d of [120, 200, 400]) { const a = spot(d, 0, -5), b = spot(d, 0, 5); assert.ok(Math.abs(b[2] - a[2] - 10) < 0.6, `${b[2] - a[2]} wide`); assert.ok(Math.abs(a[0] - d) < d * 0.12, `${a[0]} instead of ${d}`) }
  }
  // Nothing on the way out jumps.
  globe.from(700)
  for (const y of [-700, -400, 0]) for (let d = 1, was = spot(0, y, 0); d < 900; d++) { const at = spot(d, y, 0); assert.ok(Math.hypot(at[0] - was[0], at[1] - was[1]) < 2.6, `${d}, ${y}`); was = at }
})
