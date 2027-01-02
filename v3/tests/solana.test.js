// The referee's line to Solana, with a made-up server at the other end. What the registry needs of it is in registry.test.js; here
// is sending: when is it certain that something happened, and when that it never will.
import test from 'node:test'
import assert from 'node:assert/strict'
import { base58, base64 } from '../src/game/chain.js'
import { SYSTEM, sign, transaction } from '../src/game/pot.js'
import { BOOK, say } from '../src/game/deeds.js'
import { DEVNET, Solana } from '../server/solana.js'

const A = n => base58(new Uint8Array(32).fill(n)), HASH = A(50), GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const paper = (n = 1) => sign(transaction({ payer: A(9), steps: [say.acceptAdmin({ admin: A(9) })], blockhash: HASH }), A(9), new Uint8Array(64).fill(n)), name = n => base58(new Uint8Array(64).fill(n))
// A chain on which time only goes by when somebody waits. `lands(tx)`: what becomes of it, now; `turns` bends answers as in registry.test.js.
function chain(more = {}) {
  const c = { time: 1.8e9, slot: 5000, asked: [], most: 0, turns: {}, states: {}, sends: () => {}, ...more }
  const height = () => c.slot - 1000, does = {
    getGenesisHash: () => GENESIS, getLatestBlockhash: () => ({ context: { slot: c.slot }, value: { blockhash: HASH, lastValidBlockHeight: height() + 150 } }),
    getMultipleAccounts: ([at]) => ({ context: { slot: c.slot }, value: at.map(() => null) }), getEpochInfo: () => ({ absoluteSlot: c.slot - 32, blockHeight: height() - 32 }),
    sendTransaction: ([tx]) => { c.sends(tx); return 'x' }, getSignatureStatuses: ([names]) => ({ context: { slot: c.slot }, value: names.map(n => c.states[n] ?? null) }),
  }
  c.fetch = async (url, { body }) => {
    const q = JSON.parse(body); c.asked.push({ ...q, url, time: c.time })
    const a = { jsonrpc: '2.0', id: q.id, result: does[q.method](q.params) }, got = c.turns[q.method] ? await c.turns[q.method](a, q) : a
    return got instanceof Response ? got : new Response(JSON.stringify(got))
  }
  c.on = new Solana({ fetch: c.fetch, clock: () => c.time, wait: 8, sleep: async s => { c.time += s; c.slot += Math.round(s * 2.5); await new Promise(r => setImmediate(r)) }, ...more.how })
  c.many = m => c.asked.filter(q => q.method === m).length
  return c
}
const stands = (slot, confirmationStatus = 'confirmed', err = null) => ({ slot, confirmations: 1, err, confirmationStatus }), no = (code, err) => a => ({ jsonrpc: '2.0', id: a.id, error: { code, message: 'x', data: { err } } })

