import { base58, bytes as unbase64, isAddress, unbase58 } from './chain.js'
import { SYSTEM, findAt, readTransaction } from './pot.js'

// The special clothes of Fur & Thread on Solana: what page and referee say to the contract (contracts/style) and how they read
// it. Nothing here sends anything or knows a secret key. Addresses are base58, prices whole lamports. What every contract
// needs, transactions and addresses without a key, comes from pot.js; here is only what clothes are.
//
//   pieceAt(id), ownedAt(id, wallet)    where a piece lies on the chain, and where it lies that this wallet has one (await)
//   readPiece(account, id), readOwned(account, id, wallet), readShop(account)    `account`: { owner, data } as the chain gives it
//                               in base64, or data as bytes. Null if anything about it is odd, so null is never "none": that is no account
//   deal(ask, who, ...)         one wish of a player as a step for `transaction`, or in one word why it cannot be
//   say.buy({ ... })            every step of the contract is in `say`, with what it needs beside it
//   readWare(tx)                what a transaction does; null unless it is one purchase or one gift of a player and nothing else
//   fits(tx, ask, who)          for the page (await): is this what was clicked, to the last lamport? Before the wallet is asked, and after
//   trouble(err)                the contract's own word for a refusal, from the `err` of the JSON-RPC
// Prices as people write them, `sol` and `lamports`, are in deeds.js.

export const PROGRAM = '2nr64LAR6QDFq3WaWRoQf5ymgQLxmD5weAVynJLWKDBw'
// Both follow from PROGRAM and never change: the settings of the contract, and where the chain keeps the program itself.
export const SHOP = 'Ft8LunAaBJ9yvaEGV3Z9fgjCcC4ZwRQVrjPHoeLwbD1z', PROGRAM_DATA = '5CKGo7RBZZzBPZBVFeYKCw53eJZfH27w7z8yXRKGKQti'
// The bounds of a price, and the number that means "as many as anybody wants".
export const LEAST = 1e6, MOST = 1e9, PLENTY = 1e6
export const OWNED = 62 // bytes: whoever gets a piece pays the deposit for so many

const must = (ok, what) => { if (!ok) throw Error('wares: ' + what) }
const key = a => { must(isAddress(a), 'no address: ' + a); return unbase58(a) }
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), unhex = h => h.match(/../g).map(x => parseInt(x, 16))
const little = (n, size) => Array.from({ length: size }, (_, i) => Number(BigInt(n) >> BigInt(8 * i) & 255n))
const fair = n => Number.isSafeInteger(n) && n >= LEAST && n <= MOST
const price = n => { must(fair(n), 'no such price: ' + n); return little(n, 8) }
const many = n => { must(Number.isInteger(n) && n >= 1 && n <= PLENTY, 'no such number: ' + n); return little(n, 4) }
const yes = b => { must(typeof b === 'boolean', 'yes or no'); return [b ? 1 : 0] }
const proper = id => typeof id === 'string' && /^[a-z0-9-]{1,16}$/.test(id)
const name = id => { must(proper(id), 'no such piece: ' + id); return Uint8Array.from({ length: 16 }, (_, i) => id.charCodeAt(i) || 0) }
const word = t => new TextEncoder().encode(t)

export const pieceAt = async (id, sha) => findAt([word('piece'), name(id)], PROGRAM, sha)
export const ownedAt = async (id, wallet, sha) => findAt([word('owned'), name(id), key(wallet)], PROGRAM, sha)

