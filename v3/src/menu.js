import { chips, binds, device } from './prompts.js'
import { glyph } from './glyphs.js'

// The menu behind the start button. The valley goes on meanwhile, since others may be in it.
const KEY = 'sunvale.controls'
const el = (tag, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e }
const coarse = matchMedia('(pointer:coarse)').matches
const START = { keys: 1, touch: 1, pad: 1, size: 1, flip: false, climb: coarse, shake: true, near: true }
const RANGE = { keys: [0.3, 3], touch: [0.4, 2.5], pad: [0.4, 2.2], size: [0.8, 1.3] }
// Whatever lies in the browser's store is checked before it is believed.
export function sane(saved) {
  const out = { ...START }
  for (const k in START) {
    const v = saved?.[k]
    if (RANGE[k]) { if (Number.isFinite(v)) out[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v)) } else if (typeof v === 'boolean') out[k] = v
  }
  return out
}
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }

const TABS = { keys: 'Keyboard and mouse', pad: 'Controller', touch: 'Touch' }
// By what one is doing: [title, [[deed, words, only on, and also], …]].
const DEEDS = [
  ['On foot', [['move', 'Walk, swim'], ['look', 'Look around'], ['sprint', 'Run', '', 'or tap W twice'], ['jump', 'Jump'], ['jump', 'In the air: dive, or open the parachute'], ['crouch', 'Crouch, slide on snow'], ['auto', 'Keep walking']]],
  ['Things', [['interact', 'Pick up, sit, talk, get in or out'], ['use', 'Use what you hold'], ['throw', 'Throw, harder when held'], ['drop', 'Put it down'], ['slots', 'Choose from the backpack'], ['unpack', 'Take off backpack or parachute']]],
  ['At the wheel', [['turn', 'Steer'], ['gas', 'Drive, brake, reverse'], ['horn', 'Horn, in a car or a boat'], ['boost', 'Faster, in a plane or a Fetch Cup buggy']]],
  ['You and others', [['view', 'See yourself, or through your own eyes'], ['dance', 'Dance'], ['voice', 'Voice chat'], ['paw', 'Raise a paw in the Town Howl'], ['sound', 'Game sound'], ['menu', 'This menu']]]
]
const THUMBS = [
  ['On foot', [['ring', 'Left thumb walks. Further out is faster; up to the lock keeps running'], ['look', 'Right thumb looks around, also while it holds a button'], ['jump', 'Jump. In the air: dive, or open the parachute'], ['low', 'Crouch, or slide on snow. Tap to stay low'], ['use', 'Whatever is near: pick up, sit, talk, get in']]],
  ['At the wheel', [['turn', 'Left thumb steers. In a plane it also climbs and dives'], ['gas', 'Gas, under the right thumb. Slide up and let go: it stays on'], ['brake', 'Brake, then backwards. With the gas: the tail swings round'], ['boost', 'Faster, in a plane or a Fetch Cup buggy'], ['out', 'Get out: at the top, beside the menu button']]],
  ['In the games', [['slide', 'Karts drive by themselves: steer with the left thumb, hold to drift, let go once it sparks for a push'], ['splat', 'Hold to shoot or throw, slide the thumb to aim']]]
]

const WAY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

// The sheets behind the first one.
const SHEETS = { wallet: 'Your wallet', people: 'Players and voice', options: 'Options', help: 'Help' }

