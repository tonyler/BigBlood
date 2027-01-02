// Land on Solana: what is said to the contract is what the contract understands, what it wrote down is read and nothing odd
// is, and the page knows before anybody signs what the contract would say.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createPublicKey, createPrivateKey } from 'node:crypto'
import { BUDGET, base58, base64, tip, unbase58 } from '../src/game/chain.js'
import { PLOTS } from '../src/world/plots.js'
import { PROGRAM_DATA as CUP_DATA, PROGRAM as CUP, SYSTEM, findAt, readTransaction, signers, transaction } from '../src/game/pot.js'
import * as deeds from '../src/game/deeds.js'

// People made of a number, as in contracts/land/trials.
const A = n => base58(createPublicKey(createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), format: 'der', type: 'pkcs8' })).export({ format: 'der', type: 'spki' }).subarray(12))
const ADMIN = A(1), TREASURY = A(2), ANN = A(3), BEN = A(4), CLEO = A(5), PAYER = A(6), ADMIN2 = A(7), TREASURY2 = A(8), HASH = A(50)
const HOME = 'sunvale-r-003', SHOP = 'sunvale-c-001', AT = '8TAJPhWXprvNkjeTixaFn9ymVPKmoMi9hTVNX8218KtR', T0 = 1.8e9, DAY = 86400, SALE = 25e7, RENT = 5e6
const print = b => createHash('sha256').update(b).digest('hex').slice(0, 32), say = deeds.say

