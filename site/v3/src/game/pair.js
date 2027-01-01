import { Vector3 } from '../../vendor/three.core.js'
import { LONGEST, Line } from './rope.js'
import { bent, long } from './bend.js'

// What two dogs can do that one cannot: climb a rope the other one holds, and stand on the other's head.
const { abs, hypot, max, min, sin, cos } = Math
// A rope that is out, as friends hear of it: along the ground or in flight, caught on something, let down over an edge.
export const CORD = { none: 0, out: 1, hooked: 2, down: 3 }
const DROP = 1.2                      // metres an edge must go down to let a rope down there
const STAND = 0.44                    // from the rope to whoever climbs it
const CLOSE = 2.4                     // near enough to hold on to each other in a gust
export const HEAD = 0.8, DUCKED = 0.55 // how high a friend carries whoever stands on its head

// The edge in front of a dog, where its rope can hang down: { x, z, nx, nz, top, floor }, or null.
export function brink(w) {
  if (!w.grounded || w.ride || w.climb || w.tumble || w.dive || w.swimming || w.vault || w.slip) return null
  // Whoever waits below is no ledge.
  const { mates } = w
  w.mates = []
  const edge = below(w)
  w.mates = mates
  return edge
}
function below(w) {
  const nx = sin(w.yaw), nz = -cos(w.yaw), low = w.foot - DROP
  let last = 0
  for (let far = 0.15; far < 1.75; far += 0.1) {
    const floor = w.footing(w.x + nx * far, w.z + nz * far)
    if (floor > w.foot + 0.3) return null
    if (floor > low) { last = far; continue }
    // Free of the wall by a paw's breadth, so nobody climbs in the rock.
    const x = w.x + nx * (last + 0.42), z = w.z + nz * (last + 0.42), under = w.footing(x + nx * STAND, z + nz * STAND)
    if (last > 1.25 || under > low) return null
    return { x, z, nx, nz, top: w.foot, floor: max(under, w.foot - LONGEST + 0.3) }
  }
  return null
}

// The rope of a friend as a rope of its own: drawn from its paws, and there to be climbed.
export class Lent extends Line {
  constructor() { super({ at: new Vector3(), speed: new Vector3(), state: 0, clock: 0, radius: 0.05 }); this.kind = 0 }
  // `cord` and `end`: what the friend said, the end counted from where it stands.
  heard(f, cord, [x, y, z]) {
    if (cord !== this.kind) { this.kind = cord; this.hook = this.hang = null; this.asked = 0 }
    this.out = cord > 0; this.wave = 0
    if (!cord) return
    const at = this.end.at.set(f.x + x, f.foot + y, f.z + z)
    this.length = hypot(x, y - 0.6, z) * 1.02 + 0.05
    if (cord !== CORD.down) return
    const d = hypot(x, z) || 1
    this.hang = { x: at.x, z: at.z, nx: x / d, nz: z / d, top: f.foot, floor: at.y }
  }
  // Round the corners between its end and the friend that holds it.
  goes(f, walls) {
    if (this.kind === CORD.down) return
    this.walls = walls
    const from = new Vector3(f.x, f.foot + 0.6, f.z)
    this.length = long(from, bent(this.bends, from, this.end.at, walls), this.end.at) * 1.02 + 0.05
  }
  // What it hangs on stands here as well as there; this finds it, once somebody comes near.
  holds(walls, w) {
    const { at } = this.end
    if (this.kind !== CORD.hooked || this.hook || hypot(at.x - w.x, at.z - w.z) > 4 || (this.asked = (this.asked ?? 0) - 1) > 0) return
    this.asked = 30
    if (this.catch(walls, w.foot)) this.hook.t = 1
  }
  // The rope that hangs here, for whoever stands at its foot: the same few numbers as any rope to climb.
  offers(w) {
    const h = this.hang
    if (this.kind === CORD.hooked) return this.climbable(w)
    if (!h || w.foot > h.top - 0.6 || w.foot < h.floor - 1.1 || hypot(w.x - h.x, w.z - h.z) > 1.5) return null
    return { rope: { x: h.x, z: h.z, lean: { x: 0, z: 0 } }, x: h.x + h.nx * STAND, z: h.z + h.nz * STAND, floor: h.floor, top: h.top + 0.3, ceiling: h.top, over: aside(w, h), mount: 0 }
  }
}
// Up there next to who holds it, not on its head.
function aside(w, { x, z, nx, nz, top }) {
  const was = w.foot, { mates } = w
  w.foot = top + 0.05; w.mates = []
  let best = null
  for (const [back, side] of [[1.1, 0.55], [1.1, -0.55], [0.85, 0.55], [0.85, -0.55], [1.5, 0.4], [1.5, -0.4], [0.9, 0]]) {
    const px = x - nx * back - nz * side, pz = z - nz * back + nx * side
    if (abs(w.footing(px, pz) - top) < 0.32) { best = { x: px, z: pz }; break }
  }
  w.foot = was; w.mates = mates
  return best ?? { x: x - nx * 0.9, z: z - nz * 0.9 }
}

// All of it, frame by frame: which ropes hang where, and on whose heads one can stand.
export class Pair {
  constructor(walker) { this.walker = walker; this.near = null; walker.mates = [] }
  // Before the walker moves.
  before(friends) {
    const w = this.walker, { climb } = w
    w.mates.length = 0; w.held = false
    this.near = null
    for (const f of friends) {
      if (!f.here) continue
      if (!f.ride && !f.tumble && !f.dive && hypot(f.x - w.x, f.z - w.z) < CLOSE && abs(f.foot - w.foot) < 2) w.held = true
      // Only a dog that stands still carries another.
      if (f.grounded && !f.ride && !f.tumble && !f.dive && !f.swimming && f.doing.pace < 0.3 && abs(f.x - w.x) < 3 && abs(f.z - w.z) < 3) w.mates.push({ x: f.x, z: f.z, top: f.foot + HEAD + (DUCKED - HEAD) * (f.doing.low ?? 0) })
      if (f.line?.out) { f.line.holds(w.walls, w); if (f.line.kind && hypot(f.x - w.x, f.z - w.z) < 40) f.line.goes(f, w.walls) }
    }
    // Whoever holds the rope holds it as long as it likes.
    // With a referee it is the referee that says when it ends, see ropes.js.
    if (climb?.by && !climb.key) { const line = climb.by.here && climb.by.line; if (climb.mount <= 0 && (!line?.out || line.kind < CORD.hooked || line.hang && hypot(line.hang.x - climb.rope.x, line.hang.z - climb.rope.z) > 0.6)) { w.climb = null; return } }
    if (climb || w.ride || w.tumble || w.dive || w.slip) return
    let best = 9
    for (const f of friends) {
      const line = f.rope === undefined ? f.line : f.rope, rope = f.here && line?.out && line.offers(w), d = rope && hypot(rope.rope.x - w.x, rope.rope.z - w.z)
      if (rope && d < best) { best = d; this.near = Object.assign(rope, { by: f }, line.key && { key: line.key }) }
    }
  }
  // Takes hold of it.
  take() {
    const w = this.walker
    if (!this.near) return false
    w.climb = this.near; w.foot = min(w.foot, w.climb.ceiling - 0.3); w.go[0] = w.go[1] = w.rise = 0
    return true
  }
}
