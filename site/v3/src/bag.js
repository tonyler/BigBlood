// The backpack's bar: a square for each thing it carries, as in Minecraft, and a button to take
// it off. It only shows what the Hand says; choosing is a wish the Hand answers next frame.
const make = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e }

export class Bag {
  constructor(root, { choose, off, picture, name }) {
    Object.assign(this, { root, choose, picture, name, squares: [], last: null })
    this.off = make('button', { className: 'off', type: 'button', title: 'Take the backpack off (B)', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="#50341f" stroke-width="2"/><rect x="4" y="6.5" width="16" height="15" rx="4.5" fill="#e0704a" stroke="#2e1e1a" stroke-width="1.6"/><path d="M4.8 11.5h14.4" stroke="#2e1e1a" stroke-width="1.6"/><rect x="8" y="14" width="8" height="5" rx="1.6" fill="#9e4a3d" stroke="#2e1e1a" stroke-width="1.3"/></svg>' }, make('kbd', { textContent: 'B' }))
    this.off.setAttribute('aria-label', 'Take the backpack off')
    this.off.onpointerdown = off
    root.append(this.off)
  }
  show(slots, chosen) {
    this.root.hidden = !slots
    if (!slots) { this.last = null; return }
    // Only touch the page when something changed.
    const now = chosen + '|' + slots.map(o => o ? o.kind + ':' + o.bites : '').join()
    if (now === this.last) return
    this.last = now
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
