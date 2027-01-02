// The special clothes at the referee's: what the shop shows, a purchase and a gift from the paper to the end, and that nobody is
// seen in a piece that is not theirs. All on a made-up Devnet (stylenet.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { base64, bytes } from '../src/game/chain.js'
import { SYSTEM, readTransaction, transaction } from '../src/game/pot.js'
import { letter } from '../src/game/letter.js'
import { BUDGET } from '../src/game/chain.js'
import { SHOP, fits, pieceAt, readWare } from '../src/game/wares.js'
import { SPECIAL, opens, tidy } from '../src/character/looks.js'
import { Office } from '../server/land.js'
import { Solana } from '../server/solana.js'
import { Tailor } from '../server/tailor.js'
import { Judge, RULES } from '../server/judge.js'
import { purse } from './devnet.js'
import { DEPOSIT, stylenet } from './stylenet.js'

const [ANN, BEN, CLEO, POOR, NEW] = [11, 12, 13, 14, 15].map(purse), ROYAL = { do: 'buy', id: 'royal', price: 5e7 }
async function shop(more = {}) {
  const v = { time: 1.8e9 }, clock = () => v.time, sleep = async s => { v.time += s; await new Promise(r => setImmediate(r)) }
  v.net = await stylenet({ wallets: [ANN, BEN, CLEO].map(w => w.at), clock, ...more }); v.net.has.set(POOR.at, 1e6)
  v.chain = new Solana({ fetch: (...a) => v.net.fetch(...a), clock, sleep, wait: .2 }); v.tailor = new Tailor({ chain: v.chain, clock })
  v.asks = (w, m, home = 'home') => v.tailor.hears(w?.at ?? null, m, home)
  v.ends = async w => { for (let i = 0; i < 3000; i++) { const { deed } = await v.asks(w, { what: 'owns' }); if (deed?.how !== 'writing') return deed?.how; await new Promise(r => setImmediate(r)) } return 'never' }
  v.deals = async (w, ask, bends = tx => tx) => { const a = await v.asks(w, { what: 'paper', ask }); if (a.no) return a.no; const s = await v.asks(w, { what: 'post', tx: base64(bends(w.signs(bytes(a.paper.tx)))) }); return s.no ?? v.ends(w) }
  return v
}

test('the shop shows what there is, and asks once for everybody', async () => {
  const v = await shop(); Object.assign(v.net.pieces.medal, { most: 7, sold: 7 }); v.net.pieces.pilot.most = 1e6; v.net.pieces.dragon = undefined; v.net.pieces.parade.sale = false; await v.asks(null, { what: 'shelf' }); v.time += 20; v.net.asked = 0
  const [a, b] = await Promise.all([v.asks(null, { what: 'shelf' }), v.asks(null, { what: 'shelf' })]); assert.equal(v.net.asked, 1); assert.deepEqual(a, b)
  assert.deepEqual(a, { shelf: { known: true, pieces: { astronaut: { price: 5e7, sale: true, most: 50, left: 44 }, pilot: { price: 5e7, sale: true, most: null, left: null }, medal: { price: 5e7, sale: true, most: 7, left: 0 }, parade: { price: 5e7, sale: false, most: 50, left: 44 }, royal: { price: 5e7, sale: true, most: 50, left: 44 } } }, wallet: null, known: true, owns: {} })
  // Somebody sends money to where a piece would be: that makes none. But what cannot be read is no empty shop.
  v.net.odd[await pieceAt('dragon')] = { owner: SYSTEM, lamports: 5, executable: false, data: ['', 'base64'] }; v.net.shut = true; v.time += 20; const c = (await v.asks(null, { what: 'shelf' })).shelf; assert.equal(c.paused, 1); assert.equal(c.pieces.dragon, undefined)
  v.net.odd[await pieceAt('royal')] = { owner: BEN.at, lamports: 5, executable: false, data: ['', 'base64'] }; v.time += 20; const d = (await v.asks(null, { what: 'shelf' })).shelf; assert.equal(d.known, false); assert.equal(d.pieces.royal.left, 44)
  for (const m of [{}, { what: 'x' }, { what: 'constructor' }]) assert.deepEqual(await v.asks(ANN, m), { no: 'nonsense' })
})

