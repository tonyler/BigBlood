import { Quaternion, Vector3 } from '../../vendor/three.core.js'
import { HALF, clamp, ground, pool, shore, smooth, trail } from '../world/terrain.js'
import { along } from './walker.js'
import { topAt, wayOut } from '../world/blocks.js'
import { below, roof } from '../world/under.js'
import { KINDS, ROCK } from './kinds.js'
export { CORN, ROCK } from './kinds.js'
import { Line } from './rope.js'
import { brink } from './pair.js'
import { things } from './things.js'

// Small things to hold, throw, use and put away. The walker never feels them.
// What each kind can do is written in kinds.js; this file only knows the rules.
// Lying, in the paw, flying, in the basket or on the pile, inside the backpack, and worn on the back.
export const REST = 0, HELD = 1, LOOSE = 2, AWAY = 3, STOWED = 4, WORN = 5
export const CUE = { take: 1, drop: 2, throw: 3, store: 4, refuse: 5, bite: 6, dull: 7, thud: 8, start: 9, stop: 10, cast: 11, caught: 12, loose: 13, climb: 14, equip: 15, full: 16, swap: 17, busy: 18 }
const { min, max } = Math
const vec = (x, y, z) => new Vector3(x, y, z)

// The loose end of a rope.
export const strand = kind => ({ kind, state: REST, at: vec(0, 0, 0), speed: vec(0, 0, 0), radius: 0.03, turn: 0, spin: 0, clock: 0 })
export class Item {
  constructor(kind = ROCK) {
    this.kind = kind
    this.now = REST
    this.home = this.cell = null   // the list it is in and its square there, see things.js
    this.index = -1; this.awake = false
    this.quiet = false             // still where the village put it: nothing to work out, and drawn with the others
    this.pose = null               // how the village laid it down, until it leaves the paw again
    this.size = null
    this.bears = null              // the things that stand on it
    this.hue = parseInt(KINDS[kind].colour ?? 'ffffff', 16)
    this.up = false                // stands on its foot
    this.at = vec(0, 0, 0)
    this.speed = vec(0, 0, 0)
    this.from = vec(0, 0, 0)       // where a slide into a socket began
    this.radius = KINDS[kind].radius
    this.turn = KINDS[kind].lies
    this.on = false                // in use: raised, lit, talking or pulling
    this.line = KINDS[kind].line ? new Line(strand(kind)) : null
    this.spin = 0; this.clock = 0; this.bites = 0
    this.socket = 0; this.slot = 0
    this.slots = KINDS[kind].carries ? Array(KINDS[kind].carries).fill(null) : null
  }
  get state() { return this.now }
  set state(s) {
    this.now = s
    this.home?.wake(this)
    if (!this.quiet) return
    this.quiet = false; stirred.count++
    // What stood on it comes down: the bun on a plate, the rest of a pile.
    const on = this.bears?.filter(o => o.quiet) ?? []
    if (on.length) { const drop = min(...on.map(o => o.at.y - rise(o))) - this.at.y + rise(this); for (const o of on) sink(o, drop) }
  }
  // On its foot, as things are put down, or lying, as they end up when thrown.
  stand(up) {
    const { stands, half, radius, lies } = KINDS[this.kind]
    this.up = !!up && !!stands
    this.radius = this.up ? half[1] : radius
    if (this.up) this.turn = this.spin = 0
  }
  // Which way it lies when it is at peace.
  get level() { return this.up ? 0 : KINDS[this.kind].lies }
  // What it is on the back: 'pack', 'chute', or nothing when it goes in a paw.
  get worn() { return KINDS[this.kind].worn }
}

// Counts whatever leaves its place in the village, so that the painter knows when to look again.
export const stirred = { count: 0 }
// From what a village says about a thing: its kind, its place, and for small goods how it lies there.
export function placed([kind, x, y, z, how]) {
  const o = new Item(kind)
  if (!how) { o.at.set(x, y + o.radius, z); return o }
  o.at.set(x, y, z)
  o.pose = new Quaternion(...how.turn)
  if (how.size) o.size = vec(...how.size)
  if (how.hue !== undefined) o.hue = how.hue
  o.inside = how.inside
  o.quiet = true
  return o
}

