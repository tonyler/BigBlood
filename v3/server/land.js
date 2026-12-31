import { createHash } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Book } from '../src/game/land.js'
import { plain } from '../src/game/friends.js'

// The land office: the one book of land for all valleys. It is kept at the door, in one process, and
// does one thing after the other, so no plot is ever sold twice.
// Who asks proves it with a long secret number that only its own browser has. What is written down is
// a fingerprint of that number, from which nobody can work it out again.
const SECRET = /^[0-9a-f]{32}$/
const DOES = new Set(['buy', 'rent', 'offer'])
export const who = key => typeof key === 'string' && SECRET.test(key) ? createHash('sha256').update('sunvale land ' + key).digest('hex').slice(0, 20) : null

export class Office {
  // `folder`: where the book is kept, if there is a place that lasts. `seed`: the book as it was before an update (update.sh).
  // Of the two, the one in which more was done is the newer.
  constructor({ folder = null, seed = null, log = () => {}, clock = () => Date.now() / 1000 } = {}) {
    Object.assign(this, { file: folder && join(folder, 'land.json'), log, clock, due: null })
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
  hears(m, name) {
    const id = who(m.key), now = this.clock()
    if (!id) return { no: 'nonsense' }
    const no = DOES.has(m.do) ? this.book.does(id, plain(name), m, now) : null
    if (DOES.has(m.do) && !no) { this.log('land', m.do, m.plot); this.keeps() }
    return { ...no && { no }, ...DOES.has(m.do) && !no && { done: m.do }, book: this.book.shows(id, now) }
  }
  // Written a moment later, all of it beside the old one, which it then replaces: a power cut leaves one of the two whole.
  keeps() { if (this.file && !this.due) this.due = setTimeout(() => this.writes(), 300) }
  writes() {
    clearTimeout(this.due); this.due = null
    if (!this.file) return
    try { writeFileSync(this.file + '.new', this.text()); renameSync(this.file + '.new', this.file) } catch (e) { this.log('trouble', 'the book of land: ' + e.message) }
  }
  text() { const { n, owners, plots, deeds } = this.book; return JSON.stringify({ n, owners, plots, deeds }) + '\n' }
  // For the health page: how many plots are in which list.
  counts() { const all = this.book.archive(this.clock()); return { kept: !!this.file, deeds: this.book.n, game: all.B.length, players: all.C.length, taken: all.D.length } }
}
