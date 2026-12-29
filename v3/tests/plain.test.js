import test from 'node:test'
import assert from 'node:assert/strict'
import { plain } from '../src/graphics/plain.js'

// A flat sheet of n by n squares, `side` metres wide.
const sheet = (n, side, kind = 0) => {
  const position = [], normal = [], tint = [], look = [], index = []
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { position.push(i / n * side, 0, j / n * side); normal.push(0, 127, 0); tint.push(200, 100, 50, 255); look.push(kind, i, j) }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; index.push(a, a + 1, a + n + 1, a + n + 1, a + 1, a + n + 2) }
  return { position: new Float32Array(position), normal: new Int8Array(normal), tint: new Uint8Array(tint), look: new Float32Array(look), index: new Uint32Array(index) }
}
const area = ({ position: p, index: e }) => { let sum = 0; for (let i = 0; i < e.length; i += 3) { const [a, b, c] = [e[i] * 3, e[i + 1] * 3, e[i + 2] * 3]; sum += Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[b + 2] - p[a + 2]) * (p[c] - p[a])) / 2 } return sum }

test('from far away a thing has far fewer triangles and still its size and its paint', () => {
  const full = sheet(40, 4), far = plain(full, 0.8)
  assert.ok(far.index.length < full.index.length / 10)
  assert.ok(Math.abs(area(far) - 16) < 3, `${area(far)}`)
  assert.deepEqual([...far.tint.slice(0, 4)], [200, 100, 50, 255])
  assert.ok(far.normal[1] > 120)
  for (const i of far.index) assert.ok(i < far.position.length / 3)
})
test('what is written on something is left as it was', () => {
  const full = sheet(6, 0.5, 7), far = plain(full, 0.8, [7])
  assert.equal(far.index.length, full.index.length)
  assert.deepEqual(far.look, full.look)
})
test('things of another colour never melt together', () => {
  const full = sheet(1, 0.01); full.tint.set([10, 10, 250, 255], 0); full.tint.set([10, 250, 10, 255], 4)
  assert.equal(plain(full, 0.8).position.length / 3, 3)
})
