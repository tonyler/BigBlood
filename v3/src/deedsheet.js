import { Land, NO, button, days, el, money, short } from './land.js'
import { LONGEST, plot } from './game/land.js'
import { base64, bytes, isAddress } from './game/chain.js'
import { FEE, LEAST, MOST, deedSigned, deedToSign, lamports, plotAt, sol } from './game/deeds.js'

// All that is done with land on Solana, and every payment for it (server/deeds.js). It is fetched with the first answer of the
// office and goes on where land.js ends. The office makes a paper, here it is read and shown to the player's wallet, which signs
// it, and the office sends it on. Nobody here ever sees a key, and no page talks to Solana itself.
const { max, min } = Math, LOOK = 2000
// What the office, the wallet and Solana may say here; for all else the words of land.js do.
const SAYS = {
  'not known': 'Solana does not answer at the moment. Your land is safe there. Try again in a while.', paused: 'Buying, renting and building rest at the moment.', 'bad editors': 'That list does not work: up to eight wallets, each of them once, and not your own.',
  poor: 'There is not enough test SOL in your wallet.', nobody: 'Nobody uses that address yet. Look at it once more.', writing: 'Solana is still writing down the last deed. Wait for that first.', slowly: 'That was a lot at once. Wait a minute, then go on.',
  stopped: 'You stopped waiting. Nothing has been paid.', been: 'That has been paid already.', late: 'That took too long, so nothing happened. Try it once more.', 'other paper': 'That paper was not what you asked for, so your wallet never saw it. Nothing happened.', 'wallet changed': 'Your wallet changed the paper, or added too high a priority fee. So it was not sent, and nothing happened.', 'not signed': 'Your wallet did not sign it, so it was not sent. Nothing happened.',
  'not sure': 'Nobody can say yet whether it went through. Look at the plot again in some minutes, before you try once more.', 'said no': 'Solana said no. Nothing has changed hands.', gone: 'It is not on offer any more.', changed: 'Somebody was faster, or the price has just changed. Have another look.',
  'no devnet': 'This wallet cannot use Devnet. In Phantom, switch on Testnet mode: Settings, Developer.', 'no pay': 'This wallet cannot sign for land. Try another one.'
}
// What is done with a building. In the contract a change of its pieces is another step than a new one.
const BUILDS = { build: 'build', move: 'alter', editors: 'editors', scrap: 'scrap' }
const says = why => SAYS[why] ?? NO[why] ?? NO.nonsense
const LOOKS = `#land .test{color:var(--soft);font-size:15px}#land .deal a{color:inherit;font-weight:700}
#land .price{display:flex;align-items:center;gap:8px;font-weight:700}#land .price span:first-child{flex:0 0 68px}#land .price input{flex:1;width:0;min-width:76px}#land .price span:last-child{flex:0 1 62px}
#land .deal input{box-sizing:border-box;min-height:42px;padding:0 10px;border:1.5px solid var(--ink);border-radius:8px;background:#fffdf6;color:var(--ink);font:600 16px/1.2 var(--text)}#land .deal input[aria-invalid=true]{border-color:#a33a24}
#land .whole{padding:9px 11px;border-radius:8px;background:#fffaf0;border:1.5px solid var(--line);font:600 15px/1.45 ui-monospace,monospace;overflow-wrap:anywhere}
#land .stands{display:grid;gap:6px;padding:9px 11px;border:1.5px solid var(--line);border-radius:8px;background:#fffaf0}#land .proof,#studio .proof{display:grid;gap:6px;font-size:15px;line-height:1.35}:is(#land,#studio) .proof :is(p,ul){margin:0;font-size:15px}:is(#land,#studio) .proof .good{color:#2f653d;font-weight:700}:is(#land,#studio) .proof a{color:inherit;font-weight:700}#land .proof .soft{color:var(--soft)}`

