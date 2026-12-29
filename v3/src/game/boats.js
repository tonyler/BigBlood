import { clamp, ground, keep, pool, shore, slope, smooth } from '../world/terrain.js'
import { G, Ride } from './ride.js'

// Boats: a hull that lies on the water, lifts its nose when it runs, slides wide in turns and
// jumps off every edge. On a beach it slides to a stop, and can be pushed off again.
// All of that is one `Boat`; a new one is a new set of numbers. Its keel is at y = 0.
const { sin, cos, tanh, abs, min, max, hypot, atan2, exp } = Math
const EVEN = 0.14                       // it lies a little deeper than its level, that carries its weight
const STEEP = 0.95                       // a bank this steep is a wall
export const wet = (x, z, y) => shore(x, z, y) < 1.25

export class Boat extends Ride {
  constructor(kind, name, walls, home, seats, make) {
    super(kind, name, walls, home, seats)
    this.make = make; this.family = 'boat'; this.word = 'Ride'
    this.half = make.half; this.long = make.long
    // Nobody can fetch it on foot, so it waits longer; and it is never taken from under somebody's nose.
    this.waits = 300; this.sight = 200
    this.reset()
  }
  reset() {
    Object.assign(this, { wheel: 0, wish: 0, gas: 0, whirl: 0, air: 0, aground: 0, last: null, drift: 0, clock: 0, fast: 0, rests: 0, thud: 0 })
    super.reset()
    if (!this.make) return
    const [x, z] = this.home
    if (wet(x, z)) this.y = max(ground(x, z), pool(x, z) - this.make.draft)
    this.pose()
  }
  // Where a part of its keel would come to rest: on the water, or on what is higher.
  level(a, b, lift) {
    const c = cos(this.yaw), s = sin(this.yaw), x = this.x + a * c - b * s, z = this.z + a * s + b * c
    const land = this.carries(x, z, this.y + max(0, -sin(this.pitch) * b), 0.45), water = wet(x, z, this.y) ? pool(x, z, this.y) - this.make.draft + lift + this.chop(x, z) : -99
    return [max(land, water), water >= land, land, x, z]
  }
  // Small waves: hardly there at rest, a rattle at speed.
  chop(x, z) { return (0.012 + 0.045 * this.fast) * (sin(x * 0.55 + z * 0.31 + this.clock * 1.3) + 0.6 * sin(z * 0.83 - x * 0.21 - this.clock * 1.7)) }
  tick(h, { gas = 0, steer = 0, brake = 0, aim = null } = {}) {
    const k = this.make, s = sin(this.yaw), c = cos(this.yaw)
    this.clock = (this.clock + h) % 1000
    let f = this.vx * s - this.vz * c, side = this.vx * c + this.vz * s
    this.gas = gas
    this.rev(h)
    if (gas || steer && this.mine || abs(f) + abs(side) + abs(this.vy) + abs(this.spin) > 0.05 || this.air || abs(this.y - this.rests) > 0.1) this.calm = 0
    else if ((this.calm += h) > 1.5) { this.steers(h, 0, steer, aim, 0); return }
    this.fast = smooth((abs(f) - 2) / 9)
    this.look(this.x, this.z)
    this.pose()
    const e = k.long * 0.72, lift = k.lift * this.fast + EVEN
    const bow = this.level(0, -e, lift), stern = this.level(0, e, lift), mid = this.level(0, 0, lift), left = this.level(-k.half * 0.8, 0, lift), right = this.level(k.half * 0.8, 0, lift)
    const rest = max(mid[0], (bow[0] + stern[0]) / 2), up = this.last === null ? 0 : clamp((rest - this.last) / h, -2.5, 9), deep = rest - this.y
    this.last = rest; this.rests = rest - EVEN
    const fell = this.vy

    // Up and down: the water pushes, never pulls. Over an edge it flies.
    const touches = deep > 0, was = this.air
    this.vy += (touches ? max(-G, 70 * deep - 11 * (this.vy - up) - G) : -G) * h
    this.y += this.vy * h
    this.air = touches ? 0 : deep > -0.12 && !was ? 0 : was + h
    if (was > 0.12 && touches && fell < -2.2) {
      const at = [this.x, mid[1] ? pool(this.x, this.z, this.y) : this.y, this.z]
      this.happen(mid[1] ? 'splash' : 'land', min(1.2, -fell / 8), at)
      if (mid[1]) this.vy *= 0.35; else this.vy = max(this.vy, -1)
    }
    if (deep > 0.6) { this.y += (deep - 0.6) * min(1, h * 20); this.vy = max(0, this.vy) }

    this.steers(h, gas, steer, aim, f)
    const flies = this.air > 0, driven = stern[1] && !flies, land = !mid[1] && !flies
    this.aground = land || !stern[1] && !flies ? 1 : 0
    let turn = 0
    if (flies) turn = this.wheel * 0.5
    else if (driven) {
      if (brake) f -= tanh(f) * k.stop * h
      else if (gas > 0) f += k.pull * gas * (f < 0 ? 1.6 : max(0, 1 - (f / k.top) ** 2)) * h
      else if (gas < 0) f += gas * (f > 0.5 ? k.stop : 4 * max(0, 1 + f / 5)) * h
      if (!gas || brake) f -= (0.32 * f + 0.25 * tanh(f * 3)) * h
      // It turns by its jet or its propeller: hard on the gas, and even on the spot.
      const goes = f < -0.4 ? -smooth(-f / 3) : max(smooth(f / 6), gas > 0 ? 0.42 : 0)
      turn = this.wheel / k.steer * k.turn * goes
    }
    if (land || !flies && !driven) {
      // On the sand: heavy, but whoever gives gas can push it, downhill or on the flat.
      const [u, w] = slope(this.x, this.z, this.y), hill = u * s - w * c, way = gas > 0 ? 1 : -1, rub = (land ? 11 : 5) * h
      f -= G * hill * h * 0.6; side -= G * (u * c + w * s) * h * 0.4
      const v = hypot(f, side), keeps = v > rub ? 1 - rub / v : 0
      f *= keeps; side *= keeps
      if (gas && !brake && way * hill < 0.03 && way * f < 2) f += way * min(14 * h, 2 - way * f)
      turn = gas ? this.wheel / k.steer * 0.8 * way : 0
    }
    if (!flies) {
      // It slides sideways for a while, and some of that becomes speed ahead.
      const lost = side * (1 - exp(-h * (land ? 6 : k.slide)))
      side -= lost
      if (abs(f) > 3 && driven) f += Math.sign(f) * abs(lost) * 0.45 * max(0, 1 - abs(f) / k.top)
      this.spin += (turn - this.spin) * (1 - exp(-h * (land ? 8 : 4.5)))
    } else this.spin += (turn - this.spin) * (1 - exp(-h * 1.2))
    this.vx = f * s + side * c; this.vz = -f * c + side * s
    this.drift = abs(side)
    this.yaw += this.spin * h

    // Its nose follows the water, a slope or the way it falls; it leans into its turns.
    const planes = driven ? 0.075 * this.fast + 0.035 * gas * (1 - this.fast) : 0
    // A nose that sticks out over an edge does not drop at once.
    const nose = max(bow[0], this.y + EVEN + sin(this.pitch) * e - 0.06)
    const nod = flies ? clamp(atan2(this.vy, max(6, abs(f))) * 0.5, -0.35, 0.4) : clamp(atan2(nose - stern[0], 2 * e), -0.8, 0.8) + planes
    const lean = flies ? this.roll * 0.9 : clamp(atan2(left[0] - right[0], 1.6 * k.half), -0.6, 0.6) + (land ? 0 : clamp(this.spin * k.lean * smooth(abs(f) / 7), -0.5, 0.5))
    const quick = 1 - exp(-h * (flies ? 1.8 : 9))
    this.pitch += (nod - this.pitch) * quick; this.roll += (lean - this.roll) * (1 - exp(-h * (flies ? 1 : 6)))

    // Banks too steep to slide up, and everything that stands about.
    let hard = 0, at = null
    const meets = (nx, nz, out, px, pz) => {
      this.x += nx * out; this.z += nz * out
      const into = -(this.vx * nx + this.vz * nz)
      if (into <= 0) return
      const j = into * (into > 1.5 ? 1.35 : 1)
      this.vx += nx * j; this.vz += nz * j
      this.spin += clamp(((px - this.x) * nz - (pz - this.z) * nx) * j * 0.18, -1.5, 1.5)
      if (into > hard) { hard = into; at = [px, this.y + 0.35, pz] }
    }
    for (const [, , land, x, z] of [bow, stern]) if (land - this.y > 0.3) {
      const [u, w] = slope(x, z, this.y), g = hypot(u, w)
      if (g > STEEP || land - this.y > 0.8 * e + 0.2) meets(-u / (g || 1), -w / (g || 1), min(0.05, abs(this.speed) * h + 0.004), x, z)
    }
    for (const b of [-e, 0, e]) {
      const [px, py, pz] = this.spot(0, 0.3, b)
      for (const [nx, nz, out] of this.hits(px, pz, k.half * 0.92, py + 0.32, py + 0.75)) meets(nx, nz, (out + 1e-4) * 0.6, px - nx * k.half, pz - nz * k.half)
    }
    const [x, z] = keep(this.x, this.z, 3), far = hypot(x - this.x, z - this.z)
    if (far) meets((x - this.x) / far, (z - this.z) / far, far, this.x, this.z)
    this.thud = max(0, (this.thud ?? 0) - h)
    if (hard > 1.8 && !this.thud) { this.happen('crash', min(1.4, hard / 10), at); this.thud = 0.3 }

    // Pulled up on the sand it stays where it is.
    if (this.aground && !gas && hypot(this.vx, this.vz) < 0.25 && !flies) this.vx = this.vz = this.spin = 0
    this.x += this.vx * h; this.z += this.vz * h
  }
  // How fast its engine turns, 0..1: it runs as long as somebody sits at it, and howls in the air.
  rev(h) {
    const want = this.who[0] === null ? 0 : 0.16 + 0.5 * abs(this.gas) + 0.34 * min(1, abs(this.speed) / this.make.top) + (this.air > 0.1 && this.gas ? 0.35 : 0)
    this.whirl += (want - this.whirl) * (1 - exp(-h * (want > this.whirl ? 5 : 3)))
  }
  // Handlebars turn about a post that stands almost upright; a boat has a wheel like a car.
  grip(s) {
    const { bars } = this.make
    if (!bars) return super.grip(s)
    const a = this.wheel * bars.turns, [y, z, r] = bars.at
    return [s * r * cos(a), y, z + s * r * sin(a)]
  }
  ghost(dt) {
    this.pose(); this.vy = 0
    this.clock += dt; this.fast = smooth((abs(this.speed) - 2) / 9)
    this.drift = abs(this.vx * cos(this.yaw) + this.vz * sin(this.yaw))
    this.spin = 0
  }
  pack() { return [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.wheel, this.whirl, this.gas, min(9, this.air), this.aground] }
  unpack(a) { [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.wheel, this.whirl, this.gas, this.air, this.aground] = a; this.last = null }
}

