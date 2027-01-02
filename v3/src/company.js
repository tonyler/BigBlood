import { Mic, Net } from './net.js'
import { JUDGE, Wire } from './wire.js'
import { Driving } from './game/drive.js'
import { Caller, put, state } from './game/steps.js'
import { Ropes } from './game/ropes.js'
import { Fleet, Friend, OFTEN, Shared, attend, picture, read } from './game/friends.js'
import { nameOf } from './game/kinds.js'
import { unwrap } from './game/trail.js'
import { clamp } from './world/terrain.js'
import { aloft } from './world/arenas.js'
import { playAt, voice } from './audio/sound.js'
import { Howl } from './howl.js'
import { Sniff } from './hide.js'
import { Whodunit } from './pie.js'
import { Fishing } from './fishing.js'
import { Night } from './night.js'

// Playing together: hands what the net brings to the game, and tells the net what this player does.
const { abs, floor, hypot, min } = Math
const BANGS = ['crash', 'land', 'splash', 'wreck', 'touch', 'fresh', 'lift', 'horn', 'leaves', 'door']

export class Company {
  // `referee`: { at, ask }, the address of one, see wire.js; without it players talk to each other directly.
  // `floorAt` names the ground under a friend, for the sound of its steps.
  constructor({ walker, hand, items, rides, spots, guests, course = null, room, floorAt, status, referee = null, Line }) {
    Object.assign(this, { walker, hand, rides, spots, guests, floorAt })
    this.friends = []
    this.mic = new Mic()
    this.shared = new Shared(items, hand); this.fleet = new Fleet(rides)
    const on = {
      status, come: id => this.come(id), gone: id => this.gone(id), sound: (id, stream) => { const f = this.get(id); if (f) { f.stream = stream; f.voice?.stop(); f.voice = null } },
      hello: (id, { name, look }) => Object.assign(this.get(id) ?? {}, { name, look }), heard: (kind, id, data) => this.heard(kind, id, data)
    }
    this.net = referee ? new Wire({ ...on, begins: m => this.begins(m), fix: m => this.caller.fix(m), truth: m => this.truth(m.things), lost: () => this.alone(), rope: m => this.ropes.hears(m), door: m => this.door?.(m.left), tight: () => this.tight?.(), land: m => this.land?.(m), built: m => this.built?.(m.of), ride: m => this.keeper?.(m), hide: m => this.sniff.hears(m), props: m => this.sniff.props(m), sniffed: m => this.sniff.sniffed(m), sneeze: m => this.sniff.sneezes(m), pie: m => this.pie.hears(m), crumb: m => this.pie.crumb(m), fish: m => this.fishing.hears(m), stage: m => this.hall.hears(m), quiz: m => this.hall.quiz.hears(m), night: m => this.night.hears(m), prize: m => this.night.prizes?.hears(m), speaks: (id, bytes) => this.hall.packet(id, bytes), over: m => this.arcade?.over(m), fight: m => this.arcade?.fight(m) }, referee, Line) : new Net(on, room)
    this.boss = this.fleet.sure = !!referee
    this.caller = referee ? new Caller(walker, data => this.net.raw(data), { sits: () => this.sits(), release: () => this.release(), grips: (w, now) => this.ropes.grips(w, now), game: () => this.arcade?.judged ?? null, plays: kept => this.arcade?.plays(kept) }) : null
    this.ropes = referee ? new Ropes(walker, hand, data => this.net.raw(data), () => this.net.id, id => this.get(id)) : null
    this.drive = referee ? new Driving(rides, walker, this.caller, course) : null
    this.hall = new Howl(this); this.sniff = new Sniff(this); this.pie = new Whodunit(this); this.fishing = new Fishing(this); this.night = new Night(this)
    this.next = 0; this.clock = 0; this.me = { x: 0, z: 0, foot: 0, talk: 0 }
    this.bumped = null
    spots.taken = ({ at }) => this.friends.some(f => f.here && f.ride && hypot(f.x - at[0], f.z - at[2]) < 0.45 && abs(f.foot - at[1]) < 0.7)
  }
  // The time of day, the same for all who play together.
  now() { return this.boss ? this.net.now() : Date.now() / 1000 }
  // The key that uses things did something to the dog itself.
  asks() { if (this.caller) this.caller.use = true }

