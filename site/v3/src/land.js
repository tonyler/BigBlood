import { DAY, LONGEST, plot } from './game/land.js'
import { sol } from './game/chain.js'
import { PLOTS } from './world/plots.js'
import { HIGH, WIDE, claims, paper, where } from './landmap.js'
import { stepTo } from './menu.js'

// The land office on the screen: every plot as a card, and what there is to say about the chosen one. Whose the land is stands
// on Solana; the referee reads it there (server/land.js), and this only asks and shows the answer. What one may do with it, to
// buy, to rent, to offer and to pay, is fetched with the first answer (deedsheet.js).
const { ceil, max, min } = Math
export const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
export const button = (text, act, className = '', key = text) => { const b = el('button', className, text); b.onclick = act; b.dataset.key = key; return b }
export const days = n => n === 1 ? '1 day' : n + ' days'
export const cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>'
export const money = (n, after = '') => `${sol(n)} test SOL${after}`
export const short = a => `${a.slice(0, 4)}…${a.slice(-4)}`
const USES = { residential: 'For a home and its garden', commercial: 'For a shop, a café or a stage', community: 'For a hall, a team or a garden for everybody' }
// Colours on the map: what is on offer, what somebody has, and what is one's own.
const PAINT = { B: '#f6c927', C: '#f0905a', D: '#8d8494', mine: '#5fb457' }
const TABS = { 'All plots': () => true, 'For sale': s => s.kind !== 'D' && s.sale !== null && !s.mine, 'To rent': s => s.kind !== 'D' && s.rent !== null && !s.mine, 'Yours': s => s.mine || s.here }
const EMPTY = { 'For sale': 'Nothing is for sale at the moment.', 'To rent': 'Nothing is to rent at the moment.', 'Yours': 'No land yet. Pick a plot you like, and it can be yours in a minute.' }
export const NO = {
  crowd: 'So many new wallets have come from your internet connection today that no more can. Tomorrow it goes on.',
  nonsense: 'That did not work. Try it once more.', yours: 'It is yours already.', let: 'Somebody rents it at the moment.', gone: 'It is not on offer any more.', changed: 'The price has just changed. Have another look.',
  long: `Nobody can rent for more than ${LONGEST} days ahead.`, 'not yours': 'It is not yours.',
  'no room': 'There is no room for it there: it goes over the rope, or too high.', full: 'Six things stand there already. Pack one of them away first.', many: 'You have built as much as anybody may. Throw something away first.', 'too much': 'That is more than this plot can hold. Make it simpler.', faulty: 'The office could not read some of its pieces.',
  'no wallet': 'Connect your wallet first.', 'not signed': 'The office could not read the signature. Connect once more.', 'old letter': 'That letter was used already, or waited too long. Connect once more.', 'old page': 'There is a newer Sunvale. Load this page again, then connect.', refused: 'You said no in the wallet. Nothing happened.', wallet: 'The wallet did not answer. Open it and try again.', open: 'Your wallet has a window open already. Look there first.',
  'no wallets': '', 'no account': 'This wallet showed no Solana account. Choose one in it and try again.', 'other letter': 'This wallet signed another text than ours, so it does not count. Try another wallet.',
  'no devnet': 'This wallet does not know Devnet, the play network of Solana.', 'no pay': 'This wallet cannot do that here. Try another one.', 'other wallet': 'The wallet shows another account now. Connect once more.', 'not now': 'Not from here. Leave the game you are in first.', busy: 'One thing after the other, please. Try again in a moment.', quiet: 'The office does not answer. Try again in a moment.'
}
// The number that shows whose land it is. Only this browser has it: whoever has it, has the land.
const KEY = 'sunvale-land'
const secret = () => {
  try { const old = localStorage.getItem(KEY); if (/^[0-9a-f]{32}$/.test(old)) return old } catch { /* private windows may refuse */ }
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(KEY, fresh) } catch { /* then it lasts as long as the page */ }
  return fresh
}

export class Land {
  // `send(m)` asks the referee, `up()` tells whether there is one; `trunks()`: the trees of the valley, for the maps.
  constructor(root, { send, up, trunks, open, close, builds = null, heard = () => {}, learns = () => {} }) {
    Object.assign(this, { root, send, up, trunks, told: open, closed: close, builds, heard, learns })
    this.open = false; this.tab = 'All plots'; this.plot = PLOTS[0]; this.book = null; this.words = null; this.n = 0; this.waits = null; this.last = -1e9
    this.maps = new Map(); this.todo = []; this.sure = ''; this.days = 7; this.offer = null
    this.answers = new Map(); this.account = null; this.purse = false      // the wallet (account.js), and whether it is shown here
  }
  show(id) {
    const p = plot(id)
    if (p) { this.plot = p; this.tab = 'All plots' }
    this.open = true; this.root.hidden = false; this.words = null; this.fresh()
    this.purse = false; this.told(); this.asks({}); this.draw()
    const card = this.root.querySelector('.card[aria-pressed=true]')
    card?.focus({ preventScroll: true }); card?.scrollIntoView({ block: 'center' })
  }
  // `on`: another sheet comes in its place.
  hide(on) { if (!this.open) return; this.open = false; this.root.hidden = true; document.activeElement?.blur?.(); if (!on) this.closed() }
  key(a) {
    if (a.code === 'Escape') { a.preventDefault(); this.hide(); return }
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[a.code]
    if (step) { a.preventDefault(); stepTo([this.root], step) }
  }
  // What the shown plot is like for this player, also when the book says nothing about it.
  state(p) { return { kind: 'D', sale: null, rent: null, owner: null, ...this.book?.plots[p.id] } }
  get now() { return this.book ? this.book.now + (performance.now() - this.read) / 1000 : 0 }