// Written by the contract's own code and Solana's own libraries: contracts/land/trials/tests/papers.rs. The first half of the
// SHA-256 of each transaction, and two of them in full, without the empty signatures.
const MADE = {
  initialize: '5f68db077a8e20fb1d47b33b040d0888', offerAdmin: '282e6ff4073f3fda211fe2d97ff710bb', acceptAdmin: '8a991d6c58a8af2f8d004f49174a957f', setTreasury: '03feb9ce74351950a79dbf7b236a66bd',
  setPaused: 'bad91024dc6304b3e5cd016a19f2b99a', make: '395271ce81f69516c7692810a93f0fde', setPrice: 'a4c44878ed9a9fcd3015f04b0c655431', buy: '190baca6b1d68681f2718ab84d916520',
  rent: '23acc2212e1da89957decd4e39b11f92', offer: '4546c13818b06155ad8d950d117cd1e1', give: '7b42faf601f9cc47bd6c0738b0b7d84f', build: '69b16b060d06b8357145e3ae8b78ae85',
}, GIFT = '35fbeb5fcb7787c42333129fb58075ad'
const BUY = '020003078a875fff1eb38451577acd5afee405456568dd7c89e090863a0557bc7af49f17ed4928c628d1c2c6eae90338905995612959273a5c63f93636c14614ac8737d16eb56cc5f12a342927ef82eabe43e7b5240e353a1656dad4ef09f21cad98a0a68139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b3940000000000000000000000000000000000000000000000000000000000000000347da444eee06bdf98cc9bcf34a074e844bb76066f00012b7e8efd7b37e05a97bdf100bd1b6214fc00c5180d4e11b0a9af264cb0a87317d844f7f0d354925f965e212c0980e4b39fc09721134aa02109374edfd260c0d3d03cb501c8d65457a90105060602010303041866063d1201daebea030000000000000080b2e60e00000000'
// Accounts as the contract left them.
const LIES = {
  settings: '9b0caae01efacc8201fe008a88e3dd7409f195fd52db2d3cba5d72ca6709bf1d94121bf3748801b40f6f5c00000000000000000000000000000000000000000000000000000000000000008139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394',
  asked: '9b0caae01efacc8201fe018a88e3dd7409f195fd52db2d3cba5d72ca6709bf1d94121bf3748801b40f6f5cea4a6c63e29c520abef5507b132ec5f9954776aebebe7b92421eea691446d22c8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394',
  new: '535206fe2e04cee601ff73756e76616c652d722d3030330000000000000000000000000000000000000000000000000000000000000000000000000000000000000080b2e60e00000000404b4c000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
  let: '535206fe2e04cee601ff73756e76616c652d722d3030330000000100000000000000000000000000000000000000000000000000000000000000000000000000000080b2e60e00000000404b4c0000000000ca93ac1705187071d67b83c7ff0efe8108e8ec4530575d7726879333dbdabe7c80c64d6b00000000',
  work: '8c0450e61fe955af01ff5e212c0980e4b39fc09721134aa02109374edfd260c0d3d03cb501c8d65457a96e7a1cdd29b0b78fd13af4c5598feff4ef2a97166e3ca6f2e4fbfccd80505bf173756e76616c652d722d303033000000008793030000000080c64d6b00000000',
  letByAnn: '535206fe2e04cee601ff73756e76616c652d722d3030330000000400000000000000ed4928c628d1c2c6eae90338905995612959273a5c63f93636c14614ac8737d100ca9a3b00000000404b4c00000000006e7a1cdd29b0b78fd13af4c5598feff4ef2a97166e3ca6f2e4fbfccd80505bf18053756b00000000',
}
const raw = k => Uint8Array.from(Buffer.from(LIES[k], 'hex')), lies = (k, change = d => d) => { const d = raw(k); return { owner: deeds.PROGRAM, data: [base64(change(d) ?? d), 'base64'] } }
const wrap = (steps, payer = PAYER) => transaction({ payer, steps: [].concat(steps), blockhash: HASH })
// The library sorts the addresses inside each group (who signs, what is written to), ours stand in the order they are needed in.
// Both mean the same, so ours are sorted too before they are compared.
const sorted = tx => {
  const t = readTransaction(tx), n = t.keys.length, from = 1 + 64 * t.signatures.length + 4, out = tx.slice(), bytes = k => Buffer.from(unbase58(k.address)).toString('hex')
  const group = k => k.address === t.payer ? 0 : k.signs ? k.writes ? 1 : 2 : k.writes ? 3 : 4, order = [...t.keys].sort((a, b) => group(a) - group(b) || (bytes(a) < bytes(b) ? -1 : 1)), place = new Map(order.map((k, i) => [k.address, i]))
  order.forEach((k, i) => out.set(unbase58(k.address), from + 32 * i))
  let i = from + 32 * n + 33
  for (const s of t.steps) { out[i++] = place.get(s.program); i++; for (const k of s.keys) out[i++] = place.get(k.address); i += 1 + s.data.length }
  assert.equal(i, tx.length); return out
}
const at = AT, turn = 0, purse = TREASURY, PRINT = '5e212c0980e4b39fc09721134aa02109374edfd260c0d3d03cb501c8d65457a9', work = await deeds.workAt(ANN, PRINT)
const STEPS = {
  initialize: say.initialize({ admin: ADMIN, treasury: TREASURY }), offerAdmin: say.offerAdmin({ admin: ADMIN, to: ADMIN2 }), acceptAdmin: say.acceptAdmin({ admin: ADMIN2 }), setTreasury: say.setTreasury({ admin: ADMIN, treasury: TREASURY2 }),
  setPaused: say.setPaused({ admin: ADMIN, paused: true }), make: say.make({ admin: ADMIN, at, id: HOME, sale: SALE, rent: RENT }), setPrice: say.setPrice({ admin: ADMIN, at, turn: 7, sale: SALE, rent: 0 }),
  buy: say.buy({ buyer: ANN, at, seller: TREASURY, purse, turn: 3, most: SALE }), rent: say.rent({ buyer: BEN, at, seller: ANN, purse, turn: 300, days: 30, most: 30 * RENT }),
  offer: say.offer({ owner: ANN, at, turn: 2n ** 64n - 2n, sale: 5e9, rent: RENT }), give: say.give({ owner: ANN, at, turn: 4, to: CLEO }), build: say.build({ builder: ANN, at, purse, work, print: PRINT, sum: 6e7 }),
}

