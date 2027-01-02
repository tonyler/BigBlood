import { BUDGET, base58, bytes as unbase64, isAddress, tip, unbase58 } from './chain.js'
import { SYSTEM, findAt, readTransaction } from './pot.js'
import { plotAt } from './deeds.js'

// Buildings on Solana: what page and referee say to the contract (contracts/building) and how they read what it keeps. Every
// building is an NFT of Metaplex Core: whose it is, the token says and nothing else. Beside it lies a record (who built it and when,
// where it stands, who may change it, its turn) and its whole design, piece by piece. Nothing here sends anything or knows a
// secret key. Addresses are base58, lengths millimetres, prices whole lamports, times seconds, fingerprints 64 hex letters.
//
//   planOf(data, size)          the design of a work as the chain keeps it: { print, length, size } (await); `data` and `size` as in works.js
//   placeOf(work), standsAt(place)    where it stands, for the chain and back; no plot is packed away
//   assetAt(id), recordAt(asset), designAt(asset, edition)    where things lie (await; your own SHA-256 as the last argument if you like)
//   readConfig, readRecord, readDesign, ownerOf(account)    `account`: { owner, data } as the chain gives it in base64, or data as
//                               bytes. Null if anything about it is odd, so null is never "no such building": that is no account
//   called(title)               what somebody calls it: one short line, or nothing
//   edits(record, owner, who)   may this wallet change it?
//   say.build({ ... })          every step of the contract is in `say`, with what it needs beside it
//   deedOf(ask)                 what a player signs, as that one step (await); page and referee both make it, each for itself
//   agreed(tx, step, who)       is it just this step, to the last digit, signed and paid for by `who`, with nothing beside it but a small
//                               tip? `plain`: without a tip too, as the page wants it before the wallet sees it
//   parts(bytes)                the design in pieces that fit into a transaction: [{ offset, bytes }]
//   carriage(length)            what the office gets to bring it there
//   lays(length, rate, fresh)   about what has to lie on the chain for it, which comes back one day, and the little that does not. `rate`:
//                               { none, byte }, the deposit of an empty account and for each of its bytes; `fresh`: with a token of its own
//   trouble(err)                the contract's own word for a refusal, from the `err` of the JSON-RPC
//
// A record changes its `turn` with every deed, and who signs says which turn they saw. So what is signed fits this building
// as it was shown, once, or not at all.

export const PROGRAM = 'BaZUtHWkUzc7JQFb7hVzAiNhttr5X5J9sgc19YAAHu7e', CORE = 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d'
// All three follow from PROGRAM and never change: the settings, the collection of all buildings, and where the chain keeps the program.
export const CONFIG = 'DKqNvuTWqEmfRMK2aEp75oQs8sdJEaKBoj842dC3PkB1', COLLECTION = 'BbPZ57ixMM22FPCp2BVJyvsMVebDCpYCcrUMg6shDbd8', PROGRAM_DATA = 'CiUoya74VkcMiNJgPdskBf2wWfaPbJA8r4q9HcxiEZpo'
export const LEAST = 1e6, MOST = 5e9, LONGEST = 45000, EDITORS = 8, TITLE = 40
const SIDE = 200000, HIGH = 1e7, FAR = 200000, HEAD = 126, PART = 900

const must = (ok, what) => { if (!ok) throw Error('buildings: ' + what) }
const key = a => { must(isAddress(a), 'no address: ' + a); return unbase58(a) }
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), unhex = h => h.match(/../g).map(x => parseInt(x, 16))
const whole = (n, from, to) => Number.isSafeInteger(n) && n >= from && n <= to
const number = size => n => { must(whole(n, 0, size === 4 ? 2 ** 32 - 1 : Number.MAX_SAFE_INTEGER), 'no whole number: ' + n); return Array.from({ length: size }, (_, i) => Number(BigInt(n) >> BigInt(8 * i) & 255n)) }
const u32 = number(4), u64 = number(8), i32 = n => u32(n >>> 0)
const text = new TextEncoder(), said = (s, most) => { const b = text.encode(s); must(b.length <= most, 'too long'); return [...u32(b.length), ...b] }
const print32 = p => { must(typeof p === 'string' && /^[0-9a-f]{64}$/.test(p), 'no fingerprint: ' + p); return unhex(p) }
const web = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b))

