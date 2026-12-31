import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferAttribute, BufferGeometry, Scene, Vector3 } from 'three'
import { Stowed } from '../src/graphics/stowed.js'
import { press, unfold } from '../src/graphics/stower.js'
import { village } from '../src/world/village.js'
import { DOTS, Kit, PATTERN, sheet } from '../src/world/kit.js'
import { geometry } from '../src/graphics/built.js'
import { land } from '../src/world/terrain.js'

// The thread that presses and unfolds, only in this one.
class Thread {
  constructor() { setTimeout(() => this.onmessage({ data: [0] })) }
  async postMessage([n, open, lists]) { this.onmessage({ data: [n, await (open ? unfold : press)(lists)] }) }
}
const rest = (ms = 5) => new Promise(r => setTimeout(r, ms)), until = async what => { for (let i = 0; i < 900 && !what(); i++) await rest() }
const big = () => {
  const n = 900, g = new BufferGeometry(), wave = (l, f) => l.map((_, i) => f(i))
  g.setAttribute('position', new BufferAttribute(wave(new Float32Array(n * 3), i => Math.sin(i) * 9), 3)); g.setAttribute('normal', new BufferAttribute(wave(new Int8Array(n * 3), i => i % 255 - 127), 3, true))
  g.setAttribute('tint', new BufferAttribute(wave(new Uint8Array(n * 4), i => i * 7), 4, true)); g.setAttribute('look', new BufferAttribute(wave(new Int16Array(n * 4), i => i * 3), 4))
  g.setIndex(new BufferAttribute(wave(new Uint16Array(n), i => n - 1 - i), 1))
  return g
}
const all = g => [...['position', 'normal', 'tint', 'look'].map(k => g.attributes[k]), g.index]
const drawn = g => { for (const a of all(g)) a.onUploadCallback() }      // as three.js does once the chip has them

