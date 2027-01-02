import { createHash, createPrivateKey, createPublicKey, randomBytes, sign as put } from 'node:crypto'
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { base58, base64, bytes, isAddress } from '../src/game/chain.js'
import { CONFIG, MOST, PROGRAM, SYSTEM, nightAt, phase, readClaim, readConfig, readNight, readTransaction, say, sign, signedPot, toSign, transaction, trouble } from '../src/game/pot.js'
import { agreed as signs } from './chain.js'

// The prizes of the Cup Nights on Solana, for all valleys. Like the land office it sits at the door, in one process, and it has the
// referee's key: no valley has it, and no page ever gets near it. Who won is what a valley says (cup.js), for it has seen the games.
// What is in a pot and who was paid is what the chain shows, never what somebody says about it.
// Every pot has one wish: to be open, to start, to have its result, or to go back. What is done next follows from that and from what the
// chain shows just now. So it does not matter when this stops and begins again, nor how long the chain was silent.
// Without the address of the program and a key all this is not there (`opens`), and nothing in the game tells that it could be.
export const PRIZES = {
  long: 86400, least: 2,               // seconds after which the chain gives a pot back by itself; players to begin with
  poor: 2e7, deposit: 1.36e7,          // with less than this the referee begins nothing new; what the host needs beside the pot, most of which comes back
  known: 60,                           // seconds for which it holds what the chain said last
  silent: 90,                          // a silent valley ends at the last saved table, or returns the pot
  draft: 300,                          // so long something the host may have signed can still arrive
  sure: 15, kept: 180,                 // seconds until it is believed that a pot is gone; and for how long that is still told
  tries: 100,                          // transactions for one pot, for each of them costs the referee a little
  open: { host: 1, home: 3, all: 20 }, day: { host: 10, home: 20, all: 200 },
  asks: [12, 0.05]                     // questions of one address that reach the chain, at once and more in a second
}
const HOT = 2, CALM = 8, COLD = 120, AT_ONCE = 90               // seconds between two looks, pots in one look
// The contract goes by the clock of the chain, which is rarely the one on the wall. So it is asked for with every look. And nothing is begun
// right at an edge: so many seconds after it, for what has to be later, and so many before it, for what has to be in by then.
const TIME = 'SysvarC1ock11111111111111111111111111111111', CLOCK = 4, EDGE = 15
const { floor, max, min } = Math
const fine = prizes => Array.isArray(prizes) && prizes.length > 0 && prizes.length <= MOST.places && prizes.every((p, i) => Number.isSafeInteger(p) && p >= MOST.prize && p <= (prizes[i - 1] ?? p)) && prizes.reduce((a, b) => a + b, 0) <= MOST.pot
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// The places for the contract. `points`: [who, points], in the order of the list. Nobody wins without a point. Who is equally good shares;
// only when more than ten would share, the last of them are told apart by who was on the list first.
export function ranks(points, places) {
  const all = points.filter(([, n]) => n > 0).map(([who, n]) => ({ who, n, place: 1 + points.filter(([, k]) => k > n).length })).sort((a, b) => a.place - b.place).filter(a => a.place <= places)
  const last = all.at(-1)?.place
  if (all.length > MOST.winners) all.filter(a => a.place === last).forEach((a, i) => { a.place = last + i })
  return all.filter(a => a.place <= places).map(({ who, place }) => ({ who, place }))
}
// A file as the tools of Solana write it: 64 numbers, of which the first 32 are the secret. Null if it is none.
export function keyOf(text) {
  try {
    const all = JSON.parse(text)
    if (!Array.isArray(all) || all.length !== 64 || !all.every(b => Number.isInteger(b) && b >= 0 && b < 256)) return null
    const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(all.slice(0, 32))]), format: 'der', type: 'pkcs8' })
    return addressOf(key) === base58(all.slice(32)) ? key : null
  } catch { return null }
}
// The time in the account of the chain's clock, or 0.
const timeOf = a => { try { const t = Number(Buffer.from(a.data[0], 'base64').readBigInt64LE(32)); return a.owner.startsWith('Sysvar1') && Number.isSafeInteger(t) && t > 1.6e9 ? t : 0 } catch { return 0 } }
const addressOf = key => base58(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12))

