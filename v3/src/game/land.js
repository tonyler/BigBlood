import { PLOTS } from '../world/plots.js'

// The book of land: who owns which plot, what it costs, who rents it and how many tokens everybody has.
// Only the referee keeps one (server/land.js); a page may only ask. No clock and no secrets in here:
// whoever calls says what time it is, in seconds, and who asks.
// The tokens are play money. A plot starts with the game, which sells it and lets it at the price of the list.
export const START = 1000, DAY = 86400, LONGEST = 30, DEAREST = 1000000, KEPT = 500
export const HOUSE = 'sunvale'                 // the game itself, as an owner
export const plot = id => PLOTS.find(p => p.id === id) ?? null
// Of every piece of land one of four things is true.
export const KINDS = {
  A: 'Open to everybody, never for sale or rent',
  B: 'Offered by the game',
  C: 'Offered by another player',
  D: 'Owned or let, and not on offer'
}
const whole = (v, least, most) => Number.isInteger(v) && v >= least && v <= most
const asks = v => v === null || whole(v, 1, DEAREST)

export class Book {
  // `owners`: { id: { name, tokens } }, only those who ever did something here.
  // `plots`: { id: { owner, sale, rent, guest, until } }, only those that are not simply the game's any more.
  constructor({ n = 0, owners = {}, plots = {}, deeds = [] } = {}) { Object.assign(this, { n, owners, plots, deeds }) }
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

  // Does what `who` asks for, or says in one word why not. Then nothing at all has changed.
  // `price` is what the page showed: nobody pays more than they saw.
  does(who, name, ask, now) {
    const p = plot(ask?.plot)
    if (!p || who === HOUSE) return 'nonsense'
    const s = this.at(p.id, now), own = s.owner === who
    if (ask.do === 'buy') {
      if (own) return 'yours'
      if (s.guest) return 'let'
      if (s.sale === null) return 'gone'
      if (s.sale !== ask.price) return 'changed'
      if (this.tokens(who) < s.sale) return 'poor'
      this.pays(who, name, s.owner, s.sale)
      this.sets(p.id, { owner: who, sale: null, rent: null, guest: null, until: 0 })
      this.notes(now, who, 'buy', p.id, s.sale, s.owner)
    } else if (ask.do === 'rent') {
      const { days } = ask, longer = s.guest === who
      if (!whole(days, 1, LONGEST)) return 'nonsense'
      if (own) return 'yours'
      if (s.guest && !longer) return 'let'
      if (s.rent === null) return 'gone'
      if (s.rent !== ask.price) return 'changed'
      const until = (longer ? s.until : now) + days * DAY
      if (until > now + LONGEST * DAY + 60) return 'long'
      if (this.tokens(who) < s.rent * days) return 'poor'
      this.pays(who, name, s.owner, s.rent * days)
      this.sets(p.id, { ...s, guest: who, until })
      this.notes(now, who, 'rent', p.id, s.rent * days, s.owner, days)
    } else if (ask.do === 'offer') {
      // New prices do not touch whoever rents it already.
      if (!own) return 'not yours'
      if (!asks(ask.sale) || !asks(ask.rent)) return 'nonsense'
      this.knows(who, name)
      this.sets(p.id, { ...s, sale: ask.sale, rent: ask.rent })
      this.notes(now, who, 'offer', p.id, ask.sale, null, ask.rent)
    } else return 'nonsense'
    return null
  }
  knows(who, name) { const o = this.owners[who] ??= { name, tokens: START }; o.name = name; return o }
  // What the game earns is gone: it needs no tokens.
  pays(who, name, to, sum) { this.knows(who, name).tokens -= sum; if (to !== HOUSE) this.owners[to].tokens += sum }
  sets(id, s) { this.plots[id] = s }
  notes(...deed) { this.n++; this.deeds.push(deed); if (this.deeds.length > KEPT) this.deeds.splice(0, this.deeds.length - KEPT) }

  // What one player may see: names, never who is behind them.
  shows(who, now) {
    const name = id => id === HOUSE ? null : this.owners[id]?.name ?? ''
    return {
      tokens: this.tokens(who), now,
      plots: Object.fromEntries(Object.keys(this.plots).map(id => {
        const s = this.at(id, now)
        return [id, { kind: this.kind(id, now), sale: s.sale, rent: s.rent, owner: name(s.owner), ...s.owner === who && { mine: 1 }, ...s.guest && { guest: name(s.guest), until: s.until, ...s.guest === who && { here: 1 } } }]
      }))
    }
  }
  // A book from a file, or null when it is none. A plot that is on no list any more is left out.
  static from(data) {
    const { n, owners, plots, deeds } = data ?? {}, thing = v => v !== null && typeof v === 'object' && !Array.isArray(v)
    if (!whole(n, 0, 1e15) || !thing(owners) || !thing(plots) || !Array.isArray(deeds)) return null
    if (!Object.values(owners).every(o => thing(o) && typeof o.name === 'string' && whole(o.tokens, 0, 1e12))) return null
    const known = id => id === HOUSE || Object.hasOwn(owners, id)
    if (!Object.values(plots).every(s => thing(s) && known(s.owner) && asks(s.sale) && asks(s.rent) && (s.guest === null || known(s.guest)) && Number.isFinite(s.until))) return null
    return new Book({ n, owners, plots: Object.fromEntries(Object.entries(plots).filter(([id]) => plot(id))), deeds })
  }
}
