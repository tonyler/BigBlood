import { TICK, Walker } from './walker.js'

// What a player asks for, tick by tick, as it goes to the referee (server/judge.js). The dog moves at
// once on the player's own screen; the referee does the same steps by the same rules and is right.
// So a page can only ask. Where it says it stands is compared, never believed.
const { PI, round, max, min } = Math
export const ASK = { run: 1, jump: 2, low: 4, up: 8, helps: 16, use: 32, chute: 64, held: 128 }
// Goes up when a page and a referee of different age would no longer understand each other.
export const SPEAKS = 1
export const MOST_STEPS = 24            // in one message
const HEAD = 30, STEP = 8, TURN = 65536 / (2 * PI), KIND = 1
const pack7 = v => round(max(-1, min(1, +v || 0)) * 127), pack16 = yaw => ((round((+yaw || 0) * TURN) % 65536) + 65536) % 65536

// One tick's wish, rounded the way it travels, so that both sides do their sums with the same numbers.
export const wish = (w, side, forward, use = false) => ({ side: pack7(side) / 127, forward: pack7(forward) / 127, yaw: pack16(w.yaw) / TURN, pitch: round(w.pitch * 10000) / 10000, does: (w.sprint ? ASK.run : 0) | (w.jump ? ASK.jump : 0) | (w.crouch ? ASK.low : 0) | (w.up ? ASK.up : 0) | (w.helps ? ASK.helps : 0) | (use ? ASK.use : 0) | (w.chute ? ASK.chute : 0) | (w.held ? ASK.held : 0) })
export function does(w, s, beat = Walker.prototype.beat) {
  w.yaw = s.yaw; w.pitch = s.pitch
  w.sprint = s.does & ASK.run ? 1 : 0; w.jump = !!(s.does & ASK.jump); w.crouch = !!(s.does & ASK.low); w.up = !!(s.does & ASK.up); w.helps = !!(s.does & ASK.helps); w.chute = !!(s.does & ASK.chute); w.held = !!(s.does & ASK.held)
  // The wind of that very moment, on both sides.
  if (s.now !== undefined) w.now = s.now
  beat.call(w, s.side, s.forward)
}
// `first`: the number of the first of these ticks; `era`: goes up with every correction; `at`: where that led.
// `now`: the time of day of the first tick, by the referee's clock; 0 when nobody told it.
export function pack(first, era, at, steps, now = 0) {
  const v = new DataView(new ArrayBuffer(HEAD + steps.length * STEP))
  v.setUint8(0, KIND); v.setUint32(1, first); v.setUint32(5, era); at.forEach((n, i) => v.setFloat32(9 + i * 4, n)); v.setUint8(21, steps.length); v.setFloat64(22, now)
  steps.forEach((s, i) => { const a = HEAD + i * STEP; v.setInt8(a, round(s.side * 127)); v.setInt8(a + 1, round(s.forward * 127)); v.setUint16(a + 2, round(s.yaw * TURN)); v.setInt16(a + 4, round(s.pitch * 10000)); v.setUint16(a + 6, s.does) })
  return v.buffer
}
// Null for anything that is not exactly such a message.
export function unpack(data) {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null
  if (!bytes || bytes.length < HEAD + STEP || bytes.length > HEAD + MOST_STEPS * STEP) return null
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = v.getUint8(21), at = [0, 1, 2].map(i => v.getFloat32(9 + i * 4)), now = v.getFloat64(22)
  if (v.getUint8(0) !== KIND || bytes.length !== HEAD + n * STEP || !at.every(Number.isFinite) || !Number.isFinite(now)) return null
  const steps = Array.from({ length: n }, (_, i) => { const a = HEAD + i * STEP; return { side: max(-1, v.getInt8(a) / 127), forward: max(-1, v.getInt8(a + 1) / 127), yaw: v.getUint16(a + 2) / TURN, pitch: max(-1.45, min(1.45, v.getInt16(a + 4) / 10000)), does: v.getUint16(a + 6) & 255 } })
  return { first: v.getUint32(1), era: v.getUint32(5), at, steps, now }
}

// All that decides the next tick, to put a dog somewhere on both sides alike.
const PLAIN = ['x', 'foot', 'z', 'rise', 'support', 'sunk', 'snowed', 'air', 'under', 'leap', 'rest', 'wish', 'late', 'stuck', 'low', 'swim', 'slide', 'immersion', 'lift'], FLAGS = ['grounded', 'swimming', 'sliding', 'crouching', 'leapt', 'gasp']
export const state = w => ({ n: PLAIN.map(k => +w[k] || 0), f: FLAGS.map(k => w[k] ? 1 : 0), go: [...w.go], drift: [...w.drift], slip: w.slip && { ...w.slip } })
export function put(w, s) {
  w.ride = w.climb = w.vault = w.dive = w.tumble = w.deck = w.shown = null; w.slip = s.slip ? { ...s.slip } : null
  PLAIN.forEach((k, i) => { w[k] = s.n[i] }); FLAGS.forEach((k, i) => { w[k] = !!s.f[i] })
  w.go[0] = s.go[0]; w.go[1] = s.go[1]; w.drift[0] = s.drift[0]; w.drift[1] = s.drift[1]
  w.was = [w.x, w.foot, w.z]; w.true = [...w.was]
}

