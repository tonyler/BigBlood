import { TICK, Walker } from '../src/game/walker.js'
import { ASK, does, state } from '../src/game/steps.js'
import { Drive, restore, sits, whole } from '../src/game/drive.js'
import { near } from '../src/game/ride.js'
import { tossed } from '../src/game/rides.js'
import { REACH, nearest } from '../src/world/lands.js'
import { Thicket } from '../src/world/flora.js'
import { over } from '../src/game/round.js'
import { plotAt } from '../src/game/keepers.js'
import { STAMP } from '../src/game/stamp.js'

// The rides of one valley, worked out by its referee. A driver's page sends what the driver asks for, tick by
// tick, see src/game/drive.js; here the same ticks are done with the same rides, and that is the truth for all.
// What nobody drives goes on by itself until it stands, and then costs nothing.
const { abs, hypot, min, max } = Math
const RIDE = 3
export const ROAD = {
  off: 0.05,                           // metres a driver's page may differ before it is put right
  near: 1.2, gap: 0.25,                // close to another ride that moves: metres, and seconds between two corrections
  tell: 5,                             // ticks between two pictures of a ride
  rests: 3,                            // seconds it stands still before it is left alone
  silent: 1,                           // seconds without a driver's word until it rolls on without
  board: 3.5, quick: 6,                // metres from its end, metres a second: no farther and no faster to get in
  horn: 0.25,                          // seconds between two
  past: 48,                            // ticks one remembers where a ride was
  late: 0.16,                          // seconds others are shown behind the time, see LATE in friends.js
  room: 0.9, sure: 0.05,               // metres to spare when a page says it was run over, and when it does not
  ahead: 0.6,                          // and then only by its nose, not by a side that comes along
  grace: 20,                           // ticks it has for saying so
  looks: 1                             // seconds between two looks at what stands empty for too long
}
const ROW = 8                            // clock, x, y, z, yaw, vx, vz, its own time

export class Drivers {
  constructor(judge) {
    const { fleet, world } = judge
    Object.assign(this, { judge, fleet, drive: new Drive(fleet), clock: 0 })
    this.drive.hit = (w, s) => this.hits(w, s)
    this.drive.stirs = (r, t) => this.stirs(r, t)
    // `last`: who drove it last. `time`: its own, tick by tick, for whoever is shown it.
    this.list = fleet.list.map((r, i) => {
      r.judged = true
      return { r, i, last: null, frame: null, count: 0, time: 0, told: 0, spare: 0, still: 0, asleep: false, trees: null, horn: 0, past: new Float64Array(ROAD.past * ROW), at: 0, rows: 0 }
    })
    // What each is called in the file it is kept in, see `keeps`: the list may be another one after an update.
    const same = new Map()
    for (const f of this.list) { const { kind, name, coat = '', spare } = f.r, k = [kind, name, coat, spare ? 'spare' : 'own'].join(' '), n = same.get(k) ?? 0; same.set(k, n + 1); f.key = k + ' ' + n }
    this.awake = []; this.looked = 0; this.news = 0  // how often one came to rest somewhere else
    for (const f of this.list) { if (!f.r.spare) { f.r.unpack(world.parked[f.i]); f.r.pose() } this.sleeps(f) }
  }
  // A new player: how all of them stand and move.
  greet(p) {
    const { w } = p
    w.me = p.id; w.drive = this.drive
    // How it is thrown, to tell a page that cannot know so exactly.
    w.thrown = (v, swears, turn) => { if (!w.tumble) w.toss = { v: [...v], swears, yaw: w.yaw }; Walker.prototype.thrown.call(w, v, swears, turn) }
    // Of those in the shed only what may have been outside when it was here last.
    for (const f of this.list) if (!f.r.away || !f.r.spare || f.count) this.judge.tell(p.id, f.frame)
  }
  // Trees are walls only where somebody is, so a ride that moves brings its own.
  grows(f) {
    if (f.trees) return
    const { walls } = this.judge.world, own = walls.slice()
    own.blocks = walls.blocks; own.crowns = walls.crowns
    f.r.walls = own; f.trees = new Thicket(own)
  }
  wakes(f) {
    if (!f.asleep) return
    f.asleep = false; f.still = 0; f.spare = 0; f.rows = 0; this.awake.push(f)
    // Its time goes on where that of all is, and never grows so large that it loses its fine steps.
    f.time = max(f.time + TICK, this.clock % 4096); if (f.time > 5000) f.time = 0
    f.told = f.time - 1; this.grows(f); this.judge.stirs()
  }
  // It stands exactly where the last picture shows it.
  sleeps(f) {
    const k = this.awake.indexOf(f)
    f.asleep = true; if (k >= 0) { this.awake.splice(k, 1); f.trees = null; f.r.walls = this.judge.world.walls }
    f.time += TICK; f.r.unpack(Array.from(this.shows(f).subarray(3))); f.r.vx = f.r.vz = 0; f.r.pose(); f.r.asked[0] = 1e9
    if (k >= 0) { this.judge.stirs(); this.news++ }
  }
  // It was put somewhere else, or into the shed.
  moved(f) { f.time += 6; f.count++; if (f.r.away) { this.wakes(f); this.sleeps(f) } else this.wakes(f) }