// The steps. Each begins with the first eight bytes of the SHA-256 of its name in the contract. `piece`, `owned` and `theirs`
// are addresses: pieceAt(id), ownedAt(id, whoever has or gets it), ownedAt(id, to).
const KINDS = {
  initialize: 'afaf6d1f0d989bed', propose_admin: '79d6c7d4572775ea', accept_admin: '702a2d5a74b50daa', set_treasury: '3961c45fc3ce6a88', set_paused: '5b3c7dc0b0e1a6da',
  make_piece: 'b8ae3cf326c5a169', set_offer: 'e6dc077128fedf8c', lower_most: '83dc3bbab5430ebd', buy: '66063d1201daebea', give: 'dc487248442174cc',
}
const r = address => ({ address, signs: false, writes: false }), w = address => ({ address, signs: false, writes: true })
const rs = address => ({ address, signs: true, writes: false }), ws = address => ({ address, signs: true, writes: true })
const step = (kind, keys, ...data) => { for (const k of keys) key(k.address); return { program: PROGRAM, keys, data: Uint8Array.from([...unhex(KINDS[kind]), ...data.flatMap(d => [...d])]) } }
export const say = {
  // Anybody with a wallet. `most`: what was shown; never more is paid.
  buy: ({ buyer, piece, owned, treasury, most }) => step('buy', [r(SHOP), w(piece), w(owned), ws(buyer), w(treasury), r(SYSTEM)], price(most)),
  // The owner, for nothing and for good.
  give: ({ owner, owned, to, theirs }) => step('give', [w(owned), ws(owner), r(to), w(theirs), r(SYSTEM)]),
  // The admin. `most`: so many there can ever be; it can be lowered and never raised.
  make: ({ admin, piece, id, most, price: n, sale }) => step('make_piece', [r(SHOP), w(piece), ws(admin), r(SYSTEM)], name(id), many(most), price(n), yes(sale)),
  setOffer: ({ admin, piece, price: n, sale }) => step('set_offer', [r(SHOP), w(piece), rs(admin)], price(n), yes(sale)),
  lowerMost: ({ admin, piece, most }) => step('lower_most', [r(SHOP), w(piece), rs(admin)], many(most)),
  setPaused: ({ admin, paused }) => step('set_paused', [w(SHOP), rs(admin)], yes(paused)),
  setTreasury: ({ admin, treasury }) => step('set_treasury', [w(SHOP), rs(admin), r(treasury)]),
  offerAdmin: ({ admin, to }) => step('propose_admin', [w(SHOP), rs(admin)], key(to)),
  acceptAdmin: ({ admin }) => step('accept_admin', [w(SHOP), rs(admin)]),
  initialize: ({ admin, treasury }) => step('initialize', [ws(admin), w(SHOP), r(treasury), r(PROGRAM), r(PROGRAM_DATA), r(SYSTEM)]),
}
// How the game gives a piece to somebody in one transaction: for the least price the admin buys it and hands it on, and then it
// costs again what it did. Nobody can come in between. `p`: the piece as it was read.
export const handOver = ({ admin, treasury, p, piece, owned, to, theirs }) => [
  say.setOffer({ admin, piece, price: LEAST, sale: true }), say.buy({ buyer: admin, piece, owned, treasury, most: LEAST }), say.give({ owner: admin, owned, to, theirs }), say.setOffer({ admin, piece, price: p.price, sale: p.sale }),
]

// What lies on the chain. Whoever asks a server of somebody else gets what that server says, so everything that can be
// checked is: owner, kind, length, version, and that what it says can be at all.
const PIECE = '4217aae9965bd015', OWNS = '2b171ef8d5224370', SETTINGS = '9b0caae01efacc82'
function reader(account, kind, size) {
  if (account?.owner !== PROGRAM) return null
  let d = account.data
  if (Array.isArray(d)) { if (d.length !== 2 || d[1] !== 'base64' || typeof d[0] !== 'string' || d[0].length > 400) return null; d = unbase64(d[0]) }
  if (!(d instanceof Uint8Array) || d.length !== size || hex(d.subarray(0, 8)) !== kind || d[8] !== 1) return null
  let i = 10 // behind the version lies a part of its address
  const view = new DataView(d.buffer, d.byteOffset, d.length), take = n => d.subarray(i, i += n), odd = () => { throw Error('odd') }
  return {
    key: () => { const a = base58(take(32)); return a === SYSTEM ? null : a }, yes: () => { const v = take(1)[0]; return v < 2 ? v === 1 : odd() },
    big: () => { const v = Number(view.getBigUint64(i, true)); i += 8; return Number.isSafeInteger(v) ? v : odd() }, small: () => { const v = view.getUint32(i, true); i += 4; return v },
    name: () => { const b = take(16), id = String.fromCharCode(...b).replace(/\0+$/, ''); return proper(id) ? id : odd() },
  }
}
const calm = reads => (...a) => { try { return reads(...a) } catch { return null } }
export const readPiece = calm((account, id) => {
  const g = reader(account, PIECE, 43); if (!g) return null
  const p = { id: g.name(), price: g.big(), sale: g.yes(), most: g.small(), sold: g.small() }
  return (id === undefined || p.id === id) && fair(p.price) && p.most >= 1 && p.most <= PLENTY && p.sold <= p.most ? p : null
})
// Whose it is, and which one of all: 7 is "No. 7".
export const readOwned = calm((account, id, wallet) => {
  const g = reader(account, OWNS, OWNED); if (!g) return null
  const o = { id: g.name(), owner: g.key(), serial: g.small() }
  return (id === undefined || o.id === id) && o.owner && (wallet === undefined || o.owner === wallet) && o.serial >= 1 && o.serial <= PLENTY ? o : null
})
export const readShop = calm(account => {
  const g = reader(account, SETTINGS, 107); if (!g) return null
  const s = { paused: g.yes(), admin: g.key(), offeredTo: g.key(), treasury: g.key() }
  return s.admin && s.treasury && s.admin !== s.treasury ? s : null
})

