import { SPECIAL } from '../src/character/looks.js'
import { base64, bytes, isAddress } from '../src/game/chain.js'
import { SYSTEM, readTransaction, toSign, transaction } from '../src/game/pot.js'
import { LEAST, OWNED, SHOP, deal, left, ownedAt, pieceAt, readOwned, readPiece, readShop, readWare, trouble } from '../src/game/wares.js'
import { agreed } from './chain.js'
import { Patience } from './solana.js'

// The special clothes of Fur & Thread as they are on Solana (contracts/style), for the whole server: what they cost, how many
// are left and who has which. It is at the door, beside the land office, which hands on what pages ask. It has no key and no
// money: it reads, writes papers for wallets to sign, and sends on what comes back signed. Only made while the switch in
// src/game/shelf.js is on.
//
// Solana may be silent for a while. Then nothing is sold, and whoever was seen with a piece keeps it on until it answers again.
const KEEP = 15, WEARS = 60, AGAIN = 5                        // seconds: so old may be what the shop shows, and what a wallet has; and after no answer
const IDS = Object.keys(SPECIAL), TOGETHER = Math.floor(96 / IDS.length), MOST = 20000 // pieces; wallets in one question; wallets remembered
const LIFE = 300, EACH = 5, HOME = 10, ALL = 40               // how long a paper and the end of a purchase are remembered; papers in a minute for one wallet, from one address, and in all
const PIECE = 43, SHELF = 128, DEAR = 6960                    // bytes of a piece and of every account beside that, and the most lamports of deposit for a byte
const OPENS = 890880                                          // less than this no wallet can have on the chain and go on
const SAYS = new Set(['gone', 'sold out', 'changed', 'yours', 'paused', 'poor', 'have'])
// Nothing was ever made there; anybody can send money to any address, and that makes no piece of it.
const none = a => a === null || a.owner === SYSTEM && a.data[0] === ''
const purse = a => a?.owner === SYSTEM && !a.executable && a.data[0] === ''
const reads = (a, read, what) => { if (none(a)) return null; const it = read(a); if (!it) throw Error('odd ' + what); return it }

export class Tailor {
  #rest; #going = null; #wait = null; #told = false
  // `chain`: solana.js. `last`: the shop as it was seen last, { at, slot, shop, pieces }, or null.
  constructor({ chain, clock = () => Date.now() / 1000, log = () => {} }) {
    Object.assign(this, { chain, clock, log, last: null, has: new Map(), papers: new Map(), going: new Map(), asked: [] }); this.#rest = new Patience(clock)
  }
  // What a page asks, by way of the land office. `wallet`: the one it has shown, or null. Every answer says what this wallet has,
  // so that the referee of its valley hears it too.
  async hears(wallet, m, home) {
    const { what } = m
    let more = {}
    if (what === 'paper') more = wallet ? await this.paper(wallet, m.ask, home) : { no: 'no wallet' }
    else if (what === 'post') { const no = wallet ? this.post(wallet, m.tx) : 'no wallet'; more = no ? { no } : { sent: 1 } }
    else if (what === 'shelf') more = { shelf: await this.shelf() }
    else if (what !== 'owns') return { no: 'nonsense' }
    const g = this.going.get(wallet), mine = wallet ? await this.owns(wallet) : { known: true, owns: {} }
    return { ...more, wallet, ...mine, ...g && { deed: { do: g.do, id: g.id, how: g.how } } }
  }

