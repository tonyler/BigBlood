// What the referee knows about land comes from somebody else's server. Here that server is made up: it is slow, busy, wrong
// and hostile, and the referee must rather know nothing than something wrong, and never fall over.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createPrivateKey, createPublicKey } from 'node:crypto'
import { base58, base64, bytes, unbase58 } from '../src/game/chain.js'
import { SYSTEM } from '../src/game/pot.js'
import { BOOK, PROGRAM, plotAt, readDeed } from '../src/game/deeds.js'
import { Registry } from '../server/registry.js'
import { Solana } from '../server/solana.js'

const A = n => base58(createPublicKey(createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), format: 'der', type: 'pkcs8' })).export({ format: 'der', type: 'spki' }).subarray(12))
const [ADMIN, TREASURY, ANN, BEN, CLEO, HASH] = [1, 2, 3, 4, 5, 50].map(A), HOME = 'sunvale-r-003', SHOP = 'sunvale-c-001', BARE = 'sunvale-h-001', T0 = 1.8e9, DAY = 86400, GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const u64 = n => [...new Uint8Array(new BigUint64Array([BigInt(n)]).buffer)], key = a => a ? [...unbase58(a)] : Array(32).fill(0), unhex = h => [...Buffer.from(h, 'hex')]
const lies = (...d) => ({ owner: PROGRAM, lamports: 643750, executable: false, data: [base64(Uint8Array.from(d.flat())), 'base64'] }), purse = lamports => ({ owner: SYSTEM, lamports, executable: false, data: ['', 'base64'] })
const plot = (id, { turn = 0, owner, sale = 25e7, rent = 5e6, guest, until = 0 } = {}) => lies(unhex('535206fe2e04cee6'), 1, 255, [...Buffer.from(id.padEnd(16, '\0'))], u64(turn), key(owner), u64(sale), u64(rent), key(guest), u64(until))
const book = ({ paused = 0, treasury = TREASURY } = {}) => lies(unhex('9b0caae01efacc82'), 1, 254, paused, key(ADMIN), key(), key(treasury))
const AT = Object.fromEntries(await Promise.all([HOME, SHOP, BARE].map(async id => [id, await plotAt(id)])))

// A chain that does as it is told. `turns.x` bends the answer of the method x, or all with `*`; `asked` is what was asked.
function chain() {
  const c = { time: T0, slot: 1000, asked: [], said: [], turns: {}, lies: { [BOOK]: book(), [AT[HOME]]: plot(HOME), [AT[SHOP]]: plot(SHOP, { turn: 4, owner: ANN, sale: 1e9 }), [ANN]: purse(2e9), [BEN]: purse(2e9) }, settled: null }
  const does = {
    getGenesisHash: () => GENESIS, getLatestBlockhash: () => ({ context: { slot: c.slot }, value: { blockhash: HASH, lastValidBlockHeight: 9 } }),
    getMultipleAccounts: ([at, { commitment }]) => ({ context: { slot: c.slot }, value: at.map(a => (commitment === 'finalized' && c.settled || c.lies)[a] ?? null) }),
  }
  c.fetch = async (url, { body, signal, redirect, method }) => {
    assert.equal(redirect, 'error'); assert.equal(method, 'POST')
    const q = JSON.parse(body); c.asked.push(q)
    const bend = c.turns[q.method] ?? c.turns['*'], a = { jsonrpc: '2.0', id: q.id, result: does[q.method](q.params) }, got = bend ? await bend(a, q, signal) : a
    return got instanceof Response ? got : new Response(typeof got === 'string' ? got : JSON.stringify(got))
  }
  c.goes = (s, slots = Math.round(s * 2.5)) => { c.time += s; c.slot += slots }
  c.reg = new Registry({ ids: [HOME, SHOP, BARE], chain: new Solana({ fetch: c.fetch, clock: () => c.time, wait: .05, sleep: async s => { c.time += s } }), clock: () => c.time, says: x => c.said.push(x) })
  c.many = m => c.asked.filter(q => q.method === m).length
  return c
}

