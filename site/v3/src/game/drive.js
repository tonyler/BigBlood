import { Quaternion } from '../../vendor/three.core.js'
import { ASK, plays, real, wish } from './steps.js'
import { near } from './ride.js'
import { Rides, tossed } from './rides.js'
import { TICK, Walker } from './walker.js'
import { Course } from './course.js'

// Driving with a referee (server/drivers.js). What the driver asks goes out tick by tick, among the walking
// steps and in the same few bytes; the page drives at once, the referee does the same ticks with the same
// rides and is right. Any kind of `Ride` can go this way: it needs its `tick`, nothing by chance that is not
// `fated`, and its place in the list of the fleet, or as the fleet's `guest`. All that decides its next tick
// is found by `whole`, and put back by `restore`.
const { min, max, abs, hypot, round, exp } = Math
const beat = Walker.prototype.beat, { board, leave } = Rides.prototype
// What never changes, or only shows.
const FIXED = new Set(['kind', 'name', 'home', 'who', 'since', 'by', 'spare', 'hurries', 'waits', 'sight', 'coat', 'family', 'word', 'half', 'long', 'tall', 'roof', 'cab', 'sill', 'astride', 'theirs', 'fated', 'judged', 'coasts', 'pilot'])
const FEW = 8, plainly = v => typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' || v === null
const small = v => Array.isArray(v) ? v.length <= FEW && v.every(plainly) : v && Object.getPrototypeOf(v) === Object.prototype && Object.values(v).every(plainly)
const LISTS = new Set(['board', 'ajar', 'at', 'way', 'view', 'make', 'events', 'seats', 'entries', 'wings', 'beside', 'others'])

export function whole(r) {
  const s = { turn: r.turn.toArray() }
  for (const k in r) if (!FIXED.has(k) && !LISTS.has(k) && r[k] !== r.asked) { const v = r[k]; if (typeof v === 'number' || typeof v === 'boolean' || v === null) s[k] = v; else if (small(v)) s[k] = Array.isArray(v) ? [...v] : { ...v } }
  return s
}
export function restore(r, s) {
  for (const k in s) if (k === 'turn') r.turn.fromArray(s.turn); else { const v = s[k]; r[k] = Array.isArray(v) ? [...v] : v && typeof v === 'object' ? { ...v } : v }
  // What is near is looked up afresh, on both sides.
  if (r.asked) r.asked[0] = 1e9
}
// How somebody sits in it, or is on the way in or out, as words.
export const sits = ({ seat, way, ticked = 0, goal = null }, i) => ({ i, seat, ticked, goal: way?.out ? goal : null, way: way && { knots: [...way], out: way.out, side: way.side, grip: way.grip, low: way.low, open: way.open } })

const asked = (r, s) => ({ gas: s.forward, steer: s.side, brake: s.does & ASK.up ? 1 : 0, boost: s.does & ASK.run ? 1 : 0, aim: s.does & ASK.aims ? { yaw: s.yaw, pitch: s.pitch } : null })
const NOTHING = {}

// What both sides do.
export class Drive {
  // `course`: what moves about there by the clock can be in the way of a ride as well.
  constructor(fleet, course = null) { this.fleet = fleet; this.course = course; for (const r of fleet.list) r.fated = true }
  // One tick of a race, see race.js: its own kart, all others, and who touches whom.
  races(w, s, game) {
    const { kart } = game
    w.yaw = s.yaw; w.pitch = s.pitch
    game.wish = asked(kart, s); plays(game, w, s.now)
    if (w.ride) [w.x, w.foot, w.z] = kart.spot(...kart.seats[0])
  }
  // One tick of a dog that sits somewhere, or gets in, out, or into the way of something.
  tick(w, s) {
    const { fleet } = this
    if (s.does & ASK.board) { const r = fleet.list[round(s.side * 127)], seat = round(s.forward * 127); if (r && seat >= 0 && seat < r.who.length) { w.deck = null; w.vault = w.slip = w.climb = null; board.call(fleet, w, r, seat); if (w.ride) w.ride.ticked = 0 } return }
    if (s.does & ASK.struck) { w.yaw = s.yaw; this.hit(w, s); return }
    const { ride } = w, r = ride?.car
    if (!r) return
    w.yaw = s.yaw; w.pitch = s.pitch
    if (s.does & ASK.leave) { const { way } = ride; leave.call(fleet, w); if (w.ride?.way !== way && w.ride) w.ride.ticked = 0; return }
    // On the page the horn sounded already.
    if (s.does & ASK.use && r.judged && !ride.seat && r.family !== 'plane') r.happen('horn')
    if (!ride.seat) this.stirs(r, s.now)
    if (!ride.seat) r.update(TICK, ride.way ? NOTHING : asked(r, s))
    beat.call(w, 0, 0)
    if (ride.way && (ride.ticked += TICK) >= ride.way.at(-1).t) fleet.arrives(w)
    if (w.ride) [w.x, w.foot, w.z] = r.spot(...r.seats[ride.seat])
  }
}

