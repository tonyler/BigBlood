import test from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { HIDE, NAMES, SHAPES, home, nooks, within } from '../src/game/hideaway.js'
import { HELD } from '../src/game/items.js'

// Hide & Sniff: the referee's side and the page's.
const { blocks } = valley.walls, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// Chance that comes out the same every time.
const dice = (seed = 7) => () => (seed = seed * 16807 % 2147483647) / 2147483647
const setup = (...names) => {
  const net = new Lines(), pages = names.map(n => net.page(n))
  net.judge.hide.some = dice()
  net.run(0.5); net.put(...pages.map((p, i) => [p, 26 + i * 1.2, 82]))
  return [net, ...pages]
}
const sniff = p => p.company.sniff, game = net => net.judge.hide
const wants = (net, p, deed, n) => { net.judge.hear(p.net.id, JSON.stringify({ t: 'hide', do: deed, n })); net.run(0.3) }
// Everybody is in, and the hiding begins.
const hiding = (net, ...pages) => { for (const p of pages) { sniff(p).key(); if (!sniff(p).in) sniff(p).asks(); net.run(0.4) } wants(net, pages[0], 'go'); net.run(HIDE.soon + 0.2) }
const seeking = (net, ...pages) => { hiding(net, ...pages); net.run(HIDE.hide) }
const sides = (...pages) => [pages.find(p => sniff(p).row[2]), pages.find(p => !sniff(p).row[2])]
const thing = (net, p) => game(net).things.get(game(net).of(net.at(p)).n)
// Onto its toes before a thing, looking at it.
const before = (net, p, t) => { net.put([p, t.x, t.z + 0.9, t.y]); p.walker.yaw = 0 }

