// The private mirror, from a click through the referee to a made-up chain and back. Nothing here contacts a network.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { opens, document } from './page.js'
import { opens as fitting, tidy, without } from '../src/character/looks.js'
import { base64, bytes } from '../src/game/chain.js'
import { purse } from './devnet.js'
import { stylenet } from './stylenet.js'
import { Tailor } from '../server/tailor.js'
import { Solana } from '../server/solana.js'

opens(); fitting()
const { Boutique } = await import('../src/boutique.js'), { Closet } = await import('../src/closet.js'), [ANN, BEN] = [11, 12].map(purse)
const next = () => new Promise(r => setImmediate(r))
async function mirror(who = ANN) {
  const v = { time: 1.8e9, signs: 0, worn: [], previews: [], posts: 0 }, clock = () => v.time, sleep = async s => { v.time += s; await next() }
  const net = v.net = await stylenet({ wallets: [ANN.at, BEN.at], clock })
  const tailor = v.tailor = new Tailor({ chain: new Solana({ fetch: net.fetch, clock, sleep }), clock })
  const closet = v.closet = {
    panel: document.createElement('div'), look: tidy({ back: 'cape' }), get wish() { return this.look }, preview: look => v.previews.push(look), show() {},
    allows(owns) { this.look = without(this.look, id => owns[id]) }, set(look) { this.look = look; v.worn.push(look) }
  }
  const land = v.land = { up: () => !v.down, book: { wallet: who?.at ?? null }, async wants(m) {
    if (m.what === 'post') v.posts++
    const a = await tailor.hears(land.book.wallet, m, 'here')
    if (a.no) throw Error(a.no)
    if (a.paper) v.bend?.(a.paper)
    return a
  } }
  const shop = v.shop = new Boutique(closet, land, () => { v.connect = true }, async (tx, who) => {
    v.signs++; assert.equal(who, ANN.at)
    return v.sign ? v.sign(tx) : ANN.signs(tx)
  })
  v.opens = async id => { shop.show(id); await shop.refresh() }
  v.found = key => shop.root.querySelectorAll('button').find(b => b.dataset.key === key)
  v.press = key => { const b = v.found(key); assert.ok(b, key + ' in ' + shop.root.textContent); b.onclick() }
  v.writes = to => { const i = shop.input; i.value = to; i.oninput() }
  v.until = async check => {
    const end = Date.now() + 5000
    while (!check() && Date.now() < end) { await next(); if (!shop.busy && shop.waiting) await shop.refresh() }
    assert.ok(check(), shop.root.textContent)
  }
  return v
}

test('the fitting is private, and closing it puts the free outfit back', async () => {
  const v = await mirror(null)
  await v.opens('royal')
  assert.equal(v.previews.at(-1).back, 'royal'); assert.equal(v.closet.look.back, 'cape'); assert.equal(v.worn.length, 0)
  assert.match(v.shop.root.textContent, /44 of 50 left/); assert.ok(!v.found('wear') && !v.found('buy'))
  v.press('connect'); assert.ok(v.connect); v.press('back')
  assert.equal(v.previews.at(-1).back, 'cape'); assert.equal(v.signs, 0)
})

test('two clicks to buy and two to give, and changing the recipient cancels the confirmation', async () => {
  const v = await mirror()
  await v.opens('royal'); v.press('buy'); assert.equal(v.signs, 0); assert.match(v.shop.root.textContent, /Confirm 0.05 test SOL/)
  v.press('buy'); await v.until(() => v.found('wear')); assert.equal(v.signs, 1)
  assert.match(v.shop.root.textContent, /No. 7 of 50/); v.press('wear'); assert.equal(v.worn.at(-1).back, 'royal')
  await v.opens('royal'); v.press('give'); v.writes(ANN.at); assert.ok(!v.found('hand'))
  v.writes(BEN.at); v.press('hand'); assert.equal(v.signs, 1); v.writes(''); assert.ok(!v.found('hand'))
  v.writes(BEN.at); assert.equal(v.found('hand').textContent, 'Send gift')
  v.press('hand'); v.press('hand'); await v.until(() => v.shop.message === 'Gift sent.')
  assert.equal(v.signs, 2); assert.equal(v.net.owned.get('royal ' + BEN.at), 7); assert.equal(v.closet.look.back, 'none')
  v.land.book.wallet = BEN.at; v.shop.identify(); await v.shop.refresh(); assert.equal(v.shop.owns.royal, 7)
  v.land.book.wallet = null; v.shop.identify(); assert.ok(!v.found('wear'))
})

