// The special clothes on Solana: what is said to the contract is what the contract understands, what it wrote down is read and
// nothing odd is, and a paper that does anything but what was clicked is never signed and never sent on.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createPublicKey, createPrivateKey } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { base58, base64, unbase58 } from '../src/game/chain.js'
import { SYSTEM, findAt, readTransaction, transaction } from '../src/game/pot.js'
import { STYLE } from '../src/game/shelf.js'
import * as wares from '../src/game/wares.js'
const { LEAST, MOST, PLENTY, PROGRAM, PROGRAM_DATA, SHOP, deal, fits, left, ownedAt, pieceAt, readOwned, readPiece, readShop, readWare, say, trouble } = wares

// People made of a number, as in contracts/style/trials.
const A = n => base58(createPublicKey(createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, n)]), format: 'der', type: 'pkcs8' })).export({ format: 'der', type: 'spki' }).subarray(12))
const ADMIN = A(1), TREASURY = A(2), ANN = A(3), BEN = A(4), CLEO = A(5), HASH = A(50), ID = 'royal', PRICE = 5e7
const read = f => readFileSync(new URL('../../contracts/style/program/src/' + f, import.meta.url), 'utf8')
const code = read('lib.rs'), state = read('state.rs')
const at = { piece: await pieceAt(ID), owned: await ownedAt(ID, ANN), theirs: await ownedAt(ID, CLEO) }
const STEPS = {
  initialize: say.initialize({ admin: ADMIN, treasury: TREASURY }), propose_admin: say.offerAdmin({ admin: ADMIN, to: BEN }), accept_admin: say.acceptAdmin({ admin: BEN }), set_treasury: say.setTreasury({ admin: ADMIN, treasury: BEN }),
  set_paused: say.setPaused({ admin: ADMIN, paused: true }), make_piece: say.make({ admin: ADMIN, piece: at.piece, id: ID, most: 300, price: PRICE, sale: true }), set_offer: say.setOffer({ admin: ADMIN, piece: at.piece, price: MOST, sale: false }),
  lower_most: say.lowerMost({ admin: ADMIN, piece: at.piece, most: 300 }), buy: say.buy({ buyer: ANN, piece: at.piece, owned: at.owned, treasury: TREASURY, most: PRICE }), give: say.give({ owner: ANN, owned: at.owned, to: CLEO, theirs: at.theirs }),
}

