// Land on Solana, behind the switch: the office with the book of the chain, on a made-up Devnet (devnet.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { letter } from '../src/game/chain.js'
import { bytes, base64 } from '../src/game/chain.js'
import { handOver, readDeed } from '../src/game/deeds.js'
import { transaction } from '../src/game/pot.js'
import { PLOTS } from '../src/world/plots.js'
import { Deeds } from '../server/deeds.js'
import { Office } from '../server/land.js'
import { Registry } from '../server/registry.js'
import { Solana } from '../server/solana.js'
import { devnet, purse } from './devnet.js'

const PAGE = 'http://localhost:8080', DAY = 86400, [ANN, BEN, CLEO, POOR] = [11, 12, 13, 14].map(purse), KEY = { ANN: '1'.repeat(32), BEN: '2'.repeat(32), CLEO: '3'.repeat(32), POOR: '4'.repeat(32), NONE: '5'.repeat(32) }, WHO = { ANN, BEN, CLEO, POOR }
const P = PLOTS[0], Q = PLOTS[1], ids = PLOTS.map(p => p.id)
async function village({ folder = null, seed = null, net, time = 1.8e9, joined = true } = {}) {
  const v = { time, folder }, clock = () => v.time
  v.net = net ?? await devnet({ clock: () => v.time, rich: [ANN, BEN, CLEO].map(w => w.at) }); if (net) v.time = net.time ?? time
  // The loop that waits for the chain goes on by itself, and with it the time.
  const sleep = async s => { v.time += s; await new Promise(r => setImmediate(r)) }
  v.opens = () => {
    const chain = new Solana({ fetch: (...a) => v.net.fetch(...a), clock, sleep, wait: .2 })
    v.deeds = new Deeds({ registry: new Registry({ ids, chain, clock }), folder, clock }); v.office = new Office({ folder, seed, clock, deeds: v.deeds }); clearInterval(v.office.looks)
  }
  v.opens()
  v.asks = (who, m) => v.office.hears({ key: KEY[who], ...m }, who[0] + who.slice(1).toLowerCase(), 'home of ' + who)
  v.joins = async who => { const { once, now } = await v.asks(who, { do: 'once' }), at = Math.round(now), a = WHO[who].at; return v.asks(who, { do: 'sign', once, at, page: PAGE, address: a, signature: WHO[who].letter(letter({ page: PAGE, address: a, once, at })) }) }
  v.sees = async (who, id = P.id) => (await v.asks(who, { do: 'look' })).book.plots[id]
  // All of it: paper, wallet, sent, and how it ended.
  v.trades = async (who, ask, bends = tx => tx) => {
    const turn = (await v.sees(who, ask.plot)).turn, a = await v.asks(who, { do: 'paper', ask: { turn, ...ask } }); if (a.no) return a.no
    const s = await v.asks(who, { do: 'send', tx: base64(bends(WHO[who].signs(bytes(a.paper.tx)))) }); if (s.no) return s.no
    assert.equal(s.book.chain.deed.how, 'writing'); return v.ends(who)
  }
  v.ends = async who => { for (let i = 0; i < 3000; i++) { const { deed } = (await v.asks(who, { do: 'look' })).book.chain; if (deed?.how !== 'writing') return deed?.how; await new Promise(r => setImmediate(r)) } return 'never' }
  v.later = async s => { v.time += s; return v.deeds.looks() }
  await v.deeds.looks()
  if (joined) for (const who of ['ANN', 'BEN', 'CLEO', 'POOR']) assert.ok(!(await v.joins(who)).no)
  return v
}
const LIST = { buy: P.buy * 1e6, rent: P.day * 1e6 }

test('with the switch on tokens nothing is different', () => {
  const o = new Office({ clock: () => 1.8e9 }); clearInterval(o.looks)
  const a = o.hears({ key: KEY.ANN, do: 'buy', plot: P.id, price: P.buy }, 'Ann'); assert.equal(a.done, 'buy'); assert.deepEqual(Object.keys(a.book), ['tokens', 'now', 'wallet', 'works', 'plots', 'you'])
  assert.deepEqual(a.book.plots, { [P.id]: { kind: 'D', sale: null, rent: null, owner: 'Ann', mine: 1 } }); assert.deepEqual(o.held(), [P.id]); assert.equal('chain' in o.counts(), false)
  for (const does of ['paper', 'send']) assert.deepEqual(Object.keys(o.hears({ key: KEY.ANN, do: does, ask: {}, tx: '' }, 'Ann')), ['book'])
})