// ---- The page's side ----
const POSE = ['x', 'y', 'z', 'yaw', 'pitch', 'roll'], FAR = 6
const keep = (r, to) => { for (let i = 0; i < 6; i++) to.at[i] = r[POSE[i]]; to.turn.copy(r.turn); return to }
const pose = () => ({ at: [0, 0, 0, 0, 0, 0], turn: new Quaternion() })
const none = new Quaternion(), part = new Quaternion()
// A ride that is put elsewhere is shown on the way there for a moment. Where it is does not change by that.
export class Glide {
  constructor() { this.left = 0; this.off = [0, 0, 0, 0, 0, 0]; this.turn = new Quaternion() }
  sees(r) { return keep(r, pose()) }
  // `seen`: how it was shown; `r`: how it is now.
  from(seen, r) {
    const { off } = this
    for (let i = 0; i < 6; i++) off[i] = i < 3 ? seen.at[i] - r[POSE[i]] : near(seen.at[i] - r[POSE[i]])
    const far = hypot(off[0], off[1], off[2])
    this.left = far < FAR && far + abs(off[3]) + abs(off[4]) + abs(off[5]) > 1e-4 ? 1 : 0
    this.turn.copy(r.turn).invert().premultiply(seen.turn)
  }
  adds(r, dt) {
    if (!this.left) return
    if ((this.left *= exp(-dt * 7)) < 0.01) { this.left = 0; return }
    for (let i = 0; i < 6; i++) r[POSE[i]] += this.off[i] * this.left
    r.turn.premultiply(part.copy(none).slerp(this.turn, this.left))
  }
}

export class Driving extends Drive {
  constructor(fleet, walker, caller, course) {
    super(fleet, course)
    Object.assign(this, { walker, caller, spare: 0, horn: false, gliding: new Glide(), true: pose(), was: pose(), shown: pose(), own: null, meets: null })
    walker.drive = fleet.drive = caller.drive = this
    fleet.board = (w, r, seat) => { if (r.who[seat] !== null) return false; this.now(ASK.board, fleet.list.indexOf(r), seat, r); return !!w.ride }
    fleet.leave = w => { if (w.ride && !w.ride.way?.out) this.now(ASK.leave) }
  }
  stirs(r, t) { if (this.course && t) for (const f of this.course.floats) if (abs(f.b[0] - r.x) < 30 && abs(f.b[1] - r.z) < 30 && abs(f.b[5] - r.y) < 30) Course.puts(f, t) }
  // Also when ticks are done again: shown is what lies between the last two.
  tick(w, s) { const r = s.does & ASK.rides && this.mine; if (r) keep(r, this.was); super.tick(w, s) }
  races(w, s, game) { keep(game.kart, this.was); super.races(w, s, game) }
  // On the grid of a race: there at once, not on the way there.
  seats(kart) { this.own = null; this.gliding.left = 0; keep(kart, this.was) }
  glide() { return new Glide() }
  // Something that happens between two frames is a tick of its own, and goes out at once.
  now(does, a = 0, b = 0, r = null) {
    const { walker: w, caller } = this
    ;[w.x, w.foot, w.z] = real(w); w.shown = null
    if (r && !b) { r.remote = null; r.coasts = false; this.gliding.left = 0; this.own = null }
    this.truly()
    const s = wish(w, a / 127, b / 127); s.does = does
    caller.frame = w.now; caller.asks(s); caller.flush()
    const mine = this.mine
    if (mine) { this.spare = 0; keep(mine, this.was); this.show(mine, 0) } else this.left()
  }
  get mine() { const { ride } = this.walker; return ride?.car && !ride.seat && this.caller.seat === null ? ride.car : null }
  // Where it is, for the referee: its ride, or its seat in it.
  at(w) { const r = this.mine; return !r ? [w.x, w.foot, w.z] : this.own === r ? this.true.at.slice(0, 3) : [r.x, r.y, r.z] }
  // Whether the fleet leaves this one alone: the own one goes here, all others the way the referee tells.
  does(r) { return r === this.mine || r !== this.fleet.guest && !!r.theirs && !r.coasts }
  // One frame of the player's own ride, in whole ticks. In between it is shown on its way, as a walker is.
  runs(dt, w, ask) {
    const { caller } = this
    if (!w.ride?.car || caller.seat !== null) { this.spare = 0; this.left(); return }
    this.truly(); caller.frame = w.now
    const mine = this.mine, { gas = 0, steer = 0, brake = 0, boost = 0, aim = null } = mine && !w.ride.way ? this.fleet.wants(dt, w, ask) : NOTHING
    this.spare += min(dt, 0.1)
    while (this.spare >= TICK - 1e-9 && w.ride?.car) {
      this.spare = max(0, this.spare - TICK)
      const s = wish(w, steer, gas); s.does = ASK.rides | (aim ? ASK.aims : 0) | (boost ? ASK.run : 0) | (brake ? ASK.up : 0) | (this.horn ? ASK.use : 0)
      this.horn = false
      caller.asks(s)
    }
    if (this.mine) this.show(mine, dt); else { caller.flush(); this.left() }
  }
  show(r, dt) {
    keep(r, this.true)
    const { was, shown } = this, now = this.true, k = min(1, this.spare / TICK)
    if (hypot(now.at[0] - was.at[0], now.at[1] - was.at[1], now.at[2] - was.at[2]) < 2) {
      for (let i = 0; i < 6; i++) r[POSE[i]] = i < 3 ? was.at[i] + (now.at[i] - was.at[i]) * k : was.at[i] + near(now.at[i] - was.at[i]) * k
      r.turn.copy(was.turn).slerp(now.turn, k)
    }
    this.gliding.adds(r, dt)
    keep(r, shown); this.own = r
  }
  // Back to where it really is. Whoever moved it meanwhile, once round the world, is right.
  truly() {
    const { own: r, shown, true: now, was } = this
    if (!r) return
    const x = r.x - shown.at[0], z = r.z - shown.at[2]
    for (const p of [now, was]) { p.at[0] += x; p.at[2] += z }
    for (let i = 0; i < 6; i++) r[POSE[i]] = now.at[i]
    r.turn.copy(now.turn); this.own = null
  }
  // Nobody drives it any more: it rolls on until the referee tells how.
  left() { const { own: r } = this; if (!r || r === this.mine) return; this.truly(); r.coasts = true }
  // Run over: seen here first, and the referee looks whether it can be.
  struck(w, hit) { this.meets = hit; this.now(ASK.struck); this.meets = null }
  hit(w, s) { const hit = s.hit ??= this.meets; if (hit) tossed(w, hit) }

