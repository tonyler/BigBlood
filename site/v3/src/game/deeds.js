import { BUDGET, base58, bytes as unbase64, isAddress, tip, unbase58 } from './chain.js'
export { sol } from './chain.js'
import { SYSTEM, findAt, readTransaction } from './pot.js'

// Whose land is whose, on Solana: what page and referee say to the contract (contracts/land) and how they read its plots.
// Nothing here sends anything or knows a secret key. Addresses are base58, prices whole lamports, times seconds. What every
// contract needs, transactions and addresses without a key, comes from pot.js; here is only what land is.
//
//   plotAt(id)                  where a plot lies on the chain (await; a SHA-256 of your own as second argument if you like)
//   readPlot(account, id), readBook(account)    `account`: { owner, data } as the chain gives it in base64, or data as bytes.
//                               Null if anything about it is odd, so null is never "no such plot": that is no account
//   stand(plot, now)            whose it is at this moment, with a rent that is over left out
//   deal(ask, who, plot, book, now)    one deed of a player as a step for `transaction`, or in one word why it cannot be;
//                               the words are those of the land book (land.js)
//   workAt(builder, print)      where the receipt for a paid building lies (await); `print` is its fingerprint, 64 hex digits
//   printOf({ once, plot, size, data })    that fingerprint (await)
//   readWork(account)           such a receipt: { print, builder, id, paid, time }, or null if anything about it is odd
//   say.buy({ ... })            every step of the contract is in `say`, with what it needs beside it
//   readDeed(tx)                what a transaction that came in does; null unless it is one deed of a player and nothing else
//   deedToSign(tx, wanted)      for the page: the same, but null unless it is just what the player asked for, to the last digit, with
//                               nothing beside it. `wanted`: { do, who, at, turn } and, by what is done, { most }, { days, most },
//                               { sale, rent }, { to } or { work, print, sum }. Who is
//                               paid is not asked here: the contract takes nobody but the owner and the purse of the game. Nothing else is ever shown to a wallet
//   deedSigned(tx, wanted)      for what comes back from it: there the wallet may have put its limit and a small tip (`tip` in chain.js)
//   trouble(err)                the contract's own word for a refusal, from the `err` of the JSON-RPC
//   sol(lamports), lamports(text)    a price as people write it, and back, without rounding
//
// A plot changes its `turn` with every deed, and who signs says which turn they saw. So what is signed fits this plot as it
// was shown, once, or not at all.

export const PROGRAM = '4XuKUAU3Sc39LAyc5K2K728X3Gt9vNhr6VHwJGffizfp'
// Both follow from PROGRAM and never change: the settings of the contract, and where the chain keeps the program itself.
export const BOOK = 'DnTCYcAA2JRV6e3HxcbmSP59snQsij6XM2Fhz4aDAXBK', PROGRAM_DATA = 'zV5voBk3ueS8LxdSUXjVbNPHfjBP7tc3Svig2HYfLCT'
export const DAY = 86400, LONGEST = 30
// The bounds of a price, for good and for a day.
export const LEAST = 1e6, MOST = { sale: 5e9, rent: 15e7 }
// What the game keeps of a deal between two players, in ten-thousandths; the buyer pays nothing on top.
export const FEE = 250

const must = (ok, what) => { if (!ok) throw Error('deeds: ' + what) }
const key = a => { must(isAddress(a), 'no address: ' + a); return unbase58(a) }
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), unhex = h => h.match(/../g).map(x => parseInt(x, 16))
const u64 = n => {
  must(typeof n === 'bigint' && n >= 0n && n < 2n ** 64n || Number.isSafeInteger(n) && n >= 0, 'no whole number: ' + n)
  return Array.from({ length: 8 }, (_, i) => Number(BigInt(n) >> BigInt(8 * i) & 255n))
}
const price = (n, most) => { must(n === 0 || Number.isSafeInteger(n) && n >= LEAST && n <= most, 'no such price: ' + n); return u64(n) }
const proper = id => typeof id === 'string' && /^[a-z0-9-]{1,16}$/.test(id)
const name = id => { must(proper(id), 'no such plot: ' + id); return Uint8Array.from({ length: 16 }, (_, i) => id.charCodeAt(i) || 0) }

const print32 = p => { must(typeof p === 'string' && /^[0-9a-f]{64}$/.test(p), 'no fingerprint: ' + p); return Uint8Array.from(unhex(p)) }
const text = new TextEncoder()
export const plotAt = (id, sha) => findAt([text.encode('plot'), name(id)], PROGRAM, sha)
export const workAt = (builder, print, sha) => findAt([text.encode('work'), key(builder), print32(print)], PROGRAM, sha)

