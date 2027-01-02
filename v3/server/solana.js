import { base58, base64, isAddress } from '../src/game/chain.js'
import { readTransaction } from '../src/game/pot.js'

// The referee's line to Solana: one for everything on the server that wants to know something from there. It has no key and
// signs nothing. Who answers is somebody else's server: it can be slow, wrong, busy or gone. So every answer is looked at, a
// failure is thrown, in a word or two, and after one it is left alone for a while.
//
//   await chain.accounts(at, { from, settled })   { slot, all }: what lies at these addresses, all at the same moment, null where nothing does.
//                            `from`: not as it was before that slot. `settled`: for good, and not only nearly (some ten seconds later)
//   await chain.newest(from)                      { blockhash, until }: goes into a transaction, which has to be in by block `until`
//   await chain.send(tx, until)                   sends what is signed already, again and again, until it is certain how it ended; never throws:
//      { how: 'done', name, slot }                it stands (`name` is the signature, by which anybody can look it up)
//      { how: 'refused', name, err }              the contract or the chain said no; `err` is for `trouble` in deeds.js and pot.js
//      { how: 'old', name }                       it is not in, and never will be: one can begin anew
//      { how: 'not known', name }                 nobody can say. It may be in! Look at the accounts before anything is done again
//   chain.why                                     what went wrong last, '' if nothing did

export const DEVNET = 'https://api.devnet.solana.com'
// The first block of Devnet. Another chain, and above all the one with real money, is never listened to and never sent to.
const GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const WAIT = 8, LONG = 1 << 18, REST = [1, 60]                // seconds, bytes, seconds
const RATE = 5, BURST = 20                                    // questions a second, and at once. Devnet's own server takes 10 and 100
const OUT = 64, AGAIN = 4, LATE = 240                         // transactions on their way, seconds until one is sent again, and until nobody waits any more
export const whole = n => Number.isSafeInteger(n) && n >= 0
// What these mean for a transaction is final; anything else a server says about it is its own trouble, and it is tried again.
const FINAL = new Set([-32002, -32003, -32602])
const LAGS = -32016                                           // it has not got as far as the block that was asked for

