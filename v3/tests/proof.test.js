// A building, from the page's side: what the wallet is given to sign, and what the page finds out from Solana by itself.
import test from 'node:test'
import assert from 'node:assert/strict'
import { base64, bytes } from '../src/game/chain.js'
import { deedOf, placeOf, planOf } from '../src/game/buildings.js'
import { readTransaction, transaction } from '../src/game/pot.js'
import { builds, changes as dearer, press, weigh } from '../src/game/works.js'
import { PLOTS } from '../src/world/plots.js'
import { document, opens } from './page.js'
import { ANN, BEN, CLEO, KEY, PAGE, WHO, village } from './village.js'

const { kept, window } = opens({ origin: PAGE }), { Land, el } = await import('../src/land.js'), { checks, proof } = await import('../src/proof.js'), { may, holds } = await import('../src/plans.js'), P = PLOTS[0], HOME = P.id
const wait = ms => new Promise(r => setTimeout(r, ms)), SIZE = [6.4, 5, 5.4]
const HUT = [{ do: 'box', at: [0, -1, 0], size: [6, 1.1, 5], paint: 'blocks b8a98a' }, { do: 'box', at: [0, 0.1, 0], size: [5, 2.6, 4], paint: 'plaster fff6e0' }], BALL = [...HUT, { do: 'ball', at: [2.5, 0.5, 1.9], r: 0.3, paint: 'leaf 5f9a57' }]
const hut = weigh(HUT, SIZE), cost = builds(hut.parts), data = await press(HUT)
const wallets = Object.fromEntries(Object.entries(WHO).map(([name, w]) => {
  const chains = ['solana:devnet'], account = { address: w.at, chains, features: ['solana:signMessage', 'solana:signTransaction'] }, it = { asked: 0, bends: tx => tx }
  it.wallet = { name, chains, accounts: [account], features: { 'standard:connect': { connect: async () => ({ accounts: [account] }) }, 'solana:signMessage': { signMessage() {} }, 'solana:signTransaction': { signTransaction: async ({ transaction: tx }) => { it.asked++; return [{ signedTransaction: w.signs(it.bends(tx)) }] } } } }
  window.addEventListener('wallet-standard:app-ready', ({ detail }) => detail.register(it.wallet))
  return [name, it]
}))
async function page(v, who, bends = a => a) {
  const root = el('section'), name = who[0] + who.slice(1).toLowerCase(); root.id = 'land'; document.body.append(root)
  const land = new Land(root, { send: m => setImmediate(async () => { const a = await v.office.hears(JSON.parse(JSON.stringify(m)), name, 'home of ' + who); land.hears({ t: 'land', n: m.n, ...bends(JSON.parse(JSON.stringify(a)), m) }) }), up: () => true, trunks: () => [], open() {}, close() {}, heard() {} })
  land.secret = KEY[who]; land.map = () => el('canvas'); land.account = { root: el('div'), opens() {} }; land.show(HOME)
  for (let i = 0; i < 400 && !(land.chained && land.book); i++) await wait(5)
  const p = { land, root, uses: () => kept.set('sunvale.wallet.name', who), text: () => root.textContent, b: key => root.querySelectorAll('button').find(b => b.dataset.key === key), sees: async () => { land.asks({}); await wait(30); land.update(); await wait(30); land.update() } }
  // As the studio does it: the pieces in parts, and then the deed. Whoever waits for Solana asks the office now and then.
  p.does = async (ask, pieces) => {
    v.deeds.asked = []; p.uses(); await p.sees(); if (pieces) await v.parts(who, pieces)
    const looks = setInterval(() => land.asks({}), 10), said = []
    try { await land.pays({ ...ask, ...pieces && { data: pieces } }, word => said.push(word)); return 'done' } catch (e) { return e.message } finally { clearInterval(looks) }
  }
  return p
}
const first = { do: 'build', plot: HOME, at: [0, 0], turn: 0, title: 'Hut', size: SIZE, price: cost }
const only = async v => (await v.asks('ANN', { do: 'works', plot: HOME })).standing[0]
const owns = async v => assert.equal(await v.trades('ANN', { do: 'buy', plot: HOME, price: P.buy * 1e6 }), 'done')

