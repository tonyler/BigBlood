import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines } from './lines.js'
import { QUIZ } from '../server/quiz.js'
import { QUESTIONS } from '../server/questions.js'
import { houseAt } from '../src/world/plan.js'

// Quiz Night in the Town Howl: the referee's side and the page's, with honest players and with others.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const setup = (...names) => {
  const net = new Lines(); clock = 1.8e12; net.turn = t => { clock = t * 1000 }
  const pages = names.map(n => net.page(n))
  for (const p of pages) {
    const { hall } = p.company
    hall.box = { hears() {}, keeps() {}, wakes() {}, speak() {}, speaking: () => false }
    p.got = []; const { quiz } = hall, { hears } = quiz; quiz.hears = m => { p.got.push(m); hears.call(quiz, m) }
    const { frame } = p; p.frame = dt => { frame(dt); hall.update() }
  }
  net.run(0.5)
  return [net, ...pages]
}
const hall = p => p.company.hall, quiz = p => hall(p).quiz, ask = (net, p, m) => net.judge.hear(p.net.id, JSON.stringify({ t: 'quiz', ...m }))
const chairs = p => p.company.spots.seats.filter(s => s.panel === undefined && houseAt(s.at[0], s.at[2], s.at[1])?.key === 'townhall')
const sits = (net, p, n) => { const c = chairs(p)[n], s = Math.sin(c.yaw), k = Math.cos(c.yaw); net.put([p, c.at[0] + s * 0.4, c.at[2] - k * 0.4, c.at[1]]); p.company.spots.sit(p.walker, c); net.run(1) }
const goes = (net, p) => { const [x, y, z] = hall(p).chairs[0].from; net.put([p, x, z, y]); hall(p).goes(); net.run(1) }
// Runs until it stands like that, at most so long.
const until = (net, is, most = 40) => { for (let t = 0; t < most && !is(); t += 0.1) net.run(0.1); assert.ok(is(), 'in time') }
const phase = (net, name, n) => until(net, () => net.judge.quiz.phase === name && (n === undefined || net.judge.quiz.n === n))
const right = net => net.judge.quiz.now.right, wrong = net => (right(net) + 1) % 4

