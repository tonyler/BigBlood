import test from 'node:test'
import assert from 'node:assert/strict'
import { Walker, TICK } from '../src/game/walker.js'
import { Blocks } from '../src/world/blocks.js'
import { CORD, Pair, brink } from '../src/game/pair.js'
import { Friend, picture, read } from '../src/game/friends.js'
import { Hand, stock } from '../src/game/items.js'
import { Doing } from '../src/character/moves.js'
import { KINDS, ROPE } from '../src/game/kinds.js'
import { ground } from '../src/world/terrain.js'

// Two players on one small stage: a rock in the clearing, three metres and more up on one side.
const X = 14, Z = 26, base = ground(X, Z)
function player(high = 0) {
  const walls = new Float32Array(0); walls.blocks = new Blocks([[X - 3, Z - 6, X + 3, Z, base - 1, base + 2.6]])
  const w = new Walker(walls), items = stock(), hand = new Hand(items, walls), pair = new Pair(w), doing = new Doing()
  Object.assign(w, { x: X, z: high ? Z - 0.5 : Z + 1, foot: high ? base + 2.6 : base, yaw: Math.PI, pitch: 0 })
  return { w, hand, pair, items, doing, friend: new Friend('x'), t: 0, press: {}, go: [0, 0] }
}
function rope(p) { const o = p.items.find(o => o.kind === ROPE); p.hand.grasp(o); return o }
function frame(a, b, dt = 1 / 60) {
  for (const p of [a, b]) {
    const other = p === a ? b : a
    p.t += dt
    p.friend.update(dt, null, p.w); p.pair.before([p.friend])
    p.w.update(dt, ...p.go); p.hand.update(p.w, 1.7, dt, p.press); p.press = {}
    const doing = p.doing.read(p.w, p.hand, dt)
    if (Math.round(p.t / dt) % 5 === 0) other.friend.reel.add(read(picture(p.t, p.w, { ...doing, calm: 0 }, { list: [] }).buffer))
  }
}
const run = (a, b, seconds) => { for (let i = 0; i < seconds * 60; i++) frame(a, b) }

test('one dog lets its rope down over an edge and another one climbs it', () => {
  const up = player(1), low = player()
  run(up, low, 0.6)
  assert.equal(brink(low.w), null)
  const h = brink(up.w)
  assert.ok(h && h.z > Z && Math.abs(h.floor - base) < 0.6 && Math.abs(h.top - base - 2.6) < 0.05, JSON.stringify(h))
  assert.equal(low.pair.near, null)
  const o = rope(up)
  run(up, low, 0.2); up.press = { use: true }; run(up, low, 0.6)
  assert.ok(o.line.hang && low.friend.line.kind === CORD.down)
  low.w.z = h.z + 0.4
  run(up, low, 0.3)
  assert.ok(low.pair.near, 'the one below finds it')
  assert.ok(low.pair.take()); low.go = [0, 1]
  for (let i = 0; i < 360 && low.w.climb; i++) frame(up, low)
  low.go = [0, 0]; run(up, low, 0.5)
  assert.equal(low.w.climb, null)
  assert.ok(Math.abs(low.w.foot - base - 2.6) < 0.05 && low.w.z < Z, `${low.w.foot - base} ${low.w.z}`)
  assert.ok(Math.hypot(low.w.x - up.w.x, low.w.z - up.w.z) > 0.4, 'next to its friend, not in it')
})
test('whoever holds the rope can pull it up, and then the climber falls', () => {
  const up = player(1), low = player()
  rope(up); run(up, low, 0.4); up.press = { use: true }; run(up, low, 0.6)
  low.w.z = Z + 0.9; run(up, low, 0.3); low.pair.take(); low.go = [0, 1]; run(up, low, 1.2)
  assert.ok(low.w.climb && low.w.foot > base + 0.8)
  up.press = { use: true }; run(up, low, 1.5)
  assert.equal(low.w.climb, null); assert.ok(low.w.grounded && low.w.foot - ground(low.w.x, low.w.z) < 0.1, `${low.w.foot - ground(low.w.x, low.w.z)}`)
  // Walking off from the edge does the same.
  up.press = { use: true }; run(up, low, 0.6); assert.ok(up.hand.held.line.out)
  up.w.yaw = 0; up.go = [0, 1]; run(up, low, 1.5)
  assert.equal(up.hand.held.line.out, false)
})
test('a friend that stands still is a step: one jump higher than anybody gets alone', () => {
  const reach = other => {
    const a = player(), b = player(); let best = -9
    b.w.z = other ? Z + 0.6 : 40
    a.w.z = Z + 2.2; a.w.yaw = 0
    run(a, b, 0.6)
    if (other) { a.w.x = b.w.x; a.w.z = b.w.z; a.w.foot = b.w.foot + 1; run(a, b, 0.5); assert.ok(Math.abs(a.w.foot - b.w.foot - 0.8) < 0.03, `stands at ${a.w.foot - b.w.foot}`) } else a.w.z = Z + 0.5
    a.go = [0, 1]
    for (let i = 0; i < 240; i++) { if (i % 40 === 0) a.w.jump = true; frame(a, b); best = Math.max(best, a.w.foot - base) }
    return best
  }
  assert.ok(reach(false) < 1.2, 'alone it does not get up there')
  assert.ok(reach(true) > 2.55)
})
test('a friend says no more than others can hear', () => {
  const p = player(), bytes = picture(1, p.w, { ...p.doing.read(p.w, p.hand, 1 / 60) }, { list: [] }).byteLength
  assert.ok(bytes <= 400, `${bytes} bytes`)
})
test('a rope a friend threw round a tree can be climbed', () => {
  const tree = Float32Array.from([X, Z - 8, 0, 0, 0.3, ground(X, Z - 8) + 6, 0]), a = player(), b = player()
  for (const p of [a, b]) { const { blocks } = p.w.walls; p.w.walls = p.hand.walls = tree.slice(); p.w.walls.blocks = new Blocks([]) }
  a.w.x = b.w.x = X; a.w.z = Z - 5; b.w.z = Z - 7; a.w.yaw = b.w.yaw = 0; a.w.foot = ground(a.w.x, a.w.z); b.w.foot = ground(b.w.x, b.w.z)
  const o = rope(a); run(a, b, 0.3)
  const { line } = o; line.cast(o.at, o.at.clone().set(0, 0, 0), 2)
  line.end.at.set(X, ground(X, Z - 8) + 3, Z - 7.6); assert.ok(line.catch(a.w.walls, a.w.foot))
  run(a, b, 0.8)
  assert.equal(b.friend.line.kind, CORD.hooked); assert.ok(b.pair.near)
  b.pair.take(); b.go = [0, 1]; run(a, b, 2)
  assert.ok(b.w.foot > ground(X, Z - 7) + 1.2, String(b.w.foot))
})
