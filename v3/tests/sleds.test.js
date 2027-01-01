import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { driver } from '../src/game/kart.js'
import { LOST, medal } from '../src/game/sled.js'
import { TICK } from '../src/game/steps.js'
import { GATE, SLOPES } from '../src/world/slopes.js'

// Avalanche Run between a page and its referee: the same mountain, the same snow behind, and nothing to be had by lying about either.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const { abs, hypot, round } = Math
const shop = valley.town.uses.find(u => u.does === 'sled')
const dice = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296 }
const line = (ms, shake, lost = 0, chance = dice(ms + shake)) => () => (ms + (chance() * 2 - 1) * shake) / 2000 + (chance() < lost ? 0.2 + ms / 1000 : 0)
const setup = (late, ...names) => {
  const net = new Lines({ late })
  let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }
  const pages = names.map(n => net.page(n)); net.run(1)
  net.put(...pages.map((p, i) => [p, shop.at[0] + i * 0.6, shop.at[2] + 0.4, shop.at[1]]))
  return [net, ...pages]
}
const drives = (page, { skill = 1, lane = 0, forks = false } = {}) => {
  const { sled } = page, to = driver({ way: sled.stage.way, lane, skill, forks })
  return () => { const { gas, steer, brake } = to(sled.kart, TICK); page.pads = { gas: page.arcade.phase === 'count' && page.arcade.until - page.company.now() > 0.6 ? 0 : gas, steer, brake } }
}
const at = (net, page) => net.at(page).game.plays
const clean = (net, page) => assert.equal(net.at(page).fixed, 0, page.name + JSON.stringify([net.at(page).refused, net.at(page).off, net.judge.notes.slice(-5)]))
const until = (net, seconds, over, play) => { for (let n = 0; n < seconds && !over(); n++) net.run(1, play) }
const same = (net, page) => {
  const { game } = net.at(page), { kart } = game.plays
  assert.equal(game.phase, 'done', page.name); assert.equal(page.arcade.phase, 'done', page.name)
  assert.equal(page.arcade.result.time, game.time, page.name); assert.equal(page.sled.kart.falls, kart.falls, page.name)
  assert.equal(page.sled.since, game.plays.since, page.name)
}

