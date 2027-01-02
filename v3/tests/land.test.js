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
import { Book, DAY, HOUSE, LONGEST } from '../src/game/land.js'
import { LEAST, MOST } from '../src/game/deeds.js'
import { PLOTS } from '../src/world/plots.js'
import { STAKES, board } from '../src/world/stakes.js'
import { Kit } from '../src/world/kit.js'
import { Office, who } from '../server/land.js'
import { crews } from '../server/crews.js'
import { RULES } from '../server/judge.js'
import { door, serve } from '../server/serve.js'
import { wallet } from './wallets.js'

const file = name => new URL(name, import.meta.url), T = 1.8e9, [one, two] = PLOTS, KEY = n => n.toString(16).padStart(32, '0')
test('the plots of the game are those of the registry', () => {
  const registry = JSON.parse(readFileSync(file('../../docs/zoning/sunvale.json')))
  assert.equal(readFileSync(file('../src/world/plots.js'), 'utf8'), forGame(registry), 'run node docs/zoning/build.mjs')
  assert.equal(new Set(PLOTS.map(p => p.name)).size, PLOTS.length)
  // In thousandths of a SOL: within what the contract takes, and a month of rent is less than the land.
  for (const p of PLOTS) assert.ok(p.buy * 1e6 >= LEAST && p.buy * 1e6 <= MOST.sale && p.day * 1e6 >= LEAST && p.day * 1e6 <= MOST.rent && p.day * LONGEST < p.buy, p.id)
})

// Land that somebody had before there was a contract.
const early = (o, who, p, more = {}) => { o.book.knows(who, more.name ?? 'Ann'); o.book.plots[p.id] = { owner: who, guest: null, until: 0, ...more.guest && { guest: more.guest, until: more.until } }; o.book.n++ }

test('the book of the office sells nothing: what has a price stands on Solana', () => {
  const b = new Book(); assert.deepEqual([b.archive(T).B, b.archive(T).C, b.archive(T).D.length], [[], [], PLOTS.length])
  assert.deepEqual(b.at(one.id, T), { owner: HOUSE, sale: null, rent: null, guest: null, until: 0 }); assert.ok(!b.holds('ann', one.id, T))
  const o = new Office({ clock: () => T }); clearInterval(o.looks)
  for (const does of ['buy', 'rent', 'offer', 'give']) assert.equal(o.hears({ key: KEY(1), do: does, plot: one.id, price: one.buy, days: 1, sale: 1, rent: 1 }, 'Ann').done, undefined)
  // And without the desk to Solana nobody gets a paper.
  for (const does of ['paper', 'send']) assert.deepEqual(Object.keys(o.hears({ key: KEY(1), do: does, ask: {}, tx: '' }, 'Ann')), ['book'])
  assert.deepEqual([o.book.n, o.book.plots, o.book.owners], [0, {}, {}]); assert.equal('chain' in o.counts(), false)
})

test('an old rent ends by itself, and no file of old days brings back what is gone', () => {
  const b = Book.from({ n: 3, owners: { ann: { name: 'Ann', tokens: 800 }, ben: { name: 'Ben', tokens: 0 } }, plots: { [one.id]: { owner: 'ann', sale: 500, rent: 20, guest: 'ben', until: T + DAY } }, deeds: [], works: { w1: { by: 'ann', title: 'Hut', plot: one.id, at: [0, 0], turn: 0, y: 0, size: [1, 1, 1], data: '', many: 1, walls: 1, v: 1, worth: 30 } } })
  assert.ok(!/tokens|worth|sale|500/.test(JSON.stringify(b)), JSON.stringify(b)); assert.equal(b.kind(one.id, T), 'D')
  assert.ok(b.holds('ben', one.id, T) && !b.holds('ann', one.id, T)); assert.ok(b.holds('ann', one.id, T + DAY)); assert.equal(b.at(one.id, T + DAY).sale, null)
  assert.deepEqual(Book.from(JSON.parse(JSON.stringify(b))), b)
})

