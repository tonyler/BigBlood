import test from 'node:test'
import assert from 'node:assert/strict'
import { HALF, ground, hill, pool, slope, soil } from '../src/world/terrain.js'
import { ISLANDS, OASIS, REACH, RIVER, ROUND, SITES, inland, lands, way } from '../src/world/lands.js'
import { SPARE, Thicket, flora, turf, TURF } from '../src/world/flora.js'
import { KIND } from '../src/world/plants.js'
import { made } from '../src/graphics/lands.js'

test('the valley runs on into the lands without a step', () => {
  let worst = 0, sharp = 0, crag = 0
  for (let a = -HALF; a <= HALF; a += 0.7) for (const [x, z, u, w] of [[HALF, a, 1, 0], [-HALF, a, -1, 0], [a, HALF, 0, 1], [a, -HALF, 0, -1]]) {
    const h = d => ground(x + u * d, z + w * d)
    // On the crags the two meshes may differ, but not where anybody walks across.
    const step = Math.abs(h(0.01) - h(-0.01))
    if (way(x, z)[0] < 24) worst = Math.max(worst, step); else crag = Math.max(crag, step)
    sharp = Math.max(sharp, Math.abs(h(1) - 2 * h(0) + h(-1)))
  }
  assert.ok(worst < 0.35 && crag < 1, `a step of ${worst} m, ${crag} on the crags`)
  assert.ok(sharp < 2, `a kink of ${sharp}`)
})
test('nowhere out there does the land tear', () => {
  for (let k = 0; k < 24000; k++) {
    const n = k >> 7, x = Math.sin(n * 12.9898) * 1900 + (k * 0.618 % 1) * 60, z = Math.sin(n * 78.233 + 1) * 1900 + (k * 0.414 % 1) * 60, step = Math.abs(ground(x, z) - ground(x + 0.05, z + 0.03))
    assert.ok(Number.isFinite(ground(x, z)) && step < 0.6, `at ${x.toFixed(1)}, ${z.toFixed(1)}: ${step}`)
  }
})
test('three ways lead out, one of them on beyond the river, and each can be walked and driven', () => {
  const ends = [[398, 112, 'coast'], [56, 540, 'desert'], [-531, -20, 'jungle'], [-738, -150, 'jungle']]
  for (const [x, z, land] of ends) { assert.ok(way(x, z)[0] < 1, `the way to the ${land}`); assert.ok(lands(x, z)[land] > 0.5, `${land}: ${JSON.stringify(lands(x, z))}`) }
  let steps = 0
  for (let x = -740; x <= 400; x += 4) for (let z = -152; z <= 540; z += 4) if (way(x, z)[0] < 1) { steps++; const s = Math.hypot(...slope(x, z)); assert.ok(s < 0.62, `steep ${s.toFixed(2)} at ${x}, ${z}`) }
  assert.ok(steps > 50)
})
test('the sea is deep enough to swim, the islands stand out of it, and the land goes on where the world closes', () => {
  for (const [x, z, , high] of ISLANDS) assert.ok(ground(x, z) > Math.min(1, high * 0.4), `island at ${x}, ${z}: ${ground(x, z)}`)
  assert.ok(pool(610, -120) - ground(610, -120) > 2)
  for (const [x, z] of [[REACH, 0], [-REACH, 300], [40, REACH], [500, -REACH]]) assert.ok(ground(x, z) < -5 && inland(x, z) < 0, `sea at ${x}, ${z}`)
  // One round of the world, in any direction, and one is back at the same place.
  for (const [x, z] of [[1598, 20], [-1590, 1599], [900, -1595], [-1150, 300], [-1100, -40]]) for (const [a, b] of [[ROUND, 0], [-ROUND, 0], [0, ROUND], [0, -ROUND]]) if (Math.abs(x + a) < 2400 && Math.abs(z + b) < 2400) assert.ok(Math.abs(ground(x + a, z + b) - ground(x, z)) < 1e-6, `the same ground at ${x}, ${z} and at ${x + a}, ${z + b}`)
  for (let k = -REACH; k <= REACH; k += 7) for (const s of [-1, 1]) {
    assert.ok(Math.abs(ground(s * (REACH - 0.1), k) - ground(s * (REACH + 0.1), k)) < 0.05 && Math.abs(ground(k, s * (REACH - 0.1)) - ground(k, s * (REACH + 0.1))) < 0.05, `no step where the sides meet, at ${k}`)
    assert.ok(ground(s * REACH, k) < -10 && ground(k, s * REACH) < -10, 'and deep water all along')
  }
  for (const [x, z] of [...RIVER.slice(1, -2), [OASIS.x, OASIS.z]]) assert.ok(ground(x, z) < pool(x, z) - 1, `water at ${x}, ${z}`)
  for (const [x, z, , high] of SITES) assert.ok(Math.abs(ground(x, z) - high) < 0.6)
})
test('the same square always grows the same, off the ways and out of the water', () => {
  const kinds = new Set()
  for (const [i, j] of [[-10, 1], [-12, 0], [0, 9], [-3, 10], [7, 2], [8, -3], [0, -8], [5, 3], [13, 0], [16, -4]]) {
    const { v } = flora(i, j)
    for (let k = 0; k < v.length; k += 8) {
      kinds.add(v[k + 6])
      assert.ok(v.subarray(k, k + 8).every(Number.isFinite))
      if (v[k + 6] === KIND.trunk) { assert.ok(ground(v[k], v[k + 2]) > 0.2); assert.ok(way(v[k], v[k + 2])[0] > 2.5) }
    }
  }
  for (const kind of ['trunk', 'crown', 'rock', 'palm', 'cactus', 'leafy', 'shrub']) assert.ok(kinds.has(KIND[kind]), kind)
  const once = flora(-10, 1).v.slice()
  for (let k = 0; k < 270; k++) flora(30, k)               // enough to push the old ones out
  assert.deepEqual(flora(-10, 1).v, once)
  assert.equal(turf(0, 0).length, 0)
  assert.ok(turf(Math.floor(-420 / TURF), Math.floor(80 / TURF)).length > 800)
})
test('one bumps into the trees out there', () => {
  const walls = new Float32Array(SPARE * 7), thicket = new Thicket(walls)
  const real = () => { let n = 0; for (let k = 0; k < walls.length; k += 7) if (walls[k] < 1e5) n++; return n }
  thicket.update(0, 0); assert.equal(real(), 0)
  thicket.update(-480, 60); assert.ok(real() > 8 && real() <= SPARE)
  thicket.update(0, 0); assert.equal(real(), 0)
})
test('sand lies in the desert and on the beach, not in the valley', () => {
  assert.ok(soil(0, 700, ground(0, 700)).sand > 0.8)
  assert.ok(soil(410, 60, ground(410, 60)).sand > 0.8)
  assert.equal(soil(0, 0, ground(0, 0)).sand, 0)
  const lay = []
  made(-700, 200, hill(-700, 200), lay, 0)
  assert.ok(lay[1] > 150 && lay.every(n => n >= 0 && n <= 255))
})