// Half as high as it is, the way it lies.
function rise({ kind, pose, size }) {
  const [a, b, c] = KINDS[kind].half, u = vec(0, 1, 0).applyQuaternion(pose.clone().invert())
  return Math.abs(u.x) * a * (size?.x ?? 1) + Math.abs(u.y) * b * (size?.y ?? 1) + Math.abs(u.z) * c * (size?.z ?? 1)
}
function sink(o, drop) { if (!o.quiet) return; o.at.y -= drop; for (const p of o.bears ?? []) sink(p, drop) }
// Everything the village says it has, and which of it stands on what.
export function laid(wares) {
  const all = wares.map(placed), cells = new Map(), goods = all.filter(o => o.pose), key = (x, z) => Math.floor(x) * 8192 + Math.floor(z)
  for (const o of goods) { const k = key(o.at.x, o.at.z); cells.has(k) ? cells.get(k).push(o) : cells.set(k, [o]); o.tall = rise(o) }
  for (const o of goods) {
    const [a, b, c] = KINDS[o.kind].half, far = 0.75 * min(max(a, b), max(b, c), max(a, c)) * (o.size?.x ?? 1), low = o.at.y - o.tall, high = o.at.y + o.tall
    for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) for (const p of cells.get(key(o.at.x + x * far, o.at.z + z * far)) ?? []) {
      const foot = p.at.y - p.tall
      if (p !== o && foot > low + 0.003 && foot < high + 0.006 && Math.hypot(p.at.x - o.at.x, p.at.z - o.at.z) < far && !o.bears?.includes(p)) (o.bears ??= []).push(p)
    }
  }
  return all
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
export const stored = (items, k) => things(items).roused.reduce((n, i) => n + (i.state === AWAY && i.socket === k ? 1 : 0), 0)

// Everything waits along the trail.
export function stock() {
  return KINDS.flatMap(({ places }, kind) => places.map(([z, side]) => {
    const item = new Item(kind), x = trail(z) + side
    item.at.set(x, ground(x, z) + item.radius, z)
    return item
  }))
}
export function socketWalls() {
  return [0, 1].flatMap(k => { const s = socket(k); return [s.x, s.z, 0, 0, k ? 0.2 : 0.19, s.y + (k ? 0.13 : 0.3), 0] })
}

// A negative radius marks a solid that is open below, such as a crown or a rail.
const belly = (top, radius) => radius < 0 ? top + 1.8 * radius : -1000
// Is a ball of this radius inside a solid or the hill?
export function blocked(p, r, walls) {
  if (p.y - r < ground(p.x, p.z, p.y) - 0.005) return true
  if (!below(p.x, p.z, p.y)) for (let a = 0; a < walls.length; a += 7) {
    const x = p.x - walls[a], z = p.z - walls[a + 1]
    if (Math.abs(x) > 3 || Math.abs(z) > 3) continue
    const t = along(x, z, walls[a + 2], walls[a + 3]), dx = x - walls[a + 2] * t, dz = z - walls[a + 3] * t
    const reach = Math.abs(walls[a + 4]) + r, top = walls[a + 5] + t * walls[a + 6]
    if (dx * dx + dz * dz < reach * reach && p.y - r < top - 0.005 && p.y + r > belly(top, walls[a + 4])) return true
  }
  for (const b of walls.blocks?.near(p.x, p.z) ?? []) if (p.y + r > b[4] && p.y - r < topAt(b, p.x, p.z) - 0.005 && wayOut(b, p.x, p.z, max(r, 0.001))) return true
  return false
}
// The last bit does not count, for things stand inside the solids of their shelves.
function seen(eye, p, walls) {
  const far = 1 - max(0.2, 0.25 / max(0.25, eye.distanceTo(p)))
  for (let k = 1; k < 9; k++) if (blocked(eye.clone().lerp(p, k * far / 8), 0, walls)) return false
  return true
}
function facing(eye, look, p, cone) {
  const d = p.clone().sub(eye), l = d.length(), c = d.dot(look) / Math.max(0.0001, l)
  return l > 1.5 || c < cone ? -1 : c
}

