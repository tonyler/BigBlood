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
const CLOCK = 'SysvarC1ock11111111111111111111111111111111', hour = (t, n = 40) => ({ owner: 'Sysvar1111111111111111111111111111111111111', lamports: 1169280, executable: false, data: [base64(Uint8Array.from([...Array(32).fill(9), ...u64(Math.floor(t))].slice(0, n))), 'base64'] })
const plot = (id, { turn = 0, owner, sale = 25e7, rent = 5e6, guest, until = 0 } = {}) => lies(unhex('535206fe2e04cee6'), 1, 255, [...Buffer.from(id.padEnd(16, '\0'))], u64(turn), key(owner), u64(sale), u64(rent), key(guest), u64(until))
const book = ({ paused = 0, treasury = TREASURY } = {}) => lies(unhex('9b0caae01efacc82'), 1, 254, paused, key(ADMIN), key(), key(treasury))
const AT = Object.fromEntries(await Promise.all([HOME, SHOP, BARE].map(async id => [id, await plotAt(id)])))

// A chain that does as it is told. `turns.x` bends the answer of the method x, or all with `*`; `asked` is what was asked. `settled`: what
// stands for good, if that is something else; `lag`: how far its clock is off.
function chain() {
  const c = { time: T0, slot: 1000, asked: [], said: [], turns: {}, lag: 0, lies: { [BOOK]: book(), [AT[HOME]]: plot(HOME), [AT[SHOP]]: plot(SHOP, { turn: 4, owner: ANN, sale: 1e9 }), [ANN]: purse(2e9), [BEN]: purse(2e9) }, settled: null }
  const does = {
    getGenesisHash: () => GENESIS, getLatestBlockhash: () => ({ context: { slot: c.slot }, value: { blockhash: HASH, lastValidBlockHeight: 9 } }),
    getMultipleAccounts: ([at, { commitment }]) => ({ context: { slot: c.slot }, value: at.map(a => a === CLOCK ? hour(c.time + c.lag) : (commitment === 'finalized' && c.settled || c.lies)[a] ?? null) }),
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
  assert.deepEqual(c.asked.map(q => q.method), ['getGenesisHash', 'getMultipleAccounts']); const all = [CLOCK, BOOK, AT[HOME], AT[SHOP], AT[BARE]]; assert.deepEqual(c.asked[1].params, [all, { commitment: 'finalized', encoding: 'base64' }]) // the first time only what is settled for good
  c.goes(14); await c.reg.look(); assert.equal(c.asked.length, 2)
  c.goes(2); assert.equal((await c.reg.look()).slot, 1040); assert.equal(c.asked.length, 3); assert.deepEqual(c.asked[2].params, [all, { commitment: 'confirmed', encoding: 'base64', minContextSlot: 1000 }]); assert.deepEqual(c.said, [])
})

test('when it does not answer nothing is known, but the last picture stays', async () => {
  const c = chain(); await c.reg.look(); const { last } = c.reg
  c.turns['*'] = () => { throw TypeError('fetch failed') }; c.goes(20)
  const a = await c.reg.look(); assert.equal(a.known, false); assert.deepEqual(a.plots, last.plots); assert.equal(c.reg.last, last); assert.equal(await c.reg.fresh(), null)
  assert.equal(await c.reg.paper(BEN, { plot: HOME, do: 'buy', price: 25e7, turn: 0 }), 'not known'); assert.deepEqual(c.said, ['the chain does not answer: fetch failed'])
  c.turns = {}; c.goes(100); assert.equal((await c.reg.look()).known, true); assert.equal(c.said[1], 'the chain answers again'); assert.equal(c.said.length, 2)
  // And when it never did: an empty picture, and nothing falls over.
  const d = chain(); d.turns['*'] = () => { throw Error('no') }; assert.deepEqual(await d.reg.look(), { known: false, at: 0, slot: 0, now: 0, book: null, plots: {}, odd: [] }); assert.equal(d.reg.last, null)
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
  new Solana({ rpc: 'http://127.0.0.1:8899' }); assert.throws(() => new Registry({ ids: [] })); assert.throws(() => new Registry({ ids: Array(99).fill(HOME) }))
})