test('the questions are short enough for the board, each with four different answers in letters the fonts have', () => {
  assert.ok(QUESTIONS.length >= 100)
  assert.equal(new Set(QUESTIONS.map(([q]) => q)).size, QUESTIONS.length)
  for (const [q, ...a] of QUESTIONS) { assert.ok(q.length <= 78 && a.length === 4 && new Set(a).size === 4 && a.every(t => t.length <= 24), q); assert.match(q + a.join(''), /^[\x20-\x7e]+$/) }
})
test('alone in the rows, with one key: ten questions, each answered from the seat, points for being right and quick, and then it is over', () => {
  const [net, a] = setup('Rex'); sits(net, a, 5)
  assert.equal(hall(a).does, 'start a quiz'); hall(a).key(); net.run(0.3)
  assert.equal(quiz(a).now.phase, 'wait'); assert.ok(quiz(a).on && quiz(a).leads); assert.equal(hall(a).does, '')
  let sum = 0
  for (let n = 1; n <= QUIZ.many; n++) {
    phase(net, 'ask', n); net.run(0.3)
    const { now } = quiz(a); assert.equal(now.n, n); assert.equal(now.a.length, 4); assert.ok(quiz(a).asks)
    if (n % 2) net.run(5)
    assert.ok(quiz(a).picks(n === 3 ? wrong(net) : right(net))); assert.ok(!quiz(a).picks(0), 'once'); net.run(0.3)
    assert.equal(net.judge.quiz.picks.size, 1)
    const at = net.now; phase(net, 'show', n); assert.ok(net.now - at < 2, 'nobody is waited for'); net.run(0.3)
    const { me, votes } = quiz(a).now; sum += me.gain
    if (n === 3) assert.equal(me.gain, 0); else assert.ok(n % 2 ? me.gain > 800 && me.gain < 900 : me.gain > 950 && me.gain <= 1000, `${n}: ${me.gain}`)
    assert.equal(me.all, sum); assert.equal(votes.reduce((x, y) => x + y), 1)
  }
  phase(net, 'end'); net.run(0.3); assert.deepEqual(quiz(a).now.top, [[a.net.id, sum]]); assert.equal(quiz(a).now.me.place, 1); assert.equal(hall(a).does, 'start a quiz')
  until(net, () => !quiz(a).on); assert.deepEqual(net.at(a).refused, {}); assert.equal(net.at(a).strikes, 0)
  assert.deepEqual(quiz(a).events.filter(e => e === 'right' || e === 'wrong' || e === 'end').map(e => e[0]).join(''), 'rrwrrrrrrre')
})
test('nobody is told what is right, or who chose what, before the time is up; outside nobody hears of it at all', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bo'); sits(net, a, 0); sits(net, b, 30); net.put([c, 0, 120])
  quiz(a).wants('start'); phase(net, 'ask', 1); net.run(0.3); quiz(b).picks(right(net)); net.run(0.5)
  for (const p of [a, b]) for (const m of p.got) { assert.ok(!('right' in m) && !('votes' in m) && !('top' in m) && !('me' in m)); assert.ok(!JSON.stringify(m).includes('"picks"')) }
  assert.equal(quiz(a).now.count, 1); assert.equal(quiz(a).now.mine, null); assert.equal(quiz(b).now.mine, right(net)); assert.equal(c.got.length, 0)
  phase(net, 'show'); net.run(0.3); assert.equal(quiz(a).now.right, right(net)); assert.equal(quiz(a).now.votes[right(net)], 1); assert.equal(quiz(a).now.me, undefined); assert.deepEqual(quiz(b).now.me.place, 1)
  // Who goes out hears once that it is over there, and who comes back how it stands.
  const { back } = a.walker.ride; a.company.spots.rise(a.walker); net.run(0.5); net.put([a, 0, 118]); net.run(0.6); assert.equal(quiz(a).now.phase, ''); const had = a.got.length; net.run(8); assert.equal(a.got.length, had)
  net.put([a, back[0], back[2], back[1]]); net.run(0.6); assert.ok(quiz(a).on); assert.ok(!quiz(a).asks, 'not from the aisle')
})
test('with a talk on, only its host starts, hurries and ends the quiz, and the paws go on', () => {
  const [net, a, b] = setup('Rex', 'Ada'); goes(net, a); sits(net, b, 3)
  assert.ok(hall(a).hosts && quiz(a).free && !quiz(b).free); assert.equal(hall(b).does, 'raise a paw')
  ask(net, b, { do: 'start' }); net.run(0.3); assert.equal(net.judge.quiz.phase, ''); assert.equal(net.at(b).refused['quiz: not now'], 1)
  quiz(a).wants('start'); net.run(0.3); assert.ok(quiz(a).leads && !quiz(b).leads); quiz(a).wants('next'); net.run(0.3); assert.equal(net.judge.quiz.phase, 'ask')
  assert.ok(!quiz(a).asks, 'the host asks'); ask(net, a, { do: 'pick', n: 1, a: 0 }); assert.equal(net.judge.quiz.picks.size, 0)
  hall(b).key(); net.run(0.3); assert.deepEqual(hall(a).now.hands, [b.net.id])
  quiz(b).picks(right(net)); phase(net, 'show'); ask(net, b, { do: 'next' }); ask(net, b, { do: 'end' }); net.run(0.3); assert.equal(net.judge.quiz.phase, 'show')
  net.run(1.6); quiz(a).wants('next'); net.run(0.3); assert.equal(net.judge.quiz.n, 2)
  quiz(a).wants('end'); net.run(0.3); assert.ok(!quiz(a).on && !quiz(b).on)
})
test('a dog who takes the free stage during a quiz has it from then on', () => {
  const [net, a, b] = setup('Rex', 'Ada'); sits(net, a, 1); quiz(a).wants('start'); net.run(0.3); goes(net, b)
  assert.ok(quiz(b).leads && !quiz(a).leads); quiz(b).wants('end'); net.run(0.3); assert.equal(net.judge.quiz.phase, '')
})
test('answers that are nonsense, late, twice, for another question or from the aisle count for nothing', () => {
  const [net, a, b] = setup('Rex', 'Ada'); sits(net, a, 2); const c = chairs(b)[9]; net.put([b, c.at[0] + 0.5, c.at[2], c.at[1]]); net.run(0.5)
  ask(net, a, { do: 'start' }); phase(net, 'ask', 1); const { strikes } = net.at(a), { picks } = net.judge.quiz
  for (const m of [{ do: 'pick' }, { do: 'pick', n: 1, a: 4 }, { do: 'pick', n: 1, a: -1 }, { do: 'pick', n: 1, a: 0.5 }, { do: 'pick', n: '1', a: 0 }, { do: 'constructor' }, {}]) ask(net, a, m)
  assert.equal(net.at(a).strikes, strikes + 7); net.run(3)
  ask(net, a, { do: 'pick', n: 2, a: 0 }); ask(net, a, { do: 'pick', n: 0, a: 0 }); ask(net, b, { do: 'pick', n: 1, a: 0 }); assert.equal(picks.size, 0)
  ask(net, a, { do: 'pick', n: 1, a: wrong(net) }); ask(net, a, { do: 'pick', n: 1, a: right(net) }); assert.equal(picks.get(a.net.id).a, wrong(net))
  phase(net, 'show'); ask(net, a, { do: 'pick', n: 1, a: right(net) }); net.run(0.3); assert.equal(quiz(a).now.me.all, 0)
  for (let i = 0; i < 60; i++) ask(net, a, { do: 'start' })
  assert.ok(net.at(a).refused['too many words'] > 40); assert.equal(net.judge.quiz.phase, 'show'); assert.ok(net.at(a), 'not sent away for that')
})
test('a line that breaks keeps the points, whoever leaves is gone from the list, and an empty hall ends it', () => {
  const [net, a, b] = setup('Rex', 'Ada'); sits(net, a, 4); sits(net, b, 8); quiz(a).wants('start'); phase(net, 'ask', 1); net.run(0.3)
  for (const p of [a, b]) quiz(p).picks(right(net)); phase(net, 'show'); net.run(0.3); assert.equal(quiz(a).now.top.length, 2)
  const { id } = b.net, { score } = net.judge.quiz, { all } = score.get(id)
  net.judge.leave(id, true); net.run(0.5); assert.equal(quiz(a).now.top.length, 1); assert.equal(score.get(id).all, all)
  net.judge.naps.clear(); phase(net, 'ask', 2); assert.ok(!score.has(id))
  a.company.spots.rise(a.walker); net.run(QUIZ.empty + 1); assert.equal(net.judge.quiz.phase, '')
})
test('no question comes twice before all have been asked, and the right answer is now here, now there', () => {
  const [net] = setup(), { quiz: q } = net.judge, all = Array.from({ length: QUESTIONS.length }, () => q.deals()), at = [0, 0, 0, 0]
  assert.equal(new Set(all.map(d => d.q)).size, QUESTIONS.length)
  for (const d of all) { at[d.right]++; assert.equal(d.a[d.right], QUESTIONS.find(([t]) => t === d.q)[1]) }
  assert.ok(at.every(n => n > QUESTIONS.length / 10), at.join())
})
