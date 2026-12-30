import { randomBytes } from 'node:crypto'
import { TICK, Walker } from '../src/game/walker.js'
import { ASK, does, put, state, unpack } from '../src/game/steps.js'
import { AWAY, HELD, LOOSE, REST, fly } from '../src/game/items.js'
import { plain } from '../src/game/friends.js'
import { Spots } from '../src/game/spots.js'
import { Thicket } from '../src/world/flora.js'
import { REACH, nearest } from '../src/world/lands.js'
import { over } from '../src/game/round.js'
import { ground } from '../src/world/terrain.js'

// The referee of one valley. A page sends what its player presses, sixty small wishes a second; the
// dog is moved here, by the game's own rules, and what comes out is the truth for everybody. A page that
// claims to stand elsewhere is put right. A page can only ask: for a step, for a thing, for a seat.
const { abs, hypot, min, max } = Math
export const RULES = {
  most: 20,                            // players in one valley
  off: 0.05,                           // metres a page may differ before it is put right
  moving: 1,                           // the same close to platforms that move: both clocks differ a little
  saved: 30,                           // ticks a player may catch up at once after a slow moment: half a second
  waiting: 240,                        // ticks that may wait here; more is no player
  arm: 2.3,                            // metres to a thing it takes, from its feet
  throws: 9.5,                         // metres a second, the hardest throw
  strikes: 20,                         // nonsense until the door closes
  rides: { car: 24, boat: 25, plane: 42 }, // metres a second: tests/speeds.test.js, with room for falling and slopes
  sees: 250                            // metres; who is farther away than this is told once a second only
}
const finite = (...all) => all.every(Number.isFinite)
const apart = (a, b) => hypot(nearest(a.x, b.x) - b.x, nearest(a.z, b.z) - b.z)

export class Judge {
  // `tell(id, message)` sends to one player; `clock` is the time of day in seconds.
  constructor(world, tell, clock = () => Date.now() / 1000) {
    Object.assign(this, { world, tell, clock, players: new Map(), last: null, beat: 0 })
    // A copy each: what lies about changes while they play.
    this.things = world.items.map(({ kind, at, radius, state: s, spin }) => ({ kind, radius, spin, state: s === LOOSE ? LOOSE : REST, at: at.clone(), speed: at.clone().set(0, 0, 0), by: null }))
    this.flying = new Set()
    this.rides = world.rides.map(r => ({ family: r.family, x: r.x, y: r.y, z: r.z, yaw: r.yaw, seats: r.seats.length, who: r.seats.map(() => null) }))
    this.notes = []                    // what was refused, for whoever looks after the place
  }
  note(p, what, ...more) { p.refused[what] = (p.refused[what] ?? 0) + 1; this.notes.push([+this.clock().toFixed(2), p.id, what, ...more]); if (this.notes.length > 5000) this.notes.splice(0, 1000) }
  join(name) {
    if (this.players.size >= RULES.most) return null
    const { world } = this, own = world.walls.slice(), id = randomBytes(6).toString('hex')
    own.blocks = world.walls.blocks
    const w = new Walker(own), turn = randomBytes(2).readUInt16LE() / 65536 * 6.28
    Object.assign(w, world.start); w.x += Math.cos(turn); w.z += Math.sin(turn); w.foot = ground(w.x, w.z, w.foot)
    // Its own run over the village's parkour, on platforms that are there for all.
    const run = Object.assign(Object.create(world.course), { running: false, ready: false, fallen: false, flag: 0, time: 0, best: 1, last: 0, safe: 0, events: [] })
    const p = { id, name: plain(name), w, run, spots: new Spots(world.town), trees: new Thicket(own), next: 0, era: 0, queue: [], credit: RULES.saved, strikes: 0, refused: {}, looks: null, since: this.clock(), walked: 0, holds: new Set(), ride: null, told: new Map() }
    this.players.set(id, p)
    for (const other of this.players.values()) if (other !== p) this.tell(other.id, { t: 'come', id, name: p.name })
    this.tell(id, { t: 'you', id, state: state(w), yaw: w.yaw, now: this.clock(), others: [...this.players.values()].filter(o => o !== p).map(o => ({ id: o.id, name: o.name })), things: this.things.flatMap((o, i) => o.moved ? [this.about(i)] : []) })
    return p
  }
  leave(id) {
    const p = this.players.get(id)
    if (!p) return
    for (const i of p.holds) this.drop(p, i, [0, 0, 0])
    if (p.ride) this.out(p)
    this.players.delete(id)
    this.all({ t: 'gone', id })
  }
  all(message) { for (const id of this.players.keys()) this.tell(id, message) }

