import { ground } from './world/terrain.js'
import { START } from './world/plan.js'
import { stepTo } from './menu.js'

// The title: the player's own Huahua on the roof of the post office, by the clock, and the town below it. What one
// can do there is the form #name in index.html; whoever comes for the first time is asked for a name after "Play".
const ROOF = { x: 64.6, z: 72.4, yaw: 0.95, foot: 7 }, EYE = [68.5, 8.75, 68.5], AIM = [57, 9.5, 92]
const { sin, cos, atan2, hypot } = Math
const SPLASHES = ['Now with pie!', 'Bring a rope!', 'Mind the avalanche!', 'Every dog has its day!', 'Sit. Stay. Play!', 'The sofa might be a dog!', 'Good dogs only!', 'Duck! And cover!', 'Who ate the pie?', 'Look up, there is a village!', 'Beware of the corn!', 'Zoomies allowed!', 'Howl at the stage!', 'Never trust a barrel!', 'Best played with friends!']

export class Title {
  // `goes(sheet)` opens a sheet of the menu over the title.
  constructor(form, { walker, goes }) {
    Object.assign(this, { form, walker, on: true, t: 0 })
    const $ = q => form.querySelector(q)
    this.first = $('.first'); this.who = $('.who'); this.input = $('input[type=text]'); this.play = $('.play'); this.as = $('.as')
    $('.splash').textContent = SPLASHES[Math.floor(Math.random() * SPLASHES.length)]
    this.play.onclick = () => this.input.value.trim() ? form.requestSubmit() : this.asks(true)
    this.as.onclick = () => this.asks(true)
    $('.back').onclick = () => this.asks(false)
    for (const b of form.querySelectorAll('[data-sheet]')) b.onclick = () => { this.from = b; goes(b.dataset.sheet) }
    Object.assign(walker, ROOF); this.tells()
  }
  tells() { const name = this.input.value.trim(); this.as.hidden = !name; this.as.querySelector('b').textContent = name }
  // The name and the voice, or back to the list.
  asks(on) {
    this.who.hidden = !on; this.first.hidden = on; this.tells()
    if (on) this.input.focus(); else this.focus()
  }
  focus(at = this.play) { if (!document.body.classList.contains('by-touch')) at.focus({ preventScroll: true }) }
  // The sheet over it is closed again.
  back() { this.focus(this.from) }
  // The keys of a console: up and down, Enter by itself, Escape one step back.
  key(a) {
    if (a.code === 'Escape') { if (!this.who.hidden) this.asks(false); return }
    const y = { ArrowUp: -1, ArrowDown: 1 }[a.code], x = a.target?.type === 'text' ? 0 : { ArrowLeft: -1, ArrowRight: 1 }[a.code]
    if (y || x) { a.preventDefault(); stepTo([this.form], [x ?? 0, y ?? 0]) }
  }
  // Into the valley, where everybody begins.
  leaves() { this.on = false; Object.assign(this.walker, { ...START, pitch: -0.1, foot: ground(START.x, START.z), rise: 0 }) }
  // The picture drifts a little, as if somebody held it.
  update(watch, dt, calm) {
    if (!this.on) return
    this.t += calm ? 0 : Math.min(dt, 0.1)
    // The dog stands in the free part of the picture, right of the list; in a narrow one the view turns less.
    const s = sin(this.t * 0.16), u = sin(this.t * 0.11), x = EYE[0] + s * 0.7, z = EYE[2] + s * 0.55, eye = EYE[1] + u * 0.12
    Object.assign(watch, { x, z, eye, over: 1, yaw: atan2(AIM[0] - x, z - AIM[2]) + s * 0.03, pitch: atan2(AIM[1] - eye, hypot(AIM[0] - x, AIM[2] - z)), roll: 0 })
  }
}
