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
const DOOR = { tackle: 1.2, fire: -1.1, cottage: 0.9, garage: -0.9, karting: -1.2, paintball: -1.5, dodgeball: 1.3 }

test('one can walk in and out of every house', () => {
  assert.equal(HOUSES.length, 27)
  for (const h of HOUSES) {
    const d = DOOR[h.key] ?? 0, [ox, oz] = place(h, d, 1.7), [ix, iz] = place(h, d, -1.1), w = stand(ox, oz, 0.1)
    assert.ok(walk(w, ix, iz), `into ${h.key}: at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`)
    assert.equal(houseAt(w.x, w.z)?.key, h.key)
    assert.ok(w.foot > ground(w.x, w.z) - 0.02 && w.foot < 1.4, `${h.key} floor ${w.foot}`)
    assert.ok(walk(w, ox, oz), `out of ${h.key}`)
  }
})

// Where the stairs are (their middle, and which way round them the landing lies).
const STAIRS = { inn: [-5.13, -3.7], bakery: [4.12, -3.2], clubhouse: [-4.62, -3.7], lodge: [4.12, -3.2], post: [-4.12, -3.2] }
test('the houses of the market have rooms upstairs, and one can walk there and back', () => {
  for (const [key, [x, z]] of Object.entries(STAIRS)) {
    const h = HOUSES.find(h => h.key === key), at = (x, z) => place(h, x, z), w = stand(...at(0, -1.1), 0.1), low = w.foot
    const go = (x, z) => assert.ok(walk(w, ...at(x, z)), `${key} to ${x} ${z}: at ${w.x.toFixed(2)} ${w.z.toFixed(2)} ${w.foot.toFixed(2)}`)
    const side = x - Math.sign(x) * 1.15
    go(side, -2.4); go(x, -2.6); go(x, -5.9)
    assert.ok(w.foot > low + 1 && w.foot < low + 2, `${key}: halfway up at ${w.foot}`)
    go(x, z - 5.05); assert.ok(Math.abs(w.foot - low - 3) < 0.1, `${key}: upstairs at ${w.foot}`)
    assert.equal(houseAt(w.x, w.z, w.foot)?.key, key)
    if (key === 'clubhouse' || key === 'lodge') {     // out on the balcony, whose rail holds
      const free = key === 'lodge' ? 2.4 : -1.2
      go(free, -8.6); go(free, -1.2); go(0, -1.2); go(0, 0.9); assert.ok(Math.abs(w.foot - low - 3) < 0.15, `balcony ${w.foot}`)
      walk(w, ...at(0, 5), 2); assert.ok(w.foot > low + 2.8, 'the rail of the balcony holds')
      go(0, 0.7); go(0, -1.2); go(free, -1.2); go(free, -8.6); go(x, z - 5.05)
    }
    go(x, -2.6); assert.ok(Math.abs(w.foot - low) < 0.1, `${key}: down again at ${w.foot}`)
  }
})

test('the jetty at the lake carries', () => {
  const w = stand(-36, 71.5, 0.1)
  assert.ok(walk(w, -36, 83.4), `at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`); assert.ok(w.foot > 0.9 && ground(w.x, w.z) < 0, `${w.foot} over ${ground(w.x, w.z)}`)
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
  assert.equal(terra(26, 130), 'grass')
  assert.equal(terra(0, 115), 'road')
})
