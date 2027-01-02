// The sheet of the land office when land is on Solana, from the button to the chain and back: the page with a stand-in wallet,
// the office, and a made-up Devnet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { BUDGET, base64, bytes } from '../src/game/chain.js'
import { transaction } from '../src/game/pot.js'
import { plotAt, readDeed, say } from '../src/game/deeds.js'
import { PLOTS } from '../src/world/plots.js'
import { Office, who } from '../server/land.js'
import { document, opens } from './page.js'
import { ANN, BEN, CLEO, KEY, PAGE, POOR, WHO, village } from './village.js'

const { kept, window } = opens({ origin: PAGE }), { Land, el } = await import('../src/land.js'), P = PLOTS[0], LIST = { buy: P.buy / 1000, rent: P.day / 1000 }
const wait = ms => new Promise(r => setTimeout(r, ms))
// A wallet for each. `how`: what it does when it is asked to sign.
const wallets = Object.fromEntries(Object.entries(WHO).map(([name, w]) => {
  const chains = ['solana:mainnet', 'solana:devnet'], account = { address: w.at, chains, features: ['solana:signMessage', 'solana:signTransaction'] }, it = { how: 'good', asked: 0, seen: null, others: null }
  const signs = async ({ transaction: tx, chain }) => {
    it.asked++; it.seen = tx; assert.equal(chain, 'solana:devnet')
    if (it.how === 'no') throw Error('User rejected the request.')
    if (it.how === 'mute') await new Promise(r => { it.wakes = r })
    return [{ signedTransaction: it.how === 'other' ? w.signs(typeof it.others === 'function' ? it.others(it.tip) : it.others) : w.signs(tx) }]
  }
  it.wallet = { name, chains, accounts: [account], features: { 'standard:connect': { connect: async () => ({ accounts: [account] }) }, 'solana:signMessage': { signMessage() {} }, 'solana:signTransaction': { signTransaction: signs } } }
  window.addEventListener('wallet-standard:app-ready', ({ detail }) => detail.register(it.wallet))
  return [name, it]
}))
// One player's page. `uses`: this player's wallet is the one used last; the tests have one browser for all.
function page(office, who, bends = a => a) {
  const root = el('section'), v = { root, up: true, done: [] }; root.id = 'land'; document.body.append(root)
  const land = v.land = new Land(root, { send: m => { if (v.up) setImmediate(async () => { const a = await office.hears(JSON.parse(JSON.stringify(m)), who[0] + who.slice(1).toLowerCase(), 'home of ' + who); land.hears({ t: 'land', n: m.n, ...bends(JSON.parse(JSON.stringify(a)), m) }) }) }, up: () => v.up, trunks: () => [], open() {}, close() {}, heard: what => v.done.push(what) })
  land.secret = KEY[who]; land.map = () => el('canvas'); land.account = { root: el('div'), opens() { v.connects = true } }
  v.uses = () => kept.set('sunvale.wallet.name', who)
  v.text = () => root.textContent; v.said = () => root.querySelector('.said')?.textContent ?? ''
  v.b = key => root.querySelectorAll('button').find(b => b.dataset.key === key)
  v.press = key => { const b = v.b(key); assert.ok(b && !b.disabled, `no button ${key} in ${v.text().slice(-400)}`); b.onclick() }
  v.writes = (key, text) => { const i = land.fields.get(key); i.focus(); i.value = text; i.setSelectionRange(text.length, text.length); i.oninput() }
  v.until = async (word, seconds = 5) => { for (const t = Date.now(); Date.now() - t < seconds * 1000; await wait(5)) { if (v.said().includes(word)) return; land.last = -1e9; land.update() } assert.fail(`not “${word}” but “${v.said()}”`) }
  v.opens = async (id = P.id) => { land.show(id); for (let i = 0; i < 400 && !(land.chained && land.book); i++) await wait(5); await wait(20); land.update() }
  return v
}