test('every step is byte for byte what the contract and the libraries of Solana make of it', () => {
  assert.deepEqual(Object.keys(STEPS).sort(), Object.keys(say).sort()); assert.deepEqual(Object.keys(MADE).sort(), Object.keys(say).sort())
  for (const [k, s] of Object.entries(STEPS)) assert.equal(print(sorted(wrap(s))), MADE[k], k)
  assert.equal(Buffer.from(sorted(wrap(STEPS.buy))).toString('hex'), '02' + '00'.repeat(128) + BUY)
  assert.equal(print(sorted(wrap(deeds.handOver({ admin: ADMIN, at, treasury: TREASURY, turn: 0, to: ANN })))), GIFT)
})

test('addresses are where the contract has them, and every plot of the map has one of its own', async () => {
  assert.equal(await deeds.plotAt(HOME), AT); assert.equal(await deeds.plotAt(SHOP), '3Qmdqg22SZiecrAji4WeXUw1MiPpXFGzrYrPkMcPTZ2u')
  assert.equal(await deeds.workAt(CLEO, PRINT), '2vN98LgJuCA9vw9mBEzf5y569F1BZQoUeTrqNXF7XWPN'); assert.equal(await findAt([Buffer.from('config')], deeds.PROGRAM), deeds.BOOK)
  const loader = 'BPFLoaderUpgradeab1e11111111111111111111111'
  assert.equal(await findAt([unbase58(CUP)], loader), CUP_DATA); assert.equal(await findAt([unbase58(deeds.PROGRAM)], loader), deeds.PROGRAM_DATA)
  const all = await Promise.all(PLOTS.map(p => deeds.plotAt(p.id))); assert.equal(new Set(all).size, PLOTS.length)
  for (const bad of ['', 'Sunvale', 'a b', 'a'.repeat(17), 'é', null, undefined, 3]) await assert.rejects(async () => deeds.plotAt(bad), /no such plot/)
})

test('what is written wrongly is not written at all', () => {
  const buy = { buyer: ANN, at, seller: BEN, purse, turn, most: 1 }, build = { builder: ANN, at, purse, work, print: PRINT, sum: 1e6 }, offer = { owner: ANN, at, turn, sale: 1e6, rent: 1e6 }, rent = { ...buy, days: 1 }
  say.buy(buy); say.offer(offer); say.rent(rent); say.build(build)
  for (const bad of [{ sum: 0 }, { sum: 999999 }, { sum: 5e9 + 1 }, { sum: undefined }, { print: PRINT.slice(1) }, { print: PRINT.toUpperCase() }, { print: null }, { work: null }, { purse: 'x' }]) assert.throws(() => say.build({ ...build, ...bad }), /deeds: /)
  for (const bad of [{ turn: -1 }, { turn: 1.5 }, { turn: '1' }, { turn: 2n ** 64n }, { most: NaN }, { most: undefined }, { most: 2 ** 53 }, { buyer: 'x' }, { seller: undefined }, { purse: undefined }, { at: null }]) assert.throws(() => say.buy({ ...buy, ...bad }), /deeds: /)
  for (const bad of [{ sale: 999999 }, { sale: 5e9 + 1 }, { rent: 15e7 + 1 }, { rent: -1 }, { rent: null }]) assert.throws(() => say.offer({ ...offer, ...bad }), /deeds: /)
  for (const days of [0, 31, 1.5, '3', undefined]) assert.throws(() => say.rent({ ...rent, days }), /deeds: /)
  assert.throws(() => say.setPaused({ admin: ADMIN, paused: 1 }), /deeds: /)
})

