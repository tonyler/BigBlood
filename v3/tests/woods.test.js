import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { plot } from '../src/world/flora.js'
import { SORTS, TRUNK, blockOf, lobes, pack, unpack } from '../src/world/afar.js'
import { QUALITY, grade, learn, lower, recall } from '../src/graphics/quality.js'
import { Pace } from '../src/graphics/pace.js'
import { Haze } from '../src/graphics/haze.js'

const bytes = readFileSync(new URL('../src/world/woods.bin', import.meta.url)), data = new Uint16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), many = data.length / 5

test('a tree fits in ten bytes and comes back the same', () => {
  for (const tree of [['oak', -1999.5, 3.25, 1201.75, 1.1, 0.3, 0.9], ['cactus', 1999, 80.5, -3.5, 0.8, 0.999, 0]]) {
    const back = unpack(pack([tree]), 0)
    assert.equal(back[0], tree[0])
    for (let c = 1; c < 7; c++) assert.ok(Math.abs(back[c] - tree[c]) < 0.04, `${tree[0]} ${c}: ${back[c]} and ${tree[c]}`)
  }
})
test('the trees far away are those that grow there (else run scripts/woods.mjs)', () => {
  const by = new Map()
  let last = -1
  for (let n = 0; n < many; n++) {
    const [sort, x, y, z] = unpack(data, n), key = Math.floor(x / 50) * 100 + Math.floor(z / 50), block = blockOf(x, z)
    assert.ok(block >= last); last = block
    if (!by.has(key)) by.set(key, [])
    by.get(key).push([sort, x, y, z])
  }
  let seen = 0
  for (let i = -31; i < 32; i += 4) for (let j = -31 + (i & 3); j < 32; j += 3) {
    const trees = []
    plot(i, j, trees)
    for (const [sort, x, y, z] of trees) {
      // A tree close to the border may be noted in the square next to it.
      const near = [-1, 0, 1].flatMap(a => [-1, 0, 1].flatMap(b => by.get((Math.floor(x / 50) + a) * 100 + Math.floor(z / 50) + b) ?? []))
      assert.ok(near.some(t => t[0] === sort && Math.abs(t[1] - x) < 0.1 && Math.abs(t[2] - y) < 0.1 && Math.abs(t[3] - z) < 0.1), `${sort} at ${x} ${y} ${z}`)
      seen++
    }
  }
  assert.ok(seen > 1000, `${seen}`)
})
test('every sort of tree has a shape from far away', () => {
  for (const sort of SORTS) assert.ok(['bamboo', 'cactus'].includes(sort) || TRUNK[sort] && (sort === 'palm' || lobes(sort, 0.5).length > 0), sort)
})
test('each computer gets what it can draw', () => {
  assert.equal(grade({ gpu: 'NVIDIA GeForce RTX 3060', cores: 12 }), 'high')
  assert.equal(grade({ gpu: 'Apple M2', cores: 8 }), 'high')
  assert.equal(grade({ gpu: 'Intel(R) UHD Graphics 620', cores: 8 }), 'mid')
  assert.equal(grade({ gpu: 'Google SwiftShader', cores: 16 }), 'pocket')
  assert.equal(grade({ fine: false, gpu: 'Mali-G52', cores: 8, memory: 4 }), 'pocket')
  assert.equal(grade({ fine: false, gpu: 'Adreno (TM) 740', cores: 8, memory: 8 }), 'phone')
  assert.deepEqual(['high', 'mid', 'low', 'phone', 'pocket'].map(lower), ['mid', 'low', 'pocket', 'pocket', 'pocket'])
  for (const q of Object.values(QUALITY)) assert.ok(q.plants < q.woods && q.woods >= (q.haze || 1300))
})
test('a phone is known by its graphics chip, also when the browser gives false numbers', () => {
  const phone = (gpu, cores = 2, memory = 0.5) => grade({ fine: false, gpu, cores, memory })
  for (const gpu of ['Adreno (TM) 750', 'ANGLE (Qualcomm, Adreno (TM) 830, OpenGL ES 3.2)', 'Mali-G715', 'Immortalis-G720 MC12', 'Xclipse 940']) assert.equal(phone(gpu), 'phone', gpu)
  for (const gpu of ['Adreno (TM) 619', 'Adreno (TM) 710', 'Adreno (TM) 810', 'Mali-G57 MC2', 'Mali-G610', 'Xclipse 530']) assert.equal(phone(gpu, 8, 8), 'pocket', gpu)
  assert.equal(phone('Apple GPU', 6, 8), 'phone')
  assert.equal(phone('', 8, 8), 'phone')
  assert.equal(phone('', 4, 4), 'pocket')
  // With a mouse on the cable it is still a phone; a laptop with such a chip is a laptop.
  assert.equal(grade({ fine: true, hand: true, gpu: 'Adreno (TM) 740', cores: 8 }), 'phone')
  assert.equal(grade({ gpu: 'Adreno X1-85', cores: 12, memory: 8 }), 'mid')
})
test('the game learns from the last visit, one step at most, and forgets after two weeks', () => {
  const day = 864e5, hard = { step: 8, beaten: true, easy: 0 }, easy = { step: 0, beaten: false, easy: 80 }, so = { step: 4, beaten: false, easy: 0 }, t = 90000, now = 100 * day
  assert.equal(recall(null, 'phone', now), 'phone')
  assert.equal(learn(null, { could: 'phone', grade: 'phone', pace: hard, t: 9000, now }), null, 'too early to tell')
  const down = learn(null, { could: 'phone', grade: 'phone', pace: hard, t, now })
  assert.equal(recall(down, 'phone', now + day), 'pocket')
  assert.equal(recall(down, 'mid', now + day), 'mid', 'another graphics chip: nothing is known')
  assert.equal(recall(down, 'phone', now + 15 * day), 'phone')
  assert.equal(learn(down, { could: 'phone', grade: 'pocket', pace: easy, t, now: now + day }), null, 'it does not go to and fro')
  assert.equal(learn(down, { could: 'phone', grade: 'pocket', pace: hard, t, now: now + day }), null)
  const up = learn(null, { could: 'pocket', grade: 'pocket', pace: easy, t, now })
  assert.equal(recall(up, 'pocket', now), 'phone')
  assert.equal(learn(up, { could: 'pocket', grade: 'phone', pace: easy, t, now }), null)
  const back = learn(up, { could: 'pocket', grade: 'phone', pace: so, t, now })
  assert.equal(recall(back, 'pocket', now), 'pocket')
  assert.equal(learn(back, { could: 'pocket', grade: 'pocket', pace: easy, t, now }), null, 'what was too much is not tried again')
  assert.equal(learn(null, { could: 'phone', grade: 'phone', pace: so, t, now }), null, 'giving up a little is no reason')
  for (const odd of [7, {}, { could: 'phone', grade: 'high', at: now }, { could: 'phone', grade: 'pocket', at: now + day }]) assert.equal(recall(odd, 'phone', now), 'phone')
})
const run = (pace, cost, seconds) => { for (let t = 0; t < seconds;) { const dt = cost(pace); pace.frame(dt); t += dt } }
test('a slow computer gives up the plants far out, then sharpness, and a fast one takes them back', () => {
  const pace = new Pace()
  // Costs 30 ms at full, and less with fewer plants.
  run(pace, p => 0.012 + 0.018 * p.far * p.ease, 40)
  assert.ok(pace.plants < 1 && !pace.beaten)
  assert.ok(0.012 + 0.018 * pace.far * pace.ease <= 0.0241)
  run(pace, () => 0.008, 200)
  assert.equal(pace.step, 0)
  const bad = new Pace()
  run(bad, () => 0.08, 60)
  assert.ok(bad.beaten)
})
test('a phone that holds itself at 30 frames a second is not made ugly for nothing', () => {
  const pace = new Pace()
  run(pace, () => 1 / 30, 60)
  assert.equal(pace.plants, 1)
  assert.equal(pace.ease, 1)
})
test('a phone short of 60 frames a second gives up some of both at once, and starts one plainer the next time', () => {
  const pace = new Pace({ late: 0.0195 })
  run(pace, p => 0.006 + 0.017 * (0.4 * p.far + 0.6 * p.ease ** 2), 60)
  assert.ok(pace.ease < 1 && pace.clear < 1 && !pace.beaten)
  assert.ok(0.006 + 0.017 * (0.4 * pace.far + 0.6 * pace.ease ** 2) <= 0.0195)
  const stuck = new Pace({ late: 0.0195 })
  run(stuck, () => 1 / 30, 60)
  assert.ok(stuck.beaten && stuck.ease === 1)
})
test('the mist of a phone hides the far ground, not the hilltops, and lies further off from above', () => {
  const none = new Haze(), haze = new Haze(640)
  assert.equal(none.reach(0), Infinity)
  assert.ok(Math.abs(haze.reach(0) - 640) < 1 && haze.reach(120) > 1100)
  assert.ok(haze.shows({ center: { x: 660, y: 0, z: 0 }, radius: 30 }, { x: 0, z: 0 }) && !haze.shows({ center: { x: 760, y: 0, z: 0 }, radius: 30 }, { x: 0, z: 0 }))
  haze.from(150); assert.ok(haze.reach(0) > 800)
  haze.from(900); assert.equal(haze.reach(0), Infinity)
})

