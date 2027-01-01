// What stands about to be used with the same key as things: seats, dogs to talk to, mirrors, hanging ropes,
// and whatever has a door, such as a car.
import { smooth } from '../world/terrain.js'
import { clear } from './ways.js'

const { hypot, max, sin, cos, abs, PI } = Math
// Nobody sits down through a wall. What is as low as a table or the back of a chair is in nobody's way.
const LOW = 1.05
export const open = (blocks, w, [x, y, z]) => {
  const h = max(w.foot, y) + LOW, all = new Set([...blocks.near(w.x, w.z), ...blocks.near(x, z)])
  // A seat may stand in something, such as the hood of a beach basket: that is no wall.
  for (const b of all) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) all.delete(b)
  return clear(all, [w.x, h, w.z], [x, h, z])
}

export class Spots {
  constructor({ seats = [], folk = [], uses = [], vines = [] } = {}) {
    this.vines = vines
    // A seat somebody sits on is taken.
    this.seats = seats.filter(s => !folk.some(f => hypot(f.at[0] - s.at[0], f.at[2] - s.at[2]) < 0.4 && abs(f.at[1] - s.at[1]) < 0.6))
    this.folk = folk.map(f => ({ ...f, turn: 0 })); this.uses = uses
    this.blocks = null               // what one cannot reach through, see `open`
    this.more = new Map()            // seats of what players have built, by name; see estate.js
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
      for (const f of this.folk) offer(f.at, 1.7, 0.75, 0.6, () => ({ folk: f, word: f.keeper ? 'Ask' : f.hosts ? 'Play' : 'Talk', title: f.name, help: f.keeper ? `ask for a ${f.keeper}` : f.hosts ? `play ${f.hosts}` : 'talk' }))
      for (const u of this.uses) offer(u.at, u.reach + 0.3, 0.3, 0.8, () => ({ use: u, word: u.word, title: '', help: u.word.toLowerCase() }))
      for (const all of [this.seats, this.more.values()]) for (const q of all) if (q.panel === undefined && abs(q.at[0] - walker.x) < 1.2 && abs(q.at[2] - walker.z) < 1.2 && (!this.blocks || open(this.blocks, walker, q.at))) offer(q.at, 1.1, 0.45, 1, () => ({ chair: q, word: 'Sit', title: '', help: 'sit down' }), 0.85)
      for (const v of this.vines) if (y > v.floor - 1 && y < v.ceiling + 0.6) offer([v.at[0], y, v.at[1]], 1.6, 0.3, 0.7, () => ({ vine: v, word: 'Climb', title: '', help: 'climb' }))
      if (this.near?.chair && this.taken(this.near.chair)) this.near = null
    }
    for (const r of this.rides) for (const door of r.doors()) offer(door.at, door.reach, 0.2, 0.5, () => ({ ride: r, seat: door.seat, word: door.word, title: r.name, help: door.word.toLowerCase() }), 1.6)
    return this.near
  }
  // Takes hold of a hanging rope, from below, from above or in the air.
  grab(walker, { at: [x, z], floor, ceiling, top, out: [u, w], over }) {
    walker.climb = { rope: { x, z, lean: { x: 0, z: 0 } }, x: x + u * 0.44, z: z + w * 0.44, floor, ceiling, top, over, mount: 0, pace: 1.5 }
    walker.foot = Math.min(walker.foot, ceiling - 0.3); walker.go[0] = walker.go[1] = walker.rise = 0
  }
  // The next thing this dog has to say.
  line(f) { return f.lines[f.turn++ % f.lines.length] }
  // Taking a seat takes a moment; the eyes come along. From one seat to another it gets up where it had been standing.
  sit(walker, chair) {
    const back = walker.ride?.back ?? [walker.x, walker.foot, walker.z]
    walker.ride = { seat: 1, chair, yaw: chair.yaw, back, since: 0, from: [walker.x, walker.foot, walker.z, walker.yaw] }
    walker.jerk = chair.at[1] + 0.65 - walker.eye
    walker.go[0] = walker.go[1] = walker.rise = 0
  }
  // Without the way there: for whoever goes up on a stage.
  there(walker) { const { ride } = walker; [walker.x, walker.foot, walker.z] = ride.chair.at; walker.yaw = ride.yaw; walker.jerk = 0; ride.since = 1 }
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