// From now on this is the sheet.
export function turns(land) {
  if (land.chained) return
  const looks = el('style', '', LOOKS); document.head.append(looks)
  // The studio pays too, and says it with the same words.
  for (const why in SAYS) NO[why] ??= SAYS[why]
  Object.setPrototypeOf(land, Deeds.prototype)
  Object.assign(land, { trade: null, turn: 0, deed: null, gives: null, fields: new Map(), where: {}, proofs: new Map(), there: null, proof: null, over: null, chained: true })
}

export class Deeds extends Land {
  get chain() { return this.book.chain }
  get wallet() { return this.book.wallet }
  get busy() { return !!this.trade || !!this.deed }

  // ---- A deed ----
  // Both are made here once more, from what was asked for: what the office has written has to be just that, to the last digit, and
  // what comes back from the wallet too. Answers { first, back }: each reads a paper, and is null if it is another one.
  async reads(ask, who, facts) {
    if (!BUILDS[ask.do]) {
      const wanted = { ...ask, who, at: await plotAt(ask.plot), most: ask.price && ask.price * (ask.days ?? 1) }
      return { first: tx => deedToSign(tx, wanted), back: tx => deedSigned(tx, wanted) }
    }
    // Of a building only what concerns its last change comes from the office. Which one it is, its price, place and pieces are known here.
    const { agreed, called, deedOf, placeOf, planOf } = await import('./game/buildings.js'), { work, asset, was, plot: on = null, at, turn, title, size, data, editors, price } = ask
    if (!facts || work && facts.asset !== asset || ask.do === 'build' && !(price > 0)) return null
    const step = await deedOf({ ...facts, do: ask.do === 'build' && work ? 'rebuild' : BUILDS[ask.do], who, sum: price, editors, ...data && { plan: await planOf(data, size) }, ...(ask.do === 'build' || ask.do === 'move') && { place: placeOf({ plot: on, at, turn, title: called(title) || was || 'Something new' }) } })
    return { first: tx => agreed(tx, step, who, true), back: tx => agreed(tx, step, who) }
  }
  // The way of a paper from the office to the wallet and back. `ask`: as the contract wants it (deal in game/deeds.js), or for a building
  // as the office takes it, with its `asset`, its title so far (`was`) and the `data` the office has already. `tells`: what happens just now. One after the other; whoever stops
  // waiting gets nothing any more. Answers how it ended, much later, as a promise in a list: first it is only on its way.
  async carries(ask, tells) {
    if (this.busy) throw Error('writing')
    const halt = new Promise((_, no) => { this.halt = () => no(Error('stopped')) }); halt.catch(() => {})
    const turn = ++this.turn, step = word => { if (turn !== this.turn) throw Error('stopped'); this.trade = { word, stops: word !== 'One moment…' }; tells(word); this.draw() }, { data, asset, was, ...m } = ask
    try {
      step('One moment…')
      const who = this.wallet, wallet = import('./wallet.js'), { paper } = await this.wants({ do: 'paper', ask: m }, 30), tx = bytes(paper.tx)
      // The office is believed no more than anybody: only what was asked for is shown to the wallet.
      const reads = await this.reads(ask, who, paper.facts).catch(() => null), is = reads?.first(tx)
      if (!is) throw Error('other paper')
      step('Your wallet asks you now…')
      const signed = await Promise.race([(await wallet).agrees(tx, who), halt])
      if (turn === this.turn && (BUILDS[ask.do] ? !reads.back(signed) : JSON.stringify(reads.back(signed)) !== JSON.stringify(is))) throw Error('wallet changed')
      step('One moment…'); this.sends = { do: ask.do, plot: ask.plot, to: ask.to, how: 'writing' }
      const ends = new Promise(yes => { this.over = yes })
      // When the line breaks here it may be on its way already: then the book says so as soon as it is heard again.
      try { await this.wants({ do: 'send', tx: base64(signed) }, 20) } catch (e) { if (e.message !== 'quiet') { this.deed = null; throw e } this.deed ??= this.sends }
      this.trade = null; this.draw()
      return [ends]
    } catch (e) { if (turn !== this.turn) throw Error('stopped'); this.trade = null; throw e }
  }
  async signs(ask) {
    if (this.busy) return
    this.words = null; this.sure = ''
    try { await this.carries({ plot: this.plot.id, turn: this.state(this.plot).turn, ...ask }, () => {}) } catch ({ message }) { if (message !== 'stopped') this.tells(says(message), false, message) }
  }
  // For the studio: signs whatever is done with a building and comes back when Solana has it. Throws the word why it does not.
  async pays(ask, tells) {
    const [ends] = await this.carries(ask, tells); tells('Solana is writing it down…')
    const how = await ends
    if (how !== 'done') throw Error(how)
  }
  stops() { this.turn++; this.halt?.(); this.trade = null; this.draw() }
  tells(text, good, why = '') { this.words = [text, good]; this.why = why; this.draw() }
  // Every answer of the office says what became of the last deed, also after the page was loaded anew.
  hears(m) {
    super.hears(m)
    const now = m.book?.chain?.deed, { deed } = this
    if (now?.how === 'writing') { this.deed = { ...this.sends, ...now }; if (!deed) this.draw() }
    else if (deed && m.book && m.book.wallet) {
      this.deed = null; const how = now?.how ?? 'not sure'
      if (how === 'done') { this.fresh(); this.gives = null; this.fields.clear(); this.heard(deed.do) }
      this.tells(how === 'done' ? this.ends(deed) : SAYS[how] ?? NO[how] ?? SAYS['said no'], how === 'done', how)
      this.over?.(how); this.over = null
    }
  }
  ends(d) {
    if (BUILDS[d.do]) return d.do === 'scrap' ? 'It is taken down, and its deposit is in your wallet again.' : d.do === 'editors' ? 'Solana has the new list.' : d.plot ? `It stands on ${plot(d.plot).name} like that now.` : 'It is packed away.'
    const { name } = plot(d.plot), s = this.state(plot(d.plot))
    return d.do === 'give' ? `${name} is in other hands now.` : d.do === 'buy' ? `${name} is yours. Welcome home!` : d.do === 'rent' ? `${name} is yours for ${days(s.until ? this.left(s) : 1)}.` : s.sale === null && s.rent === null ? `${name} is off the market.` : `${name} is on offer.`
  }
  // While something is being written down the office is asked more often.
  update() { super.update(); if (this.deed && performance.now() - this.last > LOOK) this.asks({}) }
  sees() { const { known, paused } = this.chain; return super.sees() + known + paused }
  fresh() { super.fresh(); this.gives = null; this.fields?.clear() }

