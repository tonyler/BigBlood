import { Quaternion, Vector3 } from '../../vendor/three.core.js'
import { PITCHES } from '../world/pitches.js'
import { Buggy } from './buggy.js'
import { LONG, Match, POWER, TEAMS, clock, set, spot } from './match.js'
import { Own, lays, unwraps } from './own.js'
import { near } from './ride.js'
import { ASK } from './steps.js'
import { TICK, rolls } from './tennis.js'

// The Fetch Cup on a page: football with one big tennis ball, on paws or in buggies. The ball is moved by the referee,
// server/fetch.js. Its word is always a little old, so the page goes on from there by itself: it knows what its own dog
// did in every tick since, lets all others run on as they ran, and moves the ball by the same rules. So an own kick is
// felt at once, and when the word about it comes the ball is already there. What was wrong is smoothed away.
// Without a line the page plays the whole match by itself, against the dogs of the village.
const { abs, atan2, cos, exp, floor, hypot, max, min, sin, sign } = Math
const ROWS = 128, LEAD = 24                                   // own ticks kept; ticks the others are believed to go on as they went
const SOON = 11, SNAP = 7                                     // how quickly an error goes away, and metres from which on it does not pretend
const clamp = (v, lo, hi) => min(hi, max(lo, v)), axis = new Vector3(), turn = new Quaternion()

export class Fetch {
  constructor(walls, rides, built = new Map()) {
    Object.assign(this, { walls, rides, built, name: 'Fetch Cup', maps: PITCHES, low: false, steps: true, falls: 0, heeds: false, company: null, id: () => '', map: null, stage: null, walker: null, match: null, me: null, team: 0, n: 0, no: null })
    Object.assign(this, { kart: null, own: new Own(), rows: [], base: null, heard: -1, kicked: 0, ahead: 0, fire: false, does: 0, wish: null, begins: 0, over: null, running: false, done: false, events: [], guests: new Map(), racers: [], t: 0, framed: 0, phase: '', replays: false, face: null })
    this.ball = { x: 0, y: 0, z: 0, r: 0.5, turn: new Quaternion() }; this.was = [0, 0, 0]; this.off = [0, 0, 0]
    this.told = (what, hard, a) => this.hears(what, hard, a)
  }
  get up() { return !!this.company?.net.up }
  get score() { const s = this.match?.score ?? [0, 0]; return [s[this.team], s[1 - this.team]] }
  // By how many goals it is ahead: that is what counts for the best list.
  get time() { const [a, b] = this.score; return max(0, a - b) }
  get far() { const m = this.match; return !m || m.phase === 'off' ? 0 : m.over ? 1 : min(0.99, m.golden ? 0.95 : 1 - m.left / LONG) }
  get charge() { return this.own.charge / POWER }
  least() { return 1 }
  medal(map, n) { return map.goals.reduce((m, g, i) => n >= g ? i + 1 : m, 0) }
  goal(map, n) { return map.goals[min(3, n) - 1] }
  show(n) { return n > 0 ? `+${n}` : '0' }
  line() { const [a, b] = this.score; return `${clock(this.match?.left ?? LONG)} · ${a} : ${b}` }
  rivals() { return [] }

