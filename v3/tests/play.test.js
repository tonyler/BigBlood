import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Block, SOURCE, floats, wasm } from './original.js'
import { ground, shore, trail } from '../src/world/terrain.js'
import { KIND, SHADE, barriers, plant } from '../src/world/plants.js'
import { Walker } from '../src/game/walker.js'
import { flex } from '../src/game/springs.js'
import { AWAY, CORN, HELD, Hand, Item, LOOSE, REST, blocked, fly, slot, socketWalls, stock, stored } from '../src/game/items.js'
import { Paws, SPAN, seat } from '../src/character/paws.js'
import { shapes } from '../src/character/shapes.js'

const near = (a, b, tolerance, what = '') => assert.ok(Math.abs(a - b) <= tolerance, `${what} ${a} is not ${b}`)
const v = new Float32Array(SOURCE), total = plant(v, new Uint8Array(SHADE * SHADE)), records = v.subarray(0, total * 8)

// Plays the same input on the original build and on the port.
function session(route, { aspect = 1.7, buttons = false, seconds = 60 } = {}) {
  const source = floats(SOURCE), dark = new Block(Uint8Array, SHADE * SHADE)
  const m = floats(68), walls = floats(4096 * 7), props = floats(128), hand = floats(16), drawn = floats(256), pose = floats(52), posed = floats(604)
  for (const b of [m, hand, pose, drawn]) b.view.fill(0)
  assert.equal(wasm.plant(source.ptr, SOURCE, dark.ptr, dark.length), total)
  const size = wasm.stock(props.ptr, 128, walls.ptr, walls.length, wasm.barriers(source.ptr, total * 8, walls.ptr, walls.length))
  const all = new Float32Array([...barriers(records), ...socketWalls()])
  assert.equal(size, all.length)
  const items = stock(), walker = new Walker(all), grip = new Hand(items, all), paws = new Paws(items)
  const edge = buttons ? -0.4 : 1, shelf = buttons ? -0.62 : -1
  // An uneven frame time keeps timers off exact thresholds, where 32 and 64 bit differ.
  const dt = 0.0163
  let apart = 0
  const late = Array(8).fill(0)
  const seen = new Set()
  let worst = 0
  for (let n = 0; n < seconds * 60; n++) {
    const i = { side: 0, forward: 0, dx: 0, dy: 0, sprint: 0, crouch: 0, jump: 0, press: 0, ...route(n, walker, grip) }
    m.view[52] = walker.sprint = i.sprint
    m.view[66] = i.crouch; walker.crouch = i.crouch > 0
    if (i.jump) { m.view[53] = 1; walker.jump = true }
    wasm.frame(m.ptr, 68, walls.ptr, size, aspect, dt, i.side, i.forward, i.dx, i.dy)
    walker.update(dt, i.side, i.forward, i.dx, i.dy)
    const cards = wasm.carry(props.ptr, 128, hand.ptr, 16, m.ptr, 68, walls.ptr, size, drawn.ptr, 256, aspect, dt, i.press)
    const p = i.press
    grip.update(walker, aspect, dt, { interact: p & 1, drop: p & 2, down: p & 4, up: p & 8, use: p & 16, lost: p & 32 })
    const count = wasm.paws(pose.ptr, 52, posed.ptr, 604, m.ptr, 68, props.ptr, 128, hand.ptr, 16, drawn.ptr, cards * 8, aspect, dt, 0, edge, shelf)
    paws.update(walker, grip, aspect, dt, { edge, shelf })
    const s = m.view, held = hand.view, o = posed.view, t = props.view, at = `frame ${n}`
    if (held[10]) seen.add(held[10])
    for (const [a, b, name] of [[s[16], walker.x, 'x'], [s[17], walker.z, 'z'], [s[54], walker.foot, 'foot'], [s[21], walker.eye, 'eye'], [s[57], walker.immersion, 'immersion']]) {
      worst = Math.max(worst, Math.abs(a - b)); near(b, a, 0.02, `${at} ${name}`)
    }
    assert.equal(walker.grounded, s[56] === 1, `${at} grounded`)
    assert.equal(grip.held ? items.indexOf(grip.held) + 1 : 0, held[0], `${at} held`)
    // Rounding may move a change of what is in reach by a single frame, never more.
    apart = (grip.near ? items.indexOf(grip.near) + 1 : 0) === held[2] && grip.fits === held[3] ? 0 : apart + 1
    assert.ok(apart < 2, `${at} in reach`)
    assert.equal(grip.cues, held[11], `${at} cues`)
    items.forEach((item, k) => {
      // A long bounce amplifies rounding, so a thrown thing may rest a frame apart and up to 30 cm away.
      late[k] = item.state === t[k * 16 + 7] ? 0 : late[k] + 1
      assert.ok(late[k] < 3, `${at} item ${k} state ${item.state}, not ${t[k * 16 + 7]}`)
      const loose = item.state === HELD || item.state === AWAY ? 0.03 : 0.3
      near(item.at.x, t[k * 16], loose, `${at} item ${k} x`); near(item.at.y, t[k * 16 + 1], loose, `${at} item ${k} y`); near(item.at.z, t[k * 16 + 2], loose, `${at} item ${k} z`)
    })
    paws.hands.forEach((one, k) => {
      const a = 20 + k * 36
      if (paws.shown[k] > 0.001) assert.equal(one.shown, o[a + 15] === 1, `${at} paw ${k} shown`)
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) near(one.frame.elements[c * 4 + r], o[a + c * 3 + r], 0.004, `${at} paw ${k} frame ${c},${r}`)
      near(one.wrist.x, o[a + 12], 0.01, `${at} wrist`); near(one.wrist.y, o[a + 13], 0.01, `${at} wrist`); near(one.bend, o[a + 16], 0.01, `${at} bend`)
    })
    // The original lists all soft shadows first; compare the solid things in order.
    const theirs = Array.from({ length: count }, (_, k) => o.subarray(92 + k * 16, 108 + k * 16)).filter(e => e[0] !== 5), mine = paws.things.filter(e => e.shape !== 5)
    assert.equal(mine.length, theirs.length)
    mine.forEach((e, k) => {
      const f = theirs[k]
      assert.equal(e.shape, f[0]); if (!apart) near(e.lit, f[1], 0.12, `${at} glow`); assert.equal(e.held, f[3] === 1)
      // Only what never flew has to lie exactly the same way.
      const still = e.held || e.shape === 3 || e.shape === 4
      for (let c = still ? 0 : 3; c < 4; c++) for (let r = 0; r < 3; r++) near(e.frame.elements[c * 4 + r], f[4 + c * 3 + r], still ? 0.04 : 0.3, `${at} thing ${k} frame ${c},${r}`)
    })
  }
  return { worst, seen, walker, items }
}
// Turns towards a place and says how far off it is.
function towards(w, x, y, z) {
  const dx = x - w.x, dz = z - w.z, flat = Math.hypot(dx, dz)
  let yaw = Math.atan2(dx, -dz) - w.yaw
  yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
  return { dx: Math.max(-0.06, Math.min(0.06, yaw)), dy: Math.max(-0.05, Math.min(0.05, w.pitch - Math.atan2(y - w.eye, flat))), flat, off: Math.abs(yaw) }
}