// One 240 Hz slice: under 4 cm of travel at full throw, thinner than any rail.
// Returns how hard it hit something.
export function fly(o, walls) {
  const h = 1 / 240, r = o.radius, was = o.at.y - r, p = o.at, v = o.speed, { floats } = KINDS[o.kind]
  let thud = 0, touching = false, gravity = 12
  const level = pool(Math.abs(p.x) > HALF ? p.x : p.x < 8 ? -1 : 1, p.z, p.y)
  if (shore(p.x, p.z, p.y) < 1.25 && was < level) {
    const sunk = clamp((level - was) / (2 * r), 0, 1)
    // Corn floats, the rest sinks slowly.
    gravity *= floats ? 1 - 1.6 * sunk : 1 - 0.55 * sunk
    v.multiplyScalar(1 - 4 * h * sunk)
    if (floats) touching = true
  }
  v.y -= gravity * h
  p.addScaledVector(v, h)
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
  for (const b of walls.blocks?.near(p.x, p.z) ?? []) {
    const top = topAt(b, p.x, p.z)
    if (p.y - r >= top || p.y + r <= b[4]) continue
    const out = wayOut(b, p.x, p.z, r)
    if (!out) continue
    if (was >= top - 0.05) {
      p.y = top + r
      if (v.y < 0) { thud = max(thud, -v.y); v.y *= -0.2 }
      touching = true
    } else if (was + 2 * r <= b[4] + 0.03) { p.y = b[4] - r; if (v.y > 0) { thud = max(thud, v.y); v.y *= -0.2 } }
    else {
      const [nx, nz, off] = out, hit = v.x * nx + v.z * nz
      p.x += nx * off; p.z += nz * off
      if (hit < 0) { thud = max(thud, -hit); v.x -= 1.2 * hit * nx; v.z -= 1.2 * hit * nz; o.spin *= -0.5 }
    }
  }
  const top = roof(p.x, p.z, p.y - r) - r
  if (p.y > top) { p.y = top; if (v.y > 0) { thud = max(thud, v.y); v.y *= -0.2 } }
  const g = ground(p.x, p.z, p.y)
  if (p.y - r < g) {
    p.y = g + r
    const n = vec(ground(p.x - 0.15, p.z, p.y) - ground(p.x + 0.15, p.z, p.y), 0.3, ground(p.x, p.z - 0.15, p.y) - ground(p.x, p.z + 0.15, p.y)).normalize()
    const hit = v.dot(n)
    if (hit < 0) {
      thud = Math.max(thud, -hit)
      v.addScaledVector(n, -hit).multiplyScalar(hit < -0.6 ? 0.72 : 1).addScaledVector(n, -0.2 * hit)
    }
    touching = true
  }
  if (touching) {
    // A backpack stands where it lands, and so does what is put down, even on a slope.
    const upright = o.worn || o.up, drag = upright ? 40 : 6
    v.x *= 1 - drag * h; v.z *= 1 - drag * h
    o.spin *= 1 - 7 * h
    o.clock += h
    if (v.length() < 0.1 || o.clock > (upright ? 0.5 : 2)) { o.state = REST; v.set(0, 0, 0) }
  }
  o.turn += o.spin * h
  return thud
}
// Come to rest the right way up: stones flat, ears on their side.
// Tells whether it lies still.
function settle(o) {
  const { even } = KINDS[o.kind], start = o.level, full = even ? Math.PI : Math.PI * 2, left = Math.round((o.turn - start) / full) * full + start - o.turn
  o.turn += left * 0.2
  return Math.abs(left) < 1e-6
}

// Slide in, then stand upright in the basket or on the pile.
function slide(o) {
  const t = smooth(o.clock / 0.3)
  o.at.copy(o.from).lerp(slot(o.socket, o.slot), t)
  o.turn = o.socket === 0 ? (o.slot - 1) * 0.3 * t : o.slot * 2.1 * t
}

// One tick of a thrown rope's end. It can only catch in flight, not while it is dragged back.
export function flight(line, walls, foot, cue = () => {}) {
  const { end } = line
  for (let k = 0; k < 4 && end.state === LOOSE && !line.hook; k++) {
    if (!line.pulling && !line.hauled && line.catch(walls, foot)) { cue(CUE.caught); return }
    if (fly(end, walls) > 1.5) cue(CUE.thud)
  }
}

