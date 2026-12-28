import test from 'node:test'
import assert from 'node:assert/strict'
import { village } from '../src/world/village.js'
import { KINDS, about, kindOf } from '../src/game/kinds.js'
import { COLOURS, GOODS } from '../src/game/goods.js'
import { HELD, Hand, REST, laid } from '../src/game/items.js'
import { ground } from '../src/world/terrain.js'
import { Walker } from '../src/game/walker.js'

const town = village(), things = laid(town.wares), goods = things.filter(o => KINDS[o.kind].goods)

test('the village is full of small things, and each has a name and a colour to ask for', () => {
  assert.ok(goods.length > 2500, `${goods.length}`)
  for (const k of GOODS) assert.ok(goods.some(o => KINDS[o.kind] === k), k.name + ' is nowhere')
  for (const o of goods) { const { name, colour } = about(o); assert.ok(name && COLOURS[colour], `${name} ${colour}`) }
  assert.ok(goods.some(o => about(o).name === 'Book' && about(o).colour === 'red'))
})

test('friends find the same things in the same order', () => {
  const again = village().wares
  assert.equal(again.length, town.wares.length)
  for (let i = 0; i < again.length; i += 7) assert.deepEqual(again[i], town.wares[i])
})

test('everything small can be taken, held and thrown, and comes to rest', () => {
  const open = new Float32Array(0), step = (w, hand, n, press = {}) => { for (let i = 0; i < n; i++) hand.update(w, 1.7, 1 / 60, press) }
  for (const k of GOODS) {
    const kind = kindOf(k.name), o = goods.find(o => o.kind === kind), w = new Walker(open), hand = new Hand([o], open)
    w.x = w.z = 0; w.foot = ground(0, 0); w.pitch = -0.3
    o.at.set(0, w.eye - 0.25, -0.8)
    step(w, hand, 1); step(w, hand, 1, { interact: 1 }); step(w, hand, 40)
    assert.ok(hand.held === o && o.state === HELD, `${k.name} is not taken`)
    assert.ok(!o.quiet, k.name)
    step(w, hand, 1, { down: 1 }); step(w, hand, 30); step(w, hand, 1, { up: 1 })
    assert.ok(!hand.held && o.speed.length() > 4, `${k.name} is not thrown`)
    step(w, hand, 500)
    assert.equal(o.state, REST, `${k.name} never stops`)
    assert.ok(o.at.z < -1.5 && o.at.y > ground(o.at.x, o.at.z), `${k.name} at ${o.at.toArray()}`)
  }
})

test('what stands on a thing comes down when it is taken away', () => {
  const plate = goods.find(o => o.kind === kindOf('Plate') && o.bears?.[0].quiet && o.quiet), food = plate.bears[0], was = food.at.y
  plate.state = HELD
  assert.ok(food.at.y < was && food.at.y > was - 0.05)
})
