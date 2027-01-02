import { PLOTS } from '../world/plots.js'
import { isAddress } from './chain.js'
import { beds, builds, changes, fits, triangles, MOST } from './works.js'

// The book of land: who was here with land before Solana kept it, which browser has shown which wallet, and what stands on the
// plots. Only the referee keeps one (server/land.js); a page may only ask. No clock and no secrets in here: whoever calls says
// what time it is, in seconds, and who asks.
// Whose a plot is and what it costs stands on Solana (server/deeds.js), and everything there is to pay is paid there, from wallet
// to wallet. This book knows no money: it is only told that something has been paid.
export const DAY = 86400, LONGEST = 30, KEPT = 500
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
const thing = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : null

export class Book {
  // `owners`: { id: { name } }, only those who ever did something here.
  // `plots`: { id: { owner, guest, until } }, only land that somebody had before there was a contract.
  // `links`: which browser belongs to which wallet; a wallet's address is its owner's id.
  // `works`: { id: { by, title, plot, at, turn, y, size, data, many, walls, v, print, once } }, what was built (works.js); `plot` is null
  // while it is packed away, `print` and `once` are those of its receipt on Solana (deeds.js).
  // `orders`: { print: { ...work, work, sum, time } }, signed by their wallets and not yet seen on Solana. `work`: what is changed.
  constructor({ n = 0, owners = {}, plots = {}, deeds = [], links = {}, works = {}, orders = {} } = {}) { Object.assign(this, { n, owners, plots, deeds, links, works, orders }) }
  // How it stands with a plot at this moment. `sale` and `rent`: what it costs, for good and for a day; null: not on offer.
  at(id, now) {
    const s = { owner: HOUSE, sale: null, rent: null, guest: null, until: 0, ...this.plots[id] }
    if (s.guest && s.until <= now) { s.guest = null; s.until = 0 }
    return s
  }
  // Whose hands it is in, as a letter of KINDS. While a plot is let nobody else can buy or rent it.
  kind(id, now) { const s = this.at(id, now); return s.guest || s.sale === null && s.rent === null ? 'D' : s.owner === HOUSE ? 'B' : 'C' }
  // May `who` build there now? Whoever rents it, or else its owner.
  holds(who, id, now) { const s = this.at(id, now); return (s.guest ?? s.owner) === who }
  // Every plot in one of the lists B, C and D. All land that is no plot is A.
  archive(now) { const lists = { B: [], C: [], D: [] }; for (const { id } of PLOTS) lists[this.kind(id, now)].push(id); return lists }

  // ---- With a wallet ----
  // From now on this browser is the wallet's. What it had goes along.
  joins(id, wallet, name) {
    for (const w of Object.values(this.works)) if (w.by === id) w.by = wallet
    for (const s of Object.values(this.plots)) { if (s.owner === id) s.owner = wallet; if (s.guest === id) s.guest = wallet; if (s.guest === s.owner) { s.guest = null; s.until = 0 } }
    this.links[id] = wallet; this.knows(id, name); this.knows(wallet, name); this.n++
    return null
  }
  leaves(id) { delete this.links[id]; this.n++ }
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
  // Is there a place for it, and may `who` build there now? In one word why not, or null. `id`: which work it is, if it is one already.
  room(who, { plot: on, at, turn, size, many, walls }, id, now) {
    const p = plot(on), had = own(this.works, id)
    if (!p || !this.holds(who, on, now) || had && (had.by !== who || had.plot && had.plot !== on)) return 'not yours'
    if (!fits(p, { at, turn, size })) return 'no room'
    const others = this.on(on).filter(([other]) => other !== id)
    if (others.length >= STAND) return 'full'
    return others.reduce((s, [, w]) => s + w.many, many) > triangles(p.at) || others.reduce((s, [, w]) => s + w.walls, walls) > MOST.solids * 2 ? 'too much' : null
  }
  // What somebody would like to build, change, move or put up again: { work, sum }, or in one word why not. `made`: what the list
  // of its pieces comes to, { data, parts, triangles, solids }, and `old` the parts it had; both null when its pieces stay as they
  // are, and then it costs nothing. `ask`: { plot, work, title, at, turn, size, price }.
  plan(who, ask, made, old, now) {
    const had = ask?.work === undefined ? null : own(this.works, ask.work) ?? undefined
    if (!plot(ask?.plot) || who === HOUSE || had === undefined || !had && !made) return 'nonsense'
    const w = { plot: ask.plot, at: ask.at, turn: ask.turn, size: made ? ask.size : had.size, many: made?.triangles ?? had.many, walls: made?.solids ?? had.walls }, no = this.room(who, w, ask.work, now)
    if (no) return no
    if (!had && (this.owned(who).length >= HAVE || Object.keys(this.works).length >= ALL)) return 'many'
    const sum = !made ? 0 : had ? changes(old, made.parts) : builds(made.parts)
    if (sum !== ask.price) return 'changed'
    return { sum, work: { by: who, title: ask.title || had?.title || 'Something new', ...w, at: [...w.at], size: [...w.size], data: made?.data ?? had.data } }
  }
  // Moves what is there or puts up what was packed away, for nothing. In one word why not, or null.
  build(who, name, ask, now) {
    const p = this.plan(who, ask, null, null, now)
    if (typeof p === 'string') return p
    const w = Object.assign(this.works[ask.work], p.work)
    w.y = beds(plot(w.plot), w)[0]; w.v = this.n + 1
    this.knows(who, name); this.notes(now, who, 'move', w.plot, 0, null, ask.work)
    return null
  }
  // An order has been paid on Solana. What was paid for is there, whatever has happened meanwhile: if the land is somebody
  // else's by now, or there is no room left on it, it waits in the store.
  paid(print, now) {
    const { work, sum, time, over, ...w } = this.orders[print], had = own(this.works, work)?.by === w.by, id = had ? work : 'w' + (this.n + 1), stands = !this.room(w.by, w, had ? work : undefined, now)
    delete this.orders[print]
    this.works[id] = { ...w, plot: stands ? w.plot : null, y: beds(plot(w.plot), w)[0], v: this.n + 1, print }
    this.notes(now, w.by, had ? 'change' : 'build', w.plot, sum, HOUSE, id)
    return id
  }
  // Into the store, or gone for good.
  clear(who, name, { do: does, work }, now) {
    const w = own(this.works, work)
    if (!w || who === HOUSE) return 'nonsense'
    // While the land is let everything on it stays as it was when it was rented.
    if (w.by !== who || w.plot && !this.holds(who, w.plot, now)) return 'not yours'
    const at = w.plot
    if (does !== 'pack') delete this.works[work]; else { if (!at) return 'nonsense'; w.plot = null; w.v = this.n + 1 }
    this.knows(who, name); this.notes(now, who, does, at, 0, null, work)
    return null
  }
  // For the pages: which plots have something on them, and a word that changes when that does.
  built() { const all = {}; for (const [id, w] of Object.entries(this.works)) if (w.plot) all[w.plot] = (all[w.plot] ? all[w.plot] + ' ' : '') + id + '.' + w.v; return all }
  // Everything that stands on a plot, with its pieces.
  standing(id, who) { return this.on(id).map(([work, { at, turn, y, size, data, many, walls, v, by, title }]) => ({ work, at, turn, y, size, data, many, walls, v, ...by === who && { mine: 1, title } })) }

