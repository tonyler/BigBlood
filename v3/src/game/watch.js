import { clamp, ground, smooth } from '../world/terrain.js'
import { along } from './walker.js'
import { KO } from './ragdoll.js'
import { topAt, wayOut } from '../world/blocks.js'

// Where the picture is taken from: the walker's own eyes, a few steps behind the Huahua,
// or in front of it while it is being dressed.
const { sin, cos, hypot, min, max, PI } = Math
// Facing this way the sun is on the dog's face.
const SUNNY = 1.12

// How far one can go back from a point before something is in the way.
export function room(walls, x, y, z, dx, dy, dz, far) {
  for (let d = 0.3; d <= far + 0.2; d += 0.1) {
    const px = x + dx * d, py = y + dy * d, pz = z + dz * d
    if (py < ground(px, pz) + 0.16) return max(0.1, d - 0.2)
    for (let a = 0; a < walls.length; a += 7) {
      const u = px - walls[a], v = pz - walls[a + 1]
      if (Math.abs(u) > 3 || Math.abs(v) > 3 || walls[a + 4] < 0) continue
      const t = along(u, v, walls[a + 2], walls[a + 3])
      if (hypot(u - walls[a + 2] * t, v - walls[a + 3] * t) < walls[a + 4] + 0.12 && py < walls[a + 5] + t * walls[a + 6] + 0.1) return max(0.1, d - 0.2)
    }
    for (const b of walls.blocks?.near(px, pz) ?? []) if (py > b[4] - 0.12 && py < topAt(b, px, pz) + 0.12 && wayOut(b, px, pz, 0.12)) return max(0.1, d - 0.2)
  }
  return far
}

