import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Book, HOUSE } from '../src/game/land.js'
import { HOUSE_WALLET, coins, memo } from '../src/game/chain.js'
import { Chain, signed } from './chain.js'
import { plain } from '../src/game/friends.js'

// The land office: the one book of land for all valleys. It is kept at the door, in one process, and
// does one thing after the other, so no plot is ever sold twice.
// Who asks proves it with a long secret number that only its own browser has. What is written down is
// a fingerprint of that number, from which nobody can work it out again. A wallet that has signed takes its place.
const SECRET = /^[0-9a-f]{32}$/
const DOES = new Set(['buy', 'rent', 'offer'])
export const who = key => typeof key === 'string' && SECRET.test(key) ? createHash('sha256').update('sunvale land ' + key).digest('hex').slice(0, 20) : null

export class Office {
  // `folder`: where the book is kept, if there is a place that lasts. `seed`: the book as it was before an update (update.sh).
  // Of the two, the one in which more was done is the newer.
  // `chain`: the test network (chain.js), if the referee can see it.
  constructor({ folder = null, seed = null, chain = new Chain(), log = () => {}, clock = () => Date.now() / 1000 } = {}) {
    Object.assign(this, { file: folder && join(folder, 'land.json'), chain, log, clock, due: null, paying: new Set() })
    const books = [this.file, seed].filter(Boolean).map(f => this.reads(f)).filter(Boolean)
    this.book = books.sort((a, b) => b.n - a.n)[0] ?? new Book()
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
  // `m`: what a page asks, { key, do, … }; `name`: the player's. The answer always holds the book as it is now.
  // Everything is answered at once, only a payment is waited for.
  hears(m, name) {
    const you = who(m.key), now = this.clock()
    if (!you) return { no: 'nonsense' }
    name = plain(name)
    const id = this.book.links[you] ?? you
    if (DOES.has(m.do)) return this.says(you, m.do, this.book.does(id, name, m, now))
    if (m.do === 'sign') {
      const wallet = signed(m, you, now)
      if (wallet) this.book.joins(you, wallet, name)
      return this.says(you, 'sign', wallet ? null : 'not signed')
    }
    if (m.do === 'leave') { if (id !== you) this.book.leaves(you); return this.says(you, 'leave', null) }
    if (m.do === 'order') {
      const code = randomBytes(6).toString('hex'), no = this.chain.up ? this.book.order(id, name, { ...m, do: m.what }, now, code) : 'away', o = this.book.orders[code]
      return { ...this.says(you, 'order', no), ...o && { order: { code, plot: o.plot, do: o.do, sum: o.sum, ...this.bill(code, o) } } }
    }
    if (m.do === 'paid') return this.checks(you, id, m)
    return this.says(you)
  }
  says(you, done, no) {
    if (done && !no) { this.log('land', done); this.keeps() }
    return { ...no ? { no } : done && { done }, book: { ...this.book.shows(this.book.links[you] ?? you, this.clock()), you, chain: this.chain.up } }
  }
  bill(code, o) { return { from: o.who, to: o.to === HOUSE ? HOUSE_WALLET : o.to, amount: coins(o.sum), memo: memo(code) } }
  // One payment at a time for each code, so that nothing is ever given twice.
  async checks(you, id, { code, tx }) {
    const o = typeof code === 'string' && Object.hasOwn(this.book.orders, code) ? this.book.orders[code] : null
    if (!o || o.who !== id) return this.says(you, 'paid', 'no order')
    if (this.paying.has(code)) return this.says(you, 'paid', 'busy')
    this.paying.add(code)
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
  text() { const { n, owners, plots, deeds, links, orders } = this.book; return JSON.stringify({ n, owners, plots, deeds, links, orders }) + '\n' }
  // For the health page: how many plots are in which list.
  counts() { const all = this.book.archive(this.clock()); return { kept: !!this.file, chain: this.chain.up, deeds: this.book.n, game: all.B.length, players: all.C.length, taken: all.D.length } }
}
