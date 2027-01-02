// One day of land against a real validator on this computer, the way page and referee will do it: the registry writes the
// paper, a wallet signs it, the referee reads what came back, and the chain has the last word.
//   node trials/day.mjs http://127.0.0.1:8899 <throwaway key file that may upgrade the program>
// It goes nowhere else: any other address is refused, and the keys of the players are made up and forgotten again.
import assert from 'node:assert/strict'
import { bytes } from '../../../v3/src/game/chain.js'
import { BOOK, DAY, LEAST, PROGRAM, handOver, holds, plotAt, readBook, printOf, readDeed, readWork, say, trouble, workAt } from '../../../v3/src/game/deeds.js'
import { Registry } from '../../../v3/server/registry.js'
import { Solana } from '../../../v3/server/solana.js'
import { keyOf, near, stranger } from './near.mjs'

const [url, file] = process.argv.slice(2)
const { ask, purse, sends, signed, does, sendsMoney, passes } = near(url), fee = 5000
const ok = (what, err) => { assert.equal(err, null, `${what}: ${JSON.stringify(err)}`); console.log('ok   ', what) }
const no = (what, err, why) => { assert.ok(err, what + ' went through'); assert.equal(trouble(err), why, `${what}: ${JSON.stringify(err)}`); console.log('no   ', what, '|', why) }

const admin = keyOf(file), [ann, bob, cat, treasury] = [1, 2, 3, 4].map(stranger)
const ids = ['sunvale-r-001', 'sunvale-r-002', 'sunvale-r-003', 'sunvale-r-004'], at = Object.fromEntries(await Promise.all(ids.map(async id => [id, await plotAt(id)])))
ok('money for everybody', await does([admin], ...[ann, bob, cat, treasury].map(p => sendsMoney(admin, p, 3e9))))

// A chain that is not Devnet is not listened to. For the rest of the day this one passes for it.
assert.equal((await new Registry({ chain: new Solana({ rpc: url }), ids }).look()).known, false)
const registry = new Registry({ chain: new Solana({ rpc: url, fetch: passes }), ids })

no('a stranger sets the book up', await does([ann], say.initialize({ admin: ann.at, treasury: treasury.at })), 'not allowed')
no('the admin is the purse too', await does([admin], say.initialize({ admin: admin.at, treasury: admin.at })), 'no wallet')
ok('the book is set up', await does([admin], say.initialize({ admin: admin.at, treasury: treasury.at })))
assert.ok(await does([admin], say.initialize({ admin: admin.at, treasury: treasury.at })), 'twice')
ok('three plots in one transaction', await does([admin], ...ids.slice(0, 3).map(id => say.make({ admin: admin.at, at: at[id], id, sale: 2e8, rent: 4e6 }))))
no('a stranger makes a plot', await does([ann], say.make({ admin: ann.at, at: at[ids[3]], id: ids[3], sale: 2e8, rent: 0 })), 'not allowed')
const book = readBook((await ask('getAccountInfo', BOOK, { encoding: 'base64', commitment: 'confirmed' })).value)
assert.deepEqual(book, { paused: false, admin: admin.at, offeredTo: null, treasury: treasury.at })

// The registry begins with what is settled for good, and that takes some seconds.
for (let i = 0; i < 90; i++) { const { value } = await ask('getMultipleAccounts', [BOOK, ...ids.slice(0, 3).map(id => at[id])], { encoding: 'base64', commitment: 'finalized' }); if (value.every(Boolean)) break; await new Promise(r => setTimeout(r, 1000)) }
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
const had = await purse(owner), till = await purse(treasury)
ok('a rent of two days', (await plays(other, { do: 'rent', plot: one, days: 2, price: 6e6, turn: p.turn })).err)
assert.equal(await purse(owner) - had, 117e5); assert.equal(await purse(treasury) - till, 3e5); console.log('ok    the owner gets all but 2.5 %')
p = await land(one)
assert.equal(p.guest, other.at); assert.ok(Math.abs(p.until - Date.now() / 1000 - 2 * DAY) < 120, 'the clock of the chain: ' + p.until); assert.ok(holds(p, other.at, Date.now() / 1000) && !holds(p, owner.at, Date.now() / 1000))
assert.equal(await registry.paper(cat.at, { do: 'buy', plot: one, price: 3e8, turn: p.turn }), 'let')
no('buying what is let', await does([cat], say.buy({ buyer: cat.at, at: at[one], seller: owner.at, purse: treasury.at, turn: p.turn, most: 3e8 })), 'let')
no('giving away what is let', await does([owner], say.give({ owner: owner.at, at: at[one], turn: p.turn, to: cat.at })), 'let')
no('the admin prices land with an owner', await does([admin], say.setPrice({ admin: admin.at, at: at[one], turn: p.turn, sale: LEAST, rent: 0 })), 'owned')