  // ---- Into it, and to the start ----
  get(map) { return lays(map, this.walls, this.built) }
  enter(map, walker) {
    this.map = map; this.stage = this.get(map); this.walker = walker; this.no = null; this.running = false
    walker.arena = true; walker.g = map.g ?? 12
    if (map.buggies) { this.rides.guests = this.guests; this.guests.clear() }
    this.ready(walker)
  }
  leave(walker) {
    if (this.kart) { this.rides.guest = null; walker.ride = null }
    this.guests.clear()
    Object.assign(this, { map: null, stage: null, match: null, me: null, kart: null, base: null, racers: [], running: false, fire: false, phase: '' }); this.events.length = 0; this.rows.length = 0
    walker.arena = false; walker.g = 12
  }
  ready(walker, i = 0) {
    const { map, together } = this
    Object.assign(this, { heeds: this.up, team: together ? i % 2 : 0, n: together ? i >> 1 : 0, running: false, done: false, base: null, heard: -1, kicked: 0, ahead: 0, fire: false, framed: 0 })
    this.own.clear(); this.rows.length = 0; this.off.fill(0); this.guests.clear()
    const m = this.match = new Match(map, this.walls)
    m.again = () => this.stands(this.walker)
    this.me = m.fighter(this.id() || 'me', this.team, this.n, { name: 'You', mine: true }); m.fighters = [this.me]
    if (!together) m.full()
    this.racers = m.fighters.filter(o => o.bot).map(o => o.bot)
    this.ball.r = map.pitch.r
    this.stands(walker); this.draws(0)
  }
  // To its place, looking at the ball.
  stands(walker) {
    const { map, me, own } = this, [x, y, z, yaw] = spot(map, this.team, this.n), { at } = map
    own.clear(); me.swing = me.used = own.swing; me.age = 99; me.was = null; this.fire = false
    if (!map.buggies) { set(walker, [x, y, z, yaw]); me.body = walker; return }
    this.drives(); this.kart.sit(x - at[0], z - at[2], yaw); this.kart.events.length = 0
    walker.tumble = walker.dive = walker.climb = null
    Object.assign(walker, { yaw, pitch: -0.12, rise: 0, grounded: true, leap: 0, vault: null, jerk: 0, lift: 0, low: 0 })
    walker.go[0] = walker.go[1] = walker.drift[0] = walker.drift[1] = 0
    this.seat(walker)
  }
  // A buggy in the colour of its team.
  drives() {
    const { coat } = TEAMS[this.team]
    if (this.kart?.coat !== coat) { const old = this.kart; this.kart = new Buggy('Your buggy', coat).enter(this.map.pitch, this.map.at); if (old) this.kart.put(old.keep()); this.rides.guest = this.kart }
    this.me.body = { kart: this.kart }; this.me.kart = this.kart
  }
  // Behind the wheel. `ride`: how it sat there.
  seat(walker, ride = null) {
    const { kart } = this
    kart.who[0] = 'me'; walker.drive?.seats?.(kart)
    walker.ride = ride?.car === kart ? ride : { seat: 0, car: kart, yaw: kart.yaw, lean: new Quaternion(), grips: null, since: 0, still: 9, hand: 0, was: kart.yaw, sat: 1, way: null }
    this.rides.place(walker)
  }
  turn(phase) { this.phase = phase }
  go(t) { this.running = true; this.since = t; this.match.go() }
  *karts() { if (!this.kart) return; yield this.kart; for (const r of this.racers) yield r.kart; for (const k of this.guests.values()) if (k.live) yield k }
  lowly(walker, friends, does) { return does() }

  // ---- What it asks for, and how the referee has it ----
  wants() { return this.heeds && this.fire && !this.kart ? ASK.fire : 0 }
  put(s) {
    if (!this.heeds) this.ready(this.walker)
    const { me } = this
    this.heeds = true; this.running = s.running; this.since = s.since; this.face = s.face
    if (this.no !== s.no || s.team !== this.team || s.n !== this.n) { this.no = s.no; this.team = me.team = s.team; this.n = me.n = s.n; this.base = null; this.heard = -1 }
    if (s.face !== null) { this.rows.length = 0; this.fire = false }
    this.own.put(s.own)
    if (this.map.buggies) { this.drives(); this.kart.put(s.kart) }
  }
  // Put down somewhere: it looks the way it starts.
  lands(w) { const { face } = this; this.face = null; if (face === null) return; w.yaw = face; return face }
  settles() { if (this.base) this.again() }