export class Watch {
  constructor(walls) {
    this.walls = walls
    this.outside = false      // follow the dog from behind
    this.dressing = false     // stand in front of it
    this.out = 0; this.front = 0
    this.back = 2.2           // how far behind there is room
    this.facing = 0           // which way the dog looks while it is dressed
    this.turn = 0; this.near = 0
    this.bank = 0
    this.wide = 0; this.mid = [0, 0, 0]   // a tumbling dog is followed loosely, and from farther off
    this.x = this.eye = this.z = this.yaw = this.pitch = this.roll = 0
    // How the body shakes the eyes, see jolt().
    this.clock = 0; this.pace = 0; this.steady = 0; this.drift = 0; this.lean = 0
    this.dip = 0; this.dipping = 0; this.fall = 0; this.was = null
  }
  // Pick a side with the sun on the face and nothing in between.
  open(walker) {
    this.dressing = true; this.turn = 0; this.near = 0
    let best = -9
    for (let k = 0; k < 16; k++) {
      const yaw = SUNNY + k * PI / 8, clear = room(this.walls, walker.x, walker.foot + 0.7, walker.z, sin(yaw), 0.06, -cos(yaw), 2.2)
      const score = clear * 1.5 + cos(yaw - SUNNY)
      if (score > best) { best = score; this.facing = yaw }
    }
  }
  // Seen from outside at all, so the dog is drawn instead of its paws.
  get shown() { return this.out > 0.35 || this.front > 0.35 }
  update(walker, dt, eyes) {
    const step = min(dt, 0.1), go = (v, on, time) => clamp(v + (on ? 1 : -1) * step / time, 0, 1)
    // Whoever looks through binoculars sees with their own eyes.
    this.out = go(this.out, this.outside && !eyes, 0.35)
    this.front = go(this.front, this.dressing, 0.45)
    const o = smooth(this.out), f = smooth(this.front), look = (yaw, pitch) => [sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)]
    let x = walker.x, y = walker.eye, z = walker.z, yaw = walker.yaw, pitch = walker.pitch
    // Climbing in, the view goes over from the dog to the ride, and back again climbing out.
    const car = walker.ride?.car, a = car ? walker.ride.sat ?? 1 : 0, to = (p, q) => p + (q - p) * a
    if (car) this.rode = 0.2; else this.rode = max(0, (this.rode ?? 0) - step)
    const adrift = walker.tumble || walker.dive
    // Falling, one looks down on the dog and the ground that comes.
    this.above = go(this.above ?? 0, walker.dive, walker.dive ? 0.7 : 0.45)
    // Under a canopy there is time to look about, and something big to see.
    const hangs = walker.dive?.kind === 2; this.far = go(this.far ?? 0, hangs, 0.9)
    this.wide = adrift && this.rode ? 1 : go(this.wide, adrift, 0.4)
    if (walker.oofs !== this.oofs) { this.quake = walker.oof === KO.splat && !this.calm ? 1 : 0; this.oofs = walker.oofs }
    this.quake = max(0, (this.quake ?? 0) - step / 0.4)
    if (o > 0) {
      // A ride is followed from farther off, right behind.
      const tilt = max(-1.35, clamp(pitch, -1.2, to(0.5, 0.35)) - to(0.06, 0.1) - (0.42 - 0.2 * smooth(this.far)) * smooth(this.above)), [dx, dy, dz] = look(yaw, tilt), top = to(walker.foot + 0.98 - 0.22 * walker.low, car ? car.y + car.view.high : 0), side = to(0.24, 0)
      const mx = to(x, car?.x ?? 0), mz = to(z, car?.z ?? 0), { mid, wide } = this, soon = 1 - Math.exp(-step * 13)
      ;[mx, adrift ? walker.foot + 0.75 + 0.9 * smooth(this.far) : top, mz].forEach((v, i) => mid[i] += (v - mid[i]) * (wide ? soon : 1))
      const at = (v, i) => v + (mid[i] - v) * smooth(wide), ox = at(mx, 0), oy = at(top, 1), oz = at(mz, 2), aside = side * (1 - smooth(wide))
      const cx = ox + aside * cos(yaw), cz = oz + aside * sin(yaw), clear = room(this.walls, ox, oy, oz, -dx, -dy, -dz, to(2.3 + 1.9 * smooth(wide) + 2.6 * smooth(this.far), car?.view.far ?? 0))
      this.back += (clear - this.back) * (clear < this.back ? 0.6 : min(1, step * 4))
      x += (cx - dx * this.back - x) * o; z += (cz - dz * this.back - z) * o; y += (oy - dy * this.back + 0.10 * this.quake * this.quake * sin(this.quake * 23) - y) * o
      pitch += (tilt - pitch) * o
    }
    if (f > 0) {
      const face = this.facing + PI + this.turn, [dx, dy, dz] = look(face, -0.07 + 0.03 * this.near), far = 2.15 - 0.95 * this.near, high = walker.foot + 0.60 + 0.24 * this.near, side = (0.17 * far + 0.02) * clamp(this.aspect ?? 1.8, 1, 2.2)
      const clear = room(this.walls, walker.x, high, walker.z, -dx, -dy, -dz, far)
      let turn = (face - yaw) % (2 * PI)
      if (turn > PI) turn -= 2 * PI; else if (turn < -PI) turn += 2 * PI
      x += (walker.x - dx * clear + side * cos(face) - x) * f; y += (high - dy * clear - y) * f; z += (walker.z - dz * clear + side * sin(face) - z) * f
      yaw += turn * f; pitch += (-0.07 - pitch) * f
    }
    // The dog turns to its place in front of the mirror, so to say.
    let swivel = (this.facing - walker.yaw) % (2 * PI)
    if (swivel > PI) swivel -= 2 * PI; else if (swivel < -PI) swivel += 2 * PI
    this.swivel = swivel * f
    // In a ride the view leans along with it; from outside only a little.
    this.bank = car ? (-car.roll * cos(yaw - car.yaw) + car.pitch * sin(yaw - car.yaw) * 0.8) * (0.9 - 0.65 * o) * (1 - f) * a : 0
    Object.assign(this, { x, z, yaw, pitch, eye: max(y, ground(x, z) + 0.12) })
  }
  // Eyes sit on a body: they dip with every footfall, sway over the standing leg, lean into
  // turns, and sink when it lands. Seen from outside nothing shakes, and hardly anything
  // does through binoculars; `calm` is for players who asked their device for less motion.
  jolt(walker, paws, dt, calm = false) {
    this.calm = calm
    const h = clamp(dt, 0.0001, 0.1), ease = k => 1 - Math.exp(-h * k), { go, yaw, rise, climb } = walker
    const s = sin(yaw), c = cos(yaw), ahead = (go[0] * s - go[1] * c) * 60, side = (go[0] * c + go[1] * s) * 60
    const was = this.was ?? { yaw, x: walker.x, z: walker.z }
    let turn = (yaw - was.yaw) % (2 * PI)
    if (turn > PI) turn -= 2 * PI; else if (turn < -PI) turn += 2 * PI
    this.was = { yaw, x: walker.x, z: walker.z }
    if (hypot(walker.x - was.x, walker.z - was.z) > 1) { this.dip = this.dipping = this.fall = 0 }
    this.clock += h
    const pace = hypot(ahead, side), afoot = walker.grounded && !climb
    this.pace += ((afoot ? pace : 0) - this.pace) * ease(afoot ? 12 : 7)
    this.steady += (ahead - this.steady) * ease(5)
    this.lean += (clamp(side * 0.0055 + turn / h * ahead * 0.0022, -0.04, 0.04) - this.lean) * ease(7)

    // A landing presses the knees down, the harder the faster it fell; they push back up.
    if (!walker.grounded && !climb) this.fall = max(this.fall, -rise)
    else {
      if (this.fall > 1) this.dipping -= min(this.fall, 9) * 0.42 * (1 - 0.8 * walker.immersion)
      this.fall = 0
    }
    for (let left = h; left > 1e-7; left -= 0.008) {
      const t = min(left, 0.008)
      this.dipping += t * (-this.dip * 230 - this.dipping * 24)
      this.dip += t * this.dipping
    }

    const run = smooth(paws.run), low = smooth(paws.sly), walk = smooth(this.pace / 2.2), some = (a, b, sly) => (a + (b - a) * run) * (1 - low) + sly * low
    // Lowest just after a foot comes down, highest between two steps.
    const step = paws.stride * PI - 0.5, up = cos(2 * step), over = sin(step), idle = 1 - 0.7 * walk, t = this.clock
    const y = some(0.013, 0.027, 0.008) * walk * up + 0.0022 * idle * sin(t * 1.7) + clamp(this.dip, -0.2, 0.06)
    const x = some(0.011, 0.017, 0.012) * walk * over + 0.0016 * idle * sin(t * 0.8)
    const roll = -some(0.0045, 0.0115, 0.006) * walk * over - this.lean + 0.0008 * idle * sin(t * 0.7)
    // The nose follows a footfall down a little later, dips when pushing off and lifts when braking.
    const nod = some(0.0028, 0.0085, 0.002) * walk * cos(2 * step - 0.7) + 0.0012 * idle * sin(t * 1.3) - clamp((ahead - this.steady) * 0.013, -0.03, 0.03) + clamp(this.dip, -0.15, 0.05) * 0.55
    const look = some(0.0025, 0.0065, 0.003) * walk * sin(step - 0.4)

    const own = (1 - smooth(this.out)) * (1 - smooth(this.front)) * (calm ? 0 : 1) / (paws.zoom * paws.zoom)
    this.x += x * c * own; this.z += x * s * own
    this.eye = max(this.eye + y * own, ground(this.x, this.z) + 0.12)
    this.pitch += nod * own; this.yaw += look * own; this.roll = roll * own + (calm ? 0.3 : 1) * this.bank
  }
}
