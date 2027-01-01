import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Block, SOURCE, floats, wasm } from './original.js'
import { ground, shore, trail } from '../src/world/terrain.js'
import { KIND, SHADE, barriers, plant } from '../src/world/plants.js'
import { Walker } from '../src/game/walker.js'
import { flex } from '../src/game/springs.js'
import { AWAY, CORN, CUE, HELD, Hand, Item, LOOSE, REST, STOWED, WORN, blocked, fly, slot, socketWalls, stock, stored } from '../src/game/items.js'
import { KINDS, nameOf } from '../src/game/kinds.js'
import { GOODS } from '../src/game/goods.js'
import { FLAME, MORE, Paws, SPAN, wrap } from '../src/character/paws.js'
import { shapes } from '../src/character/shapes.js'
import { marker } from '../src/character/goods.js'

const near = (a, b, tolerance, what = '') => assert.ok(Math.abs(a - b) <= tolerance, `${what} ${a} is not ${b}`)
const v = new Float32Array(SOURCE), total = plant(v, new Uint8Array(SHADE * SHADE)), records = v.subarray(0, total * 8)

// Plays the same input on the original build and on the port. The paws' looks and the later
// items are v3's own, so this compares the walk, the eight first items and what they do.
function session(route, { aspect = 1.7, seconds = 60 } = {}) {
  const source = floats(SOURCE), dark = new Block(Uint8Array, SHADE * SHADE)
  const m = floats(68), walls = floats(4096 * 7), props = floats(128), hand = floats(16), drawn = floats(256)
  for (const b of [m, hand, drawn]) b.view.fill(0)
  assert.equal(wasm.plant(source.ptr, SOURCE, dark.ptr, dark.length), total)
  const size = wasm.stock(props.ptr, 128, walls.ptr, walls.length, wasm.barriers(source.ptr, total * 8, walls.ptr, walls.length))
  const all = new Float32Array([...barriers(records), ...socketWalls()])
  assert.equal(size, all.length)
  const items = stock().slice(0, 8), walker = new Walker(all), grip = new Hand(items, all)
  // Momentum came later; everything else still goes by the first Sunvale's rules.
  walker.momentum = false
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
    wasm.carry(props.ptr, 128, hand.ptr, 16, m.ptr, 68, walls.ptr, size, drawn.ptr, 256, aspect, dt, i.press)
    const p = i.press
    grip.update(walker, aspect, dt, { interact: p & 1, drop: p & 2, down: p & 4, up: p & 8, use: p & 16, lost: p & 32 })
    const s = m.view, held = hand.view, t = props.view, at = `frame ${n}`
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
for (const [name, options] of [['desktop', {}], ['an upright phone', { aspect: 0.46 }]])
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
test('item, basket and cairn shapes match the original corner for corner', () => {
  const room = floats(300000), index = new Block(Uint16Array, 345600), table = floats(30), mine = shapes()
  wasm.shapes(room.ptr, 300000, index.ptr, 345600, table.ptr, 30)
  let off = 0
  // The paw is new in v3, so everything after it starts at another number.
  for (let k = 1; k < 6; k++) {
    const [start, count] = mine.parts[k], from = table.view[k * 2]
    assert.equal(table.view[k * 2 + 1], count)
    const a = mine.index.slice(start, start + count), b = index.view.slice(from, from + count)
    const lowA = a.reduce((x, y) => Math.min(x, y)), lowB = b.reduce((x, y) => Math.min(x, y)), high = a.reduce((x, y) => Math.max(x, y))
    assert.ok(a.every((n, i) => n - lowA === b[i] - lowB))
    for (let i = 0; i < (high - lowA + 1) * 10; i++) if (Math.abs(mine.corners[lowA * 10 + i] - room.view[lowB * 10 + i]) > 0.02) off++
  }
  assert.ok(off < 60, `${off} numbers differ`)
})

// The original's own checks, carried over.
const post = (x, y, z, w, h, d, kind, tint) => [x, y, z, w, h, d, kind, tint]
const stand = (x, z, records = []) => {
  const w = new Walker(barriers(new Float32Array(records)))
  w.x = x; w.z = z; w.yaw = 0; w.pitch = 0; w.foot = ground(x, z)
  w.momentum = false
  return w
}
const run = (w, ticks, side, forward) => { for (let i = 0; i < ticks; i++) w.tick(side, forward) }
test('legs push off and brake, and a leap keeps its way', () => {
  const w = stand(0, 6), speed = () => Math.hypot(...w.go) * 60, top = 0.042 * 1.78 * 60
  w.momentum = true; w.sprint = 1
  run(w, 3, 0, 1); assert.ok(speed() > 0.3 * top && speed() < 0.6 * top)
  run(w, 27, 0, 1); assert.ok(speed() > 0.98 * top)
  const from = w.z
  run(w, 40, 0, 0); assert.equal(speed(), 0)
  assert.ok(from - w.z > 0.2 && from - w.z < 0.45, `slid ${from - w.z}`)
  run(w, 30, 0, 1); w.jump = true; run(w, 1, 0, 1)
  run(w, 10, 0, -1); assert.ok(!w.grounded && w.go[1] < 0, 'no turning back in the air')
  // Pushing against a trunk saves up no speed.
  const shut = stand(0, 0, post(0, 2, -2, 0.33, 2.35, 0.33, KIND.trunk, 0.5))
  shut.momentum = true; run(shut, 120, 0, 1); assert.ok(Math.hypot(...shut.go) < 0.001)
})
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
  const items = stock(), ears = items.filter(o => o.kind === CORN), walls = new Float32Array(socketWalls()), hand = new Hand(items, walls), w = stand(0, 0)
  for (const o of items) { assert.ok(shore(o.at.x, o.at.z) > 1.3); assert.ok(!blocked(o.at.clone().add(new Vector3(0, 0.02, 0)), o.radius, walls)) }
  const goal = slot(0, 0), dx = trail(goal.z) - goal.x, l = Math.hypot(dx, 0.6)
  w.x = goal.x + dx / l; w.z = goal.z + 0.6 / l; w.eye = ground(w.x, w.z) + 0.82
  const d = goal.clone().sub(new Vector3(w.x, w.eye, w.z))
  w.yaw = Math.atan2(d.x, -d.z); w.pitch = Math.asin(d.y / d.length())
  for (let i = 0; i < 4; i++) {
    hand.held = ears[i]; hand.held.state = HELD; hand.clock = 1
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
    near(new Vector3().setFromMatrixPosition(thing.frame).distanceTo(paws.hands[0].at), new Vector3(...KINDS[kind].seat).add(KINDS[kind].hold.thick ? wrap(KINDS[kind].hold.thick).middle : new Vector3()).length() * SPAN, 0.002)
  }
  const lively = stroll(0, 5, false, 100).swing, calm = stroll(0, 5, true, 100).swing
  assert.ok(lively > 0.08 && calm < lively * 0.4)
})