test('there is room for all things in the village, each on a floor, at a wall or in the open, and none in another', () => {
  const all = nooks(blocks, HIDE.thick + HIDE.few, dice(3))
  assert.equal(all.length, HIDE.thick + HIDE.few)
  for (const [x, y, z, yaw] of all) {
    assert.ok(within({ x, z, foot: y }) && Number.isFinite(yaw), `${x} ${y} ${z}`)
    assert.ok(!blocks.near(x, z).some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3] && b[4] < y + 0.4 && b[5] > y + 0.3 && !b[6] && !b[7]), `in a wall at ${x} ${z}`)
  }
  all.forEach((a, i) => { for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) >= 2.4) })
  for (const k of SHAPES) assert.ok(NAMES[k])
})
test('one dog opens a round, all in the village are asked, and half of them hide while the others wait in the inn', () => {
  const [net, a, b, c, d] = setup('Rex', 'Ada', 'Bo', 'Cy')
  assert.equal(sniff(a).phase, ''); sniff(a).asks(); net.run(0.4)
  assert.ok(sniff(a).in); assert.ok(sniff(b).invites); assert.deepEqual(sniff(b).does, [['paw', 'play Hide & Sniff']]); assert.match(sniff(b).line(), /^Hide & Sniff in \d+ · 1 dog$/)
  hiding(net, a, b, c, d)
  const all = [a, b, c, d], hides = all.filter(p => sniff(p).hides), sniffs = all.filter(p => sniff(p).blind)
  assert.equal(hides.length, 2); assert.equal(sniffs.length, 2)
  for (const p of sniffs) { assert.ok(home(net.at(p).place)); assert.ok(home(p.walker)); assert.equal(sniff(p).things.size, 0, 'nothing is told to whoever may not look'); assert.equal(sniff(p).now.me, null) }
  for (const p of hides) { assert.ok(sniff(p).own); assert.equal(sniff(p).own.kind, sniff(p).kind); assert.ok(sniff(p).things.size > 8); assert.match(sniff(p).line(), /You are a/) }
  // Nobody leaves the inn before it is time.
  net.run(6, p => { p.ahead = sniffs.includes(p) ? 1 : 0 })
  for (const p of sniffs) assert.ok(home(net.at(p).place) && home(p.walker))
})
test('whoever hides is a thing like all others: no picture, no voice, no number is told of it', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bo')
  for (const p of [a, b, c]) { p.words = []; const { heard } = p.company; p.company.heard = function (kind, id, data) { p.words.push([kind, id, net.now]); return heard.call(this, kind, id, data) } }
  seeking(net, a, b, c)
  const [h, s] = sides(a, b, c), begun = net.now
  before(net, s, thing(net, h)); net.run(3, p => { p.ahead = p === h ? 0.4 : 0 })
  assert.deepEqual(s.words.filter(([kind, id, t]) => kind === 'go' && id === h.net.id && t > begun), [], 'no picture')
  assert.equal(s.company.get(h.net.id).here, false)
  assert.equal(sniff(s).now.me, null)
  const t = sniff(s).things.get(game(net).of(net.at(h)).n)
  assert.ok(t && far(t, h.walker) < 1.2, 'but the thing walks'); assert.ok(t.pace > 0.3 && t.tip !== 0)
  assert.ok(!Object.keys(t).some(k => ['of', 'who', 'id'].includes(k)))
  // On the other page there is nobody to stand on or to hold on to, so there is nobody here either.
  net.put([h, h.walker.x, h.walker.z]); net.run(1, p => { p.ahead = 0 })
  const hid = net.at(h), look = net.at(s); Object.assign(look.w, { x: hid.w.x + 0.5, z: hid.w.z, foot: hid.w.foot }); net.judge.around(look)
  assert.ok(hid.w.grounded); assert.ok(!look.w.mates.length); assert.equal(net.judge.others(look, 3), false)
  assert.equal(net.judge.hide.veils(net.at(h)), true); assert.equal(net.judge.hide.veils(net.at(s)), false)
})
test('a thing changes its shape while the others wait, later it only turns, and it has no paws', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  assert.ok(a.hold(0) && b.hold(1)); net.run(0.1)
  for (const [p, i] of [[a, 0], [b, 1]]) { const o = net.judge.item(i); Object.assign(o, { by: p.net.id, state: HELD, k: 'away' }); net.judge.changed.set(i, o) }
  hiding(net, a, b)
  const [h] = sides(a, b), was = sniff(h).kind
  assert.equal(h.hand.held, null, 'what it held lies on the ground')
  assert.ok(sniff(h).uses()); net.run(0.4); assert.notEqual(sniff(h).kind, was); assert.equal(sniff(h).own.kind, sniff(h).kind)
  net.run(HIDE.hide)
  const now = sniff(h).kind, { yaw } = thing(net, h)
  assert.ok(sniff(h).uses()); net.run(0.4); assert.equal(sniff(h).kind, now); assert.ok(Math.abs(thing(net, h).yaw - yaw - Math.PI / 4) < 1e-6)
  const i = h === a ? 0 : 1, { x, foot, z } = net.at(h).place
  net.judge.hear(h.net.id, JSON.stringify({ t: 'say', k: 'thing', d: { i, k: 'away', p: [x, foot, z], v: [0, 0, 0], s: [0, 0], b: 0, h: 0 } })); net.run(0.2)
  assert.notEqual(net.judge.item(i).by, h.net.id)
})
test('a right sniff finds the dog, which sniffs along; a wrong one costs the nose some time and the thing is gone', () => {
  const [net, a, b, c, d] = setup('Rex', 'Ada', 'Bo', 'Cy')
  seeking(net, a, b, c, d)
  const all = [a, b, c, d], s = all.find(p => sniff(p).sniffs), h = all.find(p => sniff(p).hides)
  const [n, dull] = [...game(net).things].find(([, t]) => !t.of && t.y < 2)
  before(net, s, dull)
  const near = sniff(s).near(); assert.ok(near); assert.deepEqual(sniff(s).does, [['interact', 'sniff']])
  wants(net, s, 'sniff', n)
  assert.ok(!game(net).things.has(n)); assert.ok(!sniff(s).things.has(n)); assert.equal(sniff(s).near(), null, 'the nose tickles')
  assert.equal(sniff(s).events.filter(([k]) => k === 'wrong').length, 1)
  const m = game(net).of(net.at(h)); before(net, s, thing(net, h)); wants(net, s, 'sniff', m.n)
  assert.ok(!m.found, 'not so soon'); net.run(HIDE.numb)
  wants(net, s, 'sniff', m.n)
  assert.ok(m.found); assert.equal(game(net).of(net.at(s)).finds, 1)
  for (const p of all) { const [, e] = sniff(p).events.find(([k]) => k === 'found'); assert.equal(e.who, p === h ? 'You' : h.name); assert.equal(e.mine, p === s); assert.equal(e.me, p === h) }
  net.run(0.5)
  assert.equal(s.company.get(h.net.id).here, true, 'and is a dog again'); assert.ok(sniff(h).sniffs)
})
test('nobody sniffs from afar, before it is time, or while it hides; and nonsense is nonsense', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  hiding(net, a, b)
  const [h, s] = sides(a, b), { n } = game(net).of(net.at(h)), dull = [...game(net).things].find(([, t]) => !t.of)[0]
  wants(net, s, 'sniff', n); assert.ok(game(net).things.has(n))
  net.run(HIDE.hide)
  net.put([s, 0, 120], [h, 26, 84]); wants(net, s, 'sniff', n); assert.ok(game(net).things.has(n), 'too far')
  net.put([h, game(net).things.get(dull).x, game(net).things.get(dull).z + 0.8]); wants(net, h, 'sniff', dull); assert.ok(game(net).things.has(dull))
  const { strikes } = net.at(s)
  for (const m of [{ do: 'fly' }, { do: 'sniff', n: 'x' }, { do: 'sniff', n: 1.5 }, {}]) net.judge.hear(s.net.id, JSON.stringify({ t: 'hide', ...m }))
  assert.equal(net.at(s).strikes, strikes + 4)
})
test('hiders sneeze now and then, and whoever is near hears which thing it was', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  seeking(net, a, b)
  const [h, s] = sides(a, b); before(net, s, thing(net, h)); net.run(HIDE.sneeze[0] + HIDE.sneeze[1] + 1)
  assert.ok(sniff(s).events.some(([k, t]) => k === 'sneeze' && t.n === game(net).of(net.at(h)).n))
})
test('after the first round the sides change, after the second it is over and every dog is seen again', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  seeking(net, a, b)
  const [h, s] = sides(a, b)
  net.run(HIDE.seek + 0.3)
  assert.equal(sniff(a).phase, 'show'); assert.ok(sniff(h).row[4] >= HIDE.points.held + 9); assert.ok(s.company.get(h.net.id).here)
  net.run(HIDE.show); assert.ok(sniff(s).hides && sniff(h).blind); assert.equal(sniff(a).now.round, 2)
  net.run(HIDE.hide + HIDE.seek + HIDE.show + 1)
  for (const p of [a, b]) { assert.equal(sniff(p).phase, ''); assert.equal(sniff(p).things.size, 0); assert.ok(p.company.friends[0].here) }
  // And again, whoever likes.
  sniff(b).asks(); net.run(0.4); assert.equal(sniff(a).phase, 'wait')
})
test('everybody found ends the round early, and dogs of the village hide when there are too few others', () => {
  const [net, a] = setup('Rex')
  seeking(net, a)
  assert.ok(sniff(a).sniffs); assert.equal(sniff(a).hidden, HIDE.few)
  for (const m of [...game(net).all].filter(m => !m.p)) { const { n } = m; before(net, a, game(net).things.get(n)); wants(net, a, 'sniff', n); assert.ok(m.found, m.name) }
  assert.equal(sniff(a).phase, 'show'); assert.equal(sniff(a).row[5], HIDE.few); assert.equal(sniff(a).now.rounds, 1)
  assert.ok(sniff(a).events.filter(([k]) => k === 'found').every(([, e]) => e.who.length > 3))
})
test('whoever strays from the village is a dog again, and whoever drives off or loses the line is out', () => {
  const [net, a, b, c, d] = setup('Rex', 'Ada', 'Bo', 'Cy')
  seeking(net, a, b, c, d)
  const [h] = sides(a, b, c, d), other = [a, b, c, d].find(p => p !== h && sniff(p).hides), s = [a, b, c, d].find(p => sniff(p).sniffs)
  net.put([h, -200, 60]); net.run(HIDE.stray + 0.5)
  assert.ok(game(net).of(net.at(h)).found)
  other.net.leave(); net.run(1); assert.equal(game(net).dogs.length, 3)
  for (const m of [...game(net).all].filter(m => !m.p && !m.found)) { before(net, s, game(net).things.get(m.n)); wants(net, s, 'sniff', m.n) }
  assert.equal(sniff(s).phase, 'show', 'nobody is left to find')
  wants(net, s, 'leave'); wants(net, h, 'leave'); assert.equal(sniff(s).in, false)
  const last = game(net).dogs[0].p; net.judge.hear(last.id, JSON.stringify({ t: 'hide', do: 'leave' })); net.run(0.3)
  assert.equal(sniff(s).phase, ''); assert.equal(sniff(s).things.size, 0)
})
test('whoever comes late sniffs along, and a new page is told how it stands', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  seeking(net, a, b)
  const c = net.page('Bo'); net.run(1); net.put([c, 26, 84])
  assert.equal(sniff(c).phase, 'seek'); assert.ok(sniff(c).things.size > 10, 'and sees what stands around')
  const [h] = sides(a, b); assert.equal(c.company.get(h.net.id).here, false)
  sniff(c).asks(); net.run(0.4); assert.ok(sniff(c).sniffs)
})