export const assetAt = (id, sha) => findAt([text.encode('building'), print16(id)], PROGRAM, sha)
export const recordAt = (asset, sha) => findAt([text.encode('record'), key(asset)], PROGRAM, sha)
export const designAt = (asset, edition, sha) => findAt([text.encode('design'), key(asset), u32(edition)], PROGRAM, sha)
const print16 = id => { must(typeof id === 'string' && /^[0-9a-f]{32}$/.test(id), 'no number: ' + id); return unhex(id) }

// ---- A work, for the chain and back ----
const mm = m => Math.round(m * 1000) || 0
export const planOf = async (data, [w, h, d]) => { const b = unbase64(data); return { print: hex(await web(b)), length: b.length, size: [mm(w), mm(h), mm(d)] } }
export const called = title => typeof title === 'string' ? title.normalize('NFKC').replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').replace(/\s+/g, ' ').trim().match(/^.{0,40}/u)[0].trim() : ''
export const placeOf = ({ plot, at: [x, z], turn, title }) => ({ plot: plot ?? null, at: plot ? [mm(x), mm(z)] : [0, 0], turn: plot ? turn : 0, title })
export const standsAt = ({ plot, at, turn, title }) => ({ plot, at: at.map(v => v / 1000), turn, title })
const proper = id => /^[a-z0-9-]{1,16}$/.test(id), fine = t => { const n = [...t].length; return n > 0 && n <= TITLE && !/\p{Cc}/u.test(t) && text.encode(t).length <= 160 }
const plan = ({ print, length, size }) => {
  must(whole(length, 1, LONGEST) && whole(size[0], 1, SIDE) && whole(size[1], 1, HIGH) && whole(size[2], 1, SIDE), 'no such design')
  return [...print32(print), ...u32(length), ...size.flatMap(u32)]
}
const place = ({ plot, at, turn, title }) => {
  must((plot === null || proper(plot)) && at.every(v => whole(v, -FAR, FAR)) && whole(turn, 0, 3) && fine(title), 'no such place')
  return [...Array.from({ length: 16 }, (_, i) => plot?.charCodeAt(i) || 0), ...at.flatMap(i32), turn, ...said(title, 160)]
}
const sum = n => { must(whole(n, LEAST, MOST), 'no such price: ' + n); return u64(n) }

