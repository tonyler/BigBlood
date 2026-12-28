// The backpack's bar: a square for each thing it carries, as in Minecraft, and a button to take
// it off. With a parachute on the back there is only that button. It only shows what the Hand says; choosing is a wish the Hand answers next frame.
const make = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e }

const ICONS = {
  pack: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="#50341f" stroke-width="2"/><rect x="4" y="6.5" width="16" height="15" rx="4.5" fill="#e0704a" stroke="#2e1e1a" stroke-width="1.6"/><path d="M4.8 11.5h14.4" stroke="#2e1e1a" stroke-width="1.6"/><rect x="8" y="14" width="8" height="5" rx="1.6" fill="#9e4a3d" stroke="#2e1e1a" stroke-width="1.3"/></svg>',
  chute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 10.5 20M8.5 11.5 11.5 20M15.5 11.5 12.5 20M21 12 13.5 20" fill="none" stroke="#50341f" stroke-width="1.3"/><path d="M2 12a10 9.5 0 0 1 20 0q-1.7-1.6-3.3 0-1.7-1.6-3.4 0-1.6-1.6-3.3 0-1.7-1.6-3.3 0-1.7-1.6-3.4 0Q3.7 10.4 2 12z" fill="#e8602a" stroke="#2e1e1a" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.7 12Q9 5 12 2.5 15 5 15.3 12q-1.7-1.6-3.3 0-1.7-1.6-3.3 0z" fill="#ffc83c" stroke="#2e1e1a" stroke-width="1.2" stroke-linejoin="round"/><rect x="9.3" y="18.8" width="5.4" height="4" rx="1.5" fill="#2b8d94" stroke="#2e1e1a" stroke-width="1.3"/></svg>'
}
const WORDS = { pack: 'Take the backpack off', chute: 'Take the parachute off' }
export class Bag {
  constructor(root, { choose, off, picture, name }) {
    Object.assign(this, { root, choose, picture, name, squares: [], last: null })
    this.off = make('button', { className: 'off', type: 'button', innerHTML: ICONS.pack }, make('kbd', { textContent: 'B' }))
    this.off.onpointerdown = off
    root.append(this.off)
  }
  // `wears`: what is on the back, '' for nothing.
  show(slots, chosen, wears) {
    this.root.hidden = !wears
    if (!wears) { this.last = null; return }
    // Only touch the page when something changed.
    const now = wears + chosen + '|' + (slots ?? []).map(o => o ? o.kind + ':' + o.bites + ':' + o.hue : '').join()
    if (now === this.last) return
    this.last = now
    if (wears !== this.wears) {
      this.wears = wears
      this.off.firstChild.outerHTML = ICONS[wears]; this.off.title = WORDS[wears] + ' (B)'; this.off.setAttribute('aria-label', WORDS[wears])
    }
    slots ??= []
    while (this.squares.length < slots.length) this.square(this.squares.length)
    this.squares.forEach(({ button, img }, n) => {
      const o = slots[n]
      button.hidden = n >= slots.length
      button.setAttribute('aria-pressed', n === chosen)
      button.setAttribute('aria-label', (n + 1) + ': ' + (o ? this.name(o) : 'empty'))
      img.hidden = !o
      if (o) img.src = this.picture(o)
    })
  }
  square(n) {
    const img = make('img', { alt: '', draggable: false, hidden: true })
    const button = make('button', { type: 'button' }, img, make('kbd', { textContent: n + 1 }))
    button.onpointerdown = () => this.choose(n)
    this.off.before(button)
    this.squares.push({ button, img })
  }
}