export class Prizes {
  #key; #from = 0; #bell = null
  // `chain`: the line to Solana (solana.js); `wallet(key)`: the address a browser has shown, or nothing (land.js).
  constructor({ key, chain, wallet = () => null, folder = null, log = () => {}, clock = () => Date.now() / 1000 }) {
    Object.assign(this, { chain, wallet, log, clock, me: addressOf(key), file: folder && join(folder, 'pots.json'), pots: new Map(), made: [], asked: new Map(), config: null, purse: 0, at: -Infinity, skew: 0, kept: true }); this.#key = key
    if (!folder) log('trouble', 'the pots are not written down: there is no folder that lasts')
    this.reads()
  }
  // What the clock of the chain says by now; and a time of the chain on our own.
  get time() { return this.clock() + this.skew }
  here(t) { return Math.round(t - this.skew) }
  // What was under way when this stopped: a pot with its result goes on, any other goes back, for the evening it belonged to is gone.
  reads() {
    if (!this.file) return
    let text; try { text = readFileSync(this.file, 'utf8') } catch { return }
    try {
      for (const p of JSON.parse(text).pots) {
        if (!isAddress(p.at) || !isAddress(p.host) || !/^\d{1,20}$/.test(p.id) || !fine(p.prizes) || !Array.isArray(p.players) || !Number.isSafeInteger(p.until)) throw Error('odd')
        this.adds({ ...p, want: p.want === 'result' || p.want === 'start' && p.ranks?.length ? 'result' : 'off', made: this.clock(), claims: new Map((p.claims ?? []).map(([slot, tx, until]) => [slot, { tx: bytes(tx), until, to: readClaim(bytes(tx))?.to }])) })
      }
    } catch { this.log('trouble', `${this.file} holds no pots; it is kept beside`); try { renameSync(this.file, `${this.file}.broken-${Date.now()}`) } catch { /* it may not be ours */ } }
  }
  adds(p) { const pot = { token: null, home: null, players: [], ranks: null, spent: 0, n: null, slot: 0, seen: 0, next: 0, rest: 0, tries: 0, fails: {}, went: {}, claims: new Map(), heard: this.clock(), busy: false, sending: false, gone: 0, over: 0, why: '', ...p }; this.pots.set(pot.at, pot); return pot }
  // Written at once and as a whole beside the old one: what is not written is forgotten money.
  writes() {
    if (!this.file) return true
    const pots = [...this.pots.values()].filter(p => !p.over).map(({ at, id, host, prizes, plan, until, want, players, ranks, result, spent, went, claims }) => ({ at, id, host, prizes, plan, until, want, players, ranks, result, spent, went, claims: [...claims].filter(([, c]) => c.tx).map(([slot, c]) => [slot, base64(c.tx), c.until]) }))
    try {
      const file = openSync(this.file + '.new', 'w', 0o600); try { writeFileSync(file, JSON.stringify({ pots }) + '\n'); fsyncSync(file) } finally { closeSync(file) }
      renameSync(this.file + '.new', this.file); this.kept = true
    } catch (e) { if (this.kept) this.log('trouble', 'the pots: ' + e.message); this.kept = false }
    return this.kept
  }

