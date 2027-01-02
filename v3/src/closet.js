import { CHOICES, LOGO, SPECIAL, TABS, surprise, tidy, without } from './character/looks.js'
import { MOVES } from './character/moves.js'
import { TILES, WIDE } from './tiles.js'

// The screen where a player dresses their Huahua. Its buttons are made from CHOICES in looks.js and MOVES in moves.js, so a
// new hat or a new move shows up here by itself. One place of the dog at a time: its pieces as pictures, and under them the
// colours for it. So all there is to choose lies under the thumb, and hardly anything has to be scrolled.
const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
const read = key => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* private windows may refuse */ } }
// The colour that belongs to a place. It is only worth choosing when something is worn there; eyes one always has.
export const DYED = { hair: 'hairColour', brows: 'hairColour', beard: 'hairColour', eyes: 'eyeColour', hat: 'hatColour', neck: 'neckColour', top: 'topColour', bottom: 'bottomColour', shoes: 'shoesColour', back: 'backColour' }
const second = new Set(Object.values(DYED))
export const placesOf = tab => Object.keys(CHOICES).filter(key => CHOICES[key].tab === tab && !second.has(key))
// Drawings of the places, on a square of 24.
const draw = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d.startsWith('<') ? d : `<path d="${d}"/>`}</svg>`
const SIGNS = {
  coat: 'M12 3q6 7.5 6 11.5a6 6 0 0 1-12 0Q6 10.5 12 3z',
  marks: '<path d="M12 11.5q4 0 5 4.5 0 3.5-3 3-2-.7-4 0-3 .5-3-3 1-4.5 5-4.5z"/><circle cx="5" cy="11" r="1.9"/><circle cx="9.3" cy="6.5" r="2"/><circle cx="14.7" cy="6.5" r="2"/><circle cx="19" cy="11" r="1.9"/>',
  hair: 'M5 20q-1.5-8 2-11-1.5-1.5-2-4 3.5 2 5 1 0-2.5 1-4 1.5 1.5 2.5 4 2.5 0 4.5-1.5-.5 2.5-1.5 4 4 3.5 2.5 11.5-1-6-4-7.5-5 1.5-8 0-2 2-2 7.5z',
  eyes: '<path d="M2.5 12q9.5-11 19 0-9.5 11-19 0z"/><circle cx="12" cy="12" r="2.8"/>',
  ears: 'M5 20Q2.5 9 5 3q6.5 4 6.5 11M19 20Q21.5 9 19 3q-6.5 4-6.5 11',
  brows: '<path d="M3 9.5q3-5 7.5-2.5M21 9.5q-3-5-7.5-2.5"/><circle cx="7" cy="15" r="2"/><circle cx="17" cy="15" r="2"/>',
  mouth: 'M12 6v4.5q-1 6.5-8 4.5M12 10.5q1 6.5 8 4.5',
  beard: 'M12 11q-3-3.5-5.5 0T2 11.5q1.5 6 6 5 3-.8 4-3 1 2.2 4 3 4.5 1 6-5-2 3-4.5-.5T12 11z',
  nose: 'M4.5 9q7.5-6 15 0-1 6.5-7.5 7.5Q5.5 15.5 4.5 9zM12 16.5V21',
  cheeks: '<circle cx="6" cy="13" r="3.5"/><circle cx="18" cy="13" r="3.5"/><path d="M10.5 17q1.5 1.5 3 0"/>',
  hat: 'M2.5 17q9.5 4.5 19 0M6 17.5V12q0-6 6-6t6 6v5.5M6 14.5q6 2 12 0',
  glasses: '<circle cx="7" cy="13" r="4"/><circle cx="17" cy="13" r="4"/><path d="M11 12.5q1-1 2 0M3 12 1.8 9.5M21 12l1.2-2.5"/>',
  neck: 'M10 10 3 6.5v11L10 14zM14 10l7-3.5v11L14 14zM10 9.5h4v5h-4z',
  top: 'M8.5 4q3.5 3 7 0L21.5 7.5 19 12.5 16.5 11v9.5h-9V11L5 12.5 2.5 7.5z',
  bottom: 'M6.5 4h11l1.8 16.5h-5L12 10.5l-2.3 10h-5zM6.2 7.5h11.6',
  shoes: 'M3 19V8h6q.5 4 5.5 5 6.5 1 7 6zM3 16h18',
  back: 'M8.5 7V5.5a3.5 3.5 0 0 1 7 0V7M5 20.5V11.5q0-4.5 4.5-4.5h5q4.5 0 4.5 4.5v9zM8.5 20.5v-6h7v6M5 11.5h14',
  none: '<circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/>'
}
// Where a piece is on the sheet of pictures, wear.webp. One that is not on it yet is a word.
const high = Math.ceil(TILES.length / WIDE)
export function framed(key, word) {
  const i = TILES.indexOf(key + ':' + word)
  return i < 0 ? '' : `${i % WIDE / (WIDE - 1) * 100}% ${Math.floor(i / WIDE) / Math.max(1, high - 1) * 100}%`
}
// From where a place is looked at: how near, 0 to 1, how high above the ground, and from behind if it is the back.
const VIEWS = { hat: [0.9, 0.88], glasses: [1, 0.84], neck: [0.9, 0.66], top: [0.55, 0.56], bottom: [0.6, 0.42], shoes: [0.9, 0.3], back: [0.6, 0.58] }
const PLAIN = [0.3, 0.58], FACE = [1, 0.84]

export class Closet {
  // `wear` is called with every new look, `close` when the player is done, `turns(from)` when the dog shall be seen from
  // the front, 0, or from behind, 1.
  constructor(panel, moves, { wear, close, behind, turns = () => {}, preview = () => {} }) {
    this.panel = panel; this.row = moves; this.wear = wear; this.turns = turns; this.preview = preview
    // `wish` is what the player chose and what is kept; `look` is that without special pieces the wallet does not have, or not yet.
    this.wish = tidy(read('sunvale.look')); this.look = without(this.wish); this.owns = {}; this.tab = TABS[0]; this.move = 'stand'
    this.at = Object.fromEntries(TABS.map(name => [name, placesOf(name)[0]])); this.before = null
    this.behind = !!read('sunvale.behind')
    const tabs = this.tabs = el('div', 'tabs'), places = this.places = el('div', 'places'), body = this.body = el('div', 'body'), strip = this.strip = el('div', 'strip'), foot = el('div', 'foot')
    tabs.setAttribute('role', 'tablist')
    for (const name of TABS) {
      const b = el('button', '', name)
      b.setAttribute('role', 'tab')
      b.onclick = () => { this.tab = name; this.show() }
      tabs.append(b)
    }
    places.setAttribute('role', 'group'); places.setAttribute('aria-label', 'Where')
    strip.setAttribute('role', 'group')
    const button = (text, on, name = '') => { const b = el('button', name, text); b.onclick = on; foot.append(b); return b }
    button('Random look', () => this.swap(surprise()))
    // A whole outfit is not lost by one wrong tap.
    this.undo = button('', () => { const { before } = this; if (before) { this.set(before); this.before = null; this.draw() } else this.swap(LOGO) })
    this.view = button('', () => { this.behind = !this.behind; write('sunvale.behind', this.behind); behind(this.behind); this.draw() })
    button('Done', close, 'done lead')
    panel.append(tabs, places, body, strip, foot)
    for (const [name, [text]] of Object.entries(MOVES)) {
      const b = el('button', '', text)
      b.onclick = () => { this.move = name; this.draw() }
      b.dataset.move = name
      moves.append(b)
    }
    this.draw()
  }
  get doing() { return MOVES[this.move][1] }
  get place() { return this.at[this.tab] }
  // How near and how high the eye shall be for what is chosen now.
  get sight() { return VIEWS[this.place] ?? (['Face', 'Hair'].includes(this.tab) ? FACE : PLAIN) }
  // How much of the page's width the panel takes; the same as --closet in index.html.
  static share(wide) { return Math.min(Math.max(wide * 0.47, 320), 430) / wide }
  allows(owns) {
    this.owns = owns
    const look = without(this.wish, word => !!owns[word])
    if (JSON.stringify(look) === JSON.stringify(this.look)) { this.draw(); return }
    this.look = look; this.wear(look); this.draw()
  }
  set(look) {
    this.before = null
    this.wish = tidy(look)
    this.look = without(this.wish, word => !!this.owns[word])
    write('sunvale.look', this.wish)
    this.wear(this.look)
    this.draw()
  }
  swap(look) { const was = this.wish; this.set(look); this.before = was; this.draw() }
  open(on) {
    if (!on) this.shop?.back()
    this.panel.hidden = this.row.hidden = !on
    if (on) { this.move = 'stand'; this.before = null; this.back = false; this.show() }
  }
  // Another tab or place is open: the dog turns to show it.
  show() {
    this.draw()
    this.body.scrollTop = 0
    this.body.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
    const back = this.place === 'back'
    if (back !== this.back) this.turns(+back)
    this.back = back
  }
  draw() {
    const { look, body, places, strip, place } = this, choice = CHOICES[place]
    for (const b of this.tabs.children) b.setAttribute('aria-selected', b.textContent === this.tab)
    for (const b of this.row.children) b.setAttribute('aria-pressed', b.dataset.move === this.move)
    this.view.textContent = this.behind ? 'View: from behind' : 'View: own eyes'
    this.undo.textContent = this.before ? 'Undo' : 'Original look'
    const kept = document.activeElement?.dataset?.pick
    const pick = (box, key, word, name, className) => {
      const b = el('button', className)
      b.setAttribute('aria-label', name); b.title = name
      b.setAttribute('aria-pressed', look[key] === word)
      b.dataset.pick = key + word
      b.onclick = () => this.set({ ...this.wish, [key]: word })
      box.append(b)
      return b
    }
    // The places of this tab.
    const all = placesOf(this.tab)
    places.hidden = all.length < 2
    places.replaceChildren(...(places.hidden ? [] : all).map(key => {
      const b = el('button'), { label } = CHOICES[key]
      b.innerHTML = draw(SIGNS[key]); b.append(el('span', '', label))
      b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', key === place); b.dataset.pick = 'place ' + key
      b.onclick = () => { this.at[this.tab] = key; this.show() }
      return b
    }))
    // What is worn there, by name, and all there is for it.
    const list = choice.colours ?? choice.options, title = el('h3', '', choice.label), box = el('div', 'tiles')
    if (list) title.append(el('span', '', list[look[place]][0]))
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', choice.label)
    body.replaceChildren(title)
    if (choice.range) {
      const line = el('label', 'range'), slider = el('input')
      Object.assign(slider, { type: 'range', min: choice.range[0], max: choice.range[1], step: 0.05, value: look[place] })
      slider.setAttribute('aria-label', choice.label)
      slider.oninput = () => { this.before = null; this.wish = tidy({ ...this.wish, [place]: +slider.value }); this.look = { ...this.look, [place]: this.wish[place] }; write('sunvale.look', this.wish); this.wear(this.look); this.undo.textContent = 'Original look' }
      line.append(el('span', '', choice.ends[0]), slider, el('span', '', choice.ends[1]))
      body.append(line)
    } else {
      body.append(box)
      for (const [word, entry] of Object.entries(list)) {
        const special = Object.hasOwn(SPECIAL, word)
        if (special && !this.shop) continue
        const b = pick(box, place, word, entry[0], 'tile'), at = framed(place, word)
        if (special) this.shop.tile(b, word, entry[0])
        if (choice.colours) { b.append(el('i', 'paint')); b.firstChild.style.background = '#' + entry[1] }
        else if (word === 'none') b.innerHTML = draw(SIGNS.none)
        else if (at) { b.append(el('i', 'pic')); b.firstChild.style.backgroundPosition = at; b.firstChild.style.backgroundSize = `${WIDE * 100}% ${high * 100}%` }
        b.append(el('span', b.firstChild ? '' : 'alone', entry[0]))
      }
    }
    // The colours for it, side by side like a box of paints.
    const dye = DYED[place]
    strip.hidden = !dye || look[place] === 'none'
    strip.replaceChildren()
    if (dye) {
      strip.setAttribute('aria-label', CHOICES[dye].label)
      for (const [word, [name, hex]] of Object.entries(CHOICES[dye].colours)) pick(strip, dye, word, name, 'dye').style.setProperty('--dye', '#' + hex)
    }
    if (kept) this.panel.querySelector(`[data-pick="${kept}"]`)?.focus({ preventScroll: true })
  }
}
