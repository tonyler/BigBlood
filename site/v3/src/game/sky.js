import { Quaternion, Vector3 } from '../../vendor/three.core.js'
import { clamp, ground, pool, shore } from '../world/terrain.js'
import { gale, wind } from '../world/mountain.js'
import { base, KO } from './ragdoll.js'

// High up in the air: out of a plane, or off something tall. The Huahua lies on the wind and
// steers; only the ground makes it limp. How it comes down is one row of WAYS. A jump while it
// falls with a parachute on its back is `walker.dive.open('chute')`; graphics/chute.js draws it.
const { sin, cos, min, max, hypot, abs, PI, exp } = Math
export const WAYS = {
  // sink: metres a second down; with W, and with S. ahead: how fast it goes where it looks, by
  // itself, with W, with S; side: with A and D. hold: how soon the air has its way. lie: how far
  // the body leans over, and how much further with W. limp: it lands like a sack.
  free: { kind: 1, sink: [23, 31, 18], ahead: [2, 11, -3], side: 6, hold: 0.55, brake: 30, lie: [1.42, 0.42], limp: true },
  chute: { kind: 2, sink: [3.4, 5.2, 2.2], ahead: [5, 8, 2.5], side: 3, hold: 1.3, brake: 34, lie: [0.06, 0.16], limp: false }
}
export const HARD = 10.5         // into the ground, metres a second: about five metres down
const G = 12, PARTS = 4, NONE = new Float32Array(0), AIR = [0, 0, 0]
const UP = new Vector3(0, 1, 0), LEFT = new Vector3(1, 0, 0), AHEAD = new Vector3(0, 0, 1), q = new Quaternion()

// A paw that holds its strap: from the dog's feet, and from the point its canopy hangs from.
export const PAW = [0.298, 0.813, 0.132], GRIP = [0.298, 0.213, 0.172], BEFORE = 0.4
const level = new Quaternion(), part = new Vector3()

export class Dive {
  // `v`: how it leaves, metres a second; `swears` when that was its own idea.
  constructor(walker, v, swears = false) {
    this.v = [...v]; this.swears = swears; this.way = WAYS.free
    this.age = 0; this.tip = this.bank = 0
    this.opened = 0             // seconds since the canopy came out
    this.turn = new Quaternion(); this.at = [walker.x, walker.foot, walker.z]
    this.lies(walker)
  }
  open(name, walker) {
    this.way = WAYS[name]; this.opened = 0; this.age = max(this.age, 0.4)
    walker?.hits.push(['open', 1])
  }
  get kind() { return this.way.kind }