test('bought, worn, given away: and the money is where it belongs', async () => {
  const v = await shop(), TREASURY = v.net.TREASURY, a = await v.asks(ANN, { what: 'paper', ask: ROYAL })
  assert.equal(a.paper.sum, 5e7); assert.equal(a.paper.deposit, DEPOSIT); assert.ok(await fits(bytes(a.paper.tx), ROYAL, ANN.at))
  assert.equal(await v.deals(ANN, ROYAL), 'done'); assert.equal(v.net.has.get(TREASURY), 1e9 + 5e7); assert.equal(v.net.has.get(ANN.at), 5e9 - 5e7 - DEPOSIT - 5000)
  assert.deepEqual((await v.asks(ANN, { what: 'owns' })), { wallet: ANN.at, known: true, owns: { royal: 7 }, deed: { do: 'buy', id: 'royal', how: 'done' } }); assert.equal((await v.asks(ANN, { what: 'shelf' })).shelf.pieces.royal.left, 43)
  assert.equal(await v.deals(ANN, ROYAL), 'have'); v.time += 61; assert.deepEqual((await v.asks(BEN, { what: 'owns' })).owns, {})
  assert.equal(await v.deals(ANN, { do: 'give', id: 'royal', to: NEW.at }), 'nobody'); assert.equal(await v.deals(ANN, { do: 'give', id: 'royal', to: SHOP }), 'nobody'); assert.equal(await v.deals(BEN, { do: 'give', id: 'royal', to: CLEO.at }), 'not yours')
  // Who has just opened a wallet can be given something too.
  for (const [has, no] of [[890879, 'nobody'], [890880, undefined]]) { v.net.has.set(NEW.at, has); assert.equal((await v.asks(ANN, { what: 'paper', ask: { do: 'give', id: 'royal', to: NEW.at } })).no, no) }
  v.time += 61; assert.equal(await v.deals(ANN, { do: 'give', id: 'royal', to: BEN.at }), 'done'); assert.deepEqual((await v.asks(ANN, { what: 'owns' })).owns, {}); assert.deepEqual((await v.asks(BEN, { what: 'owns' })).owns, { royal: 7 })
  v.time += 61; assert.equal(await v.deals(CLEO, ROYAL), 'done'); assert.equal(await v.deals(CLEO, { do: 'give', id: 'royal', to: BEN.at }), 'has one')
})

test('why not is said in a word, and nothing is written then', async () => {
  const v = await shop(), no = async (w, ask) => { v.time += 61; return (await v.asks(w, { what: 'paper', ask })).no }
  for (const ask of [undefined, null, 'x', [], {}, { ...ROYAL, id: 'crown' }, { ...ROYAL, id: '__proto__' }, { do: 'make', id: 'royal' }, { do: 'give', id: 'royal' }, { do: 'give', id: 'royal', to: 'me' }]) assert.equal(await no(ANN, ask), 'nonsense', JSON.stringify(ask))
  assert.equal(await no(ANN, { do: 'give', id: 'royal', to: ANN.at }), 'nonsense'); assert.equal(await no(null, ROYAL), 'no wallet'); assert.equal(await no(ANN, { ...ROYAL, price: 4e7 }), 'changed'); assert.equal(await no(POOR, ROYAL), 'poor'); assert.equal(await no(NEW, ROYAL), 'poor')
  // To the last lamport: the price, the deposit, and what has to stay in a wallet.
  v.net.has.set(POOR.at, 5e7 + DEPOSIT + 1e6 - 1); assert.equal(await no(POOR, ROYAL), 'poor'); v.net.has.set(POOR.at, 5e7 + DEPOSIT + 1e6); assert.equal(await no(POOR, ROYAL), undefined)
  Object.assign(v.net.pieces.royal, { sold: 50 }); assert.equal(await no(ANN, ROYAL), 'sold out'); Object.assign(v.net.pieces.royal, { sold: 49, sale: false }); assert.equal(await no(ANN, ROYAL), 'gone'); delete v.net.pieces.royal; assert.equal(await no(ANN, ROYAL), 'gone'); v.net.shut = true; assert.equal(await no(ANN, { ...ROYAL, id: 'medal' }), 'paused')
  v.net.silent = true; assert.equal(await no(ANN, { ...ROYAL, id: 'medal' }), 'not known'); assert.equal(v.net.sent.length, 0)
})

