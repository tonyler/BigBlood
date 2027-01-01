import { PLOTS } from './world/plots.js'
import { NO, button, costs, el } from './land.js'

// The player's wallet: connect it, see what it holds, go there, sign out. One sheet for the menu, the title and the
// land office. Who has a wallet finds its looks, its place and its land again in every browser; the referee keeps them
// (server/saves.js), and playing needs none of it.
const MARK = 'sunvale.wallet', OUT = 'none'       // the address this browser is known by, or that it signed out on the title
const short = a => `${a.slice(0, 4)}…${a.slice(-4)}`
const read = () => { try { return localStorage.getItem(MARK) } catch { return null } }

export class Account {
  // `inside()`: does one play already? `comes(saved)`: put these looks on and turn that way; `went()`: it stands somewhere else
  // now; `close()` shuts the sheet; `told()`: the name on the buttons is another one.
  constructor({ land, inside, comes, went, close, told }) {
    Object.assign(this, { land, inside, comes, went, close, told, busy: '', words: null, there: null, link: '', proof: null, mark: read() })
    this.root = el('div', 'own account'); this.root.tabIndex = -1
    land.account = this
  }
  get up() { return this.inside() && this.land.up() }
  get address() { return this.inside() && this.land.book ? this.land.book.wallet ?? null : this.proof?.address ?? (this.mark === OUT ? null : this.mark) }
  get name() { return this.address ? 'Wallet ' + short(this.address) : 'Connect wallet' }
  marks(what) { this.mark = what; try { what ? localStorage.setItem(MARK, what) : localStorage.removeItem(MARK) } catch { /* then it is asked for again */ } this.told() }

  // One thing after the other: says what it waits for, then how it went.
  async doing(word, does) {
    if (this.busy) return
    this.busy = word; this.words = null; this.draws()
    try { this.words = [await does(await import('./wallet.js')), true] } catch (e) { this.words = [NO[e.message] ?? NO.nonsense, false] }
    this.busy = ''; this.draws()
  }
  connects() {
    return this.doing('Phantom asks you now…', async wallet => {
      if (!await wallet.there()) { this.there = false; this.link = wallet.inside(); throw Error('no phantom') }
      const { land } = this, proof = await wallet.signs(land.number, Math.round(land.book ? land.now : Date.now() / 1000))
      this.proof = proof
      // On the title there is nobody to show it to yet: it goes along when the game begins.
      if (!this.inside()) { this.told(); return 'Connected. Press Play, and it goes on where you were.' }
      await this.shows(); this.land.heard('buy')
      return 'Connected. Your land, looks and place stay with your wallet from now on.'
    })
  }
  leaves() {
    return this.doing('One moment…', async wallet => {
      if (this.up) await this.land.wants({ do: 'leave' })
      this.proof = null; this.marks(this.up ? null : OUT); await wallet.leaves()
      return 'Disconnected. Everything waits with your wallet.'
    })
  }
  goes(p) { return this.doing('One moment…', async () => { await this.land.wants({ do: 'go', plot: p.id }); this.went(); this.close(); return '' }) }

  // To the referee: first the proof, then the question what was kept.
  async shows() {
    const { land, proof } = this
    if (proof) { try { await land.wants({ do: 'sign', ...proof }) } catch (e) { if (e.message !== 'quiet') this.proof = null; throw e } this.proof = null }
    const m = await land.wants({ do: 'back' })
    this.marks(m.book.wallet)
    if (m.fish) this.land.fishes?.(m.fish)
    if (m.saved) this.comes(m.saved)
  }
  // At every new line. Answers what went wrong, in words, or nothing.
  async returns() {
    if (!this.proof && !this.mark) return ''
    try {
      if (!this.proof && this.mark === OUT) { await this.land.wants({ do: 'leave' }); this.marks(null) } else await this.shows()
    } catch (e) {
      if (e.message === 'quiet') return ''
      this.marks(null)
      if (e.message !== 'no wallet') return NO[e.message] ?? NO.nonsense
    } finally { this.draws() }
    return ''
  }

  // ---- What one sees ----
  // Opened anew: what was said before is old.
  opens() {
    this.words = null; if (this.up) this.land.asks({}); this.draws()
    if (this.there === null && !this.address) import('./wallet.js').then(async w => { this.there = await w.there(); this.link = w.inside(); this.draws() }, () => {})
  }
  sees() { const { land } = this; return JSON.stringify([this.up, this.address, land.tokens, PLOTS.map(p => { const s = land.state(p); return s.mine ? 1 : s.here ? land.left(s) : 0 })]) }
  // The book was read again: drawn only when it says something else, so that no button goes away under a finger.
  learns() { if (this.root.isConnected && this.seen !== this.sees()) this.draws() }
  draws() {
    this.seen = this.sees()
    const { root, address, land } = this, at = document.activeElement, key = root.contains(at) ? at.dataset.key : null, own = el('div', 'lands')
    const one = (text, act, className, k) => { const b = button(text, act, className, k); b.disabled = !!this.busy; return b }
    root.replaceChildren()
    if (!address) {
      root.append(el('p', '', 'Playing is free and needs no wallet, a name is enough.'), el('p', '', 'With a wallet your land, your looks and the place where you stopped are there again on every device. Connecting costs nothing and moves nothing.'))
      if (this.there === false) { const a = el('a', 'get', 'Open in Phantom'); a.href = this.link; a.rel = 'noopener'; a.dataset.key = 'link'; root.append(a, el('p', 'fine', 'There is no Phantom in this browser. On a phone this opens the game inside the Phantom app. On a computer, add Phantom from phantom.com and come back.')) }
      else root.append(one('Connect Phantom', () => this.connects(), 'lead', 'connect'))
    } else {
      const title = el('h3', '', short(address)); title.title = address; root.append(title)
      root.append(el('p', 'fine', this.inside() ? 'Your looks, your place and your land are kept with this wallet.' : 'Press Play, and it goes on where you were. Your land is in the menu of the game.'))
      if (this.up) {
        const mine = PLOTS.filter(p => { const s = land.state(p); return s.mine || s.here })
        root.append(el('h3', '', 'Your land'), own)
        for (const p of mine) { const s = land.state(p), b = one('', () => this.goes(p), '', p.id), go = el('b', '', 'Teleport'); b.append(el('span', '', p.name), ...s.here ? [el('small', '', s.until ? `for ${land.left(s) === 1 ? '1 day' : land.left(s) + ' days'}` : 'rented')] : [], go); own.append(b) }
        if (!mine.length) own.append(el('p', 'fine', 'No land yet. Home Turf, the land office in the village, has some.'))
        const has = el('p', 'fine'); has.append(costs(land.tokens, ' play tokens')); own.append(has)
      }
      root.append(one('Disconnect wallet', () => this.leaves(), '', 'leave'))
    }
    const said = el('p', 'said' + (this.words?.[1] ? ' good' : this.busy ? ' wait' : ''), this.busy || (this.words?.[0] ?? '')); said.setAttribute('role', 'status'); root.append(said)
    if (key) [...root.querySelectorAll('button,a')].find(b => b.dataset.key === key && !b.disabled)?.focus({ preventScroll: true })
  }
}