// What the start button opens: a short list as on a console, and behind it the settings and every control.
export class Menu {
  // `ways`: what else can be done right now, as [words, deed]; `people` the list of who is here, `voice` the microphone; `exit` leads back to the title;
  // `account`: the wallet and its sheet, see account.js.
  constructor(root, { close, change, view, behind, sound, silent, exit, people, voice, ways = () => [], account }) {
    Object.assign(this, { root, close, change, view, behind, sound, silent, exit, people, voice, ways, account })
    this.set = sane(read()); this.tab = device.by; this.open = false; this.sheet = ''
    const head = el('header'), back = this.back = el('button', '', 'Back'), tabs = this.tabs = el('div', 'tabs')
    this.title = el('h2')
    back.onclick = () => { if (!this.steps()) this.close() }
    tabs.setAttribute('role', 'tablist')
    for (const [by, name] of Object.entries(TABS)) {
      const b = el('button', '', name)
      b.dataset.by = by; b.setAttribute('role', 'tab')
      b.onclick = () => { this.tab = by; this.draw(); this.body.scrollTop = 0 }
      tabs.append(b)
    }
    head.append(back, this.title, tabs)
    this.body = el('div', 'body')
    root.append(head, this.body)
    device.told.push(() => { if (this.open && this.sheet && this.sheet !== 'wallet') { this.tab = device.by; this.draw() } })
    change(this.set)
  }
  // `first`: the sheet it opens with; over the title that is all there is.
  show(on, first = '') {
    this.open = on; this.root.hidden = !on; this.first = first
    if (on) this.turn(first); else this.sheet = ''
  }
  key(a) { const way = WAY[a.code]; if (way && !(way[0] && a.target?.type === 'range')) { a.preventDefault(); stepTo([this.root], way) } }
  // To one of the sheets, or back to the list, where the one it came from is chosen.
  turn(sheet) {
    const from = this.sheet
    this.sheet = sheet; this.tab = device.by
    if (sheet === 'wallet') this.account.opens()
    this.draw(); this.body.scrollTop = 0
    const at = sheet ? this.back : this.body.querySelector(`[data-sheet="${from}"]`) ?? this.body.querySelector('button')
    if (device.by !== 'touch') at.focus({ preventScroll: true })
  }
  // One step back: true while there was one.
  steps() { if (this.sheet === this.first) return false; this.turn(''); return true }
  save(k, v) {
    this.set[k] = v
    try { localStorage.setItem(KEY, JSON.stringify(this.set)) } catch { /* private windows may refuse */ }
    this.change(this.set)
  }
  draw() {
    const { sheet } = this
    this.root.dataset.sheet = sheet
    this.title.textContent = SHEETS[sheet] ?? 'Sunvale'
    this.back.hidden = !sheet; this.tabs.hidden = sheet !== 'help'
    for (const b of this.tabs.children) b.setAttribute('aria-selected', b.dataset.by === this.tab)
    this.body.replaceChildren(sheet === 'help' ? this.deeds() : sheet === 'people' ? this.here() : sheet === 'wallet' ? this.account.root : sheet ? this.own() : this.list())
  }
  list() {
    const list = el('div', 'list'), put = (text, act, name = '') => { const b = el('button', name, text); b.onclick = act; list.append(b); return b }
    put('Resume game', this.close, 'lead')
    put(this.account.name, () => this.turn('wallet')).dataset.sheet = 'wallet'
    for (const [text, act] of this.ways()) put(text, act)
    for (const [sheet, text] of Object.entries(SHEETS)) if (sheet !== 'wallet') put(text, () => this.turn(sheet)).dataset.sheet = sheet
    const faq = el('a', '', 'FAQ')
    Object.assign(faq, { href: './faq.html', target: '_blank', rel: 'noopener', title: 'What Sunvale is and how it works, on a page of its own' })
    // A browser opens no second page for a controller. Then it takes this one's place.
    faq.onclick = () => { faq.target = navigator.userActivation?.isActive === false ? '_self' : '_blank' }
    list.append(faq)
    put('Exit game', this.exit)
    return list
  }
  deeds() {
    const { tab } = this, list = el('div', tab === 'touch' ? 'deeds thumbs' : 'deeds')
    if (tab === 'pad') list.append(el('p', 'fine', this.strange ? 'This browser does not know the buttons of your controller. Connect it again, or try another browser.' : 'Connect a controller by cable or Bluetooth, then press any button.'))
    for (const [title, deeds] of tab === 'touch' ? THUMBS : DEEDS) {
      const part = el('div', 'part')
      part.append(el('h3', '', title))
      for (const [deed, words, only, more] of deeds) {
        if (tab !== 'touch' && (!binds(deed)[tab === 'pad' ? 1 : 0] || only && only !== tab)) continue
        const r = el('div', 'deed'), m = el('div', 'marks')
        m.innerHTML = tab !== 'touch' ? chips(deed, tab) : deed === 'ring' ? '<i class="ring"></i>' : glyph(deed)
        r.append(el('span', '', words + (more && tab === 'keys' ? ', ' + more : '')), m); part.append(r)
      }
      list.append(part)
    }
    return list
  }
  check(own, text, on, set) {
    const l = el('label', 'check'), i = el('input')
    i.type = 'checkbox'; i.checked = on; i.onchange = () => set(i.checked)
    l.append(el('span', '', text), i); own.append(l)
    return i
  }
  // Who is in the valley, and whether they can hear this player.
  here() {
    const own = el('div', 'own'), said = el('p', 'fine'), { voice } = this
    const tell = () => { box.checked = voice.on(); said.textContent = voice.failed() ? 'The browser gave no microphone. Allow it in the settings of the browser, then try again.' : !box.checked ? 'Nobody can hear you.' : this.set.near ? 'Players near you can hear you.' : 'Only the Town Howl can hear you: voices of dogs nearby are switched off in the options.' }
    const box = this.check(own, 'Voice chat', voice.on(), on => voice.set(on).then(tell))
    own.append(said, el('h3', '', 'In this valley'), this.people)
    tell()
    return own
  }
  // The settings, of whatever one plays with right now.
  own() {
    const { tab, set } = this, own = el('div', 'own')
    const slide = (k, text) => {
      const l = el('label', 'range'), i = el('input'), o = el('output'), [min, max] = RANGE[k], tell = () => { o.textContent = Math.round(set[k] * 100) + ' %' }
      Object.assign(i, { type: 'range', min, max, step: 0.05, value: set[k] }); i.setAttribute('aria-label', text)
      i.oninput = () => { this.save(k, +i.value); tell() }
      tell(); l.append(el('span', '', text), o, i); own.append(l)
    }
    const check = (...a) => this.check(own, ...a)
    own.append(el('h3', '', 'Controls'))
    slide(tab, { keys: 'Mouse speed', touch: 'Looking speed', pad: 'Looking speed' }[tab])
    if (tab === 'touch') slide('size', 'Button size')
    check('Climb low steps automatically', set.climb, v => this.save('climb', v))
    check('Invert up and down', set.flip, v => this.save('flip', v))
    if (tab === 'pad') check('Vibration', set.shake, v => this.save('shake', v))
    own.append(el('h3', '', 'Picture and sound'))
    check('See yourself from behind', this.behind(), this.view)
    if (document.fullscreenEnabled) check('Full screen', !!document.fullscreenElement, on => { (on ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen())?.catch?.(() => {}) })
    check('Game sound', !this.silent(), this.sound)
    check('Voices of dogs nearby', set.near, v => this.save('near', v))
    own.append(el('p', 'fine', 'Voices nearby go straight from browser to browser, so whoever is close could find out your internet address. Switched off, no other player can. The Town Howl works either way.'))
    return own
  }
}

