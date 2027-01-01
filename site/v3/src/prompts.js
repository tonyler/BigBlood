// What the player plays with right now, and the names of its buttons on the screen. The texts
// say what to do; which key that is depends on whether the last touch came from a keyboard, a
// screen or a controller, and it changes at once when the player picks up another.
export const device = {
  by: matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys', family: 'xbox', told: [],
  use(by, family = this.family) {
    if (this.by === by && this.family === family) return
    this.by = by; this.family = family
    this.show()
    for (const f of this.told) f()
  },
  show() { for (const by of ['keys', 'touch', 'pad']) document.body.classList.toggle('by-' + by, by === this.by) }
}
device.show()

// Letters sit elsewhere on a French or German keyboard; the game goes by the place of a key, so say what is printed there.
let printed = null
navigator.keyboard?.getLayoutMap?.().then(map => { printed = map }).catch(() => {})
const letter = code => { const c = printed?.get(code); return /^[a-z]$/i.test(c ?? '') ? c.toUpperCase() : code.replace(/^Key/, '') }

const mouse = part => `<svg class="mouse" viewBox="0 0 20 26" aria-hidden="true"><rect x="2" y="2" width="16" height="22" rx="8" fill="#fffdf5"/>${{ left: '<path d="M10 2a8 8 0 0 0-8 8v2h8z" fill="#e79a1c"/>', right: '<path d="M10 2a8 8 0 0 1 8 8v2h-8z" fill="#e79a1c"/>', wheel: '<rect x="8" y="5" width="4" height="7" rx="2" fill="#e79a1c"/>', move: '' }[part]}<path d="M2 12h16M10 2v10" fill="none" stroke="#2e1e1a" stroke-width="1.6"/><rect x="2" y="2" width="16" height="22" rx="8" fill="none" stroke="#2e1e1a" stroke-width="2"/></svg>`
// Every deed: the keys, then the button on a controller. '~' is the mouse, '@' a stick.
const BIND = {
  move: ['KeyW KeyA KeyS KeyD', '@L'], look: ['~move', '@R'], sprint: ['Shift', 'ls'], jump: ['Space', 'a'], crouch: ['KeyC', 'b'],
  interact: ['KeyE', 'x'], use: ['KeyF', 'lt'], throw: ['~left', 'rt'], drop: ['KeyQ', 'down'], slots: ['1 – 5 ~wheel', 'lb rb'],
  unpack: ['KeyB', 'left'], dance: ['KeyG', 'y'], paw: ['KeyT', 'y'], answer: ['1 – 4', 'up right down left'], view: ['KeyV', 'view'], dress: ['KeyH', 'right'], voice: ['KeyN', 'up'],
  shoot: ['~left', 'rt'], burst: ['Shift ~left', 'rb'], load: ['KeyR', 'x'],
  auto: ['KeyR', ''], sound: ['KeyM', ''], menu: ['Esc', 'menu'], gas: ['KeyW KeyS', 'rt lt'], turn: ['KeyA KeyD', '@L'], horn: ['KeyF', 'y'], boost: ['Shift', 'rb'], take: ['~left', '']
}
const PADS = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View', menu: 'Menu' },
  play: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Share', menu: 'Options' },
  switch: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: '−', menu: '+' }
}
const ARROWS = { up: '▲', down: '▼', left: '◀', right: '▶' }
const key = (text, kind = '') => `<kbd class="key ${kind}">${text}</kbd>`
// The chips for one deed, as a piece of the page. All of it is written here, none comes from players.
export function chips(deed, by = device.by, family = device.family) {
  const [keys, buttons] = BIND[deed], names = PADS[family]
  if (by !== 'pad') return keys.split(' ').map(k => k[0] === '~' ? mouse(k.slice(1)) : k === '–' ? '–' : key(letter(k))).join('')
  return buttons.split(' ').filter(Boolean).map(b => b[0] === '@' ? key(b[1], 'stick') : b === 'ls' ? key('L', 'stick press') : ARROWS[b] ? key(ARROWS[b], 'cross') : key(names[b], 'abxy'.includes(b) ? `round ${b} ${family}` : 'wide')).join('')
}
export const binds = deed => BIND[deed]
// A line of them: [[deed, 'what it does'], …]. Only touches the page when it changed.
export function line(el, list) {
  const now = JSON.stringify([list, device.by, device.family, !!printed])
  if (el.prompts === now) return
  el.prompts = now
  el.replaceChildren(...list.map(([deed, words]) => {
    const one = document.createElement('div'), said = document.createElement('b')
    one.className = 'prompt'
    if (deed) one.innerHTML = chips(deed)
    said.textContent = words
    one.append(said)
    return one
  }))
}
