import { clamp, ground, smooth } from '../world/terrain.js'
import { along } from './walker.js'
import { KO } from './ragdoll.js'
import { topAt, wayOut } from '../world/blocks.js'
import { below, roof } from '../world/under.js'

// Where the picture is taken from: the walker's own eyes, always, or from in front of the Huahua while it is being dressed.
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
    this.dressing = false     // stand in front of it
    this.small = false        // it hides as a thing
    this.front = this.low = this.quake = 0
    this.facing = 0           // which way the dog looks while it is dressed
    this.turn = 0; this.near = 0; this.aim = 0.6; this.goal = null; this.share = 0.47
    this.bank = 0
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
  // Seen from outside at all, so the dog is drawn instead of its paws: only before the mirror and out of the studio.
  // `over`: how far the studio (studio.js) has taken the view up over a plot.
  get shown() { return this.over > 0.1 || this.front > 0.35 }
  update(walker, dt) {
    const step = min(dt, 0.1), go = (v, on, time) => clamp(v + (on ? 1 : -1) * step / time, 0, 1)
    this.front = go(this.front, this.dressing, 0.45)
    const f = smooth(this.front), car = walker.ride?.car, a = car ? walker.ride.sat ?? 1 : 0
    let { x, eye: y, z, yaw, pitch } = walker
    // Who has become a chair looks out from where a chair would.
    this.low = go(this.low, this.small, 0.4); y -= 0.34 * smooth(this.low)
    if (walker.oofs !== this.oofs) { this.quake = walker.oof === KO.splat && !this.calm ? 1 : 0; this.oofs = walker.oofs }
    this.quake = max(0, this.quake - step / 0.4); y += 0.06 * this.quake * this.quake * sin(this.quake * 23)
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
    // In a ride the view leans along with it, and in the mail plane, which is flown without looking, it climbs along as well.
    // On the wing the head leans over with the seat, so that the cockpit stays where it is.
    if (car?.wings || car?.mail) {
      const [sx, sy, sz] = car.seats[walker.ride.seat ?? 0], up = y - walker.foot, [ax, ay, az] = car.spot(sx, sy, sz), [bx, by, bz] = car.spot(sx, sy + up, sz), k = a * (1 - f)
      x += (bx - ax) * k; y += (by - ay - up) * k; z += (bz - az) * k
    }
    if (car?.mail) pitch += car.pitch * 0.85 * (1 - f) * a
    this.bank = car ? (-car.roll * cos(yaw - car.yaw) + car.pitch * sin(yaw - car.yaw) * 0.8) * 0.9 * (1 - f) * a : 0
    Object.assign(this, { x, z, yaw, pitch, eye: max(y, ground(x, z, walker.foot + 0.5) + 0.12) })
  }
  // Eyes sit on a body: they dip with every footfall, sway over the standing leg, lean into
  // turns, and sink when it lands. Before the mirror nothing shakes, and hardly anything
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

    const own = (1 - smooth(this.front)) * (calm ? 0 : 1) / (paws.zoom * paws.zoom)
    this.x += x * c * own; this.z += x * s * own
    this.eye = max(this.eye + y * own, ground(this.x, this.z, walker.foot + 0.5) + 0.12)
    this.pitch += nod * own; this.yaw += look * own; this.roll = roll * own + (calm ? 0.3 : 1) * this.bank
  }
}
