// The book of land and the office that keeps it: buying, renting, offering, and nothing ever twice.
import './quiet.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocket } from 'ws'
import { forGame } from '../../docs/zoning/build.mjs'
import { Book, DAY, DEAREST, HOUSE, LONGEST, START } from '../src/game/land.js'
import { PLOTS } from '../src/world/plots.js'
import { STAKES, board } from '../src/world/stakes.js'
import { Kit } from '../src/world/kit.js'
import { Office, who } from '../server/land.js'
import { crews } from '../server/crews.js'
import { RULES } from '../server/judge.js'
import { door, serve } from '../server/serve.js'
import { wallet } from './wallets.js'

const file = name => new URL(name, import.meta.url), T = 1.8e9, [one, two] = PLOTS, KEY = n => n.toString(16).padStart(32, '0')
const buy = (p, price = p.buy) => ({ do: 'buy', plot: p.id, price }), rent = (p, days, price = p.day) => ({ do: 'rent', plot: p.id, days, price }), offer = (p, sale, rent) => ({ do: 'offer', plot: p.id, sale, rent })
// All tokens there are: what players have, and what the game took.
const sum = b => Object.values(b.owners).reduce((n, o) => n + o.tokens, 0)

test('the plots of the game are those of the registry', () => {
  const registry = JSON.parse(readFileSync(file('../../docs/zoning/sunvale.json')))
  assert.equal(readFileSync(file('../src/world/plots.js'), 'utf8'), forGame(registry), 'run node docs/zoning/build.mjs')
  assert.equal(new Set(PLOTS.map(p => p.name)).size, PLOTS.length)
  // Whoever starts can buy a home, and rent anything there is.
  for (const p of PLOTS) { assert.ok(p.buy > 0 && p.day > 0 && p.day * LONGEST < p.buy, p.id); if (p.zone === 'residential') assert.ok(p.buy < START / 2, p.id); assert.ok(p.day * LONGEST <= START, p.id) }
})

test('land is bought from the game, offered, sold on and let, and tokens only change hands', () => {
  const b = new Book()
  assert.deepEqual([b.archive(T).B.length, b.archive(T).C, b.archive(T).D], [PLOTS.length, [], []])
  assert.equal(b.does('ann', 'Ann', buy(one), T), null)
  assert.equal(b.tokens('ann'), START - one.buy); assert.equal(b.kind(one.id, T), 'D'); assert.ok(b.holds('ann', one.id, T))
  assert.equal(b.does('ben', 'Ben', buy(one), T), 'gone')
  assert.equal(b.does('ben', 'Ben', offer(one, 1, 1), T), 'not yours')
  assert.equal(b.does('ann', 'Ann', offer(one, 500, 20), T), null); assert.equal(b.kind(one.id, T), 'C')
  assert.equal(b.does('ann', 'Ann', buy(one, 500), T), 'yours'); assert.equal(b.does('ann', 'Ann', rent(one, 1, 20), T), 'yours')
  // Nobody pays more than they saw.
  assert.equal(b.does('ben', 'Ben', buy(one), T), 'changed'); assert.equal(b.does('ben', 'Ben', rent(one, 3), T), 'changed')
  const before = sum(b) + START
  assert.equal(b.does('ben', 'Ben', rent(one, 3, 20), T), null)
  assert.equal(sum(b), before); assert.equal(b.tokens('ben'), START - 60); assert.equal(b.tokens('ann'), START - one.buy + 60)
  // Whoever rents it is at home there. It cannot be sold under them, and new prices are for later.
  assert.equal(b.kind(one.id, T), 'D'); assert.ok(b.holds('ben', one.id, T) && !b.holds('ann', one.id, T))
  assert.equal(b.does('cid', 'Cid', buy(one, 500), T), 'let'); assert.equal(b.does('cid', 'Cid', rent(one, 1, 20), T), 'let')
  assert.equal(b.does('ann', 'Ann', offer(one, 450, 25), T), null); assert.equal(b.at(one.id, T).until, T + 3 * DAY)
  // Longer, but never more than so many days ahead.
  assert.equal(b.does('ben', 'Ben', rent(one, LONGEST, 25), T), 'long'); assert.equal(b.does('ben', 'Ben', rent(one, 2, 25), T), null); assert.equal(b.at(one.id, T).until, T + 5 * DAY)
  // When the time is over it is free again, on the same day.
  const later = T + 5 * DAY
  assert.equal(b.kind(one.id, later - 1), 'D'); assert.equal(b.kind(one.id, later), 'C'); assert.ok(b.holds('ann', one.id, later))
  assert.equal(b.does('cid', 'Cid', buy(one, 450), later), null); assert.ok(b.holds('cid', one.id, later)); assert.equal(b.kind(one.id, later), 'D')
  // The game lets its plots as well, and has them back afterwards at the price of the list.
  assert.equal(b.does('ann', 'Ann', rent(two, 1), T), null); assert.equal(b.kind(two.id, T + 1), 'D'); assert.equal(b.kind(two.id, T + DAY), 'B'); assert.equal(b.at(two.id, T + DAY).sale, two.buy)
  assert.equal(b.deeds.length, b.n); assert.deepEqual(b.deeds.at(0), [T, 'ann', 'buy', one.id, one.buy, HOUSE])
})

