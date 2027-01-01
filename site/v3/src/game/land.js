import { PLOTS } from '../world/plots.js'
import { isAddress } from './chain.js'
import { CHANGE, beds, builds, changes, clears, fits, puts, total, triangles, MOST } from './works.js'

// The book of land: who owns which plot, what it costs, who rents it and how many tokens everybody has.
// Only the referee keeps one (server/land.js); a page may only ask. No clock and no secrets in here:
// whoever calls says what time it is, in seconds, and who asks.
// The tokens are play money. Who has shown a wallet may pay with test HUAHUA instead (chain.js), from wallet to wallet.
// A plot starts with the game, which sells it and lets it at the price of the list.
export const START = 1000, DAY = 86400, LONGEST = 30, DEAREST = 1000000, KEPT = 500, HELD = 180, WEEK = 7 * DAY, OPEN = 5
export const HOUSE = 'sunvale'                 // the game itself, as an owner
export const plot = id => PLOTS.find(p => p.id === id) ?? null
// Of every piece of land one of four things is true.
export const KINDS = {
  A: 'Open to everybody, never for sale or rent',
  B: 'Offered by the game',
  C: 'Offered by another player',
  D: 'Owned or let, and not on offer'
}
// How many works stand on one plot at most, how many one builder may have, packed away ones too, and how many there are in all.
export const STAND = 6, HAVE = 24, ALL = 3000
const whole = (v, least, most) => Number.isInteger(v) && v >= least && v <= most
const asks = v => v === null || whole(v, 1, DEAREST)

export class Book {
  // `owners`: { id: { name, tokens } }, only those who ever did something here.
  // `plots`: { id: { owner, sale, rent, guest, until } }, only those that are not simply the game's any more.
  // `links`: which browser belongs to which wallet; a wallet's address is its owner's id. `orders`: { code: … }, what
  // somebody is paying for on the network at this moment. `works`: { id: { by, title, plot, at, turn, y, size, data, worth, many, walls, v } },
  // what was built (works.js); `plot` is null while it is packed away.
  constructor({ n = 0, owners = {}, plots = {}, deeds = [], links = {}, orders = {}, works = {} } = {}) { Object.assign(this, { n, owners, plots, deeds, links, orders, works }) }
  tokens(who) { return this.owners[who]?.tokens ?? START }
  // How it stands with a plot at this moment. `sale` and `rent`: what it costs, for good and for a day; null: not on offer.
  at(id, now) {
    const p = plot(id), kept = this.plots[id], s = { owner: HOUSE, sale: p.buy, rent: p.day, guest: null, until: 0, ...kept }
    // The game's own price is always the one on the list, also when that has changed.
    if (s.owner === HOUSE) { s.sale = p.buy; s.rent = p.day }
    if (s.guest && s.until <= now) { s.guest = null; s.until = 0 }
    return s
  }
  // Whose hands it is in, as a letter of KINDS. While a plot is let nobody else can buy or rent it.
  kind(id, now) { const s = this.at(id, now); return s.guest || s.sale === null && s.rent === null ? 'D' : s.owner === HOUSE ? 'B' : 'C' }
  // May `who` build there now? Whoever rents it, or else its owner.
  holds(who, id, now) { const s = this.at(id, now); return (s.guest ?? s.owner) === who }
  // Every plot in one of the lists B, C and D. All land that is no plot is A.
  archive(now) { const lists = { B: [], C: [], D: [] }; for (const { id } of PLOTS) lists[this.kind(id, now)].push(id); return lists }

