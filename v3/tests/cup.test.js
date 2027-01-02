import test from 'node:test'
import assert from 'node:assert/strict'
import { opens, document } from './page.js'
import { DEPOSIT, Drawer, address, puts, secret } from './purses.js'
import { sign } from 'node:crypto'
import { Cup, shows } from '../server/cup.js'
import { Night as Referee } from '../server/night.js'
import { Night } from '../src/night.js'
import { Prizes as Desk } from '../server/prizes.js'

opens()
const { Prizes, shares, ticket } = await import('../src/prizes.js')
const { Talk } = await import('../src/talk.js')
const plan = { title: 'Sunday Cup', games: [['parkour', 'sugar']], points: 'all', double: false, soon: 0 }
const drawer = () => ({ one: null, async finds() { return this.one }, async puts(one) { if (this.one) throw Error('taken'); this.one = one } })
const until = async check => { for (let i = 0; i < 1000 && !check(); i++) await new Promise(r => setTimeout(r, 1)); assert.ok(check(), 'in time') }

test('a prize for each place, in whole lamports', () => {
  assert.deepEqual(shares({ split: 'three', pot: 1e9 }).prizes, [5e8, 3e8, 2e8])
  assert.equal(shares({ split: 'equal', places: 3, pot: 1e8 }).sum, 99999999)
  assert.deepEqual(shares({ split: 'own', own: ['1', '0,5', '.25', ''] }).prizes, [1e9, 5e8, 25e7])
  for (const own of [[], ['1', '', '.1'], ['6'], ['0.0001'], ['1', '2'], ['1.23456']]) assert.ok(shares({ split: 'own', own }).no)
})
test('two pages share the same saved ticket, and a ticket that cannot be kept is never shown', async () => {
  const d = drawer()
  assert.equal(await ticket(d, false), null)
  const [a, b] = await Promise.all([ticket(d, true), ticket(d, true)])
  assert.equal(a.address, b.address); assert.equal(d.one.key.extractable, false)
  assert.equal((await ticket(d, false)).address, a.address)
  await assert.rejects(() => ticket({ ...drawer(), puts() { throw Error('full') } }, true), /no drawer/)
})

// Page, valley and prize desk agree on one night. The clock and Solana are in this test, only the scores are supplied by hand.
test('the host locks the plan once, a guest joins without a wallet, reloads and collects the prize', async () => {
  let now = 1.8e9
  const clock = () => now, host = secret(2), wallet = address(host), keys = new Map(), players = new Map()
  const chain = new Drawer({ server: address(secret(1)), clock }), desk = new Desk({ key: secret(1), chain, clock, wallet: key => keys.get(key) })
  chain.purses.set(wallet, 2e9)
  const judge = {
    players, clock, most: 40, stage: { inside: () => true }, quiz: {}, seats: { rises() {} }, puts() {}, note() {}, spares: () => true, strikes: (_, why) => assert.fail(why),
    office: (m, name, home, answer) => desk.hears(m, name, home).then(answer),
    tell(id, m) { const n = players.get(id).night; m.t === 'prize' ? n.prizes.hears(m) : n.hears(m) }
  }
  const game = new Referee(judge), saved = drawer()
  let asked = 0
  const page = (id, name, purse = null) => {
    const p = { id, name, w: {} }, number = id.repeat(32), net = { id, up: true, raw(data) { const m = JSON.parse(data); (m.t === 'prize' ? game.cup : game).asks(p, m, now) } }
    players.set(id, p)
    const n = p.night = new Night({ boss: true, now: clock, net })
    n.account = { address: purse, land: { number }, root: document.createElement('div'), doing: (word, act) => act() }
    if (purse) keys.set(number, purse)
    n.coming = Promise.resolve(); n.prizes = new Prizes(n, { drawer: saved, wallet: async () => ({ agrees: tx => { asked++; return puts(tx, host) } }) })
    return n
  }
  const run = async n => { for (let i = 0; i < n; i++) { now++; await desk.turn(); game.looks(now); await new Promise(r => setImmediate(r)); game.tells(now) } }
  const a = page('a', 'Ana', wallet), b = page('b', 'Bo')
  await a.prizes.plans(() => {}); assert.equal(a.prizes.bars, '')
  a.prizes.deals.set(plan, { split: 'all', pot: 5e8 }); a.prizes.opening(plan); a.opens(plan); b.wants('join')
  await until(() => !a.prizes.busy && (a.prizes.gave || a.prizes.no))
  assert.equal(a.prizes.no, ''); assert.equal(asked, 1)
  await run(5); await until(() => b.prizes.line === 'b')
  assert.equal(a.now.pot.is, 'open'); assert.equal(b.prizes.word, 'Locked on Solana')
  assert.ok(b.prizes.panel(new Talk()).lines[0].textContent.includes('ticket'))
  a.plans({ ...plan, title: 'Changed' }); assert.equal(game.title, plan.title)
  a.goes(); await run(5); assert.equal(game.phase, 'call'); assert.equal(asked, 1); assert.equal(b.now.pot.in, 1)
  game.marks.set('b', { points: 2 }); game.marks.set('a', { points: 1 }); game.settles(now); game.crowns(now)
  await run(6); assert.equal(b.now.pot.is, 'wait'); assert.equal(b.prizes.board.won.b, '0.5 SOL')
  assert.equal(chain.has(wallet), 2e9 - DEPOSIT - 5e8 - 5000)
  const back = page('c', 'Bo')
  await back.prizes.begins(); assert.equal(back.prizes.won.length, 1); assert.equal(back.prizes.won[0].sum, 5e8)
  now += 305; await run(4)
  const to = address(secret(3)); keys.set('c'.repeat(32), to); back.account.address = to
  assert.match(await back.prizes.takes(back.prizes.won[0]), /in your wallet/)
  assert.equal(chain.has(to), 5e8); await run(25); assert.equal(chain.nights.size, 0)
})

test('a ticket counts only for who can sign with it, and for this visit: nobody plays under the address of somebody else', () => {
  const bad = [], said = [], night = { tells() {}, all: new Map() }, a = { id: 'a' }, b = { id: 'b' }, players = new Map([['a', a], ['b', b]])
  night.judge = { players, office: () => {}, spares: () => true, note() {}, strikes: (p, why) => { bad.push(p.id + ' ' + why) }, tell: (id, m) => said.push(m.ok) }
  const cup = new Cup(night), mine = secret(7), hers = secret(8), signs = (key, id) => sign(null, Buffer.from(shows(id)), key).toString('base64')
  const asks = (p, ticket, s) => cup.asks(p, { do: 'ticket', q: 1, key: p.id.repeat(32), ticket, s }, 0)
  for (const s of [undefined, '', 'AAAA', signs(mine, 'a'), signs(hers, 'b')]) asks(a, address(hers), s)
  assert.equal(a.ticket, undefined); assert.deepEqual(bad, Array(5).fill('a nonsense')); assert.deepEqual(said, [])
  asks(a, address(mine), signs(mine, 'a')); assert.equal(a.ticket, address(mine)); asks(b, address(mine), signs(mine, 'a')); assert.equal(b.ticket, undefined)
  // And it stays the one of this visit.
  asks(a, address(hers), signs(hers, 'a')); assert.equal(a.ticket, address(mine)); assert.deepEqual(said, [true, false])
})
