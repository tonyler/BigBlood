import test from 'node:test'
import assert from 'node:assert/strict'
import { daylight, lightAt } from '../src/world/daylight.js'
import { frond } from '../src/world/arenas.js'
import { PAINT, build } from '../src/world/fields.js'
import { reach } from '../src/graphics/splats.js'
import { flicker, within } from './flicker.js'

const solid = (...b) => [...b, 0, 0]
const ground = solid(-10, -10, 10, 10, -1, 0), box = [-10, -10, 10, 10]
// A house of thin walls, 8 by 8 metres and 3 high. `door`: how wide the gap in its front is.
const house = (door = 0) => [ground, solid(-4, -4, -3.9, 4, 0, 3), solid(3.9, -4, 4, 4, 0, 3), solid(-4, -4, 4, -3.9, 0, 3), solid(-4, 3.9, -door / 2, 4, 0, 3), solid(door / 2, 3.9, 4, 4, 0, 3), solid(-4, -4, 4, 4, 3, 3.2)]

test('Under the open sky it is bright, and a shut house keeps every bit of it out', () => {
  const open = daylight([ground], box), shut = daylight(house(), box)
  assert.ok(lightAt(open, 0, 1, 0) > 0.98 && lightAt(shut, 8, 1.5, 8) > 0.9)
  for (let x = -3.6; x <= 3.6; x += 0.3) for (let z = -3.6; z <= 3.6; z += 0.3) for (const y of [0.1, 1.5, 2.9]) assert.ok(lightAt(shut, x, y, z) < 0.01, `light at ${x}, ${y}, ${z}`)
})
test('Through a door daylight comes in, less and less the deeper one goes, and never all at once', () => {
  const day = daylight(house(2), box), way = [3.5, 2, 0, -2, -3.5].map(z => lightAt(day, 0, 1.2, z))
  assert.ok(way[0] > 0.4 && way[0] < 0.95)
  way.slice(1).forEach((v, i) => assert.ok(v < way[i], way.join()))
  assert.ok(way.at(-1) > 0.02)
  for (let z = -3.6; z < 3.3; z += 0.05) assert.ok(Math.abs(lightAt(day, 0, 1.2, z + 0.05) - lightAt(day, 0, 1.2, z)) < 0.08)
})
test('Daylight is the same a thousand metres up and thousands away', () => {
  const far = [6300, 1000, -4200], moved = house(2).map(b => b.map((v, i) => i < 6 ? v + far[[0, 2, 0, 2, 1, 1][i]] : v))
  const near = daylight(house(2), box), off = daylight(moved, box.map((v, i) => v + far[i % 2 * 2]))
  for (const p of [[0, 1, 0], [1, 2, 3], [-6, 1, 6], [3, 0.2, -3]]) assert.ok(Math.abs(lightAt(near, ...p) - lightAt(off, ...p.map((v, i) => v + far[i]))) < 0.02)
})
test('Paint ends where the wall ends, and in the corner', () => {
  const wall = solid(0, 0, 0.2, 4, 0, 3), size = 0.2
  const ends = (y, z, more = []) => reach([wall, ...more], { at: [0.2, y, z], n: [1, 0, 0], size })
  assert.deepEqual(ends(1.5, 2), [9, 9, 9, 9])
  const edge = ends(1.5, 0.1); assert.ok(edge.filter(v => v < 9).length === 1 && Math.abs(Math.min(...edge) - 0.1) < 0.02, edge.join())
  const top = ends(2.95, 2); assert.ok(Math.abs(Math.min(...top) - 0.05) < 0.02, top.join())
  const corner = ends(1.5, 2, [solid(0, 2.15, 3, 2.4, 0, 3)]); assert.ok(Math.abs(Math.min(...corner) - 0.15) < 0.02, corner.join())
  assert.deepEqual(reach([], { at: [0, 1, 0], n: [1, 0, 0], size }), [9, 9, 9, 9])
})
test('The pieces of a palm leaf hold together', () => {
  const pieces = [], way = [[0, 0], [0.5, 0.2], [1, 0], [1.4, -0.6]]
  frond({ box: (x, y, z, w, h, l, paint, { tip }) => pieces.push({ y, z, l, t: tip * Math.PI / 180 }) }, way, [0.3, 0.4, 0.2], 'leaf 5f9f42')
  assert.equal(pieces.length, 3)
  // Each reaches both of its points, and a little beyond.
  pieces.forEach(({ y, z, l, t }, i) => [-1, 1].forEach((s, n) => { const [a, b] = way[i + n]; assert.ok(Math.hypot(z + s * l / 2 * Math.cos(t) - a, y - s * l / 2 * Math.sin(t) - b) < 0.03) }))
})
test('No two walls of a paintball field lie in one place and flicker', () => {
  for (const m of PAINT) {
    const { kit, way } = build(m), inside = within(kit.solids), [worst] = flicker(kit, { hidden: q => q[1] < way.floor || inside(q) })
    assert.equal(worst, undefined, `${m.name}: ${worst && worst.at.map((v, i) => (v - m.at[i]).toFixed(2)) + ' ' + worst.paints}`)
  }
})