// The fingerprint of a building, as it stands in its receipt: the SHA-256 of this line, in hex. `once`: a number nobody has used
// before, so that the same house can be built twice; `data`: its pieces as they travel (press in works.js).
export const printOf = async ({ once, plot, size, data }) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(JSON.stringify(['sunvale work', once, plot, size, data])))))

// The steps. Each begins with the first eight bytes of the SHA-256 of its name in the contract. `at` is the address of the plot.
const KINDS = {
  initialize: 'afaf6d1f0d989bed', propose_admin: '79d6c7d4572775ea', accept_admin: '702a2d5a74b50daa', set_treasury: '3961c45fc3ce6a88', set_paused: '5b3c7dc0b0e1a6da', make_plot: '8c61cbe3c9890c22',
  set_price: '1013b608955348b5', buy: '66063d1201daebea', rent: 'f599084b93fe99f3', offer: '35cc245a970636e7', give: 'dc487248442174cc', build: 'b94eb04fbd8b3819',
}
const r = address => ({ address, signs: false, writes: false }), w = address => ({ address, signs: false, writes: true })
const rs = address => ({ address, signs: true, writes: false }), ws = address => ({ address, signs: true, writes: true })
const step = (kind, keys, ...data) => { for (const k of keys) key(k.address); return { program: PROGRAM, keys, data: Uint8Array.from([...unhex(KINDS[kind]), ...data.flatMap(d => [...d])]) } }
const days = n => { must(Number.isInteger(n) && n >= 1 && n <= LONGEST, 'no such rent: ' + n); return [n] }
export const say = {
  // Anybody with a wallet. `seller`: the owner, or the purse of the game (book.treasury); `purse`: always the game's;
  // `most`: what was shown, never more is paid.
  buy: ({ buyer, at, seller, purse, turn, most }) => step('buy', [r(BOOK), w(at), ws(buyer), w(seller), w(purse), r(SYSTEM)], u64(turn), u64(most)),
  rent: ({ buyer, at, seller, purse, turn, days: n, most }) => step('rent', [r(BOOK), w(at), ws(buyer), w(seller), w(purse), r(SYSTEM)], u64(turn), days(n), u64(most)),
  // Who holds the plot pays the game for a building, and the chain keeps a receipt with its fingerprint. `work`: workAt(...).
  build: ({ builder, at, purse, work, print, sum }) => { must(sum > 0, 'no such price: ' + sum); return step('build', [r(BOOK), r(at), ws(builder), w(purse), w(work), r(SYSTEM)], print32(print), price(sum, MOST.sale)) },
  // The owner. A price of 0 is none: not on offer.
  offer: ({ owner, at, turn, sale, rent }) => step('offer', [w(at), rs(owner)], u64(turn), price(sale, MOST.sale), price(rent, MOST.rent)),
  give: ({ owner, at, turn, to }) => step('give', [w(at), rs(owner), r(to)], u64(turn)),
  // The admin, and only for land that is still the game's.
  make: ({ admin, at, id, sale, rent }) => step('make_plot', [r(BOOK), w(at), ws(admin), r(SYSTEM)], name(id), price(sale, MOST.sale), price(rent, MOST.rent)),
  setPrice: ({ admin, at, turn, sale, rent }) => step('set_price', [r(BOOK), w(at), rs(admin)], u64(turn), price(sale, MOST.sale), price(rent, MOST.rent)),
  setPaused: ({ admin, paused }) => { must(typeof paused === 'boolean', 'yes or no'); return step('set_paused', [w(BOOK), rs(admin)], [paused ? 1 : 0]) },
  setTreasury: ({ admin, treasury }) => step('set_treasury', [w(BOOK), rs(admin), r(treasury)]),
  offerAdmin: ({ admin, to }) => step('propose_admin', [w(BOOK), rs(admin)], key(to)),
  acceptAdmin: ({ admin }) => step('accept_admin', [w(BOOK), rs(admin)]),
  initialize: ({ admin, treasury }) => step('initialize', [ws(admin), w(BOOK), r(treasury), r(PROGRAM), r(PROGRAM_DATA), r(SYSTEM)]),
}
// How the game gives land away in one transaction: for the least price the admin buys it and hands it on. The price goes to
// the purse of the game, and nobody can come in between.
// Nobody buys from themselves, so the admin and the purse are two wallets.
export const handOver = ({ admin, at, treasury, turn, to }) => {
  must(admin !== treasury, 'admin and purse are the same')
  return [say.setPrice({ admin, at, turn, sale: LEAST, rent: 0 }), say.buy({ buyer: admin, at, seller: treasury, purse: treasury, turn: turn + 1, most: LEAST }), say.give({ owner: admin, at, turn: turn + 2, to })]
}

