import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { ground, pool, shore } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { CEILING, Rides } from '../src/game/rides.js'

const walls = new Float32Array(0)
walls.blocks = new Blocks(village().solids)
function garage() {
  const walker = new Walker(walls), rides = new Rides(walls), truck = rides.get('truck'), plane = rides.get('plane'), heard = []
  const go = (seconds, ask = {}) => {
    let top = 0
    for (let n = 0; n < seconds * 60; n++) {
      rides.update(1 / 60, walker, ask)
      for (const r of rides.list) heard.push(...r.events.splice(0).map(e => e[0]))
      const { car } = walker.ride ?? {}
      if (car) top = Math.max(top, Math.abs(car.speed))
      for (const r of rides.list) assert.ok([r.x, r.y, r.z, r.yaw, r.pitch, r.roll].every(Number.isFinite), 'numbers stay numbers')
    }
    return top
  }
  const put = (r, x, z, yaw = 0) => { Object.assign(r, { x, z, yaw, vx: 0, vz: 0, vy: 0, spin: 0, y: ground(x, z) }); r.asked[0] = 1e9 }
  return { walker, rides, truck, plane, heard, go, put }
}
const GRASS = [20, 66, Math.PI / 2]

test('the truck drives, brakes and lets its driver out on free ground', () => {
  const { walker, rides, truck, go } = garage()
  go(0.5)
  assert.equal(truck.doors().length > 0, true)
  assert.ok(rides.board(walker, truck, 0))
  assert.equal(rides.board(walker, truck, 0), false)
  const x = truck.x, top = go(4, { gas: 1 })
  assert.ok(top > 9 && top < 18, `top speed ${top}`)
  assert.ok(x - truck.x > 20, 'it went west, the way it looked')
  assert.equal(rides.leave(walker), 'Slow down first')
  go(4, { brake: 1 })
  assert.ok(Math.abs(truck.speed) < 0.2)
  assert.equal(rides.leave(walker), '')
  const away = Math.hypot(walker.x - truck.x, walker.z - truck.z)
  assert.ok(away > 0.9 && away < 4, `beside it, ${away} m`)
  assert.equal(truck.who[0], null)
})

test('on grass it spins its wheels, slides and gets dirty; the lake washes it', () => {
  const { walker, rides, truck, go, put } = garage()
  rides.board(walker, truck, 0)
  const road = go(2.5, { gas: 1 })
  put(truck, ...GRASS); truck.mud = 0
  go(0.8, { gas: 1 }); const slip = truck.slip, meadow = go(1.7, { gas: 1 })
  assert.ok(meadow < road * 0.88, `grass ${meadow}, road ${road}`)
  assert.ok(slip > 0.5, `wheels spin ${slip}`)
  let side = 0
  for (let n = 0; n < 12; n++) { go(0.1, { gas: 1, steer: 1 }); side = Math.max(side, truck.drift) }
  assert.ok(side > 0.8, `it drifts ${side}`)
  assert.ok(truck.mud > 0.03, `mud ${truck.mud}`)
  // Any place at the water's edge will do.
  let spot
  for (let x = -150; x < 150 && !spot; x += 2) for (let z = -150; z < 150 && !spot; z += 2) if (shore(x, z) < 0.9 && ground(x, z) < pool(x, z) - 0.4) spot = [x, z]
  put(truck, ...spot); const mud = truck.mud = 0.6
  go(3)
  assert.ok(truck.mud < mud - 0.2, 'washed')
})

test('it turns where it is steered, and houses stop it', () => {
  const { walker, rides, truck, go, put, heard } = garage()
  rides.board(walker, truck, 0)
  put(truck, ...GRASS)
  go(1.5, { gas: 0.6 }); const yaw = truck.yaw
  go(0.8, { gas: 0.5, steer: 1 })
  assert.ok(truck.yaw > yaw + 0.2, `right is right ${[yaw, truck.yaw]}`)
  // Straight at the garage's wall.
  put(truck, 49, 107.2, Math.PI)
  go(4, { gas: 1 })
  assert.ok(heard.includes('crash') || Math.abs(truck.speed) < 6, `${[truck.x, truck.z, truck.speed]}`)
  assert.ok(Math.hypot(truck.x - 49, truck.z - 107.2) < 45)
})

test('the plane takes off, turns, comes down on the strip and lets its pilot out', () => {
  const { walker, rides, plane, go, heard } = garage()
  rides.board(walker, plane, 0)
  go(3, { gas: 1 }); walker.pitch = 0.3; go(3, { gas: 1 })
  assert.ok(plane.flying && heard.includes('lift'), 'in the air')
  assert.ok(plane.y - ground(plane.x, plane.z) > 5)
  assert.equal(rides.leave(walker), 'Land first')
  const yaw = plane.yaw
  walker.yaw -= 1.2; go(2.5)
  assert.ok(plane.yaw < yaw - 0.7, `it goes where one looks: ${plane.yaw}`)
  // Lined up before the strip, a little too high.
  Object.assign(plane, { x: -95, z: 161, y: ground(-50, 161) + 7, yaw: Math.PI / 2, roll: 0, path: 0, s: 12.5, power: 0.25, flying: true, wreck: 0 })
  walker.yaw = Math.PI / 2; walker.pitch = -0.12
  go(14, { gas: -1 })
  assert.ok(!plane.flying && !heard.includes('wreck'), `down: ${heard} ${plane.y}`)
  assert.ok(Math.abs(plane.z - 161) < 9, `on the strip ${plane.z}`)
  assert.ok(plane.speed < 1, `stands ${plane.speed}`)
  assert.equal(rides.leave(walker), '')
})

test('it never leaves the valley, and a crash gives a new plane', () => {
  const { walker, rides, plane, go, heard } = garage()
  rides.board(walker, plane, 0)
  go(3, { gas: 1 }); walker.pitch = 0.5
  let far = 0, high = 0
  for (let n = 0; n < 60 && !heard.includes('wreck'); n++) { go(1, { gas: 1 }); if (plane.y > 60) walker.pitch = 0.1; far = Math.max(far, Math.abs(plane.x), Math.abs(plane.z)); high = Math.max(high, plane.y) }
  assert.ok(far < 215 && high < CEILING + 12, `far ${far}, high ${high}`)
  if (!heard.includes('wreck')) plane.crash()
  go(5)
  assert.ok(heard.includes('wreck') && heard.includes('fresh'))
  assert.ok(Math.hypot(plane.x - plane.home[0], plane.z - plane.home[1]) < 1)
  assert.equal(walker.ride.car, plane)
})

test('friends see the same ride: it packs into a few numbers', () => {
  const a = garage(), b = garage()
  for (const kind of ['truck', 'plane']) {
    a.rides.board(a.walker, a.rides.get(kind), 0); a.go(2.5, { gas: 1, steer: 0.3 })
    const one = a.rides.get(kind), two = b.rides.get(kind)
    two.unpack(one.pack())
    assert.deepEqual(two.pack(), one.pack())
    a.go(5, { gas: 0, brake: 1 }); one.who[0] = null; a.walker.ride = null
  }
})

test('nobody is run over: a push up in the air', () => {
  const { walker, rides, truck, go, put } = garage()
  put(truck, ...GRASS); truck.vx = 9; truck.y = ground(20, 66)
  walker.x = truck.x + 3; walker.z = truck.z; walker.foot = ground(walker.x, walker.z)
  let rise = 0
  for (let n = 0; n < 40; n++) { go(1 / 60); rise = Math.max(rise, walker.rise) }
  assert.ok(rise > 2)
})
