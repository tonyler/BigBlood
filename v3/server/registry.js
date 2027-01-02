import { base64, isAddress } from '../src/game/chain.js'
import { SYSTEM, transaction } from '../src/game/pot.js'
import { BOOK, LEAST, deal, plotAt, readBook, readPlot } from '../src/game/deeds.js'

// What Solana says about the land, for the referee. It only reads and has no key. Whoever answers for the chain is somebody
// else's server: it can be slow, wrong, busy or gone, so nothing of what it says is taken for granted, and when it does not
// answer, or oddly, the referee knows that it does not know. Then no land changes hands, but everybody plays on, and what was
// built stays where it is: the last good picture is kept for that, however old it is.
//
//   registry.last            the last good picture, at once: { at, slot, book, plots: { id: plot } }, or null. For what stands where
//   await registry.look()    { known, ...picture }: from the cache if it is young. `known`: good enough to show what is on offer
//   await registry.fresh()   a picture that was asked for after this call, or null: nobody knows just now
//   await registry.paper(who, ask)    a transaction for `who` to sign, { tx, sum, to, turn }, or in one word why not (`deal` in deeds.js);
//                            'not known' is the word for a chain that does not answer
// A plot that was never made on the chain is in no picture.

export const DEVNET = 'https://api.devnet.solana.com'
// The first block of Devnet. Another chain, and above all the one with real money, is never listened to.
const GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const KEEP = 15, WAIT = 8, LONG = 1 << 18, REST = [1, 60], STUCK = 60 // seconds, seconds, bytes, seconds, seconds
const LEAP = 10                                               // more blocks than this in a second there never are
const whole = n => Number.isSafeInteger(n) && n >= 0
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export class Registry {
  #n = 0; #right = false; #tries = 0; #until = 0; #going = null; #next = null; #moved = 0; #at = null
  constructor({ rpc = DEVNET, ids, fetch = globalThis.fetch, clock = () => Date.now() / 1000, wait = WAIT, says = () => {} }) {
    const url = new URL(rpc)
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) throw Error('registry: only https')
    if (!ids.length || ids.length > 99) throw Error('registry: 1 to 99 plots') // so many go into one question, and then they are all of one moment
    Object.assign(this, { rpc: url.href, ids: [...ids], fetch, clock, wait, says, last: null, why: '' })
  }

  // ---- Asking ----
  async #asks(method, params) {
    const id = ++this.#n, stop = new AbortController()
    let bell; const late = new Promise((_, no) => { bell = setTimeout(() => { no(Error('slow')); stop.abort() }, this.wait * 1000) })
    const answer = async () => {
      const r = await this.fetch(this.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }), redirect: 'error', signal: stop.signal })
      if (r.status === 429 || r.status === 503) { const s = Number(r.headers.get('retry-after')); throw Object.assign(Error('busy'), { rest: s > 0 ? Math.min(s, 300) : 5 }) }
      if (r.status !== 200) throw Error('answers ' + r.status)
      const parts = []; let size = 0
      for await (const part of r.body) { if ((size += part.length) > LONG) throw Error('endless'); parts.push(part) }
      const a = JSON.parse(Buffer.concat(parts).toString())
      if (a?.jsonrpc !== '2.0' || a.id !== id) throw Error('odd')
      if (a.error !== undefined || a.result === undefined) throw Error('refuses')
      return a.result
    }
    try { return await Promise.race([answer(), late]) } finally { clearTimeout(bell); stop.abort() }
  }
  async #accounts(at, commitment, minContextSlot) {
    const a = await this.#asks('getMultipleAccounts', [at, { commitment, encoding: 'base64', ...minContextSlot && { minContextSlot } }]), slot = a?.context?.slot, all = a?.value
    if (!whole(slot) || !Array.isArray(all) || all.length !== at.length) throw Error('odd')
    if (minContextSlot && slot < minContextSlot) throw Error('behind')
    if (!all.every(x => x === null || typeof x === 'object' && isAddress(x.owner) && whole(x.lamports) && Array.isArray(x.data))) throw Error('odd')
    return { slot, all }
  }

  // ---- The picture ----
  async #sees(commitment, from) {
    const { slot, all: [book, ...lies] } = await this.#accounts([BOOK, ...this.#at], commitment, from), plots = {}, b = readBook(book)
    if (!b) throw Error(book ? 'odd book' : 'no book')
    // A plot that is not there yet is no plot. One that is there but cannot be read spoils the whole picture: who answers so is not to be trusted with the others.
    this.ids.forEach((id, i) => { if (lies[i] === null) return; const p = readPlot(lies[i], id); if (!p) throw Error('odd plot ' + id); plots[id] = p })
    return { slot, book: b, plots }
  }
  // Land never vanishes, its turn never goes back, and with the same turn nothing about it is different.
  #fits(now) { return !this.last || Object.entries(this.last.plots).every(([id, old]) => { const p = now.plots[id]; return p && (p.turn > old.turn || same(p, old)) }) }
  async #reads() {
    const at = this.clock()
    if (at < this.#until) throw Error(this.why || 'rests')
    try {
      this.#at ??= await Promise.all(this.ids.map(id => plotAt(id)))
      if (!this.#right) { if (await this.#asks('getGenesisHash', []) !== GENESIS) throw Object.assign(Error('wrong chain'), { rest: REST[1] }); this.#right = true }
      const last = this.last, p = await this.#sees('confirmed', last?.slot)
      if (last && p.slot > last.slot + 1000 + LEAP * Math.max(0, at - last.at)) throw Error('odd slot')
      if (last && p.slot === last.slot && at - this.#moved > STUCK) throw Error('stuck')
      // Once in a blue moon the chain takes back what it had nearly settled. That counts only when it has settled it for good.
      if (!this.#fits(p)) { const sure = await this.#sees('finalized', last.slot); if (!same(sure.plots, p.plots)) throw Error('goes back') }
      if (!last || p.slot > last.slot) this.#moved = at
      this.last = { at, ...p }
      if (this.why) this.says('the chain answers again')
      this.#tries = this.#until = 0; this.why = ''
      return this.last
    } catch (e) { this.#rests(e); throw e }
  }
  // After a failure it is left alone for a while, longer each time, and for as long as it asks for.
  #rests(e) {
    this.#until = this.clock() + Math.min(REST[1], Math.max(e.rest ?? 0, REST[0] * 2 ** this.#tries++))
    if (e.rest > REST[1]) this.#until = this.clock() + e.rest
    if (!this.why) this.says('the chain does not answer: ' + e.message)
    this.why = e.message
  }
  // One question at a time, however many want to know.
  #read() { return this.#going ??= this.#reads().finally(() => { this.#going = null }) }

  async look() {
    const young = () => !!this.last && this.clock() - this.last.at < KEEP
    if (!young()) try { await this.#read() } catch { /* then it is not known */ }
    return { known: young(), ...this.last ?? { at: 0, slot: 0, book: null, plots: {} } }
  }
  // What is being asked already may have been answered before something changed. So everybody who comes meanwhile waits for the next one, together.
  async fresh() {
    const go = this.#going ? this.#next ??= this.#going.catch(() => {}).then(() => { this.#next = null; return this.#read() }) : this.#read()
    try { return await go } catch { return null }
  }

  async paper(who, ask) {
    const id = ask?.plot
    if (!this.ids.includes(id)) return 'nonsense'
    const seen = await this.fresh()
    if (!seen) return 'not known'
    const plot = seen.plots[id]
    if (!plot) return 'gone'
    const d = deal(ask, who, plot, seen.book, this.#at[this.ids.indexOf(id)], this.clock())
    if (typeof d === 'string') return d
    try {
      // Who pays has enough, and whoever gets land is there: an address has no check digits, and a slip of the finger is another one.
      const gives = ask.do === 'give', { all: [purse, to] } = await this.#accounts(gives ? [who, ask.to] : [who], 'confirmed', seen.slot), wallet = a => !!a && a.owner === SYSTEM && !a.executable && a.data[0] === ''
      if (!purse || purse.lamports < d.sum + (d.sum ? LEAST : 5000)) return 'poor'
      if (!wallet(purse) || gives && (!to || to.owner !== SYSTEM || to.executable)) return 'no wallet'
      const h = await this.#asks('getLatestBlockhash', [{ commitment: 'confirmed', minContextSlot: seen.slot }]), blockhash = h?.value?.blockhash
      if (!isAddress(blockhash)) throw Error('odd')
      return { tx: base64(transaction({ payer: who, steps: [d.step], blockhash })), sum: d.sum, to: d.to, turn: plot.turn }
    } catch (e) { this.#rests(e); return 'not known' }
  }
}
