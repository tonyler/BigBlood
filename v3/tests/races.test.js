import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { driver } from '../src/game/kart.js'
import { MAPS } from '../src/world/race.js'
import { ASK, TICK, pack } from '../src/game/steps.js'

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const { abs, hypot, round } = Math
const shop = valley.town.uses.find(u => u.does === 'race')
// The same chance in every run of the tests.
const dice = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296 }
// A line so many thousandths of a second long there and back, uneven by so much; a lost packet holds up what comes after it.
const line = (ms, shake, lost = 0, chance = dice(ms + shake)) => () => (ms + (chance() * 2 - 1) * shake) / 2000 + (chance() < lost ? 0.2 + ms / 1000 : 0)
const setup = (late, ...names) => {
  const net = new Lines({ late })
  let was = 0; clock = 1.8e12; net.turn = t => { clock = t * 1000; const ms = round(clock - 1.8e12); mock.timers.tick(ms - was); was = ms }
  const pages = names.map(n => net.page(n)); net.run(1)
  net.put(...pages.map((p, i) => [p, shop.at[0] + i * 0.6, shop.at[2] + 0.8, shop.at[1]]))
  return [net, ...pages]
}
// Somebody at the wheel who knows the way, some better and some worse, like a player with keys.
const drives = (page, { skill = 1, lane = 0 } = {}) => {
  const { race } = page, to = driver({ way: race.stage.way, lane, skill, forks: false })
  return () => { const { gas, steer, brake } = to(race.kart, TICK); page.pads = { gas: page.arcade.phase === 'count' && page.arcade.until - page.company.now() > 0.6 ? 0 : gas, steer, brake } }
}
const at = (net, page) => net.at(page).game.plays
const clean = (net, page) => assert.equal(net.at(page).fixed, 0, page.name + JSON.stringify([net.at(page).refused, net.at(page).off, net.judge.notes.slice(-5)]))
// What has to be the same on both sides once nothing is on its way any more.
const agree = (net, page, text = page.name) => {
  const { kart: k, racers, since } = at(net, page), { race } = page, own = race.kart, d = page.company.drive, [x, , z] = d.own === own ? d.true.at : [own.x, 0, own.z]
  assert.equal(since, race.since, text); assert.equal(k.falls, own.falls, text)
  assert.ok(hypot(k.x - x, k.z - z) < 3.5 + hypot(k.vx, k.vz) * 0.4, `${text}: ${hypot(k.x - x, k.z - z)} m apart`)
  assert.equal(racers.length, race.racers.length, text)
}
const until = (net, seconds, over, play) => { for (let n = 0; n < seconds && !over(); n++) net.run(1, play) }

