import { BOUND, clamp, ground, pool, shore } from '../world/terrain.js'

const TICK = 1 / 60, BODY = 0.27, STEP_UP = 0.045
// How much of the way to the wanted speed is made in a tick: setting off, stopping, in the air.
const PUSH = 0.15, BRAKE = 0.2, FLY = 0.03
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
    // What the player is asking for.
    this.sprint = 0; this.jump = false; this.crouch = false
    // Six recent contacts, newest first: x, z, age, wet.
    this.tracks = new Float32Array(24)
    for (let j = 0; j < 6; j++) this.tracks[j * 4 + 2] = 2
    this.contactClock = 0
  }

  // Advances by dt seconds in fixed 60 Hz ticks, so play does not depend on frame rate.
  update(dt, side, forward, turn = 0, nod = 0) {
    this.yaw += turn
    this.pitch = clamp(this.pitch - nod, -1.45, 1.45)
    this.spare += Math.min(dt, 0.1)
    while (this.spare >= TICK) {
      this.tick(side, forward)
      this.low += ((this.crouching ? 1 : 0) - this.low) * 0.2
      this.spare -= TICK
    }
    this.eye = this.foot + 0.82 - 0.27 * this.low
  }

  // Legs need a moment to push off and to brake, and in the air there is nothing to push on.
  step(side, forward) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw)
    // Crouching creeps at 40% of walking pace and never sprints.
    const pace = this.crouching ? 0.4 : 1 + 0.78 * this.sprint
    const d = 0.042 * pace * (1 - 0.64 * this.immersion) / Math.max(1, hypot(side, forward))
    const { go } = this, x = d * (side * c + forward * s), z = d * (side * s - forward * c), afoot = this.grounded || this.immersion > 0.5
    const grip = !this.momentum ? 1 : afoot ? hypot(x, z) < hypot(go[0], go[1]) ? BRAKE : PUSH : FLY
    go[0] += (x - go[0]) * grip; go[1] += (z - go[1]) * grip
    if (!side && !forward && hypot(go[0], go[1]) < 0.002) go[0] = go[1] = 0
    this.x = clamp(this.x + go[0], -BOUND, BOUND)
    this.z = clamp(this.z + go[1], -BOUND, BOUND)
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
    if (this.climb) { this.haul(forward); return }
    const oldX = this.x, oldZ = this.z
    this.crouching = this.crouch
    this.step(side, forward)
    let support = this.resolve(oldX, oldZ)
    // Guard edges underfoot, but let a jump carry over them.
    if (this.crouching && !this.jump && this.rise <= 0 && (this.grounded || this.lift < 0.3)) {
      this.brink(oldX, oldZ)
      support = this.footing(this.x, this.z)
    }
    // What a wall or a brink took away is gone: no speed is saved up against it.
    const { go } = this, went = hypot(this.x - oldX, this.z - oldZ), meant = hypot(go[0], go[1])
    if (went < meant) { go[0] = this.x - oldX; go[1] = this.z - oldZ }
    const floor = Math.max(support, ground(this.x, this.z))
    const depth = shore(this.x, this.z) < 1.25 ? Math.max(0, pool(this.x) - this.foot) : 0
    this.immersion = Math.min(1, depth * 2)
    if (this.jump && (this.foot <= floor + 0.07 || depth > 0.32)) this.rise = 4.6 - 1.6 * this.immersion
    this.jump = false
    this.rise += (depth * 30 - 12 - this.rise * 6 * this.immersion) * TICK
    this.foot += this.rise * TICK
    if (this.foot <= floor || (this.grounded && this.rise <= 0 && this.foot < floor + 0.09)) {
      this.foot = floor
      this.rise = 0
      this.grounded = true
    } else this.grounded = false
    for (let j = 0; j < 6; j++) this.tracks[j * 4 + 2] += TICK
    if (this.grounded || depth > 0) this.contact()
    this.lift = this.foot - floor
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
    let floor = ground(px, pz)
    for (let a = 0; a < w.length; a += 7) {
      const x = px - w[a], z = pz - w[a + 1]
      if (Math.abs(x) > 4 || Math.abs(z) > 4) continue
      const t = along(x, z, w[a + 2], w[a + 3]), top = w[a + 5] + t * w[a + 6]
      if (hypot(x - w[a + 2] * t, z - w[a + 3] * t) < Math.abs(w[a + 4]) + BODY && this.foot + STEP_UP >= top) floor = Math.max(floor, top)
    }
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
    const w = this.walls
    let support = -100
    for (let pass = 0; pass < 5; pass++) {
      support = -100
      let moved = false
      for (let a = 0; a < w.length; a += 7) {
        const x = this.x - w[a], z = this.z - w[a + 1]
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
        this.x = clamp(this.x + dx * push, -BOUND, BOUND)
        this.z = clamp(this.z + dz * push, -BOUND, BOUND)
      }
      if (!moved) break
      if (pass === 3) { this.x = oldX; this.z = oldZ }
    }
    return support
  }
}
