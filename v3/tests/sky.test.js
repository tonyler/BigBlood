import test from 'node:test'
import assert from 'node:assert/strict'
import { Walker } from '../src/game/walker.js'
import { KO } from '../src/game/ragdoll.js'
import { village } from '../src/world/village.js'
import { Blocks } from '../src/world/blocks.js'
import { ground } from '../src/world/terrain.js'

const up = (x, z, high, v = [0, 0, 0], walls) => { const w = new Walker(walls); w.yaw = 0; Object.assign(w, { x, z, foot: ground(x, z) + high }); w.dives(v, true); return w }
const fly = (w, side, ahead, most = 60 * 40) => { let n = 0; for (; n < most && w.dive; n++) w.update(1 / 60, side, ahead); return n / 60 }

test('on the wind it steers, and W is quicker than S', () => {
  const by = (side, ahead) => { const w = up(-10, 30, 90); return [fly(w, side, ahead), w] }
  const [still] = by(0, 0), [fast, on] = by(0, 1), [slow] = by(0, -1), [, right] = by(1, 0)
  assert.ok(fast < still && still < slow && slow < 9, [fast, still, slow] + '')
  assert.ok(on.z < 30 - 12 && right.x > -10 + 6, 'it goes where it is told')
  assert.ok(on.tumble && on.oofs === 1 && on.oof === KO.splat, 'limp only on the ground')
})
test('a splat hops once, and it lies near where it fell', () => {
  const w = up(-10, 30, 90); fly(w, 0, 0)
  const x = w.x, z = w.z, floor = w.foot; let top = 0, n = 0
  for (; w.tumble && n < 60 * 20; n++) { w.update(1 / 60, 0, 0); top = Math.max(top, w.foot - floor) }
  assert.ok(top < 2.2 && Math.hypot(w.x - x, w.z - z) < 6 && n < 60 * 12, [top, n / 60] + '')
  assert.ok(Math.abs(w.foot - ground(w.x, w.z)) < 0.3 && w.oofs === 1)
})
test('under a parachute it comes down slowly, on its feet', () => {
  const w = up(-10, 30, 60)
  for (let n = 0; n < 60; n++) w.update(1 / 60, 0, 0)
  w.dive.open('chute')
  const time = fly(w, 0, 0)
  assert.ok(time > 6 && time < 25, time + ' s'); assert.ok(!w.tumble && !w.oofs && w.grounded)
  for (let n = 0; n < 60; n++) w.update(1 / 60, 0, 0)
  assert.ok(Math.abs(w.foot - ground(w.x, w.z)) < 0.05 && Math.hypot(...w.go) < 0.005)
})
test('wherever it falls it gets up again: on roofs, slopes and in the water', () => {
  let seed = 7, wet = 0; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, walls = new Float32Array(0); walls.blocks = new Blocks(village().solids)
  for (let k = 0; k < 60; k++) {
    const w = up(random() * 220 - 110, random() * 220 - 60, 15 + random() * 60, [random() * 50 - 25, random() * 8 - 4, random() * 50 - 25], walls), side = random() * 2 - 1, ahead = random() * 2 - 1
    let n = 0
    for (; n < 60 * 40 && (w.dive || w.tumble || n < 5); n++) w.update(1 / 60, side, ahead)
    assert.ok(n < 60 * 40 && [w.x, w.foot, w.z].every(Number.isFinite), k + ' never came down')
    for (let i = 0; i < 90; i++) w.update(1 / 60, 0, 0)
    assert.ok(w.foot > ground(w.x, w.z) - 0.3, k + ' under the ground'); wet += w.swimming
  }
})
