import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bytes } from '../src/game/chain.js'
import { Book, HOUSE } from '../src/game/land.js'
import { trouble as refused } from '../src/game/buildings.js'
import { readDeed, stand, trouble } from '../src/game/deeds.js'
import { readTransaction, toSign } from '../src/game/pot.js'
import { PLOTS } from '../src/world/plots.js'
import { agreed } from './chain.js'
import { Registry } from './registry.js'
import { Solana } from './solana.js'

// Land is kept on Solana, and everything is paid there; this is the desk between it and the office. The
// contract says whose a plot is and what it costs; here that is put into the words of the book, papers are handed out to be
// signed, and what comes back is sent on. It has no key and no money. What is built there goes over the same desk, but for that
// another one knows the words: buildings.js.
//
// Solana may be silent for a while. Then no land changes hands, and nothing that was built is packed away: a rent may have
// been made longer without anybody here hearing of it. The last picture is written down, so that a new start knows it too.
const LOOKS = 15, KNOWN = 60, NEAR = 600                      // seconds: between two looks, until a picture is too old to trade by, and to build by
const GRACE = 60                                              // so long after its end, by the clock of the chain, a rent is over for what stands there. What is nearly settled can still be taken back
const LIFE = 300, EACH = 5, HOME = 10, ALL = 40               // how long a paper and the end of a deed are remembered; papers in a minute for one wallet, from one address, and in all
const SAYS = new Set(['let', 'not yours', 'no room', 'gone', 'changed', 'yours', 'long', 'paused', 'poor'])
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const thing = v => v !== null && typeof v === 'object' && !Array.isArray(v)

// The book of the office with the land as it is on Solana. All else in it stays as it was, and so does what is written down.
class Kept extends Book {
  constructor(old, deeds) { super(old); this.chained = deeds }
  // What stands on a plot that cannot be read now stays there. And as soon as it is settled for good that Solana has an owner for
  // land of somebody who was here before, the old entry goes: nothing in this book ever speaks against the chain again.
  tidies(now) {
    const gone = new Set()
    for (const [id, old] of Object.entries(this.plots)) {
      const owner = this.chained.registry.sure?.plots[id]?.owner; if (!owner) continue
      const stays = old.guest && old.until > now && old.guest !== owner
      if (!stays) delete this.plots[id]; else if (old.owner !== HOUSE) this.plots[id] = { ...old, owner: HOUSE }; else continue
      gone.add(id); this.n++
    }
    const all = this.works, odd = this.chained.last?.odd ?? []; this.works = Object.fromEntries(Object.entries(all).filter(([, w]) => !odd.includes(w.plot)))
    try { return new Set([...gone, ...super.tidies(now)]) } finally { this.works = all }
  }
  // The file is made from fields by name (Office.text), so `chained` is never in it.
  at(id, now) { return this.chained.at(id, super.at(id, now), now) }
  // All plots are in the list: on the chain each has a price of its own.
  shows(who, now) {
    const all = Object.create(this, { plots: { value: Object.fromEntries(PLOTS.map(({ id }) => [id, this.plots[id]])) } }), seen = super.shows.call(all, who, now)
    for (const [id, s] of Object.entries(seen.plots)) { const { turn, early } = this.at(id, now); Object.assign(s, { turn, ...early && { early } }) }
    return seen
  }
}

export class Deeds {
  // `registry` reads, `chain` sends (solana.js). `changed` is told after every new picture.
  // `buildings`: who knows about what stands there (buildings.js), if anybody does.
  constructor({ registry, chain = registry.chain, folder = null, buildings = null, clock = () => Date.now() / 1000, log = () => {} }) {
    Object.assign(this, { registry, chain, buildings, file: folder && join(folder, 'deeds.json'), clock, log, written: null, papers: new Map(), going: new Map(), asked: [], changed: () => {} })
    try { const k = JSON.parse(readFileSync(this.file, 'utf8')); if ([k.at, k.now, k.slot].every(Number.isFinite) && thing(k.plots) && Object.values(k.plots).every(thing) && Array.isArray(k.odd)) this.written = registry.sure = k } catch { /* none yet */ }
  }
  starts() { this.looks(); this.timer = setInterval(() => this.looks(), LOOKS * 1000); this.timer.unref(); return this }
  // Now and then, and soon after land has changed, it is also asked what is settled for good: that is what is written down.
  async looks() {
    const { registry } = this, now = await registry.fresh(), { sure } = registry
    if (now && this.clock() - (sure?.at ?? 0) >= (sure && same(now.plots, sure.plots) ? KNOWN : LOOKS)) await registry.settles().catch(() => {}) // then the next time
    this.keeps(); this.changed(); return !!now
  }