test('a minute of running, jumping, crouching and wading plays the same as the original', () => {
  let seed = 7
  const dice = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296
  let now = {}, water = 0, up = 0
  const { worst, walker } = session((n, w) => {
    if (n % 45 === 0) now = { forward: dice() < 0.85 ? 1 : -1, side: dice() < 0.3 ? 1 : 0, dx: (dice() - 0.5) * 0.05, sprint: dice() < 0.6 ? 1 : 0, crouch: dice() < 0.15 ? 1 : 0 }
    if (n > 2000 && n < 2700) { const t = towards(w, -12, w.eye, -15); now = { forward: t.flat > 1 ? 1 : 0, dx: t.dx, sprint: 1 } }
    water = Math.max(water, w.immersion); up = Math.max(up, w.lift)
    return { ...now, jump: dice() < 0.02 }
  })
  assert.ok(water > 0.5, 'the route never got wet'); assert.ok(up > 0.6, 'the route never jumped')
  assert.ok(Number.isFinite(walker.x)); assert.ok(worst < 0.02, `worst ${worst}`)
})
for (const [name, options] of [['desktop', {}], ['an upright phone', { aspect: 0.46, buttons: true }]])
  test(`picking up, eating, storing and throwing play the same as the original on ${name}`, () => {
    // Under a minute: after that, rounding in the bounces adds up and the two drift apart.
    // Every item in turn: fetch it, then store it, throw it or drop it.
    let k = 0, phase = 0, since = 0
    const { seen, items } = session((n, w, hand) => {
      since++
      const o = hand.items[k % 8], next = p => { phase = p; since = 0 }
      if (phase === 0) {
        const t = towards(w, o.at.x, o.at.y, o.at.z)
        if (o.state === AWAY || since > 700) { k++; next(0); return {} }
        if (hand.near === o && since > 5) { next(1); return { press: 1 } }
        return { dx: t.dx, dy: t.dy, forward: t.off < 0.4 && t.flat > 0.75 ? 1 : 0, sprint: t.flat > 4 ? 1 : 0 }
      }
      if (phase === 1) {
        if (!hand.held) { k++; next(0); return {} }
        if (since === 30 && o.kind === CORN) return { press: 16 }
        if (since === 40) return { press: 16 }
        if (since < 50) return {}
        if (k % 4 === 3) { next(2); return { press: 4 } }
        const p = slot(o.kind === CORN ? 0 : 1, 0), t = towards(w, p.x, p.y, p.z)
        if (hand.fits && since > 60) { next(3); return { press: 1 } }
        if (since > 900) { next(3); return { press: 2 } }
        return { dx: t.dx, dy: t.dy, forward: t.off < 0.4 && t.flat > 0.9 ? 1 : 0 }
      }
      if (phase === 2) { if (since === 70) { next(3); return { press: 8 } } return { dx: 0.01, dy: -0.004 } }
      if (since > 60) { if (hand.held) return { press: 2 }; k++; next(0) }
      return {}
    }, { ...options, seconds: 50 })
    for (const cue of [1, 3, 4, 6, 8]) assert.ok(seen.has(cue), `never heard cue ${cue}`)
    assert.ok(items.some(i => i.state === AWAY))
  })