test('what makes no sense changes nothing', () => {
  const b = new Book(), was = JSON.stringify(b), dear = PLOTS.find(p => p.buy > START)
  b.does('ann', 'Ann', buy(one), T); const now = JSON.stringify(b); assert.notEqual(was, now)
  const no = (ask, why, by = 'ann') => { assert.equal(b.does(by, 'X', ask, T), why, JSON.stringify(ask)); assert.equal(JSON.stringify(b), now) }
  no(undefined, 'nonsense'); no({}, 'nonsense'); no({ do: 'buy', plot: 'sunvale-r-999' }, 'nonsense'); no({ do: 'buy', plot: '__proto__' }, 'nonsense'); no({ do: 'take', plot: two.id }, 'nonsense')
  no(buy(two), 'nonsense', HOUSE); no(buy(dear), 'poor', 'ben'); no(rent(two, 0), 'nonsense'); no(rent(two, 1.5), 'nonsense'); no(rent(two, -3), 'nonsense'); no(rent(two, LONGEST + 1), 'nonsense'); no(rent(two, '2'), 'nonsense')
  for (const v of [0, -5, 1.5, DEAREST + 1, '7', NaN, undefined, {}]) { no(offer(one, v, null), 'nonsense'); no(offer(one, null, v), 'nonsense') }
  no(buy(two, String(two.buy)), 'changed')
})

test('many at random: every plot has one owner, no token comes out of nothing', () => {
  let s = 7; const r = n => (s = s * 16807 % 2147483647) % n, b = new Book(), all = 'abcdefgh'.split(''); let t = T, spent = 0, done = 0
  for (let n = 0; n < 6000; n++) {
    t += r(DAY / 2); const p = PLOTS[r(PLOTS.length)], by = all[r(8)], at = b.at(p.id, t)
    const ask = [buy(p, at.sale), rent(p, 1 + r(9), at.rent), offer(p, r(3) ? 1 + r(400) : null, r(3) ? 1 + r(20) : null)][r(3)]
    const no = b.does(by, by, ask, t)
    if (!no) { done++; if (at.owner === HOUSE) spent += ask.do === 'buy' ? at.sale : ask.do === 'rent' ? at.rent * ask.days : 0 }
    assert.ok(Object.values(b.owners).every(o => Number.isInteger(o.tokens) && o.tokens >= 0))
    assert.equal(sum(b) + spent, Object.keys(b.owners).length * START)
    const { B, C, D } = b.archive(t); assert.equal(B.length + C.length + D.length, PLOTS.length)
  }
  assert.ok(done > 150, done)
  assert.deepEqual(Book.from(JSON.parse(JSON.stringify(b))), b)
})

