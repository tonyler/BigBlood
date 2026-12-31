import { REACH } from '../src/world/lands.js'
import test from 'node:test'
import { KO } from '../src/game/ragdoll.js'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { ground, pool, shore } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { CEILING, LINE, Rides } from '../src/game/rides.js'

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
  // Climbing in and out takes a moment.
  const board = (r, seat = 0) => { const ok = rides.board(walker, r, seat); if (ok) go(3); return ok }
  const put = (r, x, z, yaw = 0) => { Object.assign(r, { x, z, yaw, vx: 0, vz: 0, vy: 0, spin: 0, y: ground(x, z) }); r.asked[0] = 1e9; if (walker.ride?.car === r) walker.yaw = yaw }
  return { walker, rides, truck, plane, heard, go, put, board }
}
const GRASS = [24, 140, Math.PI / 2]

test('the truck drives, brakes and lets its driver out on free ground', () => {
  const { walker, rides, truck, go, board } = garage()
  go(0.5)
  assert.equal(truck.doors().length > 0, true)
  assert.ok(board(truck))
  assert.equal(rides.board(walker, truck, 0), false)
  const x = truck.x, top = go(4, { gas: 1 })
  assert.ok(top > 12 && top < 21, `top speed ${top}`)
  assert.ok(x - truck.x > 20, 'it went west, the way it looked')
  go(4, { brake: 1 })
  assert.ok(Math.abs(truck.speed) < 0.2)
  rides.leave(walker)
  assert.ok(walker.ride.way.out, 'it climbs out')
  go(2)
  assert.equal(walker.ride, null)
  const away = Math.hypot(walker.x - truck.x, walker.z - truck.z)
  assert.ok(away > 0.9 && away < 4, `beside it, ${away} m`)
  assert.equal(truck.who[0], null)
})

test('on grass it spins its wheels, slides and gets dirty; the lake washes it', () => {
  const { walker, rides, truck, go, put, board } = garage()
  board(truck)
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
  for (let x = -150; x < 150 && !spot; x += 2) for (let z = -150; z < 150 && !spot; z += 2) if (shore(x, z) < 0.9 && ground(x, z) < pool(x, z) - 0.4 && rides.list.every(r => Math.hypot(r.x - x, r.z - z) > 6)) spot = [x, z]
  put(truck, ...spot); const mud = truck.mud = 0.6
  go(3)
  assert.ok(truck.mud < mud - 0.2, 'washed')
})

test('it turns where it is steered, and houses stop it', () => {
  const { walker, rides, truck, go, put, heard, board } = garage()
  board(truck)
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
  const { walker, rides, plane, go, heard, board } = garage()
  board(plane)
  go(3, { gas: 1 }); walker.pitch = 0.3; go(3, { gas: 1 })
  assert.ok(plane.flying && heard.includes('lift'), 'in the air')
  assert.ok(plane.y - ground(plane.x, plane.z) > 5)
  const yaw = plane.yaw
  walker.yaw -= 1.2; go(2.5)
  assert.ok(plane.yaw < yaw - 0.7, `it goes where one looks: ${plane.yaw}`)
  // Over the hill and down to the strip.
  Object.assign(plane, { x: -110, z: 161, y: 28, yaw: Math.PI / 2, roll: 0, path: 0, s: 11, power: 0.1, flying: true })
  walker.yaw = Math.PI / 2; walker.pitch = -0.4
  go(14, { gas: -1 })
  assert.ok(!plane.flying && !heard.includes('wreck'), `down: ${heard} ${plane.y}`)
  assert.ok(Math.abs(plane.z - 161) < 9, `on the strip ${plane.z}`)
  assert.ok(plane.speed < 1, `stands ${plane.speed}`)
  rides.leave(walker); assert.ok(walker.ride.way.out)
})

