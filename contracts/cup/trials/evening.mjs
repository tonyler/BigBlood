// A whole evening against a real validator on this computer, said and read by v3/src/game/pot.js alone: the host locks a pot,
// the server lists and starts, a wrong result is stopped, a right one stands, a ticket and a wallet get their prizes.
//   node evening.mjs http://127.0.0.1:8899 <key file of the admin, with some SOL>
// It gives 1 SOL of its own test money to new keys and waits four minutes, for after the first stop the time in which a result can be stopped is four times as long.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Chain, fromFile, person } from '../chain.mjs'
import { unbase58 } from '../../../v3/src/game/chain.js'
import * as pot from '../../../v3/src/game/pot.js'

const [url, file] = process.argv.slice(2), { hostname } = new URL(url)
assert.ok(['127.0.0.1', 'localhost'].includes(hostname), 'only on this computer')
const chain = new Chain(url), admin = fromFile(file), made = () => person(randomBytes(32)), SOL = 1e9
const host = made(), server = made(), wallet = made(), ticket = made(), third = made(), goal = made().at
const has = async a => (await chain.ask('getBalance', a, { commitment: 'confirmed' })).value
const no = async (word, people, ...steps) => { await assert.rejects(chain.does(people, ...steps), e => e.message === word || assert.fail(`${e.message} ${e.logs?.join('\n')}`)); console.log('refused:', word) }
const gift = (to, sum) => { const data = new Uint8Array(12); data[0] = 2; new DataView(data.buffer).setBigUint64(4, BigInt(sum), true); return { program: pot.SYSTEM, keys: [{ address: admin.at, signs: true, writes: true }, { address: to, signs: false, writes: true }], data } }
const clock = async () => Number(Buffer.from((await chain.account('SysvarC1ock11111111111111111111111111111111')).data[0], 'base64').readBigInt64LE(32))
const until = async t => { while (await clock() < t) await new Promise(r => setTimeout(r, 1000)) }

await chain.does([admin], gift(host.at, 0.8 * SOL), gift(server.at, 0.2 * SOL))
const had = await chain.account(pot.CONFIG)
await chain.does([admin], had ? pot.say.setServer({ admin: admin.at, server: server.at }) : pot.say.initialize({ admin: admin.at, server: server.at, pot: 5e9, wait: 60, claim: 86400 }))
if (had) await chain.does([admin], pot.say.setLimits({ admin: admin.at, pot: 5e9, wait: 60, claim: 86400 }))
const id = Date.now(), night = await pot.nightAt(host.at, id), read = async () => pot.readNight(await chain.account(night)), plan = 'ab'.repeat(32), result = 'cd'.repeat(32)
const H = { host: host.at, night }, S = { server: server.at, night }
await chain.does([host], pot.say.create({ ...H, id, prizes: [0.3 * SOL, 0.1 * SOL], least: 2, until: await clock() + 7200, plan }))
let n = await read(); const { born } = n
assert.deepEqual([n.state, n.pot, n.host, n.id, n.plan], ['open', 0.4 * SOL, host.at, String(id), plan]); console.log('locked', n.pot / SOL)
await no('not allowed', [host], pot.say.add({ server: host.at, night, born, players: [{ key: host.at, wallet: true }] }))
await chain.does([server], pot.say.add({ ...S, born, players: [{ key: wallet.at, wallet: true }, { key: ticket.at, wallet: false }, { key: third.at, wallet: true }] }), pot.say.start({ ...S, born }))
await no('wrong state', [host], pot.say.cancel(H))
await chain.does([server], pot.say.result({ ...S, born, stops: 0, ranks: [{ who: 2, place: 1 }], result }))
await chain.does([host], pot.say.stop({ ...H, stops: 0 }))
await no('old result', [server], pot.say.result({ ...S, born, stops: 0, ranks: [{ who: 2, place: 1 }], result }))
await chain.does([server], pot.say.result({ ...S, born, stops: 1, ranks: [{ who: 1, place: 1 }, { who: 0, place: 2 }], result }))
n = await read(); assert.equal(pot.phase(n, await clock()), 'wait'); console.log('the result stands, now the four minutes')
await no('too early', [server], pot.say.pay({ night, slot: 1, to: wallet.at }))
await until(n.stopUntil)
// The ticket has no SOL: the server makes the transaction and pays the fee, the page looks at it and signs, the server sends it.
const want = { night, winner: ticket.at, slot: 0, to: goal }, tx = pot.transaction({ payer: server.at, steps: [pot.say.claim(want)], blockhash: await chain.fresh() })
const letter = pot.claimToSign(tx, want); assert.ok(letter); assert.equal(pot.claimToSign(tx, { ...want, to: host.at }), null)
await chain.sends(pot.sign(pot.sign(tx, ticket.at, ticket.signs(letter)), server.at, server.signs(pot.toSign(tx))))
assert.equal(await has(goal), 0.3 * SOL); console.log('the ticket has its prize')
await no('already paid', [server, ticket], pot.say.claim(want)); await no('too early', [server], pot.say.close(H))
await chain.does([server], pot.say.pay({ night, slot: 1, to: wallet.at })); assert.equal(await has(wallet.at), 0.1 * SOL)
n = await read(); assert.deepEqual([n.left, pot.phase(n, await clock())], [0, 'over'])
await chain.does([server], pot.say.close(H)); assert.equal(await chain.account(night), null)
const spent = 0.8 * SOL - 0.4 * SOL - await has(host.at); console.log('the host paid for the evening, besides the prizes:', spent, 'lamports'); assert.ok(spent > 0 && spent <= 20000 && Buffer.from(unbase58(night)).length === 32)
console.log('fine')
