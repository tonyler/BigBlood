import { Kart } from './kart.js'
import { hems } from './tennis.js'

// A buggy of the Fetch Cup: a kart without a road. It drives about on a flat pitch, wherever its driver steers it,
// pushes the ball with its nose, and keeps a little gas bottle for a burst, which fills up again by itself.
const { sin, cos, abs, min, max, hypot, exp, tanh } = Math
const TOP = 14, BURST = 20.5, PULL = 15, BACK = 7.5, BRAKE = 26, GRIP = 8, LOOSE = 2.4
export const AROUND = 0.8                                     // how round it is where it runs into things
const KEPT = ['x', 'y', 'z', 'yaw', 'vx', 'vz', 'spin', 'pitch', 'roll', 'wheel', 'wish', 'gas', 'u', 'tank', 'puffs', 'slide', 'stun']
const clamp = (v, lo, hi) => min(hi, max(lo, v))

export class Buggy extends Kart {
  constructor(name, coat) { super(name, coat); this.view = { far: 6.4, high: 2.5 } }
  reset() {
    Object.assign(this, { vx: 0, vy: 0, vz: 0, spin: 0, pitch: 0, roll: 0, calm: 0, wheel: 0, wish: 0, gas: 0, whirl: 0, drift: 0, slip: 0, s: 0, u: 0, up: 0, ground: true, slide: 0, charge: 0, push: 0, dizzy: 0, twirl: 0, stun: 0,
      hop: 0, trick: 0, level: 0, falls: 0, fork: null, rub: 0, warm: 0, held: false, pace: 1, sink: 0, scrape: 0, tank: 1, puffs: false })
    this.at = {}
  }
  // Onto a pitch: its middle, and its lines.
  enter(pitch, mid) { this.pitch0 = pitch; this.mid = mid; this.reset(); return this }
  sit(x, z, yaw) { this.reset(); Object.assign(this, { x: this.mid[0] + x, y: this.mid[1], z: this.mid[2] + z, yaw }); this.pose() }
  keep() { return KEPT.map(k => this[k]) }
  put(list) { KEPT.forEach((k, i) => { this[k] = list[i] }); this.pose() }
  get grassy() { return 0 }
  get lifts() { return 0 }
  rests() { }
  thrown() { return false }
  tick(h, { gas = 0, steer = 0, brake = false, boost = false, aim = null } = {}) {
    if (this.held) gas = 0
    const s = sin(this.yaw), c = cos(this.yaw)
    let u = this.vx * s - this.vz * c, q = this.vx * c + this.vz * s
    // A burst: as long as there is gas, and not again before some is back.
    this.puffs = boost && !this.held && this.tank > (this.puffs ? 0 : 0.18)
    this.tank = clamp(this.tank + (this.puffs ? -h / 1.9 : h / 5.5), 0, 1)
    if (this.puffs) gas = 1
    this.push = this.puffs ? 0.3 : max(0, this.push - h)
    const top = this.puffs ? BURST : TOP
    if (gas > 0) u += (u < 0 ? BRAKE : gas * max(0, 1 - u / top) * PULL * (this.puffs ? 2 : 1.35)) * h
    else if (gas < 0) u -= (u > 0 ? BRAKE : max(0, 1 + u / BACK) * PULL) * h
    if (u > top) u += (top - u) * (1 - exp(-h * 1.6))
    if (!gas) u *= exp(-h * 0.9)
    this.gas += (gas - this.gas) * (1 - exp(-h * 10))
    // The brake key lets its tail swing round, as in every car chase.
    this.slide = brake && abs(u) > 3 ? 1 : 0
    if (brake) u *= exp(-h * 1.1)
    this.steers(h, gas, steer, aim, u)
    const bend = (brake ? 3.7 : 2.75) * tanh(u / 4.5) * (1 - 0.18 * clamp(abs(u) / BURST, 0, 1)), want = this.wish * bend
    this.spin += (want - this.spin) * (1 - exp(-h * 12))
    this.yaw = ((this.yaw + this.spin * h + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
    q *= exp(-h * (brake ? LOOSE : GRIP))
    const a = sin(this.yaw), b = cos(this.yaw)
    this.vx = a * u + b * q; this.vz = -b * u + a * q; this.slip = q; this.u = u
    this.x += this.vx * h; this.z += this.vz * h
    this.hedged()
    this.pitch += (clamp(-(gas > 0 ? 1 - u / top : gas < 0 ? -0.6 : 0) * -0.05, -0.06, 0.06) - this.pitch) * (1 - exp(-h * 9))
    this.roll += (clamp(this.spin * u * 0.0032, -0.11, 0.11) - this.roll) * (1 - exp(-h * 9))
    this.stun = max(0, this.stun - h)
  }
  // Boards and posts: it slides along them.
  hedged() {
    const o = ROUND; o.x = this.x - this.mid[0]; o.z = this.z - this.mid[2]; o.y = 0.4; o.vx = this.vx; o.vz = this.vz; o.vy = 0
    const hard = hems(o, this.pitch0, AROUND, 0.25)
    if (o.vx === this.vx && o.vz === this.vz && !hard) { this.x = this.mid[0] + o.x; this.z = this.mid[2] + o.z; return }
    this.x = this.mid[0] + o.x; this.z = this.mid[2] + o.z; this.vx = o.vx; this.vz = o.vz
    if (hard > 2.5 && this.stun <= 0) { this.stun = 0.3; this.happen('knock', min(1, hard / 12)) }
  }
  // Off another buggy: each one settles only what happens to itself.
  shoved(x, z, vx, vz) {
    const dx = this.x - x, dz = this.z - z, d = hypot(dx, dz) || 1e-6, deep = 2 * AROUND - d
    if (deep <= 0) return false
    const nx = dx / d, nz = dz / d, v = (this.vx - vx) * nx + (this.vz - vz) * nz
    this.x += nx * deep * 0.5; this.z += nz * deep * 0.5
    if (v < 0) { this.vx -= nx * v * 0.75; this.vz -= nz * v * 0.75; if (v < -2.5 && this.stun <= 0) { this.stun = 0.3; this.happen('bump', min(1, -v / 12)) } }
    this.hedged()
    return true
  }
}
const ROUND = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }
