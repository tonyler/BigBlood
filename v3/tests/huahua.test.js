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

test('the eyes ride on a body: they shake in a run, dip on landing and rest otherwise', () => {
  const film = (ticks, { pace = 0, run = 0, calm = false, outside = false, zoom = 1, fall = 0 } = {}) => {
    const watch = new Watch(new Float32Array()), out = []
    const walker = { x: 0, z: 0, foot: ground(0, 0), eye: ground(0, 0) + 0.82, yaw: 0, pitch: 0, low: 0, rise: 0, grounded: true, immersion: 0, climb: null, go: [0, -pace / 60] }
    const paws = { stride: 0, run, sly: 0, zoom }
    watch.outside = outside
    for (let i = 0; i < ticks; i++) {
      paws.stride += pace / 60 / (run ? 1.16 : 0.8)
      walker.grounded = !fall || i > 60; walker.rise = walker.grounded ? 0 : -fall
      watch.update(walker, 1 / 60, zoom > 1); const [eye, x] = [watch.eye, watch.x]
      watch.jolt(walker, paws, 1 / 60, calm)
      if (i > 40) out.push([watch.eye - eye, watch.x - x, watch.roll])
    }
    assert.ok(out.flat().every(Number.isFinite))
    return [0, 1, 2].map(k => Math.max(...out.map(o => o[k])) - Math.min(...out.map(o => o[k])))
  }
  const still = film(300), walk = film(300, { pace: 2.5 }), sprint = film(300, { pace: 4.5, run: 1 }), landing = film(120, { fall: 4.6 })
  assert.ok(still[0] < 0.006 && walk[0] > 0.02 && sprint[0] > 1.6 * walk[0] && sprint[0] < 0.07)
  assert.ok(sprint[1] > 0.02 && sprint[2] > 0.015 && sprint[2] < 0.05)
  assert.ok(landing[0] > 0.04 && landing[0] < 0.13, `dips ${landing[0]}`)
  assert.equal(Math.max(...film(300, { pace: 4.5, run: 1, calm: true })), 0)
  assert.equal(Math.max(...film(300, { pace: 4.5, run: 1, outside: true })), 0)
  assert.ok(film(300, { pace: 2.5, zoom: 6 })[2] < 0.001)
})
