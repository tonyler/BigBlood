import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { pupil } from './pupil.js'
import { MAPS } from '../src/world/parkour.js'
import { TICK, pack } from '../src/game/steps.js'

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const shop = valley.town.uses.find(u => u.does === 'parkour'), map = key => MAPS.find(m => m.key === key)
const setup = (ms, ...names) => {
  const net = new Lines({ late: () => ms / 2000 + Math.random() * ms / 5000 })
  let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = Math.round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }
  const pages = names.map(n => net.page(n)); net.run(1)
  net.put(...pages.map((p, i) => [p, shop.at[0] + i * 0.6, shop.at[2] + 0.8, shop.at[1]]))
  return [net, ...pages]
}
const clean = (net, page) => assert.equal(net.at(page).fixed, 0, page.name + JSON.stringify([net.at(page).refused, net.at(page).off, net.judge.notes.slice(-5)]))
const still = page => { page.ahead = page.side = 0; Object.assign(page.walker, { sprint: 0, jump: false }) }
// As if it had run all the way there, on both sides: to the last flag.
const nearly = (net, page) => {
  const p = net.at(page), last = page.parkour.stage.way.flags.length - 1
  for (const [game, w] of [[p.game.plays, p.w], [page.parkour, page.walker]]) { game.flag = last; game.to(w); w.shown = null }
  net.run(0.5); Object.assign(p, { fixed: 0, refused: {}, off: 0 })
}
// Its own page says it is over the moment it gets there.
const ends = (net, pages, seconds = 40) => { const go = new Map(pages.map(p => [p, pupil(p)])); for (let n = 0; n < seconds && pages.some(p => p.arcade.phase !== 'done'); n++) net.run(1, p => go.get(p)?.()) }