test('the plane never flies too high and never goes into the ground', () => {
  const { walker, rides, plane, go, board, heard } = garage()
  board(plane)
  // Off it goes from all over the valley, at whatever is there.
  let seed = 7
  const any = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let n = 0; n < 60; n++) {
    plane.reset(); plane.dents = n % 3
    // Every third one far out, where the two sides of the world meet.
    const far = n % 3 ? 0 : 1560, x = any() * 300 - 150 + (n % 2 ? far : 0) * (n % 4 < 2 ? 1 : -1), z = any() * 300 - 150 + (n % 2 ? 0 : far) * (n % 4 < 2 ? 1 : -1), yaw = any() * 6.28, up = 3 + any() * 30
    Object.assign(plane, { x, z, y: Math.max(ground(x, z), pool(x, z)) + up, yaw, path: 0, s: 14, power: 0.9, flying: true })
    walker.yaw = yaw; walker.pitch = 0.3 - any() * 1.2
    let deepest = 0
    for (let k = 0; k < 60 * 9; k++) {
      go(1 / 60, { gas: 1 }); plane.pose()
      for (const [a, b, c] of [[0, 0.95, -2.3], [0, 0.62, 2.7], [-2.85, 0.8, -0.35], [2.85, 0.8, -0.35], [-3.3, 1.95, -0.55], [3.3, 1.95, -0.55], [0, 0.95, 0]]) { const [px, py, pz] = plane.spot(a, b, c); deepest = Math.max(deepest, ground(px, pz) - py) }
      assert.ok(Math.abs(plane.x) < REACH + 400 && Math.abs(plane.z) < REACH + 400 && plane.y < CEILING + 12, `${[plane.x, plane.y, plane.z]}`)
    }
    assert.ok(deepest < 0.35, `flight ${n} from ${[x, z, yaw].map(Math.round)}: ${deepest} m in the ground, ${heard.slice(-6)}`)
  }
})

test('a first crash dents it, the third wrecks it, and nobody is taken home', () => {
  const { walker, rides, plane, go, board, heard } = garage()
  board(plane)
  for (let n = 1; n <= 3; n++) {
    Object.assign(plane, { x: -10, z: 20, y: ground(-10, 20) + 12, yaw: 0, path: -0.9, s: 13, power: 0.6, flying: true, loose: false, sore: 0 }); walker.yaw = 0; walker.pitch = -1.2
    plane.crash()
    go(12)
    assert.equal(plane.dents, n)
    assert.equal(plane.loose, false, 'it comes to rest')
    assert.ok(Math.abs(plane.roll) < 0.6 && Math.abs(plane.pitch) < 0.6, 'the right way up')
    assert.ok(Math.hypot(plane.x + 10, plane.z - 20) < 30, 'where it fell')
    assert.equal(walker.ride.car, plane)
    assert.equal(!!plane.wreck, n === 3)
  }
  assert.ok(heard.includes('wreck') && !heard.includes('fresh'))
  rides.leave(walker); assert.ok(walker.ride.way.out); go(2)
  assert.equal(walker.ride, null)
  assert.equal(plane.doors().length, 0)
  // Far away and alone for a while, the wreck is cleared away.
  walker.x = 40; walker.z = 120; go(1)
  assert.equal(plane.dents, 3, 'not at once')
  plane.since -= 55; go(1)                    // the clock on the wall, not the one of the game
  assert.equal(plane.dents, 0)
})

test('in the lake one can get out of both, and swims', () => {
  for (const kind of ['truck', 'plane']) {
    const { walker, rides, put, go, board } = garage(), r = rides.get(kind)
    board(r)
    let spot, deep = 0
    for (let x = -150; x < 150; x += 2) for (let z = -150; z < 150; z += 2) { const d = shore(x, z) < 0.9 ? pool(x, z) - ground(x, z) : 0; if (d > deep) { deep = d; spot = [x, z] } }
    put(r, ...spot); r.y = pool(...spot) - 0.6
    go(3)
    rides.leave(walker); assert.ok(walker.ride.way.out)
    go(2)
    assert.equal(walker.ride, null, kind)
    for (let n = 0; n < 60; n++) walker.update(1 / 60, 0, 0)
    assert.ok(walker.swimming, `${kind}: swims at ${walker.foot}, ${deep} m deep`)
  }
})