test('a plot and the settings are read as the contract wrote them', () => {
  assert.deepEqual(deeds.readPlot(lies('new'), HOME), { id: HOME, turn: 0, owner: null, sale: SALE, rent: RENT, guest: null, until: 0 })
  assert.deepEqual(deeds.readPlot(lies('let')), { id: HOME, turn: 1, owner: null, sale: SALE, rent: RENT, guest: BEN, until: T0 + 3 * DAY })
  assert.deepEqual(deeds.readPlot({ owner: deeds.PROGRAM, data: raw('letByAnn') }, HOME), { id: HOME, turn: 4, owner: ANN, sale: 1e9, rent: RENT, guest: CLEO, until: T0 + 33 * DAY })
  assert.deepEqual(deeds.readBook(lies('settings')), { paused: false, admin: ADMIN, offeredTo: null, treasury: TREASURY })
  assert.deepEqual(deeds.readBook(lies('asked')), { paused: true, admin: ADMIN, offeredTo: ADMIN2, treasury: TREASURY })
})

test('the receipt of a building is read as the contract wrote it, and nothing odd is', () => {
  assert.deepEqual(deeds.readWork(lies('work')), { print: PRINT, builder: CLEO, id: HOME, paid: 6e7, time: T0 + 3 * DAY })
  for (const a of [null, {}, lies('letByAnn'), { ...lies('work'), owner: SYSTEM }, lies('work', d => d.slice(0, 105)), lies('work', d => { d[8] = 2 }), lies('work', d => { d.fill(0, 42, 74) }), lies('work', d => { d[74] = 65 }), lies('work', d => { d.fill(0, 90, 98) }), lies('work', d => { d[97] = 1 })]) assert.equal(deeds.readWork(a), null)
  assert.equal(deeds.readPlot(lies('work')), null)
})

test('the fingerprint of a building is that of its place, its size, its pieces and its number, and of nothing else', async () => {
  const one = { once: '0'.repeat(32), plot: HOME, size: [6, 4, 6], data: 'abc' }, is = await deeds.printOf(one); assert.match(is, /^[0-9a-f]{64}$/)
  assert.equal(is, createHash('sha256').update(JSON.stringify(['sunvale work', one.once, HOME, [6, 4, 6], 'abc'])).digest('hex')); assert.equal(await deeds.printOf({ ...one, title: 'x' }), is)
  for (const other of [{ once: '1'.repeat(32) }, { plot: SHOP }, { size: [6, 4, 7] }, { data: 'abd' }]) assert.notEqual(await deeds.printOf({ ...one, ...other }), is)
})

test('nothing odd is read: other programs, kinds, lengths, versions, and what cannot be', () => {
  const no = (account, id) => assert.equal(deeds.readPlot(account, id), null), good = lies('letByAnn')
  assert.ok(deeds.readPlot(good, HOME)); no(good, SHOP)
  for (const a of [null, undefined, {}, 'x', [], { ...good, owner: SYSTEM }, { ...good, owner: CUP }, { ...good, data: good.data[0] }, { ...good, data: [good.data[0], 'base58'] }, { ...good, data: ['***', 'base64'] }, { ...good, data: [good.data[0]] }, { ...good, data: null }, { ...good, data: ['A'.repeat(1e6), 'base64'] }, lies('settings')]) no(a)
  no(lies('letByAnn', d => d.slice(0, 121))); no(lies('letByAnn', d => Uint8Array.from([...d, 0])))
  const set = (i, ...b) => lies('letByAnn', d => { d.set(b, i) })
  no(set(0, 0)); no(set(8, 2)); no(set(10, 65)); no(set(10, 0)); no(set(12, 0))      // kind, version, and three names nobody writes
  no(set(33, 255)); no(set(73, 1)); no(set(66, 1, 0, 0, 0)); no(set(81, 1)); no(set(121, 128)) // sums past all bounds, a price too small
  no(set(82, ...new Uint8Array(32))); no(set(114, ...new Uint8Array(8)))             // a rent without a guest, a guest without an end
  no(lies('letByAnn', d => { d.copyWithin(82, 34, 66) }))                            // the owner as their own guest
  assert.equal(deeds.readBook(good), null); assert.equal(deeds.readBook(lies('settings', d => { d[10] = 2 })), null)
  assert.equal(deeds.readBook(lies('settings', d => { d.fill(0, 75, 107) })), null); assert.equal(deeds.readBook(lies('settings', d => { d.fill(0, 11, 43) })), null)
  // Any byte changed at random: it is read as something that can be, or not at all, and never does anything throw.
  let seed = 7; const any = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
  for (let i = 0; i < 3000; i++) { const p = deeds.readPlot(lies('letByAnn', d => { d[any(122)] = any(256) })); if (p) assert.ok(p.sale <= 5e9 && p.rent <= 15e7 && p.guest !== p.owner && Number.isSafeInteger(p.turn)) }
})