test('shapes match the original corner for corner', () => {
  const room = floats(300000), index = new Block(Uint16Array, 345600), table = floats(30), mine = shapes()
  assert.equal(wasm.shapes(room.ptr, 300000, index.ptr, 345600, table.ptr, 30), mine.corners.length / 10)
  mine.parts.forEach(([start, count], k) => { assert.equal(table.view[k * 2], start); assert.equal(table.view[k * 2 + 1], count) })
  assert.deepEqual(mine.index, index.view.slice(0, mine.index.length))
  const old = room.view
  let off = 0
  mine.corners.forEach((n, i) => { if (Math.abs(n - old[i]) > 0.02) off++ })
  assert.ok(off < 60, `${off} numbers differ`)
})

// The original's own checks, carried over.
const post = (x, y, z, w, h, d, kind, tint) => [x, y, z, w, h, d, kind, tint]
const stand = (x, z, records = []) => {
  const w = new Walker(barriers(new Float32Array(records)))
  w.x = x; w.z = z; w.yaw = 0; w.pitch = 0; w.foot = ground(x, z)
  return w
}
const run = (w, ticks, side, forward) => { for (let i = 0; i < ticks; i++) w.tick(side, forward) }
test('wet footsteps age after stopping', () => {
  const w = stand(-12, -15)
  for (let i = 0; i < 9; i++) w.contact()
  assert.equal(w.tracks[3], 1)
  run(w, 65, 0, 0)
  assert.ok(w.tracks[2] > 0.9)
})
test('jump lands, sprint speeds up and the pond carries the walker', () => {
  const w = stand(0, 0)
  w.jump = true
  run(w, 20, 0, 0); assert.ok(w.lift > 0.65)
  run(w, 60, 0, 0); assert.equal(w.lift, 0)
  w.sprint = 1
  run(w, 1, 0, 1); assert.ok(w.z < -0.07)
  const wet = stand(-12, -15)
  run(wet, 180, 0, 0); assert.ok(wet.lift > 0.1 && wet.immersion > 0.7)
})
test('walking speed and bounds', () => {
  const w = stand(0, 0)
  w.step(1, 1); assert.ok(w.x > 0.029 && w.x < 0.03)
  for (let i = 0; i < 2000; i++) w.step(0, 1)
  assert.equal(w.z, -54)
})
test('sprint stops at a trunk and diagonal movement slides free', () => {
  const w = stand(0, 0, post(0, 2, -2, 0.33, 2.35, 0.33, KIND.trunk, 0.5))
  w.sprint = 1
  run(w, 80, 0, 1); assert.ok(w.z > -1.27 && w.z < -1.26)
  run(w, 45, 1, 1); assert.ok(w.x > 1.4 && w.z < -2)
})
test('a fallen log blocks feet and carries a landing until walking off', () => {
  const y = ground(0, 0), w = stand(0, 1, post(0, y + 0.2, 0, 0.3, 1.57, 1.5, KIND.log, 0))
  run(w, 35, 0, 1); assert.ok(w.z > 0.56 && w.z < 0.58)
  w.jump = true
  run(w, 18, 0, 1); run(w, 50, 0, 0)
  assert.ok(w.z < 0.5 && w.foot > y + 0.49 && w.grounded)
  run(w, 55, 0, 1); assert.ok(w.z < -1 && w.lift === 0)
})
test('a rail blocks its span, leaves the gate open and ground cover soft', () => {
  const list = post(1, ground(1, 0) + 0.76, 0, 0.05, 0.062, 0.94, KIND.rail, 0)
  for (const k of [KIND.crown, KIND.grass, KIND.corn]) list.push(...post(1, 0, 1.8, 1, 1, 1, k, 0))
  const shut = stand(0, 0, list), open = stand(0, 1.8, list)
  run(shut, 50, 1, 0); run(open, 50, 1, 0)
  assert.ok(shut.x < 0.69 && open.x > 2)
})
test('boulders block sprint while loose chips stay walkable', () => {
  const w = stand(0, 0, [...post(0, ground(0, -0.4), -0.4, 0.15, 0.11, 0.14, KIND.rock, 0.3), ...post(0, ground(0, -2), -2, 0.75, 1.3, 0.63, KIND.rock, 0.3)])
  w.sprint = 1
  run(w, 50, 0, 1); assert.ok(w.z > -0.97 && w.z < -0.96)
})
test('crouching creeps, lowers the eye and stops at a ledge', () => {
  const y = ground(0, 0), w = stand(0, 0)
  w.walls = new Float32Array([0, 0, 2, 0, -0.3, y + 1, 0])
  w.foot = y + 1; w.crouch = true; w.sprint = 1
  for (let i = 0; i < 180; i++) w.update(1 / 60, 0, 1)
  assert.equal(w.foot, y + 1 > w.foot ? w.foot : y + 1); assert.ok(w.grounded && w.z < -0.5 && w.z > -0.57)
  near(w.eye - w.foot, 0.55, 0.005)
  const from = w.x
  for (let i = 0; i < 60; i++) w.update(1 / 60, 0.7, 0.7)
  assert.ok(w.x > from + 0.2)
  w.jump = true
  for (let i = 0; i < 90; i++) w.update(1 / 60, 0, 1)
  assert.ok(w.z < -1 && w.foot < y + 0.7)
})
test('soft plants bend away, overshoot and settle after release', () => {
  for (const k of [KIND.grass, KIND.corn, KIND.shrub]) {
    const s = new Float32Array(4)
    for (let i = 0; i < 30; i++) flex(s, 0, k, 0.24, 0, 0.01667, 0)
    assert.ok(s[0] > 0.54 && s[1] === 0)
    let recoil = false
    for (let i = 0; i < 120; i++) { flex(s, 0, k, 2, 0, 0.01667, 0); recoil ||= s[0] < 0 }
    assert.ok(recoil && Math.abs(s[0]) < 0.001)
  }
})
const ahead = (w, l) => new Vector3(w.x + l * Math.sin(w.yaw), w.eye, w.z - l * Math.cos(w.yaw))
function holding(kind = 0, walls = new Float32Array(0)) {
  const w = stand(0, 0), o = new Item(kind)
  w.eye = ground(0, 0) + 0.82
  o.radius = 0.07; o.at.copy(ahead(w, 0.7)); o.state = HELD
  const hand = new Hand([o], walls)
  hand.held = o; hand.clock = 1
  return { w, o, hand }
}
test('a throw leaves at 3 to 9 metres a second; dropping and losing focus just let go', () => {
  for (const [frames, press, speed] of [[3, { up: 1 }, 3.3], [70, { up: 1 }, 9], [70, { drop: 1 }, 0], [70, { lost: 1 }, 0]]) {
    const { w, o, hand } = holding()
    hand.update(w, 1.7, 0.0167)
    hand.update(w, 1.7, 0, { down: 1 })
    for (let i = 0; i < frames; i++) hand.update(w, 1.7, 0.0167)
    hand.update(w, 1.7, 0, press)
    assert.equal(hand.held, null); near(o.speed.length(), speed, 0.05)
    if (speed === 9) near(o.speed.y / 9, 0.1736, 0.005)
  }
})
test('a full throw never passes a thin rail or the ground', () => {
  for (let k = 0; k < 20; k++) {
    const { w, o, hand } = holding(0, new Float32Array([0, -3, 2.9, 0, 0.03, 30, 0]))
    w.yaw = (k - 10) * 0.02
    hand.charge = 1; hand.charging = true
    hand.update(w, 1.7, 0.0167); hand.update(w, 1.7, 0.0167, { up: 1 })
    for (let i = 0; i < 240; i++) { hand.update(w, 1.7, 0.0167); assert.ok(o.at.z > -2.95); assert.ok(o.at.y - o.radius > ground(o.at.x, o.at.z) - 0.02) }
    assert.equal(o.state, REST)
  }
})
test('the hand stays out of walls', () => {
  const { w, o, hand } = holding(0, new Float32Array([0, -0.5, 2, 0, 0.1, 30, 0]))
  for (let i = 0; i < 40; i++) hand.update(w, 1.7, 0.0167)
  assert.ok(hand.held === o && o.at.z > -0.34)
})
test('everything starts on dry land and the basket takes only three ears', () => {
  const items = stock(), walls = new Float32Array(socketWalls()), hand = new Hand(items, walls), w = stand(0, 0)
  for (const o of items) { assert.ok(shore(o.at.x, o.at.z) > 1.3); assert.ok(!blocked(o.at.clone().add(new Vector3(0, 0.02, 0)), o.radius, walls)) }
  const goal = slot(0, 0), dx = trail(goal.z) - goal.x, l = Math.hypot(dx, 0.6)
  w.x = goal.x + dx / l; w.z = goal.z + 0.6 / l; w.eye = ground(w.x, w.z) + 0.82
  const d = goal.clone().sub(new Vector3(w.x, w.eye, w.z))
  w.yaw = Math.atan2(d.x, -d.z); w.pitch = Math.asin(d.y / d.length())
  for (let i = 0; i < 4; i++) {
    hand.held = items[4 + i]; hand.held.state = HELD; hand.clock = 1
    hand.update(w, 1.7, 0.0167)
    assert.equal(hand.fits, i < 3 ? 1 : 2)
    hand.update(w, 1.7, 0.0167, { interact: 1 })
    assert.equal(hand.held === null, i < 3)
    for (let n = 0; n < 30; n++) hand.update(w, 1.7, 0.0167)
  }
  assert.equal(stored(items, 0), 3)
})
test('a solid that is open below lets things pass under it, not through it', () => {
  const g = ground(0, -3), walls = new Float32Array([0, -3, 0, 0, -0.5, g + 2, 0]), at = y => new Vector3(0, g + y, -3)
  assert.ok(!blocked(at(0.5), 0.07, walls) && blocked(at(1.5), 0.07, walls) && !blocked(at(2.2), 0.07, walls))
  const o = new Item()
  o.at.copy(at(0.5)); o.speed.y = 6; o.state = LOOSE
  let peak = 0
  for (let i = 0; i < 240 && o.state === LOOSE; i++) { fly(o, walls); peak = Math.max(peak, o.at.y + o.radius - g) }
  assert.ok(peak > 1 && peak < 1.12 && o.at.y - g < 0.2)
})
test('a held thing stays seated in the paw at any pace, and calm means calm', () => {
  const stroll = (kind, speed, calm, frames) => {
    const { w, o, hand } = holding(kind), paws = new Paws([o])
    w.sprint = speed > 0 ? 1 : 0
    let low = 9, high = -9
    for (let i = 0; i < frames; i++) {
      w.z -= speed / 60
      paws.update(w, hand, 1.7, 1 / 60, { calm })
      if (i > 40) { low = Math.min(low, paws.hands[1].at.y); high = Math.max(high, paws.hands[1].at.y) }
    }
    return { paws, swing: high - low, kind }
  }
  for (const kind of [0, 1]) for (const speed of [0, 5]) {
    const { paws } = stroll(kind, speed, false, 90), thing = paws.things.find(t => t.held)
    near(new Vector3().setFromMatrixPosition(thing.frame).distanceTo(paws.hands[0].at), seat(kind).length() * SPAN, 0.002)
  }
  const lively = stroll(0, 5, false, 100).swing, calm = stroll(0, 5, true, 100).swing
  assert.ok(lively > 0.08 && calm < lively * 0.4)
})
