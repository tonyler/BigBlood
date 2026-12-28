// The walking thumb on a touch screen. The ring comes to wherever the thumb lands. Pushed past
// its edge the dog runs; pushed on up to the lock and let go there, it keeps going by itself:
// running, driving or flying. The next touch of the left thumb takes over again.
const { hypot, min, max, abs, sign } = Math
const RING = 56, LOCK = 112, RUN = 1.12

export class Stick {
  constructor(el) {
    this.el = el
    this.knob = el.querySelector('i'); this.held = false; this.locked = false; this.x = this.y = 0; this.far = 0; this.ready = false
    this.up = LOCK
  }
  grab(px, py) {
    this.lock(false)
    this.held = true; this.from = [px, py]
    // Close to the top of the screen the lock comes nearer.
    this.up = max(70, min(LOCK, py - 26))
    this.el.style.left = px + 'px'; this.el.style.top = py + 'px'; this.el.style.setProperty('--up', -this.up + 'px')
    this.el.classList.add('held')
    this.move(px, py)
  }
  move(px, py) {
    if (!this.held) return
    const u = (px - this.from[0]) / RING, w = (this.from[1] - py) / RING, l = max(1, hypot(u, w))
    this.x = u / l; this.y = w / l
    this.far = w > 0.7 && abs(u) < w * 1.1 ? hypot(u, w) : 0
    this.ready = w * RING > this.up - 20 && abs(u) * RING < 48
    this.show()
  }
  // `let go` at the lock and it holds; a thumb the system took away does not count.
  free(willing = false) {
    const locks = willing && this.held && this.ready
    this.held = this.ready = false; this.x = this.y = this.far = 0
    this.el.classList.remove('held'); this.el.style.left = this.el.style.top = ''
    if (locks) this.lock(true)
    this.show()
  }
  lock(on) {
    if (this.locked === on) return
    this.locked = on
    if (on) navigator.vibrate?.(15)
    this.show()
  }
  show() {
    this.knob.style.transform = `translate(${this.x * RING}px,${-(this.locked ? 1 : this.y) * RING}px)`
    this.el.classList.toggle('running', this.runs)
    this.el.classList.toggle('ready', this.ready)
    this.el.classList.toggle('locked', this.locked)
  }
  get runs() { return this.locked || this.far > RUN }
  // At the wheel a thumb pushed up means straight on, even when it is a little askew.
  read(steers) {
    if (this.locked) return { x: 0, y: 1 }
    const near = steers ? 0.24 : 0.08, soft = v => abs(v) < near ? 0 : sign(v) * (abs(v) - near) / (1 - near)
    return { x: soft(this.x), y: soft(this.y) }
  }
}