  // One tick of the walker, in small parts: it falls faster than walls are thick.
  tick(walker, h, side, forward) {
    const { v, way } = this, s = sin(walker.yaw), c = cos(walker.yaw), pick = ([still, fore, back]) => still + (forward > 0 ? (fore - still) * forward : (still - back) * forward)
    this.age += h; this.opened += h
    // The air takes hold little by little.
    const ahead = pick(way.ahead), aside = side * way.side, blows = gale(walker.x, walker.foot, walker.z), k = 1 - exp(-h * max(way.hold, 1.8 * blows) * min(1, this.age + blows)), air = wind(walker.x, walker.foot, walker.z, walker.now, AIR)
    v[0] += (s * ahead + c * aside + air[0] - v[0]) * k; v[2] += (-c * ahead + s * aside + air[2] - v[2]) * k
    v[1] += clamp((air[1] - pick(way.sink) - v[1]) * 2.5, -G, way.brake) * h
    const soon = 1 - exp(-h * 4.5)
    this.tip += (way.lie[0] + way.lie[1] * forward - this.tip) * soon
    this.bank += (side * 0.5 - this.bank) * soon
    const movers = walker.movers
    if (this.age < 0.5) walker.movers = NONE     // clear of what it just left
    for (let n = 0; n < PARTS && walker.dive === this; n++) this.part(walker, h / PARTS)
    walker.movers = movers
    if (walker.dive === this) this.lies(walker)
  }
  part(walker, h) {
    const { v, way } = this, x = walker.x, z = walker.z
    walker.x += v[0] * h; walker.z += v[2] * h; walker.fence()
    walker.rise = v[1]
    const support = walker.resolve(x, z), wall = hypot(walker.x - x - v[0] * h, walker.z - z - v[2] * h) / h
    walker.foot += v[1] * h
    const level = pool(walker.x, walker.z, walker.foot + 0.5), floor = max(support, ground(walker.x, walker.z, walker.foot))
    if (shore(walker.x, walker.z, walker.foot) < 1.2 && level - ground(walker.x, walker.z, walker.foot) > 0.5 && walker.foot < level - 0.05) {
      // Into the water, and it swims.
      const into = abs(v[1])
      this.ends(walker); walker.rise = max(-4, v[1] * 0.4); walker.go[0] = v[0] * 0.2 / 60; walker.go[1] = v[2] * 0.2 / 60
      walker.hits.push(['splash', min(1, into / 9)])
    } else if (wall > (way.limp ? 7 : 12) && wall > hypot(v[0], v[2]) * 0.5) this.lands(walker, wall, [(walker.x - x) / h * 0.4, max(v[1], -8), (walker.z - z) / h * 0.4])
    else if (walker.foot <= floor) {
      walker.foot = floor; walker.support = support
      this.lands(walker, -v[1], null)
    }
  }
  lands(walker, into, off) {
    const { v, way, swears } = this, fast = hypot(v[0], v[2])
    if (!way.limp && into < HARD && !off) {
      // Under a canopy it comes down on its feet and runs it out.
      this.ends(walker); walker.grounded = true; walker.rise = 0; walker.go[0] = v[0] / 60; walker.go[1] = v[2] / 60; walker.hits.push(['fold', min(1, into / 5)])
      return
    }
    this.lies(walker)
    this.ends(walker)
    // It does not bounce as high as it fell: a splat, and one hop.
    walker.thrown(off ?? [v[0] * 0.5, -min(into, 8), v[2] * 0.5], swears, this.turn)
    walker.hits.push(['thud', into])
    if (into > HARD || swears || fast > 6) { walker.tumble.told = true; walker.oofs++; walker.oof = into > HARD ? KO.splat : KO.swear }
  }
  ends(walker) { walker.dive = null; walker.lift = 0; walker.spare = 0 }
  // How the body lies, and where its feet would be if it stood that way.
  lies(walker) {
    const swing = this.kind === 2 ? 0.05 * sin(this.opened * 1.7) + 0.35 * exp(-this.opened * 1.6) * sin(this.opened * 5) : 0
    this.turn.setFromAxisAngle(UP, PI - walker.yaw).multiply(q.setFromAxisAngle(AHEAD, this.bank + swing)).multiply(q.setFromAxisAngle(LEFT, this.tip))
    this.at = base(walker.x, walker.foot + 0.14, walker.z, this.turn)
  }
}
// Where its canopy hangs: the straps run through both paws. The cloth is steadier than the dog
// that swings below it. `before` moves it ahead, where its own eyes can see the straps.
export function hangs(dive, at, turn, before = 0) {
  turn.copy(dive.turn); turn.slerp(level.set(0, turn.y, 0, turn.w).normalize(), 0.55)
  at.set(0, PAW[1], PAW[2] + before).applyQuaternion(dive.turn).sub(part.set(0, GRIP[1], GRIP[2]).applyQuaternion(turn))
  at.x += dive.at[0]; at.y += dive.at[1]; at.z += dive.at[2]
}
// What such a body does: 1 on the wind with all fours out, 2 hanging with its paws up at the straps.
export const airily = d => ({ sky: d.kind, aloft: true, rise: d.kind === 1 ? -3 : -0.5, high: 0, nod: d.kind === 1 ? -0.95 : 0.1, spot: true, hear: [0, 0], goal: [0, 0, 0] })
