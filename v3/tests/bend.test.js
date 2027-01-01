import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Blocks } from '../src/world/blocks.js'
import { between, bent, long } from '../src/game/bend.js'
import { LOOSE, flight, strand } from '../src/game/items.js'
import { LONGEST, Line } from '../src/game/rope.js'
import { ground } from '../src/world/terrain.js'

// A cord and what stands in its way: it goes over and round, never through.
const X = 140, Z = -60, G = Math.max(...[-6, -3, 0, 3, 6].flatMap(a => [-6, -3, 0, 3, 6].map(b => ground(X + a, Z + b, 99))))
const vec = (x, y, z) => new Vector3(X + x, G + y, Z + z)
// The boxes are given about that place; the ground is a floor there.
const yard = (...boxes) => { const walls = []; walls.blocks = new Blocks([[X - 12, Z - 12, X + 12, Z + 12, G - 4, G], ...boxes.map(([x0, z0, x1, z1, top, low = -1]) => [X + x0, Z + z0, X + x1, Z + z1, G + low, G + top])]); return walls }
const WALL = [-0.15, -2, 0.15, 2, 3], LOW = [-0.15, -4, 0.15, 4, 0.9], HOUSE = [-2, -1.5, 2, 1.5, 3.2]
// How deep the cord as drawn goes into any of them, at worst, and where.
function inside(points, walls) {
  let worst = 0
  for (let i = 1; i < points.length; i++) for (let k = 0; k <= 4; k++) {
    const p = points[i - 1].clone().lerp(points[i], k / 4)
    for (const b of walls.blocks.near(p.x, p.z).slice(1)) worst = Math.max(worst, Math.min(p.x - b[0], b[2] - p.x, p.z - b[1], b[3] - p.z, b[5] - p.y, p.y - b[4]))
  }
  return worst
}
function held(walls) {
  const line = new Line(strand(1)), dog = { x: 0, z: 0, y: 0.75 }
  const at = () => vec(dog.x, dog.y, dog.z)
  const run = (n, ok = () => {}) => { for (let k = 0; k < n; k++) { flight(line, walls, G); const back = line.tick(at(), null, walls, at()); ok(k); if (back) return true } return false }
  return { line, dog, at, run, throws(x, y, z) { line.cast(at(), new Vector3(x, y, z), LOOSE) } }
}

test('the line between two points: free, through a wall, over it, under a ceiling', () => {
  const walls = yard(WALL, [3, -1, 5, 1, 2.4, 2.2])
  assert.equal(between(vec(-2, 1, 3), vec(2, 1, 3), walls), null)
  assert.ok(between(vec(-2, 1, 0), vec(2, 1, 0), walls))
  assert.equal(between(vec(-2, 3.2, 0), vec(2, 3.2, 0), walls), null)
  assert.equal(between(vec(2.5, 1, 0), vec(5.5, 1, 0), walls), null)
  assert.ok(between(vec(4, 1, 0), vec(4, 3, 0.2), walls))
})
test('thrown over a low wall it lies across it', () => {
  const walls = yard(LOW), { line, dog, at, run, throws } = held(walls)
  dog.x = -1.5; throws(5, 4, 0)
  run(400, k => assert.ok(inside(line.path(at()), walls) < 0.1, `tick ${k}: ${inside(line.path(at()), walls)}`))
  assert.ok(line.end.at.x > X + 0.3, 'it lies on the other side'); assert.ok(line.bends.length, 'bent over the top')
  assert.ok(line.bends.every(b => b.y > G + 0.85))
})
test('whoever holds it walks round a wall and back', () => {
  const walls = yard(WALL), { line, dog, at, run, throws } = held(walls)
  dog.x = -1.2; dog.z = 1; throws(-2, 1, 0.2); run(300)
  const end = line.end.at.clone()
  for (const [x, z] of [[-1.2, 2.8], [1.2, 2.8], [1.2, 0]]) {
    const was = [dog.x, dog.z]
    for (let k = 1; k <= 60; k++) { dog.x = was[0] + (x - was[0]) * k / 60; dog.z = was[1] + (z - was[1]) * k / 60; run(1); assert.ok(inside(line.path(at()), walls) < 0.05, `at ${dog.x}, ${dog.z}`) }
  }
  assert.ok(line.bends.length, 'bent at the corner'); assert.ok(long(at(), line.bends, line.end.at) <= LONGEST + 0.1)
  assert.ok(line.end.at.distanceTo(end) < 2.5)
  for (let k = 1; k <= 120; k++) { dog.z = 2.8 * Math.min(1, k / 60); if (k > 60) dog.x = 1.2 - 2.4 * (k - 60) / 60; run(1) }
  assert.equal(line.bends.length, 0, 'straight again')
})
test('round a whole house: as far as it is long, and the end is dragged along the walls', () => {
  const walls = yard(HOUSE), { line, dog, at, run, throws } = held(walls)
  dog.x = -3; dog.z = 2.2; throws(-1, 1, 0); run(300)
  for (let k = 0; k < 900; k++) {
    const a = Math.PI * 0.8 - k / 900 * Math.PI * 2; dog.x = 3.6 * Math.cos(a); dog.z = 3.4 * Math.sin(a); run(1)
    assert.ok(inside(line.path(at()), walls) < 0.06, `step ${k}: ${inside(line.path(at()), walls)}`)
    assert.ok(long(at(), line.bends, line.end.at) < LONGEST + 0.3, `step ${k}: ${long(at(), line.bends, line.end.at)} long`)
    assert.ok(line.bends.length < 6, `${line.bends.length} bends`)
  }
})
test('pulled in again it comes back round the corner', () => {
  const walls = yard(WALL), { line, dog, at, run, throws } = held(walls)
  dog.x = -1.5; dog.z = 1.2; throws(-2, 1, 0); run(200)
  for (const [x, z] of [[-1.5, 2.8], [1.5, 2.8], [1.5, 1]]) { const was = [dog.x, dog.z]; for (let k = 1; k <= 60; k++) { dog.x = was[0] + (x - was[0]) * k / 60; dog.z = was[1] + (z - was[1]) * k / 60; run(1) } }
  line.pulling = true
  assert.ok(run(900, k => assert.ok(inside(line.path(at()), walls) < 0.05, `tick ${k}: ${inside(line.path(at()), walls)}`)), 'all of it is back')
})
test('it costs little', () => {
  const walls = yard(WALL, LOW, HOUSE), bends = [], t = performance.now()
  for (let k = 0; k < 2e4; k++) bent(bends, vec(-3, 0.8, 0), vec(3, 0.1, Math.sin(k / 50) * 3), walls)
  assert.ok((performance.now() - t) / 2e4 < 0.2, `${(performance.now() - t) / 2e4} ms`)
})
