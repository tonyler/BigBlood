import test from 'node:test'
import assert from 'node:assert/strict'
import { BEDS, CROP, FIELDS, HEART, MAZE, PRINT, brushed, field, paced, placed, trodden } from '../src/world/farm.js'
import { ground } from '../src/world/terrain.js'
import { flora } from '../src/world/flora.js'
import { KIND } from '../src/world/plants.js'

import { OASIS, lands, lot, way } from '../src/world/lands.js'
const { hypot, floor, max } = Math
const middle = f => { const [a, b, c, d] = FIELDS[f]; return placed((a + c) / 2, (b + d) / 2) }

test('every field lies in the farmland, on dry land, off the ways and off its neighbours', () => {
  for (const [f, [a, b, c, d]] of FIELDS.entries()) {
    assert.ok(c - a > 9 && d - b > 9, `field ${f} is worth ploughing`)
    lands(...middle(f)); assert.ok(lot.farm > 0.5, `field ${f} is no farmland: ${lot.farm}`)
    for (let u = a; u <= c; u += 2) for (let w = b; w <= d; w += 2) {
      const [x, z] = placed(u, w)
      assert.ok(ground(x, z) > 0.6, `field ${f} is wet at ${x} ${z}`)
      assert.ok(way(x, z)[4] > 1, `a way through field ${f} at ${x} ${z}`)
    }
    for (const [g, [p, q, r, s]] of FIELDS.entries()) if (g > f) assert.ok(c + 2 <= p || r + 2 <= a || d + 2 <= q || s + 2 <= b, `fields ${f} and ${g} touch`)
  }
})
test('a place knows its field, and the grid leads there and back', () => {
  for (const f of FIELDS.keys()) { const [x, z] = middle(f), [u, w] = paced(x, z), [p, q] = placed(u, w); assert.equal(field(x, z), f); assert.ok(hypot(p - x, q - z) < 1e-9) }
  assert.equal(field(0, 0), -1); assert.equal(field(OASIS.x, OASIS.z), -1); assert.equal(field(205, 480), -1)
})
test('there is corn, and seven other things grow', () => {
  const area = [0, 0, 0, 0, 0, 0, 0, 0]; for (const [a, b, c, d, crop] of FIELDS) area[crop] += (c - a) * (d - b)
  assert.ok(area.every(n => n > 400), area.join()); assert.equal(Object.keys(CROP).length, 8)
  assert.ok(area[CROP.maize] > max(...area.slice(1)) * 0.7, `corn is what one comes for: ${area}`)
})
test('one finds the middle of the maze from both ways in, and no way round', () => {
  const { n, m } = BEDS[MAZE], [a, b] = FIELDS[MAZE], open = (i, j) => trodden(MAZE, a + (i + 0.5) * BEDS[MAZE].wide, b + (j + 0.5) * BEDS[MAZE].deep) > 0
  const gates = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((!i || !j || i === n - 1 || j === m - 1) && open(i, j)) gates.push([i, j])
  assert.equal(gates.length, 2)
  const h = paced(...HEART), heart = [floor((h[0] - a) / BEDS[MAZE].wide), floor((h[1] - b) / BEDS[MAZE].deep)]
  for (const gate of gates) {
    const far = new Map([[gate.join(), 0]]), next = [gate]
    for (const [i, j] of next) for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + p},${j + q}`; if (i + p < 0 || j + q < 0 || i + p >= n || j + q >= m || far.has(k) || !open(i + p, j + q)) continue; far.set(k, far.get(`${i},${j}`) + 1); next.push([i + p, j + q]) }
    assert.ok(far.get(heart.join()) >= 8, `${far.get(heart.join())} beds to the middle`)
  }
})
test('corn brushes against whoever goes through it, not in the paths of the maze and not among cabbages', () => {
  assert.ok(!brushed(...HEART)); assert.ok(!brushed(0, 0))
  const maize = FIELDS.findIndex((f, i) => f[4] === CROP.maize && i !== MAZE); assert.ok(brushed(...middle(maize)))
  assert.ok(!brushed(...middle(FIELDS.findIndex(f => f[4] === CROP.cabbage)))); assert.ok(brushed(...placed(FIELDS[PRINT][0] + 1, FIELDS[PRINT][1] + 1)))
  const pad = middle(PRINT); assert.ok(!brushed(...pad), 'the paw is trodden down')
})
test('nothing wild grows in a field, and orchards stand in rows', () => {
  for (const [f, [, , , , crop]] of FIELDS.entries()) {
    const [x, z] = middle(f), { v } = flora(floor(x / 50), floor(z / 50))
    for (let k = 0; k < v.length; k += 8) if (field(v[k], v[k + 2], -1.5) === f && [KIND.trunk, KIND.rock, KIND.cactus].includes(v[k + 6])) assert.ok(crop === CROP.orchard && v[k + 6] === KIND.trunk, `a ${v[k + 6]} in field ${f}`)
  }
})