// Two sit astride, one behind the other, and hold on.
const JET = { half: 0.46, long: 1.2, draft: 0.2, lift: 0.1, top: 23, pull: 9.5, stop: 9, steer: 0.6, turn: 2.3, slide: 1.5, lean: 0.24, bars: { at: [0.98, -0.17, 0.2], turns: 0.4 } }
export class Jet extends Boat {
  constructor(walls, home, name = 'Jet ski', coat = 'e8574a') {
    super('jet', name, walls, home, [[0, 0.58, 0.1], [0, 0.6, 0.56]], JET)
    this.roof = 0.6; this.tall = 1; this.coat = coat; this.astride = true
    this.entries = [[-0.75, 0.2], [0.75, 0.2], [0, 1.5]]
    this.sill = [0.32, 0.62]
    this.view = { far: 5, high: 1.6 }
  }
}
// Four seats, a wheel, and an engine that hangs over the stern.
const LAUNCH = { half: 0.95, long: 2.5, draft: 0.32, lift: 0.18, top: 18, pull: 5.8, stop: 6, steer: 0.62, turn: 1.5, slide: 2.2, lean: 0.16 }
export class Launch extends Boat {
  constructor(walls, home, name = 'Motorboat', coat = '2fa3a0') {
    super('boat', name, walls, home, [[-0.4, 0.72, -0.1], [0.4, 0.72, -0.1], [-0.4, 0.72, 0.95], [0.4, 0.72, 0.95]], LAUNCH)
    this.word = 'Drive'; this.roof = 1; this.tall = 1.5; this.coat = coat
    this.entries = [[-1.25, 0], [1.25, 0], [-1.25, 1.1], [1.25, 1.1], [0, 2.9]]
    this.sill = [0.84, 1.1]
    this.view = { far: 6.4, high: 2.1 }
  }
}