  // ---- What the chain shows ----
  async looks(pots = []) {
    const { slot, all: [config, purse, time, ...lies] } = await this.chain.accounts([CONFIG, this.me, TIME, ...pots.map(p => p.at)], { from: this.#from || undefined }), now = this.clock(), c = readConfig(config), t = timeOf(time)
    if (!t) throw Error('odd')
    this.#from = max(this.#from, slot); this.config = c; this.skew = t - now; this.purse = purse?.owner === SYSTEM ? purse.lamports : 0; this.at = now
    pots.forEach((p, i) => { if (slot >= p.slot) this.sees(p, lies[i], slot, now) })
  }
  sees(p, lies, slot, now) {
    if (lies === null || lies.owner === SYSTEM) {
      p.slot = slot
      if (p.n) { p.gone ||= now; if (now - p.gone < PRIZES.sure) { p.next = now + HOT * 2; return } }
      // Nothing came of it, and nothing can any more.
      else if (!(['draft', 'off'].includes(p.want) && now - p.made > PRIZES.draft)) { p.seen = now; return }
      p.seen = now; this.ends(p)
      return
    }
    const n = readNight(lies)
    // It lies there, but nobody can read it: then nothing is said about it and nothing done.
    if (!n) { if (!p.odd) this.log('trouble', `the pot ${p.at} cannot be read`); p.odd = true; return }
    const was = p.n?.state
    if (n.stops > (p.n?.stops ?? 0)) this.log('trouble', `a host has stopped a result, for the ${n.stops}. time, of ${p.at}`)
    Object.assign(p, { n, slot, seen: now, gone: 0, odd: false })
    // A host could make a night at this address that is another one than was agreed on.
    if (n.host !== p.host || n.id !== p.id || n.until !== p.until && !n.stops || n.plan !== p.plan || n.least !== PRIZES.least || !same(n.prizes, p.prizes)) { if (p.want !== 'off') { p.why = 'other'; this.wishes(p, 'off') } }
    else if (p.want === 'draft') { this.log('prize', 'a pot of', p.n.pot / 1e9); p.why = ''; this.wishes(p, 'open') }
    // Nobody but us puts somebody on the list, in our order. If there is anybody else on it, it is not our list.
    if (n.players.some((a, i) => a.key !== p.players[i]?.key || a.wallet !== p.players[i].wallet) && p.want !== 'off') { this.log('trouble', `others are on the list of ${p.at}`); p.why = 'other'; this.wishes(p, 'off') }
    if (was && was !== n.state) this.log('prize', n.state)
  }
  // Is the result that lies there the one we have sent?
  ours(p) { return !!p.ranks && p.n.result === p.result && same(p.n.winners.map(w => [w.key, w.place]), p.ranks.map(r => [r.key, r.place])) }
  ends(p) { p.over = this.clock(); this.log('prize', 'a pot is done'); this.writes() }
  wishes(p, want) { if (p.want === want) return; p.want = want; p.next = p.rest = p.tries = 0; this.writes(); this.soon() }

  // ---- What is done next ----
  // Everything follows from the wish and from what lies there. One thing after the other for each pot; what fails is tried again, later and later.
  async acts(p, now = this.time) {
    const { n, host, at: night } = p, server = this.me
    if (!n || p.odd || p.gone || p.over || p.busy || this.clock() < p.rest || p.slot < (p.from ?? 0)) return
    const is = phase(n, now - CLOCK), born = n.born, may = this.config?.server === server
    for (const [slot, c] of p.claims) if (!c.busy) this.brings(p, slot, c)
    if (is === 'late') return this.does(p, 'refund', [say.refund({ night, host })])
    if (n.state === 'result') {
      // A result from the key before this one, and not the one we know of: who changes the key wants such a pot to go back, and that can be done for as long as it waits.
      if (!this.ours(p) && now < n.stopUntil) {
        if (!p.strange) this.log('trouble', `a result that did not come from here: ${p.at}`); p.strange = true
        if (may && n.resultBy !== server && now < n.stopUntil - EDGE) return this.does(p, 'off', [say.callOff({ server, night, born, host })])
      }
      if (is === 'over') return this.does(p, 'close', [say.close({ night, host })])
      // Everybody with a wallet gets theirs for itself: if it does not work for one of them, it still does for the others.
      if (is === 'pay') { const open = n.winners.filter(w => !w.paid && w.wallet && (p.fails[w.slot] ?? 0) < 6); if (open.length) return this.does(p, 'pay', ...open.map(w => Object.assign([say.pay({ night, slot: w.slot, to: w.key })], { slot: w.slot }))) }
      return
    }
    // Too late to be in in time, and not late enough to go back. And with another key in the settings there is nothing for us to do.
    if (!may || now > n.until - EDGE) return
    if (p.want === 'off' || p.want === 'result' && n.state === 'open') { if (now > born + CLOCK) return this.does(p, 'off', [say.callOff({ server, night, born, host })]); return }
    if (p.want === 'start' && n.state === 'open') {
      if (n.least > p.players.length) return
      const add = p.players.filter(a => !n.players.some(b => b.key === a.key)).slice(0, min(MOST.atOnce, MOST.players - n.players.length)), start = say.start({ server, night, born })
      if (!add.length) return this.does(p, 'start', [start])
      const adds = say.add({ server, night, born, players: add.map(({ key, wallet }) => ({ key, wallet })) })
      return this.does(p, 'add', n.players.length + add.length >= p.players.length ? [adds, start] : [adds])
    }
    if (p.want === 'result') {
      // First it is written down. Whoever forgets a result cannot send it again if a host stops it.
      if (!this.kept && !this.writes()) return
      const list = p.ranks.map(({ key, place }) => ({ who: n.players.findIndex(a => a.key === key), place }))
      if (!list.length || list.some(k => k.who < 0)) { this.log('trouble', 'a result that does not fit its list'); this.wishes(p, 'off'); return }
      return this.does(p, 'result', [say.result({ server, night, born, stops: n.stops, ranks: list, result: p.result })])
    }
  }
  async does(p, what, ...all) {
    if (p.spent + all.length > PRIZES.tries) { if (!p.tired) this.log('trouble', `the pot ${p.at} has cost too much already`); p.tired = true; return }
    p.busy = true
    try {
      const { blockhash, until } = await this.chain.newest(this.#from || undefined)
      const ways = await Promise.all(all.map(async steps => {
        p.spent++
        // What does not fit into one goes one after the other.
        let tx; try { tx = transaction({ payer: this.me, steps, blockhash }) } catch { tx = transaction({ payer: this.me, steps: steps.slice(0, 1), blockhash }) }
        const r = await this.chain.send(this.seals(tx), until)
        if (r.how === 'done') p.from = max(p.from ?? 0, r.slot); else if (steps.slot !== undefined) p.fails[steps.slot] = (p.fails[steps.slot] ?? 0) + 1
        return r
      }))
      const bad = ways.find(r => r.how !== 'done')
      if (bad) { this.log('prize', what, bad.how, trouble(bad.err) ?? '', bad.err && !trouble(bad.err) ? JSON.stringify(bad.err).slice(0, 200) : ''); this.waits(p) } else { p.tries = 0; p.rest = 0 }
      this.writes()
    } catch (e) { if (!this.chain.why) this.log('trouble', `prizes: ${what}: ${e.message}`); this.waits(p) } finally { p.busy = false; p.next = 0; this.soon() }
  }
  waits(p) { p.rest = this.clock() + min(300, 3 * 2 ** p.tries++) }
  seals(tx) { return sign(tx, this.me, put(null, toSign(tx), this.#key)) }

  // Looks at all pots whose time it is, and does what is to be done.
  async turn() {
    const now = this.clock()
    for (const [at, p] of this.pots) {
      if (p.over && now - p.over > PRIZES.kept) this.pots.delete(at)
      else if (!p.over && ['draft', 'open', 'start'].includes(p.want) && now - p.heard > PRIZES.silent) { this.log('prize', 'its valley is silent'); this.wishes(p, p.want === 'start' && p.ranks?.length ? 'result' : 'off') }
    }
    this.made = this.made.filter(m => now - m.at < 86400); for (const [home, a] of this.asked) if (now - a.at > 600) this.asked.delete(home)
    const due = [...this.pots.values()].filter(p => !p.over && p.next <= now).sort((a, b) => a.next - b.next).slice(0, AT_ONCE)
    // Now and then without a reason, for the health page.
    if (!due.length && now - this.at < 300) return
    for (const p of due) p.next = now + this.again(p, now)
    try { await this.looks(due) } catch { for (const p of due) p.next = min(p.next, now + HOT); return }
    for (const p of due) this.acts(p).catch(e => this.log('trouble', 'prizes: ' + e.message))
  }
  again(p, now) {
    const { n, want } = p, time = this.time
    if (!n) return p.sending || now - p.made < 60 ? HOT : CALM
    if (n.state !== 'result') return want === 'open' || want === 'start' && n.state === 'started' ? CALM : HOT
    if (time < n.stopUntil + CLOCK) return n.stopUntil - time < 15 ? HOT : CALM
    return n.winners.some(w => !w.paid && w.wallet) && !p.tired ? CALM : n.winners.every(w => w.paid) || time < n.stopUntil + 300 ? CALM : COLD
  }
  begins() { this.running = true; this.soon() }
  soon() { if (!this.running) return; clearTimeout(this.#bell); this.#bell = setTimeout(() => this.rounds(), 50); this.#bell.unref() }
  async rounds() {
    if (this.turning) { this.more = true; return }
    this.turning = true; this.more = false
    try { await this.turn() } catch (e) { this.log('trouble', 'prizes: ' + e.message) } finally { this.turning = false }
    if (!this.running) return
    clearTimeout(this.#bell); this.#bell = setTimeout(() => this.rounds(), this.more ? 100 : 1000); this.#bell.unref()
  }
  stops() { this.running = false; clearTimeout(this.#bell); this.writes() }

  // ---- What is asked ----
  // `m` comes from a valley (cup.js), which has put it together itself: a page cannot say `night`, `players` or `points`.
  async hears(m, name, home = null) {
    const d = { may: 'may', make: 'makes', made: 'takes', look: 'look', start: 'starts', scores: 'ranks', result: 'ranks', off: 'off', mine: 'mine', take: 'claims', took: 'pays' }[m.do]
    return d ? this[d](m, home) : { no: 'nonsense' }
  }
  // Questions that reach the chain: so many for one address. Everything else costs nothing.
  spares(home) {
    const [most, more] = PRIZES.asks, now = this.clock(), a = this.asked.get(home) ?? { left: most, at: now }
    a.left = min(most, a.left + (now - a.at) * more); a.at = now; this.asked.set(home, a)
    return a.left >= 1 && (a.left--, true)
  }
  // Why there can be no prizes just now, or nothing.
  async bars() {
    if (this.clock() - this.at > 20) try { await (this.asks ??= this.looks().finally(() => { this.asks = null })) } catch { return 'quiet' }
    const c = this.config
    return !c ? 'quiet' : c.server !== this.me ? 'other key' : c.paused ? 'paused' : this.purse < PRIZES.poor ? 'poor' : ''
  }
  async may({ key }) {
    const no = await this.bars(), wallet = this.wallet(key)
    return { ...no && { no }, wallet: !!wallet, ...this.config && { pot: min(this.config.pot, MOST.pot), wait: this.config.wait, claim: this.config.claim } }
  }
  of(token) { return token ? [...this.pots.values()].filter(p => p.token === token).at(-1) : undefined }

  // First part: the paper for the host's wallet. Nothing has happened then, it can be thrown away.
  async makes({ key, night: token, prizes, plan }, home) {
    const host = this.wallet(key), now = this.clock(), had = this.of(token)
    if (typeof token !== 'string' || !fine(prizes) || !/^[0-9a-f]{64}$/.test(plan)) return { no: 'nonsense' }
    if (!host) return { no: 'no wallet' }
    if (had && (had.want !== 'draft' || had.sending)) return { no: 'has one' }
    if (!this.spares(home)) return { no: 'busy' }
    const no = await this.bars(); if (no) return { no }
    if (prizes.reduce((a, b) => a + b, 0) > this.config.pot) return { no: 'pot too big' }
    const again = had && had.host === host && had.plan === plan && same(had.prizes, prizes)
    let p = had
    if (!again) {
      const open = [...this.pots.values()].filter(q => q !== had && ['draft', 'open', 'start'].includes(q.want) && !q.over), { open: most, day } = PRIZES
      const over = (list, { host: a, home: b, all }) => list.length >= all || list.filter(q => q.host === host).length >= a || home && list.filter(q => q.home === home).length >= b
      if (over(open, most)) return { no: open.some(q => q.host === host) ? 'other night' : 'busy' }
      if (over(this.made, day)) return { no: 'enough' }
    }
    try {
      // With the same number a second paper can never make a second pot.
      const { all: [purse] } = await this.chain.accounts([host]), need = prizes.reduce((a, b) => a + b, 0) + PRIZES.deposit
      if (!(purse?.owner === SYSTEM && purse.lamports >= need)) return { no: 'too little', need, has: purse?.lamports ?? 0 }
      if (!again) {
        const id = String(randomBytes(8).readBigUInt64LE())
        p = this.adds({ at: await nightAt(host, id), id, host, prizes, plan, until: floor(this.time) + PRIZES.long, want: 'draft', made: now, token, home })
        // The one before may be signed already. If it comes after all, it goes back.
        if (had) { had.token = null; this.wishes(had, 'off') }
        this.made.push({ host, home, at: now })
      }
      if (!this.writes()) return { no: 'quiet' }
      p.made = this.clock(); p.why = ''
      const step = { host, night: p.at, id: p.id, prizes, least: PRIZES.least, until: p.until, plan }, { blockhash } = await this.chain.newest(this.#from || undefined)
      return { tx: base64(transaction({ payer: host, steps: [say.create(step)], blockhash })), paper: step }
    } catch { return { no: 'quiet' } }
  }
  // Second part: it is signed, for the exact pot the host chose. Only a small fee may have been added.
  async takes({ key, night: token, tx: text }, home) {
    const p = this.of(token); let tx = null; try { tx = bytes(text) } catch { /* then it is none */ }
    const t = tx && readTransaction(tx)
    if (!p || p.want !== 'draft') return { no: p ? 'has one' : 'nonsense' }
    if (p.sending) return { no: 'busy' }
    const paper = { host: p.host, night: p.at, id: p.id, prizes: p.prizes, least: PRIZES.least, until: p.until, plan: p.plan }
    if (!t || this.wallet(key) !== p.host || !signedPot(tx, paper) || !signs(p.host, t.message, t.signatures[0])) return { no: 'changed' }
    if (!this.spares(home)) return { no: 'busy' }
    p.sending = true; p.made = this.clock(); p.why = ''; this.carries(p, tx)
    return { ok: true }
  }
  async carries(p, tx) {
    try {
      const { until } = await this.chain.newest(), r = await this.chain.send(tx, until)
      if (r.how === 'done') p.from = max(p.from ?? 0, r.slot)
      else { p.why = r.how === 'refused' ? trouble(r.err) ?? 'refused' : 'slow'; this.log('prize', 'create', r.how, trouble(r.err) ?? '') }
    } catch { p.why = 'quiet' } finally { p.sending = false; p.made = this.clock(); p.next = 0; this.soon() }
  }

  // The list. Who has shown a wallet is on it with that, others with the ticket of their browser; nobody twice.
  async starts({ night: token, players }) {
    const p = this.of(token); if (!p?.n || !['open', 'start'].includes(p.want)) return { no: 'not now' }
    const list = [...p.players]
    for (const { who, key, ticket } of players) {
      const wallet = this.wallet(key) ?? null, one = wallet ?? (isAddress(ticket) ? ticket : null)
      if (!one || [p.at, SYSTEM, this.me].includes(one) || list.length >= MOST.players || list.some(a => a.key === one || a.who === who)) continue
      list.push({ who, key: one, wallet: !!wallet })
    }
    if (list.length < PRIZES.least) return { no: 'few', n: list.length }
    p.players = list; p.heard = this.clock(); if (p.want === 'start') p.next = 0; else this.wishes(p, 'start'); this.writes()
    return { ok: true }
  }
  async ranks({ do: deed, night: token, points, text }) {
    const p = this.of(token); if (!p || p.want !== 'start') return { no: 'not now' }
    const on = p.players.filter(a => p.n?.players.some(b => b.key === a.key)), list = p.n?.state === 'started' ? ranks(on.map(a => [a.who, points.find(([who]) => who === a.who)?.[1] ?? 0]), p.prizes.length) : []
    p.ranks = list.map(({ who, place }) => ({ key: on.find(a => a.who === who).key, place })); p.result = createHash('sha256').update(String(text)).digest('hex')
    // Keep each finished game. If the valley goes away, the last complete table decides the prizes.
    if (deed === 'scores') this.writes()
    else this.wishes(p, p.ranks.length ? 'result' : 'off')
    return { ok: p.ranks.length }
  }
  async off({ night: token }) { const p = this.of(token); if (p && ['draft', 'open', 'start'].includes(p.want)) this.wishes(p, 'off'); return { ok: true } }

  // How it stands, for everybody. What is not known is not said: `known` is false when the chain has been silent for a while.
  look({ night: token }) {
    const p = this.of(token), now = this.clock(), time = this.time
    if (!p) return { pot: null }
    p.heard = now
    const { n, want, over, prizes, why, sending, players } = p, known = now - p.seen < PRIZES.known && !p.odd, back = want === 'off'
    const is = !n ? back ? over ? 'back' : 'off' : over ? 'none' : sending ? 'sent' : 'draft' : over ? n.state === 'result' ? 'over' : back ? 'back' : 'gone' : n.state === 'result' ? phase(n, time) === 'over' ? 'over' : phase(n, time) : back ? 'off' : want === 'result' ? 'ranks' : n.state === 'started' ? 'on' : want
    return { pot: { is, known, why, prizes, sum: prizes.reduce((a, b) => a + b, 0), at: p.at, list: n && n.state !== 'open' ? players.filter(a => n.players.some(b => b.key === a.key)).map(a => a.who) : [], ...n?.state === 'result' && { pays: this.here(n.stopUntil), take: this.here(n.takeUntil), won: n.winners.map(w => ({ who: players.find(a => a.key === w.key)?.who ?? null, place: w.place, sum: w.sum, paid: w.paid, wallet: w.wallet })) } } }
  }
  // What waits for this browser, perhaps for days.
  async mine({ key, ticket }) {
    const wallet = this.wallet(key), now = this.time
    return { wallet: !!wallet, won: [...this.pots.values()].filter(p => p.n?.state === 'result' && !p.over && phase(p.n, now) !== 'over').flatMap(p => p.n.winners.filter(w => w.key === (w.wallet ? wallet : ticket)).map(({ slot, place, sum, paid, wallet }) => ({ night: p.at, slot, place, sum, paid, wallet, pays: this.here(p.n.stopUntil), take: this.here(p.n.takeUntil) }))) }
  }
  // A prize of a ticket: the page signs with the ticket, the referee pays the fee and sends it. One prize of a night for one wallet.
  claimed({ key, night, slot, ticket }) {
    const p = this.pots.get(night), w = p?.n?.winners[slot], to = this.wallet(key), now = this.time
    if (!w || w.wallet || w.key !== ticket || ticket === this.me) return { no: 'nonsense' }
    if (!to) return { no: 'no wallet' }
    if (w.paid) return { no: 'already paid' }
    if (now < p.n.stopUntil + CLOCK) return { no: 'too early' }
    if (now > p.n.takeUntil - EDGE || phase(p.n, now) !== 'pay') return { no: 'too late' }
    if (p.n.winners.some(x => x.key === to) || Object.entries(p.went).some(([s, a]) => +s !== slot && a === to && p.n.winners[s].paid)) return { no: 'one each' }
    // Of two papers for one wallet the second waits until it is certain how the first ended.
    if ([...p.claims].some(([s, c]) => s !== slot && c.to === to)) return { no: 'busy' }
    return { p, to }
  }
  async claims(m, home) {
    const { no, to } = this.claimed(m), { night, slot, ticket: winner } = m; if (no) return { no }
    if (!this.spares(home)) return { no: 'busy' }
    try { const { blockhash } = await this.chain.newest(this.#from || undefined), claim = { winner, night, slot, to }; return { tx: base64(transaction({ payer: this.me, steps: [say.claim(claim)], blockhash })), claim: { ...claim, payer: this.me } } } catch { return { no: 'quiet' } }
  }
  // The referee pays the fee for somebody it does not know, so this is looked at twice: the paper is this one claim and nothing else, signed by who
  // has won; and the night is read again, just now. For each prize there is one on its way, until it is certain how that ended.
  async pays({ key, tx: text }, home) {
    let c = null, t; try { c = readClaim(t = bytes(text)) } catch { /* then it is none */ }
    if (!c || c.payer !== this.me || c.winner === this.me || !signs(c.winner, c.message, c.signatures[1])) return { no: 'nonsense' }
    const asks = () => { const a = this.claimed({ key, night: c.night, slot: c.slot, ticket: c.winner }); return a.no || a.to === c.to ? a : { no: 'other wallet' } }, { no, p } = asks(); if (no) return { no }
    if (p.claims.has(c.slot) || (p.fails[c.slot] ?? 0) > 30) return { no: 'busy' }
    if (!this.spares(home)) return { no: 'busy' }
    const claim = { busy: true, tx: null, until: 0, to: c.to }; p.claims.set(c.slot, claim)
    try {
      await this.looks([p])
      const { no } = p.odd || p.gone || p.over || p.slot < (p.from ?? 0) ? { no: 'quiet' } : asks(), { until } = no ? {} : await this.chain.newest(this.#from || undefined)
      if (no) { p.claims.delete(c.slot); return { no } }
      Object.assign(claim, { tx: this.seals(t), until })
      if (!this.writes()) { p.claims.delete(c.slot); return { no: 'quiet' } }
    } catch { p.claims.delete(c.slot); return { no: 'quiet' } }
    return this.brings(p, c.slot, claim)
  }
  // Nobody can say how it ended? Then it stays the one for this prize, and the same paper goes out again (acts), until it is in or too old.
  async brings(p, slot, claim) {
    claim.busy = true
    try {
      const r = await this.chain.send(claim.tx, claim.until)
      p.next = 0; this.soon()
      if (r.how === 'not known') return { no: 'slow' }
      p.claims.delete(slot)
      if (r.how !== 'done') { p.fails[slot] = (p.fails[slot] ?? 0) + 1; this.log('prize', 'claim', r.how, trouble(r.err) ?? ''); this.writes(); return { no: r.how === 'refused' ? trouble(r.err) ?? 'refused' : 'slow' } }
      p.from = max(p.from ?? 0, r.slot); p.went[slot] = readClaim(claim.tx)?.to; p.n &&= { ...p.n, winners: p.n.winners.map(w => w.slot === slot ? { ...w, paid: true } : w) }; this.writes()
      return { paid: true }
    } finally { claim.busy = false }
  }
  // For the health page. No address and no sum of anybody. `stopped`: pots whose host has stopped a result; `strange`: with one that did not come from here.
  counts() {
    const fresh = this.clock() - this.at < 900, open = [...this.pots.values()].filter(p => !p.over && p.n)
    return { on: true, chain: this.chain.why || 'answers', key: fresh ? !!this.config && this.config.server === this.me : null, balance: fresh ? this.purse >= PRIZES.poor ? 'enough' : 'low' : null, kept: !!this.file && this.kept, open: open.length, stopped: open.filter(p => p.n.stops).length, strange: open.filter(p => p.strange).length, paid: this.config ? Number(this.config.paid) / 1e9 : null, prizes: this.config ? Number(this.config.prizes) : null }
  }
}

// Prizes need two settings, the address of the program and a file with the key of the referee. Without both there are none; if something is wrong
// with them there are none either, and the log says what, but never what is in the file.
// `chain`: makes the line to Solana; nobody needs one without prizes.
export function opens({ program, file, chain, log = () => {}, ...more }) {
  if (!program && !file) return null
  const no = why => { log('trouble', 'no prizes: ' + why); return null }
  if (program !== PROGRAM) return no(program ? 'this page speaks with another program' : 'no address of the program')
  if (!file) return no('no file with a key')
  let text; try { if (statSync(file).mode & 0o007 /* the group may: systemd hands it over like that */) return no('everybody can read the key'); text = readFileSync(file, 'utf8') } catch (e) { return no('the key: ' + (e.code ?? 'trouble')) }
  const key = keyOf(text)
  if (!key) return no('that is no key')
  if (!more.folder) return no('no folder to keep the pots in')
  try { return new Prizes({ key, log, chain: chain(), ...more }) } catch (e) { return no(e.message) }
}
