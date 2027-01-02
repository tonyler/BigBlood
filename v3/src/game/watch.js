import { clamp, ground, smooth } from '../world/terrain.js'
import { along } from './walker.js'
import { KO } from './ragdoll.js'
import { topAt, wayOut } from '../world/blocks.js'
import { below, roof } from '../world/under.js'

// Where the picture is taken from: the walker's own eyes, a few steps behind the Huahua,
// or in front of it while it is being dressed.
const { sin, cos, abs, hypot, min, max, PI } = Math
// Facing this way the sun is on the dog's face.
const SUNNY = 1.12

// How far the picture can be moved from a point before it comes near something solid. It keeps
// `pad` away, so walls never cut into the picture; 0 where not even the start has that much room.
const PAD = 0.14
function free(walls, x, y, z, dx, dy, dz, far, pad = PAD) {
  const round = []
  if (!below(x, z, y)) for (let a = 0; a < walls.length; a += 7) if (walls[a + 4] > 0 && abs(x - walls[a]) < 3 + far + abs(walls[a + 2]) && abs(z - walls[a + 1]) < 3 + far + abs(walls[a + 3])) round.push(a)
  const open = d => {
    const px = x + dx * d, py = y + dy * d, pz = z + dz * d
    if (py < ground(px, pz, y) + pad || py > roof(px, pz, y) - pad) return false
    for (const a of round) {
      const u = px - walls[a], v = pz - walls[a + 1], t = along(u, v, walls[a + 2], walls[a + 3])
      if (hypot(u - walls[a + 2] * t, v - walls[a + 3] * t) < walls[a + 4] + pad && py < walls[a + 5] + t * walls[a + 6] + pad) return false
    }
    for (const b of walls.blocks?.near(px, pz) ?? []) if (py > b[4] - pad && py < topAt(b, px, pz) + pad && wayOut(b, px, pz, pad)) return false
    return true
  }
  let was = 0
  if (!open(0)) return 0
  for (let d = min(0.08, far); ; d = min(far, d + 0.08)) {
    if (!open(d)) { for (let k = 0; k < 4; k++) { const mid = (was + d) / 2; if (open(mid)) was = mid; else d = mid } return was }
    was = d
    if (d >= far) return far
  }
}
// The same for lines of sight, never quite nothing.
export const room = (walls, x, y, z, dx, dy, dz, far) => max(0.1, free(walls, x + dx * 0.3, y + dy * 0.3, z + dz * 0.3, dx, dy, dz, max(0, far - 0.3)) + (far > 0.3 ? 0.3 : 0))

