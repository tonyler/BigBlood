// What stands about to be used with the same key as things: seats, dogs to talk to, mirrors,
// and whatever has a door, such as a car.
import { smooth } from '../world/terrain.js'

const { hypot, sin, cos, abs, PI } = Math

export class Spots {
  constructor({ seats = [], folk = [], uses = [] } = {}) {
    // A seat somebody sits on is taken.
    this.seats = seats.filter(s => !folk.some(f => hypot(f.at[0] - s.at[0], f.at[2] - s.at[2]) < 0.4 && abs(f.at[1] - s.at[1]) < 0.6))
    this.folk = folk.map(f => ({ ...f, turn: 0 })); this.uses = uses
    this.rides = []                  // cars and planes, see rides.js
    this.taken = () => false         // whether a friend sits there
    this.near = null
  }
  // The nearest of them in reach and in front of the walker: { word, title, ... } or null.
  look(walker) {
    this.near = null
    if (walker.ride || walker.climb) return null
    const s = sin(walker.yaw), c = -cos(walker.yaw), y = walker.foot
    let best = 1e9
    const offer = (at, reach, cone, weight, make, tall = 1.1) => {
      const dx = at[0] - walker.x, dz = at[2] - walker.z, d = hypot(dx, dz)
      if (d > reach || abs(at[1] - y) > tall || d > 0.35 && dx * s + dz * c < cone * d) return
      if (d * weight < best) { best = d * weight; this.near = make() }
    }
    if (!walker.swimming) {
      for (const f of this.folk) offer(f.at, 1.7, 0.75, 0.6, () => ({ folk: f, word: 'Talk', title: f.name, help: 'E talk' }))
      for (const u of this.uses) offer(u.at, u.reach + 0.3, 0.3, 0.8, () => ({ use: u, word: u.word, title: '', help: 'E ' + u.word.toLowerCase() }))
      for (const q of this.seats) offer(q.at, 1.1, 0.45, 1, () => ({ chair: q, word: 'Sit', title: '', help: 'E sit down' }), 0.85)
      if (this.near?.chair && this.taken(this.near.chair)) this.near = null
    }
    for (const r of this.rides) for (const door of r.doors()) offer(door.at, door.reach, 0.2, 0.5, () => ({ ride: r, seat: door.seat, word: door.word, title: r.name, help: 'E ' + door.word.toLowerCase() }), 1.6)
    return this.near
  }
  // The next thing this dog has to say.
  line(f) { return f.lines[f.turn++ % f.lines.length] }
  // Taking a seat takes a moment; the eyes come along.
  sit(walker, chair) {
    walker.ride = { seat: 1, chair, yaw: chair.yaw, back: [walker.x, walker.foot, walker.z], since: 0, from: [walker.x, walker.foot, walker.z, walker.yaw] }
    walker.jerk = chair.at[1] + 0.65 - walker.eye
    walker.go[0] = walker.go[1] = walker.rise = 0
  }
  rise(walker) {
    const [x, foot, z] = walker.ride.back, eye = walker.eye
    walker.ride = null
    Object.assign(walker, { x, foot, z, rise: 0 })
    walker.jerk = foot + 0.82 - eye
  }
  // Keeps whoever sits on a chair there.
  update(walker, dt) {
    const { ride } = walker
    if (!ride?.chair) return
    const { at } = ride.chair, was = smooth(ride.since / 0.4)
    ride.since += dt
    const t = smooth(ride.since / 0.4), [x, foot, z, yaw] = ride.from
    let turn = (ride.yaw - yaw) % (2 * PI)
    if (turn > PI) turn -= 2 * PI; else if (turn < -PI) turn += 2 * PI
    walker.yaw += turn * (t - was)
    walker.x = x + (at[0] - x) * t; walker.foot = foot + (at[1] - foot) * t; walker.z = z + (at[2] - z) * t
    // One can look over the shoulder, no further.
    let off = (walker.yaw - ride.yaw) % (2 * PI)
    if (off > PI) off -= 2 * PI; else if (off < -PI) off += 2 * PI
    if (t >= 1 && abs(off) > 2) walker.yaw = ride.yaw + 2 * Math.sign(off)
  }
}