test('odd answers are no answers', async () => {
  const other = f => a => { f(a); return a }, v = f => other(a => f(a.result.value, a.result))
  const odd = {
    'no json': () => '<html>', 'nothing': () => '', 'null': () => 'null', 'a list': () => '[]', 'another id': other(a => { a.id++ }), 'no version': other(a => { delete a.jsonrpc }), 'an error': a => ({ jsonrpc: '2.0', id: a.id, error: { code: -32005 } }), 'both': other(a => { a.error = {} }), 'no result': other(a => { delete a.result }), 'null result': other(a => { a.result = null }),
    'status 500': () => new Response('{}', { status: 500 }), 'no slot': other(a => { delete a.result.context }), 'slot as text': other(a => { a.result.context.slot = '1000' }), 'value no list': other(a => { a.result.value = {} }), 'one too few': v(x => x.pop()), 'one too many': v(x => x.push(null)),
    'no clock': v(x => { x[0] = null }), 'the clock of somebody else': v(x => { x[0] = { ...x[0], owner: PROGRAM } }), 'half a clock': v(x => { x[0] = hour(T0, 32) }), 'a clock at nought': v(x => { x[0] = hour(0) }), 'a clock far ahead': v(x => { x[0] = hour(T0 + 9999) }),
    'no book': v(x => { x[1] = null }), 'book of another program': v(x => { x[1] = { ...x[1], owner: CLEO } }), 'an empty book': v(x => { x[1] = purse(1) }), 'a number as a plot': v(x => { x[2] = 7 }), 'nothing much as a plot': v(x => { x[2] = {} }), 'a prototype': () => '{"jsonrpc":"2.0","id":2,"__proto__":{"result":1}}',
  }
  for (const [what, bend] of Object.entries(odd)) {
    const c = chain(); c.turns.getMultipleAccounts = bend
    assert.equal((await c.reg.look()).known, false, what); assert.equal(c.reg.last, null, what)
    c.turns = {}; c.goes(400); assert.ok(await c.reg.fresh(), what) // and later all is well again
    c.turns.getMultipleAccounts = bend; c.goes(20); const kept = c.reg.last; assert.equal(await c.reg.fresh(), null, what); assert.equal(c.reg.last, kept, what)
  }
})

test('one plot that cannot be read is not known, and all the others are', async () => {
  const c = chain(), good = c.lies[AT[SHOP]], rent = { plot: SHOP, do: 'rent', days: 1, price: 5e6, turn: 4 }, buy = { plot: HOME, do: 'buy', price: 25e7, turn: 0 }
  const odd = { 'of another program': { ...good, owner: CLEO }, 'of another plot': c.lies[AT[HOME]], 'the book': book(), 'other letters': { ...good, data: [good.data[0], 'base58'] }, 'cut': { ...good, data: [good.data[0].slice(0, -8), 'base64'] }, 'an impossible price': plot(SHOP, { sale: 6e9 }), 'a program': { ...purse(1), executable: true } }
  for (const [what, x] of Object.entries(odd)) {
    // From the beginning: it is in no picture. Later: it stands there as it was.
    const d = chain(); d.lies[AT[SHOP]] = x; const a = await d.reg.look(); assert.equal(a.known, true, what); assert.deepEqual([Object.keys(a.plots), a.odd], [[HOME], [SHOP]], what)
    assert.equal(await d.reg.paper(BEN, rent), 'not known', what); assert.equal((await d.reg.paper(BEN, buy)).sum, 25e7, what)
    d.lies[AT[SHOP]] = good; d.goes(20); assert.equal((await d.reg.look()).plots[SHOP].owner, ANN, what); assert.deepEqual(d.reg.last.odd, []); await d.reg.settles()
    d.lies[AT[SHOP]] = x; d.goes(20); const b = await d.reg.look(); assert.equal(b.known, true, what); assert.equal(b.plots[SHOP].owner, ANN, what); assert.deepEqual(b.odd, [SHOP]); assert.equal(await d.reg.paper(BEN, rent), 'not known', what)
    await d.reg.settles(); assert.equal(d.reg.sure.plots[SHOP].owner, ANN, what)
  }
})

test('money that somebody sent to the address of a plot does not make it one', async () => {
  for (const lamports of [1, 643750, 9e9]) {
    const c = chain(); c.lies[AT[BARE]] = purse(lamports); const a = await c.reg.look(); assert.equal(a.known, true); assert.deepEqual([Object.keys(a.plots), a.odd], [[HOME, SHOP], []])
    assert.equal(await c.reg.paper(BEN, { plot: BARE, do: 'buy', price: 25e7, turn: 0 }), 'gone'); assert.equal((await c.reg.paper(BEN, { plot: HOME, do: 'buy', price: 25e7, turn: 0 })).sum, 25e7)
    c.lies[AT[BARE]] = plot(BARE); c.goes(20); assert.ok((await c.reg.look()).plots[BARE]) // and it can still be made
  }
})

