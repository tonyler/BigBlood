// A wallet instead of a browser, and land paid for on the Chihuahua test network. The network here is a stand-in
// that answers as the real one does; nothing in this file leaves the computer.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createHmac } from 'node:crypto'
import { getPublicKey, hashes, sign } from '@noble/secp256k1'
import * as chain from '../src/game/chain.js'
import { Book, DAY, HELD, START } from '../src/game/land.js'
import { PLOTS } from '../src/world/plots.js'
import { Chain, signed, walletOf } from '../server/chain.js'
import { Office, who } from '../server/land.js'

const sha = b => new Uint8Array(createHash('sha256').update(b).digest()), T = 1.8e9, [one, two] = PLOTS, KEY = n => n.toString(16).padStart(32, '0'), TX = n => n.toString(16).toUpperCase().padStart(64, '0')
hashes.sha256 = sha; hashes.hmacSha256 = (k, m) => new Uint8Array(createHmac('sha256', k).update(m).digest())
const wallet = n => { const secret = new Uint8Array(32).fill(n), key = getPublicKey(secret, true); return { key: chain.base64(key), at: walletOf(key), signs: doc => chain.base64(sign(sha(chain.amino(doc)), secret, { prehash: false })) } }
const letter = (w, you, at) => ({ key: w.key, at, signature: w.signs(chain.plainDoc(w.at, chain.letter(you, at))) })
const ANN = wallet(1), BEN = wallet(2)
// The network: payments that happened, by their number.
const net = (paid = new Map(), name = chain.CHAIN) => Object.assign(new Chain('http://net', { wait: 1, ask: async url => {
  const p = url.slice(10), found = p.endsWith('node_info') ? { default_node_info: { network: name } } : paid.get(p.split('/').at(-1))
  return { ok: !!found, status: found ? 200 : 404, json: async () => found }
} }), { up: true, happens(tx, { from, to, amount, memo }, more = {}) { paid.set(tx, { tx: { body: { messages: [{ '@type': '/cosmos.bank.v1beta1.MsgSend', from_address: from, to_address: to, amount: [{ denom: chain.DENOM, amount }] }], memo } }, tx_response: { code: 0, txhash: tx, height: '7', ...more } }) } })
const desk = () => { const c = net(), o = new Office({ chain: c, clock: () => o.now }); o.now = T; return Object.assign(o, { asks: (n, m, name = 'P' + n) => o.hears({ key: KEY(n), ...m }, name), signs: (n, w) => o.asks(n, { do: 'sign', ...letter(w, who(KEY(n)), o.now), key: KEY(n), pubkey: w.key }) }) }

