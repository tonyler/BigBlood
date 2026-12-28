// Keeps the game smooth on any computer: watches how long frames take and gives up a little of what
// costs most, the plants far out first (nobody sees it, the woods behind them stay) and then sharpness.
// When there is time to spare for a good while it takes them back.
const LATE = 0.024, EASY = 0.0175       // seconds a frame
const PLANTS = [1.15, 1, 0.85, 0.72, 0.6], SHARP = [1, 0.85, 0.72, 0.6, 0.5]
export class Pace {
  constructor(at = 1) { Object.assign(this, { start: at, step: at, sum: 0, n: 0, calm: 0, wait: 8, rest: 0, first: 0, far: PLANTS[at] }) }
  get last() { return PLANTS.length + SHARP.length - 2 }
  // 1: as `quality` says. `far` moves slowly, so that nobody sees it move.
  get plants() { return PLANTS[Math.min(this.step, PLANTS.length - 1)] }
  get ease() { return SHARP[Math.max(0, this.step - PLANTS.length + 1)] }
  // Nothing more to give up, and still late.
  get beaten() { return this.step === this.last && this.rest === 0 }
  frame(dt) {
    if (!(dt > 0) || dt > 0.4) return                          // the page was away
    this.far += Math.sign(this.plants - this.far) * Math.min(Math.abs(this.plants - this.far), dt * 0.04)
    this.sum += dt
    if (++this.n < 20 || this.sum < 1) return
    const mean = this.sum / this.n
    this.sum = this.n = 0
    if (this.rest > 0) { this.rest--; return }
    if (mean > LATE) {
      if (this.step <= this.start) this.first = mean
      // All given up and no faster: something else holds it back, such as a phone that saves its
      // battery with 30 frames a second. Then it may as well look good.
      if (this.step === this.last && mean > this.first * 0.93 && mean < 0.036) { this.step = this.start; this.rest = 90; this.calm = 0; return }
      // Went up too soon: wait longer before the next try.
      if (this.up) { this.wait = Math.min(120, this.wait * 2); this.up = false }
      this.calm = 0
      if (this.step < this.last) this.step += mean > 0.045 ? Math.min(2, this.last - this.step) : 1
    } else if (mean < EASY) {
      if (++this.calm < this.wait) return
      this.calm = 0
      if (this.step > 0) { this.step--; this.up = true }
    } else this.calm = Math.max(0, this.calm - 1)
    if (this.up && this.calm > 5) this.up = false
  }
}
