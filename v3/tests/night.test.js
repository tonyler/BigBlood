import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { NIGHT } from '../server/night.js'
import { NIGHTS, PLACES, lacks, mapOf, mended, plan, room } from '../src/game/nights.js'
import { picture } from '../src/games.js'

// A Cup Night: the referee's side and the page's, with honest players and with others.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
// Nobody here needs that long to look at a table.
Object.assign(NIGHT, { call: 3, table: 8, stand: 5, end: 9, away: 5 })
const setup = (...names) => {
  const net = new Lines(); clock = 1.8e12; net.turn = t => { clock = t * 1000 }
  const pages = names.map(n => Object.assign(net.page(n), { hz: 30 })); net.run(0.5)
  return [net, ...pages]
}
const night = p => p.company.night, ask = (net, p, m) => net.judge.hear(p.net.id, JSON.stringify({ t: 'night', ...m }))
const into = (net, ...pages) => { net.put(...pages.map((p, i) => [p, -36.9, 103.4 + (i - 1) * 1.2, 1.05])); net.run(0.3) }
const PLAN = { title: 'Friday Cup', games: [['parkour', 'sugar'], ['paint', PLACES.paint[0].key]], points: 'all', double: true, soon: 0 }
const until = (net, is, most = 60, play) => { for (let t = 0; t < most && !is(); t += 0.1) net.run(0.1, play); assert.ok(is(), 'in time') }
const phase = (net, name, n, most) => until(net, () => net.judge.night.phase === name && (n === undefined || net.judge.night.n === n), most)
const open = (net, host, others, more = {}) => {
  into(net, host); night(host).opens({ ...PLAN, ...more }); net.run(0.5)
  for (const p of others) { assert.ok(night(p).invites, p.name); night(p).key() }
  net.run(0.5); assert.equal(net.judge.night.all.size, others.length + 1)
}
// As if the referee had seen it there: done after so many seconds, or a hit.
const made = (net, p, seconds) => { const o = net.at(p); o.game.plays.over = seconds; net.judge.games.ends(o, net.judge.clock()) }
const sum = (net, p) => net.judge.night.all.get(p.net.id)?.all
const inHall = (net, p) => net.judge.stage.inside(net.at(p))

