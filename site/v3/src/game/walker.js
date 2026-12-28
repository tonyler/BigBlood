import { BOUND, clamp, ground, keep, pool, shore, slope, snow } from '../world/terrain.js'
import { topAt, wayOut } from '../world/blocks.js'
import { KO, Ragdoll } from './ragdoll.js'
import { Dive, HARD } from './sky.js'

const TICK = 1 / 60, BODY = 0.27, STEP_UP = 0.045
// How much of the way to the wanted speed is made in a tick: setting off, stopping, in the air.
const PUSH = 0.15, BRAKE = 0.2, FLY = 0.03
const EDGE = 192              // beyond the hills there is nothing more to stand on
const TALL = 0.95             // a Huahua, ears down
const STAIR = 0.34            // how high a step it takes in its stride, in houses
// Afloat: how deep the paws hang, how fast it paddles and dives, how long one breath lasts.
export const AFLOAT = 0.6
const FALLS = -12              // falling faster than this it lies on the wind: about six metres down
const PADDLE = 0.027, BREATH = 26
const hypot = (a, b) => Math.sqrt(a * a + b * b)

// Where along a wall segment a point sits: -1 at one end, 1 at the other.
export const along = (x, z, u, v) => clamp((x * u + z * v) / Math.max(0.00001, u * u + v * v), -1, 1)

export class Walker {
  constructor(walls = new Float32Array(0)) {
    this.walls = walls
    this.x = 2.25; this.z = 0
    this.yaw = -0.38; this.pitch = -0.135
    this.foot = ground(this.x, this.z)
    this.rise = 0             // vertical speed
    this.go = [0, 0]          // metres moved per tick, along x and z
    this.momentum = true      // without it every step is at full speed at once, as in the first Sunvale
    this.grounded = true
    this.lift = 0             // height above whatever is underfoot
    this.immersion = 0
    this.crouching = false
    this.low = 0              // eased crouch, for the eye
    this.eye = this.foot + 0.82
    this.spare = 0
    this.climb = null         // the rope being climbed, see rope.js
    this.ride = null          // the seat it sits in, see rides.js
    this.tumble = null        // while it is limp, see ragdoll.js
    this.dive = null          // while it falls from high up, see sky.js
    this.hits = []            // what it ran into meanwhile, for eyes and ears
    this.oofs = 0; this.oof = 0 // how often it hurt so much that it shows, and how, see KO
    this.movers = new Float32Array(0) // walls that move: cars and planes
    this.swimming = false; this.swim = 0   // afloat, and the same eased
    this.under = 0            // how far its head is under water
    this.air = 1              // breath left
    this.sliding = false; this.slide = 0   // down a snowy slope on its belly
    this.sunk = 0             // how deep the paws are in snow
    this.jerk = 0             // what a stair lifted it, taken out of the view again
    // What the player is asking for.
    this.sprint = 0; this.jump = false; this.crouch = false; this.up = false
    // Six recent contacts, newest first: x, z, age, wet.
    this.tracks = new Float32Array(24)
    for (let j = 0; j < 6; j++) this.tracks[j * 4 + 2] = 2
    this.contactClock = 0
    this.snowed = 0; this.support = -100
  }

