import { CHOICES, LOGO, TABS, surprise, tidy } from './character/looks.js'
import { MOVES } from './character/moves.js'

// The screen where a player dresses their Huahua. Its buttons are made from CHOICES in
// looks.js and MOVES in moves.js, so a new hat or a new move shows up here by itself.
const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
const read = key => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* private windows may refuse */ } }
// These parts are only worth a colour when they are worn.
const NEEDS = { hatColour: 'hat', neckColour: 'neck', topColour: 'top', bottomColour: 'bottom', shoesColour: 'shoes', hairColour: ['hair', 'brows', 'beard'] }

export class Closet {
  // `wear` is called with every new look, `close` when the player is done.
  constructor(panel, moves, { wear, close, behind }) {
    this.panel = panel; this.row = moves; this.wear = wear
    this.look = tidy(read('sunvale.look')); this.tab = TABS[0]; this.move = 'stand'
    this.behind = !!read('sunvale.behind')
    const tabs = this.tabs = el('div', 'tabs'), body = this.body = el('div', 'body'), foot = el('div', 'foot')
    tabs.setAttribute('role', 'tablist')
    for (const name of TABS) {
      const b = el('button', '', name)
      b.setAttribute('role', 'tab')
      b.onclick = () => { this.tab = name; this.draw(); body.scrollTop = 0 }
      tabs.append(b)
    }
    const button = (text, on, name = '') => { const b = el('button', name, text); b.onclick = on; foot.append(b); return b }
    button('Random look', () => this.set(surprise()))
    button('Original look', () => this.set(LOGO))
    this.view = button('', () => { this.behind = !this.behind; write('sunvale.behind', this.behind); behind(this.behind); this.draw() })
    button('Done', close, 'done lead')
    panel.append(tabs, body, foot)
    for (const [name, [text]] of Object.entries(MOVES)) {
      const b = el('button', '', text)
      b.onclick = () => { this.move = name; this.draw() }
      b.dataset.move = name
      moves.append(b)
    }
    this.draw()
  }
  get doing() { return MOVES[this.move][1] }
  set(look) {
    this.look = tidy(look)
    write('sunvale.look', this.look)
    this.wear(this.look)
    this.draw()
  }
  open(on) {
    this.panel.hidden = this.row.hidden = !on
    if (on) { this.move = 'stand'; this.draw() }
  }
  draw() {
    const { look, body } = this
    for (const b of this.tabs.children) b.setAttribute('aria-selected', b.textContent === this.tab)
    for (const b of this.row.children) b.setAttribute('aria-pressed', b.dataset.move === this.move)
    this.view.textContent = this.behind ? 'View: from behind' : 'View: own eyes'
    const kept = document.activeElement?.dataset?.pick
    body.replaceChildren()
    for (const [key, choice] of Object.entries(CHOICES)) {
      const need = NEEDS[key]
      if (choice.tab !== this.tab || need && [need].flat().every(k => look[k] === 'none')) continue
      const box = el('div', 'group')
      box.setAttribute('role', 'group'); box.setAttribute('aria-label', choice.label)
      box.append(el('h3', '', choice.label))
      if (choice.range) {
        const line = el('label', 'range'), slider = el('input')
        Object.assign(slider, { type: 'range', min: choice.range[0], max: choice.range[1], step: 0.05, value: look[key] })
        slider.setAttribute('aria-label', choice.label)
        slider.oninput = () => { this.look = tidy({ ...this.look, [key]: +slider.value }); write('sunvale.look', this.look); this.wear(this.look) }
        line.append(el('span', '', choice.ends[0]), slider, el('span', '', choice.ends[1]))
        box.append(line)
      } else for (const [word, entry] of Object.entries(choice.colours ?? choice.options)) {
        const b = el('button', choice.colours ? 'dye' : '', choice.colours ? '' : entry[0])
        if (choice.colours) { b.style.setProperty('--dye', '#' + entry[1]); b.setAttribute('aria-label', entry[0]); b.title = entry[0] }
        b.setAttribute('aria-pressed', look[key] === word)
        b.dataset.pick = key + word
        b.onclick = () => this.set({ ...this.look, [key]: word })
        box.append(b)
      }
      body.append(box)
    }
    if (kept) body.querySelector(`[data-pick="${kept}"]`)?.focus({ preventScroll: true })
  }
}
