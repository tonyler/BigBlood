import { TICK, Walker } from './walker.js'
import { WAYS, Dive } from './sky.js'

// What a player asks for, tick by tick, as it goes to the referee (server/judge.js). The dog moves at
// once on the player's own screen; the referee does the same steps by the same rules and is right.
// So a page can only ask. Where it says it stands is compared, never believed.
const { PI, round, max, min } = Math
export const ASK = { run: 1, jump: 2, low: 4, up: 8, helps: 16, use: 32, chute: 64, held: 128, rope: 256, lets: 512,
  // What a driver does in one tick, and getting in, out, or being run over: see drive.js.
  rides: 1024, aims: 2048, board: 4096, leave: 8192, struck: 16384,
  // In a fight the same bits are the paws, see fights.js; from `kit` on, four of them: what the page believes it has.
  fire: 1024, load: 2048, kit: 4096 }
export const RIDING = ASK.rides | ASK.board | ASK.leave | ASK.struck
// Goes up when a page and a referee of different age would no longer understand each other.
export const SPEAKS = 3
export const DOGS = 200                 // from here on the number in front of a picture is that of a dog in a fight, see fights.js
export const MOST_STEPS = 24            // in one message
const HEAD = 30, STEP = 8, TURN = 65536 / (2 * PI), KIND = 1
const pack7 = v => round(max(-1, min(1, +v || 0)) * 127), pack16 = yaw => ((round((+yaw || 0) * TURN) % 65536) + 65536) % 65536

// One tick's wish, rounded the way it travels, so that both sides do their sums with the same numbers.
// `more`: what else happens at this tick, such as taking hold of a friend's rope.
export const wish = (w, side, forward, use = false, more = 0) => ({ side: pack7(side) / 127, forward: pack7(forward) / 127, yaw: pack16(w.yaw) / TURN, pitch: round(w.pitch * 10000) / 10000, does: (w.sprint ? ASK.run : 0) | (w.jump ? ASK.jump : 0) | (w.crouch ? ASK.low : 0) | (w.up ? ASK.up : 0) | (w.helps ? ASK.helps : 0) | (use ? ASK.use : 0) | (w.chute ? ASK.chute : 0) | (w.held ? ASK.held : 0) | more })
// `grips(w, now)`: takes hold of a rope that a dog holds, see ropes.js. `game`: the mini game it is in, whose own
// part of the tick comes first.
export function does(w, s, grips = null, game = null) {
  // In a race every tick is one of its kart's.
  if (game?.kart) { clocks(s, game); w.drive?.races(w, s, game); return }
  if (!game && s.does & RIDING) { if (s.now !== undefined) w.now = s.now; w.drive?.tick(w, s); return }
  w.yaw = s.yaw; w.pitch = s.pitch
  w.sprint = s.does & ASK.run ? 1 : 0; w.jump = !!(s.does & ASK.jump); w.crouch = !!(s.does & ASK.low); w.up = !!(s.does & ASK.up); w.helps = !!(s.does & ASK.helps); w.chute = !!(s.does & ASK.chute); w.held = !!(s.does & ASK.held)
  // The wind of that very moment, on both sides.
  if (s.now !== undefined) w.now = game ? 0 : s.now
  if (!game) {
    if (s.does & (ASK.lets | ASK.rope)) w.climb = null
    if (s.does & ASK.rope) grips?.(w, s.now)
    // A rope that was let go ends for its climber at the same moment on both sides.
    if (w.climb?.until && s.now >= w.climb.until && !(w.climb.mount > 0)) w.climb = null
    Walker.prototype.beat.call(w, s.side, s.forward)
    return
  }
  clocks(s, game)
  const still = game.begins > s.now
  if (still) w.jump = false
  game.does = s.does
  plays(game, w, s.now)
  if (w.tumble) return
  Walker.prototype.carried.call(w)
  if (still) Walker.prototype.beat.call(w, 0, 0); else Walker.prototype.beat.call(w, s.side, s.forward)
}
// No time there without a tick and no tick without time, whatever the clock of its page says.
function clocks(s, game) { s.now = game.now = max(s.now ?? 0, (game.now ?? 0) + (game.lay ?? 0) + TICK - 1e-4); game.lay = 0 }
// One tick of a mini game: it begins when its time has come, moves what moves there, and says when it is over.
export function plays(game, w, now) {
  if (game.begins && now >= game.begins) { game.go(game.begins); game.begins = 0 }
  const end = game.update(now, w, TICK)
  if (end != null) game.over = end
}
// Limp it wants nothing, but what moves there goes on, and it may still fall off.
export function limps(game, w) { game.does = 0; game.lay = (game.lay ?? 0) + TICK; plays(game, w, game.now + game.lay) }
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
  const steps = Array.from({ length: n }, (_, i) => { const a = HEAD + i * STEP; return { side: max(-1, v.getInt8(a) / 127), forward: max(-1, v.getInt8(a + 1) / 127), yaw: v.getUint16(a + 2) / TURN, pitch: max(-1.45, min(1.45, v.getInt16(a + 4) / 10000)), does: v.getUint16(a + 6) } })
  return { first: v.getUint32(1), era: v.getUint32(5), at, steps, now }
}

