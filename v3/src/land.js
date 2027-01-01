import { DAY, LONGEST, START, plot } from './game/land.js'
import { PLOTS } from './world/plots.js'
import { HIGH, WIDE, claims, paper, steps, where } from './landmap.js'
import { stepTo } from './menu.js'
import { RATE, letter } from './game/chain.js'

// The land office on the screen: every plot as a card, and what one may do with the chosen one.
// The book is kept by the referee (server/land.js); this only asks and shows the answer. A price is only
// ever paid when the book still says the same as the screen.
const { ceil, max, min } = Math
export const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
export const button = (text, act, className = '', key = text) => { const b = el('button', className, text); b.onclick = act; b.dataset.key = key; return b }
const days = n => n === 1 ? '1 day' : n + ' days'
export const cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>'
const paw = '<svg class="token" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 12.3q4.3 2.9 2.3 5-2.3 1-4.6 0-2-2.1 2.3-5zM7.3 11.2h.1M10.3 8.3h.1M13.7 8.3h.1M16.7 11.2h.1"/></svg>'
const huahua = n => (n * RATE).toLocaleString('en-GB') + ' HUAHUA'
export const costs = (n, after = '') => { const s = el('span', 'costs'); s.innerHTML = paw; s.append(n.toLocaleString('en-GB') + after); return s }
const USES = { residential: 'For a home and its garden', commercial: 'For a shop, a café or a stage', community: 'For a hall, a team or a garden for everybody' }
// Colours on the map: what is on offer, what somebody has, and what is one's own.
const PAINT = { B: '#f6c927', C: '#f0905a', D: '#8d8494', mine: '#5fb457' }
const TABS = { 'All plots': () => true, 'For sale': s => s.kind !== 'D' && s.sale !== null && !s.mine, 'To rent': s => s.kind !== 'D' && s.rent !== null && !s.mine, 'Yours': s => s.mine || s.here }
const EMPTY = { 'For sale': 'Nothing is for sale at the moment.', 'To rent': 'Nothing is to rent at the moment.', 'Yours': 'No land yet. Pick a plot you like, and it can be yours in a minute.' }
export const NO = {
  purses: 'So many have begun at your internet connection today that no more can. Tomorrow it goes on.',
  nonsense: 'That did not work. Try it once more.', yours: 'It is yours already.', let: 'Somebody rents it at the moment.', gone: 'It is not on offer any more.', changed: 'The price has just changed. Have another look.',
  poor: 'You do not have enough tokens for that.', long: `Nobody can rent for more than ${LONGEST} days ahead.`, 'not yours': 'It is not yours.', held: 'Somebody is paying for it at this moment. Look again in three minutes.', late: 'It came too late, somebody was faster. You get it back in play tokens, from another player as far as they have them.', spent: 'This browser has spent more tokens than your wallet has left, so the two cannot be put together yet.',
  'no room': 'There is no room for it there: it goes over the rope, or too high.', full: 'Six things stand there already. Pack one of them away first.', many: 'You have built as much as anybody may. Throw something away first.', 'too much': 'That is more than this plot can hold. Make it simpler.', faulty: 'The office could not read some of its pieces.',
  unpaid: 'The network has not seen the payment yet. The office keeps looking.', wrong: 'That payment does not fit.', 'no order': 'The office knows nothing of that payment.', away: 'The test network does not answer. Try again in a moment.', 'not sent': 'The network did not take the payment. Nothing was paid.',
  'tokens only': 'Its owner has no wallet, so it costs play tokens.', 'no wallet': 'Sign in with your wallet first.', 'not signed': 'The office could not read the signature. Try it once more.', refused: 'You said no in the wallet. Nothing happened.', wallet: 'The wallet did not answer. Open it and try again.',
  'no keplr': 'There is no Keplr in this browser.', 'other wallet': 'The wallet shows another account now. Sign in again with that one.', 'no coins': 'Not enough test HUAHUA in the wallet for that.', 'no gift': 'The network gives nothing right now. Try again later.', busy: 'One thing after the other, please. Try again in a moment.', quiet: 'The office does not answer. Try again in a moment.'
}
// The number that shows whose land it is. Only this browser has it: whoever has it, has the land.
const KEY = 'sunvale-land', PAID = 'sunvale-land-paid'
const short = a => `${a.slice(0, 13)}…${a.slice(-5)}`
const secret = () => {
  try { const old = localStorage.getItem(KEY); if (/^[0-9a-f]{32}$/.test(old)) return old } catch { /* private windows may refuse */ }
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(KEY, fresh) } catch { /* then it lasts as long as the page */ }
  return fresh
}

