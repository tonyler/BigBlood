// One day of land against a real validator on this computer, the way page and referee will do it: the registry writes the
// paper, a wallet signs it, the referee reads what came back, and the chain has the last word.
//   node trials/day.mjs http://127.0.0.1:8899 <throwaway key file that may upgrade the program>
// It goes nowhere else: any other address is refused, and the keys of the players are made up and forgotten again.
import assert from 'node:assert/strict'
import { createPrivateKey, createPublicKey, randomBytes, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { base58, base64, bytes } from '../../../v3/src/game/chain.js'
import { SYSTEM, sign as put, signers, toSign, transaction } from '../../../v3/src/game/pot.js'
import { BOOK, DAY, LEAST, PROGRAM, handOver, holds, plotAt, readBook, readDeed, say, trouble } from '../../../v3/src/game/deeds.js'
import { Registry } from '../../../v3/server/registry.js'

const [url, file] = process.argv.slice(2)
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw Error('only on this computer')
const person = seed => {
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' })
  return { at: base58(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12)), signs: m => sign(null, m, key) }
}
const ask = async (method, ...params) => {
  const a = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()
  if (a.error) throw Object.assign(Error(a.error.message), { err: a.error.data?.err })
  return a.result
}
const rest = ms => new Promise(r => setTimeout(r, ms)), fee = 5000
const purse = async p => (await ask('getBalance', p.at, { commitment: 'confirmed' })).value
// Sent without a look beforehand, so that it is the validators who refuse and not the one who is asked.
async function sends(tx) {
  const name = await ask('sendTransaction', base64(tx), { encoding: 'base64', skipPreflight: true })
  for (let i = 0; i < 120; i++, await rest(250)) {
    const s = (await ask('getSignatureStatuses', [name])).value[0]
    if (s && s.confirmationStatus !== 'processed') return s.err
  }
  throw Error('never confirmed')
}
const signed = (tx, ...people) => signers(tx).reduce((t, a) => put(t, a, people.find(p => p.at === a).signs(toSign(t))), tx)
const does = async (people, ...steps) => sends(signed(transaction({ payer: people[0].at, steps, blockhash: (await ask('getLatestBlockhash', { commitment: 'confirmed' })).value.blockhash }), ...people))
const sendsMoney = (from, to, n) => { const d = new Uint8Array(12), v = new DataView(d.buffer); v.setUint32(0, 2, true); v.setBigUint64(4, BigInt(n), true); return { program: SYSTEM, keys: [{ address: from.at, signs: true, writes: true }, { address: to.at, signs: false, writes: true }], data: d } }
const ok = (what, err) => { assert.equal(err, null, `${what}: ${JSON.stringify(err)}`); console.log('ok   ', what) }
const no = (what, err, why) => { assert.ok(err, what + ' went through'); assert.equal(trouble(err), why, `${what}: ${JSON.stringify(err)}`); console.log('no   ', what, '|', why) }

const admin = person(Buffer.from(JSON.parse(readFileSync(file, 'utf8')).slice(0, 32))), [ann, bob, cat, treasury] = [1, 2, 3, 4].map(() => person(randomBytes(32)))
const ids = ['sunvale-r-001', 'sunvale-r-002', 'sunvale-r-003', 'sunvale-r-004'], at = Object.fromEntries(await Promise.all(ids.map(async id => [id, await plotAt(id)])))
ok('money for everybody', await does([admin], ...[ann, bob, cat, treasury].map(p => sendsMoney(admin, p, 3e9))))