test('the coarser kinds of ground cover a square just once and keep every corner at its edges', async () => {
  const { woven } = await import('../src/graphics/valley.js'), n = 50, side = n + 1
  const sizes = [1, 2, 5, 10].map(step => {
    const e = woven(n, step), edge = new Set()
    let area = 0
    for (let i = 0; i < e.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => [e[i + k] / side | 0, e[i + k] % side]), twice = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
      assert.ok(twice, 'no triangle is only a line')
      area += Math.abs(twice) / 2
      for (const [x, z] of [a, b, c]) if (x === 0 || z === 0 || x === n || z === n) edge.add(x * side + z)
    }
    assert.equal(area, n * n)
    assert.equal(edge.size, 4 * n)
    return e.length / 3
  })
  assert.ok(sizes[0] === 5000 && sizes[1] < 1500 && sizes[2] < 450 && sizes[3] < 300, sizes.join())
})
test('all trunks in sight are one draw, however many squares they stand in, and hold every tree of those squares', async () => {
  const { Woods } = await import('../src/graphics/woods.js'), { Scene } = await import('three')
  const scene = new Scene(), glsl = {}, woods = new Woods(scene, { hand: { value: { y: 640 } } }, () => ({}), glsl, {}, new Float32Array(0))
  woods.take(data)
  const look = (x, z, seen = () => true) => { for (let i = 0; i < 3; i++) woods.update(x, z, seen, 1e6); woods.settle(); return woods.shown }
  // Every trunk near enough to be seen, straight from the list of trees.
  const near = (x, z, far) => { const out = new Set(); for (let n = 0; n < many; n++) { const [sort, a, , b, s] = unpack(data, n); if (TRUNK[sort] && Math.hypot(a - x, b - z) < far) out.add(`${Math.fround(a)} ${Math.fround(b)}`) } return out }
  for (const [x, z] of [[-330, -690], [700, 300], [-900, 400]]) {
    const shown = look(x, z), solid = woods.stands.filter(s => s?.mesh.visible), { mesh } = woods.stands[1], { base } = mesh.geometry.attributes, held = new Set()
    assert.ok(solid.length <= 4 && shown.filter(m => m.renderOrder === 2).length === solid.length, 'one draw for each kind')
    for (let i = 0; i < mesh.geometry.instanceCount; i++) held.add(`${base.array[i * 4]} ${base.array[i * 4 + 2]}`)
    const want = near(x, z, 640 * 0.52)
    assert.ok(want.size > 20 && [...want].every(t => held.has(t)), `${want.size} trees, ${held.size} held`)
  }
  // Nothing is written again while the same clumps are in sight.
  const { base } = woods.stands[1].mesh.geometry.attributes, version = base.version
  look(-900, 400); look(-899, 401)
  assert.equal(base.version, version)
  look(-900, 400, () => false)
  assert.equal(woods.shown.length, 0)
})