for (const [name, late, keys] of [['80 ms', line(80, 10), [0, 5]], ['150 ms, uneven', line(150, 30), [2]], ['150 ms, uneven, one packet in twenty lost', line(150, 30, 0.05), [3]]]) test(`a race against the village goes the same way on both sides, ${name} away`, () => {
  for (const n of keys) {
    const m = MAPS[n], [net, a] = setup(late, 'Rex')
    a.arcade.play('race', m); net.run(1)
    const go = drives(a), p = net.at(a)
    until(net, 200, () => a.arcade.phase === 'done', go); net.run(1, go)
    const { game } = p
    assert.equal(game.phase, 'done', m.name); assert.equal(a.arcade.phase, 'done')
    clean(net, a); agree(net, a)
    assert.equal(a.arcade.result.time, game.time); assert.ok(game.time > m.par * 0.7 && game.time < m.par * 1.4, `${game.time} for ${m.par}`)
    assert.equal(a.arcade.result.place, 1 + game.plays.racers.filter(r => r.done && r.time < game.plays.over).length)
    a.arcade.leave(); net.run(1); clean(net, a); assert.ok(!p.game && !p.w.ride); assert.ok(hypot(a.walker.x - shop.at[0], a.walker.z - shop.at[2]) < 2, 'back at the shop')
  }
})
test('several at once: one start for all, bumps on both sides, and the referee says who won', () => {
  const [net, a, b, c, d] = setup(line(100, 20), 'Rex', 'Bobby', 'Zed', 'Far'), m = MAPS[0], all = [a, b, c]
  for (const p of all) { p.arcade.play('race', m, true); net.run(0.3) }
  net.run(1); assert.deepEqual(all.map(p => p.arcade.phase), ['wait', 'wait', 'wait'])
  b.arcade.start(); net.run(1)
  assert.deepEqual(all.map(p => p.arcade.phase), ['count', 'count', 'count'])
  assert.equal(new Set(all.map(p => p.arcade.until)).size, 1); assert.equal(new Set(all.map(p => p.arcade.round)).size, 1)
  assert.equal(new Set(all.map(p => round(at(net, p).kart.s * 10))).size, 3, 'each has its own place on the grid')
  for (const p of all) { assert.equal(round(at(net, p).kart.s * 10), round(p.race.kart.s * 10)); assert.equal(p.race.guests.size, 2, 'and sees the others') }
  net.clean(...all)
  // All on the same line, so they are in each other's way.
  const go = new Map(all.map((p, i) => [p, drives(p, { skill: [1, 0.97, 0.94][i], lane: 0 })])), play = p => go.get(p)?.()
  let bumps = 0
  const looks = p => { play(p); const { touched } = p.race; if (touched && touched !== p.was) { p.was = touched; bumps++ } }
  until(net, 200, () => all.every(p => p.arcade.phase === 'done'), looks); net.run(1, play)
  const done = all.map(p => net.at(p).game)
  assert.ok(done.every(g => g.phase === 'done'))
  const order = [...all].sort((p, q) => net.at(p).game.plays.over - net.at(q).game.plays.over)
  order.forEach((p, i) => { assert.equal(p.arcade.result.place, i + 1, p.name); assert.equal(p.arcade.result.time, net.at(p).game.time); agree(net, p) })
  const fixes = all.map(p => net.at(p).fixed), minutes = done[0].time / 60
  assert.ok(bumps > 0, 'they touched')
  assert.ok(fixes.every(n => n / minutes < 12), 'corrections ' + fixes)
  // Who only looks on hears it from the referee.
  assert.equal(d.arcade.others.get(a.net.id).phase, 'done'); assert.equal(d.arcade.others.get(a.net.id).time, done[0].time)
})
test('a page that cheats in a race gets nothing for it', () => {
  const [net, a, b] = setup(line(60, 0), 'Rex', 'Bobby'), m = MAPS[0], says = d => a.net.send('game', d), { race } = a, off = () => hypot(race.kart.x - at(net, a).kart.x, race.kart.z - at(net, a).kart.z)
  // Times that never were, and a race from the other end of the valley.
  says(['top', 'race', [[m.key, 30, 0]]]); says(['on', 'race', m.key, 4, 1, 1, 30, 1]); net.run(1)
  assert.equal(b.arcade.others.get(a.net.id), undefined); assert.equal(Object.keys(b.arcade.tops).length, 0)
  net.put([a, 40, 150]); a.arcade.play('race', m); net.run(1)
  assert.ok(!net.at(a).game); assert.equal(a.arcade.game, null, 'and its page knows')
  net.put([a, shop.at[0], shop.at[2] + 0.8, shop.at[1]])
  // Off before the signal: the kart at the referee stands, and so does this one again.
  a.arcade.play('race', m); net.run(1); const p = net.at(a), go = drives(a), start = p.game.plays.kart.s
  race.begins = 0; race.go(a.company.now() - 1); a.pads = { gas: 1 }; net.run(1, page => { if (page === a && race.phase === 'count') race.kart.held = false })
  assert.equal(p.game.plays.kart.s, start); assert.ok(p.fixed > 0); a.pads = {}; net.run(0.5)
  assert.ok(abs(race.kart.s - start) < 0.2, 'put back on the grid')
  until(net, 10, () => p.game.phase === 'play', go); net.run(4, go); net.clean(a)
  // Half a lap farther on, past what it did not drive.
  const s = p.game.plays.kart.s; race.kart.sit(race.kart.s + race.stage.way.long / 2); net.run(0.5, go)
  assert.ok(p.fixed > 0); assert.ok(p.game.plays.kart.s < s + 25); assert.ok(off() < 3)
  // Two laps more, says the page; the line is not where it is counted.
  race.kart.s += race.stage.way.long * 2.9; net.run(1, go)
  assert.ok(p.game.plays.kart.lap < 1); assert.equal(p.game.phase, 'play'); assert.notEqual(a.arcade.phase, 'done')
  // A stronger engine, a push without end.
  net.clean(a); const from = p.game.plays.kart.s; net.run(4, page => { go(page); if (page === a) { race.kart.pace = 2; race.kart.push = 5 } })
  assert.ok(p.fixed > 0); assert.ok(p.game.plays.kart.s - from < 4 * 24 * 1.32 + 1); assert.equal(p.game.plays.kart.pace, 1)
  net.run(1, go)
  // Its own game says it is over: the referee did not see that, and says how it stands.
  race.over = 12; net.run(5, go); assert.notEqual(a.arcade.phase, 'done'); assert.equal(p.game.phase, 'play')
  assert.equal(Object.keys(b.arcade.tops).length, 0)
  // Getting out, into another ride or being run over is not to be had here.
  for (const does of [ASK.leave, ASK.board, ASK.struck, 32767]) { net.judge.hear(p.id, new Uint8Array(pack(p.next, p.era, [0, 0, 0], [{ side: 1, forward: 1, yaw: 0, pitch: 0, does }], net.judge.clock()))); assert.equal(p.w.ride.car, p.game.plays.kart); assert.ok(!p.ride && !p.w.tumble); net.run(0.5, go) }
})
test('no clock and no flood of ticks makes a kart faster', () => {
  for (const wrong of [() => 0, k => k * TICK * 0.3, k => -1.4 + k % 7 * 0.2]) {
    const [net, a] = setup(line(60, 0), 'Rex'), { judge } = net
    a.arcade.play('race', MAPS[0]); net.run(5)
    const p = net.at(a), { plays: g } = p.game, start = net.now, base = judge.clock(), ran = g.ran
    net.pages.length = 0
    // Four times as many ticks as there is time for.
    for (let k = 0; k < 300; k += 3) { for (let n = 0; n < 4; n++) judge.hear(p.id, new Uint8Array(pack(p.expect, p.era, [0, 0, 0], Array(3).fill({ side: 0, forward: 1, yaw: 0, pitch: 0, does: 0 }), base + wrong(k)))); net.run(0.05) }
    const took = net.now - start, ticks = g.ran - ran
    assert.ok(ticks < took + 1.1, `${ticks} seconds driven in ${took}`); assert.ok(g.time >= g.ran, `${g.time} counted for ${g.ran}`)
  }
})
test('leaving in the middle: the others race on, and it can begin again', () => {
  const [net, a, b] = setup(line(80, 10), 'Rex', 'Bobby'), m = MAPS[0]
  for (const p of [a, b]) { p.arcade.play('race', m, true); net.run(0.3) }
  net.run(0.5); a.arcade.start(); net.run(1)
  const go = new Map([a, b].map((p, i) => [p, drives(p, { skill: 1 - i * 0.05 })])), play = p => go.get(p)()
  net.run(8, play); assert.ok(a.race.guests.size && b.race.guests.size)
  a.arcade.leave(); net.run(1, p => p === b && play(p))
  assert.ok(!net.at(a).game && !a.walker.ride); assert.equal(b.race.guests.size, 0, 'its kart is gone'); assert.equal(at(net, b).trails.size, 0)
  until(net, 120, () => b.arcade.phase === 'done', p => p === b && play(p)); net.run(1)
  clean(net, b); assert.equal(b.arcade.result.time, net.at(b).game.time); assert.equal(b.arcade.result.place, 0, 'nobody else was in it any more')
  // Once more, alone this time, and once more from the middle of that.
  net.put([a, shop.at[0], shop.at[2] + 0.8, shop.at[1]])
  a.arcade.play('race', MAPS[4]); net.run(8, p => p === a && (a.go ??= drives(a))()); clean(net, a)
  a.arcade.again(); net.run(1); clean(net, a); agree(net, a); assert.equal(net.at(a).game.phase, 'count'); assert.ok(at(net, a).kart.s < 0)
  a.net.line.close(); net.run(1); assert.equal(net.judge.players.size, 1 + (net.at(a) ? 1 : 0))
})
test('a line that drops: the race goes on where the referee had it, and both agree at the end', () => {
  const [net, a, b] = setup(line(80, 10), 'Rex', 'Bobby'), m = MAPS[0]
  for (const p of [a, b]) { p.arcade.play('race', m, true); net.run(0.3) }
  net.run(0.5); a.arcade.start(); net.run(1)
  const go = new Map([a, b].map((p, i) => [p, drives(p, { skill: 1 - i * 0.05 })])), play = p => go.get(p)()
  net.run(12, play)
  a.net.line.breaks(1006); net.run(6, play)
  const p = net.at(a)
  assert.ok(p?.game, 'it came back into its race'); assert.equal(a.arcade.phase, 'play'); agree(net, a); net.clean(a)
  assert.ok(b.race.guests.size === 1 && [...b.race.guests.values()][0].live, 'and the other one sees it again')
  until(net, 150, () => a.arcade.phase === 'done' && b.arcade.phase === 'done', play); net.run(1, play)
  assert.equal(a.arcade.result.time, net.at(a).game.time); assert.equal(b.arcade.result.time, net.at(b).game.time)
  assert.deepEqual([a, b].map(p => p.arcade.result.place).sort(), [1, 2]); clean(net, a); clean(net, b)
})
