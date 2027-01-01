import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { plot } from '../src/game/land.js'
import { Estate, plans } from '../src/game/estate.js'
import { beds, fits, press, stands } from '../src/game/works.js'
import { START } from '../src/world/plan.js'
import { ground } from '../src/world/terrain.js'
import { HIDE, floor } from '../src/game/hideaway.js'
import { JOBS, PIE } from '../src/game/bakery.js'
import { spot } from '../src/game/match.js'
import { Spots, open } from '../src/game/spots.js'
import { penned } from '../server/pen.js'

// Nobody gets stuck: not behind what somebody builds, not in a game that is over, not anywhere else either.
const { abs, hypot, PI } = Math, HOME = 'sunvale-r-006', p = plot(HOME), box = (x, y, z, w, h, d) => ({ do: 'box', at: [x, y, z], size: [w, h, d], paint: 'planks 9a6a42' })
const inside = w => w.x > p.at[0] && w.x < p.at[2] && w.z > p.at[1] && w.z < p.at[3]
const built = async (id, at, size, list) => { const work = { work: id, at, turn: 0, size }; assert.ok(fits(p, work)); work.y = beds(p, work)[0]; work.data = await press(list); return work }
const FENCES = [[0, -3, 6.6, 0.6], [0, 3, 6.6, 0.6], [-3, 0, 0.6, 5.4], [3, 0, 0.6, 5.4]], fence = ([u, t, wide, deep], i, high = 4) => built('fence' + i, [u, t], [wide, high, deep], [box(0, -1, 0, wide, high + 1, deep)])
const SHED = [box(0, 3.4, 0, 6, 0.2, 6), ...[-1, 1].flatMap(s => [box(0, -1, s * 2.85, 6, 4.4, 0.3), box(s * 2.85, -1, 0, 0.3, 4.4, 5.4)])]
// The clock of the pages goes with the one of the lines.
const timed = does => async () => {
  const real = Date.now; let ms = 0; mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }); Date.now = () => 1.8e12 + ms
  const net = new Lines(); net.turn = t => { const was = ms; ms = Math.round(t * 1000 - 1.8e12); mock.timers.tick(ms - was) }
  net.down = (...pages) => { net.shut = true; for (const a of pages) a.net.line.breaks(); net.run(0.25) }
  net.up = (...pages) => { net.shut = false; for (const a of pages) a.net.wakes(); net.run(1); assert.ok(pages.every(a => a.net.up)) }
  try { await does(net) } finally { mock.timers.reset(); Date.now = real }
}

// In front of the house where a game begins.
const shop = (net, a, kind) => { const { at } = valley.town.uses.find(u => u.does === kind); net.put([a, at[0], at[2] + 0.8, at[1]]) }

