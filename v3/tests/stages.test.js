import test from 'node:test'
import assert from 'node:assert/strict'
import { Parkour } from '../src/game/parkour.js'
import { Paintball } from '../src/game/paintball.js'
import { Dodgeball } from '../src/game/dodgeball.js'
import { Ways } from '../src/game/ways.js'
import { drawn } from '../src/game/stages.js'
import { Blocks } from '../src/world/blocks.js'
import * as parkour from '../src/world/parkour.js'
import * as fields from '../src/world/fields.js'
import { DODGE } from '../src/world/courts.js'

const plain = list => JSON.parse(JSON.stringify(list))
test('What one bumps into is the same whether a place is drawn or only planned', () => {
  for (const map of parkour.MAPS) {
    const kit = new Parkour({ blocks: new Blocks() }, { vines: [] }).get(map).kit, full = parkour.build(parkour.layOut(map), map.theme, map.key)
    assert.deepEqual(plain(kit.solids), plain(full.solids), map.name); assert.deepEqual(kit.vines, full.vines, map.name)
    assert.equal(kit.corners, 0, map.name + ' is drawn on the page itself')
  }
  for (const map of [...fields.PAINT, ...DODGE]) {
    const a = fields.layOut(map), b = fields.build(map)
    assert.equal(a.kit.corners, 0, map.name + ' is drawn on the page itself')
    for (const o of [a, b]) for (const s of o.kit.solids) { delete s.high; delete s.unseen }
    assert.deepEqual(plain(a.kit.solids), plain(b.kit.solids), map.name)
    for (const k of ['starts', 'gifts', 'box', 'way']) assert.deepEqual(a[k], b[k], map.name)
  }
})
test('A stage drawn in a thread of its own arrives whole, with the ways through it', () => {
  const walls = { blocks: new Blocks() }
  for (const [game, map] of [[new Paintball(walls), fields.PAINT[0]], [new Dodgeball(walls), DODGE[0]]]) {
    const stage = game.get(map), { about, ...rest } = drawn(stage, true), all = structuredClone(rest)
    assert.ok(all.lists.position.length > 1000 && all.lists.index.length > 1000 && all.used > 0 && about[0].radius > 10)
    const { solids } = stage.field.kit, near = Ways.from(all.ways, solids), own = new Ways(solids, stage.field.box, map.at[1] - 2)
    assert.equal(near.nodes.length, own.nodes.length); assert.ok(JSON.stringify(near.nodes) === JSON.stringify(own.nodes))
    const [a, b] = [stage.field.starts[0], stage.field.starts.at(-1)], way = w => w.path(w.near(...a), w.near(...b)).map(n => n.id)
    assert.deepEqual(way(near), way(own))
  }
})
