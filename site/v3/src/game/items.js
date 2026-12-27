import { Vector3 } from 'three'
import { BOUND, clamp, ground, pool, shore, smooth, trail } from '../world/terrain.js'
import { along } from './walker.js'

// Small things to hold, throw, use and put away. The walker never feels them.
export const ROCK = 0, CORN = 1
export const REST = 0, HELD = 1, LOOSE = 2, AWAY = 3
export const CUE = { take: 1, drop: 2, throw: 3, store: 4, refuse: 5, bite: 6, dull: 7, thud: 8 }
const vec = (x, y, z) => new Vector3(x, y, z)

export class Item {
  constructor(kind = ROCK) {
    this.kind = kind
    this.state = REST
    this.at = vec(0, 0, 0)
    this.speed = vec(0, 0, 0)
    this.from = vec(0, 0, 0)       // where a slide into a socket began
    this.radius = kind === CORN ? 0.045 : 0.07
    this.turn = kind === CORN ? 1.5708 : 0
    this.spin = 0; this.clock = 0; this.bites = 0
    this.socket = 0; this.slot = 0
  }
}

// A basket for corn and a flat stone for a cairn, both beside the first bend.
export function socket(k) {
  const z = k === 0 ? -4.6 : -3.2, x = trail(z) + (k === 0 ? 1.15 : -0.95)
  return vec(x, ground(x, z), z)
}
export function slot(k, n) {
  const s = socket(k)
  if (k === 1) return s.add(vec(0, 0.195 + n * 0.115, 0))
  const a = n * 2.0944 + 0.4
  return s.add(vec(0.06 * Math.sin(a), 0.34, 0.06 * Math.cos(a)))
}
export const stored = (items, k) => items.reduce((n, i) => n + (i.state === AWAY && i.socket === k ? 1 : 0), 0)

export function stock() {
  return [-2, -2.7, -5.6, -9, -1.4, -3.9, -6.5, -12.5].map((z, i) => {
    const item = new Item(i >= 4 ? CORN : ROCK), x = trail(z) + (i % 2 ? -0.4 : 0.45)
    item.at.set(x, ground(x, z) + item.radius, z)
    return item
  })
}
export function socketWalls() {
  return [0, 1].flatMap(k => { const s = socket(k); return [s.x, s.z, 0, 0, k ? 0.2 : 0.19, s.y + (k ? 0.13 : 0.3), 0] })
}

// A negative radius marks a solid that is open below, such as a crown or a rail.
const belly = (top, radius) => radius < 0 ? top + 1.8 * radius : -1000
// Is a ball of this radius inside a solid or the hill?
export function blocked(p, r, walls) {
  if (p.y - r < ground(p.x, p.z) - 0.005) return true
  for (let a = 0; a < walls.length; a += 7) {
    const x = p.x - walls[a], z = p.z - walls[a + 1]
    if (Math.abs(x) > 3 || Math.abs(z) > 3) continue
    const t = along(x, z, walls[a + 2], walls[a + 3]), dx = x - walls[a + 2] * t, dz = z - walls[a + 3] * t
    const reach = Math.abs(walls[a + 4]) + r, top = walls[a + 5] + t * walls[a + 6]
    if (dx * dx + dz * dz < reach * reach && p.y - r < top - 0.005 && p.y + r > belly(top, walls[a + 4])) return true
  }
  return false
}
function seen(eye, p, walls) {
  for (let k = 1; k < 9; k++) if (blocked(eye.clone().lerp(p, k * 0.1), 0, walls)) return false
  return true
}
function facing(eye, look, p, cone) {
  const d = p.clone().sub(eye), l = d.length(), c = d.dot(look) / Math.max(0.0001, l)
  return l > 1.5 || c < cone ? -1 : c
}