test('a page is told names and prices, never who is behind them', () => {
  const o = new Office({ clock: () => T }), a = o.hears({ key: KEY(1), do: 'buy', plot: one.id, price: one.buy }, '  Ann  ')
  assert.equal(a.done, 'buy'); assert.equal(a.book.tokens, START - one.buy); assert.deepEqual(a.book.plots[one.id], { kind: 'D', sale: null, rent: null, owner: 'Ann', mine: 1 })
  const b = o.hears({ key: KEY(2), do: 'look' }, 'Ben'); assert.equal(b.book.tokens, START); assert.deepEqual(b.book.plots[one.id], { kind: 'D', sale: null, rent: null, owner: 'Ann' })
  assert.ok(!JSON.stringify(b).includes(who(KEY(1)))); assert.ok(!o.text().includes(KEY(1)))
  assert.deepEqual(o.hears({ key: 'short', do: 'buy', plot: two.id, price: two.buy }, 'X'), { no: 'nonsense' })
  assert.equal(o.hears({ key: KEY(2), do: 'buy', plot: one.id, price: 5 }, 'Ben').no, 'gone')
  assert.ok(JSON.stringify(b.book).length < 3000)
})

test('the book lasts, the newer of two counts, and a broken one is put aside, not written over', () => {
  const folder = mkdtempSync(join(tmpdir(), 'land-')), seed = join(folder, 'seed.json'), a = new Office({ folder, clock: () => T })
  a.hears({ key: KEY(1), do: 'buy', plot: one.id, price: one.buy }, 'Ann'); a.writes()
  assert.ok(new Office({ folder }).book.holds(who(KEY(1)), one.id, T))
  a.hears({ key: KEY(1), do: 'buy', plot: two.id, price: two.buy }, 'Ann'); writeFileSync(seed, a.text())
  assert.equal(new Office({ folder, seed }).book.n, 2); assert.equal(new Office({ seed }).book.n, 2); a.writes()
  writeFileSync(join(folder, 'land.json'), '{"n":3,"owners":{"x":{"name":"X","tokens":-4}},"plots":{},"deeds":[]}')
  const said = [], c = new Office({ folder, seed, log: (...m) => said.push(m.join(' ')) })
  assert.equal(c.book.n, 2); assert.ok(said[0].includes('no book of land')); assert.ok(readdirSync(folder).some(f => f.includes('broken')))
  for (const bad of [null, [], 'x', {}, { n: 1, owners: {}, plots: { [one.id]: { owner: 'nobody', sale: null, rent: null, guest: null, until: 0 } }, deeds: [] }]) assert.equal(Book.from(bad), null)
  assert.equal(new Office({ folder: join(folder, 'nowhere') }).book.n, 0)
})

// Over the wire, as a page asks.
const asks = async (port, way = 'any') => {
  const l = new WebSocket(`ws://127.0.0.1:${port}/valley/${way}?name=Ann`), heard = []
  l.on('message', (m, binary) => { if (!binary) heard.push(JSON.parse(m)) }); await new Promise((yes, no) => l.on('open', yes).on('error', no))
  let n = 0
  return { l, ask: m => { const at = ++n; l.send(JSON.stringify({ t: 'land', n: at, ...m })); return new Promise((yes, no) => { const from = Date.now(), look = setInterval(() => { const a = heard.find(h => h.t === 'land' && h.n === at); if (a) { clearInterval(look); yes(a) } else if (Date.now() - from > 9000) { clearInterval(look); no(new Error('no answer')) } }, 10) }) } }
}
const reads = (port, path, headers) => new Promise(yes => get({ port, path, headers }, r => { let t = ''; r.on('data', d => { t += d }).on('end', () => yes([r.statusCode, t])) }))