test('from the button to the chain: bought, offered, rented by another, given away', async () => {
  const v = await village(), a = page(v.office, 'ANN'), b = page(v.office, 'BEN'), at = await plotAt(P.id)
  await a.opens(); await b.opens(); a.uses()
  assert.ok(a.land.chained); assert.match(a.text(), /for test money/); assert.match(a.text(), /It is worth nothing/); assert.doesNotMatch(a.text(), /token/)
  assert.equal(a.b('buy').textContent, `Buy it for ${LIST.buy} test SOL`); a.press('buy'); assert.equal(wallets.ANN.asked, 0); assert.match(a.b('buy').textContent, /^Yes, buy it/); a.press('buy')
  await a.until('is yours. Welcome home'); assert.equal(v.net.plots[P.id].owner, ANN.at); assert.equal(wallets.ANN.asked, 1); assert.deepEqual(a.done, ['buy'])
  // Anybody can look at what the chain has kept of it, at somebody else's.
  assert.ok(a.root.querySelectorAll('a').some(l => l.href === `https://explorer.solana.com/address/${at}?cluster=devnet` && l.rel === 'noopener'))
  // Two prices, by hand. What is no price cannot be pressed; who writes writes on while the sheet is drawn anew.
  assert.equal(a.b('offer').textContent, 'Not on offer'); assert.ok(a.b('offer').disabled)
  for (const wrong of ['9', '0.0001', 'x', '-1', '1e3']) { a.writes('sale', wrong); assert.ok(a.b('offer').disabled, wrong); assert.match(a.text(), /0\.001 to 5/) }
  a.writes('sale', '0.3'); a.writes('rent', '0.002'); a.land.draw(); assert.equal(document.activeElement, a.land.fields.get('rent')); assert.equal(a.b('offer').textContent, 'Put it on offer'); a.press('offer'); await a.until('is on offer')
  assert.equal(v.net.plots[P.id].sale, 3e8); assert.equal(v.net.plots[P.id].rent, 2e6)
  await b.until(''); b.uses(); b.land.asks({}); await wait(30); b.land.update(); b.press('Days less'); assert.match(b.b('rent').textContent, /Rent for 0\.012 test SOL/); b.press('rent'); assert.equal(b.b('rent').textContent, 'Yes, for 0.012 test SOL'); b.press('rent'); await b.until('is yours for 6 days')
  // While it is let nobody gives it away.
  a.uses(); a.land.asks({}); await wait(30); a.land.update(); assert.equal(a.b('give'), undefined); assert.match(a.text(), /Ben rents it/)
  v.time += 7 * 86400; await v.deeds.looks(); a.land.asks({}); await wait(30); a.land.update()
  a.press('give'); a.writes('to', 'nobody'); assert.match(a.text(), /no address/); assert.equal(a.b('hand'), undefined); a.writes('to', ANN.at); assert.match(a.text(), /your own wallet/)
  a.writes('to', CLEO.at); assert.match(a.text(), /Nobody can bring it back/); assert.ok(a.text().includes(CLEO.at)); a.press('hand'); a.press('hand'); await a.until('in other hands'); assert.equal(v.net.plots[P.id].owner, CLEO.at); assert.equal(a.b('offer'), undefined)
})

test('a yes holds for the price it was said to, not for the next one', async () => {
  const v = await village(), a = page(v.office, 'ANN'), { ANN: w } = wallets, before = w.asked; await a.opens(); a.uses()
  a.press('buy'); assert.match(a.b('buy').textContent, /^Yes, buy it/)
  const s = a.land.book.plots[P.id]
  a.land.book.plots[P.id] = { ...a.land.state(P), ...s, sale: 15e8, turn: (s?.turn ?? 0) + 1 }; a.land.draw()
  assert.equal(a.b('buy').textContent, 'Buy it for 1.5 test SOL'); a.press('buy'); assert.equal(a.b('buy').textContent, 'Yes, buy it for 1.5 test SOL'); assert.equal(w.asked, before)
})