// Items as a table, and the four that came with it.
const frames = (w, hand, paws, n, press = {}, forward = 0, options = {}) => {
  for (let i = 0; i < n; i++) {
    w.update(1 / 60, 0, forward)
    hand.update(w, 1.7, 1 / 60, i ? { using: press.using } : press)
    paws?.update(w, hand, 1.7, 1 / 60, options)
  }
}
const inHand = (name, walls) => { const h = holding(KINDS.findIndex(k => k.name === name), walls); return { ...h, paws: new Paws([h.o]), kind: KINDS[h.o.kind] } }
const LOOSE_KINDS = KINDS.filter(k => !k.worn)
// Where a point in the eye's space lies on the screen, from -1 to 1.
const onScreen = (p, { lens }) => [p.x / (-p.z * lens.half * lens.aspect), p.y / (-p.z * lens.half)]
test('every item has all it needs, and waits on dry land', () => {
  const all = stock()
  KINDS.forEach((k, n) => {
    const what = k.name
    assert.ok(k.name && k.radius > 0 && (k.places.length || GOODS.includes(k) || k.goods || k.game), what)
    assert.equal(all.filter(o => o.kind === n).length, k.places.length, what)
    assert.equal(nameOf(new Item(n)), k.name)
    if (k.worn) return                     // worn on the back, no paw holds it
    for (const p of [k.hold, k.use?.pose].filter(Boolean)) for (const v of [p.at, p.toes, p.back, p.elbow]) assert.ok(v.length === 3 && v.every(Number.isFinite), what)
    assert.ok(k.seat.length === 3 && k.turn.length === 3 && k.size > 0, what)
    if (k.use) assert.ok(['eat', 'toggle', 'hold'].includes(k.use.does) && k.use.word, what)
  })
  assert.equal(shapes(MORE).parts.length, 6 + MORE.length)
  for (const a of all) for (const b of all) if (a !== b) assert.ok(a.at.distanceTo(b.at) > 0.25)
})
test('held things and their paws stay on screen, left of the touch buttons', () => {
  for (const kind of LOOSE_KINDS) for (const edge of [1, 0.45]) {
    const { w, hand, paws } = inHand(kind.name)
    frames(w, hand, paws, 60, {}, 0, { edge })
    const wanted = kind.paws === 2 ? [0, 1] : [0]
    assert.deepEqual(paws.hands.map(h => h.shown), [true, wanted.length === 2], kind.name)
    for (const k of wanted) {
      const [x, y] = onScreen(paws.hands[k].at, paws)
      assert.ok(Math.abs(x) < 0.8 && y > -1 && y < 0.1, `${kind.name} paw ${k} at ${x}, ${y}`)
      if (edge < 1) assert.ok(x < edge, `${kind.name} paw under the buttons`)
    }
    const thing = paws.things.find(t => t.held), [x, y] = onScreen(new Vector3().setFromMatrixPosition(thing.frame), paws)
    assert.ok(Math.abs(x) < 0.8 && y > -1.15 && y < 0.1, `${kind.name} at ${x}, ${y}`)
  }
})
test('things lie against the palm, never on the back of the paw', () => {
  const palm = h => new Vector3(0, -1, 0).transformDirection(h.frame)
  for (const kind of LOOSE_KINDS) {
    const { w, hand, paws } = inHand(kind.name)
    for (const press of [{}, { use: 1, using: true }]) {
      frames(w, hand, paws, 30, press)
      const thing = paws.things.find(t => t.held && t.shape !== FLAME)
      if (!thing) continue                    // binoculars at the eyes are not drawn
      const at = new Vector3().setFromMatrixPosition(thing.frame), h = paws.hands[0]
      // What points ahead has the paw around its grip, the palm to the side of it.
      if (kind.shape === marker) { assert.ok(palm(h).x < -0.6 && h.clasp.z > 1 && at.distanceTo(h.at) < SPAN * 1.6, kind.name); continue }
      assert.ok(at.clone().sub(h.at).dot(palm(h)) > 0.2 * SPAN, kind.name)
      // What stands upright in a fist shows the palm to the eye.
      if (kind.hold.thick) assert.ok(palm(h).z > 0.25 && h.clasp.z > 1, kind.name)
    }
  }
})
test('empty paws rest out of sight, and take turns in a run', () => {
  const w = stand(0, 0), hand = new Hand([], w.walls), paws = new Paws([])
  frames(w, hand, paws, 40, {}, 1)
  assert.ok(!paws.hands[0].shown && !paws.hands[1].shown)
  w.sprint = 1
  let ahead = 0, last = 0, jump = 0
  const before = [null, null]
  for (let i = 0; i < 160; i++) {
    frames(w, hand, paws, 1, {}, 1)
    const at = paws.hands.map(h => h.at.clone())
    at.forEach((p, k) => { if (before[k]) jump = Math.max(jump, p.distanceTo(before[k])); before[k] = p })
    const lead = Math.sign(at[1].y - at[0].y)
    if (i > 40 && lead !== last) ahead++
    last = lead
  }
  assert.ok(paws.hands[0].shown && paws.hands[1].shown)
  assert.ok(ahead >= 4, `the paws took turns ${ahead} times`); assert.ok(jump < 0.06, `a paw jumped ${jump} m in one frame`)
})
test('binoculars bring the world closer until lowered, dropped or running', () => {
  for (const stop of ['use', 'drop', 'run']) {
    const { w, o, hand, paws, kind } = inHand('Binoculars')
    frames(w, hand, paws, 30)
    assert.equal(paws.zoom, 1)
    frames(w, hand, paws, 60, { use: 1 })
    near(paws.zoom, kind.zoom, 0.01); assert.ok(o.on && paws.glass > 0.99)
    if (stop === 'run') w.sprint = 1
    frames(w, hand, paws, 60, stop === 'run' ? {} : { [stop]: 1 }, stop === 'run' ? 1 : 0)
    assert.ok(!o.on); near(paws.zoom, 1, 0.01); assert.ok(paws.glass < 0.01)
  }
})
test('the lighter lights what is in front of it, and goes out when let go', () => {
  const { w, o, hand, paws } = inHand('Lighter')
  frames(w, hand, paws, 30)
  assert.equal(paws.lamp.strength, 0)
  frames(w, hand, paws, 40, { use: 1 })
  assert.ok(paws.lamp.strength > 0.5 && paws.lamp.at.z < -0.3 && paws.lamp.at.length() < 1)
  frames(w, hand, paws, 40, { drop: 1 })
  assert.ok(!o.on && paws.lamp.strength < 0.01)
})
test('the radio talks only while the button is down', () => {
  const { w, o, hand, paws } = inHand('Radio')
  frames(w, hand, paws, 20, { use: 1, using: true }); assert.ok(o.on)
  const cues = hand.cues
  frames(w, hand, paws, 2); assert.ok(!o.on && hand.cue === CUE.stop && hand.cues === cues + 1)
})
const thrown = (record, pitch, charge = 40) => {
  const w = stand(0, 0, record), h = inHand('Rope', w.walls)
  w.eye = ground(0, 0) + 0.82; w.pitch = pitch
  frames(w, h.hand, h.paws, 5); frames(w, h.hand, h.paws, charge, { down: 1 }); frames(w, h.hand, h.paws, 70, { up: 1 })
  assert.ok(h.o.line.out && h.hand.held === h.o && h.paws.hands[0].shown && h.paws.hands[1].shown)
  return { ...h, w }
}
test('a thrown rope catches on a tree, is climbed paw over paw and let go', () => {
  const g = ground(0, -2.5), { w, o, hand, paws } = thrown(post(0, g + 1.4, -2.5, 0.33, 2.35, 0.33, KIND.trunk, 0.5), 0.15), { line } = o
  assert.ok(line.hook?.tree)
  frames(w, hand, paws, 1, { interact: 1 }); assert.equal(w.climb, null, 'too far away to climb')
  w.z = -1.4
  frames(w, hand, paws, 30, { interact: 1 }); assert.ok(w.climb)
  for (const h of paws.hands) assert.ok(new Vector3(0, -1, 0).transformDirection(h.frame).z > 0.4, 'the palm holds the rope')
  const from = w.foot, higher = new Set()
  for (let i = 0; i < 120; i++) { frames(w, hand, paws, 1, {}, 1); higher.add(paws.hands[0].at.y > paws.hands[1].at.y) }
  assert.ok(w.foot > from + 0.8 && w.foot < line.hook.y); assert.equal(higher.size, 2)
  assert.ok(paws.cord.every(p => Number.isFinite(p.x + p.y + p.z)))
  frames(w, hand, paws, 90, { interact: 1 }); assert.ok(!w.climb && w.lift === 0)
  // Pulling hard brings it loose and back.
  frames(w, hand, paws, 600, { using: true }); assert.ok(!line.out && hand.held === o)
})
test('a rope over a boulder leads to the top of it', () => {
  const g = ground(0, -2.5), { w, o, hand, paws } = thrown(post(0, g + 0.5, -2.5, 0.8, 0.9, 0.8, KIND.rock, 0.3), 0.1), top = o.line.hook?.y
  assert.ok(o.line.hook && !o.line.hook.tree)
  w.z = -1.2
  frames(w, hand, paws, 20, { interact: 1 }); assert.ok(w.climb)
  frames(w, hand, paws, 200, {}, 1)
  assert.ok(!w.climb && top - g > 0.8)
  frames(w, hand, paws, 30); assert.ok(paws.hands.every(h => h.at.length() > 0.3))
})
test('a rope that missed is pulled back in, paw over paw', () => {
  const { w, o, hand, paws } = thrown([], 0), far = o.line.end.at.distanceTo(o.at)
  assert.ok(!o.line.hook && far > 2)
  const higher = new Set()
  let n = 0
  for (; o.line.out && n < 700; n++) { frames(w, hand, paws, 1, { using: true }); higher.add(paws.hands[0].fist.z < paws.hands[1].fist.z) }
  assert.ok(!o.line.out && hand.held === o, `still out after ${n} frames`); assert.equal(higher.size, 2)
})

