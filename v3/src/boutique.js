import { NO, button, el } from './land.js'
import { SPECIAL } from './character/looks.js'
import { base64, bytes, isAddress } from './game/chain.js'
import { sol } from './game/deeds.js'
import { fits, readWare } from './game/wares.js'

// The small sheet beside the mirror, fetched only when the shop sells special pieces. A fitting is local:
// neither the wardrobe nor the referee hears a change until the player chooses to wear a piece they own.
const SAYS = {
  poor: 'You need more test SOL for the piece, its deposit and the network fee.', nobody: 'Use a wallet that already has some test SOL.',
  'not known': 'The shop cannot reach Solana. You can still try things on.', 'sold out': 'Sold out.', paused: 'Sales are paused.',
  have: 'You already own this piece.', 'has one': 'That wallet already has one.', slowly: 'Wait a minute before trying again.',
  'other paper': 'The order was different from your choice. Your wallet was not asked.', 'wallet changed': 'The wallet changed the order or added too high a fee. Nothing was sent.',
  'not signed': 'The wallet did not sign. Nothing was sent.', late: 'This order expired.', 'said no': 'Solana declined the order.',
  'not sure': 'Check your wallet and refresh before trying again. The order may have gone through.', writing: 'Waiting for Solana…'
}
const says = reason => SAYS[reason] ?? NO[reason] ?? NO.nonsense
const money = n => sol(n) + ' test SOL'

// A small embroidered emblem on each special button. The mirror itself shows the actual piece on the dog.
const PATCH = {
  astronaut: '<path d="M5 18a9 9 0 1 1 14 0l1 3H4z"/><rect x="5" y="7" width="14" height="9" rx="4"/><path d="M8 11q.5-1.5 2-1.5"/>',
  pilot: '<path d="M4 13Q3 4 12 4t8 9v7l-4-3v-4H8v4l-4 3z"/><rect x="3" y="9" width="8" height="5" rx="2"/><rect x="13" y="9" width="8" height="5" rx="2"/>',
  medal: '<path d="M8 12 3 3h6l3 5 3-5h6l-5 9"/><circle cx="12" cy="15.5" r="6"/><path d="m10.5 14 1.5-1v5"/>',
  parade: '<path d="m8 4 4 3 4-3 6 3-3 5-2-1 1 10H6l1-10-2 1-3-5zM8 4l4 9 4-9M9 15h6m-6 3h6"/>',
  royal: '<path d="M8 7Q5 7 3 20q9 3 18 0Q19 7 16 7M7 3l2 5h6l2-5-3 2-2-3-2 3zM10 11l-2 7m6-7 2 7"/>',
  dragon: '<path d="M12 18Q10 7 2 4l1 11q3-4 5 2l4 3 4-3q2-6 5-2l1-11Q14 7 12 18zM3 5l5 12m13-12-5 12"/>'
}
const sewn = id => '<svg aria-hidden="true" viewBox="0 0 24 24">' + PATCH[id] + '</svg>'
const CSS = `#closet.trying>:not(.boutique){display:none}
#closet .boutique{display:flex;flex-direction:column;gap:12px;min-height:0;flex:1;padding:8px 0}
#closet .boutique :is(header,.actions){display:flex;align-items:center;justify-content:space-between;gap:8px}
#closet .boutique h3{display:block;flex:1;margin:0;font-size:23px}
#closet .boutique .patch{flex:none;display:grid;place-items:center;width:44px;height:44px;box-sizing:border-box;border:1.5px solid #9c6520;border-radius:10px;background:radial-gradient(#fffaf0,#ffdf85);color:#774214}
#closet .boutique .patch svg{width:72%;height:72%;stroke-width:1.5}
#closet .boutique .price{display:flex;align-items:center;gap:12px;font-weight:800}
#closet .boutique .price b{flex:none;padding:6px 12px;border:1.5px solid var(--ink);border-radius:99px;background:var(--sun);color:var(--ink)}
#closet .boutique .price span{white-space:nowrap}
#closet .boutique progress{flex:1;min-width:30px;height:10px;appearance:none;border:1.5px solid var(--ink);border-radius:9px;overflow:hidden;background:#fffaf0}
#closet .boutique progress::-webkit-progress-bar{background:#fffaf0}
#closet .boutique progress::-webkit-progress-value{background:var(--leaf)}
#closet .boutique progress::-moz-progress-bar{background:var(--leaf)}
#closet .boutique .details{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;flex:1;min-height:0;font:600 16px/1.35 var(--text);padding:10px 0;border-block:1px solid var(--line)}
#closet .boutique p{overflow-wrap:anywhere;margin:8px 0;color:var(--soft)}
#closet .boutique .status{color:var(--leaf);font-weight:800}
#closet .boutique .status:empty{display:none}
#closet .boutique button{min-height:44px;padding:4px 10px}
#closet .boutique .actions button{flex:1}
#closet .boutique input{width:100%;margin-top:8px;box-sizing:border-box;border:1.5px solid var(--ink);border-radius:8px;padding:7px;font:16px monospace}
#closet .tile.special{border-color:#9c6520;background:#fff2cf}
#closet .tile.special svg{padding:18%;color:#774214;stroke-width:1.45}
#closet .tile.special::after{content:'✦';position:absolute;right:4px;top:2px;color:#885117;font-size:13px}
#closet .tile.special.mine::after{content:'✓';color:var(--leaf)}
@container(min-height:600px){#closet .boutique header{flex-wrap:wrap}#closet .boutique .patch{order:3;width:100%;height:min(210px,26vh);margin-top:4px}}
@container(max-height:430px){#closet .boutique{gap:7px;padding:2px 0}#closet .boutique .details{font-size:15px;padding:5px 0}#closet .boutique p{margin:5px 0}}`

