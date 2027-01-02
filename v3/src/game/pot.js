import { BUDGET, base58, bytes as unbase64, isAddress, tip, unbase58 } from './chain.js'

// The prizes of a Cup Night on Solana: what page and referee must say to the contract (contracts/cup) and how they read it.
// Nothing here sends anything or knows a secret key. Addresses are base58, sums whole lamports, times seconds, `plan` and
// `result` fingerprints of 64 hex letters, `id` a number the host chooses (read back as text: it can be larger than JS counts).
//
//   nightAt(host, id)                     where a night lies (await; a SHA-256 of your own as third argument if you like)
//   say.create({ host, night, ... })      one step; every step of the contract is in `say`, with what it needs beside it
//   transaction({ payer, steps, blockhash })   the bytes of a transaction that nobody has signed yet
//   toSign(tx), signers(tx), sign(tx, address, signature)   what is signed (Ed25519), by whom, and the same bytes with it in
//   readNight(account), readConfig(account)    `account`: { owner, lamports, data } as getAccountInfo gives it in base64, or data as
//                                         bytes. Null if anything about it is odd, so null is never "no such night": that is no account
//   liesAt(address, night)                is this the one address where a night of this host and this number can lie? (await) Ask it
//                                         once of every address that you did not work out yourself
//   phase(night, now)                     what can happen to it now: open, on, late, wait, pay or over
//   share(prizes, ranks)                  what each winner gets, as the contract works it out; null if it refuses the ranks
//   trouble(err)                          the contract's own word for a refusal, from the `err` of the JSON-RPC
//   claimToSign(tx, { night, winner, slot, to })   for the page: the bytes a winner may sign, or null unless the transaction
//                                         does this one claim and nothing else. Never let a key sign what did not pass here
//   readClaim(tx)                         for the referee: what a claim that came in says; null if it is anything else. Whether its
//                                         `signatures` (payer, winner; one if that is the same) are good is for the referee to check
//
// Referee: tx = transaction(...); send(base64(sign(tx, server, crypto.sign(null, toSign(tx), key)))).
// Ticket of a player without a wallet: crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify']), its address is base58 of
// the raw public key, and it signs claimToSign(...) with crypto.subtle.sign('Ed25519', privateKey, those bytes).
// Phantom takes raw bytes by the Wallet Standard ('solana:signTransaction' with { account, transaction }). A wallet may hand
// back another transaction than it was given, with steps of its own: read what came back once more before it is sent on.

export const PROGRAM = '43GVZJtgcS2i7h8SWggbjQbnYDJSvdyUkoPFqYspYovG'
// Both follow from PROGRAM and never change: the settings, and where the chain keeps the program itself.
export const CONFIG = 'D6xikZKeKAqDw9sEci3b9sCyhpt4fxqTnYsR4ZiE4XPU', PROGRAM_DATA = 'GxZmNZ4Rrr1Y6XLJgcMC7yNEHkpA4Ds5PUgc1PmdtuL'
export const SYSTEM = '1'.repeat(32)
// The ceilings of the contract; the settings can only be stricter. `atOnce`: so many players fit into one transaction.
export const MOST = { pot: 5e9, places: 8, players: 40, winners: 10, stops: 3, atOnce: 25, prize: 1e7 }