const book = deeds.readBook(lies('settings')), now = T0 + 4 * DAY, mine = { id: HOME, turn: 4, owner: ANN, sale: 1e9, rent: RENT, guest: null, until: 0 }
const ask = (ask, who = BEN, p = mine, b = book, t = now) => { const d = deeds.deal({ turn: 4, ...ask }, who, p, b, AT, t); return typeof d === 'string' ? d : d.sum }

test('the page knows beforehand what the contract would say', () => {
  const buy = { do: 'buy', price: 1e9 }, rent = { do: 'rent', days: 3, price: RENT }, guest = { ...mine, guest: CLEO, until: now + 2 * DAY }, game = { ...mine, owner: null }
  assert.equal(ask(buy), 1e9); assert.equal(ask(rent), 3 * RENT); assert.equal(ask({ do: 'offer', sale: 0, rent: 0 }, ANN), 0); assert.equal(ask({ do: 'give', to: BEN }, ANN), 0)
  assert.deepEqual(deeds.deal({ ...buy, turn: 4 }, BEN, mine, book, AT, now), { step: say.buy({ buyer: BEN, at: AT, seller: ANN, purse, turn: 4, most: 1e9 }), sum: 1e9, to: ANN })
  assert.equal(deeds.deal({ ...buy, turn: 4 }, BEN, game, book, AT, now).to, TREASURY)
  assert.equal(ask(buy, ANN), 'yours'); assert.equal(ask(buy, TREASURY, game), 'yours'); assert.equal(ask(buy, BEN, guest), 'let'); assert.equal(ask(buy, CLEO, guest), 'let'); assert.equal(ask(rent, BEN, guest), 'let'); assert.equal(ask(rent, CLEO, guest), 3 * RENT)
  assert.equal(ask(buy, BEN, { ...mine, sale: 0 }), 'gone'); assert.equal(ask(rent, BEN, { ...mine, rent: 0 }), 'gone')
  assert.equal(ask({ ...buy, price: 1e9 - 1 }), 'changed'); assert.equal(ask({ ...buy, turn: 3 }), 'changed'); assert.equal(ask({ do: 'offer', sale: 0, rent: 0, turn: 5 }, ANN), 'changed')
  assert.equal(ask({ do: 'offer', sale: 0, rent: 0 }, BEN), 'not yours'); assert.equal(ask({ do: 'give', to: CLEO }, BEN), 'not yours'); assert.equal(ask({ do: 'give', to: BEN }, ANN, guest), 'let')
  // A pause stops buying and renting and nothing else.
  const paused = { ...book, paused: true }; assert.equal(ask(buy, BEN, mine, paused), 'paused'); assert.equal(ask(rent, BEN, mine, paused), 'paused'); assert.equal(ask({ do: 'offer', sale: 0, rent: 0 }, ANN, mine, paused), 0); assert.equal(ask({ do: 'give', to: BEN }, ANN, mine, paused), 0)
  // A building is paid for by whoever holds the land, to the purse of the game, and no turn has to fit.
  const house = { do: 'build', print: PRINT, sum: 6e7, work, turn: 99 }; assert.deepEqual(deeds.deal(house, ANN, mine, book, AT, now), { step: STEPS.build, sum: 6e7, to: TREASURY })
  assert.equal(ask(house), 'not yours'); assert.equal(ask(house, ANN, guest), 'not yours'); assert.equal(ask(house, CLEO, guest), 6e7); assert.equal(ask(house, TREASURY, game), 'not yours'); assert.equal(ask(house, TREASURY, { ...mine, owner: TREASURY }), 'yours'); assert.equal(ask(house, ANN, mine, paused), 'paused')
  for (const sum of [0, 999999, 5e9 + 1, 1e6 + .5, null, '6e7']) assert.equal(ask({ ...house, sum }, ANN), 'nonsense')
  // 30 days ahead and not a second more; in the last paid second it is still let, and then free.
  assert.equal(ask({ ...rent, days: 28 }, CLEO, guest), 28 * RENT); assert.equal(ask({ ...rent, days: 29 }, CLEO, guest), 'long'); assert.equal(ask({ ...rent, days: 30 }), 30 * RENT)
  assert.equal(ask(buy, BEN, guest, book, guest.until - 1), 'let'); assert.equal(ask(buy, BEN, guest, book, guest.until), 1e9)
  for (const [a, who] of [[null], [{ do: 'steal' }], [buy, 'x'], [buy, SYSTEM], [buy, null], [{ ...rent, days: 31 }], [{ ...rent, days: '3' }], [{ do: 'give', to: ANN }, ANN], [{ do: 'give', to: SYSTEM }, ANN], [{ do: 'give', to: 'x' }, ANN], [{ do: 'offer', sale: 1, rent: 0 }, ANN], [{ do: 'offer', sale: null, rent: 0 }, ANN], [{ do: 'offer', sale: 0, rent: 15e7 + 1 }, ANN]]) assert.equal(ask(a, who === undefined ? BEN : who), 'nonsense')
  assert.ok(deeds.holds(guest, CLEO, now) && !deeds.holds(guest, ANN, now) && deeds.holds(guest, ANN, guest.until) && !deeds.holds(game, null, now))
})