  // Is somebody else paying for it just now?
  held(id, who, now) { return Object.values(this.orders).some(o => o.plot === id && o.who !== who && o.until > now) }
  // What buying or renting would come to, or in one word why it cannot be.
  // `price` is what the page showed: nobody pays more than they saw.
  deal(who, ask, now) {
    const p = plot(ask?.plot)
    if (!p || who === HOUSE) return 'nonsense'
    const s = this.at(p.id, now), longer = s.guest === who, { days } = ask, rents = ask.do === 'rent', price = rents ? s.rent : s.sale
    if (!rents && ask.do !== 'buy' || rents && !whole(days, 1, LONGEST)) return 'nonsense'
    if (s.owner === who) return 'yours'
    if (s.guest && !(rents && longer)) return 'let'
    if (price === null) return 'gone'
    if (price !== ask.price) return 'changed'
    if (this.held(p.id, who, now)) return 'held'
    if (!rents) return { sum: price, to: s.owner, after: { owner: who, sale: null, rent: null, guest: null, until: 0 } }
    const until = (longer ? s.until : now) + days * DAY
    return until > now + LONGEST * DAY + 60 ? 'long' : { sum: price * days, to: s.owner, after: { ...s, guest: who, until } }
  }
  // Does what `who` asks for with play tokens, or says in one word why not. Then nothing at all has changed.
  does(who, name, ask, now) {
    if (ask?.do === 'offer') {
      // New prices do not touch whoever rents it already.
      const p = plot(ask.plot), s = p && this.at(p.id, now)
      if (!p || who === HOUSE) return 'nonsense'
      if (s.owner !== who) return 'not yours'
      if (!asks(ask.sale) || !asks(ask.rent)) return 'nonsense'
      if (this.held(p.id, who, now)) return 'held'
      this.knows(who, name)
      this.plots[p.id] = { ...s, sale: ask.sale, rent: ask.rent }
      this.notes(now, who, 'offer', p.id, ask.sale, null, ask.rent)
      return null
    }
    const d = this.deal(who, ask, now)
    if (typeof d === 'string') return d
    if (this.tokens(who) < d.sum) return 'poor'
    this.pays(who, name, d.to, d.sum)
    this.plots[ask.plot] = d.after
    this.notes(now, who, ask.do, ask.plot, d.sum, d.to, ...ask.do === 'rent' ? [ask.days] : [])
    return null
  }