  // ---- What one sees ----
  // A field stays the same one while all around it is drawn anew, and who writes in it writes on.
  draw() {
    if (!this.open) return
    const at = document.activeElement, mine = at?.matches?.('#land input') && [at.selectionStart, at.selectionEnd]
    super.draw()
    if (mine && at.isConnected) { at.focus({ preventScroll: true }); at.setSelectionRange(...mine) }
  }
  said() {
    const box = el('div', 'deal'), wait = this.trade?.word ?? (this.deed && 'Solana is writing it down…'), said = el('p', 'said' + (wait || this.words?.[1] ? ' good' : ''), wait || this.words?.[0] || '')
    said.setAttribute('role', 'status'); box.append(said)
    if (this.trade?.stops) box.append(button('Stop waiting', () => this.stops()))
    if (!wait && this.words && this.why === 'poor') { const a = el('a', '', 'Get some for nothing at Solana’s faucet'); Object.assign(a, { href: 'https://faucet.solana.com', target: '_blank', rel: 'noopener' }); box.append(a) }
    return box
  }
  trades(go, s) {
    if (s.mine) { this.offers(go, s); return }
    if (s.rent !== null && (s.kind !== 'D' || s.here)) this.rents(go, s)
    if (s.sale !== null && s.kind !== 'D') this.buys(go, s)
  }
  detail() {
    const s = this.state(this.plot), box = super.detail(), go = box.lastChild, old = s.early && (s.mine || s.here), said = go.lastChild
    const says = (text, className = 'test') => go.insertBefore(el('p', className, text), said)
    if (!this.up()) return box
    if (old) says(s.here && !s.mine ? 'You have rented it since before land was kept on Solana, and it stays yours for that time.' : this.wallet ? 'You have had it since before land was kept on Solana. The village hands it over to your wallet soon.' : 'You have had it since before land was kept on Solana. Connect a wallet to keep it.')
    if (!this.wallet) go.insertBefore(button(old && s.mine ? 'Connect a wallet to keep it' : 'Connect a wallet to own land', () => { this.purse = true; this.words = null; this.account.opens(); this.draw() }, 'lead', 'connect'), said)
    else if (!this.chain.known) says(SAYS['not known'])
    else if (this.chain.paused && !s.mine) says(s.here ? 'Renting rests at the moment, so nobody can stay longer just now. What you have paid for stays yours to its end.' : SAYS.paused)
    says('Test money of Solana’s Devnet. It is worth nothing.')
    this.stands(go, said, s)
    // Everything that was ever done with this plot, kept by the chain and shown by somebody else than us.
    const { id } = this.plot, at = this.where[id]
    if (at) { const a = el('a', '', 'See this land on Solana'); Object.assign(a, { href: `https://explorer.solana.com/address/${at}?cluster=devnet`, target: '_blank', rel: 'noopener' }); go.insertBefore(a, said) }
    else plotAt(id).then(at => { this.where[id] = at; if (this.plot.id === id) this.draw() })
    return box
  }
  // What stands there: whoever likes can ask Solana about it. The office is asked for the names now and then, for the pieces only then.
  stands(go, before, s) {
    const { id } = this.plot, now = performance.now(), { there } = this
    if (there?.plot !== id || now - there.at > 9000 && !there.asks) {
      const one = this.there = { plot: id, at: now, asks: true, list: there?.plot === id ? there.list : [] }
      this.wants({ do: 'works', plot: id, brief: 1 }).then(({ standing }) => { const list = standing.filter(w => w.asset), other = JSON.stringify(list) !== JSON.stringify(one.list); one.asks = false; one.at = performance.now(); one.list = list; if (other && this.there === one) this.draw() }, () => { one.asks = false })
    }
    const { list } = this.there
    if (list.length && !this.proof) { this.proof = () => el('div'); import('./proof.js').then(m => { this.proof = m.proof; this.draw() }, () => { this.proof = null }) }
    for (const w of list) {
      const box = el('div', 'stands'); box.append(el('strong', '', w.title), this.proof?.({ ...w, plot: id }, { kept: this.proofs, draws: () => this.draw(), pieces: async () => { const all = (await this.wants({ do: 'works', plot: id }, 20)).standing.find(x => x.asset === w.asset); return { ...all, plot: id } } }) ?? ''); go.insertBefore(box, before)
    }
    if (s.lent && this.builds && !go.querySelector('[data-key=build]')) go.insertBefore(button('Change what you may change', () => this.builds(id), 'lead', 'build'), before)
  }
  // The price stands there for everybody; who can do nothing about it at the moment has no button.
  get able() { return this.wallet && this.chain.known }
  shown(go, text) { go.append(el('p', 'held', text)) }
  // The second word goes to the wallet, and what it says counts. It holds for what was read: at another price one is asked anew.
  asked(key, word, again, ask, lead) {
    const on = this.sure === key + again, b = button(on ? again : word, () => { if (on) this.signs(ask()); else { this.sure = key + again; this.words = null; this.draw() } }, on || lead ? 'lead' : '', key)
    b.disabled = this.busy
    return b
  }
  buys(go, s) {
    if (!this.able || this.chain.paused) { this.shown(go, `To buy: ${money(s.sale)}`); return }
    go.append(this.asked('buy', `Buy it for ${money(s.sale)}`, `Yes, buy it for ${money(s.sale)}`, () => ({ do: 'buy', price: s.sale }), true))
  }
  rents(go, s) {
    if (!this.able || this.chain.paused) { this.shown(go, `To rent: ${money(s.rent, ' a day')}`); return }
    const most = s.here ? LONGEST - this.left(s) : LONGEST
    if (most < 1) { go.append(el('p', 'short', `It is yours for the longest time there is, ${days(LONGEST)}.`)); return }
    const n = min(this.days, most), sum = money(n * s.rent), row = el('div', 'row days')
    row.append(this.counter(el('b', '', (s.here ? '+' : '') + days(n)), 'Days', way => { this.days = max(1, min(most, n + way)) }), this.asked('rent', `${s.here ? 'Stay' : 'Rent'} for ${sum}`, `Yes, for ${sum}`, () => ({ do: 'rent', days: n, price: s.rent }), s.sale === null))
    go.append(row)
  }
  field(key, text, about, learns) {
    let i = this.fields.get(key)
    if (!i) { i = el('input'); Object.assign(i, { type: 'text', value: text, autocomplete: 'off', spellcheck: false, autocapitalize: 'off', enterKeyHint: 'done', ...about }); i.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); i.blur() } }; this.fields.set(key, i) }
    i.oninput = learns; i.disabled = this.busy
    return i
  }
  // Two prices to write, in SOL. An empty field is not on offer.
  offers(go, s) {
    if (s.early || !this.able) return
    if (this.gives !== null) { this.hands(go); return }
    const put = button('', () => this.signs({ do: 'offer', ...read() }), '', 'offer'), fields = {}, odd = el('p', 'short')
    const read = () => { const o = {}; for (const key of ['sale', 'rent']) { const t = fields[key].value.trim(), n = t ? lamports(t) : 0; o[key] = n === 0 || n >= LEAST && n <= MOST[key] ? n : null } return o }
    const learns = () => {
      const o = read(), wrong = ['sale', 'rent'].find(k => o[k] === null), same = o.sale === (s.sale ?? 0) && o.rent === (s.rent ?? 0), none = !o.sale && !o.rent
      for (const k of ['sale', 'rent']) fields[k].setAttribute('aria-invalid', o[k] === null)
      odd.textContent = wrong ? `${wrong === 'sale' ? 'A price' : 'A day'} is ${sol(LEAST)} to ${sol(MOST[wrong])}, or empty.` : `Empty is not on offer. ${FEE / 100}% of what you get goes to the village.`
      put.textContent = same ? none ? 'Not on offer' : 'On offer' : none ? 'Take it off the market' : 'Put it on offer'; put.disabled = !!wrong || same || this.busy
    }
    for (const [key, word, after] of [['sale', 'Sell it for', 'SOL'], ['rent', 'Let it for', 'SOL a day']]) {
      const row = el('label', 'price'); fields[key] = this.field(key, s[key] ? sol(s[key]) : '', { inputMode: 'decimal', maxLength: 12, placeholder: '–' }, learns)
      row.append(el('span', '', word), fields[key], el('span', '', after)); go.append(row)
    }
    learns(); go.append(odd, put)
    if (s.guest === undefined) { const b = button('Give it away', () => { this.gives = ''; this.words = null; this.sure = ''; this.draw(); this.fields.get('to')?.focus() }, '', 'give'); b.disabled = this.busy; go.append(b) }
  }
  // To another wallet, for nothing and for good. The address stands there twice: once as it was put in, and once as it was read.
  hands(go) {
    const i = this.field('to', '', { maxLength: 60, placeholder: 'Address of a wallet' }, () => { this.gives = i.value.trim(); this.sure = ''; this.words = null; this.draw() }), to = this.gives, fits = isAddress(to) && to !== this.wallet
    i.setAttribute('aria-label', 'Address of the wallet that gets it'); i.setAttribute('aria-invalid', !!to && !fits)
    go.append(el('p', 'held', 'Who gets it?'), i)
    if (fits) go.append(el('p', 'whole', to), el('p', 'short', 'Nobody can bring it back. Look at the whole address once more.'), this.asked('hand', 'Give it away', `Yes, give it to ${short(to)}`, () => ({ do: 'give', to })))
    else if (to) go.append(el('p', 'short', to === this.wallet ? 'That is your own wallet.' : 'That is no address of a Solana wallet.'))
    const b = button('Keep it', () => { this.gives = null; this.fields.delete('to'); this.sure = ''; this.words = null; this.draw() }, '', 'keep'); b.disabled = this.busy; go.append(b)
  }
}