test('climbing in and out is one smooth way, from any side', () => {
  for (const [kind, seats] of [['truck', 4], ['plane', 2]]) for (let seat = 0; seat < seats; seat++) for (let turn = 0; turn < 8; turn++) {
    const { walker, rides, go } = garage(), r = rides.get(kind), a = turn * Math.PI / 4
    const at = r.spot(Math.sin(a) * 1.5, 0, Math.cos(a) * 3)
    walker.x = at[0]; walker.z = at[2]; walker.foot = ground(at[0], at[2]); walker.yaw = 1
    assert.ok(rides.board(walker, r, seat))
    const step = () => { const was = [walker.x, walker.foot, walker.z]; go(1 / 60); return Math.hypot(walker.x - was[0], walker.foot - was[1], walker.z - was[2]) }
    let far = 0, long = 0
    while (walker.ride.way) { far = Math.max(far, step()); long++; assert.ok(long < 240) }
    assert.ok(far < 0.24, `${kind} ${seat} from ${turn}: a jump of ${far} m`)
    assert.ok(long > 50, `${long} frames`)
    rides.leave(walker); assert.ok(walker.ride.way.out)
    far = 0; long = 0
    while (walker.ride) { far = Math.max(far, step()); long++; assert.ok(long < 240) }
    assert.ok(far < 0.24, `${kind} ${seat} out: a jump of ${far} m`)
    assert.ok(long > 25)
  }
})

test('a cliff stops the truck', () => {
  const { truck, put, go, board } = garage()
  board(truck)
  let seed = 3
  const any = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let n = 0; n < 50; n++) {
    put(truck, any() * 90 - 48, any() * -56 - 55, any() * 6.28); truck.pitch = truck.roll = 0
    go(1.5); let deepest = 0
    for (let k = 0; k < 200; k++) { go(1 / 60, { gas: 1 }); for (const [a, b] of [[-0.7, -2.1], [0.7, -2.1], [-0.7, 2.1], [0.7, 2.1]]) { const [x, y, z] = truck.spot(a, 0.8, b); deepest = Math.max(deepest, ground(x, z) - y) } }
    assert.ok(deepest < 0.25, `run ${n}: ${deepest} m in the rock`)
  }
})

test('friends see the same ride: it packs into a few numbers', () => {
  const a = garage(), b = garage()
  for (const kind of ['truck', 'plane']) {
    a.board(a.rides.get(kind)); a.go(2.5, { gas: 1, steer: 0.3 })
    const one = a.rides.get(kind), two = b.rides.get(kind)
    two.unpack(one.pack())
    assert.deepEqual(two.pack(), one.pack())
    a.go(5, { gas: 0, brake: 1 }); one.who[0] = null; a.walker.ride = null
  }
})

test('nobody is run over: a push up in the air', () => {
  const { walker, rides, truck, go, put } = garage()
  put(truck, ...GRASS); truck.vx = 9; truck.y = ground(24, 140)
  walker.x = truck.x + 3; walker.z = truck.z; walker.foot = ground(walker.x, walker.z)
  let rise = 0
  for (let n = 0; n < 40; n++) { go(1 / 60); rise = Math.max(rise, walker.rise) }
  assert.ok(rise > 2)
})

test('jumping out in motion: limp over the ground, and up again', () => {
  const { walker, rides, truck, plane, go, put, board } = garage()
  const falls = () => { const hits = []; let n = 0; for (; n < 60 * 25 && (walker.tumble || walker.dive || !walker.grounded); n++) { walker.update(1 / 60, 0, 0); hits.push(...walker.hits.splice(0)) } return [n / 60, hits] }
  board(truck); go(2, { gas: 1 })
  const fast = truck.speed, x = walker.x
  rides.leave(walker)
  assert.equal(walker.ride, null); assert.equal(truck.who[0], null)
  assert.ok(walker.tumble?.swears)
  const [time, hits] = falls()
  assert.ok(time > 1 && time < 11, `${time} s`)
  assert.ok(hits.some(h => h[0] === 'thud'))
  assert.ok(x - walker.x > fast * 0.4, 'it kept the speed of the car')
  assert.ok(walker.grounded && walker.foot > ground(walker.x, walker.z) - 0.5, 'on its feet, on the street or on top of something')
  go(1); assert.ok(Math.abs(truck.speed) < fast, 'the car rolls on alone')
  // Out of the plane, high up.
  board(plane)
  Object.assign(plane, { x: -10, z: 20, y: ground(-10, 20) + 40, yaw: 0, path: 0, s: 15, power: 0.6, flying: true }); go(0.1)
  rides.leave(walker)
  assert.ok(walker.dive && !walker.tumble && !walker.ride, 'on the wind, not limp')
  const oofs = walker.oofs; walker.update(1, 0, 0); assert.ok(walker.dive && !walker.tumble && walker.oofs === oofs)
  const [, hard] = falls()
  assert.ok(Math.max(...hard.map(h => h[1])) > 10, 'a hard landing')
  assert.ok(!walker.tumble && !walker.dive && plane.who[0] === null)
  assert.equal(walker.oofs, oofs + 1); assert.equal(walker.oof, KO.splat)
})