  // ---- With a wallet ----
  // From now on this browser is the wallet's. What it had goes along; the tokens of the beginning count only once. A browser
  // that has spent more of them than the wallet still has does not go along, or what it bought would have cost nothing.
  // What stays behind is an empty purse, so that signing out and in again is no new beginning.
  joins(id, wallet, name) {
    const had = this.owners[id], w = this.owners[wallet], tokens = had && had.tokens + (w ? w.tokens : START) - (had.been ? 0 : START)
    if (tokens < 0) return 'spent'
    if (had) { if (w) w.tokens = tokens; else this.owners[wallet] = { name, tokens } }
    this.owners[id] = { name, tokens: 0, been: 1 }
    for (const w of Object.values(this.works)) if (w.by === id) w.by = wallet
    for (const s of Object.values(this.plots)) { if (s.owner === id) s.owner = wallet; if (s.guest === id) s.guest = wallet; if (s.guest === s.owner) { s.guest = null; s.until = 0 } }
    this.links[id] = wallet; this.knows(wallet, name); this.n++
    return null
  }
  leaves(id) { delete this.links[id]; this.n++ }
  // Keeps a plot for whoever is about to pay for it on the network. `code`: a word nobody can guess, it goes into the payment.
  // `you`: the browser that asks. It keeps one plot at a time, with whatever wallet.
  order(who, name, ask, now, code, you) {
    if (!isAddress(who)) return 'no wallet'
    const d = this.deal(who, ask, now)
    if (typeof d === 'string') return d
    if (d.to !== HOUSE && !isAddress(d.to)) return 'tokens only'
    for (const [c, o] of Object.entries(this.orders)) { if (o.who === who || you && o.you === you) o.until = Math.min(o.until, now); if (o.until < now - WEEK) delete this.orders[c] }
    // Who asks again and again keeps the last few, for a payment that is still on its way.
    for (const [c] of Object.entries(this.orders).filter(([, o]) => o.who === who).slice(0, 1 - OPEN)) delete this.orders[c]
    this.knows(who, name)
    this.orders[code] = { who, do: ask.do, plot: ask.plot, price: ask.price, days: ask.days ?? null, sum: d.sum, to: d.to, until: now + HELD, ...you && { you } }
    this.n++
    return null
  }
  // The payment is there. When it came too late and the plot is gone, it counts as play tokens: nothing is lost. Another
  // player who has the coins gives the tokens for them, as far as they go, so that two friends cannot make any out of nothing.
  paid(code, tx, now) {
    const o = this.orders[code]
    if (!o) return 'nonsense'
    delete this.orders[code]
    const d = this.deal(o.who, o, now), late = typeof d === 'string'
    if (late) { const from = this.owners[o.to], back = from ? Math.min(from.tokens, o.sum) : o.sum; if (from) from.tokens -= back; this.owners[o.who].tokens += back } else this.plots[o.plot] = d.after
    this.notes(now, o.who, late ? 'late' : o.do, o.plot, o.sum, o.to, o.days, tx)
    return late ? 'late' : null
  }
  // ---- What stands on it ----
  on(id) { return Object.entries(this.works).filter(([, w]) => w.plot === id) }
  owned(who) { return Object.entries(this.works).filter(([, w]) => w.by === who) }
  // Packs away what stands on land that is not its builder's any more: a rent has ended, or the land was sold. Nothing is
  // thrown away, it waits for whoever built it. Answers which plots look different now.
  tidies(now) {
    const seen = new Set()
    for (const w of Object.values(this.works)) if (w.plot) { const s = this.at(w.plot, now); if (w.by !== s.owner && w.by !== s.guest) { seen.add(w.plot); w.plot = null; w.v = ++this.n } }
    return seen
  }
  // Builds something, changes or moves what is there, or puts up what was packed away. `made`: what the list of its pieces comes to,
  // { data, parts, triangles, solids }, and `old` the parts it had; both null when its pieces stay as they are.
  // `ask`: { plot, work, title, at, turn, size, price }. In one word why not, or null.
  build(who, name, ask, made, old, now) {
    const p = plot(ask?.plot), had = ask?.work === undefined ? null : Object.hasOwn(this.works, ask.work) ? this.works[ask.work] : undefined
    if (!p || who === HOUSE || had === undefined || !had && !made) return 'nonsense'
    if (!this.holds(who, p.id, now) || had && (had.by !== who || had.plot && had.plot !== p.id)) return 'not yours'
    const size = made || !had ? ask.size : had.size, place = { at: ask.at, turn: ask.turn, size }
    if (!fits(p, place)) return 'no room'
    const others = this.on(p.id).filter(([id]) => id !== ask.work), many = made?.triangles ?? had.many, walls = made?.solids ?? had.walls
    if (others.length >= STAND) return 'full'
    if (!had && (this.owned(who).length >= HAVE || Object.keys(this.works).length >= ALL)) return 'many'
    if (others.reduce((s, [, w]) => s + w.many, many) > triangles(p.at) || others.reduce((s, [, w]) => s + w.walls, walls) > MOST.solids * 2) return 'too much'
    const sum = !had ? builds(made.parts) : !had.plot ? made ? builds(made.parts) : puts(had.worth) : made ? changes(old, made.parts) : CHANGE
    if (sum !== ask.price) return 'changed'
    if (this.tokens(who) < sum) return 'poor'
    this.pays(who, name, HOUSE, sum)
    const id = ask.work ?? 'w' + (this.n + 1)
    this.works[id] = { by: who, title: ask.title || had?.title || 'Something new', plot: p.id, at: [...ask.at], turn: ask.turn, y: beds(p, place)[0], size: [...size], data: made?.data ?? had.data, worth: made ? total(made.parts) : had.worth, many, walls, v: this.n + 1 }
    this.notes(now, who, had ? 'change' : 'build', p.id, sum, HOUSE, id)
    return null
  }
  // Into the store, for nothing; or gone for good, which costs something.
  clear(who, name, { do: does, work, price }, now) {
    const w = typeof work === 'string' && Object.hasOwn(this.works, work) ? this.works[work] : null
    if (!w || who === HOUSE) return 'nonsense'
    // While the land is let everything on it stays as it was when it was rented.
    if (w.by !== who || w.plot && !this.holds(who, w.plot, now)) return 'not yours'
    const at = w.plot
    if (does === 'pack') { if (!at) return 'nonsense'; w.plot = null; w.v = this.n + 1; this.notes(now, who, 'pack', at, 0, null, work); return null }
    const sum = clears(w.worth)
    if (sum !== price) return 'changed'
    if (this.tokens(who) < sum) return 'poor'
    this.pays(who, name, HOUSE, sum); delete this.works[work]
    this.notes(now, who, 'clear', at, sum, HOUSE, work)
    return null
  }
  // For the pages: which plots have something on them, and a word that changes when that does.
  built() { const all = {}; for (const [id, w] of Object.entries(this.works)) if (w.plot) all[w.plot] = (all[w.plot] ? all[w.plot] + ' ' : '') + id + '.' + w.v; return all }
  // Everything that stands on a plot, with its pieces.
  standing(id, who) { return this.on(id).map(([work, { at, turn, y, size, data, many, walls, v, by, title, worth }]) => ({ work, at, turn, y, size, data, many, walls, v, ...by === who && { mine: 1, title, worth } })) }