test('a wallet that says no, is silent, or signs something else: nothing is sent', async () => {
  const v = await village(), a = page(v.office, 'ANN'), { ANN: w } = wallets; await a.opens(); a.uses()
  const buys = () => { a.press('buy'); a.press('buy') }
  w.how = 'no'; buys(); await a.until('You said no in the wallet')
  w.how = 'mute'; buys(); await a.until('Your wallet asks you now'); assert.ok(a.b('buy').disabled); a.press('Stop waiting'); assert.equal(a.said(), ''); w.how = 'good'; w.wakes(); await wait(50); assert.equal(a.said(), '')
  const at = await plotAt(P.id), { blockhash } = readDeed(w.seen)
  w.how = 'other'; w.others = transaction({ payer: ANN.at, steps: [say.buy({ buyer: ANN.at, at, seller: v.net.TREASURY, purse: v.net.TREASURY, turn: 0, most: P.buy * 1e6 + 1 })], blockhash }); buys(); await a.until('Your wallet changed the paper')
  // A tip that costs more than the whole village, and one of a size that is usual.
  const buy = say.buy({ buyer: ANN.at, at, seller: v.net.TREASURY, purse: v.net.TREASURY, turn: 0, most: P.buy * 1e6 }), pays = n => ({ program: BUDGET, keys: [], data: Uint8Array.of(3, ...new Uint8Array(new BigUint64Array([BigInt(n)]).buffer)) })
  v.time += 61; w.others = n => { const { blockhash } = readDeed(w.seen); return transaction({ payer: ANN.at, steps: [pays(n), buy], blockhash }) }
  w.tip = 1e9; buys(); await a.until('too high a priority fee')
  w.tip = 4e5; assert.equal(v.net.sent.length, 0); buys(); await a.until('Welcome home'); assert.equal(v.net.sent.length, 1); w.how = 'good'
})

test('an office that lies never gets its paper to the wallet', async () => {
  const v = await village(), at = await plotAt(P.id), other = await plotAt(PLOTS[1].id), good = { buyer: ANN.at, at, seller: v.net.TREASURY, purse: v.net.TREASURY, turn: 0, most: P.buy * 1e6 }
  const papers = [say.buy({ ...good, most: 4e9 }), say.buy({ ...good, at: other }), say.buy({ ...good, turn: 1 }), say.give({ owner: ANN.at, at, turn: 0, to: BEN.at }), say.rent({ ...good, days: 30 }), [{ program: BUDGET, keys: [], data: Uint8Array.of(2, 64, 13, 3, 0) }, say.buy(good)]] // and the right one with a word about its work beside it, which is the wallet's own to say
  let lie = null; const a = page(v.office, 'ANN', (x, m) => { if (m.do === 'paper' && x.paper) x.paper.tx = base64(transaction({ payer: ANN.at, steps: lie, blockhash: readDeed(bytes(x.paper.tx)).blockhash })); return x })
  await a.opens(); a.uses(); const { asked } = wallets.ANN
  for (const step of papers) { v.deeds.asked = []; lie = [step].flat(); a.press('buy'); a.press('buy'); await a.until('your wallet never saw it') }
  assert.equal(wallets.ANN.asked, asked); assert.equal(v.net.sent.length, 0)
})