  // ---- What stays ----
  // A dog who looks after them brings one out for a player: a word for its page.
  brings(p, family, now) {
    const got = this.fleet.brings(family, p.id, now, this.judge.eyes())
    if (got.no) return got
    const f = this.list.find(f => f.r === got.r)
    if (got.gone) this.moved(this.list.find(f => f.r === got.gone))
    this.moved(f); this.bangs(f, null)
    return { i: f.i, ...got.gone && { swap: 1 } }
  }
  // Where all of them are, to be read again by `loads`, also by a referee that knows other rides.
  keeps() { return { stamp: STAMP, rides: Object.fromEntries(this.list.filter(f => !f.r.away || !f.r.spare).map(f => [f.key, { since: Math.round(f.r.since), ...!f.asleep && { moves: 1 }, ...!f.r.away && { at: f.r.pack().map(v => +(+v).toFixed(4)) } }])) } }
  loads(kept) {
    if (!kept || typeof kept.rides !== 'object' || !kept.rides) return
    for (const f of this.list) {
      const { r } = f, was = Object.hasOwn(kept.rides, f.key) ? kept.rides[f.key] : null, at = was?.at
      if (!was || !Number.isFinite(was.since)) continue
      r.since = was.since
      if (!at) { if (!r.spare) { r.vanish(); this.sleeps(f) } continue }
      if (!Array.isArray(at) || at.length !== r.pack().length || !at.every(Number.isFinite) || abs(at[0]) > REACH || abs(at[2]) > REACH || at[1] < -60 || at[1] > 2000) continue
      r.reset([at[0], at[2], at[3], at[1]]); r.unpack(at); r.vx = r.vz = 0; r.pose()
      f.count++; this.sleeps(f)
      // Whatever was on its way comes to rest first, and all of them do where the land may be another one now.
      if (was.moves || kept.stamp !== STAMP) this.wakes(f)
    }
    this.judge.stirs()
  }
  // Whose land is whose has changed. Where somebody owned or rented until now the days begin.
  holds(held) {
    const { fleet } = this, old = fleet.held
    if (old) for (const { r } of this.list) if (!r.away) { const id = plotAt(r.x, r.z); if (id && old.has(id) && !held.has(id)) r.since = this.judge.clock() }
    fleet.held = held
  }