  knows(who, name) { const o = this.owners[who] ??= { name, tokens: START }; o.name = name; return o }
  // What the game earns is gone: it needs no tokens.
  pays(who, name, to, sum) { this.knows(who, name).tokens -= sum; if (to !== HOUSE) this.owners[to].tokens += sum }
  notes(...deed) { this.n++; this.deeds.push(deed); if (this.deeds.length > KEPT) this.deeds.splice(0, this.deeds.length - KEPT) }

  // What one player may see: names, never who is behind them.
  shows(who, now) {
    const name = id => id === HOUSE ? null : this.owners[id]?.name ?? ''
    return {
      tokens: this.tokens(who), now, wallet: isAddress(who) ? who : null,
      works: this.owned(who).map(([work, { title, plot, at, turn, size, worth, many }]) => ({ work, title, plot, at, turn, size, worth, many })),
      plots: Object.fromEntries([...new Set([...Object.keys(this.plots), ...Object.values(this.orders).map(o => o.plot)])].map(id => {
        const s = this.at(id, now)
        return [id, { kind: this.kind(id, now), sale: s.sale, rent: s.rent, owner: name(s.owner), ...s.owner === who ? { mine: 1 } : (s.owner === HOUSE || isAddress(s.owner)) && { coins: 1 }, ...this.held(id, who, now) && { held: 1 }, ...s.guest && { guest: name(s.guest), until: s.until, ...s.guest === who && { here: 1 } } }]
      }))
    }
  }
  // A book from a file, or null when it is none. A plot that is on no list any more is left out.
  static from(data) {
    const { n, owners, plots, deeds, links = {}, orders = {}, works = {} } = data ?? {}, thing = v => v !== null && typeof v === 'object' && !Array.isArray(v)
    if (!whole(n, 0, 1e15) || !thing(owners) || !thing(plots) || !Array.isArray(deeds) || !thing(links) || !thing(orders) || !thing(works)) return null
    if (!Object.values(owners).every(o => thing(o) && typeof o.name === 'string' && whole(o.tokens, 0, 1e12))) return null
    const known = id => id === HOUSE || Object.hasOwn(owners, id)
    if (!Object.values(plots).every(s => thing(s) && known(s.owner) && asks(s.sale) && asks(s.rent) && (s.guest === null || known(s.guest)) && Number.isFinite(s.until))) return null
    if (!Object.values(links).every(isAddress) || !Object.values(orders).every(o => thing(o) && Object.hasOwn(owners, o.who) && known(o.to) && whole(o.sum, 1, 1e12) && Number.isFinite(o.until))) return null
    if (!Object.values(works).every(w => thing(w) && Object.hasOwn(owners, w.by) && typeof w.data === 'string' && Array.isArray(w.at) && Array.isArray(w.size) && [w.y, w.worth, w.many, w.walls, w.v].every(Number.isFinite))) return null
    // What stands on land that is on no list any more is packed away.
    for (const w of Object.values(works)) if (w.plot && !plot(w.plot)) w.plot = null
    return new Book({ n, links, orders, works, owners, plots: Object.fromEntries(Object.entries(plots).filter(([id]) => plot(id))), deeds })
  }
}