test('land does not vanish and its story does not go back', async () => {
  const sold = plot(HOME, { turn: 1, owner: BEN, sale: 0, rent: 0 }), lie = { 'gone': null, 'only money': purse(5), 'an older turn': plot(SHOP, { turn: 3, owner: CLEO }), 'another owner with the same turn': plot(SHOP, { turn: 4, owner: CLEO, sale: 1e9 }) }
  for (const [what, x] of Object.entries(lie)) {
    // What is settled for good counts then, and that says what it always said.
    const c = chain(); await c.reg.look(); c.settled = { ...c.lies }; c.lies[AT[SHOP]] = x; c.goes(20)
    assert.equal((await c.reg.look()).known, true, what); assert.equal(c.reg.last.plots[SHOP].owner, ANN); assert.equal(c.asked.at(-1).params[1].commitment, 'finalized')
    // And if even that goes back, nobody believes it any more, however long it is said.
    c.settled = null; for (const s of [100, 1000, 1e5]) { c.goes(s); assert.equal((await c.reg.look()).known, false, what); assert.equal(c.reg.why, 'goes back'); assert.equal(c.reg.last.plots[SHOP].owner, ANN) }
  }
  const c = chain(); await c.reg.look(); c.lies[AT[HOME]] = sold; c.goes(20); assert.equal((await c.reg.look()).plots[HOME].owner, BEN)
  // A server that is behind is nobody's trouble: the next one may know. One that stands still, and one from the far future, are.
  c.slot -= 30; c.time += 20; assert.equal(await c.reg.fresh(), null); assert.equal(c.reg.why, ''); c.slot += 30; assert.ok(await c.reg.fresh())
  c.goes(70, 0); assert.equal(await c.reg.fresh(), null); assert.equal(c.reg.why, 'stuck')
  c.goes(100, 1e9); assert.equal(await c.reg.fresh(), null); assert.equal(c.reg.why, 'odd slot'); c.slot -= 1e9 - 500; c.time += 100; assert.ok(await c.reg.fresh())
})

test('what the chain takes back is taken back whole, with the book', async () => {
  const c = chain(); await c.reg.look(); c.settled = { ...c.lies }; c.goes(20)
  c.lies[BOOK] = book({ treasury: CLEO }); c.lies[AT[HOME]] = plot(HOME, { turn: 1, owner: BEN }); c.lies[AT[BARE]] = plot(BARE); await c.reg.look(); assert.deepEqual([c.reg.last.book.treasury, c.reg.last.plots[HOME].owner, c.reg.sure.plots[HOME].owner], [CLEO, BEN, null])
  // A plot is gone again, and the book still says what it said a moment ago: it was of the same hour.
  c.lies = { ...c.settled, [BOOK]: book({ treasury: CLEO }) }; c.goes(20); const a = await c.reg.look()
  assert.equal(a.known, true); assert.deepEqual([a.book.treasury, a.plots[HOME].owner, a.plots[BARE]], [TREASURY, null, undefined])
})

test('a number of a block that cannot be heals by itself', async () => {
  for (const n of [Number.MAX_SAFE_INTEGER, 1e12]) {
    // The very first server lies about it, and only about it.
    const c = chain(), { slot } = c; c.slot = n; await c.reg.look(); assert.equal(c.reg.last.slot, n); c.slot = slot
    let out = 0; while (!await c.reg.fresh() && out < 300) { c.goes(5); out += 5 }
    assert.ok(out >= 60 && out <= 130, out + ' s'); assert.ok(c.reg.last.slot < 2000 && c.reg.sure.slot < 2000); c.goes(20); assert.ok(await c.reg.fresh())
  }
})

test('after a new start nothing is believed that is older than what was written down', async () => {
  const c = chain(); c.lies[AT[HOME]] = plot(HOME, { turn: 1, owner: BEN }); await c.reg.look(); const was = structuredClone(c.reg.sure)
  const d = chain(); d.reg.sure = was; d.time = T0 - 600; d.slot = 1; assert.equal(await d.reg.fresh(), null); assert.equal(d.reg.sure, was) // ten minutes behind, land and all
  d.time = T0 + 5; assert.equal(await d.reg.fresh(), null) // the right time and a low number: wait
  d.time = T0 + 300; d.slot = 1100; assert.equal(await d.reg.fresh(), null); assert.equal(d.reg.why, 'goes back') // and land that was sold is not for sale again
  d.lies[AT[HOME]] = c.lies[AT[HOME]]; d.goes(60); assert.equal((await d.reg.fresh()).plots[HOME].owner, BEN)
})

