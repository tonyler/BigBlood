import test from 'node:test'
import { bars, boat, jet, motor, screen } from '../src/graphics/boats.js'
import { fights } from './sheets.js'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { ground, pool, shore } from '../src/world/terrain.js'
import { JETTY, RAMP } from '../src/world/harbour.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Rides } from '../src/game/rides.js'

const walls = new Float32Array(0)
walls.blocks = new Blocks(village().solids)
const EAST = Math.PI / 2
function harbour() {
  const walker = new Walker(walls), rides = new Rides(walls), boats = rides.list.filter(r => r.family === 'boat' && !r.spare), heard = []
  const go = (seconds, ask = {}, each) => {
    for (let n = 0; n < seconds * 60; n++) {
      rides.update(1 / 60, walker, ask)
      for (const r of rides.list) heard.push(...r.events.splice(0).map(e => e[0]))
      for (const r of boats) assert.ok([r.x, r.y, r.z, r.yaw, r.pitch, r.roll, r.vx, r.vz].every(Number.isFinite), 'numbers stay numbers')
      each?.(n / 60)
    }
  }
  const put = (r, x, z, yaw = 0, speed = 0) => { r.home = [x, z, yaw]; r.reset(); r.vx = speed * Math.sin(yaw); r.vz = -speed * Math.cos(yaw); walker.yaw = yaw; walker.pitch = 0 }
  const board = (r, seat = 0) => { const ok = rides.board(walker, r, seat); if (ok) go(3); return ok }
  return { walker, rides, boats, jet: rides.get('jet'), boat: rides.get('boat'), heard, go, put, board }
}

test('every boat lies afloat, level and still where it waits', () => {
  const { boats, go } = harbour()
  assert.equal(boats.length, 5)
  go(8)
  for (const r of boats) {
    assert.ok(shore(r.x, r.z) < 1.25 && ground(r.x, r.z) < r.y - 0.1, `${r.name} has water under it: ${r.x} ${r.z}`)
    assert.ok(Math.abs(r.y + r.make.draft - pool(r.x, r.z)) < 0.12, `${r.name} floats at ${r.y}`)
    assert.ok(Math.abs(r.pitch) < 0.06 && Math.abs(r.roll) < 0.06)
    assert.ok(Math.hypot(r.x - r.home[0], r.z - r.home[1]) < 0.3, 'nothing pushes it away')
    assert.ok(r.calm > 1, 'and it rests')
  }
})

test('from the jetty into every seat, and back onto the jetty', () => {
  for (const [kind, seat] of [['jet', 0], ['jet', 1], ['boat', 0], ['boat', 1], ['boat', 2], ['boat', 3]]) {
    const { walker, rides, boats, go } = harbour(), r = boats.find(r => r.kind === kind), side = Math.sign(JETTY.z - r.z)
    Object.assign(walker, { x: r.x, z: JETTY.z - side * (JETTY.half - 0.35), foot: JETTY.high })
    const door = r.doors().map(d => Math.hypot(d.at[0] - walker.x, d.at[2] - walker.z))
    assert.ok(Math.min(...door) < 1.3, `${kind} is in reach from the jetty: ${door}`)
    assert.ok(rides.board(walker, r, seat))
    let least = 9
    go(3, {}, () => { least = Math.min(least, walker.foot) })
    assert.ok(least > 0.3, `${kind} ${seat}: nobody gets wet on the way: ${least}`)
    assert.ok(!walker.ride.way)
    rides.leave(walker); go(2)
    assert.equal(walker.ride, null)
    assert.ok(Math.abs(walker.foot - JETTY.high) < 0.05 && Math.abs(walker.z - JETTY.z) < JETTY.half, `${kind} ${seat} steps onto the jetty: ${walker.x} ${walker.foot} ${walker.z}`)
  }
})

test('they run, lean, turn and stop', () => {
  for (const [kind, least, most] of [['jet', 17, 24], ['boat', 12, 19]]) {
    const { walker, boats, go, put, board } = harbour(), r = boats.find(r => r.kind === kind)
    assert.ok(board(r)); put(r, 480, 200, EAST)
    go(6, { gas: 1 })
    assert.ok(r.speed > least && r.speed < most, `${kind} runs ${r.speed}`)
    assert.ok(Math.abs(r.yaw - EAST) < 0.1, 'straight on')
    const yaw = r.yaw
    let lean = 0
    go(1.5, { gas: 1, steer: 1 }, () => { lean = Math.max(lean, r.roll) })
    assert.ok(r.yaw - yaw > 0.7, `${kind} turns right: ${r.yaw - yaw}`)
    assert.ok(lean > 0.08 && lean < 0.6, `and leans into it: ${lean}`)
    go(1.5, {}); const fast = r.speed
    assert.ok(fast > 4, 'it glides on')
    go(4, { brake: 1 })
    assert.ok(Math.abs(r.speed) < 1, `it stops: ${r.speed}`)
    go(3, { gas: -1 })
    assert.ok(r.speed < -2, `and goes back: ${r.speed}`)
    assert.ok(Math.abs(walker.x - r.x) < 1.5)
  }
})