// ---- The steps ----
// Each begins with the first eight bytes of the SHA-256 of its name in the contract.
const KINDS = {
  initialize: 'afaf6d1f0d989bed', propose_admin: '79d6c7d4572775ea', accept_admin: '702a2d5a74b50daa', set_keys: 'e7c296a4702fcde3', set_paused: '5b3c7dc0b0e1a6da', set_site: 'a2b46b0bafb2bc6e', build: 'b94eb04fbd8b3819', rebuild: '818e6f81b87524bb', alter: 'a78dd5c13c0cc600', pack: 'e058612b940c13e1', write: 'eb745bc8ceaa9078', seal: '66caaba31b9869f2', set_editors: 'd1e7121e957aef6f', scrap: '8b5335e6292d976a', sweep: '2817eaaf0e3d9ab1',
}
const r = address => ({ address, signs: false, writes: false }), w = address => ({ address, signs: false, writes: true })
const rs = address => ({ address, signs: true, writes: false }), ws = address => ({ address, signs: true, writes: true })
// Somebody who is not there is written as the program itself.
const none = r(PROGRAM), pair = d => d ? [w(d.at), w(d.back)] : [none, none]
const step = (kind, keys, ...data) => { for (const k of keys) key(k.address); return { program: PROGRAM, keys, data: Uint8Array.from([...unhex(KINDS[kind]), ...data.flatMap(d => [...d])]) } }
// `land`: where the plot lies (plotAt in deeds.js); `asset`, `record` and `design` as above; an old design is { at, back }, and
// `back` is whoever paid for its room.
export const say = {
  build: ({ by, office, purse, land, asset, record, design, id, ...a }) => step('build', [r(CONFIG), r(land), w(COLLECTION), w(asset), w(record), w(design), ws(by), ws(office), w(purse), r(SYSTEM), r(CORE)], print16(id), place(a.place), plan(a.plan), sum(a.sum)),
  rebuild: ({ by, office, purse, land, asset, record, design, stale, turn, ...a }) => step('rebuild', [r(CONFIG), r(land), w(COLLECTION), w(asset), w(record), w(design), ...pair(stale), ws(by), ws(office), w(purse), r(SYSTEM), r(CORE)], u64(turn), place(a.place), plan(a.plan), sum(a.sum)),
  alter: ({ by, office, land, asset, record, turn, ...a }) => step('alter', [r(CONFIG), land ? r(land) : none, w(COLLECTION), w(asset), w(record), ws(by), rs(office), r(SYSTEM), r(CORE)], u64(turn), place(a.place)),
  editors: ({ by, asset, record, turn, editors }) => { must(editors.length <= EDITORS, 'too many'); return step('set_editors', [r(asset), w(record), rs(by)], u64(turn), u32(editors.length), editors.flatMap(e => [...key(e)])) },
  scrap: ({ by, asset, record, whole, open, turn }) => step('scrap', [w(COLLECTION), w(asset), w(record), ...pair(whole), ...pair(open), ws(by), none, r(SYSTEM), r(CORE)], u64(turn)),
  // Anybody: a building whose owner has lost the land, a design that is complete, and what is left of a token that was burned.
  pack: ({ by, land, asset, record }) => step('pack', [r(CONFIG), r(land), w(COLLECTION), w(asset), w(record), ws(by), r(SYSTEM), r(CORE)]),
  seal: ({ by, record, design, old }) => step('seal', [w(record), r(design), ...pair(old), ws(by)]),
  sweep: ({ by, maker, asset, record, whole, open }) => step('sweep', [w(COLLECTION), w(asset), w(record), ...pair(whole), ...pair(open), ws(by), w(maker), r(SYSTEM), r(CORE)]),
  // The office.
  write: ({ office, record, design, offset, bytes }) => step('write', [r(CONFIG), r(record), w(design), rs(office)], u32(offset), u32(bytes.length), bytes),
  // The admin.
  initialize: ({ admin, treasury, office, site }) => step('initialize', [ws(admin), w(CONFIG), w(COLLECTION), r(treasury), r(office), r(PROGRAM), r(PROGRAM_DATA), r(SYSTEM), r(CORE)], said(site, 96)),
  offerAdmin: ({ admin, to }) => step('propose_admin', [w(CONFIG), rs(admin)], key(to)),
  acceptAdmin: ({ admin }) => step('accept_admin', [w(CONFIG), rs(admin)]),
  setKeys: ({ admin, treasury, office }) => step('set_keys', [w(CONFIG), rs(admin), r(treasury), r(office)]),
  setPaused: ({ admin, paused }) => { must(typeof paused === 'boolean', 'yes or no'); return step('set_paused', [w(CONFIG), rs(admin)], [paused ? 1 : 0]) },
  setSite: ({ admin, site }) => step('set_site', [w(CONFIG), rs(admin)], said(site, 96)),
}
export const parts = bytes => Array.from({ length: Math.ceil(bytes.length / PART) }, (_, i) => ({ offset: i * PART, bytes: bytes.subarray(i * PART, (i + 1) * PART) }))
export const carriage = length => (Math.ceil(length / PART) + 4) * 5000
// The design; for a new one the record and the token too, which takes some 600 bytes, and what Metaplex takes for each.
const TOKEN = 600, RECORD = 643, METAPLEX = 15e5
export const lays = (length, { none, byte }, fresh) => Math.ceil(none + (HEAD + length) * byte + carriage(length) + (fresh ? 2 * none + (RECORD + TOKEN) * byte + METAPLEX : 0))

