import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { HOUSES, place } from '../src/world/plan.js'
import { ground } from '../src/world/terrain.js'
import { Blocks, topAt, wayOut } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Watch } from '../src/game/watch.js'
import { Rides } from '../src/game/rides.js'

const { sin, cos, hypot, PI, max } = Math
const town = village(), walls = new Float32Array(0)
walls.blocks = new Blocks(town.solids)
const dice = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
const solid = (x, y, z, pad) => y < ground(x, z) + pad || walls.blocks.near(x, z).some(b => y > b[4] - pad && y < topAt(b, x, z) + pad && wayOut(b, x, z, pad))

test('from behind one never looks out of a wall, nor from the other side of one', () => {
  const any = dice(11)
  let looks = 0
  for (const h of HOUSES) for (let n = 0; n < 14; n++) {
    const w = new Walker(walls), [x, z] = place(h, (any() - 0.5) * h.w * 0.9, -any() * h.d)
    Object.assign(w, { x, z, foot: ground(x, z) + 0.1 })
    // Pushed out of furniture first, as in the game; then it walks about and looks everywhere.
    for (let i = 0; i < 20; i++) w.update(1 / 60, 0, 0)
    const watch = new Watch(walls); watch.outside = true; watch.out = 1
    for (let i = 0; i < 90; i++) {
      w.yaw += 0.11 * (n % 2 ? 1 : -1); w.pitch = sin(i / 9 + n) * 1.1
      w.update(1 / 60, 0, i % 30 < 15 ? 1 : 0)
      watch.update(w, 1 / 60)
      if (solid(w.x, w.eye, w.z, 0.03)) continue
      looks++
      assert.ok(!solid(watch.x, watch.eye, watch.z, 0.03), `${h.key}: in a wall at ${watch.x.toFixed(2)} ${watch.eye.toFixed(2)} ${watch.z.toFixed(2)}`)
      // Over the shoulder and back: nothing solid lies between the dog and the picture.
      const d = hypot(watch.x - w.x, watch.z - w.z), k = max(1, Math.ceil(d / 0.04))
      let shut = 0
      for (let j = 0; j <= k; j++) if (solid(w.x + (watch.x - w.x) * j / k, w.eye + (watch.eye - w.eye) * j / k, w.z + (watch.z - w.z) * j / k, -0.02)) shut++
      assert.ok(shut * d / k < 0.3, `${h.key}: ${shut} steps of wall in between`)
    }
  }
  assert.ok(looks > 12000, `${looks}`)
})

test('behind a ride it stays out of walls as well', () => {
  const rides = new Rides(walls), r = rides.get('truck'), any = dice(3), watch = new Watch(walls)
  watch.outside = true; watch.out = 1
  for (let n = 0; n < 400; n++) {
    const h = HOUSES[n % HOUSES.length], [x, z] = place(h, (any() - 0.5) * (h.w + 5), 2.2 + any() * 3), yaw = any() * 2 * PI
    Object.assign(r, { x, z, yaw, y: ground(x, z) }); r.pose()
    if (solid(x, r.y + 0.9, z, 0.15)) continue
    const w = { x, z, foot: r.y + 0.5, eye: r.y + 1.2, yaw: yaw + any() - 0.5, pitch: any() - 0.6, low: 0, ride: { car: r, seat: 0, sat: 1 } }
    watch.update(w, 1 / 60)
    assert.ok(!solid(watch.x, watch.eye, watch.z, 0.03), `${h.key} ${n}`)
  }
})

test('with its back to a wall one looks out of its own eyes, and the picture goes back slowly', () => {
  const wall = new Float32Array(0), x = 10, z = 60, y = ground(x, z)
  wall.blocks = new Blocks([[x - 3, z + 0.3, x + 3, z + 0.5, y - 1, y + 4, 0, 0]])
  const w = { x, z, foot: y, eye: y + 0.82, yaw: 0, pitch: 0, low: 0 }, watch = new Watch(wall)
  watch.outside = true
  for (let i = 0; i < 60; i++) watch.update(w, 1 / 60)
  assert.ok(!watch.shown && watch.z < z + 0.2)
  wall.blocks = new Blocks([])
  watch.update(w, 1 / 60)
  assert.ok(watch.back < 0.6, `${watch.back}`)
  for (let i = 0; i < 120; i++) watch.update(w, 1 / 60)
  assert.ok(watch.shown && watch.z > z + 2 && cos(watch.yaw) > 0.99)
})