// All that decides the next tick, to put a dog somewhere on both sides alike.
const PLAIN = ['x', 'foot', 'z', 'rise', 'support', 'sunk', 'snowed', 'air', 'under', 'leap', 'rest', 'wish', 'late', 'stuck', 'low', 'swim', 'slide', 'immersion', 'lift'], FLAGS = ['grounded', 'swimming', 'sliding', 'crouching', 'leapt', 'gasp']
// The rope it climbs, in plain numbers.
const hanging = c => { if (!c) return null; const { by, ...rest } = c; return { ...rest } }
export const state = w => ({ n: PLAIN.map(k => +w[k] || 0), f: FLAGS.map(k => w[k] ? 1 : 0), go: [...w.go], drift: [...w.drift], slip: w.slip && { ...w.slip }, climb: hanging(w.climb), dive: falling(w.dive) })
const falling = d => d ? { v: [...d.v], age: d.age, opened: d.opened, tip: d.tip, bank: d.bank, swears: d.swears, kind: d.kind } : null
export function put(w, s) {
  w.ride = w.vault = w.dive = w.tumble = w.deck = w.shown = null; w.slip = s.slip ? { ...s.slip } : null; w.climb = hanging(s.climb)
  PLAIN.forEach((k, i) => { w[k] = s.n[i] }); FLAGS.forEach((k, i) => { w[k] = !!s.f[i] })
  w.go[0] = s.go[0]; w.go[1] = s.go[1]; w.drift[0] = s.drift[0]; w.drift[1] = s.drift[1]
  if (s.dive) { const { kind, v, ...rest } = s.dive; w.dive = Object.assign(new Dive(w, v), rest, { way: Object.values(WAYS).find(y => y.kind === kind) ?? WAYS.free }) }
  w.was = [w.x, w.foot, w.z]; w.true = [...w.was]
}

// Between two ticks a dog is shown on its way. This is where it really is.
export const real = w => ['x', 'foot', 'z'].map((k, i) => w.shown && w[k] === w.shown[i] ? w.true[i] : w[k])