// Small tools. Whatever is written wrongly throws: a transaction is made right or not at all.
const must = (ok, what) => { if (!ok) throw Error('pot: ' + what) }
const key = a => { must(isAddress(a), 'no address: ' + a); return unbase58(a) }
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
const unhex = t => { must(typeof t === 'string' && /^[0-9a-f]{64}$/.test(t), 'no fingerprint'); return Uint8Array.from(t.match(/../g), x => parseInt(x, 16)) }
const u8 = n => { must(Number.isInteger(n) && n >= 0 && n < 256, 'no small number: ' + n); return [n] }
const u32 = n => [n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24]
const TOP = 2n ** 64n
const u64 = n => {
  must(typeof n === 'bigint' || Number.isSafeInteger(n) || typeof n === 'string' && /^\d{1,20}$/.test(n), 'no whole number: ' + n)
  let v = BigInt(n); must(v >= 0n && v < TOP, 'out of range: ' + n)
  return Array.from({ length: 8 }, () => { const b = Number(v & 255n); v >>= 8n; return b })
}
const time = n => { must(Number.isSafeInteger(n) && n >= 0, 'no time: ' + n); return u64(n) }
const yes = b => { must(typeof b === 'boolean', 'yes or no'); return [b ? 1 : 0] }
const list = (all, most, one) => { must(Array.isArray(all) && all.length > 0 && all.length <= most, 'one to ' + most); return [...u32(all.length), ...all.flatMap(one)] }
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])

// An address that belongs to no key, so that only the program can speak for it: the first fingerprint, counted down from
// 255, that is not a point of the curve of the keys.
const P = 2n ** 255n - 19n, mod = n => (n % P + P) % P
const power = (b, e) => { let r = 1n; for (b = mod(b); e; e >>= 1n) { if (e & 1n) r = r * b % P; b = b * b % P } return r }
const D = mod(-121665n * power(121666n, P - 2n))
export const onCurve = raw => {
  let y = 0n
  for (let i = 31; i >= 0; i--) y = y << 8n | BigInt(i === 31 ? raw[i] & 127 : raw[i])
  const yy = mod(y * y)
  return power((yy - 1n) * (D * yy + 1n), (P - 1n) / 2n) !== P - 1n // is there an x to this y?
}
const web = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b))
export async function findAt(seeds, program = PROGRAM, sha = web) {
  const tail = [...key(program), ...new TextEncoder().encode('ProgramDerivedAddress')]
  for (let bump = 255; bump >= 0; bump--) {
    const at = new Uint8Array(await sha(Uint8Array.from([...seeds.flatMap(s => [...s]), bump, ...tail])))
    if (!onCurve(at)) return base58(at)
  }
  throw Error('pot: no address')
}
export const nightAt = async (host, id, sha) => findAt([new TextEncoder().encode('night'), key(host), u64(id)], PROGRAM, sha)
export const liesAt = async (at, night, sha) => !!night && await nightAt(night.host, night.id, sha) === at

