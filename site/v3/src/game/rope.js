import { Vector3 } from '../../vendor/three.core.js'
import { clamp, ground } from '../world/terrain.js'
import { along } from './walker.js'
import { bent, lies, long } from './bend.js'

// The far end of a thrown rope: where it flies, what it catches on, and the cord between.
// It hangs on trees and tall boulders, and goes round whatever else stands there, see bend.js. The player keeps the near
// end in both paws; a friend may take the other one between its teeth, see ropes.js.
export const LONGEST = 7.5
const COUNT = 24, STAND = 0.44
const vec = (x, y, z) => new Vector3(x, y, z)

export class Line {
  constructor(end) {
    this.end = end               // a small loose body, flown with everything else
    this.out = false
    this.length = 0              // how much rope is out
    this.hook = null             // what it caught
    this.hauled = 0              // metres pulled in, which moves the paws
    this.pulling = false
    this.strain = 0
    this.wave = 0                // how much the flight still shakes it
    this.hang = null             // where it was let down over an edge, see pair.js
    this.climb = null            // where it hangs tight under a climber
    this.casts = 0               // how often it was thrown or let down, and from where and how fast the last time
    this.sent = null
    this.bends = []              // where it goes round an edge, from the paws to the end
    this.to = null               // who has the other end: a function that says where it is now
    this.walls = null            // what it cannot go through
  }
  cast(from, speed, loose) {
    this.out = true
    this.hook = this.hang = this.to = null
    this.bends.length = 0
    this.length = 0.8
    this.strain = this.hauled = 0
    this.casts++; this.sent = { at: from.toArray(), v: speed.toArray() }
    this.end.at.copy(from); this.end.speed.copy(speed); this.end.state = loose; this.end.clock = 0
    this.wave = 1
    this.climb = null
  }
  coil() { this.out = this.pulling = false; this.hook = this.hang = this.to = null; this.bends.length = 0 }
  // Down over the edge in front of the paws, for whoever stands below.
  lower(hang) {
    this.cast(vec(hang.x, hang.floor, hang.z), vec(0, 0, 0), 0)
    this.hang = hang; this.wave = 0
  }