// ---- What lies there ----
// Whoever asks a server of somebody else gets what that server says, so everything that can be checked is: owner, kind,
// length, version, and that what it says can be at all.
function reader(account, program, most) {
  if (account?.owner !== program) return null
  let d = account.data
  if (Array.isArray(d)) { if (d.length !== 2 || d[1] !== 'base64' || typeof d[0] !== 'string' || d[0].length > most * 4 / 3 + 4) return null; d = unbase64(d[0]) }
  if (!(d instanceof Uint8Array) || d.length > most) return null
  let i = 0
  const view = new DataView(d.buffer, d.byteOffset, d.length), take = n => { must(i + n <= d.length, 'short'); return d.subarray(i, i += n) }, u32 = () => { take(4); return view.getUint32(i - 4, true) }
  const num = () => { take(8); const v = Number(view.getBigUint64(i - 8, true)); must(Number.isSafeInteger(v), 'odd'); return v }
  const some = a => { const t = base58(a); return t === SYSTEM ? null : t }
  return {
    d, take, u32, num, key: () => some(take(32)), i32: () => { take(4); return view.getInt32(i - 4, true) }, said: () => new TextDecoder('utf-8', { fatal: true }).decode(take(u32())),
    plan: () => { const p = { print: hex(take(32)), length: u32(), size: [u32(), u32(), u32()] }; plan(p); return p }
  }
}
const CONFIG_KIND = '9b0caae01efacc82', RECORD_KIND = 'fee975fc4ca6928b', DESIGN = 'd4cb17d30dcd1936'
const ours = (account, kind, most, least = most) => { const g = reader(account, PROGRAM, most); return g && g.d.length >= least && hex(g.take(8)) === kind && g.take(2)[0] === 1 ? g : null }
const calm = reads => (...a) => { try { return reads(...a) } catch { return null } }
export const readConfig = calm(account => {
  const g = ours(account, CONFIG_KIND, 239); if (!g) return null
  const paused = g.take(1)[0], c = { paused: paused === 1, admin: g.key(), offeredTo: g.key(), treasury: g.key(), office: g.key(), site: g.said() }
  return paused < 2 && c.admin && c.treasury && c.office ? c : null
})
// `whole`: the edition whose design is complete on the chain, 0 if none is yet; `place.plot`: null is packed away.
export const readRecord = calm((account, asset) => {
  const g = ours(account, RECORD_KIND, RECORD); if (!g) return null
  const b = { asset: g.key(), maker: g.key(), made: g.num(), changed: g.num(), turn: g.num(), edition: g.u32(), whole: g.u32(), paid: g.num(), plan: g.plan() }
  const plot = String.fromCharCode(...g.take(16)).replace(/\0+$/, '') || null
  b.place = { plot, at: [g.i32(), g.i32()], turn: g.take(1)[0], title: g.said() }; place(b.place)
  b.editorsOf = g.key(); b.editors = Array.from({ length: Math.min(g.u32(), EDITORS + 1) }, () => g.key())
  return b.asset && b.maker && (asset === undefined || b.asset === asset) && b.edition > 0 && b.whole <= b.edition && b.editors.length <= EDITORS && b.editors.every(Boolean) ? b : null
})
// `raw`: as much as is there; `bytes`: the design, or null as long as it is not complete or is not what its fingerprint says (await).
export async function readDesign(account, asset, edition) {
  try {
    const g = ours(account, DESIGN, HEAD + LONGEST, HEAD); if (!g) return null
    const d = { asset: g.key(), edition: g.u32(), payer: g.key(), plan: g.plan() }, bytes = g.d.slice(HEAD)
    if (d.asset !== asset || d.edition !== edition || !d.payer || bytes.length > d.plan.length) return null
    return { ...d, raw: bytes, bytes: bytes.length === d.plan.length && hex(await web(bytes)) === d.plan.print ? bytes : null }
  } catch { return null }
}
// The token of Metaplex Core: its first byte says what it is, and then comes its owner. One byte is what is left of a burned one.
export const ownerOf = calm(account => { const g = reader(account, CORE, 10240); return g?.take(1)[0] === 1 ? g.key() : null })
export const isBurned = account => !!account && account.owner === CORE && reader(account, CORE, 1) !== null