export class Hand {
  constructor(items, walls) {
    this.items = items; this.walls = walls; this.brink = brink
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
    this.pack = null          // what is on the back. With a backpack `held` is what its chosen slot holds
    this.chosen = 0
  }
  get slots() { return this.pack?.slots ?? null }
  get wears() { return this.pack?.worn ?? '' }
  // Where one more thing would go: the paw first, else the first empty slot. -1 when there is no room.
  get room() { return !this.held ? this.chosen : this.slots ? this.slots.indexOf(null) : -1 }
  signal(cue) { this.cue = cue; this.cues++ }
  release(speed) {
    const o = this.held
    this.empty()
    this.rest(o)
    o.at.copy(this.clear)
    o.speed.copy(speed)
    o.state = LOOSE
    o.pose = null
    const low = o.radius
    o.stand(speed.length() < 0.5)
    o.at.y += o.radius - low
    if (!o.up) o.spin = speed.length() * 1.4
    o.clock = 0
    this.charge = 0; this.charging = false
  }
  empty() {
    if (this.slots) this.slots[this.chosen] = null
    this.held = null
  }
  // A friend was quicker: whatever this was to the walker, it is no longer.
  yield(o) {
    if (this.pack === o) { if (o.slots) { if (this.held) this.rest(this.held); this.held = null } this.pack = null }
    else if (this.held === o) { this.rest(o); this.empty() }
    else if (this.slots) this.pack.slots = this.slots.map(s => s === o ? null : s)
    else return
    this.charge = 0; this.charging = false
  }
  // Take a thing into the paw. `start` says where it comes from, in eye space.
  grasp(o) {
    this.held = o
    this.charge = 0; this.charging = false
    this.clock = 0
    o.state = HELD
    o.stand(false)
    if (this.slots) this.slots[this.chosen] = o
  }
  // From the pack, over the shoulder.
  bring(eye) {
    const o = this.held = this.slots[this.chosen]
    if (!o) return
    this.start.set(0.3, -0.42, 0.22)
    this.clear.copy(eye)
    this.grasp(o)
  }
  // It goes on the back. There is only one: what was on it lies down where this one lay, with
  // everything in it but what the paw holds. That gets a slot in a backpack.
  equip(o, eye) {
    const { held, pack: old } = this
    if (old) {
      if (held && old.slots) old.slots[this.chosen] = null
      old.at.copy(o.at); old.at.y += old.radius - o.radius + 0.02; old.speed.set(0, 0, 0)
      old.state = LOOSE; old.spin = old.clock = old.turn = 0
    }
    this.pack = o
    o.state = WORN
    if (!this.slots) this.chosen = 0
    else if (held) {
      if (this.slots[this.chosen]) this.chosen = this.slots.indexOf(null)
      this.slots[this.chosen] = held
    } else this.bring(eye)
    this.signal(CUE.equip)
  }
  // Put it down a step ahead with everything in it, except what the paw holds.
  unpack(walker, look) {
    const o = this.pack
    if (this.held && o.slots) this.slots[this.chosen] = null
    this.pack = null
    for (const far of [0.7, 0.45, 0.2, 0]) {
      o.at.set(walker.x + look.x * far, 0, walker.z + look.z * far)
      o.at.y = max(ground(o.at.x, o.at.z, walker.foot), walker.foot) + o.radius + 0.12
      if (!blocked(o.at, o.radius, this.walls)) break
    }
    o.speed.set(0, 0, 0)
    o.state = LOOSE
    o.spin = o.clock = o.turn = 0
    this.signal(CUE.drop)
  }
  // Another slot, as with the number keys or the wheel.
  choose(n, eye) {
    const { held } = this
    if (n === this.chosen) return
    if (held?.line?.out) { this.signal(CUE.busy); return }
    if (held) { this.rest(held); held.state = STOWED }
    this.charge = 0; this.charging = false
    this.chosen = n
    this.bring(eye)
    this.signal(CUE.swap)
  }
  // Stop using a thing, for instance because it leaves the paw.
  rest(o) {
    if (o.on) { o.on = false; if (KINDS[o.kind].use.ends) this.signal(CUE.stop) }
    o.line?.coil()
  }
  drop() { this.release(vec(0, 0, 0)); this.signal(CUE.drop) }

