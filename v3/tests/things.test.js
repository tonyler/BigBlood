import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { HELD, Hand, LOOSE, REST, laid, stock } from '../src/game/items.js'
import { Shared } from '../src/game/friends.js'
import { things } from '../src/game/things.js'
import { Paws } from '../src/character/paws.js'
import { Walker } from '../src/game/walker.js'
import { village } from '../src/world/village.js'

const { wares } = village(), WALLS = new Float32Array(0)
function player(id) {
  const items = [...stock(), ...laid(wares)], hand = new Hand(items, WALLS), shared = new Shared(items, hand)
  shared.id = id
  return { id, items, hand, shared, paws: new Paws(items), walker: new Walker(WALLS) }
}
const by = (p, o) => Object.assign(p.walker, { x: o.at.x, z: o.at.z, foot: o.at.y - 0.6 })
const frame = p => { p.hand.update(p.walker, 2, 1 / 60); p.shared.changes(); p.paws.update(p.walker, p.hand, 2, 1 / 60) }
const tell = (from, to) => { for (const m of from.shared.changes()) to.shared.told(from.id, JSON.parse(JSON.stringify(m))) }

// THE RULE: thousands of things may lie about, a picture touches only the few that matter.
test('no picture walks through all the things in the world', () => {
  const p = player('a')
  assert.ok(p.items.length > 4000, 'things ' + p.items.length)
  by(p, p.items.find(o => o.quiet))
  for (let n = 0; n < 200; n++) frame(p)                      // whatever fell has come to rest
  let looks = 0
  for (const o of p.items) { const { at } = o; Object.defineProperty(o, 'at', { get() { looks++; return at } }) }
  for (let n = 0; n < 10; n++) { p.walker.yaw += 0.1; frame(p) }
  assert.ok(looks / 10 < p.items.length / 4, `${looks / 10} looks at places of things in a picture`)
  assert.ok(things(p.items).awake.length < 20, 'awake: ' + things(p.items).awake.length)
})

test('every thing is in one list, and touching it moves it over', () => {
  const p = player('a'), all = things(p.items), quiet = p.items.filter(o => o.quiet)
  let laidOut = 0
  for (const cell of all.cells.values()) laidOut += cell.length
  assert.equal(laidOut, quiet.length); assert.equal(laidOut + all.roused.length, p.items.length)
  const o = quiet[100], { x, z } = o.at, found = () => { let yes = false; all.around(x, z, 1, i => { yes ||= i === o }); return yes }
  assert.ok(found())
  o.state = HELD
  assert.ok(!found() && all.roused.includes(o) && all.awake.includes(o))
  assert.equal(all.indexOf(o), p.items.indexOf(o))
})

test('a thing let go falls, lies still and goes to sleep; taken again it wakes', () => {
  const p = player('a'), all = things(p.items), o = p.items.find(i => i.quiet && !i.bears?.length)
  o.state = HELD; o.state = LOOSE; o.at.y += 0.5; o.speed.set(1, 1, 0)
  by(p, { at: new Vector3(o.at.x + 30, o.at.y, o.at.z) })
  const from = o.at.y
  p.hand.update(p.walker, 2, 1 / 60)
  assert.notEqual(o.at.y, from)
  for (let n = 0; n < 1200 && all.awake.includes(o); n++) p.hand.update(p.walker, 2, 1 / 60)
  assert.equal(o.state, REST); assert.ok(!all.awake.includes(o) && all.roused.includes(o))
  o.state = HELD
  assert.ok(all.awake.includes(o))
})

test('a friend takes a tray others stand on, and both see the same', () => {
  const a = player('a'), b = player('b'), i = a.items.findIndex(o => o.bears?.length)
  assert.ok(i >= 0)
  a.items[i].state = HELD; a.hand.held = a.items[i]
  assert.doesNotThrow(() => tell(a, b))
  assert.ok(!b.items[i].quiet, 'the other one knows it was taken')
  for (const n of a.items[i].bears.map(o => a.items.indexOf(o))) assert.equal(a.items[n].quiet, b.items[n].quiet, 'what stood on it')
})
