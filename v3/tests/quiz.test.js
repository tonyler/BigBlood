import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines } from './lines.js'
import { QUIZ } from '../server/quiz.js'
import { QUIZZES, lacks, missing, ready, tidy, whole } from '../src/game/quizzes.js'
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
// A quiz somebody wrote.
const mine = (n = 3, time = 10) => ({ title: 'About Rex', time, list: Array.from({ length: n }, (_, i) => ({ q: `Question ${i}?`, a: ['Yes', 'No', 'Perhaps'].slice(0, 2 + i % 2), right: i % 2 })) })
const four = (n, time = 20) => ({ title: 'Four each', time, list: Array.from({ length: n }, (_, i) => ({ q: `Which ${i}?`, a: ['Oak', 'Elm', 'Ash', 'Fir'], right: i % 4 })) })
const opens = (net, p, own = four(3)) => { quiz(p).opens(own); net.run(0.5) }
const starts = (net, p) => { quiz(p).goes(); net.run(0.3); assert.equal(net.judge.quiz.phase, 'ready') }
const right = net => net.judge.quiz.now.right, wrong = net => (right(net) + 1) % 4

test('a quiz waits for its host, then come ten questions, with points for being right and quick', () => {
  const [net, a, b] = setup('Rex', 'Ada'); sits(net, a, 5); sits(net, b, 6)
  let asked = 0; hall(a).chooses = () => asked++; assert.equal(hall(a).does, 'hold a talk or a quiz'); hall(a).key(); assert.equal(asked, 1)
  opens(net, a, four(10)); assert.equal(quiz(a).now.phase, 'open'); assert.ok(quiz(a).on && quiz(a).leads && !quiz(a).plays && quiz(b).plays); assert.equal(quiz(a).now.count, 1)
  net.run(60); assert.equal(quiz(a).now.phase, 'open', 'it never starts by itself'); assert.equal(hall(a).does, 'start the quiz'); hall(a).key(); net.run(0.3); assert.equal(quiz(a).now.phase, 'ready')
  let sum = 0
  for (let n = 1; n <= 10; n++) {
    phase(net, 'ask', n); net.run(0.3)
    const { now } = quiz(b); assert.equal(now.n, n); assert.equal(now.a.length, 4); assert.ok(quiz(b).asks)
    if (n % 2) net.run(5)
    assert.ok(quiz(b).picks(n === 3 ? wrong(net) : right(net))); assert.ok(!quiz(b).picks(0), 'once'); net.run(0.3)
    assert.equal(net.judge.quiz.picks.size, 1)
    const at = net.now; phase(net, 'show', n); assert.ok(net.now - at < 2, 'nobody is waited for'); net.run(0.3)
    const { me, votes } = quiz(b).now; sum += me.gain
    if (n === 3) assert.equal(me.gain, 0); else assert.ok(n % 2 ? me.gain > 800 && me.gain < 900 : me.gain > 950 && me.gain <= 1000, `${n}: ${me.gain}`)
    assert.equal(me.all, sum); assert.equal(votes.reduce((x, y) => x + y), 1)
  }
  phase(net, 'end'); net.run(0.3); assert.deepEqual(quiz(b).now.top, [[b.net.id, sum]]); assert.equal(quiz(b).now.me.place, 1); assert.ok(hall(a).may && !hall(b).free)
  until(net, () => !quiz(b).on, 60); assert.deepEqual(net.at(b).refused, {}); assert.equal(net.at(b).strikes, 0)
  assert.deepEqual(quiz(b).events.filter(e => e === 'right' || e === 'wrong' || e === 'end').map(e => e[0]).join(''), 'rrwrrrrrrre')
})
test('a player asks their own quiz from the stage and does not play; the others do, and the list of who is ahead is there all the time', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bo'); sits(net, a, 0); sits(net, b, 3)
  opens(net, a, mine()); hall(a).goes(); net.run(1)
  assert.ok(hall(a).panel && quiz(a).leads && !quiz(a).plays && hall(a).speaks, 'its host may speak'); assert.equal(net.at(a).fixed, 0); assert.equal(hall(b).now.host, null, 'a quiz is no talk')
  for (const p of [a, b]) { const { now } = quiz(p); assert.equal(now.title, 'About Rex'); assert.equal(now.of, 3); assert.equal(now.time, 10); assert.equal(now.maker, a.net.id); assert.deepEqual(now.top, [[b.net.id, 0]]) }
  sits(net, c, 20); assert.equal(quiz(b).now.top.length, 2); assert.equal(quiz(b).now.count, 2)
  // Only its host starts it and goes on, and nobody else comes up.
  for (const m of [{ do: 'start' }, { do: 'next' }, { do: 'end' }, { do: 'add', n: 3, q: 'Me?', a: ['a', 'b'], right: 0 }, { do: 'open' }]) ask(net, b, m)
  net.run(0.3); assert.equal(net.judge.quiz.phase, 'open'); assert.match(hall(b).bars(), /Rex has a quiz on/); hall(b).goes(); net.run(1); assert.ok(!hall(b).panel); sits(net, b, 3); net.run(1)
  starts(net, a); phase(net, 'ask', 1); net.run(0.3); assert.ok(quiz(b).asks && !quiz(a).asks)
  ask(net, a, { do: 'pick', n: 1, a: right(net) }); assert.equal(net.judge.quiz.picks.size, 0, 'who wrote it knows the answers')
  assert.equal(quiz(b).now.a.length, 2); assert.equal(quiz(b).now.top.length, 2)
  quiz(b).picks(right(net)); net.run(0.5); assert.deepEqual(quiz(c).now.top.map(([, n]) => n), [0, 0], 'nothing before the time is up')
  quiz(a).goes(); net.run(0.3); assert.equal(net.judge.quiz.phase, 'show'); assert.equal(quiz(c).now.top[0][0], b.net.id); assert.equal(quiz(c).now.me.place, 2)
  quiz(a).goes(); net.run(0.3); assert.equal(net.judge.quiz.n, 2); assert.ok(quiz(c).now.top[0][1] > 500, 'also while the next one is asked')
  ask(net, a, { do: 'next', n: 1 }); net.run(0.3); assert.equal(net.judge.quiz.phase, 'ask', 'a key pressed twice passes nothing over')
  phase(net, 'show', 2); phase(net, 'ask', 3); phase(net, 'end'); net.run(0.3); assert.equal(quiz(c).now.top[0][0], b.net.id)
  // Another one without leaving the stage.
  opens(net, a, mine(1)); assert.ok(hall(a).panel); assert.equal(quiz(b).now.phase, 'open'); assert.deepEqual(quiz(b).now.top.map(([, n]) => n), [0, 0])
  quiz(a).wants('end'); net.run(0.5); assert.ok(!quiz(a).on && !hall(a).panel && a.walker.ride === null, 'and down again'); assert.ok(hall(b).free)
})
test('a talk and a quiz never go together', () => {
  const [net, a, b] = setup('Rex', 'Ada'); goes(net, a); sits(net, b, 3); assert.ok(hall(a).hosts); assert.equal(hall(b).does, 'raise a paw')
  for (const p of [a, b]) opens(net, p); assert.equal(net.judge.quiz.phase, ''); assert.equal(net.at(b).refused['quiz: not now'], 1); assert.ok(!hall(a).free && !hall(b).free)
  hall(a).wants('end'); net.run(0.5); sits(net, a, 9); opens(net, b); assert.ok(quiz(a).on); assert.match(hall(a).bars(), /Ada has a quiz on/)
  // Its host goes on the stage and still is not the host of a talk.
  hall(b).goes(); net.run(1); assert.ok(hall(b).panel && quiz(b).leads && !quiz(b).plays); assert.equal(hall(a).now.host, null); starts(net, b); phase(net, 'ask', 1); net.run(0.3); assert.ok(quiz(a).picks(right(net))); net.run(0.3); assert.equal(net.judge.quiz.picks.size, 1)
})
test('nobody is told what is right, or who chose what, before the time is up; outside nobody hears of it at all', () => {
  const [net, a, b, c, d] = setup('Rex', 'Ada', 'Bo', 'Cleo'); sits(net, a, 0); sits(net, b, 30); sits(net, d, 12); net.put([c, 0, 120])
  opens(net, d); starts(net, d); phase(net, 'ask', 1); net.run(0.3); quiz(b).picks(right(net)); net.run(0.5)
  for (const p of [a, b, d]) for (const m of p.got) { assert.ok(!('right' in m) && !('votes' in m) && !('gain' in (m.me ?? {}))); assert.ok((m.top ?? []).every(([, n]) => n === 0)); assert.ok(!/"(picks|list)"/.test(JSON.stringify(m))) }
  assert.equal(quiz(a).now.count, 1); assert.equal(quiz(a).now.mine, null); assert.equal(quiz(b).now.mine, right(net)); assert.equal(c.got.length, 0)
  phase(net, 'show'); net.run(0.3); assert.equal(quiz(a).now.right, right(net)); assert.equal(quiz(a).now.votes[right(net)], 1); assert.equal(quiz(a).now.me.all, 0); assert.deepEqual(quiz(b).now.me.place, 1)
  // Who goes out hears once that it is over there, and who comes back how it stands.
  const { back } = a.walker.ride; a.company.spots.rise(a.walker); net.run(0.5); net.put([a, 0, 118]); net.run(0.6); assert.equal(quiz(a).now.phase, ''); const had = a.got.length; net.run(8); assert.equal(a.got.length, had)
  net.put([a, back[0], back[2], back[1]]); net.run(0.6); assert.ok(quiz(a).on); assert.ok(!quiz(a).asks, 'not from the aisle')
})
test('answers that are nonsense, late, twice, for another question or from the aisle count for nothing', () => {
  const [net, a, b, d] = setup('Rex', 'Ada', 'Cleo'); sits(net, a, 2); sits(net, d, 12); const c = chairs(b)[9]; net.put([b, c.at[0] + 0.5, c.at[2], c.at[1]]); net.run(0.5)
  opens(net, d); starts(net, d); phase(net, 'ask', 1); const { strikes } = net.at(a), { picks } = net.judge.quiz
  for (const m of [{ do: 'pick' }, { do: 'pick', n: 1, a: 4 }, { do: 'pick', n: 1, a: -1 }, { do: 'pick', n: 1, a: 0.5 }, { do: 'pick', n: '1', a: 0 }, { do: 'constructor' }, {}]) ask(net, a, m)
  assert.equal(net.at(a).strikes, strikes + 7); net.run(3)
  ask(net, a, { do: 'pick', n: 2, a: 0 }); ask(net, a, { do: 'pick', n: 0, a: 0 }); ask(net, b, { do: 'pick', n: 1, a: 0 }); assert.equal(picks.size, 0)
  ask(net, a, { do: 'pick', n: 1, a: wrong(net) }); ask(net, a, { do: 'pick', n: 1, a: right(net) }); assert.equal(picks.get(a.net.id).a, wrong(net))
  phase(net, 'show'); ask(net, a, { do: 'pick', n: 1, a: right(net) }); net.run(0.3); assert.equal(quiz(a).now.me.all, 0)
  for (let i = 0; i < 60; i++) ask(net, a, { do: 'start' })
  assert.ok(net.at(a).refused['too many words'] > 40); assert.equal(net.judge.quiz.phase, 'show'); assert.ok(net.at(a), 'not sent away for that')
})
test('a quiz brought along is believed in nothing: no nonsense in it, no start before all of it is there, and no flood', () => {
  const good = { do: 'open', title: 'Mine', time: 20, of: 2 }, one = { do: 'add', n: 0, q: 'Is it?', a: ['Yes', 'No'], right: 1 }
  for (const m of [{ do: 'open' }, { ...good, of: 0 }, { ...good, of: 31 }, { ...good, of: 1.5 }, { ...good, time: 1e9 }, { ...good, title: '' }, { ...good, title: ' \u200b ' }, { ...good, title: 7 }, { ...good, title: 'x'.repeat(4000) }]) { const [net, a] = setup('Rex'); sits(net, a, 1); ask(net, a, m); assert.ok(net.at(a).strikes > 0, JSON.stringify(m)); assert.equal(net.judge.quiz.phase, '') }
  for (const m of [{ q: '' }, { q: {} }, { a: ['Yes'] }, { a: 'Yes' }, { a: ['Yes', 'Yes'] }, { a: ['a', 'b', 'c', 'd', 'e'] }, { a: ['a', null] }, { a: ['a', ' '] }, { right: 2 }, { right: -1 }, { right: '0' }, { right: undefined }]) {
    const [net, a] = setup('Rex'); sits(net, a, 1); ask(net, a, good); ask(net, a, { ...one, ...m }); assert.ok(net.at(a).strikes > 0, JSON.stringify(m)); assert.equal(net.judge.quiz.list.length, 0)
  }
  const [net, a] = setup('Rex'); sits(net, a, 1); ask(net, a, good); ask(net, a, { do: 'start' }); ask(net, a, one); ask(net, a, one); ask(net, a, { do: 'start' }); net.run(0.3)
  assert.equal(net.judge.quiz.phase, 'open'); assert.equal(net.judge.quiz.list.length, 1); ask(net, a, { ...one, n: 1, q: ' Is\n\u202eit  <b>so</b>? ' }); ask(net, a, { ...one, n: 2 }); assert.equal(net.judge.quiz.list.length, 2)
  assert.equal(net.judge.quiz.list[1].q, 'Is it <b>so</b>?', 'on one line and nothing unseen; it is only ever shown as plain text'); ask(net, a, { do: 'start' }); assert.equal(net.judge.quiz.phase, 'ready')
  // The longest one there can be, in letters that take much room, goes through as well, twice in a row.
  const long = { title: '犬'.repeat(40), time: 60, list: Array.from({ length: QUIZZES.many }, () => ({ q: '犬'.repeat(100), a: ['猫', '犬', '馬', '牛'].map(t => t.repeat(40)), right: 3 })) }
  assert.ok(Buffer.byteLength(JSON.stringify({ t: 'quiz', do: 'add', n: 29, ...long.list[0] })) < 4096)
  const [more, b] = setup('Ada'); sits(more, b, 1); opens(more, b, long); assert.equal(more.judge.quiz.list.length, 30); ask(more, b, { do: 'end' }); opens(more, b, long); assert.equal(more.judge.quiz.list.length, 30); assert.deepEqual(more.at(b).refused, {})
  for (let i = 0; i < 300; i++) ask(more, b, one); assert.ok(more.at(b).refused['too many words'] > 200)
})
test('a line that breaks keeps the points, whoever leaves is gone from the list, and an empty hall ends it', () => {
  const [net, a, b, d] = setup('Rex', 'Ada', 'Cleo'); sits(net, a, 4); sits(net, b, 8); sits(net, d, 12); opens(net, d); starts(net, d); phase(net, 'ask', 1); net.run(0.3)
  for (const p of [a, b]) quiz(p).picks(right(net)); phase(net, 'show'); net.run(0.3); assert.equal(quiz(a).now.top.length, 2)
  const { id } = b.net, { score } = net.judge.quiz, { all } = score.get(id)
  net.judge.leave(id, true); net.run(0.5); assert.equal(quiz(a).now.top.length, 1); assert.equal(score.get(id).all, all)
  net.judge.naps.clear(); phase(net, 'ask', 2); assert.ok(!score.has(id))
  for (const p of [a, d]) { p.company.spots.rise(p.walker); net.put([p, 0, 118]) }
  net.run(QUIZ.empty + 1); assert.equal(net.judge.quiz.phase, '')
})
test('without its host a quiz that waits is called off, and one that runs goes to somebody who plays', () => {
  const [net, a, b] = setup('Rex', 'Ada'); sits(net, b, 8); sits(net, a, 4); opens(net, a, mine())
  net.judge.leave(a.net.id, false); net.run(QUIZ.away - 5); assert.equal(net.judge.quiz.phase, 'open'); net.run(6); assert.equal(net.judge.quiz.phase, ''); assert.ok(hall(b).free)
  const [two, c, d] = setup('Rex', 'Ada'); sits(two, c, 4); sits(two, d, 8); opens(two, c, mine(6)); starts(two, c); c.company.spots.rise(c.walker); two.put([c, 0, 118]); two.run(QUIZ.away + 1)
  assert.ok(quiz(d).leads && quiz(d).plays); quiz(d).wants('end'); two.run(0.5); assert.ok(!quiz(d).on)
  const [three, e] = setup('Rex'); sits(three, e, 4); opens(three, e); three.judge.quiz.until -= QUIZ.open - 2; three.run(3); assert.equal(three.judge.quiz.phase, '', 'nor does it wait for ever')
})
test('what is missing in a quiz is said in words, and empty answers are left out', () => {
  const one = { q: ' Who? ', a: ['', 'Rex', '', 'Ada '], right: 3 }
  assert.equal(missing(one), ''); assert.deepEqual(ready(one), { q: 'Who?', a: ['Rex', 'Ada'], right: 1 }); assert.deepEqual(whole(ready(one)), ready(one))
  for (const [m, says] of [[{ q: ' ' }, /no words/], [{ a: ['Rex', '', '', ''] }, /two answers/], [{ right: 0 }, /right answer/], [{ a: ['', 'Rex', '', 'Rex'] }, /twice/]]) assert.match(missing({ ...one, ...m }), says)
  assert.equal(lacks({ title: 'A', list: [one] }), ''); assert.match(lacks({ title: ' ', list: [one] }), /no name/); assert.match(lacks({ title: 'A', list: [one, { ...one, q: '' }] }), /^Question 2/)
  assert.equal(tidy('a\u0000\tb\u202e', 9), 'a b'); assert.equal(tidy('abcdef', 3), 'abc')
})
test('the right answer is now here, now there, wherever it was written', () => {
  const [net] = setup(), one = { q: 'Which?', a: ['Oak', 'Elm', 'Ash', 'Fir'], right: 0 }, at = [0, 0, 0, 0]
  for (let i = 0; i < 400; i++) { const d = net.judge.quiz.mixed(one); at[d.right]++; assert.equal(d.a[d.right], 'Oak'); assert.equal(new Set(d.a).size, 4) }
  assert.ok(at.every(n => n > 50), at.join())
})