// The steps. Each is the first eight bytes of the SHA-256 of its name in the contract, and then what it is told.
const KINDS = {
  initialize: 'afaf6d1f0d989bed', propose_admin: '79d6c7d4572775ea', accept_admin: '702a2d5a74b50daa', set_server: '804e4daf17d0c684', set_limits: 'cf32fa43d321465b', set_paused: '5b3c7dc0b0e1a6da',
  create_night: '6c44aba881143a6f', add_players: '9e6a66478c122353', start_night: '7a76c93c09e6a553', submit_result: 'f02a59b40aef09d6', stop_result: '7b49567c111f6b07', claim: '3ec6d6c1d59f6cd2', pay: '7712d841c0757adc',
  cancel_night: 'da1f97a9873c1a6b', call_off: '5cb0306beb34f651', refund_expired: '7699a4f42880f2fa', close_night: '4c69fef6d41777ac',
}
const head = h => h.match(/../g).map(x => parseInt(x, 16))
const r = address => ({ address, signs: false, writes: false }), w = address => ({ address, signs: false, writes: true })
const rs = address => ({ address, signs: true, writes: false }), ws = address => ({ address, signs: true, writes: true })
const step = (kind, keys, ...data) => { for (const k of keys) key(k.address); return { program: PROGRAM, keys, data: Uint8Array.from([...head(KINDS[kind]), ...data.flatMap(d => [...d])]) } }
const limits = ({ pot, wait, claim }) => [...u64(pot), ...time(wait), ...time(claim)]
// `born` (night.born) and `stops` (night.stops) come from the night as it was read: a step meant for a night that was made anew
// meanwhile, or for a result that was stopped, then fits nowhere.
export const say = {
  // The host, with their wallet. `prizes`: one to eight, never growing; `least`: so many players at least; `until`: then it runs out.
  create: ({ host, night, id, prizes, least, until, plan }) => {
    must(Array.isArray(prizes) && prizes.length > 0 && prizes.length <= MOST.places, 'one to eight prizes')
    return step('create_night', [r(CONFIG), w(night), ws(host), r(SYSTEM)], u64(id), Array.from({ length: MOST.places }, (_, i) => u64(prizes[i] ?? 0)).flat(), u8(least), time(until), unhex(plan))
  },
  stop: ({ host, night, stops }) => step('stop_result', [w(night), rs(host)], u8(stops)),
  cancel: ({ host, night }) => step('cancel_night', [w(night), ws(host)]),
  // The referee. `players`: { key, wallet }, 25 at a time; `ranks`: { who, place }, `who` counts from 0 in night.players.
  add: ({ server, night, born, players }) => step('add_players', [r(CONFIG), w(night), rs(server)], time(born), list(players, MOST.atOnce, p => [...key(p.key), ...yes(p.wallet)])),
  start: ({ server, night, born }) => step('start_night', [r(CONFIG), w(night), rs(server)], time(born)),
  result: ({ server, night, born, stops, ranks, result }) => step('submit_result', [r(CONFIG), w(night), rs(server)], time(born), u8(stops), list(ranks, MOST.winners, k => [...u8(k.who), ...u8(k.place)]), unhex(result)),
  callOff: ({ server, night, born, host }) => step('call_off', [r(CONFIG), w(night), rs(server), w(host)], time(born)),
  // The winner; `slot` counts from 0 in night.winners.
  claim: ({ winner, night, slot, to }) => step('claim', [w(CONFIG), w(night), rs(winner), w(to)], u8(slot)),
  // Anybody.
  pay: ({ night, slot, to }) => step('pay', [w(CONFIG), w(night), w(to)], u8(slot)),
  refund: ({ night, host }) => step('refund_expired', [w(night), w(host)]),
  close: ({ night, host }) => step('close_night', [w(night), w(host)]),
  // The admin. `pot`, `wait` and `claim`: the largest pot, and the seconds to stop a result and to take a prize.
  initialize: ({ admin, server, ...more }) => step('initialize', [ws(admin), w(CONFIG), r(PROGRAM), r(PROGRAM_DATA), r(SYSTEM)], key(server), limits(more)),
  offerAdmin: ({ admin, to }) => step('propose_admin', [w(CONFIG), rs(admin)], key(to)),
  acceptAdmin: ({ admin }) => step('accept_admin', [w(CONFIG), rs(admin)]),
  setServer: ({ admin, server }) => step('set_server', [w(CONFIG), rs(admin)], key(server)),
  setLimits: ({ admin, ...more }) => step('set_limits', [w(CONFIG), rs(admin)], limits(more)),
  setPaused: ({ admin, paused }) => step('set_paused', [w(CONFIG), rs(admin)], yes(paused)),
}