// ---- Menus with a controller -------------------------------------------------------------
// The stick or the cross goes to the nearest button that way; on a slider, left and right move it.
export function stepTo(roots, [x, y]) {
  const all = roots.flatMap(r => [...r.querySelectorAll('button,input,textarea,summary,a')]).filter(e => !e.disabled && e.getClientRects().length), at = document.activeElement
  if (!all.length) return
  if (!all.includes(at)) { all[0].focus(); return }
  if (x && at.type === 'range') { x > 0 ? at.stepUp(2) : at.stepDown(2); at.dispatchEvent(new Event('input', { bubbles: true })); return }
  const next = nearest(at.getBoundingClientRect(), all.filter(e => e !== at).map(e => [e, e.getBoundingClientRect()]), x, y)
  next?.focus(); next?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
}
// Of boxes, the closest one to that side; what lies straight ahead comes before what lies askew.
export function nearest(from, boxes, x, y) {
  const mid = b => [b.left + b.width / 2, b.top + b.height / 2], [cx, cy] = mid(from)
  let best = null, least = Infinity
  for (const [e, b] of boxes) {
    const [bx, by] = mid(b), ahead = (bx - cx) * x + (by - cy) * y
    if (ahead < 4) continue
    const gap = x ? Math.max(0, b.top - (from.top + from.height), from.top - (b.top + b.height)) : Math.max(0, b.left - (from.left + from.width), from.left - (b.left + b.width))
    const aside = Math.abs(x ? by - cy : bx - cx), far = ahead + gap * 4 + aside * 0.3
    if (far < least) { least = far; best = e }
  }
  return best
}
export function press() {
  const at = document.activeElement
  if (at?.matches?.('button,input[type=checkbox],summary,a')) { at.click(); return true }
  return false
}
