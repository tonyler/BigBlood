import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { BONE } from '../src/character/huahua.js'
import { Body, Doing } from '../src/character/moves.js'
import { ROOF } from '../src/game/cars.js'
import { Rides, near } from '../src/game/rides.js'
import { Walker } from '../src/game/walker.js'
import { Valley } from '../src/graphics/valley.js'
import { door, pillars, truck, wheel } from '../src/graphics/truck.js'
import { buggy, tyre } from '../src/graphics/buggy.js'
import { KIND } from '../src/world/plants.js'
import { ground, keep, shore, slope } from '../src/world/terrain.js'
import { fights } from './sheets.js'

const { sin, cos, abs, max, min, hypot, atan, atan2, PI } = Math
const none = new Float32Array(0)
const garage = () => { const walker = new Walker(none), rides = new Rides(none); return { walker, rides, truck: rides.get('truck') } }
const dice = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
const roof = back => ROOF.peak - (back < ROOF.at ? (ROOF.at - back) * ROOF.fall : (back - ROOF.at) * ROOF.rise)

test('the ears of whoever sits in front stay under the roof, on any bump', () => {
  const { truck } = garage()
  for (const weight of [-1, 0, 1]) {
    const body = new Body(0.37), any = dice(7), seat = truck.seats[0]
    body.fit(weight, [0, 0])
    const doing = { sit: 1, cab: 1 }
    let worst = 9
    for (let i = 0; i < 60 * 12; i++) {
      // Thrown about, and looking everywhere.
      body.update(1 / 60, { ...doing, wheel: sin(i / 20) * 0.5, look: sin(i / 31) * 1.2, nod: sin(i / 47) * 0.6 }, [(any() - 0.5) * 0.02, (any() - 0.5) * 0.02])
      if (i > 60) for (const k of 'LR') {
        const p = new Vector3(0.30 * (k === 'L' ? 1 : -1), 1.175, -0.02).applyMatrix4(body.matrices[BONE['tip' + k]]), y = p.y + seat[1]
        worst = min(worst, roof(seat[2] - p.z) - 0.04 - y)
        assert.ok(abs(seat[0] - p.x) < 0.946 - 0.36 * (y - 1), `ear beside the cab: ${p.x}`)
      }
    }
    assert.ok(worst > 0, `weight ${weight}: ear ${-worst} m through the roof`)
  }
})

test('it climbs steep hills, and mountains still stop it', () => {
  const { truck: t, walker } = garage(), any = dice(5), done = { hill: [0, 0], cliff: [0, 0] }
  walker.x = 500
  for (let n = 0; n < 60000 && (done.hill[1] < 24 || done.cliff[1] < 12); n++) {
    const x = any() * 230 - 115, z = any() * 280 - 110, [a, b] = slope(x, z), s = hypot(a, b)
    if (s < 0.35 || shore(x, z) < 1.4) continue
    const u = a / s, v = b / s, yaw = atan2(u, -v), X = x - u * 5, Z = z - v * 5
    let top = 0, clear = hypot(...slope(X, Z)) < 0.5 && shore(X, Z) >= 1.4
    for (let d = 0; d <= 12 && clear; d++) {
      const px = x + u * d, pz = z + v * d, k = keep(px, pz, 1.2)
      if (hypot(k[0] - px, k[1] - pz) > 0.01 || shore(px, pz) < 1.4) clear = false
      top = max(top, ground(px + u, pz + v) - ground(px, pz))
    }
    const deg = atan(top) * 180 / PI, bin = deg > 25 && deg < 40 ? done.hill : deg > 60 ? done.cliff : null
    if (!clear || !bin || bin[1] >= (bin === done.hill ? 24 : 12)) continue
    t.reset(); Object.assign(t, { x: X, z: Z, yaw, y: ground(X, Z) + 0.1, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0 }); t.pose(); t.asked[0] = 1e9
    let up = 0
    for (let i = 0; i < 120 * 8 && !up; i++) { t.tick(1 / 120, { gas: 1, aim: { yaw, pitch: 0 } }); if ((t.x - X) * u + (t.z - Z) * v > 15) up = 1 }
    bin[0] += up; bin[1]++
  }
  assert.ok(done.hill[1] >= 10 && done.hill[0] >= done.hill[1] * 0.8, `hills ${done.hill}`)
  assert.ok(done.cliff[1] >= 4 && done.cliff[0] <= done.cliff[1] * 0.5, `cliffs ${done.cliff}`)
})

