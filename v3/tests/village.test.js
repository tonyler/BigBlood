import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { HOUSES, STRIP, houseAt, housed, place, terra } from '../src/world/plan.js'
import { ground, shore } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Spots } from '../src/game/spots.js'
import { KINDS } from '../src/game/kinds.js'
import { level } from '../src/world/air.js'

const town = village(), walls = new Float32Array(0)
walls.blocks = new Blocks(town.solids)
const stand = (x, z, up = 0) => { const w = new Walker(walls); w.x = x; w.z = z; w.foot = ground(x, z) + up; return w }
// Walks towards a spot for some seconds; true once it is there.
function walk(w, x, z, seconds = 12) {
  for (let n = 0; n < seconds * 60; n++) {
    const dx = x - w.x, dz = z - w.z
    if (Math.hypot(dx, dz) < 0.25) return true
    w.yaw = Math.atan2(dx, -dz); w.update(1 / 60, 0, 1)
  }
  return false
}
const DOOR = { fire: -1.1, cottage: 0.9, garage: -0.9, karting: -1.2, paintball: -1.5, dodgeball: 1.3 }

test('one can walk in and out of every house', () => {
  assert.equal(HOUSES.length, 20)
  for (const h of HOUSES) {
    const d = DOOR[h.key] ?? 0, [ox, oz] = place(h, d, 1.7), [ix, iz] = place(h, d, -1.1), w = stand(ox, oz, 0.1)
    assert.ok(walk(w, ix, iz), `into ${h.key}: at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`)
    assert.equal(houseAt(w.x, w.z)?.key, h.key)
    assert.ok(w.foot > ground(w.x, w.z) - 0.02 && w.foot < 1.4, `${h.key} floor ${w.foot}`)
    assert.ok(walk(w, ox, oz), `out of ${h.key}`)
  }
})

test('house walls hold', () => {
  for (const h of HOUSES) {
    const [bx, bz] = place(h, -h.w / 2 + 0.5, 1.6), [ix, iz] = place(h, -h.w / 2 + 0.5, -2), w = stand(bx, bz, 0.1)
    walk(w, ix, iz, 3)
    assert.ok(housed(w.x, w.z) > 0, `${h.key} let someone through its wall`)
  }
})

test('every seat can be sat on and left again', () => {
  const spots = new Spots(town)
  assert.ok(spots.seats.length > 80)
  for (const chair of spots.seats) {
    const w = stand(chair.at[0], chair.at[2])
    w.foot = chair.at[1]
    const back = [w.x, w.z]
    spots.sit(w, chair)
    for (let n = 0; n < 40; n++) { spots.update(w, 1 / 60); w.update(1 / 60, 0, 1) }
    assert.ok(Math.hypot(w.x - chair.at[0], w.z - chair.at[2]) < 0.01 && Math.abs(w.foot - chair.at[1]) < 0.01)
    spots.rise(w)
    assert.deepEqual([w.x, w.z], back); assert.equal(w.ride, null)
  }
})

// At the bottom of the sea it is dry where the lost cities kept their air.
const dry = (x, y, z) => shore(x, z) > 1.2 || y < 0 && level(x, z, y) < y
test('everyone in the village is on dry land and has something to say', () => {
  assert.ok(town.folk.length >= 30)
  for (const f of town.folk) {
    assert.ok(f.name && f.lines.length && f.lines.every(l => l.length < 120), f.name)
    assert.ok(dry(...f.at), `${f.name} stands in water`)
  }
  for (const [kind, x, y, z] of town.wares) assert.ok(KINDS[kind] && y > ground(x, z, y + 0.3) - (y < 0 ? 0.2 : -0.05) && (dry(x, y, z) || y > 0.5), `${KINDS[kind]?.name} at ${x} ${z}`)
})

test('streets, runway and wild ground are told apart', () => {
  assert.equal(terra(STRIP.x, STRIP.z), 'road')
  assert.equal(terra(30, 70), 'grass')
  assert.equal(terra(0, 115), 'road')
})