test('a car on its roof comes back onto its wheels', () => {
  const { truck, go, put } = garage()
  for (const roll of [Math.PI, 1.6, -1.6]) {
    put(truck, 49, 107.2, -Math.PI / 2); Object.assign(truck, { roll, pitch: 0, y: truck.y + 2 })
    go(7)
    assert.ok(Math.abs(truck.roll) < 0.3 && truck.on === 4, `${[roll, truck.roll, truck.on]}`)
  }
})

test('the plane boosts, and never rolls over', () => {
  const { walker, plane, go, board } = garage()
  board(plane)
  Object.assign(plane, { x: 0, z: 60, y: ground(0, 60) + 45, yaw: 0, path: 0, s: 15, power: 0.5, flying: true }); walker.yaw = 0; walker.pitch = 0
  walker.jump = true; go(1.2, { roll: 1 }); walker.jump = false
  assert.ok(Math.abs(plane.roll) < 0.2 && Math.abs(plane.x) < 1, `it flies straight on: ${plane.roll} ${plane.x}`)
  const calm = plane.speed; go(1.5, { gas: 1, boost: 1 })
  assert.ok(plane.speed > calm + 6, `${calm} ${plane.speed}`)
  walker.pitch = 0.9; go(2); assert.ok(plane.flying && plane.speed > 8, 'it does not stall')
})