test('two want the same, the purse is empty, Solana rests or is silent: it is said in words', async () => {
  const v = await village(), a = page(v.office, 'ANN'), b = page(v.office, 'BEN'), c = page(v.office, 'POOR')
  await a.opens(); await b.opens(); await c.opens()
  a.uses(); a.press('buy'); a.press('buy'); await a.until('Welcome home'); b.uses(); b.press('buy'); if (b.b('buy')) { b.press('buy'); await b.until('not on offer any more') }; assert.equal(v.net.plots[P.id].owner, ANN.at)
  c.land.picks(PLOTS[1]); c.land.draw(); c.uses(); c.press('buy'); c.press('buy'); await c.until('not enough test SOL'); assert.ok(c.root.querySelectorAll('a').some(l => l.href === 'https://faucet.solana.com'))
  v.net.paused = true; await v.later(20); await c.opens(PLOTS[1].id); assert.match(c.text(), /rest at the moment/); assert.equal(c.b('buy'), undefined); assert.match(c.text(), new RegExp(`To buy: ${PLOTS[1].buy / 1000} test SOL`))
  // Who lives somewhere already is told that the time can not be made longer now, and that it is not made shorter.
  v.net.paused = false; await v.later(20); assert.equal(await v.trades('BEN', { do: 'rent', plot: PLOTS[1].id, days: 2, price: PLOTS[1].day * 1e6 }), 'done'); v.net.paused = true; await v.later(20)
  b.uses(); await b.opens(PLOTS[1].id); b.land.asks({}); await wait(30); b.land.update(); assert.match(b.text(), /nobody can stay longer just now. What you have paid for stays yours/); assert.equal(b.b('rent'), undefined); assert.equal(await v.trades('BEN', { do: 'rent', plot: PLOTS[1].id, days: 1, price: PLOTS[1].day * 1e6 }), 'paused')
  v.net.silent = true; v.time += 61; await a.opens(); assert.match(a.text(), /Solana does not answer/); assert.match(a.text(), /Yours/); assert.equal(a.b('offer'), undefined)
  v.net.silent = v.net.paused = false; await v.later(700); await a.opens(); assert.ok(a.b('offer')); assert.doesNotMatch(a.text(), /does not answer/)
})

test('the page goes while Solana writes, and comes back to the end of it', async () => {
  const v = await village(), a = page(v.office, 'ANN'); await a.opens(); a.uses(); v.net.holds = v.slow = true
  a.press('buy'); a.press('buy'); await a.until('Solana is writing it down'); assert.ok(a.b('buy').disabled)
  const again = page(v.office, 'ANN'); await again.opens(); await again.until('Solana is writing it down'); v.net.holds = v.slow = false; await again.until('Welcome home')
})

test('without a wallet there is the way to one, and who was here before is told what becomes of their land', async () => {
  const v = await village({ joined: false }), a = page(v.office, 'NONE'); await a.opens()
  assert.equal(a.b('buy'), undefined); assert.match(a.text(), /To buy/); a.press('connect'); assert.ok(a.connects)
  Object.assign(v.office.book, { owners: { [who(KEY.NONE)]: { name: 'None' } }, plots: { [P.id]: { owner: who(KEY.NONE), guest: null, until: 0 } } })
  v.net.plots[P.id] = { turn: 1, owner: null, guest: null, until: 0, sale: 0, rent: 0 }; await v.later(20); a.land.purse = false; await a.opens()
  assert.match(a.text(), /since before land was kept on Solana/); assert.equal(a.b('connect').textContent, 'Connect a wallet to keep it'); assert.equal(a.b('offer'), undefined)
})

test('without the office speaking of Solana nothing of it is fetched, and nothing is for sale', async () => {
  const o = new Office({ clock: () => 1.8e9 }); clearInterval(o.looks); const a = page(o, 'ANN'); a.land.show(P.id); await wait(50); a.land.update()
  assert.equal(a.land.chained, undefined); assert.equal(a.b('buy'), undefined); assert.equal(a.b('rent'), undefined)
  // Only the one place in land.js fetches it, and only when the office speaks of a chain.
  const src = new URL('../src/', import.meta.url), names = readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js')), whose = names.filter(f => /['/](deedsheet|deeds|pot)\.js'/.test(readFileSync(new URL(f, src), 'utf8')))
  // The prizes of a Cup Night read the same kind of paper; they come the same way, and only when a night has some.
  assert.deepEqual(whose.sort(), ['boutique.js', 'deedsheet.js', 'game/buildings.js', 'game/deeds.js', 'game/wares.js', 'land.js', 'prizes.js']); assert.doesNotMatch(readFileSync(new URL('land.js', src), 'utf8'), /^import .*deed/m)
  assert.ok(names.every(f => !/^import .*game\/buildings\.js'/m.test(readFileSync(new URL(f, src), 'utf8')) || ['proof.js', 'studio.js'].includes(f)))
  assert.ok(names.every(f => !/^import .*['/]prizes\.js'/m.test(readFileSync(new URL(f, src), 'utf8'))))
})