test('every step has the accounts of the contract, in its order, with its rights, and its words', () => {
  const sizes = { 'Pubkey': 32, 'bool': 1, 'u32': 4, 'u64': 8, '[u8; ID_LEN]': 16 }, said = [...code.matchAll(/pub fn (\w+)\(ctx: Context<(\w+)>([^)]*)\)/g)]
  assert.deepEqual(said.map(m => m[1]).sort(), Object.keys(STEPS).sort()); assert.equal(Object.keys(say).length, said.length)
  for (const [, name, group, args] of said) {
    const s = STEPS[name], body = code.split(`pub struct ${group}<'info> {`)[1].split('\n}')[0]
    // An account is written to if it says `mut` or is made here.
    const want = [...body.matchAll(/(?:#\[account\((.*)\)\]\s+)?pub (\w+): (\w+)</g)].map(m => ({ signs: m[3] === 'Signer', writes: /^(mut|init)\b/.test(m[1] ?? '') }))
    assert.deepEqual(s.keys.map(({ signs, writes }) => ({ signs, writes })), want, name)
    assert.equal(Buffer.from(s.data.subarray(0, 8)).toString('hex'), createHash('sha256').update('global:' + name).digest('hex').slice(0, 16), name)
    assert.equal(s.data.length, 8 + args.split(/, (?=\w+:)/).filter(Boolean).reduce((n, a) => n + sizes[a.split(': ')[1]], 0), name)
  }
  assert.equal(Buffer.from(STEPS.make_piece.data.subarray(8)).toString('hex'), Buffer.from('royal').toString('hex') + '00'.repeat(11) + '2c010000' + '80f0fa0200000000' + '01')
  assert.equal(Buffer.from(STEPS.buy.data.subarray(8)).toString('hex'), '80f0fa0200000000')
})

test('addresses, bounds and refusals are those of the contract', async () => {
  const e = s => new TextEncoder().encode(s)
  assert.equal(PROGRAM, /declare_id!\("(\w+)"\)/.exec(code)[1])
  assert.ok(STYLE === '' || STYLE === PROGRAM, 'the switch is off, or names this program')
  assert.equal(SHOP, await findAt([e('config')], PROGRAM)); assert.equal(PROGRAM_DATA, await findAt([unbase58(PROGRAM)], 'BPFLoaderUpgradeab1e11111111111111111111111'))
  assert.equal(at.piece, await findAt([e('piece'), e('royal'), new Uint8Array(11)], PROGRAM)); assert.equal(at.owned, await findAt([e('owned'), e('royal'), new Uint8Array(11), unbase58(ANN)], PROGRAM))
  assert.equal(new Set(Object.values(at)).size, 3)
  const number = k => Number(new RegExp(`${k}: u\\d+ = ([\\d_]+)`).exec(state)[1].replaceAll('_', ''))
  assert.deepEqual([LEAST, MOST, PLENTY], [number('LEAST'), number('MOST_PRICE'), number('PLENTY')])
  const names = state.split('pub enum StyleError')[1].match(/^ {4}[A-Z]\w+/gm).map(s => s.trim()), no = n => trouble({ InstructionError: [0, { Custom: n }] })
  assert.deepEqual(names.map((n, i) => n + ': ' + no(6000 + i)), ['NotAllowed: not allowed', 'Paused: paused', 'BadId: bad name', 'BadPrice: bad price', 'BadNumber: bad number', 'NotOnSale: gone', 'SoldOut: sold out', 'TooDear: changed', 'WrongTreasury: changed', 'Yours: yours', 'BadWallet: no wallet'])
  assert.deepEqual([no(1), no(0), no(6011), no(3012), trouble(null), trouble('x')], ['poor', 'have', null, null, null, null])
  for (const f of [() => say.buy({ buyer: ANN, piece: at.piece, owned: at.owned, treasury: TREASURY, most: 0 }), () => say.buy({ buyer: ANN, piece: 'x', owned: at.owned, treasury: TREASURY, most: PRICE }), () => say.setOffer({ admin: ADMIN, piece: at.piece, price: MOST + 1, sale: true }),
    () => say.make({ admin: ADMIN, piece: at.piece, id: 'Royal', most: 1, price: PRICE, sale: true }), () => say.make({ admin: ADMIN, piece: at.piece, id: ID, most: 0, price: PRICE, sale: true }), () => say.setPaused({ admin: ADMIN, paused: 1 }), () => say.lowerMost({ admin: ADMIN, piece: at.piece, most: 1.5 })]) assert.throws(f)
  await assert.rejects(async () => pieceAt('')); await assert.rejects(async () => pieceAt('x'.repeat(17))); await assert.rejects(async () => ownedAt(ID, 'me'))
})

// Accounts written down as state.rs says: in its order, little end first.
const kind = n => [...createHash('sha256').update('account:' + n).digest().subarray(0, 8)], small = (n, size) => Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** i) % 256), id16 = t => [...Buffer.from(t.padEnd(16, '\0'))]
const pieceBytes = ({ id = ID, price = PRICE, sale = true, most = 50, sold = 6 } = {}) => [...kind('Piece'), 1, 254, ...id16(id), ...small(price, 8), sale ? 1 : 0, ...small(most, 4), ...small(sold, 4)]
const ownedBytes = ({ id = ID, owner = ANN, serial = 7 } = {}) => [...kind('Owned'), 1, 255, ...id16(id), ...unbase58(owner), ...small(serial, 4)]
const shopBytes = ({ paused = false, admin = ADMIN, next = SYSTEM, treasury = TREASURY } = {}) => [...kind('Config'), 1, 253, paused ? 1 : 0, ...unbase58(admin), ...unbase58(next), ...unbase58(treasury)]
const lies = (d, owner = PROGRAM) => ({ owner, data: [base64(d), 'base64'] })