  // F: eat it, switch it on or off, or keep it going while the key is down.
  apply(o, press, walker) {
    const { use } = KINDS[o.kind]
    if (use?.does === 'eat') {
      if (press.use && o.bites < use.bites) { o.bites++; this.signal(CUE.bite) } else if (press.use) this.signal(CUE.dull)
      return
    }
    // Nobody runs with binoculars at their eyes.
    const wish = !use || o.line ? false : use.does === 'hold' ? !!press.using : press.use ? !o.on : o.on && !(KINDS[o.kind].zoom && walker.sprint)
    if (o.line && press.use && this.edge) { o.line.lower(this.edge); this.signal(CUE.cast); return }
    if (wish !== o.on) { o.on = wish; this.signal(wish ? CUE.start : CUE.stop) } else if (press.use && (!use || o.line)) this.signal(CUE.dull)
  }
  // The rope is out: pull it in, or climb where it caught.
  tend(o, walker, press) {
    const { line } = o
    if (line.hang) {
      if (press.interact || press.use || walker.climb || walker.tumble || walker.dive || walker.ride) { line.coil(); o.on = false; this.signal(CUE.store) }
      return
    }
    // A friend has the other end: then the key takes the rope out of its teeth.
    if (press.interact && line.to) { line.coil(); o.on = false; this.signal(CUE.store); return }
    if (press.interact) {
      if (walker.climb) walker.climb = null
      else if ((walker.climb = line.climbable(walker))) this.signal(CUE.climb)
      else this.signal(CUE.dull)
    }
    const pull = !!press.using && !walker.climb
    if (pull && !line.pulling) this.signal(CUE.start)
    o.on = line.pulling = pull
  }
  reel(line, walker) {
    const { end } = line, { held } = this
    flight(line, this.walls, walker.foot, cue => this.signal(cue))
    const back = line.tick(held.at, walker.climb, this.walls, vec(walker.x, held.at.y, walker.z))
    if (line.hook && line.strain > 0.55) { line.loosen(held.at); end.state = LOOSE; line.hauled = Math.max(line.hauled, 0.01); this.signal(CUE.loose) }
    if (back) { line.coil(); held.on = false; this.signal(CUE.store) }
  }

  take(o, eye, look, up, right) {
    if (o.worn) { this.equip(o, eye); return }
    const slot = this.room, d = o.at.clone().sub(eye)
    if (slot < 0) { this.signal(CUE.full); return }
    if (this.held) { this.slots[slot] = o; o.state = STOWED }
    else {
      this.start.set(d.dot(right), d.dot(up), d.dot(look))
      this.clear.copy(o.at)
      this.grasp(o)
    }
    this.signal(CUE.take)
  }