test('a plot is bought, offered, rented and given away, and everybody sees it', async () => {
  const v = await village(); let s = await v.sees('BEN')
  assert.deepEqual(s, { kind: 'B', sale: LIST.buy, rent: LIST.rent, owner: null, turn: 0 }); assert.equal(Object.keys((await v.asks('BEN', { do: 'look' })).book.plots).length, PLOTS.length)
  assert.equal(await v.trades('ANN', { do: 'buy', plot: P.id, price: LIST.buy }), 'done'); assert.equal(v.net.has.get(v.net.TREASURY), 1e9 + LIST.buy)
  assert.deepEqual(await v.sees('ANN'), { kind: 'D', sale: null, rent: null, owner: 'Ann', mine: 1, turn: 1 }); assert.equal((await v.sees('BEN')).mine, undefined); assert.deepEqual(v.office.held(), [P.id])
  assert.equal(await v.trades('ANN', { do: 'offer', plot: P.id, sale: 3e8, rent: 2e6 }), 'done'); assert.equal((await v.sees('BEN')).kind, 'C')
  assert.equal(await v.trades('BEN', { do: 'rent', plot: P.id, days: 3, price: 2e6 }), 'done'); s = await v.sees('BEN'); assert.equal(s.here, 1); assert.ok(Math.abs(s.until - v.time - 3 * DAY) < 60); assert.equal(v.net.has.get(ANN.at), 5e9 - LIST.buy + 6e6)
  assert.equal(await v.trades('CLEO', { do: 'rent', plot: P.id, days: 1, price: 2e6 }), 'let'); assert.equal(await v.trades('ANN', { do: 'give', plot: P.id, to: CLEO.at }), 'let')
  assert.equal(await v.trades('BEN', { do: 'rent', plot: P.id, days: 28, price: 2e6 }), 'long'); await v.later(3 * DAY + 90)
  assert.equal(await v.trades('ANN', { do: 'give', plot: P.id, to: purse(99).at }), 'nobody'); assert.equal(await v.trades('ANN', { do: 'give', plot: P.id, to: CLEO.at }), 'done'); assert.equal((await v.sees('CLEO')).mine, 1)
  assert.equal(await v.trades('ANN', { do: 'offer', plot: P.id, sale: 3e8, rent: 0 }), 'not yours'); assert.equal(await v.trades('POOR', { do: 'buy', plot: Q.id, price: Q.buy * 1e6 }), 'poor')
  // The words of the play tokens are worth nothing now, and no play token has moved.
  for (const does of ['buy', 'rent', 'offer']) assert.equal((await v.asks('BEN', { do: does, plot: Q.id, price: Q.buy, days: 1, sale: 1, rent: 1 })).no, 'nonsense')
  assert.equal((await v.asks('ANN', { do: 'look' })).book.tokens, 1000); assert.equal((await v.asks('ANN', { do: 'go', plot: P.id })).no, 'not yours'); assert.equal((await v.asks('CLEO', { do: 'go', plot: P.id })).done, 'go')
  assert.deepEqual(Object.keys(JSON.parse(v.office.text())), ['n', 'owners', 'plots', 'deeds', 'links', 'works'])
})