test('no sale when paused, sold out or unavailable, and a gift still works during a pause', async () => {
  const v = await mirror()
  v.net.pieces.royal.sold = 50; v.net.pieces.pilot.sale = false; v.net.owned.set('medal ' + ANN.at, 2)
  await v.opens('royal'); assert.match(v.shop.root.textContent, /Sold out/); assert.ok(!v.found('buy'))
  await v.opens('pilot'); assert.match(v.shop.root.textContent, /Off sale/)
  v.net.shut = true; v.time += 60; await v.opens('dragon'); assert.match(v.shop.root.textContent, /paused/)
  await v.opens('medal'); assert.ok(v.found('give'))
  v.net.silent = true; v.time += 100; await v.shop.refresh(); assert.ok(v.found('wear') && !v.found('give'))
  await v.opens('dragon'); assert.ok(!v.found('buy')); assert.equal(v.signs, 0)
})

test('a different order never reaches the wallet and a changed signature request never leaves the page', async () => {
  const v = await mirror()
  await v.opens('royal')
  const change = tx => { tx[tx.length - 8] ^= 1; return tx }
  v.bend = paper => { paper.tx = base64(change(bytes(paper.tx))) }
  v.press('buy'); v.press('buy'); await v.until(() => !v.shop.busy)
  assert.match(v.shop.message, /different/); assert.equal(v.signs, 0)
  v.bend = null; v.sign = tx => ANN.signs(change(tx))
  v.press('buy'); v.press('buy'); await v.until(() => !v.shop.busy)
  assert.match(v.shop.message, /changed/); assert.equal(v.signs, 1); assert.equal(v.posts, 0)
  v.sign = () => { throw Error('refused') }; v.press('buy'); v.press('buy'); await v.until(() => !v.shop.busy)
  assert.match(v.shop.message, /said no/); assert.equal(v.posts, 0)
})

test('leaving a fitting or switching wallets while waiting discards the reply', async () => {
  const v = await mirror()
  for (const action of [() => v.press('back'), () => { v.land.book.wallet = BEN.at; v.shop.identify() }]) {
    await v.opens('royal')
    let finish
    v.sign = tx => new Promise(r => { finish = () => r(ANN.signs(tx)) })
    v.press('buy'); v.press('buy'); await v.until(() => finish)
    action(); finish(); await next(); await next()
    assert.equal(v.posts, 0)
  }
})

test('who stood on a button stands on it after the shop has looked again', async () => {
  const v = await mirror()
  document.body.append(v.closet.panel); await v.opens('royal'); v.found('back').focus(); await v.shop.refresh()
  assert.equal(document.activeElement, v.found('back')); v.closet.panel.remove()
})

test('the closet keeps a piece in mind until its owner is known, whatever else is changed meanwhile', () => {
  const told = [], closet = Object.assign(Object.create(Closet.prototype), { wish: tidy({ back: 'royal' }), look: without(tidy({ back: 'royal' })), owns: {}, draw() {}, wear: look => told.push(look.back) })
  closet.set({ ...closet.wish, hat: 'cap' })
  assert.equal(closet.look.back, 'none'); assert.equal(JSON.parse(localStorage.getItem('sunvale.look')).back, 'royal')
  closet.allows({ royal: 7 }); assert.equal(closet.look.back, 'royal'); assert.equal(closet.look.hat, 'cap')
  closet.allows({}); assert.equal(closet.look.back, 'none'); assert.deepEqual(told, ['none', 'royal', 'none'])
})

test('nothing of the boutique is fetched while the switch is off', () => {
  const src = new URL('../src/', import.meta.url), names = readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js')), read = f => readFileSync(new URL(f, src), 'utf8')
  assert.deepEqual(names.filter(f => read(f).includes("boutique.js'")), ['main.js'])
  assert.match(read('main.js'), /^if \(STYLE\) import\('\.\/boutique\.js'\)/m)
})