// A transaction of the old kind, which every wallet knows: the signatures, then the message they stand for. The message
// names every address once, those that sign first, and among them and among the others those that are written to first.
const SIZE = 1232, count = n => n < 128 ? [n] : [n & 127 | 128, n >> 7] // no count here comes near 2^14
export function transaction({ payer, steps, blockhash }) {
  must(Array.isArray(steps) && steps.length > 0, 'no steps')
  const all = new Map(), put = k => { const had = all.get(k.address); all.set(k.address, had ? { address: k.address, signs: had.signs || k.signs, writes: had.writes || k.writes } : k) }
  key(payer); put(ws(payer))
  for (const s of steps) { put(r(s.program)); s.keys.forEach(put) }
  const of = (signs, writes) => [...all.values()].filter(k => k.signs === signs && k.writes === writes)
  const order = [...of(true, true), ...of(true, false), ...of(false, true), ...of(false, false)], at = new Map(order.map((k, i) => [k.address, i])), signing = order.filter(k => k.signs).length
  must(order.length < 128, 'too many addresses')
  const message = [signing, of(true, false).length, of(false, false).length, ...count(order.length), ...order.flatMap(k => [...key(k.address)]), ...key(blockhash), ...count(steps.length),
    ...steps.flatMap(s => [at.get(s.program), ...count(s.keys.length), ...s.keys.map(k => at.get(k.address)), ...count(s.data.length), ...s.data])]
  const out = Uint8Array.from([...count(signing), ...new Uint8Array(64 * signing), ...message])
  must(out.length <= SIZE, `too long by ${out.length - SIZE} bytes`)
  return out
}
// And back, or null: nothing missing, nothing behind the end, nothing written in a roundabout way.
export function readTransaction(tx) {
  if (!(tx instanceof Uint8Array) || tx.length > SIZE) return null
  tx = Uint8Array.from(tx) // a Buffer of Node would hand out parts of itself
  let i = 0
  const odd = () => { throw Error('odd') }, take = n => i + n <= tx.length ? tx.subarray(i, i += n) : odd(), one = () => take(1)[0]
  const counted = () => { const a = one(); if (a < 128) return a; const b = one(); return b > 0 && b < 128 ? a & 127 | b << 7 : odd() }
  try {
    const signatures = Array.from({ length: counted() }, () => take(64)), message = tx.slice(i)
    const signing = one(), quiet = one(), still = one(), n = counted()
    if (!signing || signing > 127 || signing !== signatures.length || quiet >= signing || signing + still > n) return null // above 127: another kind of message
    const keys = Array.from({ length: n }, (_, k) => ({ address: base58(take(32)), signs: k < signing, writes: k < signing ? k < signing - quiet : k < n - still }))
    if (new Set(keys.map(k => k.address)).size !== n) return null
    const blockhash = base58(take(32)), pick = k => keys[k] ?? odd()
    const steps = Array.from({ length: counted() }, () => ({ program: pick(one()).address, keys: [...take(counted())].map(pick), data: take(counted()).slice() }))
    return i === tx.length ? { payer: keys[0].address, signatures, message, keys, blockhash, steps } : null
  } catch { return null }
}
const opened = tx => { const t = readTransaction(tx); must(t, 'no transaction'); return t }
export const toSign = tx => opened(tx).message
export const signers = tx => opened(tx).keys.filter(k => k.signs).map(k => k.address)
export function sign(tx, address, signature) {
  const i = signers(tx).indexOf(address), out = Uint8Array.from(tx)
  must(i >= 0, 'not asked to sign: ' + address); must(signature?.length === 64, 'no signature')
  out.set(signature, 1 + 64 * i) // one byte says how many there are: more than 127 never fit
  return out
}

// The host's wallet can set a work limit and a small tip, as for a plot. Everything else must agree with the night the host chose.
export function signedPot(tx, paper) {
  try {
    const t = readTransaction(tx), expected = say.create(paper), steps = t?.steps.filter(s => s.program !== BUDGET)
    if (steps?.length !== 1 || steps[0].program !== PROGRAM || t.signatures.length !== 1 || t.payer !== paper.host || tip(t.steps) === null) return false
    const [s] = steps
    if (!same(s.data, expected.data) || !same(s.keys.map(k => k.address), expected.keys.map(k => k.address))) return false
    return t.keys.every(k => {
      const want = expected.keys.find(a => a.address === k.address)
      return want ? want.signs === k.signs && want.writes === k.writes : !k.signs && !k.writes && t.steps.some(x => x.program === k.address)
    })
  } catch { return false }
}

