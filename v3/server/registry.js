import { base64, bytes } from '../src/game/chain.js'
import { SYSTEM, transaction } from '../src/game/pot.js'
import { BOOK, LEAST, deal, plotAt, readBook, readPlot, readWork, workAt } from '../src/game/deeds.js'
import { Patience, Solana } from './solana.js'

// What Solana says about the land, for the referee. It only reads and has no key. Whoever answers for the chain is somebody
// else's server: it can be slow, wrong, busy or gone, so nothing of what it says is taken for granted, and when it does not
// answer, or oddly, the referee knows that it does not know. Then no land changes hands, but everybody plays on, and what was
// built stays where it is: the last good picture is kept for that, however old it is.
//
// A picture is { at, slot, now, book, plots: { id: plot }, odd: [id] }. `at` is the time here when it was asked for, and
// `now` the time of the chain itself: by that clock a rent ends, and it can be minutes off ours. `odd` are plots that cannot be
// read: they stand there as they were, or not at all, and nothing is done with them.
//
//   registry.last            the last good picture, nearly settled, at once; or null. For what stands where
//   registry.sure            the last one that is settled for good. Only that is worth writing down; and one that was written
//                            down can be put here before the first question, so that nothing older than that is believed
//   await registry.look()    { known, ...picture }: from the cache if it is young. `known`: good enough to show what is on offer
//   await registry.fresh()   a picture that was asked for after this call, or null: nobody knows just now
//   await registry.settles() renews `sure`; now and then is enough
//   await registry.paper(who, ask)    a transaction for `who` to sign, { tx, sum, to, turn, until }, or in one word why not (`deal` in deeds.js);
//                            'not known' is the word for a chain that does not answer
//   await registry.receipts([{ by, print }])    the receipts of paid buildings, each as `readWork` has it, or null where there is none.
//                            Throws when nobody knows just now
// A plot that was never made on the chain is in no picture.

const KEEP = 15, STUCK = 60                                   // seconds
const LEAP = 10, NEXT = 300                                   // more blocks than this in a second there never are; and so many more at once, as what is settled is some behind
const AHEAD = 300                                             // seconds the clock of the chain may be before ours. Behind it can be longer
const OPENS = 890880                                          // less than this no wallet can have on the chain and go on
const CLOCK = 'SysvarC1ock11111111111111111111111111111111', KEEPER = 'Sysvar1111111111111111111111111111111111111'
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const ours = a => a.owner === SYSTEM && !a.executable && a.data[0] === ''        // a wallet, or just some money at an address
const time = a => { const d = a?.owner === KEEPER && a.data[1] === 'base64' ? bytes(a.data[0]) : null; if (d?.length !== 40) throw Error('no clock'); return Number(new DataView(d.buffer).getBigInt64(32, true)) }
// A plot that cannot be read now is lent by an older picture.
const lent = (p, was) => { for (const id of p.odd) if (was?.plots[id]) p.plots[id] ??= was.plots[id]; return p }
// Land never vanishes, its turn never goes back, and with the same turn nothing about it is different.
const follows = (now, was) => Object.entries(was.plots).every(([id, old]) => { const p = now.plots[id]; return p && (p.turn > old.turn || same(p, old)) })