  takes(book) { return new Kept(book, this) }

  // ---- What is known ----
  // `last` can be from before the start, and as old as it likes. `known`: fresh enough to trade by.
  get last() { return this.registry.last ?? this.registry.sure }
  get age() { return this.last ? Math.max(0, this.clock() - this.last.at) : Infinity }
  get known() { return !!this.registry.last && this.age < KNOWN }
  get near() { return this.age < NEAR }
  // The moment for which it is certain whose rent is over; null when there was never a picture. Our time here, as everywhere in the office.
  get when() { return this.last && this.last.at - GRACE }
  // How it stands with a plot, in the words of the book. Here, and only here, the two are translated: the game is null there and
  // HOUSE here, "not on offer" 0 there and null here, and prices are lamports. `old`: what the book itself says. Land of somebody
  // who was here before is the game's on the chain, with no price, until it is handed over: so long the book counts.
  // A rent on the chain ends by the clock of the chain, and one from before it runs to its end whoever gets the land.
  at(id, old, now) {
    const { last } = this, c = last?.plots[id], early = old.owner !== HOUSE || old.guest
    if (!c || !c.owner && !c.guest && !c.sale && !c.rent) return { ...old, sale: null, rent: null, turn: c?.turn ?? 0, ...early && { early: 1 } }
    const s = stand(c, now - last.at + last.now), stays = !s.guest && old.guest && old.until > now && old.guest !== s.owner ? old : s
    return { owner: s.owner ?? HOUSE, sale: s.sale || null, rent: s.rent || null, guest: stays.guest, until: stays.until, turn: s.turn }
  }
  // For a page: is there an answer, a pause, and what became of the deed this wallet signed.
  shows(wallet) { const g = this.going.get(wallet); return { known: this.known, ...this.last?.book?.paused && { paused: 1 }, ...this.buildings && { nft: this.buildings.shows() }, ...g && { deed: { do: g.do, plot: g.plot, how: g.how } } } }
  health() { return { known: this.known, age: this.last ? Math.round(this.age) : null, plots: Object.keys(this.last?.plots ?? {}).length, writing: [...this.going.values()].filter(g => g.how === 'writing').length } }

