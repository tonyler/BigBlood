import test from 'node:test'
import assert from 'node:assert/strict'
import { Walker } from '../src/game/walker.js'
import { HOMES, LINE } from '../src/game/rides.js'
import { put, state } from '../src/game/steps.js'
import { BURROWS, EXITS, SKIP, burrow } from '../src/world/burrows.js'
import { plot } from '../src/world/flora.js'
import { ISLANDS, SITES, inland, lands } from '../src/world/lands.js'
import { TILE, ground, shore, slope, snow } from '../src/world/terrain.js'
import { cave } from '../src/world/under.js'

const { hypot, sin, cos, floor } = Math
const step = (w, n, side = 0, ahead = 0) => { for (let i = 0; i < n; i++) w.update(1 / 60, side, ahead) }
// One way out lies inside a mountain, see mountain.test.js; all the others are out in the open.
const OUTSIDE = EXITS.filter(e => e[4] === undefined)

test('nobody on foot is ever far from a ride, a hamlet or a burrow', () => {
  const out = [...Object.entries(HOMES).filter(([k]) => !/jet|lake|river|boat/.test(k)).map(([, v]) => v), ...LINE.map(l => l.home), ...BURROWS]
  let all = 0, far = []
  for (let x = -1500; x <= 1500; x += 30) for (let z = -1500; z <= 1500; z += 30) {
    if (hypot(x, z - 100) < 180 || ground(x, z) < 0.6 || inland(x, z) < 6 || ISLANDS.some(([a, b, r]) => hypot(x - a, z - b) < r)) continue
    all++; const d = Math.min(...out.map(o => hypot(o[0] - x, o[1] - z))); if (d > 150) far.push([x, z, d | 0])
  }
  assert.ok(all > 1800 && far.length < all * 0.02, `${far.length} of ${all}: ${JSON.stringify(far.slice(0, 9))}`)
  assert.ok(far.every(f => f[2] < 200), JSON.stringify(far.filter(f => f[2] >= 200)))
})

test('every hole lies dry, fairly level and in the open, and nothing grows in it or where one flies out', () => {
  for (const [x, z] of [...BURROWS, ...OUTSIDE.map(e => [e[1], e[2]])]) {
    const where = `${x} ${z}`
    assert.ok(ground(x, z) >= 1 && shore(x, z) > 2, `${where} is wet`)
    assert.ok(hypot(...slope(x, z)) < 0.45, `${where} is steep: ${hypot(...slope(x, z)).toFixed(2)}`)
    assert.ok(cave(x, z) < 0, `${where} is a cave already`)
  }
  for (const [x, z] of BURROWS) {
    const plants = plot(floor(x / TILE), floor(z / TILE)), v = plants.records ?? plants
    for (let i = 0; i + 7 < v.length; i += 8) if (v[i + 7] !== undefined && Math.abs(v[i + 1] - ground(x, z)) < 3) assert.ok(hypot(v[i] - x, v[i + 2] - z) > 0.6, `something grows in the hole at ${x} ${z}`)
  }
})

test('one falls in, slides, flies out at the same place every time, and lands on dry feet', () => {
  for (const b of BURROWS) {
    const w = new Walker(new Float32Array(0)); Object.assign(w, { x: b[0] - 0.8 * sin(1), z: b[1] + 0.8 * cos(1), yaw: 1 }); w.foot = ground(w.x, w.z)
    for (let n = 0; n < 90 && !w.slip; n++) step(w, 1, 0, 1)
    assert.ok(w.slip, `nobody falls in at ${b}`)
    const [, x, z] = EXITS[b[2]]
    assert.ok(hypot(x - b[0], z - b[1]) > SKIP && w.foot < ground(x, z) - 4, 'deep in the ground meanwhile')
    w.jump = true; step(w, Math.ceil(b[3] * 60) + 2, 1)
    assert.ok(!w.slip && w.rise > 4, 'out it flies'); step(w, 150)
    assert.ok(w.grounded && !w.tumble && !w.dive && !w.swimming && !burrow(w.x, w.z), `lands badly from ${b}`)
    assert.ok(hypot(w.x - x, w.z - z) < 7 && hypot(w.x - x, w.z - z) > 1)
  }
})

test('only paws on the ground fall in: not who jumps over it, drives, or plays a game', () => {
  const [x, z] = BURROWS[3]
  const over = new Walker(new Float32Array(0)); Object.assign(over, { x, z }); over.foot = ground(x, z) + 1; over.rise = 3; over.grounded = false; step(over, 5); assert.equal(over.slip, null)
  const games = new Walker(new Float32Array(0)); Object.assign(games, { x, z, arena: true }); games.foot = ground(x, z); step(games, 5); assert.equal(games.slip, null)
  const rides = new Walker(new Float32Array(0)); Object.assign(rides, { x, z, ride: { car: {} } }); rides.foot = ground(x, z); step(rides, 5); assert.equal(rides.slip, null)
})

test('the referee knows about it', () => {
  const [x, z] = BURROWS[0], a = new Walker(new Float32Array(0)); Object.assign(a, { x, z }); a.foot = ground(x, z); step(a, 40)
  const b = new Walker(new Float32Array(0)); put(b, JSON.parse(JSON.stringify(state(a)))); assert.ok(b.slip)
  for (let i = 0; i < 500; i++) { a.beat(0, 0); b.beat(0, 0) }
  assert.ok(!a.slip && Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.foot - b.foot) < 1e-9)
})

test('they come out in every kind of land, never in the snow of the peak', () => {
  assert.equal(new Set(BURROWS.map(b => b[2])).size, OUTSIDE.length, 'every way out is used')
  const kinds = new Set(BURROWS.map(([x, z]) => { const l = { ...lands(x, z) }; return Object.keys(l).sort((a, b) => l[b] - l[a])[0] })); assert.equal(kinds.size, 5)
  assert.ok(BURROWS.every(([x, z]) => snow(x, z) < 0.3) && SITES.length > 8)
})