test('reads all plots at once, from Devnet, nearly settled, and then remembers them for a while', async () => {
  const c = chain(), a = await c.reg.look()
  assert.equal(a.known, true); assert.equal(a.slot, 1000); assert.equal(a.book.treasury, TREASURY); assert.deepEqual(Object.keys(a.plots), [HOME, SHOP])
  assert.deepEqual(a.plots[SHOP], { id: SHOP, turn: 4, owner: ANN, sale: 1e9, rent: 5e6, guest: null, until: 0 }); assert.equal(a.plots[HOME].owner, null)
  assert.deepEqual(c.asked.map(q => q.method), ['getGenesisHash', 'getMultipleAccounts']); assert.deepEqual(c.asked[1].params, [[BOOK, AT[HOME], AT[SHOP], AT[BARE]], { commitment: 'confirmed', encoding: 'base64' }])
  c.goes(14); await c.reg.look(); assert.equal(c.asked.length, 2)
  c.goes(2); assert.equal((await c.reg.look()).slot, 1040); assert.equal(c.asked.length, 3); assert.equal(c.asked[2].params[1].minContextSlot, 1000); assert.deepEqual(c.said, [])
})

test('when it does not answer nothing is known, but the last picture stays', async () => {
  const c = chain(); await c.reg.look(); const { last } = c.reg
  c.turns['*'] = () => { throw TypeError('fetch failed') }; c.goes(20)
  const a = await c.reg.look(); assert.equal(a.known, false); assert.deepEqual(a.plots, last.plots); assert.equal(c.reg.last, last); assert.equal(await c.reg.fresh(), null)
  assert.equal(await c.reg.paper(BEN, { plot: HOME, do: 'buy', price: 25e7, turn: 0 }), 'not known'); assert.deepEqual(c.said, ['the chain does not answer: fetch failed'])
  c.turns = {}; c.goes(100); assert.equal((await c.reg.look()).known, true); assert.equal(c.said[1], 'the chain answers again'); assert.equal(c.said.length, 2)
  // And when it never did: an empty picture, and nothing falls over.
  const d = chain(); d.turns['*'] = () => { throw Error('no') }; assert.deepEqual(await d.reg.look(), { known: false, at: 0, slot: 0, book: null, plots: {} }); assert.equal(d.reg.last, null)
})

test('a slow server is not waited for, and a busy one is left alone for as long as it says', async () => {
  const c = chain(); let stopped = false
  c.turns['*'] = (a, q, signal) => new Promise(() => signal.addEventListener('abort', () => { stopped = true }))
  const t = Date.now(); assert.equal((await c.reg.look()).known, false); assert.ok(Date.now() - t < 1000 && stopped); assert.equal(c.reg.why, 'slow')
  // One that begins to speak and never ends, and one that says too much.
  for (const pull of [x => new Promise(() => x.enqueue(new Uint8Array(1))), x => x.enqueue(new Uint8Array(65536))]) { c.goes(300); c.turns['*'] = () => new Response(new ReadableStream({ pull })); assert.equal((await c.reg.look()).known, false) }
  const d = chain(); d.turns['*'] = () => new Response('', { status: 429, headers: { 'retry-after': '120' } })
  await d.reg.look(); assert.equal(d.asked.length, 1)
  for (let i = 0; i < 50; i++) { assert.equal(await d.reg.fresh(), null); await d.reg.look() }
  assert.equal(d.asked.length, 1); d.goes(119); await d.reg.fresh(); assert.equal(d.asked.length, 1); d.goes(2); d.turns = {}; assert.ok(await d.reg.fresh())
  // Without a word about how long it rests longer and longer, but never more than a minute.
  const e = chain(), asked = []; e.turns['*'] = () => { asked.push(e.time - T0); throw Error('no') }
  for (let i = 0; i < 400; i++) { await e.reg.look(); e.goes(1) }
  assert.ok(asked.length < 15, asked + ''); assert.ok(asked.at(-1) - asked.at(-2) <= 61); assert.equal(asked[1] - asked[0], 1)
})

