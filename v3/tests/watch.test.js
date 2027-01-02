import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { HOUSES, place } from '../src/world/plan.js'
import { ground } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { KO } from '../src/game/ragdoll.js'
import { Watch } from '../src/game/watch.js'
import { Rides } from '../src/game/rides.js'

const { max } = Math
const town = village(), walls = new Float32Array(0)
walls.blocks = new Blocks(town.solids)
const dice = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }

test('one looks out of the dog\'s own eyes, always: on foot, in every ride and before nothing but the mirror from in front', () => {
  const rides = new Rides(walls), any = dice(11), still = { stride: 0, run: 0, sly: 0, zoom: 1 }
  let looks = 0
  for (const r of [null, ...rides.list]) {
    const watch = new Watch(walls)
    for (let i = 0; i < 60; i++) {
      const [x, z] = place(HOUSES[i % HOUSES.length], (any() - 0.5) * 9, 2 + any() * 3), foot = ground(x, z)
      const w = { x, z, foot, eye: foot + 0.82, yaw: any() * 6, pitch: any() - 0.5, low: 0, rise: 0, grounded: true, immersion: 0, climb: null, go: [0, 0], ride: r && { car: r, seat: 0, sat: 1 } }
      watch.update(w, 1 / 60)
      // On the wing the head leans over with the seat, and no further than it sits high.
      const most = r?.wings ? 0.8 : 0
      assert.ok(!watch.shown && Math.hypot(watch.x - w.x, watch.z - w.z) <= most && Math.abs(watch.eye - w.eye) <= most && watch.yaw === w.yaw && watch.pitch === w.pitch, r?.name ?? 'on foot')
      watch.jolt(w, still, 1 / 60); assert.ok(Math.abs(watch.eye - w.eye) < 0.1 + most); looks++
    }
  }
  assert.ok(looks > 1000, `${looks}`)
})
test('whoever hides as a thing looks out from as low as the thing, and a splat shakes the eyes for a moment', () => {
  const w = { x: 10, z: 60, foot: ground(10, 60), eye: ground(10, 60) + 0.82, yaw: 0, pitch: 0, low: 0 }, watch = new Watch(walls)
  watch.update(w, 1 / 60); watch.small = true
  for (let i = 0; i < 60; i++) watch.update(w, 1 / 60)
  assert.ok(!watch.shown && Math.abs(w.eye - 0.34 - watch.eye) < 0.001)
  watch.small = false; for (let i = 0; i < 60; i++) watch.update(w, 1 / 60)
  assert.equal(watch.eye, w.eye)
  const most = calm => { const v = new Watch(walls), d = { ...w, oofs: 0 }; v.calm = calm; v.update(d, 1 / 60); d.oofs = 1; d.oof = KO.splat; let m = 0; for (let i = 0; i < 40; i++) { v.update(d, 1 / 60); m = max(m, Math.abs(v.eye - d.eye)) } return [m, Math.abs(v.eye - d.eye)] }
  assert.ok(most(false)[0] > 0.02 && most(false)[1] === 0 && most(true)[0] === 0)
})
