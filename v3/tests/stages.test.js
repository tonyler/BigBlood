import test from 'node:test'
import assert from 'node:assert/strict'
import { Parkour } from '../src/game/parkour.js'
import { Paintball } from '../src/game/paintball.js'
import { Dodgeball } from '../src/game/dodgeball.js'
import { Ways } from '../src/game/ways.js'
import { Race } from '../src/game/race.js'
import { Slide } from '../src/game/sled.js'
import { Stages, drawn, joined } from '../src/game/stages.js'
import { Blocks } from '../src/world/blocks.js'
import { lightAt } from '../src/world/daylight.js'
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
    const { day } = all; assert.ok(day.bytes instanceof Uint8Array && day.bytes.length === day.cells.reduce((a, b) => a * b))
    assert.ok(stage.field.starts.every(([x, y, z]) => lightAt(day, x, y + 1, z) > 0.05), 'a start in the dark')
    const { solids } = stage.field.kit, near = Ways.from(all.ways, solids), own = new Ways(solids, stage.field.box, map.at[1] - 2)
    assert.equal(near.nodes.length, own.nodes.length); assert.ok(JSON.stringify(near.nodes) === JSON.stringify(own.nodes))
    const [a, b] = [stage.field.starts[0], stage.field.starts.at(-1)], way = w => w.path(w.near(...a), w.near(...b)).map(n => n.id)
    assert.deepEqual(way(near), way(own))
  }
})
test('The ways through a place go with whoever leaves it, and are there again on the next visit', () => {
  const walls = Object.assign([], { blocks: new Blocks() }), game = new Dodgeball(walls), map = DODGE[0], walker = { x: 0, z: 0, foot: 0, yaw: 0, g: 12, walls }, stage = game.get(map)
  for (let visit = 0; visit < 2; visit++) {
    game.enter(map, walker); assert.equal(game.ways, stage.ways); assert.ok(stage.ways.nodes.length > 100 && game.open.length > 100)
    game.leave(walker); assert.deepEqual([stage.ways, stage.reached, stage.open, game.ways, game.reached, game.open], Array(6).fill(null))
  }
})
test('A page holds two places at most, and lets go of the roads of all others', () => {
  const games = { race: new Race({}), sled: new Slide({}) }, stages = new Stages(games), about = [0, 0, 0, 1, 0, 0, 0, 1, 1, 1], got = []
  stages.can = true; stages.open = () => ({ postMessage: ([number]) => { stages.take(number, { about }) } })
  for (const [kind, n] of [['race', 0], ['race', 1], ['sled', 0], ['race', 0], ['race', 2]]) {
    const map = games[kind].maps[n]; stages.want(kind, map); got.push(games[kind].get(map)); assert.ok(stages.ready(kind, map))
    assert.ok(games.race.built.size + games.sled.built.size <= 2 && stages.kept.length <= 2 && !stages.asked.length)
  }
  assert.deepEqual(got.map(s => !!s.drawn), [false, false, false, true, true])
  assert.notEqual(got[0], got[3]); assert.deepEqual(plain(got[0].way.list), plain(got[3].way.list), 'the same road again')
})
test('A stage is cut into patches: every triangle once, each inside its ball', () => {
  const { lists: { position: p, index }, patches } = drawn(new Dodgeball({ blocks: new Blocks() }).get(DODGE[0]))
  assert.ok(patches.length > 1 && patches.length < 40)
  let next = 0
  for (const [first, many, x, y, z, radius] of patches) {
    assert.equal(first, next); next += many
    for (let i = first; i < first + many; i++) { const v = index[i] * 3; assert.ok(Math.hypot(p[v] - x, p[v + 1] - y, p[v + 2] - z) <= radius + 0.01) }
  }
  assert.equal(next, index.length)
})
test('What is in view is drawn in a few pieces, and nothing in view is left out', () => {
  const patches = Array.from({ length: 30 }, (_, i) => [i * 30, 30])
  for (let round = 0; round < 200; round++) {
    const seen = patches.map(() => Math.random() < 0.4), runs = joined(patches, p => seen[p[0] / 30], 4)
    assert.ok(runs.length <= 4)
    patches.forEach(([first, many], i) => { if (seen[i]) assert.equal(runs.filter(([a, n]) => a <= first && first + many <= a + n).length, 1) })
  }
  assert.deepEqual(joined(patches, () => true, 4), [[0, 900]]); assert.deepEqual(joined(patches, () => false, 4), [])
})
