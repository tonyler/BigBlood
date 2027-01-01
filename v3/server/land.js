import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Book, HOUSE } from '../src/game/land.js'
import { HOUSE_WALLET, coins, memo } from '../src/game/chain.js'
import { Chain, signed } from './chain.js'
import { plain } from '../src/game/friends.js'
import { plot } from '../src/game/land.js'
import { triangles, unfold, weigh } from '../src/game/works.js'

// The land office: the one book of land for all valleys. It is kept at the door, in one process, and
// does one thing after the other, so no plot is ever sold twice.
// Who asks proves it with a long secret number that only its own browser has. What is written down is
// a fingerprint of that number, from which nobody can work it out again. A wallet that has signed takes its place.
const SECRET = /^[0-9a-f]{32}$/
const DOES = new Set(['buy', 'rent', 'offer'])
// The pieces of a work come in parts, for no word on a line may be long: so many of so many signs, kept for so many seconds.
// And one player pays for so few things at once: the network is asked again and again for each.
const PARTS = 8, SIGNS = 3500, WAITS = 60, PAYS = 2, HEAPS = 400
// Everybody begins with some tokens. So many may begin at one address within a day, or one player could be a hundred.
// Who came from where is only known for that day and never written down.
const PURSES = 10, DAY = 86400
const STANDS = new Set(['build', 'pack', 'clear']), BEGINS = new Set(['buy', 'rent', 'sign'])
// What somebody calls a work: one short line, or nothing.
const called = title => typeof title === 'string' ? title.normalize('NFKC').replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40).trim() : ''
export const who = key => typeof key === 'string' && SECRET.test(key) ? createHash('sha256').update('sunvale land ' + key).digest('hex').slice(0, 20) : null