  get number() { return this.secret ??= secret() }

  // ---- To the office and back ----
  asks(what) {
    this.last = performance.now()
    if (!this.up()) return
    this.send({ t: 'land', n: ++this.n, key: this.number, do: 'look', ...what })
    if (what.do) { this.waits = { n: this.n, until: this.last + 6000 }; this.words = null; this.draw() }
  }
  hears(m) {
    // All that is done with land, and every payment, is in a sheet of its own.
    if (m.book?.chain && !this.chained) { import('./deedsheet.js').then(d => { d.turns(this); this.hears(m) }, () => {}); return }
    this.answers.get(m.n)?.(m); this.answers.delete(m.n)
    if (m.book) { this.book = m.book; this.read = performance.now(); this.learns() }
    if (this.waits?.n === m.n) {
      this.waits = null; this.sure = ''
      this.words = m.no ? [NO[m.no] ?? NO.nonsense, false] : null
      this.draw()
    }
  }
  // Asks and waits for the answer; what the office refuses is thrown, as one word.
  wants(what, seconds = 8) {
    return new Promise((yes, no) => {
      if (!this.up()) return no(Error('quiet'))
      let n, again = 0
      const late = setTimeout(() => { this.answers.delete(n); clearTimeout(again); no(Error('quiet')) }, seconds * 1000)
      // Whoever asks a lot at once is told to wait a little: that much the page does by itself.
      const asks = tries => {
        n = ++this.n
        this.answers.set(n, m => { if (m.no === 'busy' && tries) { again = setTimeout(asks, 1500, tries - 1); return } clearTimeout(late); m.no ? no(Error(m.no)) : yes(m) })
        this.send({ t: 'land', n, key: this.number, ...what })
      }
      asks(4)
    })
  }
  left(s) { return max(1, ceil((s.until - this.now) / DAY - 0.01)) }
  // Every picture: ask again now and then, and show what has changed.
  update() {
    if (!this.open) return
    const t = performance.now()
    if (t > this.waits?.until) { this.waits = null; this.words = [NO.quiet, false]; this.draw() }
    if (t - this.last > 5000) this.asks({})
    if (this.seen !== this.sees()) this.draw()
    // The maps, a few lines at a time.
    for (const work = this.todo; work.length && performance.now() - t < 5;) if (work[0].next().done) work.shift()
  }
  sees() { return JSON.stringify([this.up(), this.book?.wallet, this.book?.plots, PLOTS.map(p => this.book?.plots[p.id]?.until && this.left(this.state(p)))]) }

