import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { MAZE, ruins, vault } from '../src/world/ruins.js'
import { Kit } from '../src/world/kit.js'
import { SITES } from '../src/world/lands.js'
import { mood } from '../src/world/plan.js'
import { ground, land } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'

const town = village(), walls = new Float32Array(0)
walls.blocks = new Blocks(town.solids)
const [ONE, TWO, THREE] = SITES
const stand = ([a, b, , high], x, z, up) => { const w = new Walker(walls); w.helps = true; w.x = a + x; w.z = b + z; w.foot = high + up; return w }
// Walks from spot to spot, x and z from the middle of the pyramid; `climb` jumps at whatever is in the way.
function go(w, [a, b], spots, seconds = 40) {
  for (const [x, z] of spots) {
    let n = 0
    for (; n < seconds * 60; n++) {
      const dx = a + x - w.x, dz = b + z - w.z
      if (Math.hypot(dx, dz) < 0.35 && w.grounded) break
      w.yaw = Math.atan2(dx, -dz); w.update(1 / 60, 0, 1)
    }
    if (n >= seconds * 60) return `stuck at ${(w.x - a).toFixed(1)} ${(w.z - b).toFixed(1)}, ${w.foot.toFixed(1)} high, on the way to ${x} ${z}`
  }
  return ''
}

test('the pyramids stand on level sand', () => {
  for (const [a, b, r, high] of [ONE, TWO, THREE]) for (let i = 0; i < 24; i++) assert.ok(Math.abs(ground(a + r * 0.6 * Math.sin(i), b + r * 0.6 * Math.cos(i)) - high) < 0.05)
})

test('stairs lead to the top of the great pyramid', () => {
  const w = stand(ONE, -38, 0, 0)
  assert.equal(go(w, ONE, [[-3, 0]]), ''); assert.ok(Math.abs(w.foot - ONE[3] - 25) < 0.1)
})

test('the smooth coat of the small pyramid can be walked up, on all four sides', () => {
  for (const [x, z] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const w = stand(THREE, x * 8.3, z * 8.3, 10); w.helps = false
    assert.equal(go(w, THREE, [[x * 1.9, z * 1.9]], 20), ''); assert.ok(Math.abs(w.foot - THREE[3] - 15) < 0.35, 'on top, ' + (w.foot - THREE[3]).toFixed(1))
  }
})
test('every pyramid can be climbed tier by tier', () => {
  for (const [site, z, high, to] of [[ONE, 36, 25, 3.4], [TWO, 22.5, 12, 3.4], [THREE, 19, 15, 1.8]]) {
    const w = stand(site, 7, z, 0)
    assert.equal(go(w, site, [[1.5, to]], 90), ''); assert.ok(Math.abs(w.foot - site[3] - high) < 0.35, `${w.foot}`)
  }
})

test('through the gate into the hall, up the steps and out near the top', () => {
  const w = stand(ONE, 0, -41, 0)
  assert.equal(go(w, ONE, [[0, -28], [0, -7], [-1.8, -4.8]]), ''); assert.ok(Math.abs(w.foot - ONE[3] - 3) < 0.05)
  assert.ok(vault(w.x, w.z, w.foot)); assert.equal(mood(w.x, w.z, w.foot)[3], 1)
  assert.equal(go(w, ONE, [[-5.1, -4.6], [-5.1, -2.9], [-5.1, -1.2], [-5.1, 0.5], [-5.1, 2.2], [-5.1, 5.1], [-3, 5.1], [0, 5.1], [0, 21.8]]), '')
  assert.ok(Math.abs(w.foot - ONE[3] - 9) < 0.05); assert.ok(!vault(w.x, w.z + 3, w.foot))
  // Walls hold: from the hall straight at one.
  const s = stand(ONE, 3, 0, 3); go(s, ONE, [[12, 0]], 4); assert.ok(s.x - ONE[0] < 6)
})

test('the labyrinth has a way to its heart, and the heart a way to the sky', () => {
  // The shortest way through its rooms, on a net of half metres.
  const free = (x, z) => MAZE.some(v => v[4] < 3 && x > v[0] + 0.3 && x < v[2] - 0.3 && z > v[1] + 0.3 && z < v[3] - 0.3), key = (i, j) => i + ' ' + j
  const from = new Map([[key(0, -34), null]]), queue = [[0, -34]]
  for (const [i, j] of queue) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (free((i + a) / 2, (j + b) / 2) && !from.has(key(i + a, j + b))) { from.set(key(i + a, j + b), [i, j]); queue.push([i + a, j + b]) }
  const path = []
  for (let at = [0, 4]; at; at = from.get(key(...at))) path.unshift([at[0] / 2, at[1] / 2])
  assert.ok(path.length > 60, `only ${path.length} steps`)
  const w = stand(TWO, 0, -26, 0)
  assert.equal(go(w, TWO, [...path, [0, 0.9]], 8), '')
  let top = 0
  for (let n = 0; n < 200; n++) { w.update(1 / 60, 0, 0); if (w.foot - TWO[3] > 12.4) break; top = Math.max(top, w.foot - TWO[3]) }
  assert.ok(top > 12.2, `flew ${top}`)
  // Leaning back while flying past the rim brings it onto the roof.
  w.yaw = Math.PI; for (let n = 0; n < 100; n++) w.update(1 / 60, 0, 1)
  assert.ok(Math.abs(w.foot - TWO[3] - 12) < 0.4 || w.tumble, `${w.foot - TWO[3]}`)
})

test('hardly a triangle of all that is built has no size, and foundations are not drawn', () => {
  let all = 0, none = 0
  for (const { name, shell, inside, blind } of ruins(() => new Kit())) for (const { position: p, index } of [shell, inside, blind]) {
    let low = 0
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(j => p[index[i + k] * 3 + j])), u = b.map((v, j) => v - a[j]), w = c.map((v, j) => v - a[j])
      if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) < 1e-7) none++
      if (name === 'alps' && [a, b, c].every(([x, y, z]) => y < land(x, z) - 0.2)) low++
    }
    all += index.length / 3; assert.equal(low, 0, `${low} triangles of ${name} lie in the ground`)
  }
  assert.ok(none / all < 0.003, `${none} of ${all}`)
})