test('built, moved, handed to another one’s hands, changed by them, packed away and taken down: one signature each', async () => {
  const v = await village(); await owns(v); const a = await page(v, 'ANN'), b = await page(v, 'BEN'), { ANN: w } = wallets, before = w.asked
  assert.equal(await a.does(first, data), 'done'); assert.equal(w.asked, before + 1); await v.calm()
  const it = await only(v), its = { work: it.work, asset: it.asset, was: it.title }; assert.ok(it.asset); assert.equal(it.title, 'Hut')
  assert.equal(await a.does({ do: 'move', ...its, plot: HOME, at: [0.5, 0.5], turn: 2, title: 'Hut by the gate' }), 'done'); const moved = await only(v); assert.deepEqual([moved.at, moved.turn, moved.title], [[0.5, 0.5], 2, 'Hut by the gate'])
  // Ben may not, until Ann says so.
  const his = { do: 'move', ...its, was: 'Hut by the gate', plot: HOME, at: [0, 0], turn: 0, title: 'Hut by the gate' }
  assert.equal(await b.does(his), 'not yours'); await b.sees(); assert.ok(!may(b.land.state(P)))
  assert.equal(await a.does({ do: 'editors', ...its, editors: [BEN.at] }), 'done'); await b.sees(); assert.ok(may(b.land.state(P))); assert.ok(!holds(b.land.state(P)))
  b.land.builds = id => { b.in = id }; b.land.draw(); assert.equal(b.b('build').textContent, 'Change what you may change'); b.b('build').onclick(); assert.equal(b.in, HOME)
  assert.equal(await b.does(his), 'done'); assert.deepEqual((await only(v)).at, [0, 0])
  assert.equal(await b.does({ ...his, plot: null }), 'not yours')
  const had = v.net.has.get(ANN.at); assert.equal(await a.does({ ...his, plot: null }), 'done'); assert.equal(await only(v), undefined)
  assert.equal(await a.does({ do: 'scrap', work: its.work, asset: its.asset }), 'done'); assert.ok(v.net.has.get(ANN.at) > had, 'its deposit comes back'); assert.equal(Object.keys(v.office.book.works).length, 0)
})

test('an office that lies about a building never gets its paper to the wallet, and a wallet that signs another one gets nowhere', async () => {
  const v = await village(); await owns(v); let bends = null
  const a = await page(v, 'ANN', (x, m) => { if (m.do === 'paper' && x.paper && bends) x = bends(x); return x }), { ANN: w } = wallets
  assert.equal(await a.does(first, data), 'done'); await v.calm(); const it = await only(v), its = { work: it.work, asset: it.asset, was: it.title }, { asked } = w, sent = v.net.sent.length, other = await press(BALL)
  // The same paper for something else: another place, another list, another design, another price.
  const asks = [
    [{ do: 'move', ...its, plot: HOME, at: [0.5, 0], turn: 0, title: 'Hut' }, null, { at: [0.5, 0.5] }], [{ do: 'move', ...its, plot: HOME, at: [0.5, 0], turn: 0, title: 'Hut' }, null, { title: 'Mine now' }], [{ do: 'editors', ...its, editors: [BEN.at] }, null, { editors: [CLEO.at] }]
  ]
  for (const [ask, pieces, lie] of asks) {
    const { paper } = await v.asks('ANN', { do: 'paper', ask: { ...ask, ...lie } }); assert.ok(paper?.tx); bends = x => ({ ...x, paper: { ...x.paper, tx: paper.tx } })
    assert.equal(await a.does(ask, pieces), 'other paper')
  }
  // What the office says beside the paper is believed just as little.
  const change = { do: 'build', ...its, plot: HOME, at: [0, 0], turn: 0, title: 'Hut', size: SIZE, price: dearer(hut.parts, weigh(BALL, SIZE).parts) }
  for (const facts of [f => ({ ...f, asset: CLEO.at }), () => null]) { bends = x => ({ ...x, paper: { ...x.paper, facts: facts(x.paper.facts) } }); assert.equal(await a.does(change, other), 'other paper') }
  // The same change at twice its price, or with other pieces.
  for (const lie of [{ sum: change.price * 2 }, { plan: await planOf(data, SIZE) }]) {
    await v.parts('ANN', other); const { paper } = await v.asks('ANN', { do: 'paper', ask: change }); assert.ok(paper?.facts)
    const step = await deedOf({ ...paper.facts, do: 'rebuild', who: ANN.at, sum: change.price, plan: await planOf(other, SIZE), place: placeOf(change), ...lie }); bends = x => ({ ...x, paper: { ...x.paper, tx: base64(transaction({ payer: ANN.at, steps: [step], blockhash: readTransaction(bytes(x.paper.tx)).blockhash })) } })
    assert.equal(await a.does(change, other), 'other paper')
  }
  // One more word slipped into it: money for somebody.
  bends = x => { const t = readTransaction(bytes(x.paper.tx)); return { ...x, paper: { ...x.paper, tx: base64(transaction({ payer: ANN.at, blockhash: t.blockhash, steps: [...t.steps, { program: '11111111111111111111111111111111', keys: [{ address: ANN.at, signs: true, writes: true }, { address: CLEO.at, signs: false, writes: true }], data: Uint8Array.of(2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) }] })) } } }
  assert.equal(await a.does({ do: 'scrap', work: its.work, asset: its.asset }), 'other paper')
  assert.equal(w.asked, asked); assert.equal(v.net.sent.length, sent)
  bends = null; const { paper } = await v.asks('ANN', { do: 'paper', ask: { do: 'editors', ...its, editors: [CLEO.at] } }); w.bends = () => bytes(paper.tx)
  assert.equal(await a.does({ do: 'editors', ...its, editors: [BEN.at] }), 'wallet changed'); w.bends = tx => tx; assert.equal(v.net.sent.length, sent)
})