  // Whatever is as tall as a tree holds it below its branches; a boulder holds it on top.
  // Only the first touch counts, so a rope can also miss.
  catch(walls, foot) {
    const p = this.end.at
    for (let a = 0; a < walls.length; a += 7) {
      const x = p.x - walls[a], z = p.z - walls[a + 1]
      if (Math.abs(x) > 3 || Math.abs(z) > 3 || walls[a + 4] < 0) continue
      const t = along(x, z, walls[a + 2], walls[a + 3]), cx = walls[a] + walls[a + 2] * t, cz = walls[a + 1] + walls[a + 3] * t
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), wide = walls[a + 4], top = walls[a + 5] + t * walls[a + 6]
      const base = ground(cx, cz, foot), tall = top - base, tree = tall > 1.9
      if (d > wide + 0.24 || tall < 0.75 || p.y > top + 0.25 || p.y < base + Math.min(0.45, tall * 0.4)) continue
      const y = tree ? base + tall * 0.66 : top
      if (y < foot + 0.6) continue
      this.hook = { x: cx, z: cz, y, tree, wide: tree ? wide * 0.71 : wide, foot: wide, dx: dx / (d || 1), dz: dz / (d || 1), t: 0, from: p.clone() }
      return true
    }
    return false
  }
  // Where the cord leaves what holds it.
  anchor() { const h = this.hook, r = h.wide + 0.03; return vec(h.x + h.dx * r, h.y, h.z + h.dz * r) }
  loosen(from) {
    const { end } = this
    this.hook = null
    this.strain = 0
    end.speed.copy(from).sub(end.at).setY(0).normalize().multiplyScalar(1.4)
    end.clock = 0
    return true
  }

  // The nearest place to start climbing, or null. A friend's rope can hand over the same
  // few numbers, so the walker need not know who holds the other end.
  climbable(walker) {
    const h = this.hook
    if (!h || h.t < 1) return null
    const dx = walker.x - h.x, dz = walker.z - h.z, d = Math.hypot(dx, dz)
    if (d > h.wide + 1.35 || walker.foot > h.y - 0.6) return null
    const nx = dx / (d || 1), nz = dz / (d || 1), r = h.wide + 0.05, lean = h.foot - h.wide
    const x = h.x + nx * (r + lean * 0.5 + STAND), z = h.z + nz * (r + lean * 0.5 + STAND)
    h.dx = nx; h.dz = nz
    return {
      // At the top the rope is at x and z; at the ground it stands off by `lean`, clear of the roots.
      rope: { x: h.x + nx * r, z: h.z + nz * r, lean: { x: nx * lean, z: nz * lean } }, x, z, floor: ground(x, z, h.y), top: h.y,
      ceiling: h.tree ? h.y - 0.9 : h.y, over: h.tree ? null : { x: h.x + nx * h.wide * 0.35, z: h.z + nz * h.wide * 0.35 }, mount: 0
    }
  }

  // One 60 Hz step: `from` is where the paws hold it, `root` the middle of whoever holds it, which is never in a wall.
  // Returns true once it is all back.
  tick(from, climb, walls = this.walls, root = from) {
    const { end } = this, step = 1 / 60
    if (this.hang) {
      // It hangs as long as the one who holds it stays at the edge.
      const h = this.hang
      end.at.set(h.x, h.floor, h.z); this.climb = null; this.length = end.at.distanceTo(from)
      return Math.hypot(from.x - h.x, from.z - h.z) > 2.3 || Math.abs(from.y - 0.4 - h.top) > 1.1
    }
    if (this.hook) {
      const h = this.hook
      h.t = Math.min(1, h.t + step / 0.22)
      end.at.copy(h.from).lerp(this.anchor(), h.t)
      if (this.pulling) this.strain += step; else this.strain = 0
    }
    if (this.to) { end.at.copy(this.to()); end.speed.set(0, 0, 0); end.state = 0 }
    this.walls = walls
    if (climb || !walls) this.bends.length = 0; else bent(this.bends, root, end.at, walls)
    const { bends } = this, d = long(from, bends, end.at)
    if (this.hook && !climb && d > LONGEST) this.strain = 1
    if (this.to) { this.length = d * 1.01 + 0.05; this.wave *= 0.88; this.climb = null; return false }
    if (this.pulling) this.hauled += step * (this.hook ? 0.35 : 1)
    if (this.hook) this.length = this.pulling ? d : d * 1.004 + 0.015
    else if (this.pulling) this.length = Math.max(0, Math.min(this.length, d * 1.015 + 0.03) - step)
    else if (end.state === 0) this.length += (Math.min(LONGEST, d * 1.02 + 0.05) - this.length) * 0.08 // take in the slack once it lies still
    else this.length = clamp(d * 1.05 + 0.1, this.length, LONGEST)
    if (!this.hook && d > this.length) {
      // The end follows the pull and stays on the ground.
      const last = bends.at(-1) ?? from, far = end.at.distanceTo(last)
      end.at.lerp(last, Math.min(1, (d - this.length) / (far || 1)))
      const out = end.at.clone().sub(last).normalize(), speed = end.speed.dot(out)
      if (speed > 0) end.speed.addScaledVector(out, -speed)
      end.at.y = Math.max(end.at.y, ground(end.at.x, end.at.z, end.at.y) + end.radius)
    }
    this.climb = climb && !climb.mount ? climb : null
    if (end.state === 0 || this.hook) this.wave *= 0.88
    return !this.hook && this.pulling && (this.length < 0.75 || !bends.length && end.at.distanceTo(from) < 0.7)
  }
  // The cord as drawn: from the paws to its end, sagging by its slack and lying where it
  // meets the ground, with a turn round whatever holds it. Tight under a climber.
  path(from) {
    const list = [], h = this.hook, { end, climb, hang } = this
    if (hang) {
      const { x, z, nx, nz, top, floor } = hang, lip = vec(x - nx * 0.38, top + 0.03, z - nz * 0.38)
      for (let i = 0; i < 6; i++) { const p = from.clone().lerp(lip, i / 6); p.y -= 0.16 * Math.sin(i / 6 * Math.PI); list.push(p) }
      list.push(lip, vec(x - nx * 0.12, top + 0.01, z - nz * 0.12))
      for (let i = 0; i <= 12; i++) list.push(vec(x, top - 0.14 + (floor + 0.03 - top + 0.14) * i / 12, z))
      return list
    }
    if (climb) {
      const { rope, floor } = climb
      for (let i = 0; i <= COUNT; i++) { const down = 1 - i / COUNT; list.push(vec(rope.x + rope.lean.x * down, h.y + (floor + 0.02 - h.y) * down, rope.z + rope.lean.z * down)) }
    } else {
      // From edge to edge, each piece with its share of what hangs loose.
      const points = [from, ...this.bends, end.at], all = long(from, this.bends, end.at), loose = Math.max(0, this.length - all) / (all || 1)
      for (let n = 1; n < points.length; n++) {
        const a = points[n - 1], b = points[n], d = a.distanceTo(b), sag = d * Math.sqrt(0.375 * loose), many = points.length === 2 ? COUNT : Math.max(2, Math.round(COUNT * d / (all || 1)))
        const aside = vec(a.z - b.z, 0, b.x - a.x).normalize(), least = Math.max(from.y, a.y, b.y)
        for (let i = n > 1 ? 1 : 0; i <= many; i++) {
          const t = i / many, p = a.clone().lerp(b, t), loop = 4 * t * (1 - t)
          p.y -= sag * loop
          p.addScaledVector(aside, 0.09 * this.wave * loop * Math.sin(t * 11 - end.clock * 16))
          p.y = Math.max(p.y, Math.min(least, ground(p.x, p.z, from.y) + 0.014))
          if (this.walls && !h) p.y = Math.max(p.y, lies(p.x, p.y, p.z, this.walls) + 0.014)
          list.push(p)
        }
      }
    }
    if (!h || h.t < 1) return list
    if (h.tree) {
      const start = Math.atan2(h.dz, h.dx), r = h.wide + 0.02
      for (let i = 1; i <= 20; i++) { const a = start + i / 20 * 6.9; list.push(vec(h.x + r * Math.cos(a), h.y + 0.012 * i / 5, h.z + r * Math.sin(a))) }
    } else for (const k of [0.7, 0.4, 0.15]) list.push(vec(h.x + h.dx * h.wide * k, h.y + 0.05 - 0.02 * k, h.z + h.dz * h.wide * k))
    return list
  }
}
