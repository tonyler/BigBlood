import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isAddress } from '../src/game/chain.js'
import { plain } from '../src/game/friends.js'
import { tidy } from '../src/character/looks.js'
import { book, enters } from '../src/game/fishing.js'

// How far everybody with a wallet has come: wallet -> { name, look, at: [x, foot, z, yaw], when, fish }. Kept at the door beside
// the book of land. Nobody else ever gets to see it, so what is in here comes only from the judges and goes only to its owner.
const WAIT = 20000, MOST = 50000                // thousandths of a second until it is written; as many wallets
const fine = at => Array.isArray(at) && at.length === 4 && at.every(Number.isFinite)

export class Saves {
  constructor({ folder = null, log = () => {} } = {}) {
    Object.assign(this, { file: folder && join(folder, 'saves.json'), log, all: new Map(), due: null })
    let text = null
    try { text = this.file && readFileSync(this.file, 'utf8') } catch { /* none yet */ }
    if (!text) return
    try { for (const [wallet, s] of Object.entries(JSON.parse(text))) if (isAddress(wallet) && fine(s?.at)) this.all.set(wallet, { name: plain(s.name), look: tidy(s.look), at: s.at, when: +s.when || 0, fish: book(s.fish) }) } catch {
      // Never written over: somebody has to look at it.
      log('trouble', `${this.file} cannot be read; it is kept beside`); try { renameSync(this.file, this.file + '.broken-' + Date.now()) } catch { /* it may not be ours */ }
    }
  }
  of(wallet) { return this.all.get(wallet) ?? null }
  // `fish`: what it caught since the last time.
  keeps(wallet, { name, look, at, fish }, when) {
    if (!isAddress(wallet) || !fine(at)) return false
    const caught = this.all.get(wallet)?.fish ?? {}
    for (const [n, [times, cm]] of Object.entries(book(fish))) enters(caught, { n, cm }, times)
    // Who was here last stands last; the one who was away the longest makes room.
    this.all.delete(wallet); this.all.set(wallet, { name: plain(name), look: tidy(look), at: at.map(v => Math.round(v * 100) / 100), when: Math.round(when), fish: caught })
    if (this.all.size > MOST) this.all.delete(this.all.keys().next().value)
    if (this.file) this.due ??= setTimeout(() => this.writes(), WAIT)
    this.due?.unref?.()
    return true
  }
  // All of it beside the old one, which it then replaces.
  writes() {
    if (!this.due) return
    clearTimeout(this.due); this.due = null
    try { writeFileSync(this.file + '.new', JSON.stringify(Object.fromEntries(this.all)) + '\n'); renameSync(this.file + '.new', this.file) } catch (e) { this.log('trouble', 'what is saved: ' + e.message) }
  }
}