// So many are left; Infinity for a piece without a number.
export const left = p => p.most === PLENTY ? Infinity : p.most - p.sold
// `ask`: { do: 'buy', id, price } with the price as it was shown, or { do: 'give', id, to }. `shop`, `p`, `mine` and `has`: the
// settings, the piece, what `who` has of it and what `to` has of it, as they were read, null where there is none. `at`: { piece, owned, theirs }.
export function deal(ask, who, { shop, p, mine, has }, at) {
  const { do: does } = ask ?? {}
  if (!isAddress(who) || who === SYSTEM || !['buy', 'give'].includes(does)) return 'nonsense'
  if (!p) return 'gone'
  if (does === 'give') {
    if (!mine) return 'not yours'
    if (!isAddress(ask.to) || ask.to === who || ask.to === SYSTEM) return 'nonsense'
    return has ? 'has one' : { step: say.give({ owner: who, owned: at.owned, to: ask.to, theirs: at.theirs }), sum: 0 }
  }
  if (mine) return 'have'
  if (who === shop.treasury) return 'yours'
  if (!left(p)) return 'sold out'
  if (!p.sale) return 'gone'
  if (ask.price !== p.price) return 'changed'
  return shop.paused ? 'paused' : { step: say.buy({ buyer: who, piece: at.piece, owned: at.owned, treasury: shop.treasury, most: p.price }), sum: p.price }
}

// Wallets like to add how much work a transaction may be and a tip for being quick. Both are fine, each once and within reason:
// else a page could have all of somebody's money go into the tip. Anything else of that program is not.
const BUDGET = 'ComputeBudget111111111111111111111111111111', WORK = 2e5, UNSAID = 22e4
export const TIP = 1e5 // lamports
function modest(steps) {
  const had = {}
  for (const { keys, data } of steps) {
    const kind = data[0], view = new DataView(data.buffer, data.byteOffset, data.length)
    if (keys.length || had[kind] !== undefined) return false
    if (kind === 2 && data.length === 5) had[2] = view.getUint32(1, true)
    else if (kind === 3 && data.length === 9) had[3] = view.getBigUint64(1, true)
    else return false
  }
  // Who names no limit gets that of the chain for one step and a few small ones, at most UNSAID.
  return (had[2] ?? 0) <= WORK && (had[3] ?? 0n) * BigInt(had[2] ?? UNSAID) <= BigInt(TIP) * 1000000n
}

// What a transaction does that came back from a wallet: one purchase or one gift, signed and paid for by the player alone. For
// anything else the referee is no postman. The step itself has to be, byte for byte, what this file would make of it.
const PLAYS = { [KINDS.buy]: 'buy', [KINDS.give]: 'give' }
export const readWare = calm(tx => {
  const t = readTransaction(tx), mine = t?.steps.filter(s => s.program === PROGRAM), rest = t?.steps.filter(s => s.program !== PROGRAM)
  if (mine?.length !== 1 || t.signatures.length !== 1 || !rest.every(s => s.program === BUDGET) || !modest(rest)) return null
  const [s] = mine, does = PLAYS[hex(s.data.subarray(0, 8))], a = s.keys.map(k => k.address), who = t.payer
  const d = does === 'buy' ? { piece: a[1], owned: a[2], treasury: a[4], most: Number(new DataView(s.data.buffer, s.data.byteOffset, s.data.length).getBigUint64(8, true)) } : does === 'give' ? { owned: a[0], to: a[2], theirs: a[3] } : null
  if (!d) return null
  const again = say[does]({ buyer: who, owner: who, ...d })
  if (hex(again.data) !== hex(s.data) || again.keys.length !== a.length || again.keys.some((k, i) => k.address !== a[i])) return null
  // No address that has no business there, and none that signs or is written to without need. Their order is the wallet's affair.
  const fine = t.keys.every(k => k.signs === (k.address === who) && k.writes === (k.address === who || again.keys.some(x => x.address === k.address && x.writes)) && (a.includes(k.address) || t.steps.some(x => x.program === k.address)))
  return fine ? { do: does, who, ...d, blockhash: t.blockhash } : null
})
// The page believes neither the referee nor the wallet: this piece, this price, this wallet, and this friend.
export const fits = async (tx, ask, who) => {
  const d = readWare(tx)
  if (!d || d.do !== ask.do || d.who !== who || d.owned !== await ownedAt(ask.id, who)) return false
  return d.do === 'buy' ? d.most === ask.price && d.piece === await pieceAt(ask.id) : d.to === ask.to && d.theirs === await ownedAt(ask.id, ask.to)
}

// Why it was refused, in the order of the contract, which counts from 6000. 1 is the word of Solana itself for too little
// money, and 0 its word for an account that is there already: then one has the piece.
const WORDS = ['not allowed', 'paused', 'bad name', 'bad price', 'bad number', 'gone', 'sold out', 'changed', 'changed', 'yours', 'no wallet']
export const trouble = err => { const n = err?.InstructionError?.[1]?.Custom; return n === 1 ? 'poor' : n === 0 ? 'have' : WORDS[n - 6000] ?? null }