test('addresses are those of the network, and a slip of the pen is noticed', () => {
  assert.ok(chain.isAddress(chain.HOUSE_WALLET)); assert.ok(chain.isAddress(ANN.at)); assert.match(ANN.at, /^chihuahua1[a-z0-9]{38}$/)
  for (const bad of ['', null, 'sunvale', ANN.at.slice(0, -1), ANN.at.slice(0, -1) + (ANN.at.endsWith('q') ? 'p' : 'q'), 'cosmos1' + ANN.at.slice(10), ANN.at.toUpperCase()]) assert.ok(!chain.isAddress(bad), bad)
})
test('a payment is written down as the network wants it', () => {
  // The real test network took a payment of this very form on 31 December 2026.
  const doc = chain.sendDoc({ from: ANN.at, to: chain.HOUSE_WALLET, amount: chain.coins(380), memo: chain.memo('a<b'), gas: 134400, fee: 67200000, number: '18204943060953645028', sequence: 300 })
  assert.equal(chain.coins(1000), '10000000000000')
  assert.match(new TextDecoder().decode(chain.amino(doc)), /^\{"account_number":"18204943060953645028","chain_id":"woofnet-6","fee":\{"amount":\[\{"amount":"67200000","denom":"uhuahua"\}\],"gas":"134400"\},"memo":"Sunvale land a\\u003cb","msgs"/)
  const raw = chain.sealed(doc, chain.bytes(ANN.key), new Uint8Array(64)), text = Buffer.from(raw).toString('latin1')
  for (const word of ['/cosmos.bank.v1beta1.MsgSend', ANN.at, chain.HOUSE_WALLET, 'Sunvale land a<b', '/cosmos.crypto.secp256k1.PubKey']) assert.ok(text.includes(word), word)
  assert.ok(text.includes(String.fromCharCode(0x18, 0xac, 0x02)), 'its place in the row'); assert.ok(text.includes(String.fromCharCode(0x10, 0x80, 0x9a, 0x08)), 'the gas')
})
test('only a wallet that signed for this browser, just now, is believed', () => {
  const good = letter(ANN, 'you', T)
  assert.equal(signed({ ...good, pubkey: good.key }, 'you', T + 60), ANN.at)
  assert.equal(signed({ ...good, pubkey: good.key }, 'me', T), null); assert.equal(signed({ ...good, pubkey: good.key }, 'you', T + 700), null)
  assert.equal(signed({ ...good, pubkey: good.key, at: T + 1 }, 'you', T), null); assert.equal(signed({ ...good, pubkey: BEN.key }, 'you', T), null)
  for (const bad of [{}, { pubkey: 1 }, { ...good, pubkey: '' }, { ...good, pubkey: good.key, signature: '%%' }, { ...good, pubkey: good.key, signature: chain.base64(new Uint8Array(64)) }]) assert.equal(signed(bad, 'you', T), null)
})
test('land goes along to the wallet, and is there in the next browser', () => {
  const o = desk()
  o.asks(1, { do: 'buy', plot: one.id, price: one.buy }); assert.equal(o.asks(1, {}).book.wallet, null)
  const a = o.signs(1, ANN)
  assert.equal(a.done, 'sign'); assert.equal(a.book.wallet, ANN.at); assert.equal(a.book.plots[one.id].mine, 1); assert.equal(a.book.tokens, START - one.buy)
  // A second browser had spent something too. The tokens of the beginning are given only once.
  o.asks(2, { do: 'rent', plot: two.id, days: 5, price: two.day })
  const b = o.signs(2, ANN)
  assert.equal(b.book.tokens, START - one.buy - 5 * two.day); assert.equal(b.book.plots[one.id].mine, 1); assert.equal(b.book.plots[two.id].here, 1)
  assert.equal(o.asks(1, {}).book.tokens, b.book.tokens)
  // Whoever signs out has nothing, and nothing is lost. No new beginning either: the wallet has those tokens.
  const c = o.asks(2, { do: 'leave' })
  assert.equal(c.book.wallet, null); assert.ok(!c.book.plots[one.id].mine); assert.equal(c.book.tokens, 0); assert.equal(o.asks(1, {}).book.plots[one.id].mine, 1)
  assert.equal(o.asks(3, { do: 'sign', ...letter(ANN, 'somebody', T), key: KEY(3), pubkey: ANN.key }).no, 'not signed')
  // It all lasts.
  const again = Book.from(JSON.parse(o.text())); assert.deepEqual(again.links, o.book.links); assert.equal(again.at(one.id, T).owner, ANN.at)
  assert.equal(Book.from({ ...JSON.parse(o.text()), links: { x: 'nobody' } }), null)
})
test('a plot is paid for on the network: once, exactly, and by the right one', async () => {
  const o = desk(), wants = { do: 'order', what: 'buy', plot: one.id, price: one.buy }
  assert.equal(o.asks(1, wants).no, 'no wallet')
  o.signs(1, ANN); o.signs(2, BEN)
  o.chain.up = false; assert.equal(o.asks(1, wants).no, 'away'); o.chain.up = true
  const { order } = o.asks(1, wants)
  assert.deepEqual([order.from, order.to, order.amount], [ANN.at, chain.HOUSE_WALLET, chain.coins(one.buy)]); assert.ok(order.memo.endsWith(order.code))
  // Meanwhile it is kept for Ann.
  assert.equal(o.asks(2, wants).no, 'held'); assert.equal(o.asks(2, { do: 'buy', plot: one.id, price: one.buy }).no, 'held'); assert.equal(o.asks(2, {}).book.plots[one.id].held, 1)
  const pays = (n, tx, code = order.code) => o.asks(n, { do: 'paid', code, tx })
  assert.equal((await pays(1, TX(1))).no, 'unpaid')
  for (const [i, wrong] of [{ amount: chain.coins(one.buy - 1) }, { memo: 'hello' }, { from: BEN.at }, { to: BEN.at }].entries()) { o.chain.happens(TX(10 + i), { ...order, ...wrong }); assert.equal((await pays(1, TX(10 + i))).no, 'wrong') }
  o.chain.happens(TX(20), order, { code: 5 }); assert.equal((await pays(1, TX(20))).no, 'wrong', 'it failed on the network')
  o.chain.happens(TX(2), order)
  assert.equal((await pays(2, TX(2))).no, 'no order', 'it is not Ben who pays')
  const [a, b] = await Promise.all([pays(1, TX(2)), pays(1, TX(2))])
  assert.equal(b.no, 'busy'); assert.equal(a.done, 'paid'); assert.equal(a.did, 'buy'); assert.equal(a.book.plots[one.id].mine, 1); assert.equal(a.book.tokens, START, 'it cost no play tokens')
  assert.equal((await pays(1, TX(2))).no, 'no order'); assert.equal(o.book.deeds.at(-1).at(-1), TX(2))
  // From Ann, Ben rents with coins that go straight to her.
  o.asks(1, { do: 'offer', plot: one.id, sale: null, rent: 7 })
  const r = o.asks(2, { do: 'order', what: 'rent', plot: one.id, days: 3, price: 7 }).order
  assert.equal(r.to, ANN.at); assert.equal(r.amount, chain.coins(21)); assert.equal(o.asks(1, { do: 'offer', plot: one.id, sale: null, rent: 9 }).no, 'held')
  // The referee started anew in between, and the payment still counts.
  o.book = Book.from(JSON.parse(o.text())); o.chain.happens(TX(3), r); await pays(2, TX(3), r.code)
  assert.equal(o.book.at(one.id, T).guest, BEN.at); assert.equal(o.book.at(one.id, T).until, T + 3 * DAY)
})
test('whoever pays too late loses nothing', async () => {
  const o = desk(); o.signs(1, ANN)
  const { order } = o.asks(1, { do: 'order', what: 'buy', plot: one.id, price: one.buy })
  o.now += HELD + 1
  assert.equal(o.asks(3, { do: 'buy', plot: one.id, price: one.buy }).done, 'buy')
  o.chain.happens(TX(4), order)
  const a = await o.asks(1, { do: 'paid', code: order.code, tx: TX(4) })
  assert.equal(a.no, 'late'); assert.equal(a.book.tokens, START + one.buy); assert.equal(o.asks(3, {}).book.plots[one.id].mine, 1)
  // From somebody without a wallet one can only buy for tokens.
  o.asks(3, { do: 'offer', plot: one.id, sale: 50, rent: null }); assert.equal(o.asks(1, { do: 'order', what: 'buy', plot: one.id, price: 50 }).no, 'tokens only')
})
test('signing in and out makes no tokens, and nothing bought is for nothing', () => {
  const o = desk(), all = () => Object.values(o.book.owners).reduce((n, p) => n + p.tokens, 0)
  o.signs(1, ANN)
  for (let n = 0; n < 5; n++) { o.asks(1, { do: 'leave' }); assert.equal(o.asks(1, { do: 'buy', plot: two.id, price: two.buy }).no, 'poor'); assert.equal(o.signs(1, ANN).book.tokens, START) }
  assert.equal(all(), START)
  // With another wallet it begins as any other does.
  o.asks(1, { do: 'leave' }); assert.equal(o.signs(1, BEN).book.tokens, START)
  // Two browsers that have both spent more than half do not fit into one wallet.
  o.asks(1, { do: 'leave' }); o.book.owners[BEN.at].tokens = 100
  assert.equal(o.asks(4, { do: 'buy', plot: one.id, price: one.buy }).done, 'buy')
  const no = o.signs(4, BEN); assert.equal(no.no, 'spent'); assert.equal(no.book.wallet, null); assert.equal(no.book.plots[one.id].mine, 1); assert.equal(no.book.tokens, START - one.buy)
  assert.ok(Book.from(JSON.parse(o.text())))
})
test('of payments that never come only the last few are remembered', () => {
  const o = desk(); o.signs(1, ANN); o.signs(2, BEN)
  const asks = n => o.asks(n, { do: 'order', what: 'buy', plot: [one, two][n - 1].id, price: [one, two][n - 1].buy }).order.code, ben = asks(2)
  let last; for (let n = 0; n < 40; n++) last = asks(1)
  assert.equal(Object.keys(o.book.orders).length, 6); assert.ok(o.book.orders[last].until > o.now); assert.ok(o.book.orders[ben])
})
test('a payment to another player that comes too late moves tokens, and makes none', async () => {
  const o = desk(); o.signs(1, ANN); o.signs(2, BEN)
  const all = () => Object.values(o.book.owners).reduce((n, p) => n + p.tokens, 0)
  o.asks(2, { do: 'buy', plot: one.id, price: one.buy }); o.asks(2, { do: 'offer', plot: one.id, sale: 200, rent: null })
  for (const [n, has, gets] of [[1, 500, 200], [2, 30, 30]]) {
    const { order } = o.asks(1, { do: 'order', what: 'buy', plot: one.id, price: 200 }); o.now += HELD + 1
    o.asks(2, { do: 'offer', plot: one.id, sale: null, rent: null }); o.book.owners[BEN.at].tokens = has
    const was = all(), mine = o.asks(1, {}).book.tokens; o.chain.happens(TX(60 + n), order)
    const a = await o.asks(1, { do: 'paid', code: order.code, tx: TX(60 + n) })
    assert.equal(a.no, 'late'); assert.equal(a.book.tokens, mine + gets); assert.equal(all(), was)
    o.asks(2, { do: 'offer', plot: one.id, sale: 200, rent: null })
  }
})
test('only the test network counts', async () => {
  for (const [name, up] of [[chain.CHAIN, true], ['chihuahua-1', false]]) assert.equal(await net(new Map(), name).looks(), up, name)
  assert.equal(await new Chain().looks(), false); assert.equal(await new Chain('http://net', { ask: async () => { throw Error('away') } }).looks(), false)
})