export class Registry {
  #going = null; #next = null; #moved = 0; #at = null; #rest; #told = false
  constructor({ chain = new Solana(), ids, clock = () => Date.now() / 1000, says = () => {} }) {
    if (!ids.length || ids.length > 98) throw Error('registry: 1 to 98 plots') // so many go into one question, and then they are all of one moment
    Object.assign(this, { chain, ids: [...ids], clock, says, last: null, sure: null }); this.#rest = new Patience(clock)
  }
  get why() { return this.#rest.why }

  // ---- The picture ----
  async #sees({ from, settled } = {}) {
    this.#at ??= await Promise.all(this.ids.map(id => plotAt(id)))
    const at = this.clock(), { slot, all: [clock, book, ...lies] } = await this.chain.accounts([CLOCK, BOOK, ...this.#at], { from, settled }), now = time(clock), b = readBook(book), plots = {}, odd = []
    if (!b) throw Error(book ? 'odd book' : 'no book')
    if (!(now > 0 && now < at + AHEAD)) throw Error('odd clock')
    this.ids.forEach((id, i) => {
      // Not made yet, also when somebody has sent money there: the address of every plot is known before.
      if (lies[i] === null || ours(lies[i])) return
      const p = readPlot(lies[i], id)
      if (p) plots[id] = p; else odd.push(id)
    })
    return { at, slot, now, book: b, plots, odd }
  }
  // What is settled for good can only go on. Time is what tells: a server that lags shows an old time too, and then the newer picture
  // is kept and we wait. But if time has gone on and the number of the block has not, it was never as high as somebody once said.
  async settles() {
    const was = this.sure, p = lent(await this.#sees({ settled: true }), was)
    if (was && (p.now < was.now || p.slot < was.slot && p.now < was.now + STUCK)) throw Error('behind')
    if (was && !follows(p, was)) throw Error('goes back')
    return this.sure = p
  }
  async #reads() {
    const at = this.clock(), last = this.last
    if (this.#rest.rests) throw Error(this.why || 'rests')
    try {
      // The first picture is a settled one, and from there on nothing can jump.
      let p = null
      if (last) try { p = lent(await this.#sees({ from: last.slot }), last) } catch (e) { if (e.message !== 'behind' || at - last.at < STUCK) throw e }
      if (!p) { p = await this.settles(); if (last && p.now < last.now) throw Error('behind') }
      else {
        if (p.slot > last.slot + NEXT + LEAP * Math.max(0, at - last.at)) throw Error('odd slot')
        if (p.slot === last.slot && at - this.#moved > STUCK) throw Error('stuck')
        // Once in a blue moon the chain takes back what it had nearly settled. Then only what is settled for good counts, all of it.
        if (!follows(p, last)) p = await this.settles()
      }
      if (p.slot !== last?.slot) this.#moved = at
      this.last = lent({ ...p, plots: { ...p.plots }, at }, last)
      if (this.#told) { this.#told = false; this.says('the chain answers again') }
      this.#rest.fine()
      return this.last
    } catch (e) {
      // Behind is only the one of many machines that was asked; the next one may know.
      if (e.message !== 'behind') { if (!this.#told) { this.#told = true; this.says('the chain does not answer: ' + e.message) } this.#rest.fails(e) }
      throw e
    }
  }
  // One question at a time, however many want to know.
  #read() { return this.#going ??= this.#reads().finally(() => { this.#going = null }) }

  async look() {
    const young = () => !!this.last && this.clock() - this.last.at < KEEP
    if (!young()) try { await this.#read() } catch { /* then it is not known */ }
    return { known: young(), ...this.last ?? { at: 0, slot: 0, now: 0, book: null, plots: {}, odd: [] } }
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
    if (!seen || seen.odd.includes(id)) return 'not known'
    const plot = seen.plots[id]
    if (!plot) return 'gone'
    const builds = ask.do === 'build', d = deal(builds ? { ...ask, work: await workAt(who, ask.print) } : ask, who, plot, seen.book, this.#at[this.ids.indexOf(id)], seen.now)
    if (typeof d === 'string') return d
    try {
      // Who pays has enough, also for the fee, for what has to stay in a wallet, and for the room a receipt takes; and whoever gets land is there: an address has
      // no check digits, and a slip of the finger is another one.
      const gives = ask.do === 'give', { all: [purse, to] } = await this.chain.accounts(gives ? [who, ask.to] : [who])
      if (!purse || purse.lamports < d.sum + (builds ? 2 : 1) * LEAST) return 'poor'
      if (!ours(purse) || gives && (!to || to.owner !== SYSTEM || to.executable || to.lamports < OPENS)) return 'no wallet'
      // Any block of the last minute will do, so nobody has to be as far as the picture.
      const { blockhash, until } = await this.chain.newest()
      return { tx: base64(transaction({ payer: who, steps: [d.step], blockhash })), sum: d.sum, to: d.to, turn: plot.turn, until }
    } catch { return 'not known' }
  }
  // Asked of somebody who knows at least as much as the newest picture, so that no receipt is missed that was there before it.
  async receipts(list) {
    const seen = await this.fresh(); if (!seen) throw Error('not known')
    return (await this.chain.accounts(await Promise.all(list.map(({ by, print }) => workAt(by, print))), { from: seen.slot })).all.map(readWork)
  }
}