  // ---- With a referee, see server/judge.js ----
  // The number of the chair it sits on.
  sits() { const { ride } = this.walker; return ride?.chair ? ride.chair.key ?? this.spots.seats.indexOf(ride.chair) : null }
  release() {
    const { ride } = this.walker
    if (ride?.car?.who[ride.seat] === 'me') ride.car.who[ride.seat] = null
    this.walker.ride = null; this.rides.knocked = 0
  }
  begins({ state, yaw, era, things, door, ropes, g = null, built = {} }) {
    const { walker, shared, arcade } = this
    this.self(); this.built?.(built); this.hall.begins(); this.sniff.begins(); this.pie.begins(); this.fishing.begins(); this.night.begins()
    // In a mini game it goes on where the referee has it.
    arcade?.plays(g)
    this.release(); put(walker, state)
    if (!this.met) walker.yaw = yaw
    const race = arcade?.judged
    if (race?.kart) { race.seat(walker); walker.yaw = race.kart.yaw }
    this.met = true
    this.caller.begin(era); this.ropes.begins(ropes)
    const known = new Set(things.map(m => m.i))
    this.truth(things.filter(m => !(m.by === this.net.id && shared.mine(m.i))))
    // What happened while nobody listened: it says yes or no.
    for (const m of shared.all()) if (!known.has(m.i) || m.h) this.net.send('thing', m)
    if (door > 0) this.door?.(door)
    arcade?.parts?.(); this.came?.()
  }
  // The line is gone: what only the referee knows about is over here, and the keys do what they always do.
  alone() { this.sniff.begins(); this.pie.begins(); this.fishing.begins(); this.hall.quiz.begins(); this.night.begins() }
  // Out of wherever it got stuck. The referee puts it there; without one it goes by itself.
  rescue(start) {
    if (this.boss && this.net.up) { this.net.raw('{"t":"home"}'); return }
    this.release(); Object.assign(this.walker, start, { rise: 0, slip: null, climb: null, dive: null, drift: [0, 0], go: [0, 0] }); put(this.walker, state(this.walker))
  }
  truth(things) { for (const m of things) this.shared.told(JUDGE, m, true) }

