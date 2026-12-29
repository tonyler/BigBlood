import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { SKY } from '../src/world/lands.js'
import { ground } from '../src/world/terrain.js'
import { CHAIN, HIGH, HOMES, HOP, LIFT, LOOK, MAIN, MILL, MOVERS, PRIZE, SHROOM, STEPS, STONES, STRIP, WEST } from '../src/world/skytown.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Rides } from '../src/game/rides.js'
import { Course } from '../src/game/course.js'
import { PARACHUTE } from '../src/game/kinds.js'

const town = village(), [SX, SZ, , SY] = SKY, DT = 1 / 60
// A dog in the sky; places are seen from the middle of the village, as in the plan.
function dog(x, y, z, t = 0) {
  const walls = new Float32Array(0); walls.blocks = new Blocks(town.solids)
  const w = new Walker(walls), course = new Course(walls), me = { w, course, walls, t }
  w.helps = true; Object.assign(w, { x: SX + x, z: SZ + z, foot: SY + y })
  me.at = () => `${(w.x - SX).toFixed(1)} ${(w.foot - SY).toFixed(1)} ${(w.z - SZ).toFixed(1)} at ${(me.t % 60).toFixed(1)} s`
  me.tick = (ahead = 0, jump = false, sprint = 0) => { me.t += DT; w.sprint = sprint; if (jump) w.jump = true; course.update(me.t, w, DT); w.update(DT, 0, ahead) }
  // To one place after the other. True when it got there and stands; `y` is how high it should then be.
  me.go = (places, { near = 0.35, sprint = 0, seconds = 25, jump = () => false } = {}) => {
    for (const [x, z, y] of places) {
      let n = 0
      for (; n < seconds * 60; n++) {
        const [px, pz] = [typeof x === 'function' ? x() : x, z], dx = SX + px - w.x, dz = SZ + pz - w.z, d = Math.hypot(dx, dz)
        if (d < near && w.grounded && (y === undefined || Math.abs(w.foot - SY - y) < 0.25)) break
        if (w.tumble || w.dive) return false
        w.yaw = Math.atan2(dx, -dz); me.tick(d < near ? 0 : Math.min(1, d * 1.5), w.grounded && jump(w.x - SX, w.z - SZ), sprint)
      }
      if (n >= seconds * 60) return false
    }
    return true
  }
  me.wait = (when, seconds = 70) => { for (let n = 0; n < seconds * 60; n++) { if (when()) return true; me.tick() } return false }
  return me
}

