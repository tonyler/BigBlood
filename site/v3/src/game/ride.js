import { Quaternion, Vector3 } from '../../vendor/three.core.js'
import { clamp, ground, pool, shore, smooth } from '../world/terrain.js'
import { topAt, wayOut } from '../world/blocks.js'
import { below } from '../world/under.js'
import { AFLOAT, along } from './walker.js'

// What every ride has in common: where it is, its seats and doors, and what it runs into.
// A ride's own square looks along -z, with x to the right, just as a walker does.
// Each one is worked out in small ticks, by whoever drives it.
const { sin, cos, abs, min, max, hypot, ceil, exp, tanh, PI } = Math
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), one = new Quaternion(), v = new Vector3()
export const G = 9.8, AWAY = -900
export const near = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a }

// How well tyres hold on each ground, and how much it slows them down.
export const GRIP = { road: 1, paving: 0.95, earth: 0.66, sand: 0.5, grass: 0.52, snow: 0.3, water: 0.3, rock: 0.72 }
export const DRAG = { road: 0.3, paving: 0.35, earth: 0.8, sand: 2.3, grass: 1.3, snow: 1.8, water: 3.6, rock: 0.9 }
export const SOFT = { earth: 1, sand: 1, grass: 0.8, snow: 0 }        // where mud comes from