  // ---- Tick by tick ----
  update(t, w, dt) {
    if (!this.stage) return
    if (this.heeds && !this.up && !this.replays) this.alone()
    this.t = t
    const { kart, own, match, map } = this, { wish } = this
    this.wish = null
    if (kart) kart.held = this.begins > 0 || !this.heeds && this.phase === 'count'
    if (!this.heeds) return this.plays(w, dt, wish)
    const row = own.tick(w, kart, map.at, this.does, wish, kart ? match.fighters.filter(o => o !== this.me).map(o => o.now) : []), n = this.company.caller.next
    if (kart) this.rides.place(w)
    row.n = n; this.rows[n % ROWS] = row
    if (this.replays) return
    if (match.phase === 'play') match.left = max(0, match.left - TICK)
    this.on(row, this.told)
    if (this.running && match.over) { this.running = false; return this.time }
  }
  // One tick further than the referee was: the ball, and everybody around it.
  on(row, told) {
    const { match: m, me } = this, { pitch } = m.map, b = m.ball
    this.was[0] = b.x; this.was[1] = b.y; this.was[2] = b.z; this.ahead++
    Object.assign(me.now, row, { o: me, kart: !!this.kart })
    for (const o of m.fighters) {
      if (o === me) continue
      const r = o.now; r.o = o; r.kart = !!this.kart; r.age = 99; (o.old ??= [0, 0, 0]).splice(0, 3, r.x, r.y, r.z)
      if (this.ahead > LEAD) { r.vx = r.vy = r.vz = 0; continue }
      r.x = clamp(r.x + r.vx * TICK, -pitch.long + 0.4, pitch.long - 0.4); r.z = clamp(r.z + r.vz * TICK, -pitch.wide + 0.4, pitch.wide - 0.4)
      if (r.y > 0.01) { r.vy -= pitch.g * TICK; r.y = max(0, r.y + r.vy * TICK) }
    }
    if (m.phase === 'off') return
    rolls(b, pitch, m.over ? [] : m.fighters.map(o => o.now), told)
  }
  // The referee's picture of it all, see `wraps` in own.js.
  marks(bytes) {
    const s = this.heeds && this.match && unwraps(bytes)
    if (!s) return
    const more = this.heard < 0 ? 0 : s.kicks - this.heard & 255
    this.heard = s.kicks
    // Own kicks were heard when they happened here.
    for (let i = 0; i < min(3, more); i++) if (this.kicked > 0) this.kicked--; else this.hears('kick', 0.6, null)
    if (!more) this.kicked = max(0, this.kicked - 0.05)
    this.base = s; this.again()
  }
  // From there on once more, with what its own dog has done since.
  again() {
    const { base: s, match: m, off, me, rows } = this, b = m.ball, was = [b.x, b.y, b.z], last = this.company.caller.next - 1
    if (!this.company) return
    Object.assign(b, s.ball); me.used = s.used; this.ahead = 0; this.was[0] = b.x; this.was[1] = b.y; this.was[2] = b.z
    const moved = []
    for (const a of s.all) {
      const o = m.fighters.find(o => o.no === a.no && o !== me)
      if (!o) continue
      const r = o.now, { x, y, z, yaw } = r
      moved.push([o, x, y, z, yaw])
      Object.assign(r, { x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, yaw: a.yaw }); o.puffs = a.puffs; o.old = [a.x, a.y, a.z]
    }
    let row = null
    for (let k = max(s.n + 1, last - ROWS + 1); k <= last; k++) { const r = rows[k % ROWS]; if (r?.n === k) row = r; if (row) this.on(row, null) }
    smooths(off, was, [b.x, b.y, b.z])
    for (const [o, x, y, z, yaw] of moved) { const r = o.now; smooths(o.off ??= [0, 0, 0, 0], [x, y, z], [r.x, r.y, r.z]); o.off[3] = o.seen ? near(o.off[3] + near(yaw - r.yaw)) : 0; if (!o.seen) o.off.fill(0); o.seen = true }
  }
  hears(what, hard, a) {
    if (what === 'kick' && a) this.kicked++
    const b = this.match.ball, { at } = this.map
    if (this.events.length < 40) this.events.push([what, at[0] + b.x, at[1] + b.y, at[2] + b.z, hard, a?.o === this.me])
  }
  // What has happened, and how it stands.
  news({ all, l }) {
    const { match: m, me } = this
    if (!m || !this.heeds) return
    for (const e of l ?? []) this.happens(e)
    if (!all) return
    Object.assign(m, { score: all.s, phase: all.ph, left: all.left, golden: !!all.gold, glad: all.glad })
    m.fighters = all.f.map(([id, no, team, n, goals, bot]) => {
      const mine = no === all.me
      let o = mine ? me : m.fighters.find(o => o !== me && o.id === id && o.team === team && !!o.bot === !!bot)
      if (!o) { o = bot ? m.dog(+id.slice(4) || 0, team, n) : m.fighter(id, team, n, { name: this.company.get(id)?.name || 'Somebody' }); if (o.bot) m.place(o) }
      if (!mine && !o.bot) o.name = this.company.get(id)?.name || o.name
      return Object.assign(o, { no, team, n, goals })
    })
    const bots = m.fighters.filter(o => o.bot).map(o => o.bot)
    if (bots.length !== this.racers.length || bots.some((b, i) => b !== this.racers[i])) this.racers = bots
    for (const id of this.guests.keys()) if (!m.fighters.some(o => o.id === id)) this.guests.delete(id)
  }
  happens([what, team, id, own]) {
    const { ball: b } = this, name = id === this.me.id || id === 'me' ? 'You' : this.match.fighters.find(o => o.id === id)?.name ?? ''
    this.events.push([what, b.x, b.y, b.z, { team, name, own, ours: team === this.team, mine: name === 'You' }])
  }
  gone(id) { this.guests.delete(id) }