test('a rent ends by the clock of the chain', async () => {
  for (const lag of [-240, 240]) {
    const c = chain(), buy = { plot: SHOP, do: 'buy', price: 1e9, turn: 5 }; c.lag = lag
    c.lies[AT[SHOP]] = plot(SHOP, { turn: 5, owner: ANN, sale: 1e9, guest: CLEO, until: T0 + 1000 + lag })
    c.goes(990); assert.equal(await c.reg.paper(BEN, buy), 'let'); assert.equal(c.reg.last.now, c.time + lag); c.goes(11); assert.equal((await c.reg.paper(BEN, buy)).sum, 1e9)
  }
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
  assert.deepEqual(readDeed(bytes(p.tx)), { do: 'buy', who: BEN, at: AT[HOME], turn: 0, seller: TREASURY, purse: TREASURY, most: 25e7, blockhash: HASH })
  assert.equal(readDeed(bytes((await c.reg.paper(ANN, { plot: SHOP, do: 'give', to: BEN, turn: 4 })).tx)).to, BEN); assert.equal((await c.reg.paper(BEN, { plot: SHOP, do: 'rent', days: 2, price: 5e6, turn: 4 })).sum, 1e7)
  const no = async (who, ask, why) => assert.equal(await c.reg.paper(who, ask), why)
  await no(CLEO, buy, 'poor'); c.lies[CLEO] = purse(25e7 + 999999); await no(CLEO, buy, 'poor'); const give = { plot: SHOP, do: 'give', to: CLEO, turn: 4 }
  c.lies[CLEO] = { ...purse(9e9), owner: PROGRAM }; await no(CLEO, buy, 'no wallet'); await no(ANN, give, 'no wallet'); c.lies[CLEO] = { ...purse(9e9), executable: true }; await no(ANN, give, 'no wallet'); delete c.lies[CLEO]
  await no(ANN, give, 'no wallet'); await no(BEN, { ...buy, plot: BARE }, 'gone'); await no(BEN, { ...buy, plot: 'x' }, 'nonsense'); await no(BEN, null, 'nonsense'); await no('x', buy, 'nonsense')
  // Whoever gets land can live on the chain, and whoever signs can pay for it and have a wallet afterwards: for every deed.
  c.lies[CLEO] = purse(890879); await no(ANN, give, 'no wallet'); c.lies[CLEO] = purse(890880); assert.equal((await c.reg.paper(ANN, give)).sum, 0)
  c.lies[ANN] = purse(999999); await no(ANN, give, 'poor'); await no(ANN, { plot: SHOP, do: 'offer', sale: 2e9, rent: 0, turn: 4 }, 'poor'); c.lies[ANN] = purse(1e6); assert.ok((await c.reg.paper(ANN, { plot: SHOP, do: 'offer', sale: 2e9, rent: 0, turn: 4 })).tx)
  // Any fresh block will do, and when there is none just now it is this one player's trouble.
  assert.deepEqual(c.asked.filter(q => q.method === 'getLatestBlockhash').at(-1).params, [{ commitment: 'confirmed' }])
  c.turns.getLatestBlockhash = a => ({ jsonrpc: '2.0', id: a.id, error: { code: -32016 } }); await no(BEN, buy, 'not known'); assert.ok(await c.reg.fresh()); c.turns = {}; assert.ok((await c.reg.paper(BEN, buy)).tx)
  // Sold a moment ago: the cache is young, and yet nobody signs for what is not so any more.
  c.lies[AT[HOME]] = plot(HOME, { turn: 1, owner: ANN, sale: 25e7 }); await no(BEN, buy, 'changed'); c.lies[AT[HOME]] = plot(HOME, { turn: 2, owner: ANN, guest: CLEO, until: T0 + DAY }); await no(BEN, { ...buy, turn: 2 }, 'let')
  c.lies[BOOK] = book({ paused: 1 }); await no(BEN, { plot: SHOP, do: 'buy', price: 1e9, turn: 4 }, 'paused')
  c.lies[BOOK] = book(); c.turns.getLatestBlockhash = a => ({ ...a, result: { value: { blockhash: 'x' } } }); await no(BEN, { plot: SHOP, do: 'buy', price: 1e9, turn: 4 }, 'not known')
})