test('the referee passes on one deed of a player and nothing else', () => {
  const steps = { buy: STEPS.buy, rent: say.rent({ buyer: ANN, at, seller: BEN, purse, turn: 9, days: 2, most: 5 }), offer: say.offer({ owner: ANN, at, turn: 9, sale: 0, rent: RENT }), give: STEPS.give }
  const read = (s, who = ANN) => deeds.readDeed(wrap(s, who))
  assert.deepEqual(read(steps.buy), { do: 'buy', who: ANN, at, turn: 3, seller: TREASURY, purse, most: SALE, blockhash: HASH }); assert.deepEqual(read(steps.rent), { do: 'rent', who: ANN, at, turn: 9, seller: BEN, purse, days: 2, most: 5, blockhash: HASH })
  assert.deepEqual(read(steps.offer), { do: 'offer', who: ANN, at, turn: 9, sale: 0, rent: RENT, blockhash: HASH }); assert.deepEqual(read(steps.give), { do: 'give', who: ANN, at, turn: 4, to: CLEO, blockhash: HASH })
  assert.deepEqual(read(STEPS.build), { do: 'build', who: ANN, at, purse, work, print: PRINT, sum: 6e7, blockhash: HASH }); assert.equal(read(STEPS.build, PAYER), null); assert.equal(read([STEPS.build, steps.buy]), null)
  // A wallet may say how much work it is, and order the addresses in its own way.
  const budget = { program: 'ComputeBudget111111111111111111111111111111', keys: [], data: Uint8Array.from([2, 64, 13, 3, 0]) }
  assert.equal(read([budget, steps.buy]).do, 'buy')
  const tx = wrap(steps.rent, ANN), other = tx.slice(), swap = 65 + 4 + 32; other.copyWithin(swap, swap + 32, swap + 64); other.set(tx.subarray(swap, swap + 32), swap + 32)
  const keys = readTransaction(tx).keys.map(k => k.address), i = tx.length - 25 - 1 - 6; assert.deepEqual([...tx.subarray(i, i + 6)], [deeds.BOOK, at, ANN, BEN, TREASURY, SYSTEM].map(a => keys.indexOf(a)))
  for (let k = i; k < i + 6; k++) other[k] = { 1: 2, 2: 1 }[tx[k]] ?? tx[k]
  assert.notDeepEqual(other, tx); assert.deepEqual(deeds.readDeed(other), deeds.readDeed(tx))
  // Somebody else pays or signs too, two at once, money beside it, a step of the admin, cut, longer, or more rights than needed.
  const pay = { program: SYSTEM, keys: [{ address: ANN, signs: true, writes: true }, { address: BEN, signs: false, writes: true }], data: Uint8Array.from([2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]) }
  assert.equal(read(steps.buy, PAYER), null); assert.equal(read([steps.buy, steps.offer]), null); assert.equal(read([steps.buy, pay]), null); assert.equal(read([pay]), null); assert.equal(read(STEPS.setPaused, ADMIN), null); assert.equal(read([budget]), null)
  assert.equal(read({ ...steps.buy, data: steps.buy.data.slice(0, -1) }), null); assert.equal(read({ ...steps.buy, data: Uint8Array.from([...steps.buy.data, 0]) }), null); assert.equal(read({ ...steps.buy, keys: steps.buy.keys.slice(0, 5) }), null)
  assert.equal(read({ ...steps.buy, keys: [...steps.buy.keys, { address: CLEO, signs: false, writes: false }] }), null); assert.equal(read({ ...steps.buy, keys: steps.buy.keys.map(k => ({ ...k, writes: true })) }), null)
  assert.equal(read([{ ...budget, keys: [{ address: CLEO, signs: false, writes: true }] }, steps.buy]), null)
  for (const x of [null, '', new Uint8Array(0), tx.slice(0, -1), Uint8Array.from([...tx, 0]), new Uint8Array(2000)]) assert.equal(deeds.readDeed(x), null)
  assert.deepEqual(signers(tx), [ANN])
})

