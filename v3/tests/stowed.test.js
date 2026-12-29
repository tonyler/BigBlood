import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferAttribute, BufferGeometry } from 'three'
import { Stowed } from '../src/graphics/stowed.js'
import { press, unfold } from '../src/graphics/stower.js'
import { village } from '../src/world/village.js'
import { Kit } from '../src/world/kit.js'
import { geometry } from '../src/graphics/built.js'

// The thread that presses and unfolds, only in this one.
class Thread {
  constructor() { setTimeout(() => this.onmessage({ data: [0] })) }
  async postMessage([n, open, lists]) { this.onmessage({ data: [n, await (open ? unfold : press)(lists)] }) }
}
const rest = (ms = 5) => new Promise(r => setTimeout(r, ms)), until = async what => { for (let i = 0; i < 900 && !what(); i++) await rest() }
const big = () => {
  const n = 900, g = new BufferGeometry(), wave = (l, f) => l.map((_, i) => f(i))
  g.setAttribute('position', new BufferAttribute(wave(new Float32Array(n * 3), i => Math.sin(i) * 9), 3)); g.setAttribute('normal', new BufferAttribute(wave(new Int8Array(n * 3), i => i % 255 - 127), 3, true))
  g.setAttribute('tint', new BufferAttribute(wave(new Uint8Array(n * 4), i => i * 7), 4, true)); g.setAttribute('look', new BufferAttribute(wave(new Float32Array(n * 3), i => i / 3), 3))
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
test('without a second thread, or before it has answered, shapes stay as they are', async () => {
  const none = new Stowed(), g = big(), dumb = new Stowed({ postMessage() { throw Error('too early') } })
  none.keep(g, { off: true }); drawn(g); none.tidy()
  dumb.keep(g, { off: true }); drawn(g); dumb.tidy()
  assert.ok(g.index.array && none.ready(g) && dumb.ready(g))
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
  const k = kits.find(k => k.corners > 900), list = k.places, g = geometry(k)
  assert.ok(g.attributes.position.array === list && k.corners === 0 && k.places.length < 9, 'a kit hands its lists over and keeps nothing')
})