  // ---- What the referee says ----
  sees() { const r = this.mine; return r && { r, seat: 0, ride: this.walker.ride, pose: keep(r, pose()) } }
  takes({ ride, car, toss }, seen, limp) {
    const { walker: w, fleet } = this, { list } = fleet
    this.own = null; this.told = list.map(r => r.events.length)
    const race = this.caller.game()
    this.race = race?.kart ? new Map([...race.karts()].map(k => [k, k.events.length])) : null
    if (this.race) race.seat(w, seen?.ride)
    if (car && list[car.i]) { const r = list[car.i]; restore(r, car.s); keep(r, this.was) }
    if (ride && list[ride.i]) {
      const r = list[ride.i], old = seen?.ride?.car === r && seen.ride
      const { knots, ...rest } = ride.way ?? {}
      w.ride = Object.assign(old || { car: r, yaw: w.yaw, lean: new Quaternion(), grips: null, since: 0, still: 9, hand: 0, was: r.yaw, sat: 1 }, { seat: ride.seat, way: knots ? Object.assign(knots, rest) : null, ticked: ride.ticked, clock: ride.ticked, goal: ride.goal })
      r.who[ride.seat] = 'me'
      if (!ride.seat) { r.remote = null; r.coasts = false }
    }
    if (toss) {
      w.yaw = toss.yaw; w.tumble = null
      w.thrown(toss.v, toss.swears)
      const t = w.tumble, age = limp?.age ?? 0
      while (t && w.tumble === t && t.age < age) t.update(TICK, w)
      if (limp) { t.hits.length = 0; t.told = limp.told }
    }
  }
  // After the later ticks are done again: what they did once is not heard twice, and it glides there.
  shows(seen) {
    const { fleet } = this, r = this.mine
    fleet.list.forEach((o, i) => { o.events.length = min(o.events.length, this.told[i]) })
    if (this.race) for (const [k, n] of this.race) k.events.length = min(k.events.length, n)
    if (!r) { if (seen) seen.r.coasts = true; return }
    // Nothing moves on by this: until the next frame it is shown where it was, and from there it glides.
    this.gliding.left = 0; this.show(r, 0)
    if (seen?.r === r) { this.gliding.from(seen.pose, r); this.gliding.adds(r, 0); keep(r, this.shown) }
    // Put somewhere else on the track, the eyes look ahead there.
    if (this.race && !this.gliding.left && !(seen?.r === r && hypot(seen.pose.at[0] - r.x, seen.pose.at[2] - r.z) < 1)) { this.walker.yaw = this.walker.ride.was = r.yaw }
  }
}