  // ---- In between two ticks ----
  shown(late) {
    if (!this.stage || !this.heeds) return
    const now = this.walker.now || this.company.now(), dt = clamp(now - this.framed, 0, 0.1), m = this.match, { at } = this.map, k = 1 - late / TICK, gone = exp(-SOON * dt), { off, was } = this
    this.framed = now
    for (let i = 0; i < 3; i++) off[i] *= gone
    const b = m.ball
    this.shows(at[0] + was[0] + (b.x - was[0]) * k + off[0], at[1] + max(this.ball.r * 0.9, was[1] + (b.y - was[1]) * k + off[1]), at[2] + was[2] + (b.z - was[2]) * k + off[2])
    if (!dt) return
    for (const o of m.fighters) {
      if (o === this.me || !o.seen) continue
      const r = o.now, old = o.old, e = o.off
      for (let i = 0; i < 4; i++) e[i] *= gone
      const x = at[0] + old[0] + (r.x - old[0]) * k + e[0], y = at[1] + max(0, old[1] + (r.y - old[1]) * k + e[1]), z = at[2] + old[2] + (r.z - old[2]) * k + e[2], yaw = near(r.yaw + e[3])
      if (this.kart) this.rolling(o, x, y, z, yaw, dt); else this.running_(o, x, y, z, yaw, dt)
    }
  }
  running_(o, x, y, z, yaw, dt) {
    const { now: r } = o, glad = this.match.phase === 'cheer' || this.match.over
    if (!o.bot) { const f = this.company.get(o.id); if (f?.here && !f.tumble) { Object.assign(f, { x, foot: y, z, yaw }); f.doing.yaw = yaw } return }
    const p = o.bot, air = r.y > 0.05
    Object.assign(p, { x, foot: y, z, yaw, rise: r.vy, grounded: !air, support: this.map.at[1], eye: y + 0.82 })
    const q = min(1, dt * 12); p.go[0] += (r.vx / 60 - p.go[0]) * q; p.go[1] += (r.vz / 60 - p.go[1]) * q
    p.settle(dt, glad ? { dance: this.match.glad === o.team ? 1 : 0, nod: 0 } : null)
  }
  rolling(o, x, y, z, yaw, dt) {
    let k = o.bot?.kart
    if (!k) {
      k = this.guests.get(o.id)
      if (k?.coat !== TEAMS[o.team].coat) { k = new Buggy('Buggy', TEAMS[o.team].coat).enter(this.map.pitch, this.map.at); k.who = [o.id]; this.guests.set(o.id, k) }
    }
    const { now: r } = o, turned = near(yaw - k.yaw) / dt, u = r.vx * sin(yaw) - r.vz * cos(yaw)
    Object.assign(k, { x, y, z, yaw, vx: r.vx, vz: r.vz, u, gas: 1, puffs: !!o.puffs, push: o.puffs ? 0.3 : 0, live: true })
    k.spin += (clamp(turned, -4, 4) - k.spin) * min(1, dt * 8); k.wheel += (clamp(k.spin / 2.5 * (u < 0 ? -1 : 1), -1, 1) - k.wheel) * min(1, dt * 8); k.roll += (clamp(k.spin * u * 0.0032, -0.11, 0.11) - k.roll) * min(1, dt * 9)
    k.pose()
    if (o.bot) { o.bot.done = this.match.over && this.match.glad === o.team; o.bot.settle(); return }
    const f = this.company.get(o.id)
    if (f?.ride?.car === k) { [f.x, f.foot, f.z] = k.spot(...k.seats[0]); f.yaw = f.seat.yaw = k.yaw; f.seat.lean = k.leaning(f.lean) }
  }
  // Where the ball is seen. It rolls as far as it goes.
  shows(x, y, z) {
    const { ball: b } = this, dx = x - b.x, dz = z - b.z, far = hypot(dx, dz)
    if (far > 1e-4 && far < 3) { axis.set(dz / far, 0, -dx / far); b.turn.premultiply(turn.setFromAxisAngle(axis, far / b.r)) }
    b.x = x; b.y = y; b.z = z
  }

