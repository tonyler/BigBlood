// The walking thumb on a touch screen. The ring comes to wherever the thumb lands. Pushed past
// its edge the dog runs; pushed on up to the lock and let go there, it keeps going by itself:
// running, driving or flying. The next touch of the left thumb takes over again.
const { hypot, min, max, abs, sign } = Math
const RING = 56, LOCK = 112, RUN = 1.12

export class Stick {
  constructor(el) {
    this.el = el
    this.knob = el.querySelector('i'); this.held = false; this.locked = false; this.x = this.y = this.side = 0; this.far = 0; this.ready = false
    this.wheel = false                                        // in a kart it is a wheel: only left and right count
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
    // Pushed too far, the ring comes along, so turning the other way works at once.
    if (this.wheel) { const over = px - this.from[0] - sign(px - this.from[0]) * RING * 1.1; if (abs(px - this.from[0]) > RING * 1.1) { this.from[0] += over; this.el.style.left = this.from[0] + 'px' } }
    const u = (px - this.from[0]) / RING, w = (this.from[1] - py) / RING, l = max(1, hypot(u, w))
    this.x = u / l; this.y = w / l
    this.far = w > 0.4 && abs(u) < w * 2 ? hypot(u, w) : 0
    this.side = max(-1, min(1, u))
    this.ready = !this.wheel && w * RING > this.up - 20 && abs(u) * RING < 48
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
    // A kart: how far sideways, whatever the thumb does up and down; back only when it is pulled straight back.
    if (this.wheel) { const v = this.held ? this.side : 0, a = max(0, abs(v) - 0.1) / 0.8; return { x: sign(v) * min(1, a ** 1.25), y: this.y < -0.8 && abs(v) < 0.5 ? -1 : 0 } }
    const near = steers ? 0.24 : 0.08, soft = v => abs(v) < near ? 0 : sign(v) * (abs(v) - near) / (1 - near)
    return { x: soft(this.x), y: soft(this.y) }
  }
}