// One 240 Hz slice: under 4 cm of travel at full throw, thinner than any rail.
// Returns how hard it hit something.
export function fly(o, walls) {
  const h = 1 / 240, r = o.radius, was = o.at.y - r, p = o.at, v = o.speed, corn = o.kind === CORN
  let thud = 0, touching = false, gravity = 12
  const level = p.x < 8 ? pool(-1) : pool(1)
  if (shore(p.x, p.z) < 1.25 && was < level) {
    const sunk = clamp((level - was) / (2 * r), 0, 1)
    // Corn floats, stone sinks slowly.
    gravity *= corn ? 1 - 1.6 * sunk : 1 - 0.55 * sunk
    v.multiplyScalar(1 - 4 * h * sunk)
    if (corn) touching = true
  }
  v.y -= gravity * h
  p.addScaledVector(v, h)
  for (const k of ['x', 'z']) if (Math.abs(p[k]) > BOUND) { p[k] = clamp(p[k], -BOUND, BOUND); v[k] *= -0.2 }
  for (let a = 0; a < walls.length; a += 7) {
    const x = p.x - walls[a], z = p.z - walls[a + 1]
    if (Math.abs(x) > 3 || Math.abs(z) > 3) continue
    const t = along(x, z, walls[a + 2], walls[a + 3]), dx = x - walls[a + 2] * t, dz = z - walls[a + 3] * t
    const reach = Math.abs(walls[a + 4]) + r, d = Math.hypot(dx, dz)
    const top = walls[a + 5] + t * walls[a + 6], under = belly(top, walls[a + 4])
    if (d >= reach || p.y - r >= top || p.y + r <= under) continue
    if (was + 2 * r <= under + 0.01) {
      p.y = under - r
      if (v.y > 0) { thud = Math.max(thud, v.y); v.y *= -0.2 }
      continue
    }
    if (was >= top - 0.01 || d < 0.00001) {
      p.y = top + r
      if (v.y < 0) { thud = Math.max(thud, -v.y); v.y *= -0.2 }
      touching = true
      continue
    }
    const nx = dx / d, nz = dz / d
    p.x += nx * (reach - d); p.z += nz * (reach - d)
    const hit = v.x * nx + v.z * nz
    if (hit < 0) {
      thud = Math.max(thud, -hit)
      v.x -= 1.2 * hit * nx; v.z -= 1.2 * hit * nz
      o.spin *= -0.5
    }
  }
  const g = ground(p.x, p.z)
  if (p.y - r < g) {
    p.y = g + r
    const n = vec(ground(p.x - 0.15, p.z) - ground(p.x + 0.15, p.z), 0.3, ground(p.x, p.z - 0.15) - ground(p.x, p.z + 0.15)).normalize()
    const hit = v.dot(n)
    if (hit < 0) {
      thud = Math.max(thud, -hit)
      v.addScaledVector(n, -hit).multiplyScalar(hit < -0.6 ? 0.72 : 1).addScaledVector(n, -0.2 * hit)
    }
    touching = true
  }
  if (touching) {
    v.x *= 1 - 6 * h; v.z *= 1 - 6 * h
    o.spin *= 1 - 7 * h
    o.clock += h
    if (v.length() < 0.1 || o.clock > 2) { o.state = REST; v.set(0, 0, 0) }
  }
  o.turn += o.spin * h
  return thud
}
// Come to rest the right way up: stones flat, ears on their side.
function settle(o) {
  const full = o.kind === CORN ? Math.PI : Math.PI * 2, start = o.kind === CORN ? Math.PI * 0.5 : 0
  o.turn += (Math.round((o.turn - start) / full) * full + start - o.turn) * 0.2
}

export class Hand {
  constructor(items, walls) {
    this.items = items; this.walls = walls
    this.held = null
    this.charge = 0; this.charging = false
    this.near = null          // the item in reach
    this.fits = 0             // socket in reach: 1 takes what is held, 2 refuses
    this.socket = 0
    this.spare = 0
    this.start = vec(0, 0, 0) // where the taken thing was, in eye space
    this.clock = 0            // since it was taken
    this.clear = vec(0, 0, 0) // last place it had room
    this.cue = 0; this.cues = 0
  }
  signal(cue) { this.cue = cue; this.cues++ }
  release(speed) {
    const o = this.held
    o.at.copy(this.clear)
    o.speed.copy(speed)
    o.state = LOOSE
    o.spin = speed.length() * 1.4
    o.clock = 0
    this.held = null
    this.charge = 0; this.charging = false
  }
  drop() { this.release(vec(0, 0, 0)); this.signal(CUE.drop) }