// A claim and nothing but a claim: it has to be, byte for byte, the transaction this file itself would make of it. So there
// is no other step beside it, no signature more, and nothing written to that has no business there.
export function readClaim(tx) {
  const t = readTransaction(tx), s = t?.steps[0]
  if (!t || t.steps.length !== 1 || s.program !== PROGRAM || s.keys.length !== 4 || s.data.length !== 9) return null
  const [, night, winner, to] = s.keys.map(k => k.address), slot = s.data[8]
  try { if (!same(toSign(transaction({ payer: t.payer, steps: [say.claim({ winner, night, slot, to })], blockhash: t.blockhash })), t.message)) return null } catch { return null }
  return { payer: t.payer, winner, night, slot, to, blockhash: t.blockhash, message: t.message, signatures: t.signatures }
}
// `payer`, if it is given, has to be the one who pays the fee too. A winner who is the payer pays the small fee themselves.
export function claimToSign(tx, { night, winner, slot, to, payer }) {
  const c = readClaim(tx)
  return c && [night, winner, to].every(isAddress) && c.night === night && c.winner === winner && c.slot === slot && c.to === to && (payer === undefined || c.payer === payer) ? c.message : null
}

// Places as in sport: 1, 1, 3. Who shares a place shares its prize and those of the places that stay empty behind it; what
// does not divide goes back to the host. `ranks`: { who, place }, the best first.
export function share(prizes, ranks) {
  if (!ranks.length || ranks.length > MOST.winners || new Set(ranks.map(k => k.who)).size !== ranks.length) return null
  const out = []
  for (const k of ranks) {
    const first = ranks.findIndex(q => q.place === k.place), tied = ranks.filter(q => q.place === k.place).length
    if (k.place !== first + 1 || k.place > prizes.length || out.length < first || out.length >= first + tied) return null
    out.push(Math.floor(prizes.slice(first, first + tied).reduce((a, b) => a + b, 0) / tied))
  }
  return out
}