// A building: whoever rents may build, the owner not; its receipt is there once.
const print = await printOf({ once: '0'.repeat(32), plot: one, size: [6, 4, 6], data: 'a hut' }), slip = await workAt(other.at, print), house = { do: 'build', plot: one, print, sum: 6e7 }, till2 = await purse(treasury)
assert.equal(await registry.paper(owner.at, house), 'not yours')
const hut = await paper(other, house), signedHut = signed(bytes(hut.tx), other); assert.deepEqual([readDeed(signedHut).do, readDeed(signedHut).work, hut.sum], ['build', slip, 6e7])
ok('a building is paid for', await sends(signedHut)); assert.equal(await purse(treasury) - till2, 6e7)
const kept = readWork((await ask('getAccountInfo', slip, { encoding: 'base64', commitment: 'confirmed' })).value); assert.deepEqual({ ...kept, time: 0 }, { print, builder: other.at, id: one, paid: 6e7, time: 0 }); assert.ok(Math.abs(kept.time - Date.now() / 1000) < 120)
no('the same one again', await does([other], say.build({ builder: other.at, at: at[one], purse: treasury.at, work: slip, print, sum: 6e7 })), 'been')
no('who owns it but has let it builds', await does([owner], say.build({ builder: owner.at, at: at[one], purse: treasury.at, work: await workAt(owner.at, print), print, sum: 6e7 })), 'not allowed')
no('the price goes to a friend', await does([other], say.build({ builder: other.at, at: at[one], purse: cat.at, work: await workAt(other.at, '1'.repeat(64)), print: '1'.repeat(64), sum: 6e7 })), 'changed')

// Land for somebody who was here early: three deeds in one transaction.
const rich = await purse(treasury)
ok('the game hands a plot over', await does([admin], ...handOver({ admin: admin.at, at: at[two], treasury: treasury.at, turn: 0, to: cat.at })))
p = await land(two); assert.equal(p.owner, cat.at); assert.equal(p.turn, 3); assert.equal(await purse(treasury) - rich, LEAST)
ok('and its new owner gives it on', (await plays(cat, { do: 'give', plot: two, to: ann.at, turn: 3 })).err)
assert.equal((await land(two)).owner, ann.at)
assert.equal(await registry.paper(ann.at, { do: 'give', plot: two, to: stranger().at, turn: 4 }), 'no wallet')

ok('a pause', await does([admin], say.setPaused({ admin: admin.at, paused: true })))
assert.equal(await registry.paper(bob.at, { do: 'buy', plot: three, price: 2e8, turn: 0 }), 'paused')
no('buying in a pause', await does([bob], say.buy({ buyer: bob.at, at: at[three], seller: treasury.at, purse: treasury.at, turn: 0, most: 2e8 })), 'paused')
ok('an owner gives all the same', (await plays(ann, { do: 'give', plot: two, to: cat.at, turn: 4 })).err)
ok('a new admin is named', await does([admin], say.offerAdmin({ admin: admin.at, to: bob.at })))
ok('and says yes', await does([bob], say.acceptAdmin({ admin: bob.at })))
no('the old one has nothing to say', await does([admin], say.setPaused({ admin: admin.at, paused: false })), 'not allowed')
ok('the pause is over', await does([bob], say.setPaused({ admin: bob.at, paused: false })))
p = (await ask('getAccountInfo', at[three], { encoding: 'base64', commitment: 'confirmed' })).value
assert.equal(p.owner, PROGRAM)
console.log('the day is over, everything as it should be')