test('what a wallet adds: one limit, one tip, and never more than 0.0001 SOL', () => {
  const says = (kind, n, size = kind === 3 ? 8 : 4, keys = []) => ({ program: BUDGET, keys, data: Uint8Array.from([kind, ...new Uint8Array(new BigUint64Array([BigInt(n)]).buffer)].slice(0, size + 1)) }), limit = n => says(2, n), price = n => says(3, n), step = STEPS.buy
  for (const [steps, sum] of [[[step], 0], [[step, step, step], 0], [[limit(2e5), step], 0], [[limit(4e4), step], 0], [[price(0), step], 0], [[limit(2e5), price(5e5), step], 1e5], [[step, price(5e5), limit(2e5)], 1e5], [[limit(4e4), price(25e5), step], 1e5], [[limit(0), price(2 ** 50), step], 0], [[limit(1), price(1), step], 1],
    // Without a limit it is so many units for each step, and some for the one that says it.
    [[price(1e6 * 1e5 / 203000 | 0), step], 1e5], [[price(1e5), step, step, step], 60300], [[price(5e4), ...Array(9).fill(step)], 7e4]]) assert.equal(tip(steps), sum)
  for (const steps of [[limit(2e5 + 1), step], [limit(2 ** 32 - 1), step], [limit(2e5), price(500001), step], [price(492612), step], [price(2n ** 64n - 1n), step], [limit(4e4), limit(4e4), step], [price(1), price(1), step], [says(0, 1), step], [says(1, 262144), step], [says(4, 1), step], [says(255, 1), step],
    [says(2, 1, 3), step], [says(2, 1, 5), step], [says(3, 1, 4), step], [{ ...limit(1), data: new Uint8Array(0) }, step], [says(2, 1, 4, [{ address: CLEO, signs: false, writes: false }]), step]]) { assert.equal(tip(steps), null); assert.equal(deeds.readDeed(wrap(steps, ANN)), null) }
  assert.equal(deeds.readDeed(wrap([limit(4e4), price(25e5), step], ANN)).do, 'buy')
})