test('it is sent, and done only when the chain has nearly settled it', async () => {
  const c = chain(), { until, blockhash } = await c.on.newest(); assert.equal(blockhash, HASH); assert.equal(until, 4150)
  c.sends = () => { c.states[name(1)] ??= stands(5001, 'processed') }; setTimeout(() => { c.states[name(1)] = stands(5001) }, 20)
  assert.deepEqual(await c.on.send(paper(), until), { how: 'done', name: name(1), slot: 5001 })
  const [q] = c.asked.filter(q => q.method === 'sendTransaction'); assert.equal(q.params[0], base64(paper())); assert.equal(q.url, DEVNET + '/'); assert.equal(c.asked[0].method, 'getGenesisHash')
})
test('it is sent again until it is in, and the same one twice is one', async () => {
  const c = chain(); let times = 0; c.sends = () => { if (++times === 3) c.states[name(1)] = stands(5020) }
  const [a, b] = await Promise.all([c.on.send(paper(), 4150), c.on.send(paper(), 4150)]); assert.equal(a.how, 'done'); assert.deepEqual(a, b); assert.equal(times, 3)
  const at = c.asked.filter(q => q.method === 'sendTransaction').map(q => q.time); assert.ok(at[1] - at[0] >= 4)
})
test('a no of the contract is told with its number, whether before or after it was sent on', async () => {
  const err = { InstructionError: [0, { Custom: 6004 }] }, c = chain(); c.turns.sendTransaction = no(-32002, err)
  assert.deepEqual(await c.on.send(paper(), 4150), { how: 'refused', name: name(1), err }); assert.equal(c.many('sendTransaction'), 1); assert.equal(c.on.why, '', 'that is no failure of the server')
  const d = chain(); d.sends = () => { d.states[name(1)] = stands(5001, 'confirmed', err) }; assert.deepEqual(await d.on.send(paper(), 4150), { how: 'refused', name: name(1), err, slot: 5001 })
  // A signature that is none, and something that is no transaction at all.
  const e = chain(); e.turns.sendTransaction = no(-32003); assert.deepEqual(await e.on.send(paper(), 4150), { how: 'refused', name: name(1), err: 'refused' })
  for (const bad of [null, 'AQID', new Uint8Array(3)]) assert.equal((await e.on.send(bad, 4150)).err, 'nonsense'); assert.equal((await e.on.send(paper(), undefined)).err, 'nonsense')
})
test('what a server says that is behind or has it already is no refusal', async () => {
  for (const err of ['AlreadyProcessed', 'BlockhashNotFound']) { const c = chain(); let n = 0; c.turns.sendTransaction = (a, q) => { if (++n === 2) c.states[name(1)] = stands(5009); return no(-32002, err)(a) }; assert.equal((await c.on.send(paper(), 4150)).how, 'done', err) }
  // The answer to the first try was lost, it is in, and the second try hears that the plot has changed: of course it has.
  const c = chain(); let n = 0; c.turns.sendTransaction = a => { if (++n === 1) { c.states[name(1)] = stands(5009); throw TypeError('fetch failed') } return no(-32002, { InstructionError: [0, { Custom: 6004 }] })(a) }; assert.equal((await c.on.send(paper(), 4150)).how, 'done')
})
test('it is too old only when it can never come in any more', async () => {
  const c = chain(), from = c.time; assert.deepEqual(await c.on.send(paper(), 4150), { how: 'old', name: name(1) }); assert.ok(c.time - from > 60 && c.time - from < 120, c.time - from)
  const last = c.asked.at(-1); assert.deepEqual(last.params[1], { searchTransactionHistory: true })
  // It was in at the last moment, and only the long memory knows.
  const d = chain(); d.turns.getSignatureStatuses = (a, q) => { if (q.params[1]) a.result.value = [stands(5100, 'finalized')]; return a }; assert.equal((await d.on.send(paper(), 4150)).how, 'done')
  // Who is asked about it is behind: then it is not certain.
  const e = chain(); e.turns.getSignatureStatuses = (a, q) => { a.result.context.slot = 5001; return a }; assert.equal((await e.on.send(paper(), 4150)).how, 'not known')
})
test('when nobody answers it is not known, and never "no"', async () => {
  const gone = () => { throw TypeError('fetch failed') }
  for (const turns of [{ getSignatureStatuses: gone }, { sendTransaction: gone, getSignatureStatuses: gone, getEpochInfo: gone }, { getGenesisHash: gone }, { getSignatureStatuses: a => ({ ...a, result: { context: { slot: 1 }, value: [{}] } }) }, { getGenesisHash: a => ({ ...a, result: HASH }) }]) {
    const c = chain(); c.turns = turns; assert.deepEqual(await c.on.send(paper(), 4150), { how: 'not known', name: name(1) })
    if (turns.getGenesisHash) assert.equal(c.many('sendTransaction'), 0, 'never to another chain')
  }
})
test('many at once are carried together, and all together never ask too often', async () => {
  const c = chain(); let sent = 0; c.sends = () => { if (++sent === 64) for (let i = 1; i <= 64; i++) c.states[name(i)] = stands(5050) }; const all = Array.from({ length: 64 }, (_, i) => c.on.send(paper(i + 1), 4150)); assert.equal((await c.on.send(paper(99), 4150)).err, 'too many')
  assert.ok((await Promise.all(all)).every(a => a.how === 'done'))
  const d = chain({ how: { clock: () => 1.8e9, sleep: async () => {} } }), many = await Promise.allSettled(Array.from({ length: 200 }, () => d.on.accounts([SYSTEM]))), fine = many.filter(a => a.status === 'fulfilled').length
  assert.ok(many.some(a => a.reason?.message === 'too many')); assert.equal(d.on.why, ''); assert.ok(fine >= 20 && fine <= 70, fine)
})
test('only Devnet, only behind https, and the address is never told', async () => {
  for (const rpc of ['http://api.devnet.solana.com', 'ftp://127.0.0.1', 'secret word', 'http://localhost.example/?key=secret']) assert.throws(() => new Solana({ rpc }), e => !/secret/.test(e.message + e.stack.split('\n')[0]) && /^solana: /.test(e.message))
  const c = chain({ how: { rpc: 'https://rpc.example/?key=secret' } }); c.turns.getMultipleAccounts = () => new Response('', { status: 500 }); await assert.rejects(c.on.accounts([BOOK]), { message: 'answers 500' }); assert.ok(!JSON.stringify(c.on).includes('secret')); assert.equal(c.asked[0].url, 'https://rpc.example/?key=secret')
  const busy = () => new Response('', { status: 503, headers: { 'retry-after': '30' } })
  // One that stumbles over one question hears the next one all the same: it may be somebody else's. Only one that says it is busy is left alone.
  await assert.rejects(c.on.accounts([BOOK]), { message: 'answers 500' }); assert.equal(c.many('getMultipleAccounts'), 2); assert.equal(c.on.why, ''); assert.ok((await c.on.newest()).until)
  c.turns.getLatestBlockhash = busy; await assert.rejects(c.on.newest(), { message: 'busy' }); await assert.rejects(c.on.accounts([BOOK]), { message: 'busy' }); assert.equal(c.many('getMultipleAccounts'), 2); c.turns = {}; c.time += 31; assert.ok(await c.on.accounts([BOOK]))
})
