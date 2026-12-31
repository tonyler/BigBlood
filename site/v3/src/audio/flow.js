import { RATE, SAMPLES, pack, unpack } from './packets.js'

// What happens to a voice between a microphone and the packets, and between the packets and a loudspeaker.
// Plain numbers in and out: the browser's audio thread runs it (thread.js), and so do the tests.
const { abs, ceil, floor, max, min, sin, cos, sqrt, PI } = Math
const PART = SAMPLES / 3                // 20 thousandths of a second: how closely a pause is looked for

// From the pace of the sound card down to 24000 samples a second. What is too high for that is taken away first,
// or it would come back as a whistle.
export class Narrow {
  constructor(rate) {
    this.step = rate / RATE
    // A short window of the waves below 10.5 kHz, looked up at any place between two samples.
    this.wide = ceil(12 * this.step); this.fine = 32; this.table = new Float32Array(this.wide * this.fine + 2)
    const cut = min(0.5, 10500 / rate)
    for (let i = 0; i < this.table.length; i++) { const x = i / this.fine, r = min(1, x / this.wide); this.table[i] = (x ? sin(2 * PI * cut * x) / (PI * x) : 2 * cut) * (0.42 + 0.5 * cos(PI * r) + 0.08 * cos(2 * PI * r)) }
    this.kept = new Float32Array(this.wide * 2); this.at = 0
  }
  // Hands every new sample to `take`.
  feed(sound, take) {
    const all = new Float32Array(this.kept.length + sound.length), { wide, fine, table } = this
    all.set(this.kept); all.set(sound, this.kept.length)
    // `at`: the next one, counted from the first sample that has enough on both sides.
    for (; this.at < sound.length; this.at += this.step) {
      const mid = this.at + wide, from = ceil(mid - wide), to = min(all.length - 1, floor(mid + wide))
      let sum = 0
      for (let i = from; i <= to; i++) { const x = abs(i - mid) * fine, k = x | 0; sum += all[i] * (table[k] + (table[k + 1] - table[k]) * (x - k)) }
      take(sum)
    }
    this.at -= sound.length
    this.kept = all.slice(sound.length)
  }
}

// Fills packets and holds back the pauses. The packet before the first word goes along, and so do a few after the last one.
export const PAUSE = { floor: 0.004, hum: 0.008, over: 2.6, after: 7 }
export class Teller {
  constructor(rate, send) { Object.assign(this, { narrow: new Narrow(rate), send, sound: new Float32Array(SAMPLES), n: 0, sum: 0, hum: 0.002, loud: false, left: 0, before: null, s: { at: 0, step: 0 }, open: false }) }
  // Whether this voice may be heard at all.
  opens(open) { if (!open && this.left) this.send(pack(new Float32Array(SAMPLES), this.s, true)); this.open = open; this.left = 0; this.before = null }
  feed(sound) { if (this.open) this.narrow.feed(sound, v => this.takes(v)) }
  takes(v) {
    this.sound[this.n++] = v; this.sum += v * v
    if (this.n % PART) return
    const now = sqrt(this.sum / PART)
    this.sum = 0
    // The room itself hums. That is learned slowly while it gets louder and at once when it gets quiet.
    this.hum = now < this.hum ? now : min(PAUSE.hum, this.hum + (now - this.hum) * 0.003)
    if (now > max(PAUSE.floor, this.hum * PAUSE.over)) this.loud = true
    if (this.n < SAMPLES) return
    this.n = 0
    if (this.loud) { if (!this.left && this.before) this.send(pack(this.before, this.s)); this.left = PAUSE.after } else if (this.left) this.left--
    else { this.before = this.sound.slice(); return }
    this.send(pack(this.sound, this.s, !this.left)); this.loud = false; this.before = null
  }
}

// Plays the packets of one voice evenly though they come unevenly. A little is kept in hand; when it was not
// enough it keeps more from then on, and when it has fallen behind it catches up a trifle faster than life.
export const KEEP = { least: 0.12, most: 0.42, more: 0.06, less: 0.02, late: 0.09, fast: 1.05, lost: 0.8 }
export class Listener {
  constructor(rate) { Object.assign(this, { step: RATE / rate, kept: [], have: 0, at: 0, keep: KEEP.least, on: false, ends: false, dry: false, gain: 0, ease: 1 / (0.006 * rate), last: [0, 0, 0, 0] }) }
  get wait() { return (this.have - this.at) / RATE }
  hears(bytes) {
    const p = unpack(bytes)
    if (!p) return
    this.kept.push(p.sound); this.have += SAMPLES; this.ends = p.last
    // The line stood still and all of it comes at once: what is over is over.
    while (this.wait > KEEP.lost) this.drops()
  }
  drops() { this.kept.shift(); this.have -= SAMPLES; this.at = max(0, this.at - SAMPLES) }
  // Fills `out`; true while there is something to hear.
  plays(out) {
    const { last } = this
    for (let i = 0; i < out.length; i++) {
      if (!this.on && this.have && (this.ends || this.wait >= this.keep)) { this.on = true; if (!this.dry) this.keep = max(KEEP.least, this.keep - KEEP.less); this.dry = false }
      if (this.on && this.at >= this.have) {
        this.on = false; this.have = this.at = 0; this.kept.length = 0
        // Not the end of a sentence, but a gap in the line.
        if (!this.ends) { this.dry = true; this.keep = min(KEEP.most, this.keep + KEEP.more) }
      }
      this.gain = this.on ? min(1, this.gain + this.ease) : max(0, this.gain - this.ease)
      if (this.on) {
        const was = this.at | 0, to = this.at + this.step * (this.wait > this.keep + KEEP.late ? KEEP.fast : 1), now = to | 0
        const x = this.at - was, [a, b, c, d] = last
        // A curve through four samples, not a straight line between two.
        out[i] = (b + 0.5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - d + x * (3 * (b - c) + d - a)))) * this.gain
        for (let k = was; k < now && k < this.have; k++) { last.shift(); last.push(this.kept[k / SAMPLES | 0][k % SAMPLES]) }
        this.at = to
        if (this.at >= SAMPLES * 2) this.drops()
      } else out[i] = last[1] * this.gain
    }
    return this.on || this.gain > 0
  }
}