test('buggies and the second truck wait in the new lands, drive, and let both seats in and out', () => {
  const { walker, rides, go, board } = garage()
  go(3)
  const more = rides.list.slice(2).filter(r => r.family === 'car' && !r.spare)
  assert.equal(more.length, 11)
  for (const r of more) {
    assert.ok(Math.hypot(r.x - r.home[0], r.z - r.home[1]) < 0.3, `${r.name} stays where it stands`)
    assert.ok(Math.abs(r.pitch) + Math.abs(r.roll) < 0.25, `${r.name} stands level`)
    for (const seat of [1, 0]) {
      ;[walker.x, walker.foot, walker.z] = r.spot(r.half + 0.6, 0, 0.2)
      assert.ok(board(r, seat), `${r.name}, seat ${seat}`)
      if (!seat) { const { x, z } = r, top = go(3, { gas: 1 }); assert.ok(top > 8, `${r.name} does ${top}`); assert.ok(Math.hypot(r.x - x, r.z - z) > 14); assert.ok(!r.tipped); for (let n = 0; n < 600 && r.speed > 0.3; n++) go(1 / 60, { brake: 1 }) }
      rides.leave(walker); go(3)
      assert.equal(walker.ride, null, `${r.name} lets go of seat ${seat}`)
      assert.ok(Math.abs(walker.foot - ground(walker.x, walker.z, walker.foot + 0.5)) < 0.4, `on the ground beside ${r.name}, not ${(walker.foot - ground(walker.x, walker.z, walker.foot + 0.5)).toFixed(2)} at ${walker.x | 0} ${walker.z | 0}`)
    }
  }
})
test('six planes stand at the airfield, clear of the runway and of each other, and each takes off', () => {
  const { rides, go } = garage()
  go(4)
  const planes = rides.list.filter(r => r.family === 'plane' && !r.spare)
  assert.equal(planes.length, 6)
  assert.equal(new Set(planes.map(p => p.coat)).size, 6, 'each in its own colour')
  for (const p of planes) assert.ok(Math.hypot(p.x - p.home[0], p.z - p.home[1]) < 0.3 && !p.dents, `${p.name} stays where it stands`)
  for (const p of planes.slice(1)) for (const s of [-3.4, 3.4]) assert.ok(p.spot(s, 2, -0.5)[2] > 166.2, `${p.name} leaves the runway free`)
  for (const [i] of LINE.entries()) {
    const { walker, rides, go, board } = garage(), p = rides.list.filter(r => r.family === 'plane')[i + 1]
    ;[walker.x, walker.foot, walker.z] = p.spot(1.2, 0, 0.7)
    assert.ok(board(p), p.name)
    // Out onto the runway, along it, and up.
    for (let n = 0; n < 60 * 14 && !(p.flying && p.y > 14); n++) { walker.yaw = p.z > 163 ? 0.95 : Math.PI / 2; walker.pitch = p.z < 163 && p.speed > 9 ? 0.3 : 0; go(1 / 60, { gas: 1 }) }
    assert.ok(p.flying && p.y > 14 && !p.dents, `${p.name} is up: ${p.x} ${p.y} ${p.z}`)
  }
})
test('the wings and the tail of the plane stop whoever walks into them, and carry who jumps on', () => {
  const start = (x, z, yaw, y) => {
    const { walker, rides, plane } = garage(), at = plane.spot(x, 0, z)
    Object.assign(walker, { x: at[0], z: at[2], foot: y ?? ground(at[0], at[2]), yaw: plane.yaw + yaw })
    let near = 9
    const go = (n, ahead, each) => { for (let i = 0; i < n; i++) { rides.update(1 / 60, walker); walker.update(1 / 60, 0, ahead); each?.(plane.local(walker.x, walker.foot, walker.z)) } return plane.local(walker.x, walker.foot, walker.z) }
    return { walker, rides, plane, go, near }
  }
  for (const s of [-1, 1]) for (const x of [1, 1.7, 2.3]) {
    // Straight on it slides along the wing or stands still before it; never through.
    for (const [z, yaw, name] of [[-1.7, Math.PI, 'ahead'], [1.3, 0, 'behind']]) {
      let inside = 9
      start(s * x, z, yaw).go(70, 1, ([a, y, c]) => { if (Math.abs(a) < 2.4 && Math.abs(a) > 0.8 && y < 0.5) inside = Math.min(inside, Math.abs(c + 0.35)) })
      assert.ok(inside > 0.5, `from ${name} at ${s * x}: ${inside}`)
    }
  }
  const tail = start(0.6, 3.4, 0).go(60, 1); assert.ok(tail[2] > 2.5, `through the tail: ${tail}`)
  // On the wing one stands, and climbs in from there.
  const up = start(1.7, 0.75, 0); up.go(4, 0); up.walker.jump = true
  up.go(60, 1, () => { if (up.plane.local(up.walker.x, up.walker.foot, up.walker.z)[2] < -0.2) up.walker.sprint = 0 })
  const on = start(1.5, -0.35, 0, 0); on.walker.foot = on.plane.spot(1.5, 0.9, -0.35)[1]; on.walker.rise = 0
  const [, y] = on.go(30, 0); assert.ok(on.walker.grounded && y > 0.6 && y < 1, `on the wing: ${y}`)
  for (const [x, z, high] of [[1.5, -0.35, 1], [1.7, -1.6], [1.7, 1.2], [-1.7, -1.6], [0.9, 2.9]]) {
    const { walker, rides, plane } = garage(), at = plane.spot(x, high ?? 0, z)
    Object.assign(walker, { x: at[0], z: at[2], foot: high ? at[1] : ground(at[0], at[2]) })
    assert.ok(rides.board(walker, plane, 0), `aboard from ${x}, ${z}`)
    let least = 9
    for (let i = 0; i < 300 && walker.ride.way; i++) { rides.update(1 / 60, walker); const [a, h, c] = plane.local(walker.x, walker.foot, walker.z); if (h < 0.4 && Math.abs(a) > 0.75 && Math.abs(a) < 2.4) least = Math.min(least, Math.abs(c + 0.35)) }
    assert.ok(!walker.ride.way && least > 0.5, `through the wing on the way in from ${x}, ${z}: ${least}`)
    rides.leave(walker); for (let i = 0; i < 300 && walker.ride; i++) rides.update(1 / 60, walker)
    const was = [walker.x, walker.z]; for (let i = 0; i < 20; i++) { rides.update(1 / 60, walker); walker.update(1 / 60, 0, 0) }
    assert.ok(Math.hypot(walker.x - was[0], walker.z - was[1]) < 0.15, 'gets out beside the wing, not in it')
  }
})