  // ---- A deed ----
  // `who`: the wallet this browser has shown; `ask`: as `deal` in deeds.js has it; `home`: the address it comes from.
  // `work`: for a building, what the office has made of it (Office.builds).
  async paper(who, ask, home, work = null) {
    const now = this.clock()
    for (const [k, p] of this.papers) if (now - p.at > LIFE) this.papers.delete(k)
    for (const [k, g] of this.going) if (g.how !== 'writing' && now - g.at > LIFE) this.going.delete(k)
    if (this.going.get(who)?.how === 'writing') return { no: 'writing' }
    this.asked = this.asked.filter(a => now - a.at < 60)
    const of = (key, v) => this.asked.filter(a => a[key] === v).length
    if (this.asked.length >= ALL || of('who', who) >= EACH || home && of('home', home) >= HOME) return { no: 'slowly' }
    this.asked.push({ who, home, at: now })
    const p = await (work ? this.buildings.paper(who, work) : this.registry.paper(who, ask))
    // Of an address nobody uses it has to say something else than of the player's own wallet.
    if (typeof p === 'string') return { no: p === 'no wallet' && ask.do === 'give' ? 'nobody' : p }
    this.papers.set(who, { does: ask.do, plot: work ? work.work?.plot ?? work.had?.plot ?? null : ask.plot, ...work ? { work, made: p } : { says: JSON.stringify(readDeed(bytes(p.tx))) }, until: p.until, at: now })
    return { paper: { tx: p.tx, sum: p.sum, ...work && { facts: p.facts } } }
  }
  // Is somebody about to sign something for this building? Then it waits with whatever would change its turn.
  signing(asset) { return [...this.papers.values()].some(p => p.made?.asset === asset && this.clock() - p.at < 90) }
  // The same paper, signed. It counts once, whatever becomes of it. Answers in one word why it is not sent, or null: then it is on its way.
  send(who, text) {
    const p = this.papers.get(who); this.papers.delete(who)
    if (!p) return 'late'
    let tx = null
    try { tx = typeof text === 'string' && text.length < 1700 ? bytes(text) : null } catch { /* no letters of ours */ }
    // A wallet may add how much work it can be and a small tip, and nothing else. A building is signed by its office too.
    const full = tx && (p.work ? this.buildings.signs(tx, p.made.step, who) : p.says === JSON.stringify(readDeed(tx)) && tx)
    if (!full) return 'wallet changed'
    if (!agreed(who, toSign(tx), readTransaction(tx).signatures[0])) return 'not signed'
    if (p.work) {
      // Meanwhile somebody else may have built there, or the land may be gone. One after the other, and then it is known for sure.
      if (p.plot && [...this.going.values()].some(g => g.made && g.how === 'writing' && g.plot === p.plot)) return 'busy'
      if (p.made.turn && this.buildings.of(p.made.asset)?.turns !== p.made.turn) return 'changed'
      const no = p.work.again(); if (no) return no
      p.work.sent(p.made)
    }
    const one = { do: p.does, plot: p.plot, how: 'writing', at: this.clock(), ...p.work && { made: p.made, lost: p.work.lost } }
    this.going.set(who, one)
    this.carries(one, full, p.until).catch(e => { one.how = 'not sure'; this.log('trouble', 'a deed: ' + e.message) })
    return null
  }
  async carries(one, tx, until) {
    const end = await this.chain.send(tx, until)
    // First it is seen on the land itself, and then it is said that it is done.
    if (!one.made) for (let i = 0; i < 8 && end.how !== 'old' && !(this.registry.last?.slot >= (end.slot ?? 0) && this.registry.last.at > one.at); i++) if (!await this.looks()) await this.chain.sleep(2)
    const word = end.how === 'refused' ? (one.made ? refused : trouble)(end.err) ?? (/Fund|AccountNotFound/.test(JSON.stringify(end.err)) ? 'poor' : '') : ''
    // Nobody is told that it is built before the office has seen it there.
    const never = end.how === 'refused' || end.how === 'old', stands = !!one.made && !never && await this.buildings.ends(one.made, end.slot)
    if (one.made && never) one.lost(one.made, end.how === 'old')
    one.at = this.clock()
    one.how = stands ? 'done' : end.how === 'done' ? one.made ? 'not sure' : 'done' : end.how === 'old' ? 'late' : end.how === 'not known' ? 'not sure' : word === 'no wallet' && one.do === 'give' ? 'nobody' : SAYS.has(word) ? word : 'said no'
    this.log('land', `${one.do} on the chain: ${one.how}`)
  }

  // ---- Written down ----
  // Only what is settled for good: a new start believes nothing that is older.
  keeps() {
    const { sure } = this.registry; if (!this.file || !sure || sure === this.written) return
    this.written = sure
    try { writeFileSync(this.file + '.new', JSON.stringify(sure) + '\n'); renameSync(this.file + '.new', this.file) } catch (e) { this.log('trouble', 'the picture of the land: ' + e.message) }
  }
}
// All of it, for the plots of the game. `rpc`: who answers for Solana; `fetch`: only for tests.
export function deeds({ rpc, folder, log = () => {}, fetch, buildings = null }) {
  const registry = new Registry({ ids: PLOTS.map(p => p.id), chain: new Solana({ rpc, fetch }), says: what => log('land', what) })
  return new Deeds({ registry, folder, log, buildings: buildings?.({ chain: registry.chain, folder, log }) }).starts()
}