// The backpack.
const PACK = KINDS.findIndex(k => k.carries), numbered = name => KINDS.findIndex(k => k.name === name)
function camp(...kinds) {
  const w = stand(0, 0), items = kinds.map(kind => new Item(typeof kind === 'string' ? numbered(kind) : kind))
  for (const [i, o] of items.entries()) { o.at.set(20 + i, 0, 20); o.at.y = ground(20 + i, 20) + o.radius }
  const hand = new Hand(items, new Float32Array(0)), paws = new Paws(items)
  // Puts a thing in front of the eye and presses E.
  const grab = o => { o.at.copy(ahead(w, 0.8)); o.state = REST; frames(w, hand, paws, 1); frames(w, hand, paws, 20, { interact: 1 }) }
  return { w, items, hand, paws, grab, go: (n, press) => frames(w, hand, paws, n, press) }
}
const inside = hand => hand.slots.map(o => o ? KINDS[o.kind].name : '')
test('without the backpack one thing at a time, and the keys for it do nothing', () => {
  const { items: [rock, corn], hand, grab, go } = camp(0, CORN)
  grab(rock); assert.equal(hand.held, rock)
  corn.at.copy(rock.at); corn.state = REST; go(1)
  assert.equal(hand.near, null)
  go(5, { slot: 2 }); go(5, { turn: 1 }); go(5, { unpack: 1 })
  assert.equal(hand.held, rock); assert.equal(hand.pack, null); assert.equal(hand.slots, null)
})
test('the backpack takes five things, also the one already in the paw, and no sixth', () => {
  const { items, hand, paws, grab } = camp('Lighter', PACK, 0, CORN, 'Radio', 'Rope', 0)
  grab(items[0]); grab(items[1])
  assert.equal(items[1].state, WORN); assert.equal(hand.held, items[0]); assert.equal(hand.cue, CUE.equip)
  for (const o of items.slice(2, 6)) grab(o)
  assert.deepEqual(inside(hand), ['Lighter', 'Rock', 'Corn', 'Radio', 'Rope'])
  assert.equal(hand.held, items[0])
  assert.ok(items.slice(2, 6).every(o => o.state === STOWED))
  assert.ok(paws.things.filter(t => t.held).length === 1)
  grab(items[6])
  assert.equal(hand.cue, CUE.full); assert.equal(items[6].state, REST); assert.equal(inside(hand).length, 5)
})
test('a number or the wheel puts one thing away and brings out another', () => {
  const { items: [pack, lighter, corn], hand, paws, grab, go } = camp(PACK, 'Lighter', CORN)
  grab(pack); assert.equal(hand.held, null)
  grab(lighter); grab(corn)
  go(3, { use: 1 }); assert.ok(lighter.on)
  go(30, { slot: 1 })
  assert.ok(!lighter.on && lighter.state === STOWED && hand.held === corn && corn.state === HELD && paws.lamp.strength === 0)
  go(30, { turn: 1 }); assert.equal(hand.chosen, 2); assert.equal(hand.held, null)
  go(5, { turn: 1 }); go(5, { turn: 1 }); go(5, { turn: 1 }); assert.equal(hand.chosen, 0); assert.equal(hand.held, lighter)
  go(5, { turn: -1 }); assert.equal(hand.chosen, 4)
  go(5, { slot: 8 }); assert.equal(hand.chosen, 4)
})
test('letting go empties only the chosen square; leaving the page keeps everything', () => {
  const { items: [pack, rock, corn], hand, grab, go } = camp(PACK, 0, CORN)
  grab(pack); grab(rock); grab(corn)
  go(5, { lost: 1 }); assert.equal(hand.held, rock)
  go(5, { drop: 1 }); assert.deepEqual(inside(hand), ['', 'Corn', '', '', ''])
  go(5, { slot: 1 }); go(1, { down: 1 }); go(20); go(5, { up: 1 })
  assert.deepEqual(inside(hand), ['', '', '', '', '']); assert.ok(corn.state === LOOSE || corn.state === REST)
})
test('taken off, the backpack keeps what is inside; the paw keeps what it holds', () => {
  const { items: [pack, rock, corn, radio], hand, paws, grab, go } = camp(PACK, 0, CORN, 'Radio')
  grab(pack); for (const o of [rock, corn, radio]) grab(o)
  go(80, { unpack: 1 })
  assert.equal(hand.pack, null); assert.equal(hand.held, rock); assert.equal(pack.state, REST)
  assert.ok(pack.at.y - ground(pack.at.x, pack.at.z) < 0.2)
  assert.equal(corn.state, STOWED); assert.ok(!paws.things.some(t => t.held && t.shape === 2))
  grab(pack); assert.deepEqual(inside(hand), ['Rock', 'Corn', 'Radio', '', ''])
})
test('backpack or parachute, never both: one goes on, the other comes off, full as it was', () => {
  const { w, items: [pack, chute, rock, corn], hand, paws, grab, go } = camp(PACK, 'Parachute', 0, CORN)
  grab(pack); grab(rock); grab(corn); grab(chute)
  assert.equal(hand.pack, chute); assert.equal(chute.state, WORN); assert.equal(hand.wears, 'chute'); assert.ok(w.chute)
  assert.notEqual(pack.state, WORN); assert.equal(hand.slots, null); assert.equal(hand.held, rock); assert.equal(corn.state, STOWED)
  go(80); assert.ok(pack.at.y - ground(pack.at.x, pack.at.z) < 0.2)
  grab(pack); assert.equal(hand.wears, 'pack'); assert.ok(!w.chute); assert.notEqual(chute.state, WORN)
  assert.deepEqual(inside(hand), ['Rock', 'Corn', '', '', ''])
  go(80, { unpack: 1 }); assert.equal(hand.pack, null); assert.equal(hand.wears, '')
  assert.ok(paws.things.length)
})
test('no swapping while the rope is out', () => {
  const { items: [pack, rope, rock], hand, grab, go } = camp(PACK, 'Rope', 0)
  grab(pack); grab(rope); grab(rock)
  go(1, { down: 1 }); go(20); go(5, { up: 1 })
  assert.ok(rope.line.out)
  go(2, { slot: 1 }); assert.equal(hand.held, rope); assert.equal(hand.cue, CUE.busy)
  go(2, { unpack: 1 }); assert.equal(hand.pack, pack)
})
