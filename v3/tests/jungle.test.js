import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { BRIDGE, TREES } from '../src/world/jungle.js'
import { vault } from '../src/world/ruins.js'
import { SITES } from '../src/world/lands.js'
import { ground } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { Spots } from '../src/game/spots.js'
import { Walker } from '../src/game/walker.js'

const town = village(), spots = new Spots(town), walls = new Float32Array(0)
walls.blocks = new Blocks(town.solids)
const TEMPLE = SITES[3], CAMP = SITES[4]
const put = (x, z, foot = ground(x, z)) => { const w = new Walker(walls); w.helps = true; w.x = x; w.z = z; w.foot = foot; return w }
function go(w, spots, seconds = 40) {
  for (const [x, z] of spots) {
    let n = 0
    for (; n < seconds * 60; n++) {
      const dx = x - w.x, dz = z - w.z
      if (Math.hypot(dx, dz) < 0.35 && w.grounded) break
      w.yaw = Math.atan2(dx, -dz); w.update(1 / 60, 0, 1)
    }
    if (n >= seconds * 60) return `stuck at ${w.x.toFixed(1)} ${w.z.toFixed(1)}, ${w.foot.toFixed(1)} high, on the way to ${x} ${z}`
  }
  return ''
}
// Walks up to the rope, takes it and goes to its top.
function climb(w, v) {
  w.yaw = Math.atan2(v.at[0] - w.x, w.z - v.at[1])
  const spot = spots.look(w); assert.equal(spot?.word, 'Climb'); spots.grab(w, spot.vine)
  for (let n = 0; n < 60 * 12 && w.climb; n++) w.update(1 / 60, 0, 1)
  assert.equal(w.climb, null); w.update(1 / 60, 0, 0)
}

test('the rope bridge leads over the river without wet feet', () => {
  const { x, z, half } = BRIDGE, w = put(x + half + 8, z)
  let low = 99
  for (let t = -half; t <= half; t += 1) low = Math.min(low, ground(x + t, z))
  assert.ok(low < -1.5, 'there is a river under it')
  for (const at of [half + 2, 20, 0, -20, -half - 2, -half - 8]) { assert.equal(go(w, [[x + at, z]]), ''); if (Math.abs(at) < half) assert.ok(w.foot > 2, `${w.foot} at ${at}`); assert.ok(!w.swimming) }
})

test('up a rope into the trees and over to the highest floor', () => {
  const [a, b, , high] = CAMP, [A, B, C] = TREES, v = spots.vines.find(v => Math.abs(v.at[0] - a - A[0]) < 0.1 && Math.abs(v.at[1] - b - A[1] + 2.42) < 0.1)
  const w = put(v.at[0], v.at[1] - 0.8)
  climb(w, v); assert.ok(Math.abs(w.foot - high - A[2]) < 0.05, `${w.foot}`)
  assert.equal(go(w, [[a + A[0] + 1.7, b + A[1] - 1.6], [a + A[0] + 1.9, b + A[1]], [a + B[0] - 1.7, b + B[1]], [a + B[0] - 1.6, b + B[1] - 1.6], [a + B[0], b + B[1] - 1.7], [a + C[0], b + C[1] + 1.7]]), '')
  assert.ok(Math.abs(w.foot - high - C[2]) < 0.05, `${w.foot}`)
})

test('the crypt of the temple, its shaft and the house on top', () => {
  const [a, b, , high] = TEMPLE, w = put(a, b + 25)
  assert.equal(go(w, [[a, b + 16], [a, b + 5], [a + 1.6, b + 0], [a + 0.5, b - 2]]), '')
  assert.ok(Math.abs(w.foot - high - 1) < 0.05, `${w.foot}`); assert.ok(vault(w.x, w.z, w.foot))
  climb(w, spots.vines.find(v => Math.abs(v.at[0] - a) < 0.1 && Math.abs(v.at[1] - b + 2.8) < 0.1))
  assert.ok(Math.abs(w.foot - high - 12) < 0.05, `${w.foot}`)
  assert.equal(go(w, [[a + 2.4, b - 0.5], [a + 5.6, b - 0.5], [a + 21, b], [a + 24, b]]), ''); assert.ok(Math.abs(w.foot - high) < 0.1)
})

test('a rope can be let go and taken from above', () => {
  // Every rope that hangs over an edge, here and in the hamlets; those through a hole in the floor hang too far in.
  const ropes = spots.vines.filter(v => Math.hypot(v.over.x - v.at[0], v.over.z - v.at[1]) < 1.5); assert.ok(ropes.length >= 6)
  for (const v of ropes) {
    const w = put(v.over.x, v.over.z, v.ceiling), where = `the rope at ${v.at}`
    w.yaw = Math.atan2(v.at[0] - w.x, w.z - v.at[1])
    const found = spots.look(w)?.vine; assert.ok(found, where); spots.grab(w, found)
    for (let n = 0; n < 60 * 40 && w.climb; n++) w.update(1 / 60, 0, -1)
    assert.ok(Math.abs(w.foot - v.floor) < 0.1, where); assert.equal(w.climb, null)
  }
})