test('only Devnet is listened to, and only behind https', async () => {
  const c = chain(); c.turns.getGenesisHash = a => ({ ...a, result: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d' })
  assert.equal((await c.reg.look()).known, false); assert.equal(c.reg.why, 'wrong chain'); assert.equal(c.many('getMultipleAccounts'), 0); c.goes(59); await c.reg.look(); assert.equal(c.asked.length, 1)
  for (const rpc of ['http://api.devnet.solana.com', 'ftp://x', 'x']) assert.throws(() => new Solana({ rpc }))
  new Solana({ rpc: 'http://127.0.0.1:8899' }); assert.throws(() => new Registry({ ids: [] })); assert.throws(() => new Registry({ ids: Array(100).fill(HOME) }))
})

test('odd answers are no answers', async () => {
  const other = f => a => { f(a); return a }, v = f => other(a => f(a.result.value, a.result))
  const odd = {
    'no json': () => '<html>', 'nothing': () => '', 'null': () => 'null', 'a list': () => '[]', 'another id': other(a => { a.id++ }), 'no version': other(a => { delete a.jsonrpc }), 'an error': a => ({ jsonrpc: '2.0', id: a.id, error: { code: -32016 } }), 'both': other(a => { a.error = {} }), 'no result': other(a => { delete a.result }), 'null result': other(a => { a.result = null }),
    'status 500': () => new Response('{}', { status: 500 }), 'no slot': other(a => { delete a.result.context }), 'slot as text': other(a => { a.result.context.slot = '1000' }), 'value no list': other(a => { a.result.value = {} }), 'one too few': v(x => x.pop()), 'one too many': v(x => x.push(null)),
    'no book': v(x => { x[0] = null }), 'book of another program': v(x => { x[0] = { ...x[0], owner: SYSTEM } }), 'plot of another program': v(x => { x[1] = { ...x[1], owner: CLEO } }), 'two plots exchanged': v(x => { [x[1], x[2]] = [x[2], x[1]] }), 'book as a plot': v(x => { x[1] = x[0] }), 'a number as a plot': v(x => { x[1] = 7 }), 'undefined as a plot': v(x => { x[1] = undefined; x[1] = {} }),
    'other letters': v(x => { x[1] = { ...x[1], data: [x[1].data[0], 'base58'] } }), 'cut': v(x => { x[1] = { ...x[1], data: [x[1].data[0].slice(0, -8), 'base64'] } }), 'an impossible price': v(x => { x[1] = plot(HOME, { sale: 6e9 }) }), 'a prototype': () => '{"jsonrpc":"2.0","id":2,"__proto__":{"result":1}}',
  }
  for (const [what, bend] of Object.entries(odd)) {
    const c = chain(); c.turns.getMultipleAccounts = bend
    assert.equal((await c.reg.look()).known, false, what); assert.equal(c.reg.last, null, what)
    c.turns = {}; c.goes(400); assert.ok(await c.reg.fresh(), what) // and later all is well again
    c.turns.getMultipleAccounts = bend; c.goes(20); const kept = c.reg.last; assert.equal(await c.reg.fresh(), null, what); assert.equal(c.reg.last, kept, what)
  }
})

test('land does not vanish and its story does not go back', async () => {
  const sold = plot(HOME, { turn: 1, owner: BEN, sale: 0, rent: 0 }), lie = { 'gone': null, 'an older turn': plot(SHOP, { turn: 3, owner: CLEO }), 'another owner with the same turn': plot(SHOP, { turn: 4, owner: CLEO, sale: 1e9 }) }
  for (const [what, x] of Object.entries(lie)) {
    const c = chain(); await c.reg.look(); c.settled = { ...c.lies }; c.lies[AT[SHOP]] = x; c.goes(20)
    assert.equal((await c.reg.look()).known, false, what); assert.equal(c.reg.why, 'goes back'); assert.equal(c.reg.last.plots[SHOP].owner, ANN)
    // The chain can really take something back: that counts when it is settled for good.
    c.settled = null; c.goes(100); assert.equal((await c.reg.look()).known, true, what); assert.equal(c.reg.last.plots[SHOP]?.owner, x ? CLEO : undefined)
  }
  const c = chain(); await c.reg.look(); c.lies[AT[HOME]] = sold; c.goes(20); assert.equal((await c.reg.look()).plots[HOME].owner, BEN)
  // A server that is behind, one that stands still, and one from the far future.
  c.slot -= 30; c.time += 20; assert.equal(await c.reg.fresh(), null); assert.equal(c.reg.why, 'behind')
  c.slot += 30; c.goes(70, 0); assert.equal(await c.reg.fresh(), null); assert.equal(c.reg.why, 'stuck')
  c.goes(100, 1e9); assert.equal(await c.reg.fresh(), null); assert.equal(c.reg.why, 'odd slot'); c.slot -= 1e9 - 500; c.time += 100; assert.ok(await c.reg.fresh())
})

test('many who ask at once are one question, and fresh means asked after that', async () => {
  const c = chain(); await Promise.all(Array.from({ length: 50 }, () => c.reg.look())); assert.equal(c.many('getMultipleAccounts'), 1)
  c.goes(20); let go; const gate = new Promise(r => { go = r }), before = c.many('getMultipleAccounts')
  c.turns.getMultipleAccounts = async a => { await gate; return a }
  const old = c.reg.look(); await new Promise(r => setTimeout(r, 5))          // asked, and answered with the old owner
  c.lies[AT[HOME]] = plot(HOME, { turn: 1, owner: BEN }); const all = Promise.all(Array.from({ length: 30 }, () => c.reg.fresh())); go()
  assert.equal((await old).plots[HOME].owner, null); for (const p of await all) assert.equal(p.plots[HOME].owner, BEN)
  assert.equal(c.many('getMultipleAccounts') - before, 2)
})

test('a paper to sign is made from a fresh look and says just what was shown', async () => {
  const c = chain(), buy = { plot: HOME, do: 'buy', price: 25e7, turn: 0 }; await c.reg.look()
  const p = await c.reg.paper(BEN, buy); assert.deepEqual({ ...p, tx: 0 }, { tx: 0, sum: 25e7, to: TREASURY, turn: 0, until: 9 })
  assert.deepEqual(readDeed(bytes(p.tx)), { do: 'buy', who: BEN, at: AT[HOME], turn: 0, seller: TREASURY, most: 25e7, blockhash: HASH })
  assert.equal(readDeed(bytes((await c.reg.paper(ANN, { plot: SHOP, do: 'give', to: BEN, turn: 4 })).tx)).to, BEN); assert.equal((await c.reg.paper(BEN, { plot: SHOP, do: 'rent', days: 2, price: 5e6, turn: 4 })).sum, 1e7)
  const no = async (who, ask, why) => assert.equal(await c.reg.paper(who, ask), why)
  await no(CLEO, buy, 'poor'); c.lies[CLEO] = purse(25e7 + 999999); await no(CLEO, buy, 'poor'); c.lies[CLEO] = { ...purse(9e9), owner: PROGRAM }; await no(CLEO, buy, 'no wallet'); await no(ANN, { plot: SHOP, do: 'give', to: CLEO, turn: 4 }, 'no wallet'); delete c.lies[CLEO]
  await no(ANN, { plot: SHOP, do: 'give', to: CLEO, turn: 4 }, 'no wallet'); await no(BEN, { ...buy, plot: BARE }, 'gone'); await no(BEN, { ...buy, plot: 'x' }, 'nonsense'); await no(BEN, null, 'nonsense'); await no('x', buy, 'nonsense')
  // Sold a moment ago: the cache is young, and yet nobody signs for what is not so any more.
  c.lies[AT[HOME]] = plot(HOME, { turn: 1, owner: ANN, sale: 25e7 }); await no(BEN, buy, 'changed'); c.lies[AT[HOME]] = plot(HOME, { turn: 2, owner: ANN, guest: CLEO, until: T0 + DAY }); await no(BEN, { ...buy, turn: 2 }, 'let')
  c.lies[BOOK] = book({ paused: 1 }); await no(BEN, { plot: SHOP, do: 'buy', price: 1e9, turn: 4 }, 'paused')
  c.lies[BOOK] = book(); c.turns.getLatestBlockhash = a => ({ ...a, result: { value: { blockhash: 'x' } } }); await no(BEN, { plot: SHOP, do: 'buy', price: 1e9, turn: 4 }, 'not known')
})
