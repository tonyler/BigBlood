import { PLOTS } from './world/plots.js'
import { NO, button, costs, el } from './land.js'

// The player's wallet: connect it, see what it holds, go there, sign out. One sheet for the menu, the title and the
// land office. Who has a wallet finds its looks, its place and its land again in every browser; the referee keeps them
// (server/saves.js), and playing needs none of it.
const MARK = 'sunvale.wallet', OUT = 'none'       // the address this browser is known by, or that it signed out on the title
const short = a => `${a.slice(0, 4)}…${a.slice(-4)}`
const purse = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3M4 7.5V17a2 2 0 0 0 2 2h14V8H6.5M20 11.5h-4.5a2 2 0 0 0 0 4H20"/></svg>'
const read = () => { try { return localStorage.getItem(MARK) } catch { return null } }

export class Account {
  // `inside()`: does one play already? `comes(saved)`: put these looks on and turn that way; `went()`: it stands somewhere else
  // now; `close()` shuts the sheet; `told()`: the name on the buttons is another one.
  constructor({ land, inside, comes, went, close, told }) {
    Object.assign(this, { land, inside, comes, went, close, told, busy: '', words: null, there: null, turn: 0, proof: null, mark: read() })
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
    const turn = ++this.turn
    this.busy = word; this.words = null; this.draws()
    let words
    try { words = [await does(await import('./wallet.js'), () => turn === this.turn), true] } catch (e) { words = [e.words ?? NO[e.message] ?? NO.nonsense, false] }
    if (turn !== this.turn) return
    this.words = words; this.busy = ''; this.draws()
  }
  // Some wallets say nothing when their window is shut. What one of them still answers after this counts no more.
  stops() { this.turn++; this.busy = ''; this.words = null; this.draws() }
  // `name`: one of the wallets that are there. First the number for the letter: without the referee nobody needs to be asked.
  connects(name) {
    return this.doing(`${name} asks you now…`, async (wallet, still) => {
      const { land } = this, proof = await wallet.signs(name, this.inside() ? await land.wants({ do: 'once' }) : await wallet.number(land.number))
      if (!still()) return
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
      this.proof = null; this.marks(this.up ? null : OUT); await wallet.leaves(); this.looks()
      return 'Disconnected. Everything waits with your wallet.'
    })
  }
  goes(p) { return this.doing('One moment…', async () => { await this.land.wants({ do: 'go', plot: p.id }); this.went(); this.close(); return '' }) }

  // To the referee: first the proof, then the question what was kept.
  async shows() {
    const { land, proof } = this
    if (proof) {
      let no = null
      try { await land.wants({ do: 'sign', ...proof }) } catch (e) { if (e.message === 'quiet') throw e; no = e }
      this.proof = null
      // A letter counts once. When only the answer to it was lost with the line, the wallet is there already.
      if (no && !(no.message === 'old letter' && (await land.wants({ do: 'look' })).book?.wallet === proof.address)) throw no
    }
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
    this.looks()
  }
  // Who is there; told again when another wallet wakes up.
  looks() {
    if (this.address) return
    import('./wallet.js').then(async w => {
      const sees = list => { const is = JSON.stringify(list = list.map(({ name, icon, last }) => ({ name, icon, last }))); if (is === this.list) return; this.list = is; this.there = list; this.ways = w.ways(); this.phone = w.phone(); if (!this.busy) this.draws() }
      sees(await w.wallets(async () => sees(await w.wallets())))
    }, () => { this.there ??= []; this.words = [NO.quiet, false]; this.draws() })
  }
  sees() { const { land } = this; return JSON.stringify([this.up, this.address, land.tokens, PLOTS.map(p => { const s = land.state(p); return s.mine ? 1 : s.here ? land.left(s) : 0 })]) }
  // The book was read again: drawn only when it says something else, so that no button goes away under a finger.
  learns() { if (this.root.isConnected && this.seen !== this.sees()) this.draws() }
  draws() {
    this.seen = this.sees()
    const { root, address, land } = this, at = document.activeElement, key = root.contains(at) ? at.dataset.key : null, own = el('div', 'lands')
    const one = (text, act, className, k) => { const b = button(text, act, className, k); b.disabled = !!this.busy; return b }
    // What was won on a Cup Night comes first (prizes.js).
    root.replaceChildren(...this.prize?.(one) ?? [])
    if (!address) {
      root.append(el('p', 'free', 'Playing is free and needs no wallet, a name is enough.'), el('p', '', 'With a wallet your land, your looks and the place where you stopped are there again on every device. Connecting costs nothing and moves nothing.'))
      this.picks(one)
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
    if (said.textContent) said.scrollIntoView({ block: 'nearest' })
    if (key) [...root.querySelectorAll('button,a')].find(b => b.dataset.key === key && !b.disabled)?.focus({ preventScroll: true })
  }
  // The wallets to choose from, or how to come by one.
  picks(one) {
    const { root, there, busy } = this
    if (!there) { root.append(el('p', 'fine', 'Looking for your wallet…')); return }
    const list = el('div', there.length ? 'wallets' : 'wallets ways'), many = there.length > 1
    if (many) root.append(el('h3', '', 'Which wallet?'))
    for (const w of there) {
      const b = one('', () => this.connects(w.name), !many || w.last ? 'lead' : '', 'wallet ' + w.name)
      b.append(this.face(w), el('span', '', many ? w.name : 'Connect ' + w.name), ...many && w.last ? [el('small', '', 'Used last')] : []); list.append(b)
    }
    if (!there.length) {
      root.append(el('p', '', this.phone ? 'Wallets on a phone have a browser of their own. Open the game in yours:' : 'There is no Solana wallet in this browser yet. Add one from its maker, it is free, then load this page again:'))
      for (const w of this.ways) { const a = el('a', 'get', w.name); Object.assign(a, { href: w.at, rel: 'noopener' }); if (!this.phone) a.target = '_blank'; a.dataset.key = 'way ' + w.name; list.append(a) }
    }
    root.append(list)
    if (busy) root.append(button('Stop waiting', () => this.stops(), 'stop', 'stop'))
  }
  // Its picture comes from the wallet itself: it is only ever shown as a picture, in a place of one size, and one that is none gets ours.
  face({ icon }) {
    const box = el('i', 'face'), plain = () => { box.innerHTML = purse }
    if (!icon) { plain(); return box }
    const img = el('img'); img.alt = ''; img.decoding = 'async'; img.onerror = plain; img.src = icon; box.append(img)
    return box
  }
}