// What lies on the chain. Whoever asks a server of somebody else gets what that server says, so everything that can be
// checked is: owner, kind, length, version, and that what it says can be at all.
const PLOT = '535206fe2e04cee6', BOOK_KIND = '9b0caae01efacc82', WORK = '8c0450e61fe955af'
function reader(account, kind, size) {
  if (account?.owner !== PROGRAM) return null
  let d = account.data
  if (Array.isArray(d)) { if (d.length !== 2 || d[1] !== 'base64' || typeof d[0] !== 'string' || d[0].length > 400) return null; d = unbase64(d[0]) }
  if (!(d instanceof Uint8Array) || d.length !== size || hex(d.subarray(0, 8)) !== kind || d[8] !== 1) return null
  let i = 10 // behind the version lies a part of its address
  const view = new DataView(d.buffer, d.byteOffset, d.length), take = n => d.subarray(i, i += n)
  const num = () => { const v = Number(view.getBigUint64(i, true)); i += 8; if (!Number.isSafeInteger(v)) throw Error('odd'); return v }
  return { take, num, key: () => { const a = base58(take(32)); return a === SYSTEM ? null : a } }
}
const calm = reads => (...a) => { try { return reads(...a) } catch { return null } }
const fair = (n, most) => n === 0 || n >= LEAST && n <= most
// `owner`: null is the game; `sale` and `rent`: 0 is not on offer; `guest` has it until `until`, also when that is past.
export const readPlot = calm((account, id) => {
  const g = reader(account, PLOT, 122); if (!g) return null
  const said = String.fromCharCode(...g.take(16)).replace(/\0+$/, ''), p = { id: said, turn: g.num(), owner: g.key(), sale: g.num(), rent: g.num(), guest: g.key(), until: g.num() }
  return proper(said) && (id === undefined || said === id) && fair(p.sale, MOST.sale) && fair(p.rent, MOST.rent) && !p.guest === !p.until && (!p.guest || p.guest !== p.owner) ? p : null
})
export const readBook = calm(account => {
  const g = reader(account, BOOK_KIND, 107); if (!g) return null
  const paused = g.take(1)[0], admin = g.key(), offeredTo = g.key(), treasury = g.key()
  return paused < 2 && admin && treasury ? { paused: paused === 1, admin, offeredTo, treasury } : null
})

export const readWork = calm(account => {
  const g = reader(account, WORK, 106); if (!g) return null
  const w = { print: hex(g.take(32)), builder: g.key(), id: String.fromCharCode(...g.take(16)).replace(/\0+$/, ''), paid: g.num(), time: g.num() }
  return w.builder && proper(w.id) && w.paid && fair(w.paid, MOST.sale) ? w : null
})

// The clock of the chain can be some seconds off ours, so in the last seconds of a rent the contract has the last word.
export const stand = (p, now) => p.guest && p.until <= now ? { ...p, guest: null, until: 0 } : p
// May `who` build there now? Whoever rents it, or else its owner.
export const holds = (p, who, now) => !!who && (stand(p, now).guest ?? p.owner) === who

// `ask`: { do: 'buy', price }, { do: 'rent', days, price } with the price of one day, { do: 'offer', sale, rent } with 0 for
// "not on offer", or { do: 'give', to }; each with the `turn` of the plot as it was shown. `at`: plotAt(plot.id). Or
// { do: 'build', print, sum, work }, which needs no turn: a building costs the same whatever has become of the prices.
export function deal(ask, who, p, book, at, now) {
  const s = stand(p, now), { do: does, turn } = ask ?? {}, purse = book.treasury
  if (!isAddress(who) || who === SYSTEM || !['buy', 'rent', 'offer', 'give', 'build'].includes(does)) return 'nonsense'
  if (does === 'build') {
    const { print, sum, work } = ask
    if (!holds(p, who, now)) return 'not yours'
    if (!Number.isSafeInteger(sum) || !sum || !fair(sum, MOST.sale)) return 'nonsense'
    return who === purse ? 'yours' : book.paused ? 'paused' : { step: say.build({ builder: who, at, purse, work, print, sum }), sum, to: purse }
  }
  if (does === 'offer' || does === 'give') {
    if (s.owner !== who) return 'not yours'
    if (does === 'offer' ? ![[ask.sale, MOST.sale], [ask.rent, MOST.rent]].every(([n, most]) => Number.isSafeInteger(n) && fair(n, most)) : !isAddress(ask.to) || ask.to === who || ask.to === SYSTEM) return 'nonsense'
    if (does === 'give' && s.guest) return 'let'
    if (turn !== s.turn) return 'changed'
    return { step: does === 'offer' ? say.offer({ owner: who, at, turn, sale: ask.sale, rent: ask.rent }) : say.give({ owner: who, at, turn, to: ask.to }), sum: 0, to: null }
  }
  const rents = does === 'rent', each = rents ? s.rent : s.sale, seller = s.owner ?? purse
  if (rents && !(Number.isInteger(ask.days) && ask.days >= 1 && ask.days <= LONGEST)) return 'nonsense'
  if (seller === who) return 'yours'
  if (s.guest && !(rents && s.guest === who)) return 'let'
  if (!each) return 'gone'
  if (ask.price !== each || turn !== s.turn) return 'changed'
  if (book.paused) return 'paused'
  if (rents && (s.guest ? s.until : now) + ask.days * DAY > now + LONGEST * DAY) return 'long'
  const sum = rents ? each * ask.days : each
  return { step: rents ? say.rent({ buyer: who, at, seller, purse, turn, days: ask.days, most: sum }) : say.buy({ buyer: who, at, seller, purse, turn, most: sum }), sum, to: seller }
}