const small = (n, size) => Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** i) % 256), said = (...d) => ({ program: BUDGET, keys: [], data: Uint8Array.from(d.flat()) })
test('a paper counts once, just as it was, and signed by its own wallet', async () => {
  const v = await shop(), paper = async (w = ANN, ask = ROYAL) => { v.time += 61; return bytes((await v.asks(w, { what: 'paper', ask })).paper.tx) }, post = async (tx, w = ANN) => (await v.asks(w, { what: 'post', tx })).no
  const anew = (tx, steps) => { const t = readTransaction(tx); return transaction({ payer: t.payer, steps: [...steps, ...t.steps], blockhash: t.blockhash }) }
  let tx = await paper(); assert.equal(await post(base64(ANN.signs(tx)), BEN), 'late'); assert.equal(await post(base64(tx)), 'not signed'); assert.equal(await post(base64(ANN.signs(tx))), 'late', 'it was good once')
  tx = await paper(); assert.equal(await post(base64(BEN.signs(tx))), 'not signed')
  for (const bad of [undefined, 7, '%%', '', 'A'.repeat(1800)]) { await paper(); assert.equal(await post(bad), 'wallet changed') }
  tx = await paper(); const other = await paper(ANN, { ...ROYAL, id: 'medal' }); assert.equal(await post(base64(ANN.signs(tx))), 'wallet changed'); assert.ok(other)
  for (const steps of [[said(3, small(1, 8)), said(3, small(1, 8))], [said(2, small(2e5 + 1, 4))], [said(2, small(2e5, 4)), said(3, small(6e5, 8))], [said(1, small(1024, 4))], [said(4, small(1024, 4))], [{ program: SYSTEM, keys: [{ address: ANN.at, signs: true, writes: true }, { address: BEN.at, signs: false, writes: true }], data: Uint8Array.from([2, 0, 0, 0, ...small(1e9, 8)]) }]]) { tx = await paper(); assert.equal(await post(base64(ANN.signs(anew(tx, steps)))), 'wallet changed') }
  assert.equal(v.net.sent.length, 0)
  tx = await paper(); assert.equal(await post(base64(ANN.signs(anew(tx, [said(2, small(1e5, 4)), said(3, small(1000, 8))])))), undefined); assert.equal(await v.ends(ANN), 'done')
})

test('of two who want the last one, one gets it and the other keeps the money', async () => {
  const v = await shop(); v.net.pieces.royal.sold = 49; const a = await v.asks(ANN, { what: 'paper', ask: ROYAL }), b = await v.asks(BEN, { what: 'paper', ask: ROYAL })
  for (const [w, p] of [[ANN, a], [BEN, b]]) assert.equal((await v.asks(w, { what: 'post', tx: base64(w.signs(bytes(p.paper.tx))) })).sent, 1)
  assert.equal(await v.ends(ANN), 'done'); assert.equal(await v.ends(BEN), 'sold out'); assert.equal(v.net.has.get(BEN.at), 5e9); assert.equal(v.net.pieces.royal.sold, 50)
})

test('no papers without end, and only one purchase at a time', async () => {
  const v = await shop(); for (let i = 0; i < 5; i++) assert.ok((await v.asks(ANN, { what: 'paper', ask: ROYAL })).paper)
  assert.equal((await v.asks(ANN, { what: 'paper', ask: ROYAL })).no, 'slowly'); v.time += 61; const { paper } = await v.asks(ANN, { what: 'paper', ask: ROYAL }); v.net.holds = true; assert.equal((await v.asks(ANN, { what: 'post', tx: base64(ANN.signs(bytes(paper.tx))) })).deed.how, 'writing')
  assert.equal((await v.asks(ANN, { what: 'paper', ask: ROYAL })).no, 'writing'); assert.equal(v.tailor.health().writing, 1); v.net.holds = false; assert.equal(await v.ends(ANN), 'done')
  v.time += 61; for (let i = 0; i < 12; i++) assert.equal((await v.asks(purse(50 + i), { what: 'paper', ask: ROYAL }, 'one house')).no, i < 10 ? 'poor' : 'slowly')
  for (let i = 0; i < 35; i++) await v.asks(purse(70 + i), { what: 'paper', ask: ROYAL }, 'h' + i); assert.equal((await v.asks(BEN, { what: 'paper', ask: ROYAL }, 'h')).no, 'slowly')
})

test('many wallets are one question, and while nobody answers everybody keeps what they had', async () => {
  const v = await shop(); v.net.owned.set('pilot ' + BEN.at, 3); await v.asks(ANN, { what: 'owns' }); v.net.asked = 0
  const all = await Promise.all([BEN, CLEO, ...Array.from({ length: 30 }, (_, i) => purse(100 + i))].map(w => v.asks(w, { what: 'owns' }))); assert.equal(v.net.asked, 2); assert.deepEqual(all[0].owns, { pilot: 3 }); assert.ok(all.every(a => a.known)); await v.asks(BEN, { what: 'owns' }); assert.equal(v.net.asked, 2)
  v.net.silent = true; v.time += 100; for (let i = 0; i < 5; i++) assert.deepEqual(await v.asks(BEN, { what: 'owns' }), { wallet: BEN.at, known: false, owns: { pilot: 3 } }); assert.ok(v.net.asked <= 3, 'one that was silent is left alone for a moment'); assert.deepEqual(await v.asks(NEW, { what: 'owns' }), { wallet: NEW.at, known: false, owns: {} })
  v.net.silent = false; v.net.owned.clear(); v.time += 10; assert.deepEqual(await v.asks(BEN, { what: 'owns' }), { wallet: BEN.at, known: true, owns: {} })
  assert.equal(v.chain.why, '', 'the line that all share never rested for it')
})