  // ---- Every tick of a ride, whoever asks for it ----
  // Once round the world, with all who sit in it.
  round(f) {
    const { r } = f
    if (abs(r.x) <= REACH && abs(r.z) <= REACH) return
    const x = over(r.x), z = over(r.z)
    r.x += x; r.z += z; r.asked[0] = 1e9
    for (const p of this.judge.players.values()) if (p.ride?.r === r && p.w.ride?.goal) { p.w.ride.goal[0] += x; p.w.ride.goal[2] += z }
  }
  // The platforms that move, where one can be in its way.
  stirs(r, t) { if (this.judge.near({ x: r.x, foot: r.y, z: r.z })) this.judge.floats(t) }
  ticked(f, by = null) {
    const { r } = f
    f.time += TICK
    this.round(f)
    const a = f.at * ROW; f.past[a] = this.judge.clock(); f.past[a + 1] = r.x; f.past[a + 2] = r.y; f.past[a + 3] = r.z; f.past[a + 4] = r.yaw; f.past[a + 5] = r.vx; f.past[a + 6] = r.vz; f.past[a + 7] = f.time
    f.at = (f.at + 1) % ROAD.past; f.rows = min(ROAD.past, f.rows + 1)
    if (r.events.length) this.bangs(f, by)
    if (f.time - f.told > ROAD.tell * TICK - 1e-6) this.shows(f, by)
  }
  shows(f, but = null) {
    const m = new Float32Array([f.i, f.count, f.time, ...f.r.pack()]), frame = new Uint8Array(4 + m.byteLength)
    frame.set(new Uint8Array(m.buffer), 4); frame[0] = RIDE
    f.frame = frame; f.told = f.time
    this.judge.all(frame, but)
    return m
  }
  // Whoever drives heard it already.
  bangs(f, by) {
    for (const [name, x, y, z, hard = 1] of f.r.events.splice(0)) {
      if (name === 'horn') { if (f.time - f.horn < ROAD.horn) continue; f.horn = f.time }
      this.judge.all({ t: 'say', k: 'bang', id: 'referee', d: [f.i, name, x, y, z, hard] }, by)
    }
  }

  // ---- What a player asks for ----
  once(p, s) {
    if (s.does & ASK.struck) this.struck(p, s)
    else if (s.does & ASK.board) this.boards(p, s)
    else if (p.ride) this.rides(p, s)
    else this.judge.fix(p, 'not its ride', 0, true)
  }
  boards(p, s) {
    const i = Math.round(s.side * 127), seat = Math.round(s.forward * 127), f = this.list[i], { w } = p, no = this.may(p, f, seat)
    if (no) { this.judge.fix(p, 'ride: ' + no, 0, true); return }
    // The page may have seen it a little elsewhere. So it hears how it was, and does what came after that again.
    const before = { ...state(w), slip: null, climb: null }, car = seat ? null : { i, s: whole(f.r) }
    if (!seat) { this.wakes(f); restore(f.r, car.s); f.last = p.id; f.count++ }
    does(w, s)
    p.ride = { r: f.r, i, seat }; p.heard = this.judge.clock()
    if (car) this.judge.soft(p, p.next - 1, { state: before, car })
    this.sits(p)
  }
  may(p, f, seat) {
    if (!f || !(seat >= 0 && seat < f.r.seats.length)) return 'nonsense'
    const { r } = f, { w } = p
    return p.game ? 'busy' : r.away ? 'too far' : p.ride || r.who[seat] !== null ? 'taken' : w.tumble || w.dive ? 'busy' : this.judge.gap({ x: w.x, foot: w.foot, z: w.z }, { x: r.x, foot: r.y, z: r.z }) > r.long + ROAD.board ? 'too far' : hypot(r.vx, r.vz) > ROAD.quick ? 'too fast' : ''
  }
  rides(p, s) {
    const { judge } = this, { w, ride } = p, { r, i, seat } = ride, f = this.list[i], now = judge.clock()
    p.heard = now
    // It was silent for long, and its ride went on without it.
    if (p.lost) { p.lost = false; judge.fix(p, 'late', 0, false, true); return }
    if (!seat) { this.wakes(f); judge.here(); f.trees.update(r.x, r.z) }
    w.toss = null
    does(w, s)
    if (!seat) this.ticked(f, p.id)
    if (!w.ride) { this.leaves(p, seat); return }
    // Whoever sits beside the driver comes along, also while its own page sleeps.
    if (seat) this.sits(p); else for (const o of this.judge.players.values()) if (o.ride?.r === r) this.sits(o)
    p.moves += hypot(r.vx, r.vz) * TICK
    if (!s.claim || s.era !== p.era || seat) return
    const off = hypot(nearest(s.claim[0], r.x) - r.x, s.claim[1] - r.y, nearest(s.claim[2], r.z) - r.z)
    p.off = max(p.off ?? 0, off)
    if (off <= ROAD.off) return
    // Two that meet see each other a little late: the pages only follow now and then, until they are apart.
    if (off < ROAD.near && this.meets(f) && now - (p.righted ?? 0) < ROAD.gap) return
    p.righted = now
    judge.fix(p, 'place', off)
  }
  meets(f) { return this.awake.some(o => o !== f && abs(o.r.x - f.r.x) < 14 && abs(o.r.z - f.r.z) < 14) }
  sits(p) { const { r } = p.ride, { place } = p
    place.x = r.x; place.foot = r.y; place.z = r.z
  }
  // Out on its feet, or flying. A driver's page knows exactly how; others saw their ride a little late.
  leaves(p, seat) {
    const { w } = p
    p.ride = null
    this.judge.round(w)
    p.place = { x: w.x, foot: w.foot, z: w.z }
    if (seat) this.judge.soft(p, p.next, { state: state(w), toss: w.toss })
  }
  // Taken out, by a line that broke or for good.
  out(p) {
    const { r, seat } = p.ride, [x, foot, z] = r.exit(seat)
    if (r.who[seat] === p.id) r.who[seat] = null
    p.ride = p.w.ride = null; p.lost = false
    this.wakes(this.list.find(f => f.r === r))
    p.place = { x, foot, z }; this.judge.stays(p); this.judge.round(p.w)
  }