test('two in the same moment, in different processes: one of them gets it', async () => {
  const office = new Office(), crew = await crews(2, { most: 1, office, log: () => {} }), s = await door({ port: 0, most: 1, crews: crew, office })
  try {
    const a = await asks(s.port), b = await asks(s.port)
    const got = await Promise.all([a.ask({ key: KEY(1), do: 'buy', plot: one.id, price: one.buy }), b.ask({ key: KEY(2), do: 'buy', plot: one.id, price: one.buy })])
    assert.deepEqual(got.map(g => g.no ?? g.done).sort(), ['buy', 'gone']); assert.equal(office.book.n, 1)
    assert.deepEqual(JSON.parse((await reads(s.port, '/health'))[1]).land, { kept: false, saved: 0, deeds: 1, game: PLOTS.length - 1, players: 0, taken: 1, works: 0 })
    // A letter, shown in two valleys of two processes in the same moment, counts once.
    const key = KEY(1), { once, now } = await a.ask({ key, do: 'once' }), m = { key, do: 'sign', ...wallet(1)(once, Math.round(now)) }
    const c = await Promise.all([a.ask(m), b.ask({ ...m, key: KEY(2) }), a.ask(m)]); assert.deepEqual(c.map(g => g.no ?? g.done), ['sign', 'old letter', 'old letter'])
    const d = await a.ask({ key, do: 'once' }), again = { key, do: 'sign', ...wallet(1)(d.once, Math.round(d.now)) }, e = await asks(s.port, 2)
    b.l.terminate(); const both = await Promise.all([a.ask(again), e.ask(again)]); assert.deepEqual(both.map(g => g.no ?? g.done).sort(), ['old letter', 'sign'])
    a.l.terminate(); e.l.terminate()
  } finally { crew.forEach(c => c.close()); await s.close() }
})

test('the whole book is only for this computer, and nobody asks a hundred times a second', async () => {
  const s = await serve({ port: 0, most: 4 })
  try {
    assert.equal((await reads(s.port, '/land'))[0], 200); assert.equal((await reads(s.port, '/land', { 'x-real-ip': '1.2.3.4' }))[0], 404); assert.equal((await reads(s.port, '/land', { 'x-forwarded-for': '1.2.3.4' }))[0], 404)
    const { l, ask } = await asks(s.port), all = await Promise.all(Array.from({ length: 40 }, () => ask({ key: KEY(3), do: 'look' })))
    const busy = all.filter(a => a.no === 'busy').length; assert.ok(busy >= 40 - RULES.words.land[0] - 5 && busy < 40, busy); assert.equal(l.readyState, 1); l.terminate()
  } finally { await s.close() }
})

test('the screen of the land office counts, points and steps well', async () => {
  const { steps, where } = await import('../src/landmap.js')
  for (let v = 1; v < DEAREST;) { const n = steps(v, 1); assert.ok(n > v && Number.isInteger(n)); assert.equal(steps(n, -1), v); v = n }
  assert.equal(steps(1, -1), 1); assert.equal(steps(DEAREST, 1), DEAREST)
  assert.equal(where({ at: [23, 71, 39, 87] }), '40 m north-east of the village square'); assert.match(where({ at: [-500, 100, -480, 112] }), / west of/)
})
test('at the gate of every plot stands its board, and there one can look at it', () => {
  const uses = STAKES.flatMap(s => { const k = new Kit(); s.build(k); return k.uses })
  assert.equal(uses.length, PLOTS.length)
  for (const p of PLOTS) {
    const u = uses.find(u => u.does === 'land:' + p.id), [x, z] = board(p)
    assert.ok(Math.hypot(x - p.gate[0], z - p.gate[1]) < 2 && Math.hypot(u.at[0] - p.gate[0], u.at[2] - p.gate[1]) < u.reach, p.id)
  }
})