  knows(who, name) { (this.owners[who] ??= { name }).name = name }
  notes(...deed) { this.n++; this.deeds.push(deed); if (this.deeds.length > KEPT) this.deeds.splice(0, this.deeds.length - KEPT) }

  // What one player may see: names, never who is behind them.
  shows(who, now) {
    const name = id => id === HOUSE ? null : this.owners[id]?.name ?? ''
    return {
      now, wallet: isAddress(who) ? who : null,
      works: this.owned(who).map(([work, { title, plot, at, turn, size, many }]) => ({ work, title, plot, at, turn, size, many })),
      plots: Object.fromEntries(Object.keys(this.plots).map(id => {
        const s = this.at(id, now)
        return [id, { kind: this.kind(id, now), sale: s.sale, rent: s.rent, owner: name(s.owner), ...s.owner === who && { mine: 1 }, ...s.guest && { guest: name(s.guest), until: s.until, ...s.guest === who && { here: 1 } } }]
      }))
    }
  }
  // A book from a file, or null when it is none. A plot that is on no list any more is left out, and so is what once stood in such
  // files and means nothing now.
  static from(data) {
    const { n, owners, plots, deeds, links = {}, works = {}, orders = {} } = data ?? {}, built = w => thing(w) && Object.hasOwn(owners, w.by) && typeof w.data === 'string' && Array.isArray(w.at) && Array.isArray(w.size) && [w.many, w.walls].every(Number.isFinite)
    if (!whole(n, 0, 1e15) || ![owners, plots, links, works, orders].every(thing) || !Array.isArray(deeds)) return null
    if (!Object.values(owners).every(o => thing(o) && typeof o.name === 'string')) return null
    const known = id => id === HOUSE || Object.hasOwn(owners, id)
    if (!Object.values(plots).every(s => thing(s) && known(s.owner) && (s.guest === null || known(s.guest)) && Number.isFinite(s.until))) return null
    if (!Object.values(links).every(isAddress)) return null
    if (!Object.values(works).every(w => built(w) && [w.y, w.v].every(Number.isFinite)) || !Object.values(orders).every(o => built(o) && plot(o.plot) && [o.sum, o.time].every(Number.isFinite))) return null
    // What stands on land that is on no list any more is packed away.
    for (const w of Object.values(works)) { delete w.worth; if (w.plot && !plot(w.plot)) w.plot = null }
    return new Book({ n, links, works, orders, deeds, owners: Object.fromEntries(Object.entries(owners).map(([id, { name }]) => [id, { name }])), plots: Object.fromEntries(Object.entries(plots).filter(([id]) => plot(id)).map(([id, { owner, guest, until }]) => [id, { owner, guest, until }])) })
  }
}