test('it slides up the beach, and can be pushed off again', () => {
  for (const kind of ['jet', 'boat']) {
    const { boats, go, put, board, heard } = harbour(), r = boats.find(r => r.kind === kind)
    assert.ok(board(r)); put(r, 440, 150, -EAST)
    go(5, { gas: 1 })
    assert.ok(r.aground && ground(r.x, r.z) > 0.1, `${kind} lies on the sand at ${r.x}`)
    assert.ok(r.x > 380, 'but not far up')
    go(1, {}); const x = r.x
    go(2, {})
    assert.ok(Math.abs(r.x - x) < 0.05, 'it lies still')
    go(16, { gas: -1 })
    assert.ok(shore(r.x, r.z) < 0.2, `${kind} is afloat again: ${r.x}`)
    assert.ok(!heard.includes('NaN'))
  }
})

test('over the ramp it flies and comes down with a splash', () => {
  for (const kind of ['jet', 'boat']) {
    const { boats, go, put, board, heard } = harbour(), r = boats.find(r => r.kind === kind)
    assert.ok(board(r)); put(r, RAMP.x - 40, RAMP.z + 0.3, EAST, 12); r.x = RAMP.x - 25; heard.length = 0
    let top = 0, air = 0
    go(5, { gas: 1 }, () => { top = Math.max(top, r.y); air = Math.max(air, r.air) })
    assert.ok(r.x > RAMP.x + 15, `${kind} gets over it: ${r.x}`)
    assert.ok(top > 1.5 && air > 0.5, `${kind} flies: ${top} m high, ${air} s`)
    assert.ok(heard.includes('splash') && !heard.includes('crash'), heard.join())
  }
})

test('the jetty, the back of the ramp and a steep bank stop it', () => {
  const { boats, go, put, board, heard } = harbour(), r = boats[1]
  assert.ok(board(r)); put(r, 428, 98, Math.PI)
  heard.length = 0; go(4, { gas: 1 })
  assert.ok(r.z < JETTY.z - JETTY.half - 0.5, `it stays on its side of the jetty: ${r.z}`)
  assert.ok(heard.includes('crash'))
  put(r, RAMP.x + 22, RAMP.z, -EAST)
  go(4, { gas: 1 })
  assert.ok(r.x > RAMP.x + RAMP.long / 2, `the high end is a wall: ${r.x}`)
})

test('round and round the lake and down the river it stays in one piece', () => {
  for (const [i, x, z] of [[3, -60, 88], [4, -580, 6]]) {
    const { boats, go, put, board } = harbour(), r = boats[i]
    assert.ok(board(r)); put(r, x, z, 0)
    let deepest = 9, n = 0
    go(60, { gas: 1 }, t => { if (n++ % 90 === 0) r.home[2] = 0; deepest = Math.min(deepest, r.y - ground(r.x, r.z)); if (r.aground && t % 3 < 0.02) r.yaw += 2 })
    assert.ok(deepest > -0.5, `never into the ground: ${deepest}`)
  }
})

test('out at sea one gets off into the water, and friends see the same boat', () => {
  const { walker, rides, boats, go, put, board } = harbour(), r = boats[1], other = boats[2]
  assert.ok(board(r)); put(r, 520, 220, 0); go(2)
  rides.leave(walker); go(2)
  assert.equal(walker.ride, null)
  assert.ok(Math.abs(walker.foot - (pool(walker.x, walker.z) - 0.6)) < 0.05, `it swims: ${walker.foot}`)
  assert.ok(board(r), 'and climbs on again'); go(3, { gas: 1, steer: 0.5 })
  other.unpack(Float32Array.from(r.pack())); other.ghost(1 / 60)
  assert.ok(Math.abs(other.speed - r.speed) < 0.01 && Math.abs(other.roll - r.roll) < 0.001)
})

test('no two sheets of the boats lie in the same plane, that would flicker', () => {
  for (const [name, draw] of Object.entries({ jet: jet('e8574a'), bars, boat: boat('2fa3a0'), motor: motor('2fa3a0'), screen })) assert.deepEqual(fights(draw), [], name)
})