test('what lies on the chain is read, and nothing odd is', () => {
  assert.deepEqual(readPiece(lies(pieceBytes()), ID), { id: ID, price: PRICE, sale: true, most: 50, sold: 6 })
  assert.deepEqual(readOwned(lies(ownedBytes()), ID, ANN), { id: ID, owner: ANN, serial: 7 })
  assert.deepEqual(readShop(lies(shopBytes())), { paused: false, admin: ADMIN, offeredTo: null, treasury: TREASURY })
  assert.deepEqual(readShop({ owner: PROGRAM, data: Uint8Array.from(shopBytes({ paused: true, next: BEN })) }), { paused: true, admin: ADMIN, offeredTo: BEN, treasury: TREASURY })
  assert.equal(left(readPiece(lies(pieceBytes()))), 44); assert.equal(left(readPiece(lies(pieceBytes({ most: PLENTY })))), Infinity)
  assert.equal(left(readPiece(lies(pieceBytes({ most: PLENTY, sold: PLENTY })))), 0)
  for (const [name, d, f] of [['piece', pieceBytes(), a => readPiece(a, ID)], ['owned', ownedBytes(), a => readOwned(a, ID, ANN)], ['shop', shopBytes(), readShop]]) {
    assert.ok(f(lies(d)), name)
    for (const bad of [null, undefined, {}, lies(d, SYSTEM), lies(d.slice(1)), lies([...d, 0]), lies(d.with(0, 0)), lies(d.with(8, 2)), lies([]), { owner: PROGRAM, data: 'x' }, { owner: PROGRAM, data: [base64(d), 'base58'] }, { owner: PROGRAM, data: ['%%', 'base64'] }]) assert.equal(f(bad), null, name)
  }
  for (const odd of [{ id: 'pilot' }, { price: 0 }, { price: LEAST - 1 }, { price: MOST + 1 }, { price: 2 ** 60 }, { most: 0, sold: 0 }, { most: PLENTY + 1 }, { sold: 51 }]) assert.equal(readPiece(lies(pieceBytes(odd)), ID), null, JSON.stringify(odd))
  assert.equal(readPiece(lies(pieceBytes().with(34, 2)), ID), null); assert.equal(readPiece(lies(pieceBytes().with(20, 65)), ID), null, 'something behind the zeros of a name')
  for (const odd of [{ id: 'pilot' }, { owner: BEN }, { owner: SYSTEM }, { serial: 0 }, { serial: PLENTY + 1 }]) assert.equal(readOwned(lies(ownedBytes(odd)), ID, ANN), null, JSON.stringify(odd))
  for (const odd of [{ admin: SYSTEM }, { treasury: SYSTEM }, { treasury: ADMIN }]) assert.equal(readShop(lies(shopBytes(odd))), null, JSON.stringify(odd))
})

test('the page knows what the contract would say', () => {
  const shop = readShop(lies(shopBytes())), p = readPiece(lies(pieceBytes())), mine = { id: ID, owner: ANN, serial: 7 }, buys = { do: 'buy', id: ID, price: PRICE }, gives = { do: 'give', id: ID, to: CLEO }
  const d = (ask, more = {}, who = ANN) => deal(ask, who, { shop, p, mine: null, has: null, ...more }, at)
  assert.deepEqual(d(buys), { step: STEPS.buy, sum: PRICE }); assert.deepEqual(d(gives, { mine }), { step: STEPS.give, sum: 0 })
  assert.equal(d(buys, { mine }), 'have'); assert.equal(d(buys, { p: null }), 'gone'); assert.equal(d(buys, { p: { ...p, sale: false } }), 'gone'); assert.equal(d(buys, { p: { ...p, sold: 50 } }), 'sold out')
  assert.equal(d({ ...buys, price: PRICE - 1 }), 'changed'); assert.equal(d({ ...buys, price: undefined }), 'changed'); assert.equal(d(buys, { shop: { ...shop, paused: true } }), 'paused'); assert.equal(d(buys, {}, TREASURY), 'yours')
  assert.equal(d(gives), 'not yours'); assert.equal(d(gives, { mine, has: mine }), 'has one')
  for (const to of [ANN, SYSTEM, 'x', null, undefined]) assert.equal(d({ ...gives, to }, { mine }), 'nonsense')
  // A pause and an end of the sale stop no gift.
  assert.ok(d(gives, { mine, shop: { ...shop, paused: true }, p: { ...p, sale: false, sold: 50 } }).step)
  for (const [ask, who] of [[null, ANN], [{}, ANN], [{ do: 'make' }, ANN], [buys, 'x'], [buys, SYSTEM], [buys, null]]) assert.equal(d(ask, {}, who), 'nonsense')
})