  // Advances by dt seconds in fixed 60 Hz ticks, so play does not depend on frame rate.
  update(dt, side, forward, turn = 0, nod = 0) {
    this.yaw += turn
    this.pitch = clamp(this.pitch - nod, -1.45, 1.45)
    if (this.tumble) {
      const t = this.tumble
      t.update(dt, this)
      for (const hit of t.hits.splice(0)) {
        this.hits.push(hit)
        // Once a fall: stars from far up, and strong words after leaving a car that would not stop.
        if (hit[0] === 'thud' && !t.told && (hit[1] > HARD || t.swears)) { t.told = true; this.oofs++; this.oof = hit[1] > HARD ? KO.stars : KO.swear }
      }
      this.low *= 0.9; this.slide *= 0.9; this.jerk *= 0.9; this.jump = false; this.lift = 0
      this.eye = this.foot + 0.6
      return
    }
    this.spare += Math.min(dt, 0.1)
    while (this.spare >= TICK && !this.tumble) {
      this.tick(side, forward)
      this.low += ((this.crouching ? 1 : 0) - this.low) * 0.2
      this.swim += ((this.swimming ? 1 : 0) - this.swim) * 0.12
      this.slide += ((this.sliding ? 1 : 0) - this.slide) * 0.15
      this.jerk *= 0.82
      this.spare -= TICK
      if (this.rise < FALLS && this.momentum && !this.grounded && !this.swimming && !this.ride && !this.climb && !this.dive) this.dives([this.go[0] * 60, this.rise, this.go[1] * 60])
    }
    this.eye = this.foot + (this.ride ? 0.82 - (this.ride.car?.cab ? 0.07 : 0.17) * (this.ride.sat ?? 1) : 0.82) - 0.27 * Math.max(this.low * (1 - this.swim), this.slide) - this.jerk
  }

  // From high up it lies on the wind, and goes limp when it lands.
  dives(v, swears = false) {
    if (this.tumble || this.dive) return
    this.climb = null; this.rise = v[1]; this.grounded = false; this.swimming = this.sliding = this.crouching = false; this.immersion = this.under = 0
    this.dive = new Dive(this, v, swears)
  }

  // Off it flies, limp. `swears`: out of a moving car, that is.
  thrown(v, swears = false, turn = null) {
    if (this.tumble) return
    this.climb = this.dive = null; this.rise = v[1]; this.grounded = false; this.swimming = this.sliding = this.crouching = false; this.immersion = this.under = 0
    this.tumble = new Ragdoll(this, v, swears, turn)
  }