test('a paper is only for a wallet that was shown, and counts once, just as it was', async () => {
  const v = await village(), ask = { do: 'buy', plot: P.id, price: LIST.buy, turn: 0 }, paper = async who => bytes((await v.asks(who, { do: 'paper', ask })).paper.tx), sends = async (who, tx) => (await v.asks(who, { do: 'send', tx })).no
  assert.equal((await v.asks('NONE', { do: 'paper', ask })).no, 'no wallet'); assert.equal((await v.asks('NONE', { do: 'send', tx: '' })).no, 'no wallet')
  assert.equal(await sends('ANN', base64(ANN.signs(await paper('BEN')))), 'late')                 // nothing was handed out
  const tx = await paper('ANN'), at = v.net.at[P.id]; assert.equal(readDeed(tx).who, ANN.at)
  const fresh = async () => { v.time += 61; return paper('ANN') }
  assert.equal(await sends('ANN', base64(tx)), 'not signed'); assert.equal(await sends('ANN', base64(ANN.signs(tx))), 'late')        // and that was its one time
  assert.equal(await sends('ANN', base64(BEN.signs(await fresh()))), 'not signed')
  for (const odd of [undefined, null, 7, {}, '', 'x', '!'.repeat(300), 'A'.repeat(1690), 'A'.repeat(4000)]) { await fresh(); assert.equal(await sends('ANN', odd), 'other paper') }
  // Another deed, another plot, and something that is no deed of a player at all.
  const hash = readDeed(await fresh()).blockhash, { say } = await import('../src/game/deeds.js'), seller = v.net.TREASURY
  for (const steps of [[say.buy({ buyer: ANN.at, at, seller, turn: 0, most: LIST.buy + 1 })], [say.buy({ buyer: ANN.at, at: v.net.at[Q.id], seller, turn: 0, most: LIST.buy })], handOver({ admin: ANN.at, at, treasury: seller, turn: 0, to: BEN.at })]) { await fresh(); assert.equal(await sends('ANN', base64(ANN.signs(transaction({ payer: ANN.at, steps, blockhash: hash })))), 'other paper') }
  assert.equal(v.net.sent.length, 0); assert.equal((await v.sees('ANN')).owner, null)
  // A wallet may say how much work it can be.
  const t = bytes((await v.asks('ANN', { do: 'paper', ask })).paper.tx), d = readDeed(t), more = { program: 'ComputeBudget111111111111111111111111111111', keys: [], data: Uint8Array.of(2, 64, 13, 3, 0) }
  assert.equal(await sends('ANN', base64(ANN.signs(transaction({ payer: ANN.at, steps: [more, say.buy({ buyer: ANN.at, at, seller, turn: 0, most: LIST.buy })], blockhash: d.blockhash })))), undefined); assert.equal(await v.ends('ANN'), 'done')
})

test('nobody gets papers without end, and while one is written down there is no other', async () => {
  const v = await village(), ask = { do: 'buy', plot: P.id, price: LIST.buy, turn: 0 }; v.net.asked = 0
  for (let i = 0; i < 5; i++) assert.ok((await v.asks('ANN', { do: 'paper', ask })).paper)
  const asked = v.net.asked; assert.equal((await v.asks('ANN', { do: 'paper', ask })).no, 'slowly'); assert.equal(v.net.asked, asked); assert.ok((await v.asks('BEN', { do: 'paper', ask })).paper); v.time += 61
  const { paper } = await v.asks('ANN', { do: 'paper', ask }); v.net.holds = true; assert.ok(!(await v.asks('ANN', { do: 'send', tx: base64(ANN.signs(bytes(paper.tx))) })).no)
  assert.equal((await v.asks('ANN', { do: 'paper', ask })).no, 'writing'); v.net.holds = false; assert.equal(await v.ends('ANN'), 'done')
  for (let i = 0; i < 60; i++) { const w = purse(100 + i); assert.ok(i < 40 ? (await v.deeds.paper(w.at, ask, 'h' + i)) : true) }
  assert.equal((await v.deeds.paper(CLEO.at, ask, 'x')).no, 'slowly')
})