  // press: { interact, drop, down, up, use, lost, calm } - what the player did since last frame,
  // `calm` only ends a throw that was being wound up,
  // and `using`, true for as long as the use key is down. With a backpack also `slot`, the one
  // to choose, `turn`, how many further, and `unpack`.
  update(walker, aspect, dt, press = {}) {
    const time = Math.min(dt, 0.1), { items, walls } = this, all = things(items)
    const s = Math.sin(walker.yaw), c = Math.cos(walker.yaw), sp = Math.sin(walker.pitch), cp = Math.cos(walker.pitch)
    const look = vec(s * cp, sp, -c * cp), up = vec(-s * sp, cp, c * sp), right = vec(c, 0, s)
    const eye = vec(walker.x, walker.eye, walker.z)
    if (press.calm) { this.charge = 0; this.charging = false }
    const busy = this.charging
    this.edge = this.held?.line && !this.held.line.out ? this.brink(walker) : null   // where a rope could be let down
    if (this.pack && !press.lost) {
      const n = this.slots?.length ?? 0
      if (press.unpack) this.held?.line?.out ? this.signal(CUE.busy) : this.unpack(walker, look)
      else if (n && (press.slot >= 0 || press.turn)) this.choose(press.slot >= 0 ? min(press.slot, n - 1) : (((this.chosen + press.turn) % n) + n) % n, eye)
    }
    if (this.held) {
      const o = this.held
      // Without a pocket a thing falls when the player looks away from the page.
      if (press.lost && this.slots) { this.rest(o); this.charge = 0; this.charging = false; walker.climb = null }
      else if (press.drop || press.lost) { this.drop(); walker.climb = null }
      else if (o.line?.out) this.tend(o, walker, press)
      else {
        if (press.down) this.charging = true
        if (this.charging && press.up) {
          // Straight ahead, tipped ten degrees up.
          const speed = look.clone().multiplyScalar(0.98481).addScaledVector(up, 0.17365).multiplyScalar(3 + 6 * this.charge)
          if (o.line) {
            // One end flies, the other stays in the paws. It comes from the side, so it is
            // aimed at what the eye looks at a few steps away.
            const pace = speed.length(), aim = eye.clone().addScaledVector(look, 3).sub(o.at).normalize()
            o.line.cast(o.at, aim.multiplyScalar(0.98481).addScaledVector(up, 0.17365).multiplyScalar(pace), LOOSE)
            this.charge = 0; this.charging = false
            this.signal(CUE.cast)
          } else {
            this.release(speed)
            this.signal(CUE.throw)
          }
        } else if (this.charging) this.charge = Math.min(1, this.charge + time)
        else if (press.interact) {
          if (this.fits === 1) {
            this.rest(o)
            o.slot = stored(items, this.socket)
            o.socket = this.socket
            o.from.copy(o.at)
            o.state = AWAY
            o.clock = 0
            this.empty()
            this.signal(CUE.store)
          } else if (this.near) this.take(this.near, eye, look, up, right)
          else if (this.fits === 2) this.signal(CUE.refuse)
          else this.drop()
        } else this.apply(o, press, walker)
      }
    } else if (press.interact && !busy && this.near) {
      this.take(this.near, eye, look, up, right)
    }

    const line = this.held?.line
    this.spare += time
    while (this.spare >= 1 / 60) {
      this.spare -= 1 / 60
      all.each(o => {
        if (o.state === LOOSE) {
          let thud = 0
          for (let k = 0; k < 4 && o.state === LOOSE; k++) thud = Math.max(thud, fly(o, walls))
          if (thud > 1) this.signal(CUE.thud)
          return false
        }
        if (o.state === REST) return settle(o)
        if (o.state !== AWAY) return true
        o.clock += 1 / 60
        slide(o)
        return o.clock > 0.4
      })
      if (line?.out) this.reel(line, walker)
    }

    // The hand: in eye space, pulled back along its ray when something is in the way.
    if (this.held) {
      this.clock += time
      const t = smooth(this.clock / 0.2)
      // A rope that is out is held in front, between both paws.
      const goal = line?.out ? vec(0.045, -0.15, 0.64) : vec(aspect < 1 ? 0.29 * aspect : 0.3, -0.25 + 0.05 * this.charge, 0.6 - 0.12 * this.charge)
      const rel = this.start.clone().lerp(goal, t)
      let found = false
      for (let k = 0; k < 7 && !found; k++) {
        const q = 1 - k * 0.1
        const p = eye.clone().addScaledVector(right, rel.x * q).addScaledVector(up, rel.y * q).addScaledVector(look, rel.z * q)
        if (t < 1 || line?.out || !blocked(p, this.held.radius, walls)) {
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
    if (this.held) for (let k = 0; k < 2 && !line?.out; k++) {
      const n = stored(items, k), p = slot(k, Math.min(2, n)).add(vec(0, 0.03, 0)), f = facing(eye, look, p, 0.866)
      if (f > best && seen(eye, p, walls)) {
        best = f
        this.socket = k
        this.fits = n < 3 && KINDS[this.held.kind].stores === k ? 1 : 2
      }
    }
    // A full paw can still put something on the back, and a backpack takes more.
    if (!line?.out && !this.fits) {
      const far = []
      const reach = o => {
        const x = o.at.x - eye.x, y = o.at.y - eye.y, z = o.at.z - eye.z
        if (x * x + y * y + z * z > 2.25) return
        if (o.worn ? this.pack?.kind === o.kind : this.held && !this.slots) return
        const away = o.state === AWAY
        const top = !away || (o.clock > 0.3 && o.slot === stored(items, o.socket) - 1)
        if (!(o.state === REST || away) || !top) return
        const f = facing(eye, look, o.at, 0.7071)
        if (f > -1) far.push([f, o])
      }
      all.roused.forEach(reach); all.around(eye.x, eye.z, 1.5, reach)
      // On a full shelf only the few nearest to the middle are worth a second look.
      far.sort((a, b) => b[0] - a[0] || a[1].index - b[1].index)
      this.near = far.slice(0, 12).find(([, o]) => seen(eye, o.at.clone().add(vec(0, 0.03, 0)), walls))?.[1] ?? null
    }

    walker.chute = this.wears === 'chute'
  }
}