export class Land {
  // `send(m)` asks the referee, `up()` tells whether there is one; `trunks()`: the trees of the valley, for the maps.
  constructor(root, { send, up, trunks, open, close, builds = null, heard = () => {} }) {
    Object.assign(this, { root, send, up, trunks, told: open, closed: close, builds, heard })
    this.open = false; this.tab = 'All plots'; this.plot = PLOTS[0]; this.book = null; this.words = null; this.n = 0; this.waits = null; this.last = -1e9
    this.maps = new Map(); this.todo = []; this.sure = ''; this.days = 7; this.offer = null
    this.answers = new Map(); this.account = false; this.coins = false; this.busy = ''; this.has = null; this.keplr = null
  }
  show(id) {
    const p = plot(id)
    if (p) { this.plot = p; this.tab = 'All plots' }
    this.open = true; this.root.hidden = false; this.words = null; this.fresh()
    this.account = false; this.told(); this.asks({}); this.draw(); this.again()
    this.root.querySelector('.card[aria-pressed=true]')?.focus({ preventScroll: true })
    this.root.querySelector('.card[aria-pressed=true]')?.scrollIntoView({ block: 'center' })
  }
  // `on`: another sheet comes in its place.
  hide(on) { if (!this.open) return; this.open = false; this.root.hidden = true; document.activeElement?.blur?.(); if (!on) this.closed() }
  key(a) {
    if (a.code === 'Escape') { a.preventDefault(); this.hide(); return }
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[a.code]
    if (step) { a.preventDefault(); stepTo([this.root], step) }
  }
  // What the shown plot is like for this player, also when the book says nothing about it.
  state(p) { return { kind: 'B', sale: p.buy, rent: p.day, owner: null, ...this.book?.plots[p.id] } }
  get tokens() { return this.book?.tokens ?? START }
  get now() { return this.book ? this.book.now + (performance.now() - this.read) / 1000 : 0 }