const BUDGET = 'ComputeBudget111111111111111111111111111111', limit = n => ({ program: BUDGET, keys: [], data: Uint8Array.from([2, ...small(n, 4)]) }), tip = n => ({ program: BUDGET, keys: [], data: Uint8Array.from([3, ...small(n, 8)]) })
const wrap = (steps, payer = ANN) => transaction({ payer, steps: [].concat(steps), blockhash: HASH })
const BUYS = { do: 'buy', id: ID, price: PRICE }, GIVES = { do: 'give', id: ID, to: CLEO }

test('a paper is one purchase or one gift and nothing else', () => {
  assert.deepEqual(readWare(wrap(STEPS.buy)), { do: 'buy', who: ANN, piece: at.piece, owned: at.owned, treasury: TREASURY, most: PRICE, blockhash: HASH })
  assert.deepEqual(readWare(wrap(STEPS.give)), { do: 'give', who: ANN, owned: at.owned, to: CLEO, theirs: at.theirs, blockhash: HASH })
  const pays = { program: SYSTEM, keys: [{ address: ANN, signs: true, writes: true }, { address: BEN, signs: false, writes: true }], data: Uint8Array.from([2, 0, 0, 0, ...small(1e9, 8)]) }
  const but = (s, change) => { const o = { ...s, keys: s.keys.map(k => ({ ...k })), data: s.data.slice() }; change(o); return o }
  for (const [why, tx] of Object.entries({
    'money beside it': wrap([STEPS.buy, pays]), 'two at once': wrap([STEPS.buy, STEPS.give]), 'twice': wrap([STEPS.buy, STEPS.buy]), 'none': wrap(limit(1e5)), 'somebody else pays': wrap(STEPS.buy, BEN), 'the admin': wrap(STEPS.set_offer, ADMIN),
    'a word more': wrap(but(STEPS.buy, s => { s.data = Uint8Array.from([...s.data, 0]) })), 'a word less': wrap(but(STEPS.buy, s => { s.data = s.data.slice(0, 15) })), 'an account more': wrap(but(STEPS.buy, s => s.keys.push({ address: BEN, signs: false, writes: false }))),
    'an account less': wrap(but(STEPS.give, s => s.keys.pop())), 'a price there is not': wrap(but(STEPS.buy, s => { s.data[15] = 1 })), 'other settings': wrap(but(STEPS.buy, s => { s.keys[0].address = BEN })), 'another system': wrap(but(STEPS.buy, s => { s.keys[5].address = BEN })),
    'writes to the friend': wrap(but(STEPS.give, s => { s.keys[2].writes = true })), 'the friend signs': wrap(but(STEPS.give, s => { s.keys[2].signs = true })), 'another program': wrap(but(STEPS.buy, s => { s.program = BEN })),
  })) assert.equal(readWare(tx), null, why)
  for (const junk of [null, undefined, 'x', new Uint8Array(0), new Uint8Array(200), wrap(STEPS.buy).slice(0, -1), Uint8Array.from([...wrap(STEPS.buy), 0])]) assert.equal(readWare(junk), null)
})