for (const [name, late, runs] of [['80 ms', line(80, 10), [[0, {}], [1, { forks: true }]]], ['150 ms, uneven, one packet in twenty lost', line(150, 30, 0.05), [[2, {}]]]]) test(`a run against the village goes the same way on both sides, ${name} away`, () => {
  for (const [n, how] of runs) {
    const m = SLOPES[n], [net, a] = setup(late, 'Rex')
    a.arcade.play('sled', m); net.run(1)
    const go = drives(a, how), p = net.at(a)
    assert.ok(p.game, m.name + net.judge.notes)
    until(net, 150, () => a.arcade.phase === 'done', go); net.run(1, go)
    clean(net, a); same(net, a)
    assert.ok(p.game.time > m.par * 0.85 && p.game.time < m.par * 1.15, `${m.name}: ${p.game.time} for ${m.par}`)
    assert.equal(a.arcade.result.place, 1 + p.game.plays.racers.filter(r => r.done && r.time < p.game.plays.over).length)
    a.arcade.leave(); net.run(1); clean(net, a)
    assert.ok(!p.game && !p.w.ride); assert.ok(hypot(a.walker.x - shop.at[0], a.walker.z - shop.at[2]) < 2, 'back at the house')
  }
})
test('the snow takes the slow one on both sides at once, costs its seconds, and he still comes down', () => {
  const m = SLOPES[2], [net, a] = setup(line(90, 15), 'Rex')
  a.arcade.play('sled', m); net.run(1)
  const well = drives(a), p = net.at(a); let most = 0
  // Somebody careful: he brakes as soon as it gets fast.
  const go = () => { well(); if (a.sled.kart.u > 9) a.pads.gas = -1 }
  until(net, 240, () => a.arcade.phase === 'done', page => { go(); most = Math.max(most, p.game?.plays.kart.falls - a.sled.kart.falls) }); net.run(1, go)
  clean(net, a); same(net, a)
  const { kart, over } = p.game.plays
  assert.ok(kart.falls > 0, 'it was caught'); assert.ok(most <= 0, 'the referee never knew it sooner than the page')
  assert.ok(abs(p.game.time - over) < 0.02, `${p.game.time} and ${over}`); assert.ok(p.game.time > m.par + kart.falls * LOST, 'nobody is quicker for it')
  assert.equal(medal(m, p.game.time), 0)
})
test('several on one mountain: one start, one snow, and the referee says who won', () => {
  const [net, a, b, c, d] = setup(line(100, 20), 'Rex', 'Bobby', 'Zed', 'Far'), m = SLOPES[0], all = [a, b, c]
  for (const p of all) { p.arcade.play('sled', m, true); net.run(0.3) }
  net.run(1); assert.deepEqual(all.map(p => p.arcade.phase), ['wait', 'wait', 'wait'])
  b.arcade.start(); net.run(1)
  assert.equal(new Set(all.map(p => p.arcade.until)).size, 1)
  assert.equal(new Set(all.map(p => { const { x, z } = at(net, p).kart; return `${round(x * 5)} ${round(z * 5)}` })).size, 3, 'each has its own place at the start')
  for (const p of all) assert.equal(p.sled.guests.size, 2, 'and sees the others')
  const go = new Map(all.map((p, i) => [p, drives(p, { skill: [1, 0.95, 0.9][i] })])), play = p => go.get(p)?.()
  let bumps = 0, apart = 0
  until(net, 150, () => all.every(p => p.arcade.phase === 'done'), p => {
    // Bobby looks for a scuffle at the start.
    play(p); if (p === b && b.sled.t - b.sled.since < 12) b.pads.steer = Math.sign(a.sled.kart.at.q - b.sled.kart.at.q) * 0.5
    const { touched } = p.sled; if (touched && touched !== p.was) { p.was = touched; bumps++ }
    if (p === a && b.sled.racing && a.sled.racing) apart = Math.max(apart, abs((a.sled.t - a.sled.since) - (b.sled.t - b.sled.since)))
  }); net.run(1, play)
  const order = [...all].sort((p, q) => net.at(p).game.plays.over - net.at(q).game.plays.over)
  order.forEach((p, i) => { same(net, p); assert.equal(p.arcade.result.place, i + 1, p.name) })
  assert.ok(bumps > 0, 'they touched'); assert.ok(apart < 0.5, `the snow is ${apart} s apart`)
  const fixes = all.map(p => net.at(p).fixed); assert.ok(fixes.every(n => n < 16), 'corrections ' + fixes)
  assert.equal(d.arcade.others.get(a.net.id).phase, 'done'); assert.equal(d.arcade.others.get(a.net.id).time, net.at(a).game.time)
})
test('a page that cheats on the mountain gets nothing for it', () => {
  const [net, a, b] = setup(line(60, 0), 'Rex', 'Bobby'), m = SLOPES[1], says = d => a.net.send('game', d), { sled } = a
  // Times that never were, runs that are none, and a start from the other end of the valley.
  says(['top', 'sled', [[m.key, 20, 0]]]); says(['on', 'sled', m.key, 4, 1, 1, 20, 1]); net.run(1)
  assert.equal(b.arcade.others.get(a.net.id), undefined); assert.equal(Object.keys(b.arcade.tops).length, 0)
  net.put([a, 40, 150]); a.arcade.play('sled', m); net.run(1)
  assert.ok(!net.at(a).game); assert.equal(a.arcade.game, null, 'and its page knows')
  net.put([a, shop.at[0], shop.at[2] + 0.4, shop.at[1]])
  // Off before the signal.
  a.arcade.play('sled', m); net.run(1); const p = net.at(a), g = p.game.plays, go = drives(a), start = g.kart.s
  sled.begins = 0; sled.go(a.company.now() - 1); a.pads = { gas: 1 }; net.run(1, page => { if (page === a && sled.phase === 'count') sled.kart.held = false })
  assert.equal(g.kart.s, start); assert.ok(p.fixed > 0); a.pads = {}; net.run(0.5); assert.ok(abs(sled.kart.s - start) < 0.2, 'put back at the start')
  until(net, 10, () => p.game.phase === 'play', go); net.run(4, go)
  // Four hundred metres down in one step, then at the goal.
  for (const far of [400, m.long ?? sled.stage.way.goal - GATE - 200]) {
    net.clean(a); const { s } = g.kart; sled.kart.sit(s + far, 0); net.run(0.5, go)
    assert.ok(p.fixed > 0, `${far} m`); assert.ok(g.kart.s < s + 25); assert.ok(abs(sled.kart.s - g.kart.s) < 25)
  }
  // Steeper than the hill is, and a push without end.
  net.clean(a); const from = g.kart.s; net.run(4, page => { go(page); if (page === a) { sled.kart.pace = 2; sled.kart.push = 5 } })
  assert.ok(p.fixed > 0); assert.ok(g.kart.s - from < 4 * 40); assert.equal(g.kart.pace, 1); sled.kart.pace = 1; sled.kart.push = 0
  net.run(1, go)
  // It says it is over.
  sled.over = 12; net.run(3, go); assert.notEqual(a.arcade.phase, 'done'); assert.equal(p.game.phase, 'play')
  assert.equal(Object.keys(b.arcade.tops).length, 0)
})
test('who tells its page that no snow comes is buried all the same', () => {
  const m = SLOPES[2], [net, a] = setup(line(60, 0), 'Rex'), { sled } = a
  a.arcade.play('sled', m); net.run(1); const p = net.at(a), g = p.game.plays
  // Its own mountain has no avalanche any more; the one of the referee has. (Here both would share the list, so it gets its own.)
  sled.sweeps = () => {}
  until(net, 60, () => g.kart.falls > 1, () => { a.pads = {} })
  assert.ok(g.kart.falls > 1); assert.ok(p.fixed > 0)
  assert.ok(abs(sled.kart.s - g.kart.s) < 20, 'its page is taken along')
  sled.kart.falls = 0; const go = drives(a); until(net, 150, () => a.arcade.phase === 'done', page => { go(page); sled.kart.falls = 0 }); net.run(1)
  assert.equal(p.game.phase, 'done'); assert.ok(g.kart.falls > 1)
  assert.equal(a.arcade.result.time, p.game.time, 'and the time is the one of the referee')
  assert.ok(p.game.time > m.par + g.kart.falls * LOST)
})
test('leaving in the middle, and once more from the start', () => {
  const [net, a, b] = setup(line(80, 10), 'Rex', 'Bobby'), m = SLOPES[1]
  for (const p of [a, b]) { p.arcade.play('sled', m, true); net.run(0.3) }
  net.run(0.5); a.arcade.start(); net.run(1)
  const go = new Map([a, b].map((p, i) => [p, drives(p, { skill: 1 - i * 0.05 })])), play = p => go.get(p)()
  net.run(8, play); a.arcade.leave(); net.run(1, p => p === b && play(p))
  assert.ok(!net.at(a).game && !a.walker.ride); assert.equal(b.sled.guests.size, 0, 'its sled is gone')
  net.put([a, shop.at[0], shop.at[2] + 0.4, shop.at[1]])
  // The same dog on another mountain, and in the middle of it once more.
  a.arcade.play('sled', SLOPES[0]); let to; net.run(6, p => p === b ? play(p) : (to ??= drives(a))()); clean(net, a)
  a.arcade.again(); net.run(1, p => p === b && play(p)); clean(net, a)
  assert.equal(net.at(a).game.phase, 'count'); assert.ok(at(net, a).kart.s < GATE); assert.equal(at(net, a).kart.falls, 0)
  until(net, 120, () => b.arcade.phase === 'done', p => p === b && play(p)); net.run(1); clean(net, b); same(net, b)
  assert.equal(b.arcade.result.place, 0, 'nobody else was in it any more')
})