  // ---- To the office and back ----
  asks(what) {
    this.last = performance.now()
    if (!this.up()) return
    this.send({ t: 'land', n: ++this.n, key: this.secret ??= secret(), do: 'look', ...what })
    if (what.do) { this.waits = { n: this.n, until: this.last + 6000 }; this.words = null; this.draw() }
  }
  hears(m) {
    this.answers.get(m.n)?.(m); this.answers.delete(m.n)
    if (m.book) { this.book = m.book; this.read = performance.now() }
    if (this.waits?.n === m.n) {
      this.waits = null; this.sure = ''
      this.words = m.no ? [NO[m.no] ?? NO.nonsense, false] : [this.praise(m.done), true]
      if (!m.no) { this.fresh(); this.heard(m.done) }
      this.draw()
    }
  }
  // ---- With a wallet ----
  // Asks and waits for the answer; what the office refuses is thrown, as one word.
  wants(what, seconds = 8) {
    return new Promise((yes, no) => {
      if (!this.up()) { no(Error('quiet')); return }
      let n, again = 0
      const late = setTimeout(() => { this.answers.delete(n); clearTimeout(again); no(Error('quiet')) }, seconds * 1000)
      // Whoever asks a lot at once is told to wait a little: that much the page does by itself.
      const asks = tries => {
        n = ++this.n
        this.answers.set(n, m => { if (m.no === 'busy' && tries) { again = setTimeout(asks, 1500, tries - 1); return } clearTimeout(late); m.no ? no(Error(m.no)) : yes(m) })
        this.send({ t: 'land', n, key: this.secret ??= secret(), ...what })
      }
      asks(4)
    })
  }
  // One thing after the other: says what it waits for, then how it went.
  async doing(word, does) {
    if (this.busy) return
    this.busy = word; this.words = null; this.draw()
    try { this.words = [await does(await import('./wallet.js')), true] } catch (e) { this.words = [NO[e.message] ?? NO.nonsense, false] }
    this.busy = ''; this.sure = ''; this.draw()
  }
  says(word) { this.busy = word; this.draw() }
  signs() {
    return this.doing('Keplr asks you now…', async wallet => {
      if (!await wallet.there()) { this.keplr = false; throw Error('no keplr') }
      const at = Math.round(this.now), { address, ...proof } = await wallet.signs(letter(this.book.you, at))
      await this.wants({ do: 'sign', at, ...proof })
      this.has = null; this.counts(); this.heard('buy')
      return 'Signed in. Your land stays with your wallet.'
    })
  }
  leaves() { return this.doing('One moment…', async () => { await this.wants({ do: 'leave' }); this.coins = false; return 'Signed out. Your land waits with your wallet.' }) }
  gift() { return this.doing('The network packs your present…', async wallet => { await this.counts(); const before = this.has ?? 0; await wallet.gift(this.book.wallet); for (let i = 0; i < 10 && (this.has ?? 0) <= before; i++) { await new Promise(r => setTimeout(r, 1500)); await this.counts() } if ((this.has ?? 0) <= before) throw Error('no gift'); return 'Your test HUAHUA is there.' }) }
  async counts() { const a = this.book?.wallet; if (a) try { this.has = await (await import('./wallet.js')).has(a) } catch { /* then without */ } if (this.open) this.draw() }
  pays(what) {
    const { name } = this.plot
    return this.doing('Keplr asks you now…', async wallet => {
      const { order } = await this.wants({ do: 'order', plot: this.plot.id, ...what })
      const tx = await wallet.pays(order, tx => { try { tx ? localStorage.setItem(PAID, JSON.stringify([order.code, tx, name])) : localStorage.removeItem(PAID) } catch { /* then it is not asked again */ } })
      this.says('Paid. The office checks the network…')
      return this.arrives(order.code, tx, name)
    })
  }
  async arrives(code, tx, name) {
    let kept = false
    try { const m = await this.wants({ do: 'paid', code, tx }, 60); this.fresh(); this.heard('buy'); return m.did === 'rent' ? `Paid, and ${name} is yours for now.` : `Paid, and ${name} is yours. Welcome home!` }
    catch (e) { kept = ['unpaid', 'quiet', 'busy'].includes(e.message); throw e }
    finally { if (!kept) try { localStorage.removeItem(PAID) } catch { /* no matter */ } this.counts() }
  }
  // A payment whose answer never came, because the page was closed or the line was down.
  async again() {
    let open = null
    try { open = JSON.parse(localStorage.getItem(PAID)) } catch { /* none */ }
    if (!Array.isArray(open) || this.busy) return
    await this.doing('The office looks for your payment…', async () => { for (let i = 0; i < 20 && !this.book; i++) await new Promise(r => setTimeout(r, 200)); return this.arrives(...open) })
  }
  praise(done) { const { name } = this.plot, s = this.state(this.plot); return done === 'buy' ? `${name} is yours. Welcome home!` : done === 'rent' ? `${name} is yours for ${days(this.left(s))}.` : s.sale === null && s.rent === null ? `${name} is off the market.` : `${name} is on offer.` }
  left(s) { return max(1, ceil((s.until - this.now) / DAY - 0.01)) }
  // Every picture: ask again now and then, and show what has changed.
  update() {
    if (!this.open) return
    const t = performance.now()
    if (this.waits && t > this.waits.until) { this.waits = null; this.words = [NO.quiet, false]; this.draw() }
    if (t - this.last > 5000) this.asks({})
    if (this.seen !== this.sees()) this.draw()
    // The maps, a few lines at a time.
    for (const work = this.todo; work.length && performance.now() - t < 5;) if (work[0].next().done) work.shift()
  }
  sees() { return JSON.stringify([this.up(), this.book?.tokens, this.book?.wallet, this.book?.chain, this.book?.plots, PLOTS.map(p => this.book?.plots[p.id]?.until && this.left(this.state(p)))]) }

