// Keeps the game smooth on any computer: watches how long frames take and gives up a little of what
// costs most, the plants far out first (nobody sees it, the woods behind them stay), then sharpness.
// Where a mist hides what is far (see haze.js) it comes a little closer as well.
// When there is time to spare for a good while it takes them back.
const EASY = 0.0175                     // seconds a frame
const PLANTS = [1.15, 1, 0.85, 0.72, 0.6, 0.6, 0.6, 0.6, 0.6], SHARP = [1, 1, 1, 1, 1, 0.85, 0.72, 0.6, 0.5], CLEAR = [1.1, 1, 0.92, 0.84, 0.76, 0.7, 0.66, 0.62, 0.6]
// A phone draws many dots with a small chip: there both go together.
const BOTH = { plants: [1.1, 1, 0.88, 0.88, 0.76, 0.76, 0.66, 0.6, 0.6], sharp: [1, 1, 1, 0.88, 0.88, 0.77, 0.77, 0.66, 0.56] }
export class Pace {
  // `late`: how many seconds a frame may take before something is given up. `step`: where it starts.
  constructor({ step = 1, late = 0.024 } = {}) {
    const small = late < 0.022
    this.lists = { plants: small ? BOTH.plants : PLANTS, sharp: small ? BOTH.sharp : SHARP }
    Object.assign(this, { late, start: step, step, sum: 0, n: 0, calm: 0, wait: 8, rest: 0, first: 0, easy: 0, tried: false, far: this.lists.plants[step], clear: CLEAR[step] })
  }
  get last() { return PLANTS.length - 1 }
  // 1: as `quality` says. `far` and `clear` move slowly, so that nobody sees them move.
  get plants() { return this.lists.plants[this.step] }
  get ease() { return this.lists.sharp[this.step] }
  // Nothing more to give up, and still late.
  get beaten() { return this.tried || this.step === this.last && this.rest === 0 }
  frame(dt) {
    if (!(dt > 0) || dt > 0.4) return                          // the page was away
    const go = (now, to, k) => now + Math.sign(to - now) * Math.min(Math.abs(to - now), dt * k)
    this.far = go(this.far, this.plants, 0.04); this.clear = go(this.clear, CLEAR[this.step], 0.03)
    this.sum += dt
    if (++this.n < 20 || this.sum < 1) return
    const mean = this.sum / this.n
    this.sum = this.n = 0
    this.easy = this.step === 0 && mean < EASY ? this.easy + 1 : 0          // seconds with nothing given up, and time to spare
    if (this.rest > 0) { this.rest--; return }
    if (mean > this.late) {
      if (this.step <= this.start) this.first = mean
      // All given up and no faster: something else holds it back, such as a phone that saves its
      // battery with 30 frames a second. Then it may as well look good. Next time it is still
      // begun one step plainer, for it may have been the phone after all.
      if (this.step === this.last && mean > this.first * 0.93 && mean < 0.036) { this.step = this.start; this.rest = 90; this.calm = 0; this.tried = true; return }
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
