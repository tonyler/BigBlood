import { base64 } from '../src/game/chain.js'
import { SYSTEM, transaction } from '../src/game/pot.js'
import { BOOK, LEAST, deal, plotAt, readBook, readPlot } from '../src/game/deeds.js'
import { Patience, Solana } from './solana.js'

// What Solana says about the land, for the referee. It only reads and has no key. Whoever answers for the chain is somebody
// else's server: it can be slow, wrong, busy or gone, so nothing of what it says is taken for granted, and when it does not
// answer, or oddly, the referee knows that it does not know. Then no land changes hands, but everybody plays on, and what was
// built stays where it is: the last good picture is kept for that, however old it is.
//
//   registry.last            the last good picture, at once: { at, slot, book, plots: { id: plot } }, or null. For what stands where
//   await registry.look()    { known, ...picture }: from the cache if it is young. `known`: good enough to show what is on offer
//   await registry.fresh()   a picture that was asked for after this call, or null: nobody knows just now
//   await registry.paper(who, ask)    a transaction for `who` to sign, { tx, sum, to, turn, until }, or in one word why not (`deal` in deeds.js);
//                            'not known' is the word for a chain that does not answer
// A plot that was never made on the chain is in no picture.

const KEEP = 15, STUCK = 60                                   // seconds
const LEAP = 10                                               // more blocks than this in a second there never are
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export class Registry {
  #going = null; #next = null; #moved = 0; #at = null; #rest
  constructor({ chain = new Solana(), ids, clock = () => Date.now() / 1000, says = () => {} }) {
    if (!ids.length || ids.length > 99) throw Error('registry: 1 to 99 plots') // so many go into one question, and then they are all of one moment
    Object.assign(this, { chain, ids: [...ids], clock, says, last: null }); this.#rest = new Patience(clock)
  }
  get why() { return this.#rest.why }

  // ---- The picture ----
  async #sees(from, settled) {
    const { slot, all: [book, ...lies] } = await this.chain.accounts([BOOK, ...this.#at], { from, settled }), plots = {}, b = readBook(book)
    if (!b) throw Error(book ? 'odd book' : 'no book')
    // A plot that is not there yet is no plot. One that is there but cannot be read spoils the whole picture: who answers so is not to be trusted with the others.
    this.ids.forEach((id, i) => { if (lies[i] === null) return; const p = readPlot(lies[i], id); if (!p) throw Error('odd plot ' + id); plots[id] = p })
    return { slot, book: b, plots }
  }
  // Land never vanishes, its turn never goes back, and with the same turn nothing about it is different.
  #fits(now) { return !this.last || Object.entries(this.last.plots).every(([id, old]) => { const p = now.plots[id]; return p && (p.turn > old.turn || same(p, old)) }) }
  async #reads() {
    const at = this.clock()
    if (this.#rest.rests) throw Error(this.why || 'rests')
    try {
      this.#at ??= await Promise.all(this.ids.map(id => plotAt(id)))
      const last = this.last, p = await this.#sees(last?.slot)
      if (last && p.slot > last.slot + 1000 + LEAP * Math.max(0, at - last.at)) throw Error('odd slot')
      if (last && p.slot === last.slot && at - this.#moved > STUCK) throw Error('stuck')
      // Once in a blue moon the chain takes back what it had nearly settled. That counts only when it has settled it for good.
      if (!this.#fits(p)) { const sure = await this.#sees(last.slot, true); if (!same(sure.plots, p.plots)) throw Error('goes back') }
      if (!last || p.slot > last.slot) this.#moved = at
      this.last = { at, ...p }
      if (this.why) this.says('the chain answers again')
      this.#rest.fine()
      return this.last
    } catch (e) { this.#rests(e); throw e }
  }
  #rests(e) { if (!this.why) this.says('the chain does not answer: ' + e.message); this.#rest.fails(e) }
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
      const gives = ask.do === 'give', { all: [purse, to] } = await this.chain.accounts(gives ? [who, ask.to] : [who], { from: seen.slot }), wallet = a => !!a && a.owner === SYSTEM && !a.executable && a.data[0] === ''
      if (!purse || purse.lamports < d.sum + (d.sum ? LEAST : 5000)) return 'poor'
      if (!wallet(purse) || gives && (!to || to.owner !== SYSTEM || to.executable)) return 'no wallet'
      const { blockhash, until } = await this.chain.newest(seen.slot)
      return { tx: base64(transaction({ payer: who, steps: [d.step], blockhash })), sum: d.sum, to: d.to, turn: plot.turn, until }
    } catch { return 'not known' }
  }
}