  // Legs need a moment to push off and to brake, and in the air there is nothing to push on.
  step(side, forward) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw)
    if (this.sliding) { this.glide(side); return }
    // Crouching creeps at 40% of walking pace and never sprints.
    const pace = this.crouching ? 0.4 : 1 + 0.78 * this.sprint
    const d = 0.042 * pace * (1 - 0.64 * this.immersion) / Math.max(1, hypot(side, forward))
    const { go } = this, afoot = this.grounded || this.immersion > 0.5
    let x = d * (side * c + forward * s), z = d * (side * s - forward * c), push = PUSH, brake = BRAKE
    if (this.swimming) {
      // Water gives way under the paws: slow to start, slow to stop. Under water one goes where one looks.
      const stroke = PADDLE * (1 + 0.75 * this.sprint) / Math.max(1, hypot(side, forward)) / d * (this.under > 0.5 ? Math.max(0.25, Math.cos(this.pitch)) : 1)
      x *= stroke; z *= stroke; push = 0.045; brake = 0.025
    } else if (this.momentum && this.grounded) {
      const [u, w] = slope(this.x, this.z), steep = hypot(u, w), deep = this.snowed, way = hypot(x, z)
      if (way > 0 && this.support < -50) {
        // Uphill takes strength, and deep snow holds every paw.
        const uphill = (u * x + w * z) / way, slow = (1 - 0.5 * clamp(uphill - 0.12, -0.15, 1)) * (1 - 0.46 * deep)
        x *= slow; z *= slow
        // A cliff cannot be walked up at all.
        const wall = clamp((uphill - 1.05) * 3, 0, 1)
        if (wall > 0) { const off = (x * u + z * w) / (steep * steep) * wall; x -= off * u; z -= off * w }
      }
      push *= 1 - 0.5 * deep; brake *= 1 - 0.72 * deep
      if (steep > 1.15 && this.support < -50) { const slip = (Math.min(steep, 2.5) - 1.1) * 0.012 / steep; go[0] -= u * slip; go[1] -= w * slip }
    }
    const grip = !this.momentum ? 1 : afoot ? hypot(x, z) < hypot(go[0], go[1]) ? brake : push : FLY
    go[0] += (x - go[0]) * grip; go[1] += (z - go[1]) * grip
    if (!side && !forward && hypot(go[0], go[1]) < 0.002) go[0] = go[1] = 0
    this.x += go[0]; this.z += go[1]
    this.fence()
  }
  // The valley has an edge. Who came down behind it with the plane may walk back in.
  fence() {
    const [x, z] = keep(this.x, this.z), far = hypot(x - this.x, z - this.z)
    this.stray = this.momentum && (this.stray || far > 3) && far > 0
    if (this.stray) { this.x = clamp(this.x, -EDGE, EDGE); this.z = clamp(this.z, -EDGE, EDGE); return }
    [this.x, this.z] = this.momentum ? [x, z] : [clamp(this.x, -BOUND, BOUND), clamp(this.z, -BOUND, BOUND)]
  }

  // Down the snow on its belly: the slope pulls, the snow hardly brakes, and leaning steers.
  glide(side) {
    const { go } = this, [u, w] = slope(this.x, this.z), g = 9.8 * 0.85 * TICK * TICK / (1 + u * u + w * w)
    if (this.grounded) { go[0] -= u * g; go[1] -= w * g }
    const v = hypot(go[0], go[1]), drag = 0.003 + 0.05 * (1 - Math.min(1, this.snowed * 2)) + v * v * 0.13
    const turn = side * 0.022, c = Math.cos(turn), s = Math.sin(turn), a = go[0] * (1 - drag), b = go[1] * (1 - drag)
    go[0] = a * c - b * s; go[1] = a * s + b * c
    this.x += go[0]; this.z += go[1]
    this.fence()
  }

  // Up or down a rope, hand over hand. Jump lets go; a boulder's top is stepped onto.
  haul(forward) {
    const c = this.climb
    this.go[0] = this.go[1] = 0
    this.rise = 0; this.grounded = false; this.crouching = false; this.immersion = 0
    if (c.mount > 0) {
      c.mount += TICK / 0.4
      this.x += (c.over.x - this.x) * 0.16; this.z += (c.over.z - this.z) * 0.16
      this.foot += (c.ceiling + 0.02 - this.foot) * 0.2
      if (c.mount >= 1) { this.foot = c.ceiling; this.climb = null }
      return
    }
    this.x += (c.x - this.x) * 0.2; this.z += (c.z - this.z) * 0.2
    this.foot += clamp(forward, -1, 1) * 1.05 * TICK
    if (this.foot <= c.floor) { this.foot = c.floor; if (forward < 0) this.climb = null }
    if (this.foot >= c.ceiling) { this.foot = c.ceiling; if (c.over && forward > 0) c.mount = 0.01 }
    if (this.jump) this.climb = null
    this.jump = false
    this.lift = this.foot - c.floor
  }

  // Foot height, vertical speed and immersion for one tick.
  tick(side, forward) {
    if (this.ride) { this.grounded = true; this.crouching = this.swimming = this.sliding = false; this.immersion = this.rise = this.lift = this.sunk = 0; this.jump = false; return }
    if (this.climb) { this.haul(forward); return }
    if (this.dive) { this.jump = false; this.lift = 1; this.dive.tick(this, TICK, side, forward); return }
    const oldX = this.x, oldZ = this.z
    if (this.momentum) {
      this.snowed = this.support > -50 ? 0 : snow(oldX, oldZ)
      const [u, w] = this.snowed > 0.1 ? slope(oldX, oldZ) : [0, 0], fast = hypot(...this.go) * 60
      // It lies down once it is quick enough or the hill steep enough, and gets up when it stands still.
      this.sliding = this.crouch && !this.swimming && (this.sliding ? this.snowed > 0.02 && (fast > 0.5 || hypot(u, w) > 0.12) || !this.grounded : this.grounded && this.snowed > 0.1 && (fast > 2.2 || hypot(u, w) > 0.22))
    }
    this.crouching = this.crouch && !this.swimming && !this.sliding
    this.step(side, forward)
    let support = this.resolve(oldX, oldZ)
    // Guard edges underfoot, but let a jump carry over them.
    if (this.crouching && !this.jump && this.rise <= 0 && (this.grounded || this.lift < 0.3)) {
      this.brink(oldX, oldZ)
      support = this.footing(this.x, this.z)
      if (support <= ground(this.x, this.z)) support = -100
    }
    // What a wall or a brink took away is gone: no speed is saved up against it.
    const { go } = this, went = hypot(this.x - oldX, this.z - oldZ), meant = hypot(go[0], go[1])
    if (went < meant) { go[0] = this.x - oldX; go[1] = this.z - oldZ }
    this.support = support
    if (this.momentum) this.sunk += ((support > -50 ? 0 : 0.16 * snow(this.x, this.z) * (this.sliding ? 0.4 : 1)) - this.sunk) * 0.3
    const floor = Math.max(support, ground(this.x, this.z) - this.sunk), before = this.foot
    const wet = shore(this.x, this.z) < 1.25, level = pool(this.x, this.z), depth = wet ? Math.max(0, level - this.foot) : 0
    if (this.momentum) this.swimming = wet && level - floor > (this.swimming ? 0.62 : 0.7) && depth > (this.swimming ? 0.12 : 0.33)
    this.immersion = Math.min(1, depth * 2)
    if (this.jump && (this.foot <= floor + 0.07 || depth > 0.32)) this.rise = 4.6 - 1.6 * this.immersion
    this.jump = false
    if (this.swimming) this.float(level, depth, forward)
    else {
      this.under = Math.max(0, this.under - TICK * 4); this.air = Math.min(1, this.air + TICK / 3)
      this.rise += (depth * 30 - 12 - this.rise * 6 * this.immersion) * TICK
    }
    this.foot += this.rise * TICK
    if (this.rise > 0) this.bump()
    if (this.foot <= floor || (this.grounded && this.rise <= 0 && this.foot < floor + 0.09)) {
      this.foot = floor
      this.rise = 0
      this.grounded = true
      if (support > -50 && this.momentum) this.jerk += clamp(this.foot - before - 0.06, 0, STAIR)
    } else this.grounded = false
    for (let j = 0; j < 6; j++) this.tracks[j * 4 + 2] += TICK
    if (this.grounded || depth > 0) this.contact()
    this.lift = this.foot - floor
  }

  // Water carries the body. At the top it bobs with the head out; C or a look down goes under.
  float(level, depth, forward) {
    const sunk = depth - AFLOAT, look = forward > 0 ? Math.sin(this.pitch) : 0
    const dive = this.crouch || forward > 0 && this.pitch < -0.5 && this.under < 0.5
    this.under = clamp(this.under + (sunk > 0.24 ? 1 : -1) * TICK * 5, 0, 1)
    this.air = clamp(this.air + (sunk > 0.24 ? -TICK / BREATH : TICK / 3), 0, 1)
    // Out of breath it swims up whatever is asked, until it has caught some again.
    if (this.air === 0) this.gasp = true
    if (this.air > 0.35) this.gasp = false
    if (!this.gasp && (dive || sunk > 0.3 && !this.up)) {
      const wish = (this.crouch ? -1.25 : 0) + look * (1.6 + 1.2 * this.sprint) + 0.12
      this.rise += (wish - this.rise) * 0.07
    } else if (sunk > 0.3) this.rise += (2.1 - this.rise) * 0.07
    else {
      this.bob = (this.bob ?? 0) + TICK
      this.rise += ((sunk + 0.02 * Math.sin(this.bob * 2.1)) * 34 - this.rise * 5.5) * TICK
    }
  }
  // A head under a ceiling.
  bump() {
    for (const b of this.walls.blocks?.near(this.x, this.z) ?? []) {
      if (b[4] < this.foot + TALL * 0.6 || b[4] > this.foot + TALL || !wayOut(b, this.x, this.z, BODY * 0.7)) continue
      this.foot = b[4] - TALL; this.rise = 0
    }
  }

  // A footstep every nine ticks, for sounds, dust and rings on the water.
  contact() {
    const t = this.tracks
    if (++this.contactClock < 9) return
    this.contactClock = 0
    if (Math.abs(this.x - t[0]) < 1e-6 && Math.abs(this.z - t[1]) < 1e-6 && t[3] > 0) return
    t.copyWithin(4, 0, 20)
    t[0] = this.x; t[1] = this.z; t[2] = 0
    t[3] = shore(this.x, this.z) < 1 ? 1 : 0
  }

  // The height that would carry the feet at a spot, without moving the walker.
  footing(px, pz) {
    const w = this.walls
    let floor = ground(px, pz) - this.sunk
    for (let a = 0; a < w.length; a += 7) {
      const x = px - w[a], z = pz - w[a + 1]
      if (Math.abs(x) > 4 || Math.abs(z) > 4) continue
      const t = along(x, z, w[a + 2], w[a + 3]), top = w[a + 5] + t * w[a + 6]
      if (hypot(x - w[a + 2] * t, z - w[a + 3] * t) < Math.abs(w[a + 4]) + BODY && this.foot + STEP_UP >= top) floor = Math.max(floor, top)
    }
    for (const b of w.blocks?.near(px, pz) ?? []) if (wayOut(b, px, pz, BODY)) { const top = topAt(b, px, pz); if (this.foot + STAIR >= top && this.foot + TALL > b[4]) floor = Math.max(floor, top) }
    return floor
  }

  // A crouched walker never steps off a drop over 0.3 m. Turn the step along the edge
  // as far as it takes, or stay put.
  brink(oldX, oldZ) {
    const low = this.foot - 0.3, dx = this.x - oldX, dz = this.z - oldZ
    if (this.footing(this.x, this.z) >= low) return
    for (const turn of [0.52, -0.52, 1.05, -1.05, 1.4, -1.4]) {
      const s = Math.sin(turn), c = Math.cos(turn)
      const x = oldX + (dx * c - dz * s) * c, z = oldZ + (dx * s + dz * c) * c
      if (this.footing(x, z) >= low) { this.x = x; this.z = z; return }
    }
    this.x = oldX; this.z = oldZ
  }

  // At full sprint a tick moves less than 8 cm, well inside a 27 cm body. Push out only
  // along the contact normal, so sliding along a wall keeps its speed.
  resolve(oldX, oldZ) {
    const w = this.walls, still = w.length, all = still + this.movers.length
    let support = -100
    for (let pass = 0; pass < 5; pass++) {
      support = -100
      let moved = false
      for (let b = 0; b < all; b += 7) {
        const w = b < still ? this.walls : this.movers, a = b < still ? b : b - still, x = this.x - w[a], z = this.z - w[a + 1]
        if (Math.abs(x) > 3 || Math.abs(z) > 3) continue
        const t = along(x, z, w[a + 2], w[a + 3]), dx = x - w[a + 2] * t, dz = z - w[a + 3] * t
        const r = w[a + 4] + BODY
        if (dx * dx + dz * dz >= r * r) continue
        const top = w[a + 5] + t * w[a + 6]
        if (this.foot + STEP_UP >= top) { support = Math.max(support, top); continue }
        if (pass === 4) continue
        const d = hypot(dx, dz)
        moved = true
        if (d < 0.00001) continue
        const push = (r + 0.00001 - d) / d
        this.x += dx * push; this.z += dz * push
        this.fence()
      }
      for (const b of w.blocks?.near(this.x, this.z) ?? []) {
        const out = wayOut(b, this.x, this.z, BODY)
        if (!out || this.foot + TALL * (1 - 0.35 * this.low) <= b[4]) continue
        const top = topAt(b, this.x, this.z)
        if (this.foot + STAIR >= top) { if (this.grounded || this.rise <= 0) support = Math.max(support, top); continue }
        if (pass === 4) continue
        moved = true
        this.x += out[0] * (out[2] + 0.00001); this.z += out[1] * (out[2] + 0.00001)
      }
      if (!moved) break
      if (pass === 3) { this.x = oldX; this.z = oldZ }
    }
    return support
  }
}
