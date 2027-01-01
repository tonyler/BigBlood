import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { Cover, Hiding, faces, floorOf, under } from '../src/graphics/cover.js'
import { open } from '../check/proof.js'

const looking = (x, y, z, yaw = 0, pitch = 0, aspect = 2) => { const c = new PerspectiveCamera(54, aspect, 0.05, 1800); c.rotation.order = 'YXZ'; c.position.set(x, y, z); c.rotation.set(pitch, yaw, 0); c.updateMatrixWorld(); return c }
// A wall that looks towards +z.
const wall = (x0, x1, y0, y1, z) => faces([x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z], [0, 1, 2, 0, 2, 3])
const box = (c, x, y, z, s = 0.5) => c.behind(x - s, y - s, z - s, x + s, y + s, z + s)

test('What is behind a wall is hidden, what is beside, before or above it is not', () => {
  const c = new Cover()
  c.begin(looking(0, 2, 0)); c.veil(wall(-5, 5, 0, 5, -10))
  assert.equal(box(c, 0, 2, -20), true)
  assert.equal(box(c, 0, 2, -5), false, 'before')
  assert.equal(box(c, 14, 2, -20), false, 'beside')
  assert.equal(box(c, 9.8, 2, -20), false, 'half behind')
  assert.equal(box(c, 0, 9, -20), false, 'above')
  assert.equal(box(c, 0, 2, -10), false, 'in the wall')
  assert.equal(box(c, 0, 2, 0), false, 'around the eye')
  assert.equal(box(c, 60, 2, -20), true, 'beside the picture')
  assert.equal(box(c, 0, 2, 20), true, 'behind the eye')
})
test('Two triangles that make one flat face are one, bent ones and hollow ones are not', () => {
  assert.equal(wall(-5, 5, 0, 5, -10).length, 15)
  assert.equal(faces([0, 0, 0, 5, 0, 0, 5, 5, 0, 0, 5, 1], [0, 1, 2, 0, 2, 3]).length, 30, 'bent')
  assert.equal(faces([0, 0, 0, 5, 0, 0, 1, 1, 0, 0, 5, 0], [0, 1, 2, 0, 2, 3]).length, 30, 'hollow')
})
test('A wall hides only from its front, and nothing with a gap in it', () => {
  const c = new Cover()
  c.begin(looking(0, 2, -30, Math.PI)); c.veil(wall(-5, 5, 0, 5, -10))
  assert.equal(box(c, 0, 2, 0), false)
  c.begin(looking(0, 2, 0)); c.veil(wall(-5, -0.5, 0, 5, -10)); c.veil(wall(0.5, 5, 0, 5, -10))
  assert.equal(box(c, 0, 2, -20), false)
  assert.equal(box(c, -4, 2, -20), true)
  c.veil(wall(-0.6, 0.6, 0, 5, -12))
  assert.equal(box(c, 0, 2, -20), true, 'two that close each other’s gap')
})
test('At the rim of the picture a gap thinner than a cell counts', () => {
  // 144 cells by 72; the wall ends a third of a cell under the upper rim of the picture.
  const c = new Cover(), top = 10 * Math.tan(27 * Math.PI / 180), thin = 2 * top / 72 / 3
  c.begin(looking(0, 2, 0)); c.veil(wall(-20, 20, -9, 2 + top - thin, -10))
  assert.equal(c.behind(-1, 2 + 2 * top - 1, -21, 1, 2 + 2 * top + 3, -20), false)
  assert.equal(box(c, 0, 2, -20), true)
})
test('An alley thinner than a cell is still a gap, wherever it runs', () => {
  const c = new Cover()
  for (let n = 0; n < 30; n++) {
    const at = n * 0.037, thin = 0.05, all = [looking(0, 2, 0), looking(0, 2, 0, 0, 0, 0.5)]
    for (const camera of all) {
      c.begin(camera); c.veil(wall(-20, at, -9, 9, -10)); c.veil(wall(at + thin, 20, -9, 9, -10))
      assert.equal(box(c, 0, 2, -20, 2.4), false, `upright ${n}`)
      c.begin(camera); c.veil(wall(-20, 20, -9, 1 + at, -10)); c.veil(wall(-20, 20, 1 + at + thin, 12, -10))
      assert.equal(box(c, 0, 2, -20, 2.4), false, `level ${n}`)
      c.begin(camera); c.veil(wall(-20, at, -9, 9, -10)); c.veil(wall(at, 20, -9, 9, -10))
      assert.equal(box(c, 0, 2, -20, 2.4), true, `closed ${n}`)
    }
  }
})
test('A wall the eye stands beside is cut off properly', () => {
  const c = new Cover()
  // It runs away from the eye on the right, starting behind it.
  c.begin(looking(0, 2, 0)); c.veil(faces([1, 0, 30, 1, 9, 30, 1, 9, -30, 1, 0, -30], [0, 1, 2, 0, 2, 3]))
  assert.equal(box(c, 8, 2, -12), true)
  assert.equal(box(c, -8, 2, -12), false)
})
test('The ground is never taken for higher than it is, and a hill hides what is behind it', () => {
  const high = (x, z) => 14 * Math.exp(-((z + 60) ** 2) / 200) + 0.6 * Math.sin(x * 0.7) * Math.cos(z * 0.9), c = new Cover(), tris = []
  for (let x = -100; x < 100; x += 50) for (let z = -150; z < 0; z += 50) tris.push(under(x, z, 2, 26, (a, b) => high(x + a * 2, z + b * 2)))
  for (const l of tris) for (let k = 0; k < l.length; k += 15) {
    const p = [0, 1, 2].map(j => [l[k + j * 3], l[k + j * 3 + 1], l[k + j * 3 + 2]])
    for (const [u, v] of [[0.33, 0.33], [0.1, 0.8], [0.5, 0.5], [0, 0]]) { const at = [0, 1, 2].map(i => p[0][i] + (p[1][i] - p[0][i]) * u + (p[2][i] - p[0][i]) * v); assert.ok(at[1] <= high(at[0], at[2]) + 0.12, `${at} ${high(at[0], at[2])}`) }
  }
  c.begin(looking(0, 3, 0)); for (const l of tris) c.veil(l)
  assert.equal(box(c, 0, 3, -110, 2), true)
  assert.equal(box(c, 0, 22, -110, 2), false)
  assert.equal(box(c, 0, 3, -30, 1), false)
})
test('A floor hides from above and from below', () => {
  const c = new Cover(), ring = Array.from({ length: 12 }, (_, i) => [20 * Math.sin(i / 6 * Math.PI), 90, 20 * Math.cos(i / 6 * Math.PI)])
  c.begin(looking(0, 97, 0, 0, -1.2)); c.veil(floorOf(ring)); assert.equal(box(c, 0, 0, -10, 3), true)
  c.begin(looking(0, 2, 0, 0, 1.2)); c.veil(floorOf(ring)); assert.equal(box(c, 0, 95, -5, 1), true)
})
test('A dot that differs only counts as the chip’s own mistake when no line through it can reach what was left out', () => {
  // A picture of 200 by 100 dots, looking along -z; the wall reaches from its left end to `x`.
  const line = (x, y) => x < 0 || y < 0 || x > 200 || y > 100 ? null : [(x - 100) / 100, (50 - y) / 100, -1], eye = [0, 2, 0], away = [[-100, -100, -60, 100, 100, -50]]
  const at = (x, veils, boxes = away) => open(x, 50, eye, line, veils, boxes), l = wall(-40, 0, -20, 20, -10)
  assert.equal(at(60, [l]), false, 'behind the wall')
  assert.equal(at(140, [l]), true, 'beside it')
  assert.equal(at(99, [l]), true, 'at its edge')
  assert.equal(at(60, [l], [[-100, -100, -8, 100, 100, -5]]), true, 'before the wall')
  assert.equal(at(140, [l], [[-60, -100, -60, -20, 100, -50]]), false, 'nothing was left out there')
  // Two walls with a gap of a quarter of a dot, and none.
  assert.equal(at(99, [l, wall(0.025, 40, -20, 20, -10)]), true, 'a gap')
  assert.equal(at(99, [l, wall(0, 40, -20, 20, -10)]), false, 'no gap')
  assert.equal(at(60, [wall(-40, 0, -20, 20, 10)]), true, 'a wall behind the eye')
})
// The proof for all the rest: nothing it calls hidden can be reached by a straight line from the eye.
test('In a thousand streets made by chance nothing in sight is ever left out', () => {
  let seed = 7, hidden = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, c = new Cover()
  for (let n = 0; n < 1000; n++) {
    const tris = Array.from({ length: 14 }, () => {
      const o = new Vector3(rnd() * 60 - 30, rnd() * 10 - 2, -rnd() * 50 + 6), p = [o, ...[0, 1].map(() => o.clone().add(new Vector3(rnd() * 24 - 12, rnd() * 12 - 4, rnd() * 24 - 12)))]
      // Every other one with four corners.
      if (rnd() < 0.5) p.push(p[2].clone().sub(p[1]).add(o))
      return p.flatMap(v => v.toArray())
    })
    const camera = looking(0, 2, 0, rnd() * 0.6 - 0.3, rnd() * 0.6 - 0.3, n % 2 ? 2 : 0.5), lists = tris.map(t => faces(t, t.length > 9 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]))
    c.begin(camera); for (const l of lists) c.veil(l)
    for (let k = 0; k < 6; k++) {
      const s = 0.3 + rnd(), at = [rnd() * 60 - 30, rnd() * 12 - 3, -rnd() * 70 - 4]
      if (!box(c, ...at, s)) continue
      hidden++
      for (let q = 0; q < 40; q++) {
        const to = at.map(v => v + s * (rnd() * 2 - 1)), v = new Vector3(...to).project(camera)
        if (abs(v.x) > 1 || abs(v.y) > 1 || v.z > 1) continue
        assert.ok(lists.some(l => blocked([0, 2, 0], to, l)), `${n} ${at} ${s}`)
      }
    }
  }
  assert.ok(hidden > 60, `${hidden} hidden`)
})
const { abs } = Math
function blocked(o, to, l) {
  if (!l.length) return false
  const d = to.map((v, i) => v - o[i]), n = [l[12], l[13], l[14]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const p = (l[9] === l[9] ? [0, 3, 6, 9] : [0, 3, 6]).map(k => [l[k], l[k + 1], l[k + 2]]), t = dot(p[0].map((v, i) => v - o[i]), n) / dot(d, n)
  if (dot(d, n) >= 0 || t <= 0 || t >= 1) return false
  const h = o.map((v, i) => v + d[i] * t)
  return p.every((a, j) => { const b = p[(j + 1) % p.length]; return dot(cross(b.map((v, i) => v - a[i]), h.map((v, i) => v - a[i])), n) >= -1e-3 * dot(n, n) ** 0.5 })
}
test('What a Huahua behind a wall holds is hidden with it, and comes back with it', () => {
  const h = new Hiding(), part = () => ({ visible: true }), held = { drawn: [part(), part()] }, dog = { skin: part(), ink: part(), disc: part(), things: [held, {}] }
  const back = h.look(looking(0, 2, 0), {}, { veil: c => c.veil(wall(-5, 5, 0, 5, -10)) }, { behind: off => off.dog(dog, 0, 1, -20) })
  const all = [dog.skin, dog.ink, dog.disc, ...held.drawn]
  assert.ok(all.every(m => !m.visible)); back(); assert.ok(all.every(m => m.visible))
})