  // ---- What one sees ----
  // Buttons are drawn anew with everything else; whoever stood on one stands on it again.
  draw() {
    this.seen = this.sees()
    const at = document.activeElement, key = this.root.contains(at) ? at.dataset.key : null, top = this.list?.scrollTop, low = this.box?.scrollTop
    const head = el('header'), name = el('div', 'name'), tabs = el('div', 'tabs'), body = el('div', 'body'), list = this.list = el('div', 'cards')
    name.append(el('strong', '', 'Home Turf'), el('span', '', 'Land to buy and to rent, for play tokens'))
    for (const t of Object.keys(TABS)) { const b = button(t, () => { this.tab = t; const some = this.some(); if (some.length && !some.includes(this.plot)) this.picks(some[0]); this.draw() }); b.setAttribute('aria-pressed', t === this.tab); tabs.append(b) }
    const purse = button('', () => { this.account = !this.account; this.words = null; if (this.account) { this.counts(); this.looks() } this.draw() }, 'purse', 'purse'), shut = button('', () => this.hide(), 'close', 'close')
    purse.append(costs(this.tokens)); purse.title = 'Your purse'; purse.setAttribute('aria-pressed', this.account)
    shut.innerHTML = cross; shut.title = 'Back to the village'; shut.setAttribute('aria-label', 'Close')
    head.append(name, tabs, purse, shut)
    if (this.up()) {
      for (const p of this.some()) list.append(this.card(p))
      if (!list.childElementCount) list.append(el('p', 'none', EMPTY[this.tab]))
      if (this.tab === 'All plots') list.append(el('p', 'none', 'All other land, the roads, the village, the beaches, woods and mountains, belongs to everybody. Nobody can ever buy or rent it.'))
    } else list.append(el('p', 'none', 'The office is closed: this valley has no connection at the moment. All land stays with whoever has it. Come back in a while.'))
    body.append(list, this.box = this.account ? this.purse() : this.detail())
    this.root.replaceChildren(head, body)
    if (top) list.scrollTop = top
    if (low) this.box.scrollTop = low
    if (this.words) this.box.querySelector('.said')?.scrollIntoView({ block: 'nearest' })
    if (key) [...this.root.querySelectorAll('button')].find(b => b.dataset.key === key && !b.disabled)?.focus({ preventScroll: true })
  }
  some() { return PLOTS.filter(p => TABS[this.tab](this.state(p))) }
  fresh() { this.sure = ''; this.offer = null }
  picks(p) { this.plot = p; this.words = null; this.fresh() }
  card(p) {
    const s = this.state(p), foot = el('span', 'foot'), [a, b, c, d] = p.at
    const card = button('', () => { if (this.plot === p && !this.account) return; this.account = false; this.picks(p); this.draw() }, 'card', p.id)
    card.setAttribute('aria-pressed', p === this.plot)
    foot.append(el('span', 'size', `${c - a} × ${d - b} m`))
    if (s.here && s.rent !== null) foot.append(costs(s.rent, ' a day')); else if (s.kind === 'D') foot.append(el('span', 'size', s.guest !== undefined ? 'rented out' : 'not on offer')); else foot.append(s.sale === null ? costs(s.rent, ' a day') : costs(s.sale))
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
  async looks() { if (this.keplr === null) { this.keplr = await (await import('./wallet.js')).there(); this.draw() } }
  // Who one is here, and what one has.
  purse() {
    const box = el('div', 'detail'), wallet = this.book?.wallet, facts = el('ul', 'facts'), go = el('div', 'deal'), fact = (...what) => { const li = el('li'); li.append(...what); facts.append(li) }
    fact(costs(this.tokens, ' play tokens'))
    if (wallet) { fact(this.has === null ? 'Counting your test HUAHUA…' : this.has.toLocaleString('en-GB') + ' test HUAHUA'); fact(short(wallet)) }
    box.append(el('h2', '', 'Your purse'), facts)
    if (wallet) box.append(el('p', '', 'Your land stays with your wallet. Sign in with it on any device and all of it is there.'), el('p', 'short', 'Tokens and test HUAHUA are for playing. They are free and worth no money.'))
    else box.append(el('p', '', 'To play you need no wallet. Your tokens and your land are kept in this browser, and only here.'), el('p', '', 'Sign in with Keplr and your land stays with your wallet, on every device. Signing costs nothing.'))
    if (this.up()) {
      const one = (word, act, lead) => { const b = button(word, act, lead ? 'lead' : ''); b.disabled = !!this.busy; go.append(b) }
      if (wallet) { if (this.book.chain) one('Get free test HUAHUA', () => this.gift(), this.has !== null && this.has < RATE * 100); one('Sign out', () => this.leaves()) }
      else if (this.keplr === false) { const a = el('a', 'get', 'Get Keplr'); a.href = 'https://www.keplr.app/get'; a.target = '_blank'; a.rel = 'noopener'; go.append(el('p', 'short', 'There is no Keplr in this browser. On a phone, open this page inside the Keplr app.'), a) }
      else one('Sign in with Keplr', () => this.signs(), true)
    }
    go.append(this.said()); box.append(go)
    return box
  }
  said() { const said = el('p', 'said' + (this.words?.[1] ? ' good' : this.busy ? ' wait' : ''), this.busy || (this.waits ? 'One moment…' : this.words?.[0] ?? '')); said.setAttribute('role', 'status'); return said }
  // With test HUAHUA one pays only for land of the game, or of somebody who has a wallet too.
  payable(s) { return !!(this.book?.wallet && this.book.chain && (s.owner === null || s.coins)) }
  get dear() { return this.coins && this.payable(this.state(this.plot)) }
  price(n) { return this.dear ? el('span', 'costs', huahua(n)) : costs(n) }
  detail() {
    const p = this.plot, s = this.state(p), box = el('div', 'detail'), [a, b, c, d] = p.at, facts = el('ul', 'facts')
    for (const f of [USES[p.zone], `${c - a} × ${d - b} m, up to ${p.high} m high`, where(p)]) facts.append(el('li', '', f))
    const held = s.mine ? s.guest !== undefined ? `Yours. ${s.guest || 'Somebody'} rents it for ${days(this.left(s))} more.` : s.sale === null && s.rent === null ? 'Yours, and not on offer.' : 'Yours, and on offer.'
      : s.here ? `Yours to use for ${days(this.left(s))} more.` : s.guest !== undefined ? `${s.guest || 'Somebody'} rents it for ${days(this.left(s))} more.` : s.owner === null ? 'Offered by the village.' : s.kind === 'D' ? `Belongs to ${s.owner || 'somebody'}, and is not on offer.` : `Offered by ${s.owner || 'its owner'}.`
    box.append(this.map(p), el('h2', '', p.name), facts, el('p', 'held', held))
    const go = el('div', 'deal')
    if (this.up()) {
      if (this.builds && (s.mine ? s.guest === undefined : s.here)) go.append(button('Build on it', () => this.builds(p.id), 'lead', 'build'))
      if (s.mine) this.offers(go, s)
      else {
        if (this.payable(s) && (s.kind !== 'D' || s.here)) {
          const with_ = el('div', 'with'); with_.setAttribute('role', 'group'); with_.setAttribute('aria-label', 'Pay with')
          for (const [word, on] of [['Play tokens', false], ['Test HUAHUA', true]]) { const b = button(word, () => { this.coins = on; this.sure = ''; this.words = null; if (on) this.counts(); this.draw() }); b.setAttribute('aria-pressed', this.coins === on); with_.append(b) }
          go.append(with_)
        }
        if (s.rent !== null && (s.kind !== 'D' || s.here)) this.rents(go, s)
        if (s.sale !== null && s.kind !== 'D') this.buys(go, s)
      }
    }
    if (s.mine && !this.book?.wallet) go.append(el('p', 'short', 'Kept in this browser only. Your purse, up there, can keep it for good.'))
    go.append(this.said())
    box.append(go)
    return box
  }
  // A number between less and more. Holding a button goes on.
  counter(text, key, turn) {
    const row = el('div', 'counter'), less = button('−', null, '', key + ' less'), more = button('+', null, '', key + ' more')
    less.setAttribute('aria-label', key + ': less'); more.setAttribute('aria-label', key + ': more')
    for (const [b, way] of [[less, -1], [more, 1]]) b.onclick = () => { turn(way); this.words = null; this.sure = ''; this.draw() }
    row.append(less, text, more)
    return row
  }
  // Tokens leave the purse only at the second word.
  deal(key, word, again, what, lead) {
    const b = button('', () => { if (this.waits || this.busy) return; if (this.dear) { const { do: does, ...rest } = what(); this.pays({ what: does, ...rest }) } else if (this.sure !== key) { this.sure = key; this.words = null; this.draw() } else this.asks(what()) }, this.sure === key || lead ? 'lead' : '', key)
    b.append(...(this.sure === key ? again : word))
    b.disabled = !!this.waits || !!this.busy
    return b
  }
  buys(go, s) {
    const p = this.plot, short = !this.dear && this.tokens < s.sale, b = this.deal('buy', ['Buy it for ', this.price(s.sale)], ['Yes, buy it for ', this.price(s.sale)], () => ({ do: 'buy', plot: p.id, price: s.sale }), true)
    if (short) { b.disabled = true; go.append(b, el('p', 'short', `You need ${(s.sale - this.tokens).toLocaleString('en-GB')} tokens more to buy it.`)) } else go.append(b)
  }
  rents(go, s) {
    const p = this.plot, most = s.here ? LONGEST - this.left(s) : LONGEST
    if (most < 1) { go.append(el('p', 'short', `It is yours for the longest time there is, ${days(LONGEST)}.`)); return }
    const n = min(this.days, most), sum = n * s.rent, row = el('div', 'row days')
    const b = this.deal('rent', [s.here ? 'Stay for ' : 'Rent for ', this.price(sum)], ['Yes, for ', this.price(sum)], () => ({ do: 'rent', plot: p.id, days: n, price: s.rent }), s.sale === null)
    const poor = !this.dear && this.tokens < sum
    b.disabled ||= poor
    row.append(this.counter(el('b', '', (s.here ? '+' : '') + days(n)), 'Days', way => { this.days = max(1, min(most, n + way)) }), b)
    go.append(row)
    if (poor) go.append(el('p', 'short', 'You do not have enough tokens for so many days.'))
  }
  // For whoever owns it: a price to sell it for, one for a day, or neither.
  offers(go, s) {
    const p = this.plot, o = this.offer ??= { sale: s.sale, rent: s.rent }, usual = { sale: p.buy, rent: p.day }
    for (const [key, word, after] of [['sale', 'Sell it for', ''], ['rent', 'Let it for', ' a day']]) {
      const row = el('div', 'row'), on = o[key] !== null, t = button(word, () => { o[key] = on ? null : s[key] ?? usual[key]; this.words = null; this.draw() }, 'tick', key)
      t.setAttribute('aria-pressed', on); row.append(t)
      row.append(on ? this.counter(costs(o[key], after), word, way => { o[key] = steps(o[key], way) }) : el('span', 'off', key === 'sale' ? 'not for sale' : 'not to rent'))
      go.append(row)
    }
    const same = o.sale === s.sale && o.rent === s.rent, none = o.sale === null && o.rent === null
    const b = button(same ? none ? 'Not on offer' : 'On offer' : none ? 'Take it off the market' : 'Put it on offer', () => { if (!this.waits) this.asks({ do: 'offer', plot: p.id, sale: o.sale, rent: o.rent }) }, '', 'offer')
    b.disabled = same || !!this.waits
    go.append(b)
  }
}