// The page's side: notes every tick the walker makes, tells the referee, and does the last ones again when it was wrong.
// Some of what a dog does the referee does not work out itself: sitting in a car, a mini game.
// `why` names that: { why, ... }, or null while it walks. Then no ticks go out; the referee is told how it begins and
// where it ends, and watches in between that nothing goes faster or farther than it can.
// On a chair no ticks go out either, but there the referee knows all: it puts the dog on that seat, and back on its
// feet where it was. `stood` is how the dog was when it sat down.
export class Caller {
  // `game()`: the mini game it is in, while the referee judges that one; `plays(kept)` puts it where the referee has it.
  constructor(walker, send, { why = () => null, release = () => {}, game = () => null, plays = () => {}, grips } = {}) {
    Object.assign(this, { walker, send, why, release, game, plays, grips, drive: null, asked: 0, next: 0, era: 0, notes: [], fresh: [], fixes: 0, use: false, frame: 0, mode: null, stood: null, hung: null })
    walker.beat = (side, forward) => this.beat(side, forward)
    // What moves in a mini game carries it tick by tick, not picture by picture.
    walker.carried = () => { if (!this.game()) Walker.prototype.carried.call(walker) }
    // Limp or in a seat no more ticks come: what is left goes at once.
    walker.update = (...a) => { this.frame = walker.now; this.look(); if (walker.tumble && this.game()) this.lies(...a); else Walker.prototype.update.apply(walker, a); this.look(); if (walker.tumble || walker.ride && !this.rides) this.flush(); this.game()?.shown(walker.tumble ? 0 : TICK - (this.rides ? this.drive.spare : walker.spare)) }
  }
  // In a ride the ticks are made by whoever drives it, see drive.js.
  get rides() { return !this.mode && !!this.drive && !!this.walker.ride?.car }
  beat(side, forward) {
    const { walker: w } = this
    if (this.rides) return
    if (this.mode) { Walker.prototype.beat.call(w, side, forward); this.hung = w.climb; return }
    // The player took hold of a dog's rope, or let go of one, since the last tick.
    const { climb } = w, more = climb === this.hung ? 0 : climb ? climb.pace === 1.5 ? 0 : ASK.rope : this.use ? 0 : ASK.lets, paws = this.game()?.wants?.()
    const s = wish(w, side, forward, this.use, more | paws)
    if (paws !== undefined) s.paws = true
    this.use = false
    this.asks(s)
  }
  asks(s) {
    const { walker: w } = this, { yaw, pitch } = w, next = this.fresh.length ? this.fresh[0].now + this.fresh.length * TICK : 0
    s.now = this.frame && Math.abs(next - this.frame) < 0.1 ? next : this.frame
    this.does(s)
    // The eyes stay as fine as they were, unless the tick itself turned them.
    if (w.yaw === s.yaw) w.yaw = yaw
    if (w.pitch === s.pitch) w.pitch = pitch
    this.hung = w.climb
  }
  // Limp in a mini game: tick by tick as well, or it would lie somewhere else than at the referee.
  lies(dt, side, forward, turn = 0, nod = 0) {
    const { walker: w } = this
    w.spare += min(dt, 0.1)
    while (w.spare >= TICK && w.tumble) { w.spare -= TICK; limps(this.game(), w); if (w.tumble) { Walker.prototype.update.call(w, TICK, 0, 0, turn, nod); turn = nod = 0 } }
  }
  // Does it still walk, or has something else begun or ended?
  look() {
    const now = this.why(), { mode, stood, walker: w } = this
    if (now ? mode && now.why === mode.why && now.i === mode.i && now.seat === mode.seat : !mode) return
    this.flush()
    this.mode = now; this.stood = null
    if (now) {
      if (now.why === 'sit') { this.stood = { ...state(w), slip: null, climb: null }; (w.shown ? w.true : w.ride.back).forEach((v, i) => { this.stood.n[i] = v }) }
      this.says(); return
    }
    if (stood) { put(w, stood); this.send(JSON.stringify({ t: 'up' })) }
    else { [w.x, w.foot, w.z] = real(w); const s = { ...state(w), slip: null, climb: null, dive: null }; put(w, s); this.send(JSON.stringify({ t: 'walks', e: this.era, s })) }
    this.hung = null
  }
  says() { const { walker: w, mode } = this; if (mode.why === 'sit') { this.send(JSON.stringify({ t: 'sit', e: this.era, i: mode.i })); return } this.send(JSON.stringify({ t: 'free', e: this.era, ...this.mode, at: real(w) })) }
  flush() {
    const { walker: w, fresh } = this
    if (!fresh.length) return
    this.send(pack(this.next - fresh.length, this.era, this.rides ? this.drive.at(w) : real(w), fresh, fresh[0].now)); this.fresh = []
  }
  // The referee saw it end up elsewhere after tick `upto`: from there the later ticks are done once more,
  // and sent once more, because it threw away what came after. `force`: it does not believe the rest either.
  // `soft`: it only says more exactly how something was, and goes on with the ticks it has.
  fix({ upto, era, state: s, force, soft, drop, q = this.asked, g = null, quiet, ...more }) {
    if (soft) this.flush()
    const { walker: w, drive } = this, { yaw, pitch, jump, sprint, crouch, up, chute, held, now } = w, since = this.next - upto, limp = w.tumble
    const again = !this.mode && !drop && since > 0 && since <= this.notes.length ? this.notes.slice(-since) : []
    this.era = era
    if (soft && (this.mode || since > this.notes.length)) return
    if (!soft) { Object.assign(this, { next: upto, notes: [], fresh: [] }); if (!quiet) this.fixes++ }
    // It did not know yet what was asked for since, a mini game for instance: its answer to that comes next.
    if (q !== this.asked) return
    if (this.mode && !force) { if (this.stood) this.stood = { ...s, slip: null, climb: null }; this.says(); return }
    const seen = drive?.sees()
    this.mode = this.stood = null; this.release()
    if (!soft) this.plays(g)
    // What the player just took hold of or let go of comes with the next tick.
    const { climb } = w, fresh = climb !== this.hung
    put(w, s)
    drive?.takes(more, seen, limp)
    // What was heard and seen once is not heard again.
    const game = this.game(), heard = game?.events.length, hits = w.hits.length, turned = game?.lands?.(w)
    if (game) game.replays = true
    // Without the seat there is nothing to drive, and each such tick would only be refused in its turn; without the fight there are no such paws.
    for (const n of again) if (soft) does(w, n, this.grips, game); else if (!w.tumble && (n.paws ? game : w.ride || !(n.does & (ASK.rides | ASK.leave)))) this.does(n)
    if (game) { game.replays = false; game.settles?.(); game.events.length = min(heard, game.events.length); w.hits.length = min(hits, w.hits.length) }
    this.hung = w.climb; if (fresh && !w.ride) w.climb = climb
    Object.assign(w, { yaw: turned ?? yaw, pitch: turned === undefined ? pitch : 0, jump, sprint, crouch, up, chute, held, now, was: [w.x, w.foot, w.z], true: [w.x, w.foot, w.z], shown: null })
    drive?.shows(seen)
  }
  // A new line: all begins at nought.
  begin(era) { Object.assign(this, { era, asked: 0, next: 0, notes: [], fresh: [], hung: this.walker.climb }); if (this.mode) this.says() }
  // Something other than a step, in its turn: into a mini game, once more, out of it.
  ask(m) { this.flush(); this.mode = this.stood = null; this.send(JSON.stringify({ t: 'game', q: ++this.asked, ...m })) }
  does(s) {
    // One message is one stretch of time. What came before a gap goes first, from where that led.
    if (this.fresh.length && s.now && Math.abs(this.fresh[0].now + this.fresh.length * TICK - s.now) > 1e-6) this.flush()
    does(this.walker, s, this.grips, this.game())
    this.notes.push(s); this.fresh.push(s); this.next++
    if (this.notes.length > 300) this.notes.shift()
    if (this.fresh.length >= 3) this.flush()
  }
}
export { TICK }