  // ---- What is known ----
  // One that failed is left alone for a moment: here, and not on the line that all share.
  async #asks(at, how) {
    if (this.#rest.rests) throw Error('rests')
    try {
      const a = await this.chain.accounts(at, how)
      this.#rest.fine(); if (this.#told) { this.#told = false; this.log('style', 'the chain answers again') }
      return a
    } catch (e) { this.#rest.fails(e); if (!this.#told) { this.#told = true; this.log('style', 'the chain does not answer: ' + e.message) } throw e }
  }
  // Everybody in the shop at the same moment is one question.
  #looks() {
    return this.#going ??= (async () => {
      const at = this.clock(), { slot, all: [shop, ...lies] } = await this.#asks([SHOP, ...await Promise.all(IDS.map(id => pieceAt(id)))], { from: this.last?.slot })
      const pieces = {}, s = reads(shop, readShop, 'shop')
      IDS.forEach((id, i) => { const p = reads(lies[i], a => readPiece(a, id), 'piece ' + id); if (p) pieces[id] = p })
      if (!s) throw Error('no shop')
      this.last = { at, slot, shop: s, pieces }
    })().finally(() => { this.#going = null })
  }
  // For a page: the pieces that are or were on sale. `left` is null for one without a number.
  async shelf() {
    const young = () => !!this.last && this.clock() - this.last.at < KEEP
    if (!young()) await this.#looks().catch(() => {}) // then it is not known
    const { shop, pieces } = this.last ?? { pieces: {} }
    return { known: young(), ...shop?.paused && { paused: 1 }, pieces: Object.fromEntries(Object.entries(pieces).map(([id, p]) => [id, { price: p.price, sale: p.sale, most: left(p) === Infinity ? null : p.most, left: left(p) === Infinity ? null : left(p) }])) }
  }
  // { known, owns: { piece: its number } }. Who asks within the same moment goes into one question together.
  async owns(wallet) {
    const old = this.has.get(wallet), now = this.clock()
    if (old && now - old.at < WEARS) return { known: true, owns: old.owns }
    if (!(old && now - old.tried < AGAIN)) await this.#sees(wallet)
    const is = this.has.get(wallet)
    return { known: !!is && this.clock() - is.at < WEARS, owns: is?.owns ?? {} }
  }
  #sees(wallet) {
    this.#wait ??= { all: new Map(), starts: new Promise(r => setImmediate(r)) }
    const w = this.#wait
    if (!w.all.has(wallet)) {
      const nth = Math.floor(w.all.size / TOGETHER)
      w.all.set(wallet, nth)
    }
    w.ends ??= w.starts.then(async () => {
      this.#wait = null
      const all = [...w.all.keys()]
      for (let i = 0; i < all.length; i += TOGETHER) await this.#reads(all.slice(i, i + TOGETHER))
    })
    return w.ends
  }
  // `from`: not as it was before this block. Never throws: what is not known stays as it was.
  async #reads(wallets, from) {
    const at = this.clock()
    try {
      const { slot, all } = await this.#asks((await Promise.all(wallets.map(w => Promise.all(IDS.map(id => ownedAt(id, w)))))).flat(), { from })
      wallets.forEach((w, n) => {
        // What another machine of theirs still believes is no news.
        if (this.has.get(w)?.slot > slot) return
        const owns = {}
        IDS.forEach((id, i) => { const o = reads(all[n * IDS.length + i], a => readOwned(a, id, w), 'owner of ' + id); if (o) owns[id] = o.serial })
        this.#keeps(w, { at, tried: at, slot, owns })
      })
      return true
    } catch {
      for (const w of wallets) this.#keeps(w, { at: -Infinity, slot: 0, owns: {}, ...this.has.get(w), tried: at })
      return false
    }
  }
  #keeps(w, is) { this.has.delete(w); this.has.set(w, is); if (this.has.size > MOST) this.has.delete(this.has.keys().next().value) }

  // ---- A purchase, or a gift ----
  // `ask`: as `deal` in wares.js has it. Answers { paper: { tx, sum } } or in one word why not.
  async paper(who, ask, home) {
    const now = this.clock()
    for (const [k, p] of this.papers) if (now - p.at > LIFE) this.papers.delete(k)
    for (const [k, g] of this.going) if (g.how !== 'writing' && now - g.at > LIFE) this.going.delete(k)
    if (this.going.get(who)?.how === 'writing') return { no: 'writing' }
    if (!ask || typeof ask !== 'object' || !IDS.includes(ask.id) || !['buy', 'give'].includes(ask.do) || ask.do === 'give' && (!isAddress(ask.to) || ask.to === who || ask.to === SYSTEM)) return { no: 'nonsense' }
    this.asked = this.asked.filter(a => now - a.at < 60)
    const of = (key, v) => this.asked.filter(a => a[key] === v).length
    if (this.asked.length >= ALL || of('who', who) >= EACH || home && of('home', home) >= HOME) return { no: 'slowly' }
    this.asked.push({ who, home, at: now })
    try {
      // All of one moment: the shop, the piece, whether one has it already, and the money.
      const { id, to } = ask, gives = ask.do === 'give', at = { piece: await pieceAt(id), owned: await ownedAt(id, who), theirs: gives ? await ownedAt(id, to) : null }
      const { all: [s, lies, mine, own, hers, friend] } = await this.chain.accounts([SHOP, at.piece, at.owned, who, ...gives ? [at.theirs, to] : []], { from: this.last?.slot })
      const shop = reads(s, readShop, 'shop'), p = reads(lies, a => readPiece(a, id), 'piece')
      if (!shop) return { no: 'gone' }
      const d = deal(ask, who, { shop, p, mine: reads(mine, a => readOwned(a, id, who), 'owner'), has: gives ? reads(hers, a => readOwned(a, id, to), 'owner') : null }, at)
      if (typeof d === 'string') return { no: d }
      // The deposit for the new account comes on top, by the price of a byte at which the piece itself lies there.
      const deposit = Math.ceil(Math.min(DEAR, lies.lamports / (SHELF + PIECE)) * (SHELF + OWNED))
      if (!own || own.lamports < d.sum + deposit + LEAST) return { no: 'poor' }
      if (!purse(own)) return { no: 'no wallet' }
      if (gives && (!purse(friend) || friend.lamports < OPENS)) return { no: 'nobody' }
      const { blockhash, until } = await this.chain.newest(), tx = transaction({ payer: who, steps: [d.step], blockhash })
      this.papers.set(who, { do: ask.do, id, to, says: JSON.stringify(readWare(tx)), until, at: now })
      return { paper: { tx: base64(tx), sum: d.sum, deposit } }
    } catch { return { no: 'not known' } }
  }
  // The same paper, signed. It counts once, whatever becomes of it. Answers in one word why it is not sent, or null: then it is on its way.
  post(who, text) {
    const p = this.papers.get(who); this.papers.delete(who)
    if (!p) return 'late'
    let tx = null
    try { tx = typeof text === 'string' && text.length < 1700 ? bytes(text) : null } catch { /* no letters of ours */ }
    const ware = tx && readWare(tx)
    if (!ware || JSON.stringify(ware) !== p.says) return 'wallet changed'
    if (!agreed(who, toSign(tx), readTransaction(tx).signatures[0])) return 'not signed'
    const one = { do: p.do, id: p.id, how: 'writing', at: this.clock() }
    this.going.set(who, one)
    this.carries(one, who, p, tx).catch(e => { one.how = 'not sure'; this.log('trouble', 'a special piece: ' + e.message) })
    return null
  }
  async carries(one, who, p, tx) {
    const end = await this.chain.send(tx, p.until)
    // First it is seen on the chain itself, and then it is said that it is done. Whoever was given something finds it at the next look.
    for (let i = 0; i < 8 && end.how !== 'old' && !await this.#reads([who], end.slot); i++) await this.chain.sleep(2)
    if (p.to) this.has.delete(p.to)
    if (this.last) this.last.at = -Infinity
    const word = end.how === 'refused' ? trouble(end.err) ?? (/Fund|AccountNotFound/.test(JSON.stringify(end.err)) ? 'poor' : '') : ''
    one.at = this.clock()
    one.how = end.how === 'done' ? 'done' : end.how === 'old' ? 'late' : end.how === 'not known' ? 'not sure' : p.do === 'give' && word === 'have' ? 'has one' : p.do === 'give' && word === 'no wallet' ? 'nobody' : SAYS.has(word) ? word : 'said no'
    this.log('style', `${one.do} ${one.id}: ${one.how}`)
  }
  health() { return { known: !!this.last && this.clock() - this.last.at < WEARS, pieces: Object.keys(this.last?.pieces ?? {}).length, wallets: this.has.size, writing: [...this.going.values()].filter(g => g.how === 'writing').length } }
}