test('of two buyers at the same moment one gets it, and the other keeps the money', async () => {
  const v = await village(), ask = { do: 'buy', plot: P.id, price: LIST.buy, turn: 0 }, [a, b] = [await v.asks('ANN', { do: 'paper', ask }), await v.asks('BEN', { do: 'paper', ask })]
  for (const [who, p] of [['ANN', a], ['BEN', b]]) assert.ok(!(await v.asks(who, { do: 'send', tx: base64(WHO[who].signs(bytes(p.paper.tx))) })).no)
  assert.equal(await v.ends('ANN'), 'done'); assert.equal(await v.ends('BEN'), 'changed'); assert.equal((await v.sees('BEN')).owner, 'Ann'); assert.equal(v.net.has.get(BEN.at), 5e9)
  // The price went up while somebody signed; and the whole office rests.
  assert.equal(await v.trades('ANN', { do: 'offer', plot: P.id, sale: 1e8, rent: 0 }), 'done'); const c = await v.asks('CLEO', { do: 'paper', ask: { do: 'buy', plot: P.id, price: 1e8, turn: 2 } }); assert.equal(await v.trades('ANN', { do: 'offer', plot: P.id, sale: 2e8, rent: 0 }), 'done')
  await v.asks('CLEO', { do: 'send', tx: base64(CLEO.signs(bytes(c.paper.tx))) }); assert.equal(await v.ends('CLEO'), 'changed')
  v.net.paused = true; assert.equal(await v.trades('CLEO', { do: 'buy', plot: P.id, price: 2e8 }), 'paused'); await v.later(20); assert.equal((await v.asks('CLEO', { do: 'look' })).book.chain.paused, 1); assert.equal(await v.trades('ANN', { do: 'offer', plot: P.id, sale: 0, rent: 0 }), 'done')
})

test('a silent chain: no deal, no packing away, and building only for a while', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'chained-')), v = await village({ folder })
  assert.equal(await v.trades('ANN', { do: 'rent', plot: P.id, days: 1, price: LIST.rent }), 'done')
  const work = { by: ANN.at, title: 'Hut', plot: P.id, at: [0, 0], turn: 0, y: 0, size: [1, 1, 1], data: '', worth: 1, many: 1, walls: 1, v: 1 }; v.office.book.works.w1 = work
  v.net.silent = true; await v.later(70); let a = await v.asks('BEN', { do: 'look' }); assert.equal(a.book.chain.known, false); assert.equal((await v.asks('BEN', { do: 'paper', ask: { do: 'buy', plot: Q.id, price: Q.buy * 1e6, turn: 0 } })).no, 'not known')
  assert.notEqual((await v.asks('ANN', { do: 'build', plot: P.id })).no, 'not known'); await v.later(600); assert.equal((await v.asks('ANN', { do: 'build', plot: P.id })).no, 'not known')
  assert.equal(v.office.counts().chain.known, false); assert.ok(v.office.counts().chain.age >= 670)
  // The rent is over by the clock here. But it may have been made longer, and so the hut stands.
  await v.later(2 * DAY); v.office.tidies(); assert.equal(work.plot, P.id); assert.deepEqual(v.office.held(), [P.id])
  // A new start without an answer knows the last picture, and trusts it just as little.
  v.office.writes(); v.opens(); await v.deeds.looks(); const again = v.office.book.works.w1; v.office.tidies(); assert.equal(again.plot, P.id); assert.deepEqual(v.office.held(), [P.id]); assert.equal((await v.asks('BEN', { do: 'look' })).book.chain.known, false)
  v.net.silent = false; await v.later(61); v.office.tidies(); assert.equal(again.plot, null); assert.deepEqual(v.office.held(), []); assert.equal(v.office.counts().chain.known, true)
  // Without any picture at all nobody says that nothing is held.
  for (const text of ['{}', 'x', '{"at":1,"plots":{"a":1}}', 'null']) { writeFileSync(join(folder, 'deeds.json'), text); v.net.silent = true; v.opens(); assert.equal(v.office.held(), null); v.office.tidies(); assert.equal((await v.asks('BEN', { do: 'look' })).book.plots[P.id].sale, null) }
  assert.deepEqual(v.office.news({}).held, null)
})

test('a rent ends with a picture from after its end, not by the clock of this house', async () => {
  const v = await village(); assert.equal(await v.trades('ANN', { do: 'rent', plot: P.id, days: 1, price: LIST.rent }), 'done'); const { until } = v.net.plots[P.id]
  const w = v.office.book.works.w1 = { by: ANN.at, plot: P.id, v: 1 }; v.time = until - 5; await v.deeds.looks(); v.time = until + 10; v.office.tidies(); assert.equal(w.plot, P.id)
  await v.deeds.looks(); assert.equal(w.plot, P.id); await v.later(61); assert.equal(w.plot, null)
})