  get(id) { return this.friends.find(f => f.id === id) }
  // The net may know this player's own name a moment later than the first friend is there.
  self() { this.shared.id = this.fleet.id = this.net.id }
  come(id) {
    this.self()
    const f = new Friend(id)
    this.friends.push(f)
    // With a referee only the ropes it knows can be climbed.
    if (this.boss) f.rope = this.ropes.list.get(id)?.line ?? null
    if (!this.boss) {
      for (const m of this.shared.all()) this.net.send('thing', m, id)
      for (const m of this.fleet.tell(this.clock, true)) this.net.send('ride', m)
    }
    this.arcade?.greet(id)
    this.guests.keep(this.friends)
  }
  gone(id) {
    const f = this.get(id), heir = [this.net.id, ...this.friends.map(f => f.id).filter(other => other !== id)].sort()[0]
    if (!f) return
    f.voice?.stop(); this.arcade?.gone(id); this.fishing.gone(id); this.ropes?.gone(f, this.now())
    this.friends = this.friends.filter(other => other !== f)
    if (!this.boss) for (const m of this.shared.left(id, f, heir)) this.net.send('thing', m)
    this.fleet.left(id, heir)
    this.guests.keep(this.friends)
  }
  heard(kind, id, data) {
    const f = this.get(id)
    if (kind === 'ball') { if (this.boss) this.arcade?.judged?.marks?.(data); return }
    if (this.boss && kind === 'go' && id.startsWith('crew')) { const p = read(data); if (p) this.arcade?.judged?.sees?.(id, p); return }
    if (!f && !(this.boss && id === JUDGE)) return
    if (kind === 'go') { const p = read(data); if (p) f?.reel.add(p) }
    else if (kind === 'thing') this.shared.told(id, data, this.boss)
    else if (kind === 'ride') this.fleet.told(id, data, this.boss)
    else if (kind === 'game') this.arcade?.heard(id, data)
    else if (kind === 'kart') { const row = unwrap(data), game = this.arcade?.judged; if (row) game?.marked?.(id, ...row) }
    else if (Array.isArray(data) && data.length === 6) {
      const [i, name, ...at] = data, r = this.rides.list[i]
      // Noises come from whoever drives, and not too many of them.
      if (!r || !BANGS.includes(name) || !at.every(Number.isFinite) || this.fleet.facts[i].by !== id || r.events.length > 12) return
      r.events.push([name, clamp(at[0], -2100, 2100), clamp(at[1], -60, 900), clamp(at[2], -2100, 2100), clamp(at[3], 0, 1.5), true])
    }
  }
  // Something happened to a ride of this player's: others see and hear it as well.
  bang(r, [name, x, y, z, hard = 1, told]) {
    // A referee hears it by itself, but for what the driver does with a paw.
    if (this.boss) { if (name === 'horn' && !told && this.drive.mine === r) this.drive.horn = true; return }
    if (!told && this.friends.length && this.fleet.owns(r)) this.net.send('bang', [this.rides.list.indexOf(r), name, x, y, z, hard])
  }
  // Before the rides and the walker move: where everybody else is.
  before(dt) {
    this.clock += dt; this.self(); this.sniff.update(dt); this.pie.update(dt); this.fishing.update(dt)
    for (const f of this.friends) f.update(dt, this.rides, this.walker)
    this.rides.eyes = this.friends.filter(f => f.here)
    this.bumped = null
    this.fleet.seats(this.friends, this.walker, r => { this.bumped = r })
    const { bumped, walker } = this
    if (!bumped || walker.ride?.car !== bumped) return
    // Two wanted the same seat. There may be another one.
    const seat = bumped.who.indexOf(null), at = seat < 0 && (bumped.exit(walker.ride.seat) ?? [walker.x, walker.foot + 1, walker.z])
    if (at) { walker.ride = null; Object.assign(walker, { x: at[0], foot: at[1], z: at[2], rise: 0, jerk: 0 }) } else { bumped.who[seat] = 'me'; walker.ride.seat = seat; walker.ride.way = null }
  }
  // After them: who sits in a car is where the car now is.
  settle(floats, dt, above) { for (const f of this.friends) f.settle(aloft(f.foot) ? above : floats, dt) }
  // At the end of a frame: tell what changed, and let voices come from the right places.
  after(dt, doing) {
    const { walker, me, net, friends, hand } = this
    Object.assign(me, { x: walker.x, z: walker.z, foot: walker.foot, talk: this.mic.loud })
    this.guests.talkers = [me, ...friends.filter(f => f.here)]
    const changed = this.shared.changes()
    if (this.boss) { if (!this.net.up) return doing; this.caller.flush(); this.ropes.tells(); this.net.voices.mic(this.mic.on) } else if (!friends.length) return doing
    for (const m of changed) net.send('thing', m)
    if (this.clock >= this.next) { this.next = this.clock + OFTEN; net.send('go', picture(this.clock, walker, doing, this.rides)) }
    for (const m of this.fleet.tell(this.clock)) net.send('ride', m)
    const radio = [hand.held, ...hand.slots ?? []].some(o => o && nameOf(o) === 'Radio')
    for (const f of friends) {
      if (f.stream && !f.voice) f.voice = voice(f.id, f.stream)
      if (f.voice) { f.voice.volume = f.muted || f.hall || this.hall.inside ? 0 : 1; f.voice.radio = radio && f.radio; if (f.here) f.voice.at(f.x, f.z) }
      this.step(f)
    }
    return attend(me, doing, this.guests.talkers)
  }
  // The paws of friends are heard as they come down.
  step(f) {
    const body = this.guests.list.get(f)?.dog?.body
    if (!body || !f.here) return
    const n = floor(2 * (body.steps + body.phase) + 0.5)
    if (n !== f.trod && f.doing.pace > 0.4 && f.grounded && !f.ride) playAt(this.floorAt(f), f.x, f.z, min(0.8, 0.2 + f.doing.pace * 0.13))
    f.trod = n
  }
}
