import { createHash } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Book, HOUSE } from '../src/game/land.js'
import { Numbers, signed } from './chain.js'
import { Saves } from './saves.js'
import { plain } from '../src/game/friends.js'
import { plot } from '../src/game/land.js'
import { triangles, unfold, weigh } from '../src/game/works.js'
import { PLOTS } from '../src/world/plots.js'

// The land office: the one book of land for all valleys. It is kept at the door, in one process, and
// does one thing after the other, so no plot is ever sold twice.
// Who asks proves it with a long secret number that only its own browser has. What is written down is
// a fingerprint of that number, from which nobody can work it out again. A wallet that has signed takes its place.
const SECRET = /^[0-9a-f]{32}$/
const DOES = new Set(['buy', 'rent', 'offer'])
// The pieces of a work come in parts, for no word on a line may be long: so many of so many signs, kept for so many seconds.
const PARTS = 8, SIGNS = 3500, WAITS = 60, HEAPS = 400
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
  // `pages`: where the game runs (chain.js). `stands` is told when something else stands on the land.
  // `deeds`: land is kept on Solana (deeds.js), and this book has only what is built. `watches`: only looked at there, for the health page.
  // `tailor`: the special clothes (tailor.js); there is none while they are not for sale.
  constructor({ folder = null, seed = null, pages = [], log = () => {}, clock = () => Date.now() / 1000, stands = () => {}, deeds = null, watches = deeds, tailor = null } = {}) {
    Object.assign(this, { file: folder && join(folder, 'land.json'), pages, log, clock, due: null, saves: new Saves({ folder, log }), parts: new Map(), purses: new Map(), numbers: new Numbers(), stands, deeds, watches, tailor })
    const books = [this.file, seed].filter(Boolean).map(f => this.reads(f)).filter(Boolean)
    this.book = books.sort((a, b) => b.n - a.n)[0] ?? new Book()
    if (deeds) { this.book = deeds.takes(this.book); deeds.changed = () => this.tidies() }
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
  // holds the book as it is now. Nearly everything is answered at once.
  hears(m, name, home = null) {
    const you = who(m.key), now = this.clock(), { owners, links } = this.book
    if (!you) return { no: 'nonsense' }
    // Before a wallet signs, the page asks for the number of the letter and for the time. All valleys come to this one desk, and
    // it does one thing after the other: of two letters with the same number only the first finds it still there.
    if (m.do === 'once') return { once: this.numbers.gives(you, home, now), now }
    if (m.do === 'sign' && !this.numbers.takes(you, m.once, now)) return this.says(you, 'sign', 'old letter')
    // A wallet nobody has seen yet is a beginning too, unless the tokens of this browser's own go along to it.
    const wallet = m.do === 'sign' ? signed(m, now, this.pages) : null, purse = owners[wallet ? you : links[you] ?? you], began = purse && !purse.been || wallet && owners[wallet]
    if (began || !home || !BEGINS.has(m.do)) return this.answers(you, m, name, now, wallet, home)
    const day = this.purses.get(home) ?? { n: 0, at: now }
    if (day.n >= PURSES) return this.says(you, m.do, 'purses')
    const answer = this.answers(you, m, name, now, wallet, home)
    if (answer.done) { day.n++; this.purses.set(home, day) }
    return answer
  }
  answers(you, m, name, now, wallet, home) {
    name = plain(name)
    const id = this.book.links[you] ?? you
    if (m.do === 'style') return this.tailor ? this.tailor.hears(this.book.links[you] ?? null, m, home) : { no: 'nonsense' }
    if (this.deeds && (m.do === 'paper' || m.do === 'send')) return this.trades(you, m, name, home)
    if (DOES.has(m.do)) return this.says(you, m.do, this.deeds ? 'nonsense' : this.book.does(id, name, m, now))
    if (m.do === 'part') return this.takes(you, m, now)
    if (m.do === 'build') return this.builds(you, id, name, m)
    if (m.do === 'pack' || m.do === 'clear') return this.says(you, m.do, this.book.clear(id, name, m, now))
    if (m.do === 'works') return plot(m.plot) ? { standing: this.book.standing(m.plot, id), plot: m.plot } : { no: 'nonsense' }
    // The pieces of one's own work, also when it is packed away.
    if (m.do === 'work') { const w = typeof m.work === 'string' && Object.hasOwn(this.book.works, m.work) ? this.book.works[m.work] : null; return w?.by === id ? { work: m.work, data: w.data, size: w.size } : { no: 'nonsense' } }
    if (m.do === 'sign') return this.says(you, 'sign', wallet ? this.book.joins(you, wallet, name) : 'not signed')
    if (m.do === 'leave') { if (id === you) return this.says(you); this.book.leaves(you); return this.says(you, 'leave', null) }
    // Where somebody with a wallet was last, and what it looked like. `keep` only ever comes from a judge, never from a page.
    if (m.do === 'keep') return id === you ? { no: 'no wallet' } : { kept: this.saves.keeps(id, { ...m, name }, now) }
    if (m.do === 'back') return id === you ? { no: 'no wallet' } : { ...this.says(you), done: 'back', saved: this.saves.of(id) }
    // May it be taken to this plot? The judge does the rest.
    if (m.do === 'go') { const s = plot(m.plot) && this.book.at(m.plot, now); return s && (s.owner === id || s.guest === id) ? { done: 'go' } : { no: 'not yours' } }
    return this.says(you)
  }
  // Land on Solana: first a paper for the wallet to sign, then the signed one. How it ends stands in the book a while later.
  async trades(you, m, name, home) {
    const wallet = this.book.links[you]
    if (!wallet) return this.says(you, m.do, 'no wallet')
    if (m.do === 'paper') return this.deeds.paper(wallet, m.ask, home)
    this.book.knows(wallet, name)
    const no = this.deeds.send(wallet, m.tx)
    return { ...this.says(you, m.do, no), ...!no && { sent: 1 } }
  }
  says(you, done, no) {
    if (done && !no) { this.log('land', done); this.keeps(); this.tidies(STANDS.has(done)) }
    return { ...no ? { no } : done && { done }, book: { ...this.book.shows(this.book.links[you] ?? you, this.clock()), you, ...this.deeds && { chain: this.deeds.shows(this.book.links[you]) } } }
  }
  // Land that has changed hands, or whose rent is over, is cleared for whoever comes next.
  tidies(changed = false) {
    for (const [home, { at }] of this.purses) if (this.clock() - at > DAY) this.purses.delete(home)
    this.numbers.tidies(this.clock())
    // While nobody knows what Solana says nothing is packed away.
    const when = !this.deeds ? this.clock() : this.deeds.known ? this.deeds.when : null, seen = when === null ? new Set() : this.book.tidies(when), held = String(this.held())
    if (seen.size) this.keeps()
    if (changed || seen.size || held !== this.told) { this.told = held; this.stands() }
  }
  // The plots that somebody owns or rents: rides left there stay (src/game/keepers.js). Null: nobody knows yet.
  held() { const now = this.deeds ? this.deeds.when : this.clock(); return now === null ? null : PLOTS.map(p => p.id).filter(id => { const s = this.book.at(id, now); return s.guest || s.owner !== HOUSE }).sort() }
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
    if (this.deeds && !this.deeds.near) return this.says(you, 'build', 'not known')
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
    const held = this.held(); this.told = String(held)
    return { of, plots, held }
  }
  // Takes a work away that should not stand there, without a word about money.
  away(work) { const { works } = this.book; if (!Object.hasOwn(works, work)) return false; this.log('land', `work ${work} "${works[work].title}" taken away by hand`); delete works[work]; this.book.n++; this.keeps(); this.stands(); return true }
  // Written a moment later, all of it beside the old one, which it then replaces: a power cut leaves one of the two whole.
  keeps() { if (this.file && !this.due) this.due = setTimeout(() => this.writes(), 300) }
  writes() {
    clearTimeout(this.due); this.due = null
    if (!this.file) return
    try { writeFileSync(this.file + '.new', this.text()); renameSync(this.file + '.new', this.file) } catch (e) { this.log('trouble', 'the book of land: ' + e.message) }
  }
  text() { const { n, owners, plots, deeds, links, works } = this.book; return JSON.stringify({ n, owners, plots, deeds, links, works }) + '\n' }
  // For the health page: how many plots are in which list.
  counts() { const all = this.book.archive(this.clock()); return { kept: !!this.file, saved: this.saves.all.size, deeds: this.book.n, game: all.B.length, players: all.C.length, taken: all.D.length, works: Object.keys(this.book.works).length, ...this.watches && { chain: this.watches.health() }, ...this.tailor && { style: this.tailor.health() } } }
}