  // ---- Run over ----
  // Where a ride was when row `k` was written, or a part of the way to the next, for as long as `then` is asked.
  was(f, k, then, part = 0) {
    const { r, past } = f, { x, y, z, yaw, vx, vz } = r, a = k * ROW, b = part ? (k + 1) % ROAD.past * ROW : a, at = i => past[a + i] + (past[b + i] - past[a + i]) * part
    Object.assign(r, { x: at(1), y: at(2), z: at(3), yaw: past[a + 4] + near(past[b + 4] - past[a + 4]) * part, vx: past[a + 5], vz: past[a + 6] })
    // Once round the world in between: then it is there already.
    if (part && abs(past[a + 1] - past[b + 1]) + abs(past[a + 3] - past[b + 3]) > 99) { r.x = past[b + 1]; r.z = past[b + 3] }
    const out = then(r)
    Object.assign(r, { x, y, z, yaw, vx, vz })
    return out
  }
  // Where a player saw a ride at a time: as late as the pictures come, and as they are shown.
  saw(p, f, t, then) {
    const { past, rows } = f, first = (f.at - rows + ROAD.past) % ROAD.past, row = j => (first + j) % ROAD.past
    let j = rows - 1
    while (j > 0 && past[row(j) * ROW] > t - p.lag) j--
    if (j < 0) return then(f.r)
    const time = past[row(j) * ROW + 7] + max(0, min(0.3, t - p.lag - past[row(j) * ROW])) - ROAD.late
    while (j > 0 && past[row(j) * ROW + 7] > time) j--
    const a = past[row(j) * ROW + 7], part = j < rows - 1 ? max(0, min(1, (time - a) / max(1e-6, past[row(j + 1) * ROW + 7] - a))) : 0
    return this.was(f, row(j), then, part)
  }
  // The walls that rides are: those that stand, for all, and those that move, where this one sees them.
  stands() { const list = []; for (const f of this.list) if (f.asleep && !f.r.gone && !f.r.away) this.fleet.bars(f.r, list); return new Float32Array(list) }
  walls(p, t) {
    let list = null
    for (const f of this.awake) {
      const { r } = f
      if (r === p.ride?.r || r.gone || r.flying || r.loose || abs(r.x - p.w.x) > 30 || abs(r.z - p.w.z) > 30) continue
      list ??= Array.from(this.judge.movers)
      this.saw(p, f, t, q => this.fleet.bars(q, list))
    }
    return list && new Float32Array(list)
  }
  // The page says a ride ran into its dog. Did one come that close, just before?
  hits(w, s) {
    let best = null
    for (const f of this.awake) if (abs(f.r.x - w.x) < 40 && abs(f.r.z - w.z) < 40) for (let k = 0; k < f.rows; k++) {
      const hit = this.was(f, k, r => this.fleet.runs(r, w, ROAD.room))
      if (hit && (!best || hit.d < best.d)) best = hit
    }
    s.hit = best
    if (best) tossed(w, best)
  }
  struck(p, s) {
    const { w } = p
    w.toss = null; does(w, s); p.due = null
    if (!s.hit) { this.judge.fix(p, 'hit by nothing', 0, true); return }
    p.spared = this.judge.clock()
    this.judge.soft(p, p.next, { state: { ...state(w), slip: null, climb: null }, toss: w.toss })
  }
  // And when it does not say so? What it must have seen is known here, by the time of its ticks.
  walked(p, s, now) {
    const { w } = p
    if (p.due) {
      if (--p.due.left > 0) return
      const { hit } = p.due
      p.due = null; p.spared = now
      if (w.ride || w.tumble || w.dive || !w.grounded) return
      w.toss = null; tossed(w, hit); this.judge.note(p, 'run over in silence')
      this.judge.soft(p, p.next, { state: { ...state(w), slip: null, climb: null }, toss: w.toss })
      return
    }
    if (!this.awake.length || now - (p.spared ?? 0) < 1) return
    for (const f of this.awake) {
      const { r } = f
      if (abs(r.x - w.x) > 30 || abs(r.z - w.z) > 30 || hypot(r.vx, r.vz) < 3 || r.flying || r.loose) continue
      const hit = this.saw(p, f, s.now, q => this.fleet.runs(q, w, -ROAD.sure))
      if (hit && hit.a * hit.vx + hit.b * hit.vz > hit.fast * ROAD.ahead) { p.due = { hit, left: ROAD.grace }; return }
    }
  }

