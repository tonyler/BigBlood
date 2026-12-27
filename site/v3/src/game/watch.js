import { clamp, ground, smooth } from '../world/terrain.js'
import { along } from './walker.js'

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
    this.x = this.eye = this.z = this.yaw = this.pitch = 0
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
    if (o > 0) {
      const tilt = clamp(pitch, -1.2, 0.5) - 0.06, [dx, dy, dz] = look(yaw, tilt), top = walker.foot + 0.98 - 0.22 * walker.low, side = 0.24
      const cx = x + side * cos(yaw), cz = z + side * sin(yaw), clear = room(this.walls, x, top, z, -dx, -dy, -dz, 2.3)
      this.back += (clear - this.back) * (clear < this.back ? 0.6 : min(1, step * 4))
      x += (cx - dx * this.back - x) * o; z += (cz - dz * this.back - z) * o; y += (top - dy * this.back - y) * o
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
    Object.assign(this, { x, z, yaw, pitch, eye: max(y, ground(x, z) + 0.12) })
  }
}