// After a failure: how long it is left alone. Longer each time, and for as long as it asks for.
export class Patience {
  #tries = 0; #until = 0; why = ''
  constructor(clock) { this.clock = clock }
  get rests() { return this.clock() < this.#until }
  // Several that fail together are one failure.
  fails(e) { if (this.rests && !(e.rest > REST[1])) return; this.#until = this.clock() + (e.rest > REST[1] ? e.rest : Math.min(REST[1], Math.max(e.rest ?? 0, REST[0] * 2 ** this.#tries++))); this.why = e.message }
  fine() { this.#tries = this.#until = 0; this.why = '' }
}

export class Solana {
  #n = 0; #url; #right = null; #free = 0; #out = new Map(); #runs = false; #rest
  constructor({ rpc = DEVNET, fetch = globalThis.fetch, clock = () => Date.now() / 1000, wait = WAIT, sleep = s => new Promise(r => setTimeout(r, s * 1000)) } = {}) {
    // The address can hold a password of whoever runs the server, so it never stands in a message.
    let url; try { url = new URL(rpc) } catch { throw Error('solana: no address') }
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) throw Error('solana: only https')
    Object.assign(this, { fetch, clock, wait, sleep }); this.#url = url.href; this.#rest = new Patience(clock)
  }
  get why() { return this.#rest.why }

  // ---- Asking ----
  // So many a second for all together: who comes too early waits, and when too many wait the next one hears no.
  async #turn() {
    const now = this.clock(), at = Math.max(this.#free, now - (BURST - 1) / RATE)
    if (at - now > WAIT) throw Error('too many')
    this.#free = at + 1 / RATE
    if (at > now) await this.sleep(at - now)
  }
  async #asks(method, params, most = LONG) {
    await this.#turn()
    const id = ++this.#n, stop = new AbortController()
    let bell; const late = new Promise((_, no) => { bell = setTimeout(() => { no(Error('slow')); stop.abort() }, this.wait * 1000) })
    const answer = async () => {
      const r = await this.fetch(this.#url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }), redirect: 'error', signal: stop.signal })
      if (r.status === 429 || r.status === 503) { const s = Number(r.headers.get('retry-after')); throw Object.assign(Error('busy'), { rest: s > 0 ? Math.min(s, 300) : 5 }) }
      if (r.status !== 200) throw Error('answers ' + r.status)
      const parts = []; let size = 0
      for await (const part of r.body) { if ((size += part.length) > most) throw Error('endless'); parts.push(part) }
      const a = JSON.parse(Buffer.concat(parts).toString())
      if (a?.jsonrpc !== '2.0' || a.id !== id) throw Error('odd')
      if (a.error !== undefined) throw Object.assign(Error(a.error?.code === LAGS ? 'behind' : 'refuses'), { code: a.error?.code, err: a.error?.data?.err })
      if (a.result === undefined || a.result === null) throw Error('odd')
      return a.result
    }
    try { return await Promise.race([answer(), late]) } finally { clearTimeout(bell); stop.abort() }
  }
  // Like all that follows: first it has to be Devnet. All share this line, so it rests only when the server asks for it (429, 503)
  // or is none of Devnet. What else went wrong is the affair of whoever asked.
  async #ask(method, params, reads = x => x, most = LONG) {
    if (this.#rest.rests) throw Error(this.why || 'rests')
    try {
      await (this.#right ??= this.#asks('getGenesisHash', []).then(first => { if (first !== GENESIS) throw Object.assign(Error('wrong chain'), { rest: REST[1] }) }).catch(e => { this.#right = null; throw e }))
      const a = reads(await this.#asks(method, params, most))
      this.#rest.fine()
      return a
    } catch (e) { if (e.rest) this.#rest.fails(e); throw e }
  }

  accounts(at, { from, settled = false } = {}) {
    return this.#ask('getMultipleAccounts', [at, { commitment: settled ? 'finalized' : 'confirmed', encoding: 'base64', ...from && { minContextSlot: from } }], a => {
      const slot = a.context?.slot, all = a.value
      if (!whole(slot) || !Array.isArray(all) || all.length !== at.length) throw Error('odd')
      if (from && slot < from) throw Error('behind')
      if (!all.every(x => x === null || typeof x === 'object' && isAddress(x.owner) && whole(x.lamports) && Array.isArray(x.data))) throw Error('odd')
      return { slot, all }
    })
  }
  // What an account of so many bytes has to hold so that it stays.
  rent(bytes) { return this.#ask('getMinimumBalanceForRentExemption', [bytes], n => { if (!whole(n)) throw Error('odd'); return n }) }
  // 32 bytes out of every account of a kind: `kind`, its first eight bytes in hex, `at`, where they are. Much work for whoever answers, so rarely.
  kin(program, kind, at) {
    const filters = [{ memcmp: { offset: 0, bytes: base58(Uint8Array.from(Buffer.from(kind, 'hex'))) } }]
    return this.#ask('getProgramAccounts', [program, { commitment: 'finalized', encoding: 'base64', filters, dataSlice: { offset: at, length: 32 } }], all => {
      if (!Array.isArray(all) || !all.every(a => Array.isArray(a?.account?.data) && typeof a.account.data[0] === 'string')) throw Error('odd')
      return all.map(a => base58(Uint8Array.from(Buffer.from(a.account.data[0], 'base64')))).filter(isAddress)
    }, LONG * 8)
  }
  newest(from) {
    return this.#ask('getLatestBlockhash', [{ commitment: 'confirmed', ...from && { minContextSlot: from } }], a => {
      const { blockhash, lastValidBlockHeight: until } = a.value ?? {}
      if (!isAddress(blockhash) || !whole(until)) throw Error('odd')
      return { blockhash, until }
    })
  }

  // ---- Sending ----
  // The same transaction can be sent as often as one likes: the chain takes it once. All that are on their way are asked for in
  // one question, by one loop, so that many at once are not many times the work.
  send(tx, until) {
    const t = readTransaction(tx)
    if (!t || !whole(until)) return Promise.resolve({ how: 'refused', name: '', err: 'nonsense' })
    const name = base58(t.signatures[0]), had = this.#out.get(name)
    if (had) return had.ends
    if (this.#out.size >= OUT) return Promise.resolve({ how: 'refused', name, err: 'too many' })
    const one = { name, tx: base64(tx), until, from: this.clock(), sent: -Infinity, no: null }
    one.ends = new Promise(yes => { one.over = how => { this.#out.delete(name); yes({ name, ...how }) } })
    this.#out.set(name, one)
    if (!this.#runs) this.#carries()
    return one.ends
  }
  async #carries() {
    this.#runs = true
    for (let looked = this.clock(); this.#out.size; await this.sleep(1)) {
      const now = this.clock(), all = [...this.#out.values()], again = Math.max(AGAIN, all.length / 2)
      await Promise.all(all.filter(o => now - o.sent >= again).map(o => this.#sends(o, now)))
      await this.#looks(all).catch(() => {}) // then the next time
      // Now and then: what can still come in at all?
      if (this.clock() - looked >= 10) { looked = this.clock(); await this.#sorts([...this.#out.values()]).catch(() => {}) }
      for (const o of this.#out.values()) if (this.clock() - o.from > LATE) o.over({ how: 'not known' })
    }
    this.#runs = false
  }
  async #sends(o, now) {
    o.no = null
    try { await this.#ask('sendTransaction', [o.tx, { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 0 }]); o.sent = now } catch (e) {
      // It was in already, or this server has not heard yet of the block it is made for.
      if (FINAL.has(e.code) && e.err !== 'AlreadyProcessed' && e.err !== 'BlockhashNotFound') o.no = { err: e.err ?? 'refused' }
      if ('code' in e) o.sent = now
    }
  }
  #states(names, more) {
    return this.#ask('getSignatureStatuses', [names, ...more ? [{ searchTransactionHistory: true }] : []], a => {
      const slot = a.context?.slot, all = a.value
      if (!whole(slot) || !Array.isArray(all) || all.length !== names.length || !all.every(x => x === null || typeof x === 'object' && whole(x.slot) && x.err !== undefined)) throw Error('odd')
      return { slot, all }
    })
  }
  #takes(o, s) { if (s && ['confirmed', 'finalized'].includes(s.confirmationStatus)) o.over(s.err === null ? { how: 'done', slot: s.slot } : { how: 'refused', err: s.err, slot: s.slot }); return !!s }
  async #looks(all) {
    const { all: states } = await this.#states(all.map(o => o.name))
    // Refused before it was sent on, and not in from an earlier time either.
    all.forEach((o, i) => { if (!this.#takes(o, states[i]) && o.no) o.over({ how: 'refused', err: o.no.err }) })
  }
  // Too old is only what its time has run out for in blocks that stand for good, when the whole memory of the chain knows nothing of it afterwards.
  async #sorts(all) {
    const { height, slot } = await this.#ask('getEpochInfo', [{ commitment: 'finalized' }], a => { if (!whole(a.blockHeight) || !whole(a.absoluteSlot)) throw Error('odd'); return { height: a.blockHeight, slot: a.absoluteSlot } })
    const gone = all.filter(o => height > o.until); if (!gone.length) return
    const { slot: then, all: states } = await this.#states(gone.map(o => o.name), true)
    if (then >= slot) gone.forEach((o, i) => { if (!this.#takes(o, states[i]) && !states[i]) o.over({ how: 'old' }) })
  }
}
