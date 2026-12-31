import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferAttribute, BufferGeometry } from 'three'
import { plain } from '../src/graphics/plain.js'
import { Kit } from '../src/world/kit.js'
import { Plainer, joined } from '../src/graphics/plainer.js'
import { Stowed } from '../src/graphics/stowed.js'
import { press, unfold } from '../src/graphics/stower.js'

// A flat sheet of n by n squares, `side` metres wide.
const sheet = (n, side, kind = 0) => {
  const position = [], normal = [], tint = [], look = [], index = []
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { position.push(i / n * side, 0, j / n * side); normal.push(0, 127, 0); tint.push(200, 100, 50, 255); look.push(kind, i, j, 0) }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; index.push(a, a + 1, a + n + 1, a + n + 1, a + 1, a + n + 2) }
  return { position: new Float32Array(position), normal: new Int8Array(normal), tint: new Uint8Array(tint), look: new Int16Array(look), index: new Uint32Array(index) }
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
// Far off the dark boards of a house are part of its walls: one call instead of two.
test('two shapes in the same place become one, with nothing lost', () => {
  const a = sheet(3, 2), b = sheet(2, 1); b.tint.fill(9)
  const both = joined([a, b]), n = a.position.length / 3
  assert.equal(both.index.length, a.index.length + b.index.length)
  assert.deepEqual([...both.index.slice(a.index.length)], [...b.index].map(i => i + n))
  assert.deepEqual([...both.position.slice(n * 3)], [...b.position]); assert.equal(both.tint[n * 4], 9)
  assert.ok(Math.abs(area(both) - 5) < 1e-6)
})
test('from the last step on a mesh holds its partner, before that it does not', () => {
  const g = l => { const o = new BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['tint', 4], ['look', 3]]) o.setAttribute(k, new BufferAttribute(l[k], n)); return o.setIndex(new BufferAttribute(l.index, 1)) }
  const p = new Plainer(true), shell = { geometry: g(sheet(4, 4)) }, blind = { geometry: g(sheet(4, 4, 1)) }, full = shell.geometry
  p.suit(shell, 10, blind); assert.equal(shell.geometry, full); assert.ok(!shell.whole)
  p.suit(shell, 100, blind); assert.ok(shell.geometry !== full && !shell.whole); const alone = shell.geometry.index.count
  p.suit(shell, 300, blind); assert.ok(shell.whole); assert.ok(shell.geometry.index.count > 0 && [...shell.geometry.attributes.look.array].includes(1), 'the boards are in it')
  p.suit(shell, 100, blind); assert.ok(!shell.whole); assert.equal(shell.geometry.index.count, alone)
})
test('a plain shape that was put away while it is worn is called for again', async () => {
  const thread = { awake: true, async postMessage([n, open, lists]) { this.onmessage({ data: [n, await (open ? unfold : press)(lists)] }) } }
  const until = async what => { for (let i = 0; i < 900 && !what(); i++) await new Promise(r => setTimeout(r, 2)); assert.ok(what()) }
  const p = new Plainer(true), l = sheet(90, 90), g = new BufferGeometry(), stowed = p.stowed = new Stowed(thread)
  for (const [k, n] of [['position', 3], ['normal', 3], ['tint', 4], ['look', 4]]) g.setAttribute(k, new BufferAttribute(l[k], n))
  g.setIndex(new BufferAttribute(l.index, 1))
  const mesh = { geometry: stowed.keep(g) }
  p.suit(mesh, 30)
  const worn = mesh.geometry, at = stowed.all.get(worn)
  assert.ok(worn !== g && at, 'the keeper looks after it like after any other')
  stowed.let(at); await until(() => at.pressed); assert.ok(!stowed.here(worn))
  p.suit(mesh, 30); await until(() => stowed.here(worn)); assert.equal(mesh.geometry, worn)
})
// Which way each triangle looks, from the order of its corners, and how large it is.
const faces = ({ position: p, index: e }) => {
  const all = []
  for (let i = 0; i < e.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => p.slice(e[i + k] * 3, e[i + k] * 3 + 3)), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n)
    if (long > 1e-9) all.push([...n.map(x => x / long), long / 2])
  }
  return all
}
test('what stands with its back to a wall has no back, and from in front nothing is missing', () => {
  for (const bevel of [0, 0.02]) {
    const [whole, backed] = [false, true].map(wall => faces(new Kit().box(0, 0, 0, 1, 0.6, 0.2, 'matt ffffff', { bevel, wall }).take()))
    assert.ok(backed.length < whole.length * (bevel ? 0.7 : 0.9), `${backed.length} of ${whole.length}`)
    assert.ok(backed.every(([, , z]) => z > -0.01))
    // As large as before, seen from in front and from every side.
    for (const way of [[0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) {
      const [a, b] = [whole, backed].map(l => l.reduce((sum, [x, y, z, size]) => sum + Math.max(0, x * way[0] + y * way[1] + z * way[2]) * size, 0))
      assert.ok(b > a - 1e-6 && b < a * 1.01, `${way}: ${a} and ${b}`)
    }
  }
})
test('what throws a shadow is where the thing is, whatever its paint, and has no triangle twice', () => {
  const full = sheet(40, 4); for (let i = 0; i < full.tint.length; i++) full.tint[i] = i * 97 % 256
  const twice = joined([full, full]), cast = plain(twice, 0.2, [0], true), keys = new Set()
  for (let i = 0; i < cast.index.length; i += 3) keys.add([...cast.index.slice(i, i + 3)].sort((a, b) => a - b).join())
  assert.equal(keys.size, cast.index.length / 3); assert.ok(cast.index.length < full.index.length / 2)
  assert.ok(Math.abs(area(cast) - 16) < 1.5, `${area(cast)}`)
})