test('a wallet is only shown what the player asked for, and only that is taken back from it', () => {
  const limit = { program: BUDGET, keys: [], data: Uint8Array.from([2, 64, 13, 3, 0]) }, high = { ...limit, data: Uint8Array.from([3, 0, 0, 0, 1, 0, 0, 0, 0]) }
  const all = {
    buy: [say.buy({ buyer: ANN, at, seller: BEN, purse, turn: 9, most: 1e9 }), { most: 1e9 }, { most: 1e9 - 1 }], rent: [say.rent({ buyer: ANN, at, seller: BEN, purse, turn: 9, days: 2, most: 1e7 }), { days: 2, most: 1e7 }, { most: 5e6 }, { days: 3 }, { days: '2' }],
    offer: [say.offer({ owner: ANN, at, turn: 9, sale: 0, rent: 5e6 }), { sale: 0, rent: 5e6 }, { sale: 5e6 }, { rent: 0 }, { sale: null }], give: [say.give({ owner: ANN, at, turn: 9, to: CLEO }), { to: CLEO }, { to: BEN }, { to: undefined }],
    build: [STEPS.build, { work, print: PRINT, sum: 6e7 }, { sum: 6e7 - 1 }, { print: '0'.repeat(64) }, { work: at }],
  }
  for (const [does, [step, more, ...others]] of Object.entries(all)) {
    const wanted = { do: does, who: ANN, at, turn: 9, ...more }, tx = wrap(step, ANN); assert.deepEqual(deeds.deedToSign(tx, wanted), deeds.readDeed(tx)); assert.deepEqual(deeds.deedSigned(tx, wanted), deeds.readDeed(tx))
    for (const other of [{ do: 'x' }, { do: does === 'buy' ? 'rent' : 'buy' }, { who: BEN }, { at: BEN }, ...does === 'build' ? [] : [{ turn: 8 }, { turn: '9' }], ...others]) for (const reads of [deeds.deedToSign, deeds.deedSigned]) assert.equal(reads(tx, { ...wanted, ...other }), null, does + JSON.stringify(other))
    // A word about the work is the wallet's own, so it can not be there before.
    assert.equal(deeds.deedToSign(wrap([limit, step], ANN), wanted), null); assert.equal(deeds.deedSigned(wrap([limit, step], ANN), wanted).do, does); assert.equal(deeds.deedSigned(wrap([limit, high, step], ANN), wanted), null)
    for (const bad of [null, undefined, {}]) assert.equal(deeds.deedToSign(tx, bad), null); assert.equal(deeds.deedToSign(tx.slice(1), wanted), null); assert.equal(deeds.deedToSign(null, wanted), null)
  }
})

test('the admin and the purse of the game are two wallets', () => {
  const all = { admin: ADMIN, at, treasury: TREASURY, turn: 0, to: ANN }; assert.equal(deeds.handOver(all).length, 3); assert.throws(() => deeds.handOver({ ...all, treasury: ADMIN }), /the same/)
})

test('refusals and prices in words', () => {
  const no = n => deeds.trouble({ InstructionError: [0, { Custom: n }] })
  assert.deepEqual([no(6001), no(6004), no(6006), no(6007), no(6012), no(6013), no(6014), no(1), no(0)], ['paused', 'changed', 'let', 'gone', 'no wallet', 'sums', 'changed', 'poor', 'been'])
  for (const x of [null, undefined, 'x', {}, { InstructionError: [] }, { InstructionError: [0, 'x'] }]) assert.equal(deeds.trouble(x), null)
  assert.equal(no(6015), null); assert.equal(no(3010), null)
  for (const [n, t] of [[0, '0'], [1, '0.000000001'], [25e7, '0.25'], [1e9, '1'], [5e9 - 1, '4.999999999'], [1e6, '0.001']]) { assert.equal(deeds.sol(n), t); assert.equal(deeds.lamports(t), n) }
  assert.equal(deeds.lamports(' 0,25 '), 25e7); for (const t of ['', '.5', '1.', '-1', '1e3', '0.0000000001', '1,000.5', 'x', null, undefined, '12345678']) assert.equal(deeds.lamports(t), null)
})
