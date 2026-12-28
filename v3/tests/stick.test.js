import test from 'node:test'
import assert from 'node:assert/strict'
import { Stick } from '../src/stick.js'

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