  // press: { interact, drop, down, up, use, lost } - what the player did since last frame.
  update(walker, aspect, dt, press = {}) {
    const time = Math.min(dt, 0.1), { items, walls } = this
    const s = Math.sin(walker.yaw), c = Math.cos(walker.yaw), sp = Math.sin(walker.pitch), cp = Math.cos(walker.pitch)
    const look = vec(s * cp, sp, -c * cp), up = vec(-s * sp, cp, c * sp), right = vec(c, 0, s)
    const eye = vec(walker.x, walker.eye, walker.z)
    const busy = this.charging
    if (this.held) {
      const o = this.held
      if (press.drop || press.lost) this.drop()
      else {
        if (press.down) this.charging = true
        if (this.charging && press.up) {
          // Straight ahead, tipped ten degrees up.
          this.release(look.clone().multiplyScalar(0.98481).addScaledVector(up, 0.17365).multiplyScalar(3 + 6 * this.charge))
          this.signal(CUE.throw)
        } else if (this.charging) this.charge = Math.min(1, this.charge + time)
        else if (press.interact) {
          if (this.fits === 1) {
            o.slot = stored(items, this.socket)
            o.socket = this.socket
            o.from.copy(o.at)
            o.state = AWAY
            o.clock = 0
            this.held = null
            this.signal(CUE.store)
          } else if (this.fits === 2) this.signal(CUE.refuse)
          else this.drop()
        } else if (press.use) {
          if (o.kind === CORN && o.bites < 3) { o.bites++; this.signal(CUE.bite) } else this.signal(CUE.dull)
        }
      }
    } else if (press.interact && !busy && this.near) {
      const o = this.near, d = o.at.clone().sub(eye)
      this.start.set(d.dot(right), d.dot(up), d.dot(look))
      this.clear.copy(o.at)
      this.held = o
      this.charge = 0
      this.clock = 0
      o.state = HELD
      this.signal(CUE.take)
    }

    this.spare += time
    while (this.spare >= 1 / 60) {
      this.spare -= 1 / 60
      for (const o of items) {
        if (o.state === LOOSE) {
          let thud = 0
          for (let k = 0; k < 4 && o.state === LOOSE; k++) thud = Math.max(thud, fly(o, walls))
          if (thud > 1) this.signal(CUE.thud)
        } else if (o.state === REST) settle(o)
        else if (o.state === AWAY) o.clock += 1 / 60
      }
    }

    // The hand: in eye space, pulled back along its ray when something is in the way.
    if (this.held) {
      this.clock += time
      const t = smooth(this.clock / 0.2)
      const goal = vec(aspect < 1 ? 0.29 * aspect : 0.3, -0.25 + 0.05 * this.charge, 0.6 - 0.12 * this.charge)
      const rel = this.start.clone().lerp(goal, t)
      let found = false
      for (let k = 0; k < 7 && !found; k++) {
        const q = 1 - k * 0.1
        const p = eye.clone().addScaledVector(right, rel.x * q).addScaledVector(up, rel.y * q).addScaledVector(look, rel.z * q)
        if (t < 1 || !blocked(p, this.held.radius, walls)) {
          this.held.at.copy(p)
          if (t >= 1) this.clear.copy(p)
          found = true
        }
      }
      if (!found) this.drop()
    }

    // What the next press would touch: nearest the centre of view, in plain sight.
    this.near = null
    this.fits = 0
    let best = -1
    if (this.held) for (let k = 0; k < 2; k++) {
      const n = stored(items, k), p = slot(k, Math.min(2, n)).add(vec(0, 0.03, 0)), f = facing(eye, look, p, 0.866)
      if (f > best && seen(eye, p, walls)) {
        best = f
        this.socket = k
        this.fits = n < 3 && (this.held.kind === CORN) === (k === 0) ? 1 : 2
      }
    } else for (const o of items) {
      const away = o.state === AWAY
      const top = !away || (o.clock > 0.3 && o.slot === stored(items, o.socket) - 1)
      if (!(o.state === REST || away) || !top) continue
      const f = facing(eye, look, o.at, 0.7071)
      if (f > best && seen(eye, o.at.clone().add(vec(0, 0.03, 0)), walls)) { best = f; this.near = o }
    }

    // Slide in, then stand upright in the basket or on the pile.
    for (const o of items) if (o.state === AWAY) {
      const t = smooth(o.clock / 0.3)
      o.at.copy(o.from).lerp(slot(o.socket, o.slot), t)
      o.turn = o.kind === CORN ? (o.slot - 1) * 0.3 * t : o.slot * 2.1 * t
    }
  }
}
