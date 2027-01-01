import test from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { BAKER, JOBS, MEET, PIE, STANDS, TRAITS, asked, chores, marks, needs, seat } from '../src/game/bakery.js'
import { floor, within } from '../src/game/hideaway.js'

// Who Ate the Pie?: the referee's side and the page's.
const { blocks } = valley.walls, { folk } = valley.town, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const dice = (seed = 7) => () => (seed = seed * 16807 % 2147483647) / 2147483647
const setup = (...names) => {
  const net = new Lines(), pages = names.map(n => net.page(n))
  net.judge.pie.some = dice()
  net.run(0.5); net.put(...pages.map((p, i) => [p, 40 + i * 1.2, 82]))
  for (const p of pages) { p.told = []; const { hears, crumb } = p.company.pie; p.company.pie.hears = function (m) { p.told.push(structuredClone(m)); return hears.call(this, m) }; p.company.pie.crumb = function (m) { p.told.push(structuredClone(m)); return crumb.call(this, m) } }
  return [net, ...pages]
}
const pie = p => p.company.pie, game = net => net.judge.pie, me = (net, p) => game(net).of(net.at(p))
const wants = (net, p, deed, n, wait = 0.3) => { net.judge.hear(p.net.id, JSON.stringify({ t: 'pie', do: deed, n })); net.run(wait) }
const begins = (net, ...pages) => { for (const p of pages) { p.company.pie.asks(); net.run(0.4) } wants(net, pages[0], 'go'); net.run(PIE.soon + 0.3) }
const thief = (net, ...pages) => pages.find(p => me(net, p)?.guilty), honest = (net, ...pages) => pages.filter(p => !me(net, p)?.guilty)
const goes = (net, p, [x, z]) => net.put([p, x, z, floor(blocks, x, z)])
const eats = (net, p, n) => { const at = STANDS[game(net).pies[n].s][0]; const w = me(net, p).hungry - net.judge.clock(); if (w > 0) skips(net, w + 0.1); goes(net, p, at); wants(net, p, 'eat', n, PIE.eat + 0.4) }
const works = (net, p) => { const j = me(net, p).jobs.find(j => !j.done); goes(net, p, JOBS[j.n][0]); wants(net, p, 'work', j.n, PIE.work + 0.4) }
// Lets most of a long wait pass at once: everything the referee waits for comes `s` seconds sooner.
const skips = (net, s) => { const g = game(net); g.until -= s; g.calm -= s; for (const m of g.all) { m.hungry -= s; m.crumbs -= s } if (g.file) g.file.bite -= s; net.run(0.1) }
const phase = net => game(net).phase