  // ---- Twenty times a second: all that nobody drives ----
  step(dt, now) {
    this.clock += dt
    const { judge, fleet } = this
    for (const p of judge.players.values()) if (p.ride && !p.ride.seat && !p.lost && !p.queue.length && now - p.heard > ROAD.silent) p.lost = true
    const looks = now - this.looked >= ROAD.looks || now < this.looked, eyes = looks && judge.eyes()
    if (looks) this.looked = now
    for (const f of this.list) {
      const { r } = f, driver = r.who[0] === null ? null : judge.players.get(r.who[0])
      if (driver && !driver.lost) { f.still = 0; r.since = now; continue }
      if (looks && fleet.homes(r, now, eyes)) this.moved(f)
      if (f.asleep) continue
      judge.here(); f.trees.update(r.x, r.z)
      f.spare = min(f.spare + dt, 0.5)
      while (f.spare >= TICK - 1e-9) {
        f.spare -= TICK
        this.stirs(r, now - f.spare); r.update(TICK, {}); this.ticked(f)
        f.still = r.calm > 1 ? f.still + TICK : 0
      }
      for (const p of judge.players.values()) if (p.ride?.r === r) this.sits(p)
      if (f.still > ROAD.rests) this.sleeps(f)
    }
  }
  // For a page that is put right while it rides.
  now(p) {
    const { r, i, seat } = p.ride
    // Both look up afresh what is near.
    if (!seat) r.asked[0] = 1e9
    return { ride: sits(p.w.ride, i), ...!seat && { car: { i, s: whole(r) } } }
  }
}