  // ---- Without a line: the whole match is here ----
  plays(w, dt, wish) {
    const { kart, own, me, match: m, map } = this, { at } = map
    if (kart) {
      if (wish) kart.update(dt, wish)
      for (const o of m.fighters) if (o !== me) kart.shoved(at[0] + o.now.x, at[2] + o.now.z, o.now.vx, o.now.vz)
      kart.pose(); this.rides.place(w)
    } else { me.body = w; if (own.paws(this.fire, dt)) { me.swing = own.swing; me.power = own.power; me.age = 0 } }
    m.step(dt)
    for (const [what, hard, o] of m.events) this.hears(what, hard, { o })
    this.draws(0)
    for (const e of m.news.splice(0)) this.happens(e)
    if (!m.over || this.done) return
    this.done = true; this.running = false
    return this.time
  }
  draws() { const { ball: b } = this.match, { at } = this.map; this.shows(at[0] + b.x, at[1] + b.y, at[2] + b.z) }
  // The line is down: the dogs of the village go on by themselves, and take the places of those who cannot be seen any more.
  alone() {
    const { match: m, me } = this, { at } = this.map
    this.heeds = false; this.base = null; m.spare = 0; me.row = null; me.was = null; me.swing = me.used = this.own.swing; me.age = 99
    if (this.kart) { me.body = { kart: this.kart } } else me.body = this.walker
    for (const o of [...m.fighters]) {
      if (o === me) continue
      if (!o.bot) { m.without(o.id); continue }
      const { x, z, yaw } = o.now
      if (this.kart) { o.bot.kart.sit(x, z, yaw); o.bot.anew() } else set(o.bot, [at[0] + x, at[1], at[2] + z, yaw])
      o.was = null; o.swing = o.used = 0; o.age = 99
    }
    m.full(); this.guests.clear(); this.racers = m.fighters.filter(o => o.bot).map(o => o.bot)
    if (this.running && m.phase === 'off') m.go()
    if (m.phase === 'cheer') m.wait = 1
  }
}
// What was off stays where it was seen, and goes away from there; a whole pitch off it does not.
function smooths(off, was, now) {
  for (let i = 0; i < 3; i++) off[i] += was[i] - now[i]
  if (hypot(off[0], off[1], off[2]) > SNAP) off[0] = off[1] = off[2] = 0
}