test('the button asks Solana itself: piece for piece the same, or not', async () => {
  const v = await village(); await owns(v); const a = await page(v, 'ANN'); assert.equal(await a.does(first, data), 'done'); let it = await only(v), calls = []
  const fetch = (url, m) => { assert.equal(url, 'https://api.devnet.solana.com'); calls.push(JSON.parse(m.body).method); return v.net.fetch(url, m) }, asks = (bends = {}) => checks({ ...it, plot: HOME, ...bends }, bends.data ?? it.data, fetch)
  await v.calm(); it = await only(v); const is = await asks()
  assert.equal(is.how, 'same'); assert.equal(is.owner, ANN.at); assert.equal(is.record.maker, ANN.at); assert.deepEqual([...new Set(calls)], ['getMultipleAccounts'])
  for (const lie of [{ data: await press(BALL) }, { title: 'Palace' }, { at: [1, 0] }, { turn: 1 }, { size: [6.4, 9, 5.4] }, { plot: PLOTS[1].id }]) assert.equal((await asks(lie)).how, 'other', JSON.stringify(lie).slice(0, 60))
  assert.equal((await asks({ asset: CLEO.at })).how, 'none')
  await assert.rejects(checks(it, it.data, async () => new Response('{"error":{"code":429}}')))
  // And as one sees it.
  const real = globalThis.fetch, had = new Map(), draws = []; globalThis.fetch = fetch
  const box = () => proof({ ...it, plot: HOME }, { kept: had, pieces: async () => ({ ...it, plot: HOME }), draws: () => draws.push(1) })
  assert.equal(box().textContent, 'Check on Solana'); await box().querySelector('button').onclick(); assert.match(box().textContent, /piece for piece.*Owner: .*version 1/); assert.equal(box().querySelectorAll('a').length, 3); assert.equal(draws.length, 2)
  globalThis.fetch = async () => { throw Error('no line') }; await box().querySelector('button').onclick(); assert.match(box().textContent, /does not answer/); globalThis.fetch = real
  // While its pieces are still on their way it says so.
  const u = await village(); u.buildings.writes = async () => {}; await owns(u); assert.ok(['done', 'writing'].includes(await u.builds('ANN', { title: 'Hut', size: SIZE, price: cost, parts: HUT }))); const now = (await u.asks('ANN', { do: 'works', plot: HOME })).standing[0]
  const half = await checks({ ...now, plot: HOME }, now.data, u.net.fetch); assert.ok(['writing', 'same'].includes(half.how), half.how)
})

test('on the sheet of a plot everybody sees what stands there, and can check it', async () => {
  const v = await village(); await owns(v); const a = await page(v, 'ANN'); assert.equal(await a.does(first, data), 'done'); await v.calm()
  const c = await page(v, 'CLEO'); await wait(60); await c.sees(); assert.ok(c.text().includes('Hut'), c.text().slice(-500)); const b = c.root.querySelectorAll('button').find(b => b.dataset.key?.startsWith('proof ')); assert.equal(b?.textContent, 'Check on Solana'); assert.equal(c.b('build'), undefined)
})