test('every job, stand and place at the meeting is on a free floor of the village, and none in another', () => {
  const all = [...JOBS, ...STANDS].map(([at]) => at), ring = Array.from({ length: PIE.most }, (_, i) => seat(i, PIE.most))
  for (const [x, z] of [...all, ...ring]) { const y = floor(blocks, x, z); assert.ok(y !== null && within({ x, z, foot: y }), `${x} ${z}`) }
  all.forEach((a, i) => { for (const b of all.slice(i + 1)) assert.ok(far(a, b) > 3.9, `${a} ${b}`) })
  for (let n = 1; n <= PIE.most; n++) { assert.ok(needs(n) + 2 <= STANDS.length); assert.ok(chores(n) <= JOBS.length) }
  assert.equal(folk.filter(f => f.name === BAKER && f.hosts === 'Who Ate the Pie?').length, 1)
  const who = asked(folk)
  assert.ok(new Set(who.map(i => marks(folk[i].look).join(''))).size >= PIE.suspects); assert.ok(!who.some(i => folk[i].hosts))
  assert.ok(who.every(i => TRAITS.length === marks(folk[i].look).length))
})
test('one dog asks, all others in the village are invited, and with three of them one is the thief', () => {
  const [net, a, b, c, d] = setup('Rex', 'Ada', 'Bo', 'Cy')
  pie(a).asks(); net.run(0.4)
  assert.ok(pie(a).in); assert.ok(pie(b).invites); assert.deepEqual(pie(b).does, [['paw', 'play Who Ate the Pie?']]); assert.match(pie(b).line(), /^Who Ate the Pie\? in \d+ · 1 dog$/)
  pie(b).key(); net.run(0.4); pie(c).key(); net.run(0.4); assert.ok(pie(c).in)
  pie(a).key(); net.run(PIE.soon + 0.3)
  assert.equal(phase(net), 'jobs')
  assert.equal([a, b, c].filter(p => pie(p).guilty).length, 1)
  for (const p of [a, b, c]) { assert.equal(pie(p).open.length, chores(3)); assert.ok(pie(p).things.some(t => t.kind === 'mark') && pie(p).things.some(t => t.kind === 'stand')) }
  // Who did not come along sees nothing of it and cannot come any more.
  assert.equal(pie(d).phase, ''); wants(net, d, 'join'); assert.ok(!pie(d).in); assert.equal(pie(d).things.length, 0)
  // Nobody plays Hide & Sniff at the same time.
  net.judge.hear(a.net.id, JSON.stringify({ t: 'hide', do: 'join' })); net.run(0.3); assert.ok(!a.company.sniff.in)
})
test('nobody is told who the thief is, which pies are gone, or who votes for whom, before it is time', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo', 'Cy')
  begins(net, ...all)
  const t = thief(net, ...all), good = honest(net, ...all)
  net.put([good[0], 40, 82], [good[1], 41, 82], [good[2], 42, 82])
  const near = game(net).pies.findIndex(o => STANDS[o.s][0][0] < 30)
  eats(net, t, near)
  assert.equal(game(net).eaten, 1); assert.equal(pie(t).now.me.ate, 1); net.run(3)
  for (const p of good) {
    assert.ok(!JSON.stringify(p.told).match(/guilty|"ate"|hungry/), 'nothing of the thief')
    assert.ok(pie(p).now.pies.every(([, gone]) => !gone), 'nothing of the plate'); assert.ok(!('gone' in (pie(p).now.called ?? {})))
    assert.ok(!p.told.some(m => m.t === 'crumb'), 'nor of crumbs so far away')
  }
  // Who walks by sees it, and the crumbs of whoever still stands there.
  const [x, z] = STANDS[game(net).pies[near].s][0]
  goes(net, good[0], [x + 0.1, z]); net.run(1)
  assert.equal(pie(good[0]).now.pies[near][1], 1); assert.ok(good[0].told.some(m => m.t === 'crumb' && m.k & 2)); assert.equal(pie(good[1]).now.pies[near][1], 0)
  assert.equal(pie(good[0]).near.deed, 'call'); pie(good[0]).uses(); net.run(0.6)
  assert.equal(phase(net), 'talk')
  for (const p of all) { assert.ok(far([p.walker.x, p.walker.z], MEET) < 3); assert.equal(pie(p).now.called.gone, 1); assert.equal(pie(p).now.called.by, good[0].net.id) }
  wants(net, good[0], 'vote', t.net.id)
  assert.deepEqual(pie(good[1]).now.voted, [good[0].net.id]); assert.equal(pie(good[1]).now.mine, null)
  assert.ok(!good[1].told.some(m => m.told)); assert.equal(pie(good[0]).now.mine, t.net.id)
  // Who thinks again may name somebody else, or nobody, until all have voted.
  wants(net, good[0], 'vote', 0); assert.equal(me(net, good[0]).vote, 0); assert.equal(pie(good[0]).now.mine, 0); wants(net, good[0], 'vote', t.net.id); assert.equal(me(net, good[0]).vote, t.net.id)
  wants(net, good[1], 'vote', t.net.id); wants(net, good[2], 'vote', 0); wants(net, t, 'vote', good[0].net.id); net.run(1.6)
  assert.equal(phase(net), 'end'); assert.deepEqual(game(net).over, { won: 'town', why: 'named', who: t.net.id, ate: 1 })
  const earned = p => pie(p).now.all.find(([id]) => id === p.net.id)[1]
  assert.deepEqual([...good, t].map(earned), [PIE.points.town + PIE.points.right, PIE.points.town + PIE.points.right, PIE.points.town, 0])
})
test('a dog named by mistake loses its vote and works on, and no majority names nobody', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo', 'Cy', 'Di')
  begins(net, ...all)
  const t = thief(net, ...all), [g, h, i, j] = honest(net, ...all), bell = folk.find(f => f.name === BAKER)
  // The bell of the baker: not at once, and once for each dog.
  net.put([g, bell.at[0], bell.at[2] + 1.2, bell.at[1]]); wants(net, g, 'call'); assert.equal(phase(net), 'jobs')
  skips(net, PIE.calm); net.run(0.6); pie(g).asks(); net.run(0.5); assert.equal(phase(net), 'talk')
  const left = game(net).left
  for (const p of [g, h, i]) wants(net, p, 'vote', j.net.id)
  wants(net, t, 'vote', g.net.id); wants(net, j, 'vote', 0); net.run(1.6)
  assert.equal(phase(net), 'told'); assert.equal(pie(g).now.told.who, j.net.id); assert.ok(me(net, j).out)
  net.run(PIE.told); assert.equal(phase(net), 'jobs'); assert.ok(pie(g).left <= left && pie(g).left > left - 3, 'the meeting took none of the time')
  works(net, j); assert.equal(me(net, j).jobs.filter(o => o.done).length, 1)
  net.put([g, bell.at[0], bell.at[2] + 1.2, bell.at[1]]); skips(net, PIE.calm); wants(net, g, 'call'); assert.equal(phase(net), 'jobs')
  net.put([h, bell.at[0], bell.at[2] + 1.2, bell.at[1]]); wants(net, h, 'call'); assert.equal(phase(net), 'talk')
  wants(net, j, 'vote', t.net.id); assert.equal(me(net, j).vote, null); assert.ok(!pie(j).votes)
  wants(net, g, 'vote', t.net.id); wants(net, h, 'vote', i.net.id); skips(net, PIE.talk - 1); net.run(1)
  assert.equal(phase(net), 'told'); assert.equal(game(net).told.who, 0)
})
test('who names a dog that leaves can think again, and nobody can name themselves', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo', 'Cy', 'Di')
  begins(net, ...all)
  const t = thief(net, ...all), [g, h, i, j] = honest(net, ...all), bell = folk.find(f => f.name === BAKER)
  skips(net, PIE.calm); net.put([g, bell.at[0], bell.at[2] + 1.2, bell.at[1]]); wants(net, g, 'call'); assert.equal(phase(net), 'talk')
  wants(net, g, 'vote', j.net.id); wants(net, h, 'vote', j.net.id); wants(net, i, 'vote', i.net.id); assert.equal(me(net, i).vote, null)
  wants(net, j, 'leave'); assert.equal(phase(net), 'talk'); assert.equal(pie(g).now.mine, null); assert.ok(pie(g).votes); assert.deepEqual(pie(h).now.voted, [])
  for (const p of [g, h, i]) wants(net, p, 'vote', t.net.id)
  wants(net, t, 'vote', 0); net.run(1.6)
  assert.equal(game(net).over.why, 'named'); assert.equal(game(net).over.won, 'town')
})
test('the village wins with all jobs done; the jobs of the thief count for nothing, and who walks off has done nothing', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo')
  begins(net, ...all)
  const t = thief(net, ...all), good = honest(net, ...all), { n } = me(net, good[0]).jobs[0]
  wants(net, good[0], 'work', n); assert.equal(me(net, good[0]).busy, null, 'not from afar')
  goes(net, good[0], JOBS[n][0]); net.run(0.1); assert.equal(pie(good[0]).near.deed, 'work'); pie(good[0]).uses(); net.run(0.5); assert.ok(pie(good[0]).busy && pie(good[0]).share > 0)
  net.put([good[0], JOBS[n][0][0], JOBS[n][0][1] + 1.2]); net.run(PIE.work); assert.ok(!me(net, good[0]).jobs[0].done)
  for (let i = 0; i < chores(3); i++) works(net, t)
  assert.equal(phase(net), 'jobs'); assert.equal(pie(t).open.length, 0)
  for (const p of good) while (phase(net) === 'jobs' && me(net, p).jobs.some(j => !j.done)) works(net, p)
  assert.equal(game(net).over.why, 'jobs'); assert.equal(game(net).over.won, 'town')
})
test('the thief wins with enough pies, one after the other, and nobody else can eat', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo')
  begins(net, ...all)
  const t = thief(net, ...all), [g] = honest(net, ...all), at = STANDS[game(net).pies[0].s][0]
  goes(net, g, at); skips(net, PIE.hungry); assert.equal(pie(g).near?.deed === 'eat', false); wants(net, g, 'eat', 0, 3); assert.equal(game(net).eaten, 0)
  goes(net, t, at); net.run(0.1); assert.equal(pie(t).near.deed, 'eat')
  eats(net, t, 0); assert.equal(game(net).eaten, 1)
  goes(net, t, STANDS[game(net).pies[1].s][0]); wants(net, t, 'eat', 1, 3); assert.equal(game(net).eaten, 1, 'its belly is full')
  for (let n = 1; n < needs(3); n++) eats(net, t, n)
  assert.deepEqual(game(net).over, { won: 'thief', why: 'full', who: t.net.id, ate: needs(3) })
  assert.equal(pie(g).now.over.who, t.net.id)
  // Again, with whoever wants to.
  pie(g).key(); net.run(0.3); wants(net, t, 'again'); skips(net, PIE.end - 1); net.run(1)
  assert.equal(phase(net), 'wait'); assert.equal(game(net).all.length, 2); assert.equal(pie(all.find(p => p !== g && p !== t)).phase, 'wait')
  assert.equal(pie(t).now.all.find(([id]) => id === t.net.id)[1], PIE.points.thief, 'the points stay')
})
test('when the time is up there is one last vote, and then it is over', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo')
  begins(net, ...all); skips(net, PIE.jobs - 2); assert.equal(phase(net), 'jobs'); net.run(2)
  assert.equal(phase(net), 'talk'); assert.ok(pie(all[0]).now.called.last)
  // Nobody gets out of it.
  net.put([all[1], 20, 90]); net.run(0.3); assert.ok(far([all[1].walker.x, all[1].walker.z], MEET) < 3)
  skips(net, PIE.talk - 1); net.run(1); assert.deepEqual([phase(net), game(net).over.won, game(net).over.why], ['end', 'thief', 'late'])
  skips(net, PIE.end - 1); net.run(1.5); assert.equal(phase(net), ''); for (const p of all) { assert.equal(pie(p).phase, ''); assert.equal(pie(p).things.length, 0) }
  assert.equal(game(net).heard.size, 0)
})
test('who leaves takes its jobs along; without the thief, or with too few, it is over', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo', 'Cy')
  begins(net, ...all)
  const t = thief(net, ...all), [g, h] = honest(net, ...all)
  wants(net, g, 'leave'); assert.equal(phase(net), 'jobs'); assert.equal(pie(g).phase, ''); assert.equal(game(net).honest.length, 2)
  net.judge.leave(h.net.id); net.run(0.3); assert.deepEqual([game(net).over.won, game(net).over.why], ['', 'few'])
  for (const p of all) wants(net, p, 'leave'); assert.equal(phase(net), '')
  const [two, ...more] = setup('Rex', 'Ada', 'Bo', 'Cy'); begins(two, ...more)
  const r = thief(two, ...more); wants(two, r, 'leave'); assert.deepEqual([game(two).over.won, game(two).over.why, game(two).over.who], ['town', 'ran', r.net.id])
  assert.ok(t)
})
test('a dog alone: the jobs tell what was seen until one is left, and that one can be accused', () => {
  const [net, a] = setup('Rex')
  begins(net, a)
  const { file } = game(net)
  assert.equal(pie(a).now.kind, 'case'); assert.equal(pie(a).now.file.dogs.length, PIE.suspects); assert.ok(!pie(a).guilty)
  assert.ok(!JSON.stringify(a.told).includes('"over"') && !a.told.some(m => m.file && 'thief' in m.file), 'who it was is not told')
  let n = 0
  while (game(net).fits().length > 1) { assert.ok(n++ < 6); works(net, a); assert.equal(file.clues.length, n) }
  assert.deepEqual(game(net).fits(), [file.thief]); assert.ok(pie(a).now.file.clues.length)
  const wrong = file.dogs.find(i => i !== file.thief), by = i => net.put([a, folk[i].at[0], folk[i].at[2] + 0.9, folk[i].at[1]])
  wants(net, a, 'accuse', file.thief); assert.equal(phase(net), 'jobs', 'not from afar')
  by(wrong); wants(net, a, 'accuse', wrong); assert.equal(pie(a).now.file.tries, PIE.tries - 1); assert.deepEqual(pie(a).now.file.wrong, [wrong])
  by(file.thief); net.run(0.1); wants(net, a, 'accuse', file.thief)
  assert.deepEqual([game(net).over.won, game(net).over.f], ['town', file.thief]); assert.equal(pie(a).now.over.f, file.thief)
})
test('whatever chance brings, the clues of six jobs always leave exactly one', () => {
  const [net, a] = setup('Rex')
  pie(a).asks(); net.run(0.4)
  for (let seed = 1; seed < 400; seed++) { const g = game(net); g.some = dice(seed * 7919); g.begins(net.judge.clock()); for (let i = 0; i < chores(1); i++) g.learns(); assert.deepEqual(g.fits(), [g.file.thief]) }
})
test('three wrong guesses, or too much time, and it got away', () => {
  const [net, a] = setup('Rex')
  begins(net, a)
  for (const i of game(net).file.dogs.filter(i => i !== game(net).file.thief).slice(0, 3)) { net.put([a, folk[i].at[0], folk[i].at[2] + 0.9, folk[i].at[1]]); wants(net, a, 'accuse', i) }
  assert.deepEqual([game(net).over.won, game(net).over.why], ['thief', 'wrong'])
  wants(net, a, 'again'); skips(net, PIE.again); net.run(0.5); assert.equal(phase(net), 'jobs'); for (let i = 0; i < 5; i++) skips(net, PIE.case / 10); assert.ok(game(net).eaten >= 2, 'pies vanish meanwhile')
  skips(net, PIE.case / 2); net.run(0.5); assert.equal(game(net).over.why, 'late')
})
test('nonsense is a strike, too many words are not heard, and who drives or plays elsewhere is out', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bo')
  for (const m of [{ do: 'win' }, { do: 'eat', n: 'length' }, { do: 'eat', n: 1.5 }, { do: 7 }, {}, { do: 'work', n: null }]) { const r = net.judge.hear(a.net.id, JSON.stringify({ t: 'pie', ...m })); assert.ok(r !== undefined) }
  assert.equal(phase(net), ''); assert.ok(Object.keys(net.at(a).refused ?? {}).length || net.at(a).off)
  net.clean(a); begins(net, a, b, c)
  for (const n of [-1, 99, 1e9, 2 ** 53]) for (const deed of ['work', 'eat', 'call', 'vote', 'accuse']) { net.judge.hear(b.net.id, JSON.stringify({ t: 'pie', do: deed, n })); net.run(0.3) }
  assert.equal(phase(net), 'jobs')
  for (let i = 0; i < 100; i++) net.judge.hear(c.net.id, '{"t":"pie","do":"go"}')
  assert.ok(net.at(c).refused['too many words'])
  const g = honest(net, a, b, c)[0]; net.at(g).game = { kind: 'paint' }; net.judge.pie.step(net.judge.clock()); assert.equal(me(net, g), undefined); net.at(g).game = null
})
test('who sits when all are called together stands with the others', () => {
  const [net, ...all] = setup('Rex', 'Ada', 'Bo')
  begins(net, ...all)
  const s = valley.town.seats.find(s => Math.abs(s.at[1]) < 1.5 && s.at[0] > 10 && s.at[0] < 40 && s.at[2] > 80 && s.at[2] < 110), [p, q] = honest(net, ...all)
  net.put([p, s.at[0], s.at[2] + 0.6, s.at[1]]); p.company.spots.sit(p.walker, s); net.run(2); assert.ok(p.walker.ride?.chair)
  skips(net, PIE.calm); const b = folk.find(f => f.name === BAKER); net.put([q, b.at[0], b.at[2] + 1.2, b.at[1]]); wants(net, q, 'call', undefined, 1)
  assert.equal(phase(net), 'talk'); assert.ok(!p.walker.ride); assert.ok(far([p.walker.x, p.walker.z], MEET) < 3)
  assert.ok(Math.abs(Math.atan2(Math.sin(p.walker.yaw - Math.atan2(MEET[0] - p.walker.x, p.walker.z - MEET[1])), 1)) < 0.2, 'and looks at them')
})