// What lies on the chain. Whoever asks a server of somebody else for it gets what that server says, so everything that can
// be checked is: owner, kind, version, length, the same limits that the contract keeps, and that the sums of a night agree with
// each other and with the money that lies there.
const NIGHT = 'e81fd4eb634657c9', CONF = '9b0caae01efacc82', NIGHT_SIZE = 1700, CONFIG_SIZE = 147, VERSION = 2, STATES = ['open', 'started', 'result']
const HOUR = 3600, DAY = 86400, among = (n, a, b) => n >= a && n <= b
function reader(account, kind, size) {
  if (account?.owner !== PROGRAM || account.executable) return null
  let d = account.data
  if (Array.isArray(d)) { if (d.length !== 2 || d[1] !== 'base64' || typeof d[0] !== 'string') return null; d = unbase64(d[0]) }
  if (!(d instanceof Uint8Array) || d.length !== size || hex(d.subarray(0, 8)) !== kind || d[8] !== VERSION) return null
  let i = 9
  const view = new DataView(d.buffer, d.byteOffset, d.length), odd = () => { throw Error('odd') }
  const big = () => { const v = view.getBigUint64(i, true); i += 8; return v }, take = n => d.subarray(i, i += n), u8 = () => d[i++]
  return { odd, big, take, u8, num: () => { const v = Number(big()); return Number.isSafeInteger(v) ? v : odd() }, key: () => base58(take(32)), yes: () => { const v = u8(); return v < 2 ? v === 1 : odd() }, many: most => { const n = view.getUint32(i, true); i += 4; return n <= most ? n : odd() } }
}
const calm = reads => account => { try { return reads(account) } catch { return null } }
export const readConfig = calm(account => {
  const g = reader(account, CONF, CONFIG_SIZE); if (!g) return null
  g.u8() // a part of its address
  // `paid` and `prizes` are counted for as long as the contract is there, so they may grow past what a number of JS holds.
  const paused = g.yes(), admin = g.key(), next = g.key(), server = g.key(), pot = g.num(), wait = g.num(), claim = g.num(), paid = g.big(), prizes = g.big()
  if (!among(pot, MOST.prize, MOST.pot) || !among(wait, 60, DAY) || !among(claim, DAY, 30 * DAY) || server === SYSTEM || admin === SYSTEM || server === admin) return null
  return { admin, offeredTo: next === SYSTEM ? null : next, server, paused, pot, wait, claim, paid, prizes }
})
export const readNight = calm(account => {
  const g = reader(account, NIGHT, NIGHT_SIZE); if (!g) return null
  const host = g.key(), id = String(g.big()), state = STATES[g.u8()] ?? g.odd()
  g.u8()
  const places = g.u8(), least = g.u8(), stops = g.u8(), all = Array.from({ length: MOST.places }, g.num), left = g.num(), deposit = g.num()
  const born = g.num(), until = g.num(), stopUntil = g.num(), takeUntil = g.num(), plan = hex(g.take(32)), result = hex(g.take(32)), by = g.key()
  // Behind the lists lies what was there when they were longer; nobody reads that.
  const won = Array.from({ length: g.many(MOST.winners) }, (_, slot) => ({ slot, who: g.u8(), place: g.u8(), sum: g.num(), paid: g.yes() }))
  const players = Array.from({ length: g.many(MOST.players) }, () => ({ key: g.key(), wallet: g.yes() }))
  const prizes = all.slice(0, places), pot = prizes.reduce((a, b) => a + b, 0), over = state === 'result'
  const sums = won.length ? share(prizes, won) : [], gone = won.reduce((a, x) => a + (x.paid ? x.sum : 0), 0)
  const fine = places >= 1 && places <= MOST.places && least >= 2 && least <= MOST.players && stops <= MOST.stops && pot <= MOST.pot && left === pot - gone
    && deposit > 0 && Number.isSafeInteger(account.lamports) && account.lamports >= deposit + left
    && all.every((p, i) => i < places ? p >= MOST.prize && p <= (all[i - 1] ?? p) : p === 0) && until - born >= HOUR && (stops > 0 || until - born <= 14 * DAY)
    // A result came before the night ran out, and can be stopped for a minute at least, after every stop four times as long, and for a day at most.
    && (over ? won.length > 0 && by !== SYSTEM && stopUntil - born >= Math.min(60 * 4 ** stops, DAY) && stopUntil - until < DAY && among(takeUntil - stopUntil, DAY, 30 * DAY) : !won.length && by === SYSTEM && !stopUntil && !takeUntil && /^0+$/.test(result))
    && (state === 'open' ? !stops : players.length >= least) && new Set(players.map(p => p.key)).size === players.length && players.every(p => p.key !== SYSTEM) && sums && won.every((x, i) => x.who < players.length && x.sum === sums[i])
  if (!fine) return null
  return { host, id, state, least, stops, prizes, pot, left, deposit, born, until, stopUntil, takeUntil, plan, result, resultBy: over ? by : null, players, winners: won.map(x => ({ ...x, ...players[x.who] })) }
})
// open: players can be added, and the host can take it back; on: played, or the result is awaited; late: no result came, `refund`
// sends the pot back; wait: the host can stop the result; pay: prizes can be taken; over: `close` sends the rest to the host.
// The clock of the chain can be some seconds off ours.
export const phase = (n, now) => n.state !== 'result' ? now >= n.until ? 'late' : n.state === 'open' ? 'open' : 'on'
  : now < n.stopUntil ? 'wait' : now >= n.takeUntil || n.winners.every(x => x.paid) ? 'over' : 'pay'

// Why it was refused, in the order of the contract, which counts from 6000.
const WORDS = ['not allowed', 'bad limits', 'bad key', 'paused', 'bad prizes', 'pot too big', 'bad players', 'bad expiry', 'bad player', 'wrong state', 'other night', 'old result', 'expired', 'bad ranks', 'too early', 'too late', 'no stops left', 'no such slot', 'not yours', 'not a wallet', 'already paid', 'bad destination', 'sums']
export const trouble = err => WORDS[err?.InstructionError?.[1]?.Custom - 6000] ?? null
