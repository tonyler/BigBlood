import test from 'node:test'
import assert from 'node:assert/strict'
import { aileron, flap, flown, plane, propeller, rudder } from '../src/graphics/machines.js'
import { LINE } from '../src/game/rides.js'
import { Kit } from '../src/world/kit.js'
import { fights } from './sheets.js'

test('no two sheets of the plane lie in the same plane, that would flicker', () => {
  LINE.forEach(({ coat }, i) => assert.deepEqual(fights(flown(coat, plane, i + 1)), []))
  for (const draw of [rudder, flap, aileron, propeller]) assert.deepEqual(fights(draw), [])
})

test('every corner of the plane is somewhere, and it is not too heavy for a phone', () => {
  let many = 0
  for (const draw of [plane, rudder, flap, aileron, aileron, propeller]) {
    const k = new Kit()
    draw(k)
    assert.ok(k.position.every(Number.isFinite) && k.normal.every(Number.isFinite))
    many += k.index.length / 3
  }
  assert.ok(many < 16000, many + ' triangles')
})