  // Bytes are steps; words ask for something. False when this page should be sent away.
  hear(id, data) {
    const p = this.players.get(id)
    if (!p) return false
    if (typeof data !== 'string') {
      const m = unpack(data)
      if (!m) return this.strikes(p, 'nonsense')
      if (m.era !== p.era) return true         // from before it was put right: it will do these again
      if (m.first !== p.next + p.queue.length) { this.fix(p, 'order'); return true }
      m.steps[m.steps.length - 1].claim = m.at
      p.queue.push(...m.steps)
      if (p.queue.length > RULES.waiting) { this.note(p, 'too fast'); this.fix(p, 'too fast') }
      return true
    }
    let m = null
    try { m = JSON.parse(data) } catch { /* nonsense */ }
    if (!m || typeof m !== 'object') return this.strikes(p, 'nonsense')
    if (m.t === 'take') this.take(p, m.i)
    else if (m.t === 'throw') this.throws(p, m.i, m.v)
    else if (m.t === 'board') this.board(p, m.i, m.seat)
    else if (m.t === 'drive') this.drive(p, m.at, m.yaw)
    else if (m.t === 'out') this.out(p)
    else return this.strikes(p, 'nonsense')
    return true
  }
  strikes(p, why) { this.note(p, why); return ++p.strikes < RULES.strikes }

  // From time to time, twenty times a second or so.
  step() {
    const now = this.clock(), dt = this.last === null ? 0 : max(0, min(1, now - this.last))
    this.last = now; this.beat++
    for (const p of this.players.values()) {
      // Time is the one thing nobody can ask for: sixty ticks a second and not one more.
      p.credit = min(RULES.saved + dt / TICK, p.credit + dt / TICK)
      while (p.credit >= 1 && (p.w.tumble || p.queue.length)) { p.credit--; if (p.w.tumble) this.limp(p); else this.once(p, p.queue.shift(), now) }
    }
    this.fall(dt)
    this.news(now)
  }
  once(p, s, now) {
    const { w, run } = p
    p.next++
    if (p.ride) return
    if (s.does & ASK.use) this.uses(p)
    p.trees.update(w.x, w.z)
    const x = w.x, z = w.z
    if (this.near(w)) this.floats(now - p.queue.length * TICK)
    run.t = now; run.plays(w, TICK)
    w.carried()
    if (!w.tumble) { p.spots.update(w, TICK); does(w, s) }
    this.round(w)
    p.walked += min(1, hypot(w.x - x, w.z - z))
    w.hits.length = 0
    for (const e of run.events.splice(0)) if (e[0] === 'finish') this.all({ t: 'time', id: p.id, seconds: Math.round(run.last * 100) / 100 })
    if (!s.claim) return
    const off = hypot(nearest(s.claim[0], w.x) - w.x, s.claim[1] - w.foot, nearest(s.claim[2], w.z) - w.z)
    p.off = max(p.off ?? 0, off)
    if (off > (this.near(w) ? RULES.moving : RULES.off) && !w.tumble) this.fix(p, 'place', off)
  }
  // A limp dog wants nothing: it falls here as it does on its own page, by the same chance, and what the
  // player wants after getting up waits until it is up here too.
  limp(p) {
    const { w } = p, { x, z } = w
    p.trees.update(x, z)
    w.tumble.update(TICK, w); w.low *= 0.9; w.slide *= 0.9; w.jerk *= 0.9; w.jump = false; w.lift = 0
    p.walked += min(1, hypot(w.x - x, w.z - z)); this.round(w)
  }
  round(w) { if (abs(w.x) > REACH || abs(w.z) > REACH) { w.x += over(w.x); w.z += over(w.z) } }
  // What the interact key does to the dog itself: off a rope, back to the flag, onto a seat or a rope.
  uses(p) {
    const { w, run, spots } = p
    if (run.fallen) { run.back(w); return }
    if (w.climb) { w.climb = null; return }
    if (w.ride?.chair) { spots.rise(w); return }
    spots.look(w)
    const { near } = spots
    if (near?.vine) spots.grab(w, near.vine)
    else if (near?.chair && ![...this.players.values()].some(o => o !== p && o.w.ride?.chair === near.chair)) spots.sit(w, near.chair)
  }
  fix(p, why, off) {
    if (off > 0.5 || why !== 'place') this.note(p, why, off && +off.toFixed(2))
    // Who sent more than there was time for loses it; all others do the waiting ticks again.
    p.era++; if (why === 'too fast') p.next += p.queue.length
    p.queue = []; p.fixed = (p.fixed ?? 0) + 1
    const s = state(p.w)
    put(p.w, s)
    this.tell(p.id, { t: 'fix', upto: p.next, era: p.era, state: s })
  }
  // The platforms are where the clock says. They are only asked where somebody is close.
  near(w) { return this.world.course.floats.some(f => abs(f.b[0] - w.x) < 14 && abs(f.b[1] - w.z) < 14 && abs(f.b[5] - w.foot) < 12) }
  floats(t) {
    for (const f of this.world.course.floats) {
      const { b, off } = f, now = f.path(t), was = f.path(t - TICK), jump = abs(now[0] - was[0]) + abs(now[1] - was[1]) + abs(now[2] - was[2]) > (f.most ?? 1.2)
      const [dx, dy, dz] = now.map((v, i) => v - off[i])
      b[0] += dx; b[2] += dx; b[4] += dy; b[5] += dy; b[1] += dz; b[3] += dz
      f.off = b.off = now
      for (let i = 0; i < 3; i++) { b.went[i] = jump ? 0 : now[i] - was[i]; b.speed[i] = b.went[i] / TICK }
    }
  }

