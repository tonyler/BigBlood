import { Mic, Net } from './net.js'
import { Fleet, Friend, OFTEN, Shared, attend, picture, read } from './game/friends.js'
import { nameOf } from './game/kinds.js'
import { clamp } from './world/terrain.js'
import { aloft } from './world/arenas.js'
import { playAt, voice } from './audio/sound.js'

// Playing together: hands what the net brings to the game, and tells the net what this player does.
const { abs, floor, hypot, min } = Math
const BANGS = ['crash', 'land', 'splash', 'wreck', 'touch', 'fresh', 'lift', 'horn', 'leaves', 'door']

export class Company {
  // `floorAt` names the ground under a friend, for the sound of its steps.
  constructor({ walker, hand, items, rides, spots, guests, room, floorAt, status }) {
    Object.assign(this, { walker, hand, rides, guests, floorAt })
    this.friends = []
    this.mic = new Mic()
    this.shared = new Shared(items, hand); this.fleet = new Fleet(rides)
    this.net = new Net({
      status, come: id => this.come(id), gone: id => this.gone(id), sound: (id, stream) => { const f = this.get(id); if (f) { f.stream = stream; f.voice?.stop(); f.voice = null } },
      hello: (id, { name, look }) => Object.assign(this.get(id) ?? {}, { name, look }), heard: (kind, id, data) => this.heard(kind, id, data)
    }, room)
    this.next = 0; this.clock = 0; this.me = { x: 0, z: 0, foot: 0, talk: 0 }
    this.bumped = null
    spots.taken = ({ at }) => this.friends.some(f => f.here && f.ride && hypot(f.x - at[0], f.z - at[2]) < 0.45 && abs(f.foot - at[1]) < 0.7)
  }
  get(id) { return this.friends.find(f => f.id === id) }
  // The net may know this player's own name a moment later than the first friend is there.
  self() { this.shared.id = this.fleet.id = this.net.id }
  come(id) {
    this.self()
    this.friends.push(new Friend(id))
    for (const m of this.shared.all()) this.net.send('thing', m, id)
    for (const m of this.fleet.tell(this.clock, true)) this.net.send('ride', m)
    this.arcade?.greet(id)
    this.guests.keep(this.friends)
  }
  gone(id) {
    const f = this.get(id), heir = [this.net.id, ...this.friends.map(f => f.id).filter(other => other !== id)].sort()[0]
    if (!f) return
    f.voice?.stop(); this.arcade?.gone(id)
    this.friends = this.friends.filter(other => other !== f)
    for (const m of this.shared.left(id, f, heir)) this.net.send('thing', m)
    this.fleet.left(id, heir)
    this.guests.keep(this.friends)
  }
  heard(kind, id, data) {
    const f = this.get(id)
    if (!f) return
    if (kind === 'go') { const p = read(data); if (p) f.reel.add(p) }
    else if (kind === 'thing') this.shared.told(id, data)
    else if (kind === 'ride') this.fleet.told(id, data)
    else if (kind === 'game') this.arcade?.heard(id, data)
    else if (Array.isArray(data) && data.length === 6) {
      const [i, name, ...at] = data, r = this.rides.list[i]
      // Noises come from whoever drives, and not too many of them.
      if (!r || !BANGS.includes(name) || !at.every(Number.isFinite) || this.fleet.facts[i].by !== id || r.events.length > 12) return
      r.events.push([name, clamp(at[0], -2100, 2100), clamp(at[1], -60, 900), clamp(at[2], -2100, 2100), clamp(at[3], 0, 1.5), true])
    }
  }
  // Something happened to a ride of this player's: others see and hear it as well.
  bang(r, [name, x, y, z, hard = 1, told]) { if (!told && this.friends.length && this.fleet.owns(r)) this.net.send('bang', [this.rides.list.indexOf(r), name, x, y, z, hard]) }
  // Before the rides and the walker move: where everybody else is.
  before(dt) {
    this.clock += dt; this.self()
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
    if (!friends.length) return doing
    for (const m of changed) net.send('thing', m)
    if (this.clock >= this.next) { this.next = this.clock + OFTEN; net.send('go', picture(this.clock, walker, doing, this.rides)) }
    for (const m of this.fleet.tell(this.clock)) net.send('ride', m)
    const radio = [hand.held, ...hand.slots ?? []].some(o => o && nameOf(o) === 'Radio')
    for (const f of friends) {
      if (f.stream && !f.voice) f.voice = voice(f.id, f.stream)
      if (f.voice) { f.voice.volume = f.muted ? 0 : 1; f.voice.radio = radio && f.radio; if (f.here) f.voice.at(f.x, f.z) }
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