test('a plan is believed only as far as it is one', () => {
  assert.deepEqual(plan(PLAN), PLAN)
  for (const bad of [null, {}, { ...PLAN, title: ' ' }, { ...PLAN, title: 3 }, { ...PLAN, games: 'parkour' }, { ...PLAN, games: [['parkour', 'nowhere']] }, { ...PLAN, games: [['__proto__', 'x']] }, { ...PLAN, games: [['constructor', 'name']] }, { ...PLAN, games: [null] }, { ...PLAN, games: Array(NIGHTS.many + 1).fill(PLAN.games[0]) }, { ...PLAN, points: 'toString' }, { ...PLAN, points: ['all'] }, { ...PLAN, soon: 7 }, { ...PLAN, soon: '5' }]) assert.equal(plan(bad), null, JSON.stringify(bad))
  assert.deepEqual(mended({ title: 'x', games: [['parkour', 'gone'], PLAN.games[0], 3], points: 'no', soon: -1 }), { title: 'x', games: [PLAN.games[0]], points: 'all', double: false, soon: 0 })
  assert.deepEqual(mended(null).games, []); assert.ok(lacks(mended(null))); assert.ok(lacks({ ...PLAN, games: [] })); assert.equal(lacks(PLAN), '')
  for (const [kind, maps] of Object.entries(PLACES)) for (const m of maps) { assert.equal(mapOf(kind, m.key), m); assert.ok(room(kind, m) >= 2); assert.ok(picture) }
})
test('a whole night: invited, played, counted, and up on the stage', () => {
  const [net, a, b, c, d] = setup('Ana', 'Bo', 'Cleo', 'Dog')
  open(net, a, [b, c])
  assert.ok(night(d).invites && !night(d).in && night(b).in && !night(b).leads && night(a).leads)
  night(a).key(); net.run(0.5); assert.equal(night(c).now.phase, 'call'); assert.equal(night(c).game.name, PLACES.parkour.find(m => m.key === 'sugar').name)
  phase(net, 'play', 1); net.run(0.5)
  for (const p of [a, b, c]) { const { game } = net.at(p); assert.ok(game?.night, p.name); assert.equal(game.kind, 'parkour'); assert.ok(p.arcade.night && p.arcade.together); assert.equal(p.arcade.kind, 'parkour') }
  assert.ok(!net.at(d).game)
  assert.equal(new Set([a, b, c].map(p => net.at(p).game.until)).size, 1, 'all at once')
  assert.equal(a.arcade.mates(true).length, 2)
  until(net, () => a.arcade.phase === 'play'); net.run(6)
  for (const p of [a, b, c]) assert.equal(net.at(p).fixed, 0, p.name + JSON.stringify(net.at(p).refused))
  made(net, b, 30); net.run(0.5); made(net, a, 31); net.run(0.5)
  assert.ok(net.judge.night.until - net.judge.clock() <= NIGHT.slow, 'the last one is not waited for for ever')
  assert.equal(night(c).now.left, 1)
  phase(net, 'table', 1); net.run(0.5)
  assert.deepEqual([b, a, c].map(p => sum(net, p)), [10, 8, 0], 'who only stood there gets nothing')
  assert.deepEqual(night(c).now.top.map(r => [r[1], r[2], r[4]]), [['Bo', 10, 1], ['Ana', 8, 2], ['Cleo', 0, 3]])
  for (const p of [a, b, c]) { assert.ok(inHall(net, p), p.name); assert.ok(!p.arcade.kind && !p.arcade.night); assert.ok(Math.hypot(p.walker.x - net.at(p).place.x, p.walker.z - net.at(p).place.z) < 0.2) }
  // It goes on by itself.
  phase(net, 'call', 2, 40); phase(net, 'play', 2); net.run(0.5); assert.equal(b.arcade.kind, 'paint')
  const { game } = net.at(a); assert.ok(game.night)
  until(net, () => a.arcade.phase === 'play'); net.run(6)
  night(a).wants('settle'); net.run(0.5); assert.equal(net.judge.night.phase, 'table'); assert.equal(sum(net, b), 10, 'nobody hit anybody')
  night(a).key(); net.run(0.6); assert.equal(night(c).now.phase, 'end')
  assert.ok(night(b).now.up && night(a).now.up && !night(c).now.up)
  assert.ok(net.at(b).place.foot > 1.5 && net.at(a).place.foot > 1.5, 'up there')
  net.run(NIGHT.stand + 1)
  assert.ok(net.at(b).place.foot < 1.2 && inHall(net, b), 'and down again'); assert.ok(!night(b).now.up)
  net.run(NIGHT.end - NIGHT.stand + 1); assert.ok(!net.judge.night.on && !night(d).on)
})
test('equal is equal, the last game counts twice, and the points are as the host wanted', () => {
  const [net, a, b, c] = setup('Ana', 'Bo', 'Cleo')
  open(net, a, [b, c], { games: [['parkour', 'sugar'], ['parkour', 'sugar']], points: 'podium' })
  for (const [n, times] of [[1, [20, 20, 25]], [2, [22, 21, 20]]]) {
    night(a).key(); phase(net, 'play', n); net.run(0.5); until(net, () => b.arcade.phase === 'play'); net.run(0.3)
    ;[a, b, c].forEach((p, i) => made(net, p, times[i])); phase(net, 'table', n, 8); net.run(0.5)
    assert.deepEqual([a, b, c].map(p => sum(net, p)), n === 1 ? [5, 5, 1] : [7, 11, 11])
  }
  assert.deepEqual(net.judge.night.ranks().map(o => o.place), [1, 1, 3])
  night(a).key(); net.run(0.5); assert.equal(net.judge.night.back.size, 3)
})
test('too many for one round are in several, and others on the same map are not in it', () => {
  const names = [...'ABCDEFGHIJ'], [net, ...all] = setup(...names, 'Out'), out = all.pop(), map = PLACES.dodge[0]
  const hall = valley.town.uses.find(u => u.does === 'dodge'); net.put([out, hall.at[0], hall.at[2] + 0.8, hall.at[1]]); net.run(0.2)
  out.arcade.play('dodge', map, true); net.run(0.5); assert.ok(net.at(out).game)
  open(net, all[0], all.slice(1), { games: [['dodge', map.key]] })
  night(all[0]).key(); phase(net, 'play', 1); net.run(0.5)
  const sizes = new Map(); for (const p of all) { const { night: k } = net.at(p).game; sizes.set(k, (sizes.get(k) ?? 0) + 1) }
  assert.deepEqual([...sizes.values()], [5, 5])
  for (const p of all) { assert.equal(p.arcade.mates(true).length, 4, p.name); assert.ok(!p.arcade.mates(true).some(o => o.id === out.net.id)) }
  assert.equal(net.at(out).game.night, 0); assert.equal(out.arcade.mates(true).length, 0, 'for the one outside nobody is there')
  net.run(6); for (const p of all) assert.equal(net.at(p).fixed, 0, p.name + JSON.stringify(net.at(p).refused))
})
test('leaving a game costs that game only, and a lost line finds back', () => {
  const [net, a, b, c] = setup('Ana', 'Bo', 'Cleo')
  open(net, a, [b, c], { games: [['parkour', 'sugar'], ['sled', PLACES.sled[0].key]] })
  night(a).key(); phase(net, 'play', 1); net.run(6)
  // What is played is not up to one of them.
  const { game } = net.at(b); b.net.raw(JSON.stringify({ t: 'game', do: 'again', q: 9999, e: net.at(b).era })); net.run(0.4); assert.equal(net.at(b).game, game); assert.ok(net.at(b).refused['again: a night'])
  b.arcade.leave(); net.run(1); assert.ok(!net.at(b).game && inHall(net, b)); assert.ok(night(b).in)
  const { id } = c.net; net.lines.get(id).breaks(); net.run(0.5); mock.timers.tick(1100); net.run(2); assert.equal(c.net.id, id); assert.ok(net.judge.night.all.has(id)); assert.ok(net.at(c)?.game?.night, 'back in it')
  made(net, a, 20); made(net, c, 21); phase(net, 'table', 1, 8); net.run(0.3)
  assert.deepEqual([a, b, c].map(p => sum(net, p)), [10, 0, 8])
  night(a).key(); phase(net, 'play', 2); net.run(0.5); for (const p of [a, b, c]) assert.equal(p.arcade.kind, 'sled', p.name)
  // Once it was put right, for what it wanted above.
  net.run(8); assert.deepEqual([a, b].map(p => net.at(p).fixed), [0, 1], JSON.stringify(net.at(b).refused))
  // Out of the night altogether, in the middle of a game.
  night(b).wants('quit'); net.run(0.6); assert.ok(!night(b).in && !net.at(b).game && !b.arcade.kind)
})
test('the host leads, can pass it on, and is not waited for for ever', () => {
  const [net, a, b, c] = setup('Ana', 'Bo', 'Cleo')
  open(net, a, [b, c])
  for (const m of [{ do: 'next' }, { do: 'plan', ...PLAN, title: 'Mine' }, { do: 'off', id: a.net.id }, { do: 'host', id: b.net.id }, { do: 'end' }, { do: 'settle' }]) ask(net, b, m)
  net.run(0.3); const { night: k } = net.judge; assert.deepEqual([k.phase, k.title, k.by, k.all.size], ['open', 'Friday Cup', a.net.id, 3])
  night(a).plans({ ...PLAN, title: 'New', games: [...PLAN.games, ['mail', PLACES.mail[0].key]] }); net.run(0.5); assert.deepEqual([night(c).now.title, night(c).now.games.length], ['New', 3])
  night(a).key(); phase(net, 'play', 1); net.run(0.3)
  night(a).plans({ ...PLAN, games: [['mail', PLACES.mail[0].key], ['parkour', 'sugar']], points: 'winner' }); net.run(0.5)
  assert.deepEqual([k.games, k.points], [[PLAN.games[0], ['parkour', 'sugar']], 'all'], 'what is played stays')
  night(a).wants('host', { id: b.net.id }); net.run(0.5); assert.ok(night(b).leads && !night(a).leads && night(b).now.all.length === 3)
  net.run(6); night(b).wants('settle'); net.run(0.5); assert.equal(k.phase, 'table')
  night(b).wants('wait'); net.run(NIGHT.table + 3); assert.equal(k.phase, 'table', 'held')
  night(b).wants('off', { id: c.net.id }); net.run(0.5); assert.ok(!night(c).in && night(c).invites)
  b.net.close?.(); net.judge.leave(b.net.id, false); net.pages = net.pages.filter(p => p !== b); net.run(NIGHT.away + 2); assert.ok(night(a).leads)
  night(a).wants('end'); net.run(0.5); assert.ok(['end', ''].includes(k.phase))
})
test('only from the hall, one at a time, never beside a quiz, and never with nobody', () => {
  const [net, a, b] = setup('Ana', 'Bo'), { night: k } = net.judge
  night(a).opens(PLAN); net.run(0.4); assert.ok(!k.on, 'from outside')
  into(net, a, b); ask(net, a, { do: 'open', ...PLAN, games: [] }); net.run(0.3); assert.ok(!k.on)
  night(a).opens(PLAN); net.run(0.4); night(b).opens({ ...PLAN, title: 'Other' }); net.run(0.4); assert.equal(k.title, 'Friday Cup')
  assert.equal(night(a).step, ''); ask(net, a, { do: 'next', n: 0 }); net.run(0.3); assert.equal(k.phase, 'open', 'alone there is no cup')
  net.judge.quiz.open = null; ask(net, b, { do: 'next' }); assert.ok(net.judge.hear(b.net.id, JSON.stringify({ t: 'night', do: 'join' })))
  for (const m of [{ do: 'toString' }, { do: 'off', id: 5 }, { do: 'next', n: 'x' }, {}]) ask(net, b, m)
  assert.ok(net.at(b).strikes >= 4); net.run(0.5)
  night(a).wants('quit'); net.run(0.5); assert.ok(night(b).leads); night(b).wants('quit'); net.run(0.5); assert.ok(!k.on && !night(a).on)
})
test('a full valley hears little of it, and in few bytes', () => {
  const [net, a, ...rest] = setup('Ana', ...Array.from({ length: 11 }, (_, i) => 'Dog ' + i))
  open(net, a, rest, { games: Array(NIGHTS.many).fill(PLAN.games[0]) })
  let n = 0, most = 0; const { tell } = net.judge; net.judge.tell = (id, m) => { if (m.t === 'night') { n++; most = Math.max(most, JSON.stringify(m).length) } return tell.call(net.judge, id, m) }
  net.run(10); assert.equal(n, 0, 'nothing new, nothing said'); night(a).key(); phase(net, 'play', 1); net.run(20)
  assert.ok(most < 2200, `${most} bytes`); assert.ok(n < 12 * 5, `${n} words`)
})