test('nobody is seen in a special piece that is not theirs, whatever their page says', async () => {
  opens(); try {
    const v = await shop(), office = new Office({ clock: () => v.time, tailor: v.tailor }), judge = Object.create(Judge.prototype); clearInterval(office.looks); v.net.owned.set('royal ' + ANN.at, 7)
    const p = { id: 'a', name: 'Ann' }, KEY = '1'.repeat(32), seen = [], heard = []
    judge.players = new Map([[p.id, p], ['b', {}]]); judge.clock = () => v.time
    let pending
    judge.office = (m, name, home, answers) => { pending = Promise.resolve(office.hears(m, name, home)).then(answers) }
    judge.tell = (id, m) => { if (m.k === 'card' && m.id === p.id && id === 'b') seen.push(m.d.look); if (m.t === 'land' && id === p.id) heard.push(m) }
    const asks = async m => { judge.hear(p.id, JSON.stringify({ t: 'land', key: KEY, n: 1, ...m })); await pending; return heard.at(-1) }
    const runs = async s => { v.time += s; judge.owner(p, v.time); await pending; judge.dresses(p, v.time) }
    const signs = async w => { const { once, now } = await asks({ do: 'once' }), at = Math.round(now), page = 'http://localhost:8080'; return asks({ do: 'sign', once, at, page, address: w.at, signature: w.letter(letter({ page, address: w.at, once, at })) }) }
    const LOOK = { ...tidy({}), hat: 'astronaut', back: 'royal', top: 'tee' }, wears = look => judge.hear(p.id, JSON.stringify({ t: 'say', k: 'card', d: { name: 'Ann', look } }))
    await runs(2); wears(LOOK); await runs(3); assert.deepEqual([seen.at(-1).hat, seen.at(-1).back, seen.at(-1).top], ['none', 'none', 'tee'], 'without a wallet')
    await asks({ do: 'style', what: 'owns', owns: { royal: 1 }, wallet: ANN.at }); await runs(2); assert.equal(seen.at(-1).back, 'none')
    assert.equal((await signs(ANN)).book.wallet, ANN.at); await runs(3); assert.deepEqual([seen.at(-1).hat, seen.at(-1).back, seen.at(-1).top], ['none', 'royal', 'tee'], 'with the wallet that has the cloak')
    // Who comes later sees the same. And what is kept with the wallet is the whole wish: a piece can come back.
    assert.deepEqual([p.look.hat, p.look.back, p.wish.hat], ['none', 'royal', 'astronaut'])
    // Solana is silent: nothing is taken off. It answers again, and it was given away: off it comes.
    v.net.silent = true; v.time += 200; await runs(RULES.owns[0] + 5); assert.equal(p.look.back, 'royal'); v.net.silent = false; v.net.owned.clear(); v.time += 200; await runs(RULES.owns[1] + 5); assert.equal(seen.at(-1).back, 'none')
    v.net.owned.set('royal ' + ANN.at, 7); v.time += 200; await asks({ do: 'style', what: 'owns' }); await runs(2); assert.equal(seen.at(-1).back, 'royal', 'bought again: with the first answer')
    // The wallet goes, and with it the cloak; another one does not inherit it.
    assert.equal((await asks({ do: 'leave' })).book.wallet, null); await runs(2); assert.equal(seen.at(-1).back, 'none'); await signs(BEN); await runs(3); assert.equal(seen.at(-1).back, 'none')
  } finally { opens(false) }
})

test('while nothing is for sale nobody knows the words, and the office has no tailor', async () => {
  const office = new Office({ clock: () => 1.8e9 }); clearInterval(office.looks); assert.deepEqual(office.hears({ key: '1'.repeat(32), do: 'style', what: 'shelf' }, 'Ann'), { no: 'nonsense' }); assert.equal('style' in office.counts(), false)
  for (const [word, [key]] of Object.entries(SPECIAL)) assert.equal(tidy({ [key]: word })[key], 'none')
  assert.equal(readWare(new Uint8Array(3)), null)
})
