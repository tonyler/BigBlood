import test from 'node:test'
import assert from 'node:assert/strict'
import { Stick } from '../src/stick.js'
import { Pedals } from '../src/pedals.js'

const thing = () => ({ style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, querySelector: () => ({ style: {} }) })

test('the thumb walks, runs past the ring, and locks', () => {
  const s = new Stick(thing())
  s.grab(120, 280)
  assert.deepEqual(s.read(), { x: 0, y: 0 })
  s.move(120, 245); assert.ok(s.read().y > 0.5 && !s.runs)
  s.move(120, 205); assert.ok(s.read().y === 1 && s.runs && !s.ready)
  s.free(true); assert.ok(!s.locked && s.read().y === 0)
  s.grab(120, 280); s.move(130, 170); assert.ok(s.ready)
  s.free(true); assert.ok(s.locked && s.runs); assert.deepEqual(s.read(true), { x: 0, y: 1 })
  s.grab(100, 300); assert.ok(!s.locked && s.read().y === 0)
})
test('a thumb taken away by the system never locks, sideways never runs, and high up the lock comes closer', () => {
  const s = new Stick(thing())
  s.grab(120, 280); s.move(120, 160); s.free(false); assert.ok(!s.locked)
  s.grab(120, 280); s.move(260, 270); assert.ok(!s.runs && s.read().x > 0.9)
  s.free(true); assert.ok(!s.locked)
  s.grab(120, 110); s.move(120, 30); assert.ok(s.ready)
  // At the wheel a thumb a little askew drives straight on.
  s.grab(120, 280); s.move(130, 225); assert.equal(s.read(true).x, 0); assert.ok(s.read().x > 0)
})
test('at a wheel only left and right count, turning back works at once, and the lock belongs to the pedals', () => {
  const s = new Stick(thing()); s.wheel = s.drives = true
  s.grab(120, 280); s.move(176, 330); assert.deepEqual(s.read(true), { x: 1, y: 0 }, 'a thumb that steers and sinks does not brake')
  s.move(300, 280); assert.equal(s.read(true).x, 1); s.move(230, 280); assert.ok(s.read(true).x < 0.2, 'the ring came along'); s.move(180, 280); assert.ok(s.read(true).x < -0.9)
  s.grab(120, 200); s.move(125, 262); assert.equal(s.read(true).y, 0, 'pulled back it does not brake')
  s.grab(120, 280); s.move(120, 160); s.free(true); assert.ok(!s.locked && s.read(true).x === 0)
  s.lock(true); s.grab(120, 280); s.move(176, 280); assert.ok(s.locked); assert.deepEqual(s.read(true), { x: 1, y: 1 }, 'the gas stays on while it steers')
  s.free(true); assert.ok(s.locked)
})
test('the right thumb: gas, brake, from one to the other, both, and the lock', () => {
  const pedal = (left, right) => ({ on: {}, has: new Set(), addEventListener(k, f) { this.on[k] = f }, setPointerCapture() {}, getBoundingClientRect: () => ({ left, right, top: 200, bottom: 300, width: right - left }), classList: { toggle() {} } })
  const gas = pedal(600, 700), brake = pedal(480, 570), keys = new Set(), locked = []
  const p = new Pedals([[gas, 'gas'], [brake, 'back']], { keys, at: a => [a.clientX, a.clientY], lock: on => locked.push(on), locks: () => true })
  const say = (b, kind, pointerId, clientX, clientY) => { b.on[kind]({ pointerId, clientX, clientY }); return [...keys].sort().join() }
  assert.equal(say(gas, 'pointerdown', 1, 650, 250), 'gas'); assert.deepEqual(locked.splice(0), [false])
  assert.equal(say(gas, 'pointermove', 1, 585, 250), 'gas', 'between them nothing changes'); assert.equal(say(gas, 'pointermove', 1, 530, 250), 'back')
  assert.equal(say(gas, 'pointermove', 1, 650, 250), 'gas'); assert.equal(say(brake, 'pointerdown', 2, 520, 250), 'back,gas', 'two thumbs hold both')
  assert.equal(say(brake, 'pointerup', 2, 520, 250), 'gas'); locked.length = 0
  say(gas, 'pointermove', 1, 650, 170); assert.equal(say(gas, 'pointerup', 1, 650, 170), ''); assert.deepEqual(locked, [true])
  // A thumb the system takes away locks nothing, and looking away lifts both.
  say(gas, 'pointerdown', 1, 650, 250); say(gas, 'pointermove', 1, 650, 150); locked.length = 0; assert.equal(say(gas, 'pointercancel', 1, 650, 150), ''); assert.deepEqual(locked, [])
  say(brake, 'pointerdown', 3, 520, 250); p.off(); assert.equal(keys.size, 0)
})