for (const [ms, ...keys] of [[80, 'sugar', 'hotpaws', 'cyber'], [150, 'lava', 'blocks']]) test(`parkour goes the same way on both sides, ${ms} ms away: ${keys}`, () => {
  for (const key of keys) {
    const [net, a] = setup(ms, 'Rex'), go = pupil(a)
    a.arcade.play('parkour', map(key)); net.run(40, go); net.run(1, still)
    const { game } = net.at(a)
    clean(net, a); assert.ok(a.parkour.far > 0, key)
    assert.deepEqual([game.plays.flag, game.plays.reached, game.plays.falls], [a.parkour.flag, a.parkour.reached, a.parkour.falls], key)
    a.arcade.leave(); net.run(1)
    clean(net, a); assert.ok(!net.at(a).game); assert.ok(Math.hypot(a.walker.x - shop.at[0], a.walker.z - shop.at[2]) < 2, 'back at the shop')
  }
})
test('a round of its own needs room, also for who was in one with others', () => {
  const [net, a, b] = setup(0, 'Rex', 'Bobby'), m = MAPS[0], plays = (p, together) => { p.arcade.play('parkour', m, together); net.run(0.5); return net.at(p).refused['play: no room'] ?? 0 }
  plays(a, true); plays(b, true); net.judge.tight = () => true
  assert.equal(plays(a, false), 1); assert.ok(net.at(a).game.together, 'still with the other'); assert.equal(plays(a, true), 1, 'with the other it may')
  b.arcade.leave(); net.run(0.5); assert.equal(plays(a, false), 1, 'the last one goes on'); assert.ok(!net.at(a).game.together); assert.equal(plays(a, false), 1)
  assert.equal(plays(b, true), 1); assert.ok(!net.at(b).game)
})
test('together: all begin in the same moment, and the referee says who was how fast', () => {
  const [net, a, b, c] = setup(100, 'Rex', 'Bobby', 'Far'), m = MAPS[0]
  for (const p of [a, b]) { p.arcade.play('parkour', m, true); net.run(0.3) }
  net.run(1); assert.deepEqual([a.arcade.phase, b.arcade.phase], ['wait', 'wait'])
  assert.ok(a.walker.x !== b.walker.x || a.walker.z !== b.walker.z, 'side by side')
  b.arcade.start(); net.run(1)
  assert.deepEqual([a.arcade.phase, b.arcade.phase, a.arcade.round], ['count', 'count', b.arcade.round])
  assert.equal(a.arcade.until, b.arcade.until)
  net.run(3); assert.deepEqual([a.arcade.phase, b.arcade.phase], ['play', 'play']); assert.equal(a.parkour.since, b.parkour.since)
  nearly(net, a); ends(net, [a]); net.run(1, still)
  const { game } = net.at(a)
  assert.equal(a.arcade.phase, 'done'); assert.equal(game.phase, 'done'); assert.equal(a.arcade.result.time, game.time)
  clean(net, a); clean(net, b)
  // Both the one who still runs and the one in the village know it from the referee.
  assert.equal(b.arcade.others.get(a.net.id).phase, 'done'); assert.equal(b.arcade.others.get(a.net.id).time, game.time)
  if (game.time >= a.parkour.least(m)) assert.equal(c.arcade.tops[c.arcade.key('parkour', m)][a.net.id][0], game.time)
})
test('a page that cheats in a mini game gets nothing for it', () => {
  const [net, a, b] = setup(60, 'Rex', 'Bobby'), m = MAPS[0], says = d => a.net.send('game', d)
  const seen = () => [b.arcade.others.get(a.net.id)?.phase, Object.keys(b.arcade.tops).length]
  // Times and results that never were.
  says(['top', 'parkour', [[m.key, 30, 0]]]); says(['on', 'parkour', m.key, 4, 1, 1, 30, 1]); net.run(1)
  assert.deepEqual(seen(), [undefined, 0])
  // From the other end of the valley.
  net.put([a, 40, 150]); a.arcade.play('parkour', m); net.run(1)
  assert.ok(!net.at(a).game); assert.equal(a.arcade.game, null, 'and its page knows')
  net.put([a, shop.at[0], shop.at[2] + 0.8, shop.at[1]]); a.arcade.play('parkour', m); net.run(5, still)
  assert.equal(net.at(a).game.phase, 'play')
  // At the goal at once: it says so, and is put back.
  const { goal, flags, decks } = a.parkour.stage.way, [x0, z0, x1, z1] = goal.on
  Object.assign(a.walker, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, foot: goal.high, shown: null }); a.parkour.flag = flags.length - 1
  net.run(3, still)
  const { game } = net.at(a)
  assert.equal(game.phase, 'play'); assert.ok(game.plays.reached < decks.at(-1).go); assert.notEqual(a.arcade.phase, 'done')
  assert.ok(Math.hypot(a.walker.x - net.at(a).w.x, a.walker.z - net.at(a).w.z) < 0.1); assert.ok(net.at(a).fixed > 0)
  // Its own game says it is over: the referee did not see that.
  a.parkour.over = 12; net.run(6, still)
  assert.notEqual(a.arcade.phase, 'done'); assert.equal(seen()[1], 0)
})
test('a clock that stands still or runs wild makes nobody faster', () => {
  for (const wrong of [() => 0, k => k * TICK * 0.3, k => (k % 7) * 0.2]) {
    const [net, a] = setup(60, 'Rex'), { judge } = net
    a.arcade.play('parkour', MAPS[0]); net.run(4.5, still)
    const p = net.at(a), { plays: g } = p.game, from = g.time, start = net.now, base = judge.clock()
    // Only what it sends by hand from now on.
    net.pages.length = 0
    for (let k = 0; k < 360; k += 3) { judge.hear(p.id, new Uint8Array(pack(p.next, p.era, [p.w.x, p.w.foot, p.w.z], Array(3).fill({ side: 0, forward: 0, yaw: 0, pitch: 0, does: 0 }), base + wrong(k)))); net.run(0.05) }
    assert.ok(p.moves !== undefined && g.time - from > (net.now - start) * 0.9, `${g.time - from} of ${net.now - start}`)
  }
})
test('nonsense about mini games is refused, and a lost line goes on where it was', () => {
  const [net, a] = setup(60, 'Rex'), { judge } = net, id = a.net.id
  for (const m of [{ do: 'win' }, { do: 'constructor' }, { do: 'play', q: 'x' }, { do: 'play', q: 1, at: 'now' }]) { judge.hear(id, JSON.stringify({ t: 'game', ...m })) }
  assert.ok(net.at(a).refused.nonsense >= 4 || !net.at(a)); net.at(a).strikes = 0
  judge.hear(id, JSON.stringify({ t: 'game', q: 1, do: 'play', kind: '__proto__', key: 'x' })); net.run(0.5)
  assert.ok(!net.at(a).game)
  a.arcade.play('parkour', MAPS[2]); const go = pupil(a); net.run(12, go)
  net.lines.get(id).breaks(); net.run(6, go)
  assert.ok(a.net.up); assert.equal(net.at(a).game.plays.falls, a.parkour.falls); assert.equal(a.arcade.phase, 'play')
  assert.ok(Math.hypot(a.walker.x - net.at(a).w.x, a.walker.z - net.at(a).w.z) < 1.5)
})
