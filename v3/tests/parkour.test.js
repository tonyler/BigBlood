import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { HOUSES, place } from '../src/world/plan.js'
import { Blocks, topAt, wayOut } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { PARACHUTE } from '../src/game/kinds.js'

const town = village(), walls = new Float32Array(0), DT = 1 / 60
walls.blocks = new Blocks(town.solids)
const stand = (x, z, foot, yaw = 0) => Object.assign(new Walker(walls), { x, z, foot, yaw })
const go = (w, n, side = 0, ahead = 0, sprint = 0, each) => { for (let i = 0; i < n; i++) { w.sprint = sprint; w.update(DT, side, ahead); each?.(i) } return w }
// One block on bare ground, for the moves.
function yard(...blocks) { const walls = new Float32Array(0); walls.blocks = new Blocks(blocks); return Object.assign(new Walker(walls), { x: 41, z: 112, foot: 1, yaw: 0 }) }

test('every roof carries a dog, anywhere on it, and it can walk from end to end', () => {
  for (const h of HOUSES) {
    let high = 0, walked = 0
    for (const [a, b] of [[0.2, 0.2], [0.5, 0.35], [0.8, 0.5], [0.35, 0.8], [0.65, 0.65]]) {
      const [x, z] = place(h, (a - 0.5) * h.w, -b * h.d), top = Math.max(...walls.blocks.near(x, z).filter(o => wayOut(o, x, z, 0.1)).map(o => topAt(o, x, z))), w = go(stand(x, z, top + 0.4), 60)
      assert.ok(w.grounded && !w.tumble && w.foot > 3.6, `${h.key}: fell to ${w.foot.toFixed(2)} at ${a} ${b}`)
      high = Math.max(high, w.foot)
      for (const yaw of [0, 1.57, 3.14, 4.71]) {
        const r = go(stand(w.x, w.z, w.foot, yaw), 50, 0, 1)
        assert.ok(r.foot > 3 || !r.grounded || r.foot < 1.4, `${h.key}: inside the house at ${r.foot}`)
        if (r.foot > 3.4 && Math.hypot(r.x - w.x, r.z - w.z) > 1.2) walked++
      }
    }
    assert.ok(walked >= 12, `${h.key}: only ${walked} of 20 walks went anywhere`)
  }
})
test('the trampolines in the alleys reach a roof', () => {
  // Those of the hamlets are other games, and hamlets.test.js plays them.
  const springs = town.solids.filter(b => b.bounce && b[5] < 1.5 && Math.hypot(b[0], b[1] - 105) < 60); assert.ok(springs.length >= 6)
  for (const b of springs) {
    const x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2
    const lands = Array.from({ length: 16 }, (_, i) => {
      const w = stand(x, z, b[5] + 0.8, i * Math.PI / 8); let up = false
      go(w, 20); go(w, 160, 0, 0, 1, () => { up ||= w.rise > 0 })
      // Goes for it on the way up, as one does.
      for (let n = 0; n < 200 && !(w.foot > b[5] + 1.6 && w.rise > 0); n++) go(w, 1)
      go(w, 110, 0, 1, 1); return up && w.foot > 3.3
    })
    assert.ok(lands.some(Boolean), `no roof from the one at ${x} ${z}`)
  }
})
test('paws catch an edge that is too high to step on, and pull up', () => {
  const w = yard([39, 108, 43, 110.6, 0, 2.6]); let edge = false            // 1.6 m high: a jump is 0.88
  go(w, 10, 0, 1); w.jump = true
  go(w, 90, 0, 1, 0, () => { edge ||= !!w.vault })
  assert.ok(edge && w.grounded && Math.abs(w.foot - 2.6) < 0.05, `${w.foot}`)
  const no = yard([39, 108, 43, 110.6, 0, 3.6]); go(no, 10, 0, 1); no.jump = true; go(no, 90, 0, 1)
  assert.ok(no.foot < 1.3, 'not up a wall of 2.6 m')
})
test('a second jump is a dive that goes further, once a jump', () => {
  const far = twice => { const w = yard(); go(w, 40, 0, 1, 1); const z = w.z; w.jump = true; go(w, 20, 0, 1, 1); if (twice) w.jump = true; let n = 0; do go(w, 1, 0, 1, 1); while (!w.grounded && ++n < 200); return z - w.z }
  const a = far(false), b = far(true)
  assert.ok(b > a + 0.8 && b < a + 4, `${a} against ${b}`)
})
test('hammering on jump gives one dive a jump, and a moment of rest after it', () => {
  // Held down forever: every dive needs a jump of its own, and it lies and gets up in between.
  const w = yard(), when = []; let jumps = 0
  for (let n = 0; n < 60 * 8; n++) {
    if (n % 3 === 0) w.jump = true
    const rise = w.rise, was = w.leap
    w.yaw = n < 200 ? 0 : Math.PI; go(w, 1, 0, 1, 1)
    if (w.leap === 1 && was < 1) when.push([n / 60, jumps]); if (rise < 1 && w.rise > 4 && !w.leap) jumps++
  }
  assert.ok(when.length > 1, 'it can dive again')
  for (let k = 1; k < when.length; k++) { assert.ok(when[k][0] - when[k - 1][0] > 1.2, `dives at ${when.map(d => d[0].toFixed(2))}`); assert.ok(when[k][1] > when[k - 1][1], 'no dive without a new jump') }
  // Running off an edge after a dive is no jump.
  const off = yard([39, 108, 43, 112, 0, 2.6]); Object.assign(off, { x: 41, z: 111, foot: 2.6, leapt: true }); go(off, 5)
  while (off.grounded) go(off, 1, 0, 1, 1); off.jump = true; off.late = 0; go(off, 3, 0, 1, 1); assert.equal(off.leap, 0)
})
test('a jump asked for a moment too early or too late still counts', () => {
  const late = yard([39, 111, 43, 114, 0, 2]); late.foot = 2; go(late, 5)
  while (late.z > 110.95) go(late, 1, 0, 1, 1); while (late.grounded) go(late, 1, 0, 1, 1)
  late.jump = true; go(late, 2, 0, 1, 1); assert.ok(late.rise > 3, 'just off the edge')
  const early = yard(); early.jump = true; go(early, 2); while (early.rise > -4) go(early, 1)
  early.jump = true; early.leapt = true; let again = 0; go(early, 14, 0, 0, 0, () => { again = Math.max(again, early.rise) }); assert.ok(again > 3, 'just before the ground')
})
test('one starts beside the truck, in the open, with parachutes at hand', () => {
  const [x, z] = [53.4, 105], truck = town.solids
  assert.ok(!truck.some(b => wayOut(b, x, z, 0.4) && b[4] < 2 && b[5] > 1.35), 'in a wall')
  assert.ok(town.wares.filter(([k, a, , b]) => k === PARACHUTE && Math.hypot(a - x, b - z) < 8).length >= 2)
})