test('a shape that is put away comes back number for number', async () => {
  const stowed = new Stowed(new Thread()), g = big(), was = all(g).map(a => a.array.slice())
  await until(() => stowed.awake)
  stowed.keep(g, { off: true })
  assert.ok(all(g).every(a => a.array === null) && !stowed.here(g))
  assert.equal(stowed.ready(g), false)
  await until(() => stowed.all.get(g).pressed)
  assert.equal(stowed.ready(g), false)       // now it is called for
  await until(() => stowed.here(g))
  assert.equal(stowed.ready(g), true)
  assert.deepEqual(all(g).map(a => a.array), was)
  drawn(g)
  assert.ok(all(g).every(a => a.array === null) && stowed.ready(g), 'on the chip the page keeps no copy')
  const seen = await new Promise(r => stowed.lists(g, (lists, own) => r([lists, own])))
  assert.deepEqual([...Object.values(seen[0])], was)
})
test('what nobody looks at leaves the chip, what is seen from everywhere stays', async () => {
  const stowed = new Stowed(new Thread()), g = big(), h = big(), gone = []
  await until(() => stowed.awake)
  for (const s of [g, h]) s.addEventListener('dispose', () => gone.push(s))
  stowed.keep(g); stowed.keep(h, { stays: true })
  stowed.ready(g); stowed.ready(h); drawn(g); drawn(h)
  await until(() => stowed.all.get(g).pressed)
  for (const o of stowed.all.values()) o.used = -100
  for (let i = 0; i < 9; i++) { stowed.next = 0.001; stowed.tidy() }
  assert.deepEqual([gone.length, gone[0] === g, stowed.here(g), stowed.here(h)], [1, true, false, true])
})
test('what was unfolded for somebody who ran on is let go of at once, what is still asked for is not', async () => {
  const stowed = new Stowed(new Thread()), list = Array.from({ length: 6 }, big), at = g => stowed.all.get(g)
  await until(() => stowed.awake)
  for (const g of list) stowed.keep(g, { off: true })
  await until(() => list.every(g => at(g).pressed))
  for (const g of list) stowed.ready(g)
  await until(() => list.every(g => at(g).lists))
  for (const g of list) at(g).used -= 3
  stowed.next = 0.001; stowed.tidy()
  assert.ok(list.every(g => at(g).lists), 'where a frame takes seconds it is not taken away before it is drawn')
  for (let i = 0; i < 25; i++) { stowed.next = 1e9; stowed.tidy() }
  stowed.ready(list[0]); stowed.next = 0.001; stowed.tidy()
  assert.deepEqual(list.map(g => at(g).lists), [true, false, false, false, false, false])
  assert.equal(stowed.ready(list[1]), false)
  await until(() => at(list[1]).lists)
  assert.ok(stowed.ready(list[1]) && list[1].index.array.length === 900, 'and it comes again when somebody does')
})
test('without a second thread, or before it has answered, shapes stay as they are', async () => {
  const none = new Stowed(), g = big(), dumb = new Stowed({ postMessage() { throw Error('too early') } })
  none.keep(g, { off: true }); drawn(g); none.tidy()
  dumb.keep(g, { off: true }); drawn(g); dumb.tidy()
  assert.ok(g.index.array && none.ready(g) && dumb.ready(g))
})
test('the short numbers of a corner are long enough for every wall, and exact on the sheet of signs', () => {
  const { corner } = Kit.prototype; let widest = 0
  Kit.prototype.corner = function (...a) { const [p, u = p.u, v = p.v] = a.slice(6); widest = Math.max(widest, Math.abs(u), Math.abs(v)); return corner.apply(this, a) }
  try { village() } finally { Kit.prototype.corner = corner }
  assert.ok(widest > 20 && widest * PATTERN < 32768, `${widest} m of wall in one piece`)
  const k = new Kit()
  for (let i = 0; i < 40; i++) k.sign(i, 1, 0, 0.7 + i * 0.03, 0.4, `Shop ${i}`)
  sheet(k.signs)
  for (const s of k.signs) assert.deepEqual([0, 1, 2, 3].map(i => [1, 2].map(j => k.look[(s.at + i) * 4 + j] / DOTS * 2048)), [[s.x + 0.5, s.y + s.ph - 0.5], [s.x + s.pw - 0.5, s.y + s.ph - 0.5], [s.x + s.pw - 0.5, s.y + 0.5], [s.x + 0.5, s.y + 0.5]])
})
test('BUDGET: the village and the ruins take no more memory than they have to', () => {
  const kits = [], town = village()
  for (const { shell, inside, blind } of [...town.houses, ...town.ruins]) kits.push(shell, inside, blind)
  kits.push(town.street)
  let bytes = 0
  for (const k of kits) {
    assert.ok(k.index.BYTES_PER_ELEMENT, 'fit() has not been called')
    assert.equal(k.places.length, k.corners * 3)
    bytes += k.places.byteLength + k.ways.byteLength + k.tints.byteLength + k.looks.byteLength + k.index.byteLength
  }
  // It was 220 million before; add rooms, but not by raising this without measuring the start again.
  assert.ok(bytes < 90e6, `${(bytes / 1e6).toFixed(1)} million bytes`)
  // Where the corners are lies there half as long, and nobody could see the difference.
  const k = kits.find(k => k.corners > 900), spots = Array.from({ length: 900 }, (_, i) => k.point(i)).flat(), list = k.look, g = geometry(k), { array } = g.attributes.position
  assert.ok(array instanceof Float32Array && spots.every((v, i) => Math.abs(v - array[i]) < 1e-4), 'the corners are where they were')
  assert.ok(g.attributes.look.array.length === list.length && k.corners === 0 && k.places.length < 9, 'a kit hands its lists over and keeps nothing')
})
test('the rock of the caves is put away when it is made, called for before one sees it, and let go of again', async () => {
  const { Under } = await import('../src/graphics/under.js'), { DOORS } = await import('../src/world/under.js')
  const stowed = new Stowed(new Thread()), uniforms = Object.fromEntries(['caves', 'cavelight', 'dug', 'eye'].map(k => [k, { value: new Vector3() }]))
  await until(() => stowed.awake)
  const valley = { uniforms, scene: new Scene(), lowly: [], plainer: { stowed }, ahead: 0, light: true }, under = new Under(valley, null, [])
  // All of it, without waiting for the picture.
  const [x, z] = DOORS[0], home = { x: 0, y: 30, z: 0 }, door = { x, y: land(x, z) + 1, z }
  while (!under.done) { under.update(home, 400); await rest(0) }
  const rock = under.chunks.map(c => c.mesh.geometry), size = () => stowed.report()
  assert.ok(rock.length > 100, `${rock.length} pieces`)
  await until(() => size().lists === 0 && [...stowed.all.values()].every(o => o.pressed))
  assert.ok(size().all < 14e6 && size().pressed < 9e6, `${size().all} bytes of rock, ${size().pressed} pressed`)
  assert.ok(under.chunks.every(c => !c.mesh.visible) && size().chip === 0, 'nobody is near, so none of it lies about')
  // Somebody runs there: at the mouth everything one sees is there already.
  let late = 0
  for (let far = 200; far > 0; far -= 3) { under.update({ x: door.x, y: door.y + far * 0.1, z: door.z - far }, 0); late += far < 170 ? under.late : 0; await rest(4) }
  assert.equal(late, 0, 'a hole in the rock')
  assert.ok(under.chunks.some(c => c.mesh.visible))
  // And away again.
  for (const o of stowed.all.values()) if (o.lists) drawn(o.g)
  for (const o of stowed.all.values()) o.used = -100
  under.update(home, 0)
  for (let i = 0; i < 400; i++) { stowed.next = 0.001; stowed.tidy() }
  assert.equal(size().chip + size().lists, 0)
})