test('four fences that go up one by one leave nobody between them, and a gap or a low wall is a way out', async () => {
  const net = new Lines(), a = net.page('Rex'), b = net.page('Bo'), { judge } = net, { blocks } = valley.walls, estate = judge.world.estate = new Estate(blocks), works = []
  net.run(1); const mid = stands(p, { at: [0, 0], turn: 0, size: [1, 1, 1] }); net.put([a, mid.x, mid.z], [b, p.at[0] - 3, p.at[1] - 3]); const was = [b.walker.x, b.walker.z]
  for (const [i, f] of FENCES.entries()) {
    const w = await fence(f, i); works.push(w); estate.puts(HOME, 'v' + i, await plans(HOME, works)); judge.site(HOME, [w]); net.run(0.5)
    assert.equal(inside(a.walker), i < 3, `after ${i + 1}`)
  }
  assert.ok(hypot(b.walker.x - was[0], b.walker.z - was[1]) < 0.5, 'nobody else is moved')
  assert.ok(penned(blocks, { x: mid.x, z: mid.z, foot: ground(mid.x, mid.z) }, p.at))
  a.ahead = 1; const from = [a.walker.x, a.walker.z]; net.run(1); a.ahead = 0; assert.ok(hypot(a.walker.x - from[0], a.walker.z - from[1]) > 0.5, 'and it walks')
  estate.clears(HOME); estate.puts(HOME, 'low', await plans(HOME, [await fence(FENCES[0], 9, 0.5), ...works.slice(1)]))
  assert.equal(penned(blocks, { x: mid.x, z: mid.z, foot: ground(mid.x, mid.z) }, p.at), false); estate.clears(HOME)
})
test('who loses the line, or is in a mini game, while a shed goes up does not come back inside it', timed(async net => {
  const a = net.page('Rex'), b = net.page('Bo'), { judge } = net, estate = judge.world.estate = new Estate(valley.walls.blocks); net.run(1)
  const w = await built('shed', [0, 0], [6, 4, 6], SHED), { x, z } = stands(p, w); shop(net, b, 'parkour')
  b.arcade.play('parkour', b.parkour.maps[0]); net.run(1); assert.ok(b.arcade.away); net.at(b).game.home = [x + 1, ground(x + 1, z), z, 0]; net.put([a, x, z])
  const kept = net.at(a); net.down(a); estate.puts(HOME, 'shed', await plans(HOME, [w])); judge.site(HOME, [w]); net.up(a)
  assert.equal(net.at(a), kept, 'its place was kept'); assert.ok(!inside(a.walker), `${a.walker.x} ${a.walker.z}`)
  b.arcade.leave(); net.run(1); assert.ok(!inside(b.walker), `${b.walker.x} ${b.walker.z}`); assert.ok(!inside(net.at(b).w)); estate.clears(HOME)
}))
test('whoever is stuck gets back to the market, with and without a line, but not out of a round', timed(async net => {
  const a = net.page('Rex'), home = { ...START, foot: ground(START.x, START.z) }, far = () => hypot(a.walker.x - START.x, a.walker.z - START.z); net.run(1)
  net.put([a, 20, 60]); a.company.rescue(home); net.run(0.5); assert.ok(far() < 1.5, `${far()}`); assert.deepEqual(net.at(a).refused, {})
  const from = [a.walker.x, a.walker.z]; a.ahead = 1; net.run(1); a.ahead = 0; assert.ok(hypot(a.walker.x - from[0], a.walker.z - from[1]) > 0.5, 'and walks on')
  shop(net, a, 'parkour'); a.arcade.play('parkour', a.parkour.maps[0]); net.run(1); a.company.rescue(home); net.run(0.5); assert.ok(a.arcade.away && far() > 5); a.arcade.leave(); net.run(1)
  for (let n = 0; n < 9; n++) a.company.rescue(home); net.run(0.5); assert.ok(net.at(a).refused['home: not now'] > 5, 'not as often as one likes')
  net.run(20); net.put([a, 20, 60]); net.down(a); a.company.rescue(home); net.run(0.5); assert.ok(far() < 0.5, `alone: ${far()}`)
}))
test('who sits in a car gets back to the market as well, and out of what goes up around it', timed(async net => {
  const a = net.page('Rex'), { judge } = net, home = { ...START, foot: ground(START.x, START.z) }; net.run(1)
  const sits = (x, z) => { const r = net.parks(0, x, z, 0), [u, y, w] = r.exit(0); net.put([a, u, w, y]); assert.ok(a.rides.board(a.walker, a.rides.list[0], 0)); net.run(3); assert.ok(net.at(a).ride) }
  sits(-300, -400); a.company.rescue(home); net.run(0.5); assert.ok(!net.at(a).ride && !a.walker.ride); assert.ok(hypot(a.walker.x - START.x, a.walker.z - START.z) < 1.5, `${a.walker.x} ${a.walker.z}`)
  const w = await built('shed', [0, 0], [6, 4, 6], SHED), { x, z } = stands(p, w), estate = judge.world.estate = new Estate(valley.walls.blocks); sits(x, z)
  estate.puts(HOME, 'shed', await plans(HOME, [w])); judge.site(HOME, [w]); net.run(0.5)
  assert.ok(!net.at(a).ride && !inside(net.at(a).w) && !inside(a.walker), `${a.walker.x} ${a.walker.z}`); estate.clears(HOME)
}))
test('a line that breaks ends what only the referee can go on with, and the keys are free', timed(async net => {
  const a = net.page('Rex'), { pie, sniff, hall } = a.company; let seed = 7; net.run(0.5)
  net.judge.pie.some = net.judge.hide.some = () => (seed = seed * 16807 % 2147483647) / 2147483647
  net.put([a, 40, 82]); pie.asks(); net.run(0.4); pie.key(); net.run(PIE.soon + 0.4); assert.ok(pie.in)
  const [[j]] = pie.open, [x, z] = JOBS[j][0]; net.put([a, x, z, floor(valley.walls.blocks, x, z)]); net.run(0.2); pie.uses(); net.run(0.3); assert.ok(pie.busy)
  net.down(a); assert.ok(!pie.in && !pie.busy); assert.ok(!pie.uses(), 'the key is free'); net.up(a); assert.ok(!pie.busy)
  const from = [a.walker.x, a.walker.z]; a.ahead = 1; net.run(1); a.ahead = 0; assert.ok(hypot(a.walker.x - from[0], a.walker.z - from[1]) > 0.5, 'and it walks')
  net.put([a, 26, 82]); sniff.asks(); net.run(0.4); sniff.key(); net.run(HIDE.soon + HIDE.hide + 0.6); assert.ok(sniff.in)
  net.down(a); assert.ok(!sniff.in && !sniff.things.size); hall.quiz.now = { ...hall.quiz.now, phase: 'ask' }; net.up(a); net.down(a); assert.equal(hall.quiz.now.phase, '')
}))
for (const kind of ['parkour', 'race', 'sled', 'mail', 'paint', 'dodge', 'fetch']) test(`${kind}: who leaves while the line is down has left`, timed(async net => {
  const a = net.page('Rex'); net.run(0.5); shop(net, a, kind); const from = [a.walker.x, a.walker.z]
  a.arcade.play(kind, a[kind].maps[0]); net.run(4.5); assert.ok(net.at(a).game); net.down(a); a.arcade.leave(); net.run(0.3); assert.ok(!a.arcade.away)
  net.up(a); net.run(0.5); assert.ok(!a.arcade.away, 'still out'); assert.ok(!net.at(a).game); assert.ok(hypot(a.walker.x - from[0], a.walker.z - from[1]) < 1, 'where it was')
  // Without leaving it goes on.
  a.arcade.play(kind, a[kind].maps[0]); net.run(1); net.down(a); net.up(a); assert.ok(a.arcade.away && net.at(a).game)
}))
test('up to twelve a side start on the pitch, each in a place of its own', () => {
  const a = new Lines().page('Rex')
  for (const map of a.fetch.maps) for (const team of [0, 1]) {
    const all = Array.from({ length: 12 }, (_, n) => spot(map, team, n)), { pitch, at } = map
    for (const [i, s] of all.entries()) {
      assert.ok(abs(s[0] - at[0]) < pitch.long && abs(s[2] - at[2]) < pitch.wide && (s[0] - at[0]) * (team ? 1 : -1) > 0.3, `${map.key} ${i}: in its own half`)
      for (const o of all.slice(i + 1)) assert.ok(hypot(s[0] - o[0], s[2] - o[2]) > 0.8, `${map.key} ${i}: too close`)
    }
  }
})
test('nobody sits down through a wall, and every seat of the town can still be had', () => {
  const { town, walls: { blocks } } = valley, spots = new Spots(town); spots.blocks = blocks
  for (const [x, foot, z, yaw] of [[-10.6, 1, 113.57, PI], [-6.12, 1.05, 115.8, PI * 1.5], [8.299, 1, 126.35, 0]]) {
    const w = { x, foot, z, yaw }; spots.blocks = null; const { chair } = spots.look(w); assert.ok(chair); spots.blocks = blocks; assert.equal(spots.look(w)?.chair, undefined, `${x} ${z}`)
    const net = new Lines(), a = net.page('Rex'); net.run(0.5); net.put([a, x, z, foot]); a.spots.sit(a.walker, chair); net.run(0.5); assert.equal(net.at(a).seat ?? null, null); assert.ok(net.at(a).refused['sit: a wall'])
  }
  for (const q of spots.seats) if (!q.from) assert.ok(Array.from({ length: 24 }, (_, k) => k * PI / 12).some(t => [0.5, 0.75, 1.05].some(r => open(blocks, { x: q.at[0] + r * Math.cos(t), z: q.at[2] + r * Math.sin(t), foot: q.at[1] - 0.35 }, q.at))), `${q.at}`)
})