test('plants lie down under it and get up again, corn hardly', () => {
  const car = { x: 0, z: 0, yaw: 0.7, y: ground(0, 0), half: 0.92, long: 2.2 }, right = [cos(0.7), sin(0.7)]
  const at = (kind, side) => [right[0] * side, ground(right[0] * side, right[1] * side), right[1] * side, 0.3, 1, 0.3, kind, 0]
  const v = new Float32Array([...at(KIND.grass, 0.3), ...at(KIND.corn, -0.5), ...at(KIND.grass, 1.35), ...at(KIND.corn, 4)])
  const field = { v, flat: new Float32Array(4), springs: new Float32Array(16), heavy: [car], crushed: [] }
  const go = seconds => { for (let i = 0; i < seconds * 60; i++) for (let k = 0; k < 4; k++) Valley.prototype.press.call(field, k * 8, v[k * 8 + 6], 1 / 60) }
  go(0.25)
  assert.ok(field.flat[0] > 0.95 && field.flat[1] > 0.95, `flat ${field.flat}`)
  assert.deepEqual([field.flat[2], field.flat[3], field.crushed.length], [0, 0, 1])
  assert.ok(field.springs[8] * right[0] + field.springs[9] * right[1] > 0.02, 'grass beside it leans away')
  car.x = 50
  go(4)
  assert.ok(field.flat[0] === 0 && field.flat[1] > 0.8)
})

test('no two sheets of the truck lie in the same plane, that would flicker', () => {
  assert.deepEqual(fights(k => { truck(k); pillars(k); for (const s of [1, -1]) door(s)(k) }), [])
  assert.deepEqual(fights(wheel), [])
  for (const draw of [buggy('f28a2e'), buggy('3fa7b8', true), tyre]) assert.deepEqual(fights(draw), [])
})

test('getting in and out by either door, no ear and no head comes through the roof', () => {
  const p = new Vector3()
  for (const seat of [0, 1]) for (const side of [-1, 1]) for (const weight of [-1, 1]) {
    const { walker, rides, truck } = garage(), body = new Body(0.37), doing = new Doing(), hand = { held: null, cues: 0, charge: 0, wears: '', pack: null }
    body.fit(weight, [0, 0])
    const at = truck.spot(side * 1.5, 0, 0.8)
    Object.assign(walker, { x: at[0], foot: at[1], z: at[2] })
    if (seat) truck.who[0] = 'x'
    assert.ok(rides.board(walker, truck, seat))
    let worst = 9, seen = 0
    const look = until => { for (let i = 0; i < 60 * 5 && !until(); i++) {
      rides.update(1 / 60, walker); walker.update(1 / 60, 0, 0)
      const d = doing.read(walker, hand, 1 / 60)
      body.update(1 / 60, d, null)
      const a = near((walker.ride?.yaw ?? walker.yaw) - truck.yaw)
      if (walker.ride) for (const [bone, x, y, z] of [['tipL', 0.30, 1.175, -0.02], ['tipR', -0.30, 1.175, -0.02], ['head', 0, 1.08, 0]]) {
        p.set(x, y, z).applyMatrix4(body.matrices[BONE[bone]])
        // The dog looks along its own z; the truck, along minus z.
        const [ox, oy, oz] = truck.local(walker.x, walker.foot, walker.z), px = ox - p.x * cos(a) + p.z * sin(a), pz = oz - p.z * cos(a) - p.x * sin(a), py = oy + p.y + body.hop
        if (abs(px) < 0.946 - 0.36 * (py - 1) && pz > -0.6 && pz < 0.7) { seen++; worst = min(worst, roof(pz) - py) }
      }
    } }
    look(() => walker.ride && !walker.ride.way)
    assert.ok(!walker.ride.way); for (let i = 0; i < 40; i++) rides.update(1 / 60, walker)
    rides.leave(walker); look(() => !walker.ride)
    assert.ok(!walker.ride && seen > 60)
    assert.ok(worst > 0.02, `seat ${seat}, side ${side}, weight ${weight}: ${-worst} m through the roof`)
  }
})
