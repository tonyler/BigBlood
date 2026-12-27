import test from 'node:test'
import assert from 'node:assert/strict'
import { CHOICES, LOGO, POTS, TABS, colours, surprise, tidy } from '../src/character/looks.js'
import { dress, shapeless } from '../src/character/wardrobe.js'
import { BONES } from '../src/character/huahua.js'
import { Body, Doing, MOVES } from '../src/character/moves.js'
import { Watch, room } from '../src/game/watch.js'
import { ground } from '../src/world/terrain.js'

const fine = list => list.every(Number.isFinite)
const wear = change => dress(tidy({ ...LOGO, ...change }))

test('a look is always complete, whatever was saved', () => {
  assert.deepEqual(tidy(null), LOGO)
  assert.deepEqual(tidy({ coat: 'constructor', hat: 7, weight: 'x', extra: 1 }), LOGO)
  assert.equal(tidy({ weight: 9 }).weight, 1)
  assert.equal(tidy({ hat: 'cap' }).hat, 'cap')
  for (let i = 0; i < 40; i++) { const look = surprise(); assert.deepEqual(tidy(look), look) }
  assert.deepEqual(TABS, ['Colour', 'Hair', 'Face', 'Clothes', 'Weight'])
})

test('every colour of every part paints', () => {
  for (const [key, choice] of Object.entries(CHOICES)) for (const word of Object.keys(choice.colours ?? {})) {
    const { lit, dim } = colours(tidy({ [key]: word }))
    assert.equal(lit.length, POTS.length); assert.equal(dim.length, POTS.length)
    assert.ok([...lit, ...dim].every(c => c.length === 3 && fine(c)), key + ' ' + word)
  }
})

test('every hair, face, hat and piece of clothing can be drawn and moves with the dog', () => {
  // The rest is paint on the face and needs no shape.
  assert.deepEqual(shapeless.filter(s => !/^(eyes|mouth):/.test(s)), [])
  const bare = wear({}).position.length
  for (const [key, choice] of Object.entries(CHOICES)) for (const word of Object.keys(choice.options ?? {})) {
    const d = wear({ [key]: word }), what = key + ' ' + word
    assert.ok(fine(d.position) && fine(d.normal) && fine(d.share), what)
    const corners = d.position.length / 3
    assert.ok(d.index.every(i => i < corners) && d.bones.every(b => b < BONES.length), what)
    assert.ok(corners < 60000, what + ' is too heavy')
    if (['hair', 'brows', 'beard', 'hat', 'glasses', 'neck', 'top', 'bottom', 'shoes'].includes(key) && word !== 'none') assert.ok(d.position.length > bare, what + ' adds nothing')
  }
})

test('every move keeps the dog in one piece at every weight', () => {
  for (const weight of [-1, 0, 1]) for (const [name, [label, doing]] of Object.entries(MOVES)) {
    const body = new Body()
    body.fit(weight, [0, 0])
    assert.ok(label)
    for (let i = 0; i < 90; i++) body.update(0.033, { ...doing, gaze: [0.5, -0.5] })
    for (const m of body.matrices) assert.ok(fine(m.elements ?? [...m]), name)
  }
  assert.ok(new Doing())
})

test('the camera behind the dog stays out of walls and the ground', () => {
  const x = -4, z = 2, y = ground(x, z) + 0.9
  assert.equal(room(new Float32Array(), x, y, z, 0, 1, 0, 2), 2)
  assert.ok(room(new Float32Array(), x, y, z, 0, -1, 0, 2) < 0.9)
  assert.ok(room(new Float32Array([x + 1, z, 0, 0, 0.3, y + 5, 0]), x, y, z, 1, 0, 0, 2) < 0.7)
  const walker = { x, z, foot: ground(x, z), eye: ground(x, z) + 0.82, yaw: 0.4, pitch: 0.1, low: 0 }, watch = new Watch(new Float32Array())
  watch.update(walker, 0.1)
  assert.ok(!watch.shown && watch.x === x && watch.eye === walker.eye && watch.yaw === 0.4)
  watch.outside = true
  for (let i = 0; i < 20; i++) watch.update(walker, 0.1)
  assert.ok(watch.shown && Math.hypot(watch.x - x, watch.z - z) > 1 && watch.eye > ground(watch.x, watch.z) + 0.1)
  // Binoculars are for one's own eyes.
  for (let i = 0; i < 20; i++) watch.update(walker, 0.1, true)
  assert.ok(!watch.shown)
  watch.open(walker)
  for (let i = 0; i < 20; i++) watch.update(walker, 0.1)
  assert.ok(watch.shown)
})