// Between two ticks a dog is shown on its way. This is where it really is.
const real = w => ['x', 'foot', 'z'].map((k, i) => w.shown && w[k] === w.shown[i] ? w.true[i] : w[k])

// The page's side: notes every tick the walker makes, tells the referee, and does the last ones again when it was wrong.
// Some of what a dog does the referee does not work out itself: sitting in a car, a rope between two, a mini game.
// `why` names that: { why, ... }, or null while it walks. Then no ticks go out; the referee is told how it begins and
// where it ends, and watches in between that nothing goes faster or farther than it can.
export class Caller {
  constructor(walker, send, { why = () => null, release = () => {} } = {}) {
    Object.assign(this, { walker, send, why, release, next: 0, era: 0, notes: [], fresh: [], fixes: 0, use: false, frame: 0, mode: null })
    walker.beat = (side, forward) => this.beat(side, forward)
    // Limp or in a seat no more ticks come: what is left goes at once.
    walker.update = (...a) => { this.frame = walker.now; this.look(); Walker.prototype.update.apply(walker, a); this.look(); if (walker.tumble || walker.ride) this.flush() }
  }
  beat(side, forward) {
    const { walker: w } = this
    if (this.mode) { Walker.prototype.beat.call(w, side, forward); return }
    const { yaw, pitch } = w, s = wish(w, side, forward, this.use), next = this.fresh.length ? this.fresh[0].now + this.fresh.length * TICK : 0
    this.use = false
    s.now = this.frame && Math.abs(next - this.frame) < 0.1 ? next : this.frame
    this.does(s)
    // The eyes stay as fine as they were, unless the tick itself turned them.
    if (w.yaw === s.yaw) w.yaw = yaw
    if (w.pitch === s.pitch) w.pitch = pitch
  }
  // Does it still walk, or has something else begun or ended?
  look() {
    const now = this.why(), { mode, walker: w } = this
    if (now ? mode && now.why === mode.why && now.i === mode.i && now.seat === mode.seat : !mode) return
    this.flush()
    this.mode = now
    if (now) this.says(); else { [w.x, w.foot, w.z] = real(w); const s = { ...state(w), slip: null }; put(w, s); this.send(JSON.stringify({ t: 'walks', e: this.era, s })) }
  }
  says() { const { walker: w } = this; this.send(JSON.stringify({ t: 'free', e: this.era, ...this.mode, at: real(w) })) }
  flush() {
    const { walker: w, fresh } = this
    if (!fresh.length) return
    this.send(pack(this.next - fresh.length, this.era, real(w), fresh, fresh[0].now)); this.fresh = []
  }
  // The referee saw it end up elsewhere after tick `upto`: from there the later ticks are done once more,
  // and sent once more, because it threw away what came after. `force`: it does not believe the rest either.
  fix({ upto, era, state: s, force }) {
    const { walker: w } = this, { yaw, pitch, jump, sprint, crouch, up, chute, held, now } = w, since = this.next - upto
    const again = !this.mode && since > 0 && since <= this.notes.length ? this.notes.slice(-since) : []
    Object.assign(this, { era, next: upto, notes: [], fresh: [] }); this.fixes++
    if (this.mode && !force) { this.says(); return }
    this.mode = null; this.release()
    put(w, s)
    for (const n of again) this.does(n)
    Object.assign(w, { yaw, pitch, jump, sprint, crouch, up, chute, held, now, was: [w.x, w.foot, w.z], true: [w.x, w.foot, w.z], shown: null })
  }
  // A new line: all begins at nought.
  begin(era) { Object.assign(this, { era, next: 0, notes: [], fresh: [] }); if (this.mode) this.says() }
  does(s) {
    // One message is one stretch of time. What came before a gap goes first, from where that led.
    if (this.fresh.length && s.now && Math.abs(this.fresh[0].now + this.fresh.length * TICK - s.now) > 1e-6) this.flush()
    does(this.walker, s)
    this.notes.push(s); this.fresh.push(s); this.next++
    if (this.notes.length > 300) this.notes.shift()
    if (this.fresh.length >= 3) this.flush()
  }
}
export { TICK }