  // ---- What one sees ----
  // Buttons are drawn anew with everything else; whoever stood on one stands on it again.
  draw() {
    this.seen = this.sees()
    const at = document.activeElement, key = this.root.contains(at) ? at.dataset.key : null, top = this.list?.scrollTop, left = this.list?.scrollLeft, low = this.box?.scrollTop
    const head = el('header'), name = el('div', 'name'), tabs = el('div', 'tabs'), body = el('div', 'body'), list = this.list = el('div', 'cards')
    name.append(el('strong', '', 'Home Turf'), el('span', '', 'Land to buy and to rent, for test money'))
    for (const t of Object.keys(TABS)) { const b = button(t, () => { this.tab = t; const some = this.some(); if (some.length && !some.includes(this.plot)) this.picks(some[0]); this.draw() }); b.setAttribute('aria-pressed', t === this.tab); tabs.append(b) }
    const purse = button('', () => { this.purse = !this.purse; this.words = null; if (this.purse) this.account.opens(); this.draw() }, 'purse', 'purse'), shut = button('', () => this.hide(), 'close', 'close')
    purse.textContent = this.book?.wallet ? short(this.book.wallet) : 'Wallet'; purse.title = 'Your wallet'; purse.setAttribute('aria-pressed', this.purse)
    shut.innerHTML = cross; shut.title = 'Back to the village'; shut.setAttribute('aria-label', 'Close')
    head.append(name, tabs, purse, shut)
    if (this.up()) {
      for (const p of this.some()) list.append(this.card(p))
      if (!list.childElementCount) list.append(el('p', 'none', EMPTY[this.tab]))
      if (this.tab === 'All plots') list.append(el('p', 'none', 'All other land, the roads, the village, the beaches, woods and mountains, belongs to everybody. Nobody can ever buy or rent it.'))
    } else list.append(el('p', 'none', 'The office is closed: this valley has no connection at the moment. All land stays with whoever has it. Come back in a while.'))
    body.append(list, this.box = this.purse ? this.shows() : this.detail())
    this.root.replaceChildren(head, body)
    list.scrollTop = top; list.scrollLeft = left; this.box.scrollTop = low
    if (this.words) this.box.querySelector('.said')?.scrollIntoView({ block: 'nearest' })
    if (key) [...this.root.querySelectorAll('button')].find(b => b.dataset.key === key && !b.disabled)?.focus({ preventScroll: true })
  }
  some() { return PLOTS.filter(p => TABS[this.tab](this.state(p))) }
  fresh() { this.sure = ''; this.offer = null }
  picks(p) { this.plot = p; this.words = null; this.fresh() }
  card(p) {
    const s = this.state(p), foot = el('span', 'foot'), [a, b, c, d] = p.at
    const card = button('', () => { if (this.plot === p && !this.purse) return; this.purse = false; this.picks(p); this.draw() }, 'card', p.id)
    card.setAttribute('aria-pressed', p === this.plot)
    foot.append(el('span', 'size', `${c - a} × ${d - b} m`))
    const day = s.here || s.sale === null, n = day ? s.rent : s.sale, offered = n !== null && (s.here || s.kind !== 'D')
    foot.append(el('span', offered ? 'costs' : 'size', offered ? `${sol(n)} SOL${day ? ' a day' : ''}` : s.guest !== undefined ? 'rented out' : 'not on offer'))
    card.append(this.map(p), el('span', 'title', p.name), foot)
    if (s.mine) card.append(el('span', 'badge wait', 'Yours')); else if (s.here) card.append(el('span', 'badge wait', `Yours for ${days(this.left(s))}`)); else if (s.owner !== null) card.append(el('span', 'badge', s.owner ? `${s.owner}’s` : 'Taken'))
    return card
  }
  // The paper lies ready after the first time; the names on it change.
  map(p) {
    const to = el('canvas'), ready = this.maps.get(p)
    const fill = from => { const g = to.getContext('2d'); g.drawImage(from, 0, 0); claims(g, p, q => { const s = this.state(q); return PAINT[s.mine || s.here ? 'mine' : s.kind] }) }
    to.width = WIDE; to.height = HIGH; to.setAttribute('role', 'img'); to.setAttribute('aria-label', `Map of ${p.name}`)
    if (ready?.done) fill(ready.canvas)
    else if (ready) ready.wants.push(fill)
    else {
      const one = { canvas: el('canvas'), wants: [fill], done: false }, work = paper(p, one.canvas, this.trunks())
      this.maps.set(p, one)
      const all = (function* () { yield* work; one.done = true; for (const f of one.wants) f(one.canvas); one.wants = [] })()
      // The chosen one before all others.
      p === this.plot ? this.todo.splice(1, 0, all) : this.todo.push(all)
    }
    return to
  }
  // Who one is here, and what one has.
  shows() { const box = el('div', 'detail'); box.append(el('h2', '', 'Your wallet'), this.account.root); return box }
  said() { const said = el('p', 'said' + (this.words?.[1] ? ' good' : ''), this.waits ? 'One moment…' : this.words?.[0] ?? ''); said.setAttribute('role', 'status'); return said }
  detail() {
    const p = this.plot, s = this.state(p), box = el('div', 'detail'), [a, b, c, d] = p.at, facts = el('ul', 'facts')
    for (const f of [USES[p.zone], `${c - a} × ${d - b} m, up to ${p.high} m high`, where(p)]) facts.append(el('li', '', f))
    const held = s.mine ? s.guest !== undefined ? `Yours. ${s.guest || 'Somebody'} rents it for ${days(this.left(s))} more.` : s.sale === null && s.rent === null ? 'Yours, and not on offer.' : 'Yours, and on offer.'
      : s.here ? `Yours to use for ${days(this.left(s))} more.` : s.guest !== undefined ? `${s.guest || 'Somebody'} rents it for ${days(this.left(s))} more.` : s.owner === null ? s.sale === null && s.rent === null ? 'The village has not put it on offer yet.' : 'Offered by the village.' : s.kind === 'D' ? `Belongs to ${s.owner || 'somebody'}, and is not on offer.` : `Offered by ${s.owner || 'its owner'}.`
    box.append(this.map(p), el('h2', '', p.name), facts, el('p', 'held', held))
    const go = el('div', 'deal')
    if (this.up()) {
      if (this.builds && (s.mine ? s.guest === undefined : s.here)) go.append(button('Build on it', () => this.builds(p.id), 'lead', 'build'))
      this.trades?.(go, s)
    }
    go.append(this.said())
    box.append(go)
    return box
  }
  // A number between less and more. Holding a button goes on.
  counter(text, key, turn) {
    const row = el('div', 'counter'), side = (sign, word, way) => { const b = button(sign, () => { turn(way); this.words = null; this.sure = ''; this.draw() }, '', key + word); b.setAttribute('aria-label', key + ':' + word); return b }
    row.append(side('−', ' less', -1), text, side('+', ' more', 1))
    return row
  }
}