test('the line breaks in the middle: it is said how it ended, or that nobody knows', async () => {
  const v = await village(), ask = { do: 'buy', plot: P.id, price: LIST.buy, turn: 0 }, go = async who => { const { paper } = await v.asks(who, { do: 'paper', ask }); assert.ok(!(await v.asks(who, { do: 'send', tx: base64(WHO[who].signs(bytes(paper.tx))) })).no) }
  v.net.holds = true; await go('ANN'); await new Promise(r => setTimeout(r, 2)); v.net.silent = true; assert.equal(await v.ends('ANN'), 'not sure'); assert.equal((await v.sees('ANN')).owner, null)
  // Later it was in after all.
  v.net.silent = v.net.holds = false; v.net.runs(); await v.later(61); if (v.net.plots[P.id].owner) assert.equal((await v.sees('ANN')).mine, 1)
  const u = await village(); u.net.holds = true; const { paper } = await u.asks('BEN', { do: 'paper', ask }); await u.asks('BEN', { do: 'send', tx: base64(BEN.signs(bytes(paper.tx))) }); u.net.queue.length = 0; const send = u.net.fetch
  u.net.fetch = (url, q) => JSON.parse(q.body).method === 'sendTransaction' ? Promise.reject(Error('no')) : send(url, q); assert.ok(['late', 'not sure'].includes(await u.ends('BEN'))); assert.equal(u.net.has.get(BEN.at), 5e9)
})

test('whoever had land before keeps it until it is handed over, and then it is theirs on the chain', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'chained-')), old = new Office({ folder, clock: () => 1.8e9 }); clearInterval(old.looks)
  const o = (who, m) => old.hears({ key: KEY[who], ...m }, who); o('ANN', { do: 'buy', plot: P.id, price: P.buy }); o('BEN', { do: 'rent', plot: Q.id, days: 2, price: Q.day }); old.book.works.w1 = { by: Object.keys(old.book.owners)[0], title: '', data: '', at: [0, 0], size: [1, 1, 1], turn: 0, y: 0, worth: 1, many: 1, walls: 1, plot: P.id, v: 1 }; old.writes()
  let v
  const net = await devnet({ clock: () => v?.time ?? 1.8e9, rich: [ANN.at, BEN.at], price: p => [P.id, Q.id].includes(p.id) ? { sale: 0, rent: 0 } : { sale: p.buy * 1e6, rent: p.day * 1e6 } })
  v = await village({ folder, net, joined: false })
  assert.deepEqual(await v.sees('ANN'), { kind: 'D', sale: null, rent: null, owner: 'ANN', mine: 1, turn: 0, early: 1 }); assert.equal((await v.sees('BEN', Q.id)).here, 1); assert.equal((await v.sees('BEN', PLOTS[2].id)).early, undefined); assert.deepEqual(v.office.held(), [P.id, Q.id].sort())
  await v.joins('ANN'); assert.equal((await v.sees('ANN')).mine, 1); assert.equal(v.office.book.plots[P.id].owner, ANN.at); assert.equal((await v.asks('BEN', { do: 'paper', ask: { do: 'rent', plot: Q.id, days: 1, price: 1, turn: 0 } })).no, 'no wallet')
  Object.assign(net.plots[P.id], { owner: ANN.at, turn: 3 }); await v.later(20); assert.deepEqual(await v.sees('ANN'), { kind: 'D', sale: null, rent: null, owner: 'Ann', mine: 1, turn: 3 }); assert.equal(v.office.book.works.w1.plot, P.id)
  await v.later(3 * DAY); assert.equal((await v.sees('BEN', Q.id)).here, undefined); assert.equal((await v.sees('BEN', Q.id)).owner, null)
  assert.ok(JSON.parse(readFileSync(join(folder, 'deeds.json'), 'utf8')).plots[P.id].owner === ANN.at)
})