test('the lift takes a dog up from the woods, waits, and brings it down again', () => {
  const me = dog(LIFT.x - SX + 9, ground(LIFT.x + 9, SZ) - SY, 0, 1), { w } = me, x = LIFT.x - SX
  assert.ok(me.go([[x, 0]]), `into the basket: ${me.at()}`)
  assert.ok(Math.abs(w.foot - LIFT.low) < 0.05, `${w.foot}`)
  // On its way nobody gets out, even one who tries to.
  me.wait(() => me.t > LIFT.wait + 4)
  for (const yaw of [0, 1.57, 3.14, -1.57]) { w.yaw = yaw; for (let n = 0; n < 150; n++) me.tick(1, n % 40 === 20) }
  assert.ok(Math.hypot(w.x - LIFT.x, w.z - SZ) < 2 && w.foot > LIFT.low + 20, `still in it: ${me.at()}`)
  assert.ok(me.wait(() => me.t > LIFT.wait + LIFT.fly + 1.2)); assert.ok(Math.abs(w.foot - SY) < 0.06 && w.grounded, `${me.at()}`)
  assert.ok(me.go([[x - 5, 0], [0, 8]]), `out and to the square: ${me.at()}`)
  assert.ok(me.go([[x - 6, 0]]))
  assert.ok(me.wait(() => me.t > 60 + LIFT.wait + LIFT.fly + 1.5)); assert.ok(me.go([[x, 0]]), `back in: ${me.at()}`)
  assert.ok(me.wait(() => me.t > 121)); assert.ok(Math.abs(w.foot - LIFT.low) < 0.06); assert.ok(me.go([[x + 6, 0]]), `out below: ${me.at()}`)
  assert.ok(Math.abs(w.foot - ground(w.x, w.z)) < 0.4)
})
test('the pier has a gate while the balloon is away', () => {
  const me = dog(LIFT.x - SX - 6, 0, 0, 5), { w } = me
  w.yaw = Math.PI / 2; for (let n = 0; n < 300; n++) me.tick(1, n % 50 === 30)
  assert.ok(w.foot > SY - 0.1 && !w.dive && !w.tumble, me.at())
})
test('the clouds lead up for whoever holds forward', () => {
  const [[x, y, z]] = CHAIN, me = dog(x + 0.2, y + 1, z + 0.2), { w } = me
  w.yaw = -Math.PI / 4; me.wait(() => w.rise > 5, 3)
  let best = -99
  for (let n = 0; n < 60 * 40 && !(w.grounded && w.foot > SY - 1); n++) { me.tick(1); best = Math.max(best, w.foot - SY); assert.ok(!w.dive && !w.tumble, `falls: ${me.at()}`) }
  assert.ok(w.foot > SY - 0.2, `arrives: ${me.at()}, best ${best}`)
  w.go[0] = w.go[1] = 0; for (let n = 0; n < 60; n++) me.tick()
  assert.ok(w.grounded && w.foot > SY - 0.2 && !w.dive, `and stands there: ${me.at()}`)
})
test('every house can be entered and left, and the bridges carry', () => {
  for (const [i, [x, z, d]] of HOMES.entries()) {
    const l = Math.hypot(x, z), turn = [0, -90, -90, 180, 180, 90][i] * Math.PI / 180, u = Math.sin(turn), v = Math.cos(turn), me = dog(x + u * (d + 1.8), 0.2, z + v * (d + 1.8))
    assert.ok(me.go([[x + u * (d + 0.9), z + v * (d + 0.9)], [x + u * (d - 1.3), z + v * (d - 1.3)], [x + u * (d + 1.6), z + v * (d + 1.6)]], { seconds: 8, near: 0.3 }), `house ${i} (${l | 0}): ${me.at()}`)
  }
  const west = dog(-9.5, 0.1, 4); assert.ok(west.go([[-20, 4, 0], [-30, 4], [STRIP.x + 2, 4, STRIP.y + 0.07], [-30, 4], [-19, 4, 0]]), `strip: ${west.at()}`)
  const north = dog(4, 0.1, -12); assert.ok(north.go([[4, -18, 0], [4, HOP.z + 2, 0], [4, -18, 0]]), `clouds: ${north.at()}`)
  const mill = dog(-11, 0.1, -11); assert.ok(mill.go([[-13, -15.5, 0], [-13, MILL.z + 4, MILL.y], [-13, -15.5, 0]]), `mill: ${mill.at()}`)
  const bow = dog(10, 0.1, 11); assert.ok(bow.go([[16, 12], [28, 12], [LOOK.x - 1, 12, LOOK.y], [28, 12], [12, 11, 0]]), `rainbow: ${bow.at()}`)
})
test('there is ground wherever there is grass', () => {
  for (const s of [MAIN, STRIP, HOP, MILL, LOOK, PRIZE]) for (let i = 0; i < 24; i++) for (const q of [0.35, 0.7, 0.9]) {
    const t = i / 24 * 2 * Math.PI, [x, z] = [s.x + s.r * q * 0.92 * Math.sin(t), s.z + s.r * q * 0.92 * (s.long ?? 1) * Math.cos(t)], { w } = dog(x, s.y + 0.3, z)
    assert.ok(w.footing(w.x, w.z) >= SY + s.y - 0.01, `a hole at ${x.toFixed(1)} ${z.toFixed(1)}`)
  }
})
test('the course: hop, bounce, ride, and home again', () => {
  for (const t of [0, 3.3, 777]) {
    const me = dog(8, 0.1, 14, t), { w, course } = me, y = HIGH.y, z = HIGH.z, [a, b, c] = course.floats.filter(f => f.kind === 'raft'), x = f => f.at[0] + f.off[0] - SX, say = what => `${what} from ${t}: ${me.at()}`
    assert.ok(me.go([[8, STONES.z, 0]], { jump: (_, z) => z > STONES.z - 3.9, sprint: 1, seconds: 8 }), say('stone'))
    // Onto the mushroom, and with its swing up to the next island.
    assert.ok(me.go([[8, z, y]], { jump: (_, z) => z > STONES.z + 1.5, sprint: 0.6, seconds: 12 }), say('mushroom ' + SHROOM))
    assert.ok(me.go([[6.4, z, y]], { near: 0.25 }) && me.wait(() => x(a) > 4.2) && me.go([[() => x(a), z, y]], { jump: x => x < 6.4, seconds: 5 }), say('first raft'))
    assert.ok(me.wait(() => x(a) - x(b) < 2.5) && me.go([[() => x(b), z, y]], { seconds: 4, jump: () => x(a) - x(b) > 2.1 }), say('second raft'))
    assert.ok(me.wait(() => x(b) < -1.8) && me.go([[WEST.x, z, y]], { seconds: 5, jump: x => x < -2.4 }), say('west'))
    assert.ok(me.wait(() => c.off[1] < 0.1) && me.go([[-9.75, z]], { seconds: 4, near: 0.5, jump: x => x < -7.0 }), say('lifting raft'))
    assert.ok(me.wait(() => c.off[1] > 3.2) && me.go([[STEPS[0][0], z + 0.4, STEPS[0][1]]], { seconds: 4, jump: x => x < -10.2 }), say('blue mushroom'))
    assert.ok(me.go([[STEPS[1][0], z + 1, STEPS[1][1]]], { seconds: 4, jump: x => x < -13.4 }), say('purple mushroom'))
    assert.ok(me.go([[PRIZE.x + 2, z + 2, PRIZE.y]], { seconds: 4, sprint: 1, jump: x => x < -16.8 }), say('prize'))
    w.go[0] = w.go[1] = 0
  }
})
test('whoever misses lands softly and finds back', () => {
  for (const [x, z] of [[5.5, HIGH.z], [2, HIGH.z], [-3, HIGH.z], [-9, HIGH.z], [-13, HIGH.z], [-17, HIGH.z]]) {
    const me = dog(x, 3.4, z), { w } = me
    for (let n = 0; n < 180; n++) me.tick()
    assert.ok(w.grounded && !w.dive && w.foot > SY - 3, `${x}: ${me.at()}`)
  }
})
test('the red plane lands on the strip from both ends and takes off again', () => {
  for (const way of [1, -1]) {
    const { w, walls } = dog(0, 0, 0), rides = new Rides(walls), plane = rides.get('plane'), heard = []
    const go = (seconds, keys = {}) => { for (let n = 0; n < seconds * 60; n++) { rides.update(DT, w, { gas: 0, steer: 0, ...keys }); w.update(DT, 0, 0); for (const e of plane.events.splice(0)) heard.push(e[0]) } }
    Object.assign(w, { x: plane.x - 1.2, z: plane.z, foot: plane.y }); rides.board(w, plane, 0); go(1)
    // Down from far out, slower and slower, wheels at the first stripes.
    const x = SX + STRIP.x, z = SZ + STRIP.z + way * 60, yaw = way > 0 ? 0 : Math.PI
    Object.assign(plane, { x, z, y: SY + STRIP.y + 6.5, yaw, roll: 0, path: 0, s: 11, power: 0.1, flying: true }); w.yaw = yaw; w.pitch = -0.1
    for (let n = 0; n < 60 * 15 && !(Math.abs(plane.s) < 0.05 && !plane.flying); n++) { w.yaw = yaw; const far = (plane.z - SZ - STRIP.z) * way - 16; w.pitch = far > 3 ? Math.atan2(SY + STRIP.y + 1 - plane.y, far) - 0.05 : -0.35; go(DT, { gas: -1 }) }
    const at = `${(plane.x - SX).toFixed(1)} ${(plane.y - SY).toFixed(1)} ${(plane.z - SZ).toFixed(1)}`
    assert.ok(!plane.flying && plane.speed < 0.5 && !plane.dents && !heard.includes('wreck'), `down: ${at} ${heard}`)
    assert.ok(Math.abs(plane.y - SY - STRIP.y) < 0.6 && Math.abs(plane.z - SZ - STRIP.z) < 17, `on the planks: ${at}`)
    // Turned round it has the whole strip before it.
    Object.assign(plane, { yaw: yaw + Math.PI }); w.yaw = yaw + Math.PI; w.pitch = 0.1; go(6, { gas: 1 })
    assert.ok(plane.flying && plane.y > SY - 6 && !plane.dents, `off again: ${plane.y - SY}`)
  }
})
// The plane with a dog in it, somewhere in the sky, and a pilot who looks at a place.
function pilot(x, y, z, yaw) {
  const { w, walls } = dog(0, 0, 0), rides = new Rides(walls), plane = rides.get('plane'), me = { w, rides, plane, heard: [], loose: 0 }
  me.go = (keys = {}) => { rides.update(DT, w, { gas: 0, steer: 0, ...keys }); w.update(DT, 0, 0); if (plane.loose) me.loose++; for (const e of plane.events.splice(0)) me.heard.push(e[0]) }
  Object.assign(w, { x: plane.x - 1.2, z: plane.z, foot: plane.y }); rides.board(w, plane, 0); for (let n = 0; n < 70; n++) me.go()
  Object.assign(plane, { x: SX + x, z: SZ + z, y: SY + y, yaw, roll: 0, path: 0, s: 15, power: 0.5, flying: true }); w.yaw = yaw; w.pitch = 0
  me.looks = (x, y, z) => { w.yaw = Math.atan2(SX + x - plane.x, plane.z - SZ - z); w.pitch = Math.atan2(SY + y - plane.y, Math.hypot(SX + x - plane.x, SZ + z - plane.z)) }
  return me
}
test('whoever just looks at the runway lands on it, stops by itself and steps out beside the plane', () => {
  for (const way of [1, -1]) for (const [aside, up, gas] of [[0, 8, 0], [22, 16, 0], [-22, -3, 0], [8, 12, -1]]) {
    const me = pilot(STRIP.x + aside, STRIP.y + up, STRIP.z + way * 130, way > 0 ? 0 : Math.PI), { plane, w } = me
    for (let n = 0; n < 60 * 30 && (plane.flying || plane.loose || Math.abs(plane.s) > 0.05); n++) { if ((plane.z - SZ - STRIP.z) * way > 26) me.looks(STRIP.x + 1, STRIP.y + 1, STRIP.z + way * 22); else w.yaw += 0.004; me.go({ gas }) }
    const at = `${(plane.x - SX).toFixed(1)} ${(plane.y - SY).toFixed(1)} ${(plane.z - SZ).toFixed(1)} ${me.heard}`
    assert.ok(!plane.dents && !me.loose && Math.abs(plane.y - SY - STRIP.y) < 0.6, `down from ${way} ${aside}: ${at}`)
    me.rides.leave(w); for (let n = 0; n < 200; n++) me.go()
    assert.ok(!w.ride && !w.dive && Math.abs(w.foot - SY - STRIP.y - 0.07) < 0.1 && Math.hypot(w.x - plane.x, w.z - plane.z) > 0.7, `out: ${(w.foot - SY).toFixed(2)}`)
    me.rides.board(w, plane, 0); for (let n = 0; n < 120; n++) me.go(); assert.ok(w.ride && !w.ride.way, 'in again')
  }
})
test('gas all the way in goes over the planks and on, in one piece', () => {
  const me = pilot(STRIP.x + 10, STRIP.y + 9, STRIP.z + 130, 0), { plane } = me
  for (let n = 0; n < 60 * 14; n++) { if (plane.z - SZ - STRIP.z > 26) me.looks(STRIP.x, STRIP.y + 1, STRIP.z + 22); else me.w.pitch = 0.05; me.go({ gas: 1 }) }
  assert.ok(plane.flying && !me.loose && !plane.dents && plane.y > SY - 6, `${me.heard}`)
})
// How it whirls is left to chance: now and then it hits the rock once more and breaks for good.
// The chance is the same one in every run (SEED=n for another), and whoever still whirls gets time to end it.
function* dice(seed) { for (;;) { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); yield ((t ^ t >>> 14) >>> 0) / 4294967296 } }
test('a plane that flies into an island finds its balance again and flies on, unless it broke', t => {
  const chance = dice(+(process.env.SEED ?? 1))
  t.mock.method(Math, 'random', () => chance.next().value)
  let well = 0
  for (const [x, z, yaw] of [[60, 0, -Math.PI / 2], [0, 70, 0], [-110, 4, Math.PI / 2], [12, -80, Math.PI]]) {
    const me = pilot(x, -1.6, z, yaw), { plane } = me
    let low = 99
    for (let n = 0; n < 60 * 12 || plane.loose && n < 60 * 40; n++) { if (me.heard.includes('crash')) me.w.pitch = 0.1; me.go(); if (plane.loose) low = Math.min(low, plane.y - SY) }
    if (plane.wreck) { assert.ok(me.heard.filter(e => e === 'crash').length > 1, `${x} ${z}: broken at once`); continue }
    well++
    assert.ok(!me.heard.includes('crash') || plane.flying && low > -45 || Math.abs(plane.y - SY) < 4, `${x} ${z}: ${(plane.y - SY).toFixed(1)} ${me.heard}`)
    assert.ok(plane.y > SY - 60, `${x} ${z}: fell to ${(plane.y - SY).toFixed(1)}, ${me.heard}`)
  }
  assert.ok(well >= 2, `${well} of 4 flew on`)
})
test('parachutes lie ready, and with one a dog floats down', () => {
  const wares = town.wares.filter(v => v[0] === PARACHUTE && v[2] > SY - 5)
  assert.ok(wares.length >= 5, `${wares.length}`)
  const me = dog(-18.5, 0.1, 1, 0), { w } = me; w.chute = true; w.yaw = -Math.PI / 2
  for (let n = 0; n < 60 * 90 && (n < 180 || !w.grounded || w.dive); n++) me.tick(w.foot > SY - 1 ? 1 : 0.3, w.foot < SY - 9 && w.foot > SY - 12)
  assert.ok(w.grounded && !w.tumble && w.foot < SY - 60 && !w.oofs, `down on its feet: ${me.at()}`)
})
test('nothing that moves runs into the village', () => {
  const near = town.solids.filter(b => b[4] > 40 && b[5] < 400 && Math.hypot((b[0] + b[2]) / 2 - SX, (b[1] + b[3]) / 2 - SZ) < 90)
  for (const f of MOVERS.filter(f => f.kind === 'ship' || f.kind === 'cloth')) for (let t = 0; t < 128; t += 0.5) {
    const o = f.path(t), [x, z, y] = [f.at[0] + o[0], f.at[2] + o[2], f.at[1] + o[1] + 1], [w, d] = f.size
    for (const b of near) assert.ok(x + w / 2 < b[0] || x - w / 2 > b[2] || z + d / 2 < b[1] || z - d / 2 > b[3] || y < b[4] || y - f.thick > b[5], `${f.kind} at ${t} s: ${b.slice(0, 6).map(v => v.toFixed(1))}`)
  }
})