// The list counts only as long as the building belongs to whoever made it.
export const edits = (record, owner, who) => !!who && (who === owner || record.editorsOf === owner && record.editors.includes(who))

// ---- What a player signs ----
// `ask`: { do, who, ... } and what the step needs, without the addresses that follow from it: `id` for a new one, else `asset`;
// `edition`: the one that is there; `stale`, `whole` and `open`: whoever paid for that design, where there is one.
const DOES = ['build', 'rebuild', 'alter', 'editors', 'scrap']
export async function deedOf(ask, sha) {
  must(DOES.includes(ask.do), 'no such deed')
  const { do: does, who: by, edition } = ask, asset = does === 'build' ? await assetAt(ask.id, sha) : ask.asset, to = ask.place?.plot
  const lies = async (n, back) => back ? { at: await designAt(asset, n, sha), back } : null
  return say[does]({
    ...ask, by, asset, record: await recordAt(asset, sha), land: to ? await plotAt(to, sha) : null, design: does === 'build' || does === 'rebuild' ? await designAt(asset, does === 'build' ? 1 : edition + 1, sha) : null,
    stale: await lies(edition, ask.stale), open: await lies(edition, ask.open), whole: await lies(ask.wholeEdition, ask.whole)
  })
}
export const agreed = calm((tx, wanted, who, plain = false) => {
  const t = readTransaction(tx), mine = t?.steps.filter(s => s.program === PROGRAM), signs = wanted.keys.filter(k => k.signs).map(k => k.address)
  if (mine?.length !== 1 || t.payer !== who || t.signatures.length !== new Set([who, ...signs]).size || t.steps.some(s => s.program !== PROGRAM && s.program !== BUDGET) || (plain ? t.steps.length !== 1 : tip(t.steps) === null)) return null
  const [s] = mine
  if (hex(s.data) !== hex(wanted.data) || s.keys.length !== wanted.keys.length || s.keys.some((k, i) => k.address !== wanted.keys[i].address)) return null
  // No address that has no business there, and none that signs or is written to without need. Their order is the wallet's affair.
  const needs = (k, what) => k.address === who || wanted.keys.some(x => x.address === k.address && x[what])
  return t.keys.every(k => k.signs === needs(k, 'signs') && k.writes === needs(k, 'writes') && (k.address === who || s.keys.some(x => x.address === k.address) || t.steps.some(x => x.program === k.address))) ? t : null
})

// Why it was refused, in the order of the contract, which counts from 6000. 1 is the word of Solana itself for too little
// money, 0 the one for an address that is taken.
const WORDS = ['not yours', 'paused', 'changed', 'not yours', 'bad price', 'bad design', 'no room', 'bad title', 'bad editors', 'wrong print', 'changed', 'changed', 'changed', 'yours', 'sums', 'stands well', 'changed']
export const trouble = err => { const n = err?.InstructionError?.[1]?.Custom; return n === 0 ? 'been' : n === 1 ? 'poor' : WORDS[n - 6000] ?? null }