// A chain that is not Devnet is not listened to. For the rest of the day this one passes for it.
assert.equal((await new Registry({ rpc: url, ids }).look()).known, false)
const passes = async (u, o) => JSON.parse(o.body).method === 'getGenesisHash' ? Response.json({ jsonrpc: '2.0', id: JSON.parse(o.body).id, result: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG' }) : fetch(u, o)
const registry = new Registry({ rpc: url, ids, fetch: passes })

no('a stranger sets the book up', await does([ann], say.initialize({ admin: ann.at, treasury: ann.at })), 'not allowed')
ok('the book is set up', await does([admin], say.initialize({ admin: admin.at, treasury: treasury.at })))
assert.ok(await does([admin], say.initialize({ admin: admin.at, treasury: treasury.at })), 'twice')
ok('three plots in one transaction', await does([admin], ...ids.slice(0, 3).map(id => say.make({ admin: admin.at, at: at[id], id, sale: 2e8, rent: 4e6 }))))
no('a stranger makes a plot', await does([ann], say.make({ admin: ann.at, at: at[ids[3]], id: ids[3], sale: 2e8, rent: 0 })), 'not allowed')
const book = readBook((await ask('getAccountInfo', BOOK, { encoding: 'base64', commitment: 'confirmed' })).value)
assert.deepEqual(book, { paused: false, admin: admin.at, offeredTo: null, treasury: treasury.at })

const land = async id => { const p = await registry.fresh(); assert.ok(p, registry.why); return p.plots[id] }
// What a player does: paper, signature, and the referee looks at it before it goes out.
const paper = async (who, a) => { const p = await registry.paper(who.at, a); assert.equal(typeof p, 'object', `${a.do}: ${p} ${registry.why}`); return p }
async function plays(who, a) {
  const p = await paper(who, a), tx = signed(bytes(p.tx), who), read = readDeed(tx)
  assert.ok(read && read.do === a.do && read.who === who.at && read.at === at[a.plot] && read.turn === p.turn, 'the referee does not know its own paper')
  return { err: await sends(tx), sum: p.sum }
}
const [one, two, three] = ids
assert.equal(Object.keys((await registry.fresh()).plots).length, 3)

// Two want the same plot at the same moment, each with a good paper.
const both = [await paper(ann, { do: 'buy', plot: one, price: 2e8, turn: 0 }), await paper(bob, { do: 'buy', plot: one, price: 2e8, turn: 0 })]
const before = await Promise.all([ann, bob, treasury].map(purse)), ends = await Promise.all([sends(signed(bytes(both[0].tx), ann)), sends(signed(bytes(both[1].tx), bob))])
assert.equal(ends.filter(e => e === null).length, 1); no('the slower of two buyers', ends.find(e => e), 'changed')
const after = await Promise.all([ann, bob, treasury].map(purse)), won = ends[0] === null ? 0 : 1, [owner, other] = won ? [bob, ann] : [ann, bob]
assert.deepEqual(after.map((n, i) => n - before[i]), [0, 1].map(i => -fee - (i === won ? 2e8 : 0)).concat(2e8)); console.log('ok    the faster one paid once, the slower one nothing but the fee')
let p = await land(one); assert.equal(p.owner, owner.at); assert.equal(p.sale, 0)

ok('the owner puts it on offer', (await plays(owner, { do: 'offer', plot: one, sale: 3e8, rent: 5e6, turn: p.turn })).err)
p = await land(one)
const stale = await paper(other, { do: 'rent', plot: one, days: 2, price: 5e6, turn: p.turn })
ok('and thinks again about the price', (await plays(owner, { do: 'offer', plot: one, sale: 3e8, rent: 6e6, turn: p.turn })).err)
no('a paper from before', await sends(signed(bytes(stale.tx), other)), 'changed')
p = await land(one)
const had = await purse(owner)
ok('a rent of two days', (await plays(other, { do: 'rent', plot: one, days: 2, price: 6e6, turn: p.turn })).err)
assert.equal(await purse(owner) - had, 12e6)
p = await land(one)
assert.equal(p.guest, other.at); assert.ok(Math.abs(p.until - Date.now() / 1000 - 2 * DAY) < 120, 'the clock of the chain: ' + p.until); assert.ok(holds(p, other.at, Date.now() / 1000) && !holds(p, owner.at, Date.now() / 1000))
assert.equal(await registry.paper(cat.at, { do: 'buy', plot: one, price: 3e8, turn: p.turn }), 'let')
no('buying what is let', await does([cat], say.buy({ buyer: cat.at, at: at[one], seller: owner.at, turn: p.turn, most: 3e8 })), 'let')
no('giving away what is let', await does([owner], say.give({ owner: owner.at, at: at[one], turn: p.turn, to: cat.at })), 'let')
no('the admin prices land with an owner', await does([admin], say.setPrice({ admin: admin.at, at: at[one], turn: p.turn, sale: LEAST, rent: 0 })), 'owned')

// Land for somebody who was here early: three deeds in one transaction.
const rich = await purse(treasury)
ok('the game hands a plot over', await does([admin], ...handOver({ admin: admin.at, at: at[two], treasury: treasury.at, turn: 0, to: cat.at })))
p = await land(two); assert.equal(p.owner, cat.at); assert.equal(p.turn, 3); assert.equal(await purse(treasury) - rich, LEAST)
ok('and its new owner gives it on', (await plays(cat, { do: 'give', plot: two, to: ann.at, turn: 3 })).err)
assert.equal((await land(two)).owner, ann.at)
assert.equal(await registry.paper(ann.at, { do: 'give', plot: two, to: person(randomBytes(32)).at, turn: 4 }), 'no wallet')

ok('a pause', await does([admin], say.setPaused({ admin: admin.at, paused: true })))
assert.equal(await registry.paper(bob.at, { do: 'buy', plot: three, price: 2e8, turn: 0 }), 'paused')
no('buying in a pause', await does([bob], say.buy({ buyer: bob.at, at: at[three], seller: treasury.at, turn: 0, most: 2e8 })), 'paused')
ok('an owner gives all the same', (await plays(ann, { do: 'give', plot: two, to: cat.at, turn: 4 })).err)
ok('a new admin is named', await does([admin], say.offerAdmin({ admin: admin.at, to: bob.at })))
ok('and says yes', await does([bob], say.acceptAdmin({ admin: bob.at })))
no('the old one has nothing to say', await does([admin], say.setPaused({ admin: admin.at, paused: false })), 'not allowed')
ok('the pause is over', await does([bob], say.setPaused({ admin: bob.at, paused: false })))
p = (await ask('getAccountInfo', at[three], { encoding: 'base64', commitment: 'confirmed' })).value
assert.equal(p.owner, PROGRAM)
console.log('the day is over, everything as it should be')