export class Watch {
  constructor(walls) {
    this.walls = walls
    this.outside = false      // follow the dog from behind
    this.dressing = false     // stand in front of it
    this.small = false        // it hides as a thing
    this.out = 0; this.front = 0
    this.back = 2.2           // how far behind there is room
    this.tight = 0            // 1 where there is none
    this.facing = 0           // which way the dog looks while it is dressed
    this.turn = 0; this.near = 0; this.aim = 0.6; this.goal = null; this.share = 0.47
    this.bank = 0
    this.wide = 0; this.mid = [0, 0, 0]   // a tumbling dog is followed loosely, and from farther off
    this.x = this.eye = this.z = this.yaw = this.pitch = this.roll = 0
    // How the body shakes the eyes, see jolt().
    this.clock = 0; this.pace = 0; this.steady = 0; this.drift = 0; this.lean = 0
    this.dip = 0; this.dipping = 0; this.fall = 0; this.was = null
  }
  // The eye before a dog that looks towards `facing`, `far` from it, `high` over the floor and moved aside, so the dog stands
  // beside the shop's screen and not behind it. Curtains hang before walls and nobody bumps into them: so it keeps AIR from
  // all that is solid. Last comes how good the place is: how much room there is, back and aside, and that nothing is in between.
  before(walker, facing, far, high, pitch = -0.07) {
    const AIR = 0.38, face = facing + PI, d = [-sin(face) * cos(pitch), -sin(pitch), cos(face) * cos(pitch)], from = [walker.x, high, walker.z]
    const aside = (0.17 * far + 0.02) * clamp(this.aspect ?? 1.8, 1, 2.6) * this.share / 0.47
    const back = room(this.walls, ...from, ...d, far + AIR), clear = max(min(back, 0.5), min(far, back - AIR)), at = from.map((v, i) => v + d[i] * clear)
    const wide = free(this.walls, ...at, cos(face), 0, sin(face), aside + AIR), side = clamp(wide - AIR, 0, aside)
    const eye = [at[0] + side * cos(face), at[1], at[2] + side * sin(face)], to = from.map((v, i) => v - eye[i]), l = hypot(...to), sight = l - 0.5
    return [...eye, clear / far + side / aside + 2 * min(1, free(this.walls, ...eye, ...to.map(v => v / l), sight, 0.3) / sight)]
  }
  // Pick a side with nothing in between, and of those the one with the sun on the face.
  open(walker) {
    this.dressing = true; this.turn = 0; this.near = 0; this.aim = 0.6; this.goal = null
    let best = -9
    for (let k = 0; k < 16; k++) {
      const yaw = SUNNY + k * PI / 8, score = this.before(walker, yaw, 2, walker.foot + 0.7)[3] * 9 + cos(yaw - SUNNY)
      if (score > best) { best = score; this.facing = yaw }
    }
  }
  // Before the mirror: the dog turns round to show its back, 1, or its face, 0, the short way; and the eye goes to what is
  // chosen there, so near and so high, see `sight` in closet.js.
  turns(back) { const to = back * (PI - 0.5); this.goal = to + 2 * PI * Math.round((this.turn - to) / (2 * PI)) }
  sees([near, aim], dt) {
    const k = min(1, dt * 6)
    this.near += (near * this.dressing - this.near) * k; this.aim += (aim - this.aim) * k
    if (this.goal !== null) { this.turn += (this.goal - this.turn) * k; if (abs(this.goal - this.turn) < 0.01) this.goal = null }
  }
  // Seen from outside at all, so the dog is drawn instead of its paws. With its back to a wall
  // there is no room behind it, and one looks out of its own eyes.
  // `over`: how far the studio (studio.js) has taken the view up over a plot.
  get shown() { return this.over > 0.1 || this.out > 0.35 && this.tight < 0.6 || this.front > 0.35 }
  // From a place that is surely free towards another, as far as nothing is in between.
  toward(a, b) {
    const d = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    if (d < 1e-4) return b
    const u = [0, 1, 2].map(i => (b[i] - a[i]) / d), k = free(this.walls, ...a, ...u, d) || free(this.walls, ...a, ...u, d, 0.05)
    return k >= d ? b : a.map((v, i) => v + u[i] * k)
  }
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
    // A dog that has become a chair is lower than a dog, and wants to see itself whole.
    this.low = go(this.low ?? 0, this.small, 0.4)
    this.wide = adrift && this.rode ? 1 : go(this.wide, adrift, 0.4)
    if (walker.oofs !== this.oofs) { this.quake = walker.oof === KO.splat && !this.calm ? 1 : 0; this.oofs = walker.oofs }
    this.quake = max(0, (this.quake ?? 0) - step / 0.4)
    if (!o) this.tight = 0
    if (o > 0) {
      // A ride is followed from farther off, right behind.
      const tilt = max(-1.35, clamp(pitch, -1.2, to(0.5, 0.35)) - to(0.06, 0.1) - (0.42 - 0.2 * smooth(this.far)) * smooth(this.above) - 0.15 * smooth(this.low)), [dx, dy, dz] = look(yaw, tilt), top = to(walker.foot + 0.98 - 0.22 * walker.low - 0.42 * smooth(this.low), car ? car.y + car.view.high : 0), side = to(0.24, 0)
      const mx = to(x, car?.x ?? 0), mz = to(z, car?.z ?? 0), { mid, wide } = this, soon = 1 - Math.exp(-step * 13)
      ;[mx, adrift ? walker.foot + 0.75 + 0.9 * smooth(this.far) : top, mz].forEach((v, i) => mid[i] += (v - mid[i]) * (wide ? soon : 1))
      const drag = (v, i) => v + (mid[i] - v) * smooth(wide), ox = drag(mx, 0), oy = drag(top, 1), oz = drag(mz, 2), aside = side * (1 - smooth(wide)) * (1 - smooth(this.low))
      // Up out of its body, over its shoulder, then back: each step only as far as there is room.
      const body = car ? [mx, max(oy - 1.2, car.y + 0.9), mz] : [x, max(walker.foot + 0.5, min(walker.eye, walker.foot + 0.82)), z], over = this.toward(body, [ox, oy, oz])
      const [cx, cy, cz] = this.toward(over, [over[0] + aside * cos(yaw), over[1], over[2] + aside * sin(yaw)])
      const far = to(2.3 + 1.9 * smooth(wide) + 2.6 * smooth(this.far), car?.view.far ?? 0), clear = free(this.walls, cx, cy, cz, -dx, -dy, -dz, far) || free(this.walls, cx, cy, cz, -dx, -dy, -dz, far, 0.05)
      // In front of a wall at once, and slowly out again.
      this.back = clear < this.back ? clear : this.back + (clear - this.back) * min(1, step * 4)
      this.tight = a > 0.5 ? 0 : 1 - smooth((this.back - 0.3) / 0.4)
      const k = o * (1 - this.tight), from = [x, y, z], at = [cx - dx * this.back, cy - dy * this.back + 0.10 * this.quake * this.quake * sin(this.quake * 23), cz - dz * this.back]
      const there = at.map((v, i) => from[i] + (v - from[i]) * k)
      ;[x, y, z] = k > 0 && k < 1 ? this.toward(from, there) : there
      pitch += (tilt - pitch) * o
    }
    if (f > 0) {
      const face = this.facing + PI, [sx, sy, sz] = this.before(walker, this.facing, 2.15 - 0.95 * this.near, walker.foot + this.aim, -0.07 + 0.03 * this.near)
      let turn = (face - yaw) % (2 * PI)
      if (turn > PI) turn -= 2 * PI; else if (turn < -PI) turn += 2 * PI
      x += (sx - x) * f; y += (sy - y) * f; z += (sz - z) * f
      yaw += turn * f; pitch += (-0.07 - pitch) * f
    }
    // The dog turns to its place in front of the mirror, so to say, and turns there to be seen from all sides: would the eye
    // go round it, it would bump into the wall behind.
    let swivel = (this.facing - this.turn - walker.yaw) % (2 * PI)
    if (swivel > PI) swivel -= 2 * PI; else if (swivel < -PI) swivel += 2 * PI
    this.swivel = swivel * f
    // In a ride the view leans along with it; from outside only a little.
    this.bank = car ? (-car.roll * cos(yaw - car.yaw) + car.pitch * sin(yaw - car.yaw) * 0.8) * (0.9 - 0.65 * o) * (1 - f) * a : 0
    Object.assign(this, { x, z, yaw, pitch, eye: max(y, ground(x, z, walker.foot + 0.5) + 0.12) })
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
    this.eye = max(this.eye + y * own, ground(this.x, this.z, walker.foot + 0.5) + 0.12)
    this.pitch += nod * own; this.yaw += look * own; this.roll = roll * own + (calm ? 0.3 : 1) * this.bank
  }
}