export class Boutique {
  constructor(closet, land, connect, sign = async (tx, who) => (await import('./wallet.js')).agrees(tx, who)) {
    Object.assign(this, { closet, land, connect, sign, root: el('section', 'boutique'), turn: 0, request: 0, wallet: null, owns: {}, id: '', message: '', next: Infinity })
    document.head.append(el('style', '', CSS))
    this.root.hidden = true
    closet.panel.append(this.root); closet.shop = this
    this.identify()
  }
  tile(b, id, name) {
    b.className += ' special' + (this.owns[id] ? ' mine' : '')
    b.setAttribute('aria-label', name + (this.owns[id] ? ', yours' : ', try on'))
    b.innerHTML = sewn(id)
    b.onclick = () => this.show(id)
  }
  patch(id) { const e = el('i', 'patch'); e.innerHTML = sewn(id); return e }
  // The account the referee knows, never an address remembered on this device.
  identify() {
    const wallet = this.land.book?.wallet ?? null
    if (wallet === this.wallet) return
    this.turn++; this.request++
    Object.assign(this, { wallet, owns: {}, known: false, waiting: null, busy: '', message: '', input: null, sure: false })
    this.closet.allows(this.owns)
    if (this.id || wallet) this.refresh()
    this.draw()
  }
  show(id) {
    this.id = id; this.input = null; this.sure = false; this.message = ''; this.root.hidden = false
    this.closet.panel.classList.toggle('trying', true)
    this.preview(); this.draw(); this.refresh()
  }
  preview() {
    if (this.id) this.closet.preview({ ...this.closet.look, [SPECIAL[this.id][0]]: this.id })
  }
  back() {
    if (!this.id) return
    if (this.waiting) this.next = performance.now() + 2000
    this.turn++; this.busy = ''; this.id = ''; this.input = null; this.sure = false; this.root.hidden = true
    this.closet.panel.classList.toggle('trying', false)
    this.closet.preview(this.closet.look); this.closet.show()
  }
  wear() {
    if (!this.owns[this.id]) return
    const look = { ...this.closet.wish, [SPECIAL[this.id][0]]: this.id }
    this.back(); this.closet.set(look); this.closet.show()
  }
  update(now) { if (now >= this.next && !this.busy && !this.input) this.refresh() }
  async refresh() {
    const n = ++this.request, shelf = !!this.id
    this.next = Infinity
    try {
      const m = await this.land.wants({ do: 'style', what: shelf ? 'shelf' : 'owns' }, 15)
      if (n !== this.request) return
      if (m.wallet !== this.wallet) { this.land.asks({}); throw Error('other wallet') }
      this.known = m.known
      if (shelf) this.shelf = m.shelf
      if (m.known && JSON.stringify(this.owns) !== JSON.stringify(m.owns)) {
        this.owns = m.owns; this.closet.allows(this.owns); this.preview()
      }
      const d = m.deed
      if (d?.how === 'writing') this.waiting = d
      else if (this.waiting) {
        const { id, do: what } = this.waiting
        this.waiting = null
        const how = d?.id === id && d.do === what ? d.how : 'not sure'
        if (this.id === id) this.message = how === 'done' ? what === 'give' ? 'Gift sent.' : 'Bought! Your piece is ready.' : says(how)
      }
    } catch (e) {
      if (n !== this.request) return
      this.known = false; this.shelf = null; this.message = this.waiting ? SAYS['not sure'] : says(e.message)
    }
    this.next = performance.now() + (this.waiting ? 2000 : this.id ? 16000 : this.wallet ? 120000 : Infinity)
    this.draw()
  }
  // A second click approves the exact price or address. Only the matching transaction may reach the wallet and come back.
  async order(ask) {
    const who = this.wallet
    if (!who || this.busy || this.waiting || this.id !== ask.id) return
    const turn = ++this.turn, still = () => turn === this.turn && who === this.wallet
    this.request++; this.sure = false; this.message = ''; this.busy = 'Checking your order…'; this.draw()
    try {
      const { paper, wallet } = await this.land.wants({ do: 'style', what: 'paper', ask }, 30)
      const tx = bytes(paper.tx), before = JSON.stringify(readWare(tx))
      if (wallet !== who || paper.sum !== (ask.price ?? 0) || !await fits(tx, ask, who)) throw Error('other paper')
      if (!still()) return
      this.busy = 'Check your wallet…'; this.draw()
      const signed = await this.sign(tx, who)
      if (!await fits(signed, ask, who, true) || JSON.stringify(readWare(signed)) !== before) throw Error('wallet changed')
      if (!still()) return
      this.busy = ''; this.input = null; this.waiting = ask; this.draw()
      await this.land.wants({ do: 'style', what: 'post', tx: base64(signed) }, 20)
    } catch (e) {
      if (!still()) return
      if (this.waiting && e.message === 'quiet') this.message = SAYS['not sure']
      else { this.waiting = null; this.message = says(e.message) }
    }
    if (!still()) return
    this.busy = ''; await this.refresh()
  }
  // Everything is drawn anew; whoever stood on a button stands on it again, and what was scrolled stays where it was.
  draw() {
    const { root } = this, at = document.activeElement, key = root.contains(at) ? at.dataset.key : null, low = root.querySelector('.details')?.scrollTop ?? 0
    this.#draws()
    const now = root.querySelector('.details'); if (now) now.scrollTop = low
    if (key) [...root.querySelectorAll('button')].find(b => b.dataset.key === key)?.focus({ preventScroll: true })
  }
  #draws() {
    const { id, root, shelf, wallet, input } = this
    if (!id) return
    const p = shelf?.pieces[id], serial = this.owns[id], owned = !!serial, [place, name] = SPECIAL[id]
    const note = text => el('p', 'note', text), actions = el('div', 'actions'), detail = el('div', 'details')
    const back = button('Back', () => this.back(), '', 'back')
    const heading = el('header'); heading.append(this.patch(id), el('h3', '', name), back)
    root.replaceChildren(heading, detail, actions)
    const status = el('p', 'status', this.busy || this.message || (this.waiting ? SAYS.writing : ''))
    status.setAttribute('role', 'status')
    if (status.textContent) detail.append(status)
    if (owned) detail.append(el('strong', '', 'Yours · No. ' + serial + (p?.most ? ' of ' + p.most : '')))
    else if (p) {
      const line = el('div', 'price'); line.append(el('b', '', money(p.price)))
      // How many are left is a bar too: one sees at a glance that there are not many.
      if (p.most) line.append(Object.assign(el('progress'), { max: p.most, value: p.left }), el('span', '', p.left + ' of ' + p.most + ' left'))
      detail.append(line)
    }
    if (this.waiting || this.busy) return
    const act = (text, fn, key, lead = true) => actions.append(button(text, fn, lead ? 'lead' : '', key))
    if (input) {
      const to = input.value.trim(), valid = isAddress(to) && to !== wallet && to !== '1'.repeat(32)
      detail.append(input, note(valid ? to : 'Enter a different Solana wallet address.'), note('Gifts are final. Check the full address. You pay the network fee and the new deposit. The old deposit returns to you.'))
      act('Keep it', () => { this.input = null; this.sure = false; this.draw() }, 'keep', false)
      if (valid) act(this.sure === to ? 'Confirm gift' : 'Send gift', () => { if (this.sure === to) this.order({ do: 'give', id, to }); else { this.sure = to; this.draw() } }, 'hand')
      return
    }
    if (owned) {
      if (this.known && this.land.up()) act('Give away', () => {
        this.message = ''
        const field = this.input = Object.assign(el('input'), { maxLength: 48, placeholder: 'Recipient wallet', autocomplete: 'off', autocapitalize: 'off', spellcheck: false })
        field.setAttribute('aria-label', 'Recipient wallet')
        field.onkeydown = e => { if (e.code !== 'Escape') e.stopPropagation() }
        field.oninput = () => { const at = field.selectionStart; this.message = ''; this.sure = false; this.draw(); field.focus(); field.setSelectionRange(at, at) }
        this.draw(); field.focus()
      }, 'give', false)
      act(this.closet.look[place] === id ? 'Wearing it' : 'Wear it', () => this.wear(), 'wear')
      return
    }
    detail.append(note('Only you can see this fitting.'))
    if (!this.land.up() || !this.known || !shelf?.known) {
      if (!status.textContent) detail.append(note(shelf === undefined ? 'Checking the shop…' : SAYS['not known']))
      act('Refresh', () => { this.message = ''; this.refresh() }, 'refresh', false)
    } else if (!p?.sale || p.left === 0 || shelf.paused) detail.append(note(p?.left === 0 ? SAYS['sold out'] : shelf.paused ? SAYS.paused : 'Off sale.'))
    else if (!wallet) act('Connect wallet', this.connect, 'connect')
    else {
      detail.append(note('Solana Devnet only. Test SOL has no real value. Your wallet also pays the account deposit and network fee.'))
      const price = p.price
      act(this.sure === price ? 'Confirm ' + money(price) : 'Buy for ' + money(price), () => {
        if (this.sure === price) this.order({ do: 'buy', id, price })
        else { this.message = ''; this.sure = price; this.draw() }
      }, 'buy')
    }
  }
}