export class Ride {
  constructor(kind, name, walls, home, seats) {
    Object.assign(this, { kind, name, walls, home, seats })
    this.who = seats.map(() => null)       // who sits where: 'me', a friend's id, or nobody
    this.turn = new Quaternion()
    this.events = []                        // what happened, for eyes and ears: [name, x, y, z, how hard]
    this.beside = []; this.asked = [1e9, 0, false] // walls near by, looked up again every few metres
    // `since`: when somebody last sat in it, by the clock. `spare`: it has no home but the shed of a dog who hands it out,
    // see keepers.js; `by`: whom it was brought for, until somebody gets in. `hurries`: it goes home soon, as it did before there were such dogs.
    this.since = 0; this.by = null; this.spare = this.hurries = false
    // With a referee, see drive.js: `fated`, chance falls alike on both sides; `judged`, this one is the referee's own.
    this.fated = this.judged = false
    this.waits = 150; this.sight = 45      // a wreck goes home after a third of so many seconds, with nobody so near
    this.reset()
  }
  reset([x, z, yaw, y = ground(x, z)] = this.home) {
    Object.assign(this, { x, z, yaw, y, vx: 0, vz: 0, vy: 0, spin: 0, pitch: 0, roll: 0, calm: 0 })
    this.asked[0] = 1e9
    this.pose()
  }
  // Nowhere to be seen: it waits until it is brought out again.
  get away() { return this.y < -500 }
  vanish() { this.reset([0, 0, 0]); this.y = AWAY; this.pose() }
  pose() { this.turn.setFromAxisAngle(Y, -this.yaw).multiply(one.setFromAxisAngle(X, this.pitch)).multiply(one.setFromAxisAngle(Z, -this.roll)) }
  // A point of the ride, in the valley.
  spot(x, y, z) { v.set(x, y, z).applyQuaternion(this.turn); return [this.x + v.x, this.y + v.y, this.z + v.z] }
  // And the other way round: where something in the valley is, seen from the ride.
  local(x, y, z) { v.set(x - this.x, y - this.y, z - this.z).applyQuaternion(one.copy(this.turn).conjugate()); return [v.x, v.y, v.z] }
  // How it leans, without which way it looks.
  leaning(q) { return q.copy(this.turn).multiply(one.setFromAxisAngle(Y, this.yaw)) }
  get speed() { return this.vx * sin(this.yaw) - this.vz * cos(this.yaw) }
  // Whether it stands on something high over the ground.
  get aloft() { return this.y - ground(this.x, this.z, this.y) > 3 }
  get mine() { return this.who[0] === 'me' || !!this.judged && this.who[0] !== null }
  happen(name, hard = 1, at = [this.x, this.y + 0.6, this.z]) { this.events.push([name, ...at, hard]) }
  // Doors: walk up from any side, the first free seat is offered.
  doors() {
    const seat = this.who.indexOf(null)
    if (seat < 0 || this.gone || this.away || this.flying || this.loose || this.wreck || abs(this.speed) > 2.5) return []
    return this.entries.map(([x, z]) => ({ at: this.spot(x, 0.2, z), reach: 1.35, seat, word: seat ? 'Ride along' : this.word }))
  }
  // Where one can get out: beside the seat, or wherever there is room. In the lake one swims;
  // with no room at all one climbs onto the roof.
  exit(seat) {
    // Behind the plane's wings, not with the nose in them.
    const [sx, , z0] = this.seats[seat], sz = this.family === 'plane' ? max(z0, 1.2) : z0, w = this.half + 0.42
    const places = [[sx < 0 ? -w : w, sz], [sx < 0 ? w : -w, sz], [-w, 1.2], [w, 1.2], [-w, -1.2], [w, -1.2], [0, this.long + 0.5], [0, -this.long - 0.5]]
    let wet = null
    for (const most of [1.2, 2.4]) for (const [x, z] of places) {
      const [px, , pz] = this.spot(x, 0, z)
      // Out of a boat one steps onto a jetty, if there is one on any side; high up, onto the island.
      let foot = this.family === 'boat' ? this.carries(px, pz, this.y, 1.3) : this.aloft ? this.carries(px, pz, this.y, 0.5) : ground(px, pz, this.y)
      const swims = shore(px, pz, this.y) < 1.25 && pool(px, pz, this.y) - AFLOAT > foot
      if (swims) foot = pool(px, pz, this.y) - AFLOAT
      let free = abs(foot - this.y) < most
      this.look(px, pz)
      for (const b of this.walls.blocks?.near(px, pz) ?? []) if (wayOut(b, px, pz, 0.28) && b[4] < foot + 0.95) { const top = topAt(b, px, pz); if (top < foot + 0.34) foot = max(foot, top); else free = false }
      for (const w of this.beside) { const dx = px - w[0], dz = pz - w[1], t = along(dx, dz, w[2], w[3]); if (hypot(dx - w[2] * t, dz - w[3] * t) < abs(w[4]) + 0.28 && w[5] + t * w[6] > foot + 0.1) free = false }
      if (!free) continue
      if (!swims || this.family !== 'boat') return [px, foot, pz]
      wet ??= [px, foot, pz]
    }
    return wet ?? [this.x, this.y + this.roof + 0.05, this.z]
  }
  // Where the driver's paws go, seen from the ride: on a wheel that leans towards the seat.
  grip(s) {
    const [x, y, z] = this.seats[0], a = (this.wheel ?? 0) * 1.2, r = this.family === 'plane' ? 0.05 : 0.125
    return [x + s * r * cos(a), y + 0.44 - s * r * sin(a) * 0.85, z - 0.285]
  }
  look(x, z) {
    const deep = below(x, z, this.y)
    if (hypot(x - this.asked[0], z - this.asked[1]) < 2.5 && deep === this.asked[2]) return
    this.asked = [x, z, deep]; this.beside = []
    if (deep) return                       // no trunks in a cave
    const w = this.walls
    for (let a = 0; a < w.length; a += 7) if (w[a + 4] > 0 && abs(w[a] - x) < 9 && abs(w[a + 1] - z) < 9) this.beside.push(w.slice(a, a + 7))
  }
  // The wheel turns to where the driver looks; the keys turn it by hand. A key is all or
  // nothing, so paws take a moment to turn the wheel, and let it run back a little quicker.
  steers(h, gas, steer, aim, fore) {
    let want = steer || clamp(this.spin * -0.3 * tanh(fore), -1, 1), soon = abs(steer) > abs(this.wish) ? 9 : 14
    if (!steer && aim) {
      const off = near(aim.yaw - this.yaw), back = clamp((gas < 0 ? 1 - fore : -fore) - 0.3, 0, 1), rolls = gas ? 1 : smooth(abs(fore) - 0.8)
      want = clamp(off * 2.1 - this.spin * 0.42, -1, 1) * (1 - 2 * back) * rolls; soon = 22
    }
    this.wish += (want - this.wish) * (1 - exp(-h * soon))
    const lock = this.wish * this.make.steer / (1 + max(0, abs(fore) - 6) * 0.055)
    this.wheel += (lock - this.wheel) * (1 - exp(-h * 18))
  }
  // How high something carries a wheel at a place: the ground, a floor, a low stone or log.
  carries(x, z, y, step = 0.36) {
    let floor = ground(x, z, y)
    for (const b of this.walls.blocks?.near(x, z) ?? []) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) { const top = topAt(b, x, z); if (top < y + step && top > floor) floor = top }
    for (const w of this.beside) { const dx = x - w[0], dz = z - w[1], t = along(dx, dz, w[2], w[3]), top = w[5] + t * w[6]; if (top < y + step && top > floor && hypot(dx - w[2] * t, dz - w[3] * t) < w[4]) floor = top }
    return floor
  }
  // Every way out of what a round part of it is stuck in: [x, z, how far] each.
  *hits(x, z, r, low, high) {
    for (const b of this.walls.blocks?.near(x, z) ?? []) if (b[4] < high && topAt(b, x, z) > low) { const out = wayOut(b, x, z, r); if (out) yield out }
    for (const w of this.beside) {
      const dx = x - w[0], dz = z - w[1], t = along(dx, dz, w[2], w[3]), u = dx - w[2] * t, k = dz - w[3] * t, d = hypot(u, k) || 1e-4
      if (d < w[4] + r && w[5] + t * w[6] > low) yield [u / d, k / d, w[4] + r - d]
    }
    for (const other of this.others ?? []) if (other !== this && !other.gone && abs(other.y - this.y) < 1.6) {
      const c = other.long - other.half, u = sin(other.yaw) * c, k = -cos(other.yaw) * c, dx = x - other.x, dz = z - other.z, t = along(dx, dz, u, k), a = dx - u * t, b = dz - k * t, d = hypot(a, b) || 1e-4
      if (d < other.half + r) yield [a / d, b / d, other.half + r - d]
    }
  }
  update(dt, input) {
    // Even steps that fill the whole frame: left-over time would show as a stutter.
    const time = min(dt, 0.1), steps = max(1, ceil(time * 120 - 0.2))
    if (time > 1e-5) for (let i = 0; i < steps; i++) this.tick(time / steps, input)
    this.pose()
  }
}