test('a tip is small, and said once', () => {
  for (const [why, steps] of Object.entries({ 'both': [limit(2e5), tip(5e5)], 'behind it': [STEPS.buy, limit(6e4), tip(1e6)], 'only the tip': [tip(4e5)], 'only the limit': [limit(1)], 'nothing': [] })) assert.ok(readWare(wrap(steps.includes(STEPS.buy) ? steps : [...steps, STEPS.buy])), why)
  const odd = (data, keys = []) => ({ program: BUDGET, keys, data: Uint8Array.from(data) })
  for (const [why, steps] of Object.entries({
    'a tip too large': [limit(2e5), tip(5e5 + 1)], 'and without a limit': [tip(5e5)], 'all there is': [limit(1), tip(2 ** 52)], 'much work': [limit(2e5 + 1)], 'two tips': [tip(1), tip(1)], 'two limits': [limit(1), limit(1)],
    'a larger heap': [odd([1, 0, 0, 1, 0])], 'more data': [odd([4, 0, 0, 1, 0])], 'the old word': [odd([0, 0, 0, 0, 0, 0, 0, 0, 0])], 'empty': [odd([])], 'cut short': [odd([2, 1])], 'too long': [odd([3, 1, 0, 0, 0, 0, 0, 0, 0, 0])], 'an account': [odd([2, 1, 0, 0, 0], [{ address: BEN, signs: false, writes: false }])],
  })) assert.equal(readWare(wrap([...steps, STEPS.buy])), null, why)
})

test('the page signs only what was clicked', async () => {
  const buy = wrap(STEPS.buy), give = wrap(STEPS.give), yes = (tx, ask, who = ANN) => fits(tx, ask, who)
  assert.ok(await yes(buy, BUYS)); assert.ok(await yes(give, GIVES));
  // A limit and a small tip are the wallet's business, and there is no wallet before it is asked.
  const tipped = wrap([limit(2e5), tip(100), STEPS.buy]); assert.ok(!await yes(tipped, BUYS)); assert.ok(await fits(tipped, BUYS, ANN, true)); assert.ok(await fits(buy, BUYS, ANN, true)); assert.ok(!await fits(tipped, { ...BUYS, price: PRICE - 1 }, ANN, true))
  assert.ok(!await yes(buy, GIVES)); assert.ok(!await yes(give, BUYS)); assert.ok(!await yes(buy, { ...BUYS, price: PRICE - 1 })); assert.ok(!await yes(buy, { ...BUYS, id: 'pilot' })); assert.ok(!await yes(buy, BUYS, BEN))
  assert.ok(!await yes(give, { ...GIVES, to: BEN })); assert.ok(!await yes(give, { ...GIVES, id: 'pilot' })); assert.ok(!await yes(new Uint8Array(9), BUYS))
  // The place of another piece or another wallet, smuggled in.
  const pilot = await pieceAt('pilot'), bens = await ownedAt(ID, BEN)
  assert.ok(!await yes(wrap(say.buy({ buyer: ANN, piece: pilot, owned: at.owned, treasury: TREASURY, most: PRICE })), BUYS)); assert.ok(!await yes(wrap(say.buy({ buyer: ANN, piece: at.piece, owned: bens, treasury: TREASURY, most: PRICE })), BUYS)); assert.ok(!await yes(wrap(say.give({ owner: ANN, owned: at.owned, to: CLEO, theirs: bens })), GIVES))
})

test('the game gives one away in one transaction, and then it costs what it did', () => {
  const p = readPiece(lies(pieceBytes({ sale: false }))), tx = wrap(wares.handOver({ admin: ADMIN, treasury: TREASURY, p, ...at, to: CLEO }), ADMIN), t = readTransaction(tx)
  assert.equal(t.steps.length, 4); assert.equal(t.signatures.length, 1); assert.ok(tx.length < 1232)
  assert.deepEqual(t.steps[3].data, say.setOffer({ admin: ADMIN, piece: at.piece, price: PRICE, sale: false }).data); assert.equal(readWare(tx), null, 'which is no business of the page')
})