  // ---- Things: one owner at a time, and only within reach ----
  about(i) { const o = this.things[i]; return { i, by: o.by, at: o.at.toArray().map(v => +v.toFixed(3)) } }
  take(p, i) {
    const o = this.things[i], { w } = p
    if (!Number.isInteger(i) || !o) { this.strikes(p, 'nonsense'); return }
    const no = o.by ? 'taken' : o.state === AWAY ? 'gone' : p.holds.size >= 4 ? 'full' : hypot(nearest(o.at.x, w.x) - w.x, o.at.y - w.foot - 0.5, nearest(o.at.z, w.z) - w.z) > RULES.arm ? 'too far' : ''
    if (no) { this.note(p, 'take ' + no, i); this.tell(p.id, { t: 'no', what: 'take', i, why: no }); return }
    o.by = p.id; o.state = HELD; o.moved = true; p.holds.add(i); this.flying.delete(o)
    this.all({ t: 'thing', ...this.about(i) })
  }
  throws(p, i, v) {
    if (!p.holds.has(i) || !Array.isArray(v) || v.length !== 3 || !finite(...v)) { this.note(p, 'throw'); return }
    this.drop(p, i, v)
  }
  drop(p, i, v) {
    const o = this.things[i], { w } = p, hard = hypot(...v), k = hard > RULES.throws ? RULES.throws / hard : 1
    p.holds.delete(i); o.by = null; o.state = LOOSE; o.age = 0
    o.at.set(w.x + 0.3 * Math.sin(w.yaw), w.foot + 0.62, w.z - 0.3 * Math.cos(w.yaw)); o.speed.set(v[0] * k, v[1] * k, v[2] * k)
    this.flying.add(o)
    this.all({ t: 'thing', ...this.about(i), v: o.speed.toArray() })
  }
  fall(dt) {
    for (const o of this.flying) {
      const was = o.at.y
      let still = true
      for (let k = 0; k < min(48, Math.round(dt * 240)); k++) { fly(o, this.world.walls); if (o.speed.lengthSq() > 0.02) still = false }
      o.age += dt
      if (o.age > 30 || still && o.age > 0.5 && abs(o.at.y - was) < 0.002) { this.flying.delete(o); o.state = REST; this.all({ t: 'thing', ...this.about(this.things.indexOf(o)) }) }
    }
  }

