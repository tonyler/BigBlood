import { device } from './prompts.js'
import { stepTo } from './menu.js'
import { page } from './sideways.js'

// What a visitor sees first, and at once: the logo and the list over a still picture of the title, while main.js makes
// the valley behind it. Every button works from the first moment. Whoever has chosen a name before the valley stands
// sees the loading screen (loading.js) until it does; nobody else ever sees it.
const body = document.body
const recall = key => { try { return localStorage.getItem(key) } catch { return null } }
const save = (key, value) => { try { localStorage.setItem(key, value) } catch { /* private windows may refuse */ } }
const SPLASHES = ['Now with pie!', 'Bring a rope!', 'Mind the avalanche!', 'Every dog has its day!', 'Sit. Stay. Play!', 'The sofa might be a dog!', 'Good dogs only!', 'Duck! And cover!', 'Who ate the pie?', 'Look up, there is a village!', 'Beware of the corn!', 'Zoomies allowed!', 'Howl at the stage!', 'Never trust a barrel!', 'Best played with friends!']

class First {
  constructor(form) {
    const $ = q => form.querySelector(q)
    Object.assign(this, { form, first: $('.first'), who: $('.who'), input: $('input[type=text]'), talk: $('input[type=checkbox]'), play: $('.play'), as: $('.as') })
    this.input.value = recall('sunvale.name') ?? ''; this.talk.checked = recall('sunvale.talk') === '1'
    $('.splash').textContent = SPLASHES[Math.floor(Math.random() * SPLASHES.length)]
    this.play.onclick = () => this.input.value.trim() ? form.requestSubmit() : this.asks(true)
    this.as.onclick = () => this.asks(true)
    $('.back').onclick = () => this.asks(false)
    for (const b of form.querySelectorAll('[data-sheet]')) b.onclick = () => this.opens(b)
    form.onsubmit = a => { a.preventDefault(); this.begins() }
    onkeydown = a => this.key(a)        // main.js takes the keys over
    this.tells(); this.focus()
  }
  tells() { const name = this.input.value.trim(); this.as.hidden = !name; this.as.querySelector('b').textContent = name }
  // The name and the voice, or back to the list.
  asks(on) {
    this.who.hidden = !on; this.first.hidden = on; this.tells()
    if (on) this.input.focus(); else this.focus()
  }
  focus(at = this.play) { if (device.by !== 'touch') at.focus({ preventScroll: true }) }
  // The sheet over the title is closed again.
  back() { this.focus(this.from) }
  // The keys of a console: up and down, Enter by itself, Escape one step back.
  key(a) {
    if (a.code === 'Escape') { if (!this.who.hidden) this.asks(false); return }
    const y = { ArrowUp: -1, ArrowDown: 1 }[a.code], x = a.target?.type === 'text' ? 0 : { ArrowLeft: -1, ArrowRight: 1 }[a.code]
    if (y || x) { a.preventDefault(); stepTo([this.form], [x ?? 0, y ?? 0]) }
  }
  // The name of the wallet, and with one the name may stay empty: the one kept with it comes back.
  wallet(name, on) {
    this.form.querySelector('[data-sheet=wallet]').textContent = name
    this.input.placeholder = on ? 'Empty: the name you had' : 'Any name you like'
  }
  // Options and help belong to the game: pressed too early, they open as soon as they can.
  opens(b) {
    this.from = b
    if (this.goes) { this.goes(b.dataset.sheet); return }
    this.wants?.removeAttribute('aria-busy'); this.wants = b; b.setAttribute('aria-busy', true)
  }
  begins() {
    const { input, talk } = this
    input.blur()
    if (input.value.trim()) save('sunvale.name', input.value.trim())
    save('sunvale.talk', talk.checked ? '1' : '0')
    page.fills()
    if (body.classList.contains('making')) body.classList.add('loading')
    if (this.enters) this.enters(input.value, talk.checked); else this.asked = true
  }
  // The valley stands. `enters(name, talk)` starts the game, `goes(sheet)` opens a sheet of the menu over the title.
  stands({ enters, goes }) {
    Object.assign(this, { enters, goes }); this.wants?.removeAttribute('aria-busy')
    if (this.asked) enters(this.input.value, this.talk.checked); else if (this.wants) goes(this.wants.dataset.sheet)
  }
}
export const first = new First(document.querySelector('#name'))
