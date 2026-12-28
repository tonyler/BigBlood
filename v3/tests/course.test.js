import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { FINISH, FISTS, FLAGS, SWEEPER, SWINGS } from '../src/world/course.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Course } from '../src/game/course.js'

const town = village()
const fresh = () => { const walls = new Float32Array(0); walls.blocks = new Blocks(town.solids); return walls }
const DT = 1 / 60
// Someone who plays it: goes to one spot after the other, jumps at the edges, waits where it is wise to.
function player(t = 0) {
  const walls = fresh(), course = new Course(walls), w = new Walker(walls), me = { course, w, walls, t, hits: 0, told: [] }
  Object.assign(w, { x: 40.2, z: 129, foot: 1.3, yaw: Math.PI / 2 })
  me.tick = (side = 0, ahead = 0, jump = false, sprint = 1) => {
    me.t += DT; w.sprint = sprint; if (jump) w.jump = true
    course.update(me.t, w, DT); w.update(DT, side, ahead)
    for (const e of course.events.splice(0)) { me.told.push(e[0]); if (e[0] === 'hit') me.hits++ }
    w.hits.length = 0
  }
  // Runs towards x, z; `jump(walker)` says when. True when it arrives, and stands.
  me.go = (x, z, { jump = () => false, near = 0.35, sprint = 1, seconds = 6, foot = null } = {}) => {
    for (let n = 0; n < seconds * 60; n++) {
      const dx = (typeof x === 'function' ? x() : x) - w.x, dz = z - w.z, d = Math.hypot(dx, dz)
      if (d < near && w.grounded && (foot === null || Math.abs(w.foot - 1 - foot) < 0.2)) { me.tick(); return true }
      if (w.foot < 1.1 && foot !== null && foot > 0.2 || w.tumble) return false
      w.yaw = Math.atan2(dx, -dz)
      me.tick(0, d < near ? 0 : Math.min(1, d * 1.5), w.grounded && jump(w), sprint)
    }
    return false
  }
  me.wait = (when, seconds = 8) => { for (let n = 0; n < seconds * 60; n++) { if (when()) return true; me.tick() } return false }
  return me
}
const legs = {
  blocks: me => me.go(43.2, 128.6, { foot: 0.3 }) && me.go(45.9, 128.3, { foot: 0.6, jump: w => w.x > 43.8 }) && me.go(48.85, 129.5, { foot: 0.9, jump: w => w.x > 46.2 }) && me.go(51.85, 128.2, { foot: 1.2, jump: w => w.x > 49.2 }) && me.wait(() => { const a = SWEEPER.turn(me.t) % Math.PI; return a > 0.3 && a < 1 }) && me.go(54.7, 128.2, { foot: 1.3, near: 0.3, jump: w => w.x > 52.2 }),
  floats: me => {
    const [a, b] = me.course.floats
    return me.go(54.75, 130.9, { foot: 1.3, near: 0.25 }) && me.wait(() => a.off[0] < -1.2) && me.go(() => 57 + a.off[0], 133.6, { foot: 1.4, jump: w => w.z > 131.1 })
      && me.wait(() => Math.abs(a.off[0] - b.off[0]) < 0.9) && me.go(() => 57 + b.off[0], 136.7, { foot: 1.5, jump: w => w.z > 134.1 }) && me.go(57, 140, { foot: 1.5, near: 0.5, jump: w => w.z > 137.2 })
  },
  up: me => me.go(57, 147, { foot: 3.9, sprint: 0 }),
  beam: me => { if (!me.go(54.2, 147, { foot: 3.9, near: 0.25 })) return false; for (const s of SWINGS) if (!me.wait(() => Math.abs(s.angle(me.t)) > 0.75 && s.angle(me.t) * s.speed(me.t) > 0) || !me.go(s.at[0] - 1.15, 147, { foot: 3.9, near: 0.25 })) return false; return me.go(42, 147, { foot: 3.9 }) },
  fists: me => me.go(39.1, 147, { foot: 4.9, near: 0.35, jump: w => w.x < 40.2 }) && FISTS.every(f => me.wait(() => { const p = f.phase(me.t); return p > 0.22 && p < 0.5 }) && me.go(f.x - 1.25, 147, { foot: 4.9, near: 0.3 })),
  lift: me => { const l = me.course.floats[2]; return me.wait(() => l.off[1] < 0.12) && me.go(32.25, 147, { near: 0.3 }) && me.wait(() => l.off[1] > 2.3) && me.go(29.3, 147, { foot: 7.3, near: 0.4 }) },
  top: me => me.go(26.9, 147, { foot: 8.3, near: 0.3, jump: w => w.x < 28.4 }) && me.go(24, 147, { foot: 9.2, near: 0.4, jump: w => w.x < 26.5 })
}
test('somebody who takes care finishes the Zoomie Run without a scratch', () => {
  for (const t of [0, 3.7, 1234.5]) {
    const me = player(t)
    for (const [name, leg] of Object.entries(legs)) assert.ok(leg(me), `${name}: at ${me.w.x.toFixed(2)} ${(me.w.foot - 1).toFixed(2)} ${me.w.z.toFixed(2)}, flag ${me.course.flag}, ${me.hits} hits`)
    assert.deepEqual(me.told, ['start', 'flag', 'flag', 'flag', 'finish'])
    assert.ok(me.course.last > 15 && me.course.last < 90, `it took ${me.course.last}`); assert.equal(me.course.running, false); assert.equal(me.hits, 0)
  }
})
test('standing about in the wrong places gets a dog thrown', () => {
  for (const [x, foot, z] of [[58.6, 1.3, 129], [SWINGS[0].at[0], 3.9, 147], [FISTS[0].x, 4.9, 147], [FISTS[1].x, 4.9, 147]]) {
    const me = player(1); Object.assign(me.w, { x, z, foot: foot + 1 })
    assert.ok(me.wait(() => me.hits > 0 && me.w.tumble, 7), `nothing hits at ${x}`)
    assert.ok(me.wait(() => !me.w.tumble && me.w.grounded, 12), 'it gets up again')
  }
})
test('a fall means back to the flag, and the clock runs on', () => {
  const me = player(2), { course, w } = me
  assert.ok(legs.blocks(me) && legs.floats(me)); assert.equal(course.flag, 1)
  assert.ok(me.go(61, 141, { seconds: 3 }) || w.foot < 1.1); assert.ok(me.wait(() => course.fallen, 2))
  const was = course.time
  assert.ok(course.back(w)); assert.deepEqual([w.x, w.z], [FLAGS[1].at[0], FLAGS[1].at[2]]); assert.ok(!course.fallen && course.running && course.time >= was)
  me.tick(); assert.ok(w.grounded && Math.abs(w.foot - 2.5) < 0.02)
  // Walking away ends it.
  Object.assign(w, { x: 41, z: 110, foot: 1 }); me.tick(); assert.ok(!course.running && !course.fallen)
})
test('nobody finishes who did not pass every flag', () => {
  const me = player(1), { course, w } = me
  assert.ok(legs.blocks(me)); assert.ok(course.running)
  Object.assign(w, { x: 22.4, z: 147, foot: FINISH.high + 1.01 }); me.tick(); me.tick()
  assert.ok(!me.told.includes('finish'))
})
test('the big trampoline on top is high enough for a parachute', () => {
  const me = player(1), { w } = me
  Object.assign(w, { x: 22.9, z: 147, foot: 10.2, yaw: -Math.PI / 2 }); w.chute = true
  me.wait(() => w.rise > 12, 0.1); for (let n = 0; n < 40; n++) me.tick(0, 1)
  let top = 0
  for (let n = 0; n < 90; n++) { me.tick(); top = Math.max(top, w.foot) }
  assert.ok(top > 16, `only ${top}`)
  me.tick(0, 0, true); assert.equal(w.dive?.kind, 2)
  let air = 0; while (w.dive && air < 30 * 60) { me.tick(); air++ }
  assert.ok(air > 120 && w.grounded && !w.tumble, 'it lands on its feet')
})