export class Office {
  // `folder`: where the book is kept, if there is a place that lasts. `seed`: the book as it was before an update (update.sh).
  // Of the two, the one in which more was done is the newer.
  // `chain`: the test network (chain.js), if the referee can see it. `stands` is told when something else stands on the land.
  constructor({ folder = null, seed = null, chain = new Chain(), log = () => {}, clock = () => Date.now() / 1000, stands = () => {} } = {}) {
    Object.assign(this, { file: folder && join(folder, 'land.json'), chain, log, clock, due: null, paying: new Map(), parts: new Map(), purses: new Map(), stands })
    const books = [this.file, seed].filter(Boolean).map(f => this.reads(f)).filter(Boolean)
    this.book = books.sort((a, b) => b.n - a.n)[0] ?? new Book()
    // When a rent ends nobody asks for anything, so the office looks by itself.
    this.looks = setInterval(() => this.tidies(), 20000); this.looks.unref()
  }
  reads(file) {
    let text
    try { text = readFileSync(file, 'utf8') } catch { return null }
    let book = null
    try { book = Book.from(JSON.parse(text)) } catch { /* no book */ }
    // Never written over: somebody has to look at it.
    if (!book) { this.log('trouble', `${file} is no book of land; it is kept beside`); try { renameSync(file, file + '.broken-' + Date.now()) } catch { /* it may not be ours */ } }
    return book
  }
  // `m`: what a page asks, { key, do, … }; `name`: the player's; `home`: the address it comes from. The answer always
  // holds the book as it is now. Everything is answered at once, only a payment is waited for.
  hears(m, name, home = null) {
    const you = who(m.key), now = this.clock(), { owners, links } = this.book
    if (!you) return { no: 'nonsense' }
    // A wallet nobody has seen yet is a beginning too, unless the tokens of this browser's own go along to it.
    const wallet = m.do === 'sign' ? signed(m, you, now) : null, purse = owners[wallet ? you : links[you] ?? you], began = purse && !purse.been || wallet && owners[wallet]
    if (began || !home || !BEGINS.has(m.do)) return this.answers(you, m, name, now, wallet)
    const day = this.purses.get(home) ?? { n: 0, at: now }
    if (day.n >= PURSES) return this.says(you, m.do, 'purses')
    const answer = this.answers(you, m, name, now, wallet)
    if (answer.done) { day.n++; this.purses.set(home, day) }
    return answer
  }
  answers(you, m, name, now, wallet) {
    name = plain(name)
    const id = this.book.links[you] ?? you
    if (DOES.has(m.do)) return this.says(you, m.do, this.book.does(id, name, m, now))
    if (m.do === 'part') return this.takes(you, m, now)
    if (m.do === 'build') return this.builds(you, id, name, m)
    if (m.do === 'pack' || m.do === 'clear') return this.says(you, m.do, this.book.clear(id, name, m, now))
    if (m.do === 'works') return plot(m.plot) ? { standing: this.book.standing(m.plot, id), plot: m.plot } : { no: 'nonsense' }
    // The pieces of one's own work, also when it is packed away.
    if (m.do === 'work') { const w = typeof m.work === 'string' && Object.hasOwn(this.book.works, m.work) ? this.book.works[m.work] : null; return w?.by === id ? { work: m.work, data: w.data, size: w.size } : { no: 'nonsense' } }
    if (m.do === 'sign') return this.says(you, 'sign', wallet ? this.book.joins(you, wallet, name) : 'not signed')
    if (m.do === 'leave') { if (id === you) return this.says(you); this.book.leaves(you); return this.says(you, 'leave', null) }
    if (m.do === 'order') {
      const code = randomBytes(6).toString('hex'), no = this.chain.up ? this.book.order(id, name, { ...m, do: m.what }, now, code, you) : 'away', o = this.book.orders[code]
      return { ...this.says(you, 'order', no), ...o && { order: { code, plot: o.plot, do: o.do, sum: o.sum, ...this.bill(code, o) } } }
    }
    if (m.do === 'paid') return this.checks(you, id, m)
    return this.says(you)
  }
  says(you, done, no) {
    if (done && !no) { this.log('land', done); this.keeps(); this.tidies(STANDS.has(done)) }
    return { ...no ? { no } : done && { done }, book: { ...this.book.shows(this.book.links[you] ?? you, this.clock()), you, chain: this.chain.up } }
  }
  // Land that has changed hands, or whose rent is over, is cleared for whoever comes next.
  tidies(changed = false) {
    for (const [home, { at }] of this.purses) if (this.clock() - at > DAY) this.purses.delete(home)
    const seen = this.book.tidies(this.clock()), held = this.held().join()
    if (seen.size) this.keeps()
    if (changed || seen.size || held !== this.told) { this.told = held; this.stands() }
  }
  // The plots that somebody owns or rents: rides left there stay (src/game/keepers.js).
  held() { const now = this.clock(); return Object.keys(this.book.plots).filter(id => { const s = this.book.at(id, now); return s.guest || s.owner !== HOUSE }).sort() }
  // One part of a list of pieces, until all of them are there.
  takes(you, { i, of, text }, now) {
    for (const [k, p] of this.parts) if (now - p.at > WAITS) this.parts.delete(k)
    if (!Number.isInteger(of) || of < 1 || of > PARTS || !Number.isInteger(i) || i < 0 || i >= of || typeof text !== 'string' || text.length > SIGNS) return { no: 'nonsense' }
    if (i === 0) { if (this.parts.size >= HEAPS) return { no: 'busy' }; this.parts.set(you, { list: [], of }) }
    const p = this.parts.get(you)
    if (!p || p.of !== of || p.list.length !== i) return { no: 'nonsense' }
    p.list.push(text); p.at = now
    return { got: i }
  }
  // Builds what came in parts, or, without parts, moves what is there. The office reads every piece itself: what a page says it costs is only compared.
  async builds(you, id, name, m) {
    const kept = this.parts.get(you), read = async text => weigh(await unfold(text), [1e3, 1e3, 1e3])
    this.parts.delete(you)
    let made = null, old = null
    if (m.pieces) {
      if (!kept || kept.list.length !== kept.of || !plot(m.plot)) return { no: 'nonsense' }
      // To read it all is work, so that is done only for whoever may build there.
      if (!this.book.holds(id, m.plot, this.clock())) return this.says(you, 'build', 'not yours')
      const data = kept.list.join(''), room = triangles(plot(m.plot).at)
      try { made = weigh(await unfold(data), Array.isArray(m.size) ? m.size : [0, 0, 0], room, room) } catch { return { no: 'faulty' } }
      if (made.wrong.length) return { ...this.says(you, 'build', 'faulty'), wrong: made.wrong.slice(0, 8) }
      made.data = data
      const had = typeof m.work === 'string' && Object.hasOwn(this.book.works, m.work) ? this.book.works[m.work] : null
      if (had?.by === id) old = (await read(had.data)).parts
    }
    const now = this.clock()
    // In the meantime the page may have shown another wallet.
    return this.says(you, 'build', this.book.build(this.book.links[you] ?? you, name, { ...m, title: called(m.title) }, made, old, now))
  }
  // What stands on the plots now, for whoever makes the walls of it: { of, plots }, with the pieces only of plots that
  // look different from what `sent` says, which is then up to date; and `held`.
  news(sent) {
    const of = this.book.built(), plots = {}
    for (const id of new Set([...Object.keys(sent), ...Object.keys(of)])) if (sent[id] !== of[id]) { plots[id] = this.book.standing(id); if (of[id]) sent[id] = of[id]; else delete sent[id] }
    const held = this.held(); this.told = held.join()
    return { of, plots, held }
  }
  // Takes a work away that should not stand there, without a word about money.
  away(work) { const { works } = this.book; if (!Object.hasOwn(works, work)) return false; this.log('land', `work ${work} "${works[work].title}" taken away by hand`); delete works[work]; this.book.n++; this.keeps(); this.stands(); return true }
  bill(code, o) { return { from: o.who, to: o.to === HOUSE ? HOUSE_WALLET : o.to, amount: coins(o.sum), memo: memo(code) } }
  // One payment at a time for each code, so that nothing is ever given twice.
  async checks(you, id, { code, tx }) {
    const o = typeof code === 'string' && Object.hasOwn(this.book.orders, code) ? this.book.orders[code] : null
    if (!o || o.who !== id) return this.says(you, 'paid', 'no order')
    if (this.paying.has(code) || [...this.paying.values()].filter(w => w === id).length >= PAYS) return this.says(you, 'paid', 'busy')
    this.paying.set(code, id)
    try {
      const is = await this.chain.paid(tx, this.bill(code, o))
      return is === 'paid' ? { ...this.says(you, 'paid', this.book.paid(code, tx, this.clock())), did: o.do, plot: o.plot } : this.says(you, 'paid', is)
    } finally { this.paying.delete(code) }
  }
  // Written a moment later, all of it beside the old one, which it then replaces: a power cut leaves one of the two whole.
  keeps() { if (this.file && !this.due) this.due = setTimeout(() => this.writes(), 300) }
  writes() {
    clearTimeout(this.due); this.due = null
    if (!this.file) return
    try { writeFileSync(this.file + '.new', this.text()); renameSync(this.file + '.new', this.file) } catch (e) { this.log('trouble', 'the book of land: ' + e.message) }
  }
  text() { const { n, owners, plots, deeds, links, orders, works } = this.book; return JSON.stringify({ n, owners, plots, deeds, links, orders, works }) + '\n' }
  // For the health page: how many plots are in which list.
  counts() { const all = this.book.archive(this.clock()); return { kept: !!this.file, chain: this.chain.up, deeds: this.book.n, game: all.B.length, players: all.C.length, taken: all.D.length, works: Object.keys(this.book.works).length } }
}