// What a transaction does that a page sent back from its wallet: one deed of a player, signed and paid for by themselves. Only
// what says how much work it may be, with a small tip at most, can stand beside it; for anything else the referee is no postman. The step itself has to
// be, byte for byte, what this file would make of it.
const PLAYS = { [KINDS.buy]: 'buy', [KINDS.rent]: 'rent', [KINDS.offer]: 'offer', [KINDS.give]: 'give', [KINDS.build]: 'build' }
export const readDeed = calm(tx => {
  const t = readTransaction(tx), mine = t?.steps.filter(s => s.program === PROGRAM)
  if (mine?.length !== 1 || t.signatures.length !== 1 || tip(t.steps) === null || t.steps.some(s => s.program !== PROGRAM && s.program !== BUDGET)) return null
  const [s] = mine, does = PLAYS[hex(s.data.subarray(0, 8))], a = s.keys.map(k => k.address), view = new DataView(s.data.buffer, s.data.byteOffset, s.data.length)
  const num = i => { const v = Number(view.getBigUint64(i, true)); must(Number.isSafeInteger(v), 'too large'); return v }
  const pays = does === 'buy' || does === 'rent' || does === 'build', who = a[pays ? 2 : 1], at = a[pays ? 1 : 0], turn = does === 'build' ? undefined : num(8)
  const d = does === 'buy' ? { seller: a[3], purse: a[4], most: num(16) } : does === 'rent' ? { seller: a[3], purse: a[4], days: s.data[16], most: num(17) } : does === 'offer' ? { sale: num(16), rent: num(24) } : does === 'give' ? { to: a[2] }
    : does === 'build' ? { purse: a[3], work: a[4], print: hex(s.data.subarray(8, 40)), sum: num(40) } : null
  if (!d || who !== t.payer) return null
  const again = say[does]({ buyer: who, owner: who, builder: who, at, turn, ...d })
  if (hex(again.data) !== hex(s.data) || again.keys.length !== a.length || again.keys.some((k, i) => k.address !== a[i])) return null
  // No address that has no business there, and none that signs or is written to without need. Their order is the wallet's affair.
  const fine = t.keys.every(k => k.signs === (k.address === who) && k.writes === (k.address === who || again.keys.some(x => x.address === k.address && x.writes)) && (a.includes(k.address) || t.steps.some(x => x.program === k.address)))
  return fine ? { do: does, who, at, ...(does === 'build' ? {} : { turn }), ...d, blockhash: t.blockhash } : null
})
const ASKS = { buy: ['turn', 'most'], rent: ['turn', 'days', 'most'], offer: ['turn', 'sale', 'rent'], give: ['turn', 'to'], build: ['work', 'print', 'sum'] }
export function deedSigned(tx, wanted) {
  const d = readDeed(tx)
  return d && ['do', 'who', 'at', ...ASKS[d.do]].every(k => d[k] === wanted?.[k]) ? d : null
}
export const deedToSign = (tx, wanted) => readTransaction(tx)?.steps.length === 1 ? deedSigned(tx, wanted) : null

// Why it was refused, in the order of the contract, which counts from 6000. 1 is the word of Solana itself for too little money,
// 0 the one for an address that is taken: this building has its receipt already.
const WORDS = ['not allowed', 'paused', 'bad name', 'bad price', 'changed', 'owned', 'let', 'gone', 'changed', 'changed', 'yours', 'long', 'no wallet', 'sums', 'changed']
export const trouble = err => { const n = err?.InstructionError?.[1]?.Custom; return n === 0 ? 'been' : n === 1 ? 'poor' : WORDS[n - 6000] ?? null }

// Only what is a price to the last digit is read as one.
export const lamports = text => {
  const m = /^(\d{1,6})(?:[.,](\d{1,9}))?$/.exec(String(text).trim())
  return m ? Number(m[1]) * 1e9 + Number((m[2] ?? '').padEnd(9, '0')) : null
}