  // ---- Rides: the driver's page still works them out. Here only what cannot be is refused. ----
  board(p, i, seat) {
    const r = this.rides[i], { w } = p
    if (!r || !Number.isInteger(seat) || !(seat >= 0 && seat < r.seats)) { this.strikes(p, 'nonsense'); return }
    const no = p.ride || w.tumble || w.dive ? 'busy' : r.who[seat] ? 'taken' : hypot(nearest(r.x, w.x) - w.x, r.y - w.foot, nearest(r.z, w.z) - w.z) > 5 ? 'too far' : ''
    if (no) { this.note(p, 'board ' + no); this.tell(p.id, { t: 'no', what: 'board', i, why: no }); return }
    r.who[seat] = p.id; p.ride = { r, seat, at: this.clock(), spare: 4 }
    this.all({ t: 'seat', id: p.id, i, seat })
  }
  drive(p, at, yaw) {
    if (!p.ride || p.ride.seat || !Array.isArray(at) || at.length !== 3 || !finite(...at, yaw)) { this.note(p, 'drive'); return }
    const { ride } = p, { r } = ride, now = this.clock(), top = RULES.rides[r.family]
    const far = hypot(nearest(at[0], r.x) - r.x, at[1] - r.y, nearest(at[2], r.z) - r.z)
    // It may save up a few metres for a late message, never more.
    ride.spare = min(8, ride.spare + (now - ride.at) * top); ride.at = now
    if (far > ride.spare || at[1] < ground(at[0], at[2], at[1]) - 1.5 || at[1] > 900) { this.note(p, 'ride too fast', +far.toFixed(1)); this.tell(p.id, { t: 'ride', i: this.rides.indexOf(r), at: [r.x, r.y, r.z], yaw: r.yaw }); return }
    ride.spare -= far
    ;[r.x, r.y, r.z] = at; r.yaw = yaw
    for (const o of this.players.values()) if (o.ride?.r === r) { o.w.x = r.x; o.w.foot = r.y; o.w.z = r.z }
  }
  out(p) {
    const { ride, w } = p
    if (!ride) return
    ride.r.who[ride.seat] = null; p.ride = null
    // Beside the door, where there is room; never on the far side of a wall.
    const s = { ...state(w), go: [0, 0], drift: [0, 0] }, x = ride.r.x + 1.7 * Math.cos(ride.r.yaw), z = ride.r.z + 1.7 * Math.sin(ride.r.yaw)
    put(w, s); w.x = ride.r.x; w.z = ride.r.z; w.foot = max(ride.r.y, ground(ride.r.x, ride.r.z, ride.r.y))
    for (let k = 1; k <= 10; k++) { const a = w.x, b = w.z; w.x += (x - ride.r.x) / 10; w.z += (z - ride.r.z) / 10; w.resolve(a, b) }
    w.foot = max(w.foot, w.footing(w.x, w.z)); w.grounded = false
    this.all({ t: 'seat', id: p.id, i: -1 })
    this.fix(p, 'out')
  }

  // Everybody hears of everybody, but of those far away only now and then, and never of what is hidden.
  news(now) {
    for (const p of this.players.values()) {
      const list = []
      for (const o of this.players.values()) {
        if (o === p) continue
        const far = apart(o.w, p.w), often = far < 60 ? 1 : far < RULES.sees ? 4 : 20
        if ((this.beat + (parseInt(o.id.slice(0, 2), 16) % often)) % often) continue
        const { w } = o
        list.push([o.id, +w.x.toFixed(2), +w.foot.toFixed(2), +w.z.toFixed(2), +w.yaw.toFixed(2), +(hypot(...w.go) * 60).toFixed(1), (w.grounded ? 1 : 0) | (w.swimming ? 2 : 0) | (w.crouching ? 4 : 0) | (w.sliding ? 8 : 0) | (w.dive ? 16 : 0) | (w.tumble ? 32 : 0) | (w.climb ? 64 : 0) | (w.ride?.chair ? 128 : 0)])
      }
      if (list.length) this.tell(p.id, { t: 'go', at: +now.toFixed(2), list })
    }
  }
}