test('a page is told names, never who is behind them', () => {
  const o = new Office({ clock: () => T }); clearInterval(o.looks); early(o, who(KEY(1)), one)
  const a = o.hears({ key: KEY(1), do: 'look' }, '  Ann  '); assert.deepEqual(a.book.plots[one.id], { kind: 'D', sale: null, rent: null, owner: 'Ann', mine: 1 }); assert.deepEqual(Object.keys(a.book), ['now', 'wallet', 'works', 'plots', 'you'])
  const b = o.hears({ key: KEY(2), do: 'look' }, 'Ben'); assert.deepEqual(b.book.plots[one.id], { kind: 'D', sale: null, rent: null, owner: 'Ann' })
  assert.ok(!JSON.stringify(b).includes(who(KEY(1)))); assert.ok(!o.text().includes(KEY(1)))
  assert.deepEqual(o.hears({ key: 'short', do: 'look' }, 'X'), { no: 'nonsense' })
})

test('the book lasts, the newer of two counts, and a broken one is put aside, not written over', () => {
  const folder = mkdtempSync(join(tmpdir(), 'land-')), seed = join(folder, 'seed.json'), a = new Office({ folder, clock: () => T })
  early(a, who(KEY(1)), one); a.writes()
  assert.ok(new Office({ folder }).book.holds(who(KEY(1)), one.id, T))
  early(a, who(KEY(1)), two); writeFileSync(seed, a.text())
  assert.equal(new Office({ folder, seed }).book.n, 2); assert.equal(new Office({ seed }).book.n, 2); a.writes()
  writeFileSync(join(folder, 'land.json'), '{"n":3,"owners":{"x":{"name":7}},"plots":{},"deeds":[]}')
  const said = [], c = new Office({ folder, seed, log: (...m) => said.push(m.join(' ')) })
  assert.equal(c.book.n, 2); assert.ok(said[0].includes('no book of land')); assert.ok(readdirSync(folder).some(f => f.includes('broken')))
  for (const bad of [null, [], 'x', {}, { n: 1, owners: {}, plots: { [one.id]: { owner: 'nobody', guest: null, until: 0 } }, deeds: [] }, { n: 1, owners: {}, plots: {}, deeds: [], orders: { x: {} } }, { n: 1, owners: {}, plots: {}, deeds: [], orders: 7 }]) assert.equal(Book.from(bad), null)
  assert.equal(new Office({ folder: join(folder, 'nowhere') }).book.n, 0)
})

test('one address shows only so many new wallets a day, and knows its old ones always', () => {
  let t = T; const o = new Office({ clock: () => t }); clearInterval(o.looks)
  const joins = (n, home) => { const key = KEY(n), { once, now } = o.hears({ key, do: 'once' }, 'Ann', home); return o.hears({ key, do: 'sign', ...wallet(n)(once, Math.round(now)) }, 'Ann', home) }
  for (let n = 1; n <= 10; n++) assert.equal(joins(n, 'here').done, 'sign', n)
  assert.equal(joins(11, 'here').no, 'crowd'); assert.equal(joins(1, 'here').done, 'sign'); assert.equal(joins(12, 'there').done, 'sign')
  t += DAY + 1; o.tidies(); assert.equal(joins(11, 'here').done, 'sign')
})

// Over the wire, as a page asks.
const asks = async (port, way = 'any') => {
  const l = new WebSocket(`ws://127.0.0.1:${port}/valley/${way}?name=Ann`), heard = []
  l.on('message', (m, binary) => { if (!binary) heard.push(JSON.parse(m)) }); await new Promise((yes, no) => l.on('open', yes).on('error', no))
  let n = 0
  return { l, ask: m => { const at = ++n; l.send(JSON.stringify({ t: 'land', n: at, ...m })); return new Promise((yes, no) => { const from = Date.now(), look = setInterval(() => { const a = heard.find(h => h.t === 'land' && h.n === at); if (a) { clearInterval(look); yes(a) } else if (Date.now() - from > 9000) { clearInterval(look); no(new Error('no answer')) } }, 10) }) } }
}
const reads = (port, path, headers) => new Promise(yes => get({ port, path, headers }, r => { let t = ''; r.on('data', d => { t += d }).on('end', () => yes([r.statusCode, t])) }))

test('two in the same moment, in different processes: one desk, one after the other', async () => {
  const office = new Office(), crew = await crews(2, { most: 1, office, log: () => {} }), s = await door({ port: 0, most: 1, crews: crew, office })
  try {
    const a = await asks(s.port), b = await asks(s.port)
    assert.deepEqual(JSON.parse((await reads(s.port, '/health'))[1]).land, { kept: false, saved: 0, deeds: 0, game: 0, players: 0, taken: PLOTS.length, works: 0 })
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

test('the screen of the land office says where a plot is', async () => {
  const { where } = await import('../src/landmap.js')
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
