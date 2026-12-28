import { Quaternion, Vector3 } from 'three'
import { clamp, ground, keep, pool, shore, slope, smooth } from '../world/terrain.js'
import { terra } from '../world/plan.js'
import { topAt, wayOut } from '../world/blocks.js'
import { AFLOAT, along } from './walker.js'
import { mounting, sample } from './mount.js'

// Things to ride: the steel truck and the plane. A ride's own square looks along -z, with x to
// the right, just as a walker does. Each one is worked out in small ticks, by whoever drives it.
const { sin, cos, tan, tanh, abs, min, max, hypot, atan2, sign, exp, random, PI } = Math
const G = 9.8, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), one = new Quaternion(), v = new Vector3(), level = new Quaternion()
export const near = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a }

// How well tyres hold on each ground, and how much it slows them down.
export const GRIP = { road: 1, paving: 0.95, earth: 0.66, sand: 0.5, grass: 0.52, snow: 0.3, water: 0.3, rock: 0.72 }
export const DRAG = { road: 0.3, paving: 0.35, earth: 0.8, sand: 2.3, grass: 1.3, snow: 1.8, water: 3.6, rock: 0.9 }
const SOFT = { earth: 1, sand: 1, grass: 0.8, snow: 0 }        // where mud comes from

class Ride {
  constructor(kind, name, walls, home, seats) {
    Object.assign(this, { kind, name, walls, home, seats })
    this.who = seats.map(() => null)       // who sits where: 'me', a friend's id, or nobody
    this.turn = new Quaternion()
    this.events = []                        // what happened, for eyes and ears: [name, x, y, z, how hard]
    this.beside = []; this.asked = [1e9, 0] // walls near by, looked up again every few metres
    this.spare = 0; this.left = 0           // time since somebody last sat in it
    this.reset()
  }
  reset() {
    const [x, z, yaw] = this.home
    Object.assign(this, { x, z, yaw, y: ground(x, z), vx: 0, vz: 0, vy: 0, spin: 0, pitch: 0, roll: 0, calm: 0 })
    this.asked[0] = 1e9
    this.pose()
  }
  pose() { this.turn.setFromAxisAngle(Y, -this.yaw).multiply(one.setFromAxisAngle(X, this.pitch)).multiply(one.setFromAxisAngle(Z, -this.roll)) }
  // A point of the ride, in the valley.
  spot(x, y, z) { v.set(x, y, z).applyQuaternion(this.turn); return [this.x + v.x, this.y + v.y, this.z + v.z] }
  // And the other way round: where something in the valley is, seen from the ride.
  local(x, y, z) { v.set(x - this.x, y - this.y, z - this.z).applyQuaternion(one.copy(this.turn).conjugate()); return [v.x, v.y, v.z] }
  // How it leans, without which way it looks.
  leaning(q) { return q.copy(this.turn).multiply(one.setFromAxisAngle(Y, this.yaw)) }
  get speed() { return this.vx * sin(this.yaw) - this.vz * cos(this.yaw) }
  get mine() { return this.who[0] === 'me' }
  happen(name, hard = 1, at = [this.x, this.y + 0.6, this.z]) { this.events.push([name, ...at, hard]) }
  // Doors: walk up from any side, the first free seat is offered.
  doors() {
    const seat = this.who.indexOf(null)
    if (seat < 0 || this.gone || this.flying || this.loose || this.wreck || abs(this.speed) > 2.5) return []
    return this.entries.map(([x, z]) => ({ at: this.spot(x, 0.2, z), reach: 1.35, seat, word: seat ? 'Ride along' : this.word }))
  }
  // Where one can get out: beside the seat, or wherever there is room. In the lake one swims;
  // with no room at all one climbs onto the roof.
  exit(seat) {
    // Behind the plane's wings, not with the nose in them.
    const [sx, , z0] = this.seats[seat], sz = this.kind === 'plane' ? max(z0, 1.2) : z0, w = this.half + 0.42, [hx, hz] = keep(this.x, this.z), inside = hypot(hx - this.x, hz - this.z) < 2
    const places = [[sx < 0 ? -w : w, sz], [sx < 0 ? w : -w, sz], [-w, 1.2], [w, 1.2], [-w, -1.2], [w, -1.2], [0, this.long + 0.5], [0, -this.long - 0.5]]
    for (const most of [1.2, 2.4]) for (const [x, z] of places) {
      const [px, , pz] = this.spot(x, 0, z), at = keep(px, pz)
      if (inside && (at[0] !== px || at[1] !== pz)) continue
      let foot = ground(px, pz)
      if (shore(px, pz) < 1.25) foot = max(foot, pool(px, pz) - AFLOAT)
      let free = abs(foot - this.y) < most
      this.look(px, pz)
      for (const b of this.walls.blocks?.near(px, pz) ?? []) if (wayOut(b, px, pz, 0.28) && b[4] < foot + 0.95) { const top = topAt(b, px, pz); if (top < foot + 0.34) foot = max(foot, top); else free = false }
      for (const w of this.beside) { const dx = px - w[0], dz = pz - w[1], t = along(dx, dz, w[2], w[3]); if (hypot(dx - w[2] * t, dz - w[3] * t) < abs(w[4]) + 0.28 && w[5] + t * w[6] > foot + 0.1) free = false }
      if (free) return [px, foot, pz]
    }
    return [this.x, this.y + this.roof + 0.05, this.z]
  }
  look(x, z) {
    if (hypot(x - this.asked[0], z - this.asked[1]) < 2.5) return
    this.asked = [x, z]; this.beside = []
    const w = this.walls
    for (let a = 0; a < w.length; a += 7) if (w[a + 4] > 0 && abs(w[a] - x) < 9 && abs(w[a + 1] - z) < 9) this.beside.push(w.subarray(a, a + 7))
  }
  // How high something carries a wheel at a place: the ground, a floor, a low stone or log.
  carries(x, z, y, step = 0.36) {
    let floor = ground(x, z)
    for (const b of this.walls.blocks?.near(x, z) ?? []) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) { const top = topAt(b, x, z); if (top < y + step && top > floor) floor = top }
    for (const w of this.beside) { const dx = x - w[0], dz = z - w[1], t = along(dx, dz, w[2], w[3]), top = w[5] + t * w[6]; if (top < y + step && top > floor && hypot(dx - w[2] * t, dz - w[3] * t) < w[4]) floor = top }
    return floor
  }
  // Every way out of what a round part of it is stuck in: [x, z, how far] each.
  *hits(x, z, r, low, high) {
    for (const b of this.walls.blocks?.near(x, z) ?? []) if (b[4] < high && topAt(b, x, z) > low) { const out = wayOut(b, x, z, r); if (out) yield out }
    for (const w of this.beside) {
      const dx = x - w[0], dz = z - w[1], t = along(dx, dz, w[2], w[3]), u = dx - w[2] * t, k = dz - w[3] * t, d = hypot(u, k) || 1e-4
      if (d < w[4] + r && w[5] + t * w[6] > low) yield [u / d, k / d, w[4] + r - d]
    }
    for (const other of this.others ?? []) if (other !== this && !other.gone && abs(other.y - this.y) < 1.6) {
      const c = other.long - other.half, u = sin(other.yaw) * c, k = -cos(other.yaw) * c, dx = x - other.x, dz = z - other.z, t = along(dx, dz, u, k), a = dx - u * t, b = dz - k * t, d = hypot(a, b) || 1e-4
      if (d < other.half + r) yield [a / d, b / d, other.half + r - d]
    }
  }
  update(dt, input) {
    this.spare += min(dt, 0.1)
    while (this.spare >= 1 / 120) { this.tick(1 / 120, input); this.spare -= 1 / 120 }
    this.pose()
  }
}

// ---- The truck -------------------------------------------------------------------
const WHEELS = [[-0.8, -1.38], [0.8, -1.38], [-0.8, 1.38], [0.8, 1.38]]
export const TYRE = 0.4
const HOLD = G / (4 * 0.13), DAMP = 2, TOP = 17
export class Truck extends Ride {
  constructor(walls, home) {
    super('truck', 'Steel truck', walls, home, [[-0.42, 0.62, 0.15], [0.42, 0.62, 0.15], [-0.42, 0.72, 1.45], [0.42, 0.72, 1.45]])
    this.word = 'Drive'; this.half = 0.95; this.long = 2.25; this.tall = 1.6; this.roof = 1.3
    this.entries = [[-1.25, 0.1], [1.25, 0.1], [-1.25, 1.5], [1.25, 1.5], [0, 2.6]]
    this.view = { far: 5.6, high: 1.75 }
  }
  reset() {
    Object.assign(this, { wheel: 0, gas: 0, mud: 0, wet: 0, slip: 0, whirl: 0, lit: 0, tipping: 0, rolling: 0, on: 4, rolled: [0, 0], sag: [0, 0, 0, 0], floor: ['road', 'road', 'road', 'road'] })
    super.reset()
  }
  tick(h, { gas = 0, steer = 0, brake = 0 } = {}) {
    const awake = gas || steer || hypot(this.vx, this.vz, this.vy) > 0.02 || abs(this.spin) + abs(this.tipping) + abs(this.rolling) > 0.02
    if (awake) this.calm = 0; else if ((this.calm += h) > 1) return
    this.look(this.x, this.z)
    const s = sin(this.yaw), c = cos(this.yaw)
    let fore = this.vx * s - this.vz * c, side = this.vx * c + this.vz * s
    this.gas = gas
    // At speed the wheels turn less far; that keeps it on the road.
    const lock = steer * 0.6 / (1 + max(0, abs(fore) - 3) * 0.13)
    this.wheel += clamp(lock - this.wheel, -h * 3.2, h * 3.2)

    // Four springs carry it. In deep water it floats, more or less.
    let lift = 0, tip = 0, lean = 0, on = 0, hold = 0, drag = 0, afloat = 0
    const high = [0, 0, 0, 0]
    for (let i = 0; i < 4; i++) {
      const [a, b] = WHEELS[i], x = this.x + a * c - b * s, z = this.z + a * s + b * c, body = this.y - b * sin(this.pitch) - a * sin(this.roll)
      let floor = this.carries(x, z, body), what = terra(x, z)
      if (shore(x, z) < 1.25) { const deck = pool(x, z) - 0.62; if (deck > floor) { floor = deck; afloat++ } if (pool(x, z) < floor + 0.04) what = 'sand' }
      this.floor[i] = what; high[i] = floor
      let press = floor - body
      if (press > 0.34) { this.y += (press - 0.34) * 0.5; press = 0.34; if (this.vy < 0) this.vy *= 0.6 }
      const was = this.sag[i]; this.sag[i] = max(-0.16, press)
      if (press <= -0.13) continue
      const force = clamp(HOLD * (press + 0.13) + DAMP * (this.sag[i] - was) / h, 0, 26)
      lift += force; tip -= force * b; lean -= force * a; on++
      hold += GRIP[what]; drag += DRAG[what]
    }
    const landed = on && !this.on && this.vy < -2.4
    this.on = on; this.afloat = afloat
    hold /= on || 1; drag /= on || 1
    const mu = afloat > 2 ? 0.12 : hold, share = on / 4, held = mu * G * share
    this.vy += (lift - G) * h; this.y += this.vy * h

    // The engine turns all four wheels. Ask for more than the ground gives and they spin.
    const fast = abs(fore), stopping = gas * fore < 0 && fast > 0.4 || brake, want = stopping ? 0 : gas > 0 ? 8.6 * gas * (1 - (max(0, fore) / TOP) ** 2) : 5.5 * gas * max(0, 1 + min(0, fore) / 6.5)
    let push = clamp(want, -held, held)
    this.slip = on && !stopping ? smooth((abs(want) / max(0.4, held) - 0.85) / 0.9) * abs(gas) : brake && fast > 2 ? 0.6 : 0
    if (afloat > 2) push = clamp(want, -1.2, 1.2)
    const slow = stopping ? min(held * (brake ? 0.75 : 0.95), 9) : 0
    // Hills pull; standing still, the brakes hold unless it is too steep.
    const front = (high[0] + high[1]) / 2, rear = (high[2] + high[3]) / 2, rise = (front - rear) / 2.76, bankup = ((high[1] + high[3]) - (high[0] + high[2])) / 3.2
    const pull = -G * share * rise / hypot(1, rise), slide = -G * share * bankup / hypot(1, bankup)
    let a = push + pull, still = (drag * share + slow) * h
    if (!gas && fast < 0.6 && abs(pull) < held * 0.9) still += abs(pull) * h + 0.03
    fore += a * h
    fore = abs(fore) < still ? 0 : fore - sign(fore) * still
    fore -= fore * fast * (0.004 + 0.02 * afloat) * h

    // Front and rear tyres push sideways, up to what the ground can hold: past that it drifts.
    if (on) {
      const base = max(abs(fore), 1.6), dir = fore < -0.3 ? -1 : 1, spun = this.slip
      const f = -held / 2 * tanh(7 * (atan2(side + this.spin * 1.38, base) - this.wheel * dir)), r = -held / 2 * (brake ? 0.35 : 1 - 0.42 * spun) * tanh(8 * atan2(side - this.spin * 1.38, base))
      const kin = smooth((fast - 0.4) / 2.4)
      side += (f * cos(this.wheel) + r) * h * 1 + slide * (abs(slide) > held * 0.8 || fast > 1 ? 1 : 0.1) * h
      this.spin += (f - r) * 1.38 / 2.3 * h
      // Hardly rolling, it simply follows its front wheels.
      const follow = fore * tan(this.wheel) / 2.76, k = (1 - kin) * min(1, h * 14)
      this.spin += (follow - this.spin) * k; side -= side * k
      this.spin -= this.spin * 0.35 * h
    } else this.spin -= this.spin * 0.1 * h
    this.drift = abs(side)
    this.vx = fore * s + side * c; this.vz = -fore * c + side * s

    // The body nods, squats and leans on its springs.
    this.tipping += (tip / 2.1 + (a - (stopping ? sign(fore) * slow : 0)) * share * 0.32 - this.tipping * (on ? 1.2 : 0.4)) * h
    this.rolling += (lean / 0.95 - this.spin * fore * 0.5 * share - this.rolling * (on ? 1.4 : 0.4)) * h
    this.pitch = clamp(this.pitch + this.tipping * h, -0.85, 0.85); this.roll = clamp(this.roll + this.rolling * h, -0.7, 0.7)
    if (abs(this.pitch) === 0.85) this.tipping = 0
    if (abs(this.roll) === 0.7) this.rolling = 0
    if (!on) { this.pitch -= this.pitch * 0.5 * h; this.roll -= this.roll * 0.8 * h }
    this.yaw = near(this.yaw + this.spin * h)
    this.x += this.vx * h; this.z += this.vz * h
    this.bump()

    // Wheels, mud and water.
    const spinning = fore + sign(gas) * this.slip * 9
    this.rolled[0] += fore * h / TYRE; this.rolled[1] += (stopping && brake ? 0 : spinning) * h / TYRE
    this.whirl += (abs(spinning) - this.whirl) * min(1, h * 6)
    const soft = this.floor.reduce((n, f) => n + (SOFT[f] ?? 0), 0) / 4
    this.mud = clamp(this.mud + soft * share * this.whirl * 0.0021 * h * (1.2 - this.mud) - (afloat ? 0.16 : this.floor.includes('water') ? 0.09 * min(1, 0.3 + fast) : this.floor.includes('snow') ? 0.004 * fast : 0) * h, 0, 1)
    if (landed) this.happen('land', min(1.5, -this.vy / 5))
  }
  bump() {
    const [kx, kz] = keep(this.x, this.z, 1.2)
    const out = []
    if (kx !== this.x || kz !== this.z) { const dx = kx - this.x, dz = kz - this.z, d = hypot(dx, dz); out.push([dx / d, dz / d, d, 0, 0]) }
    const s = sin(this.yaw), c = cos(this.yaw)
    for (const b of [-1.3, 0, 1.3]) {
      const rx = -b * s, rz = b * c
      for (const hit of this.hits(this.x + rx, this.z + rz, this.half, this.y + 0.36, this.y + 1.5)) out.push([...hit, rx, rz])
    }
    // A bank too steep to drive up is a wall for its nose, its tail and its flanks.
    for (const [a, b] of [[-0.7, -2.15], [0.7, -2.15], [-0.7, 2.15], [0.7, 2.15], [-0.92, 0], [0.92, 0]]) {
      const [px, py, pz] = this.spot(a, 0.62, b), deep = ground(px, pz) - py
      if (deep <= 0) continue
      const [u, w] = slope(px, pz), steep = hypot(u, w)
      if (steep > 0.3) out.push([-u / steep, -w / steep, min(0.3, deep / steep), px - this.x, pz - this.z])
    }
    for (const [nx, nz, deep, rx, rz] of out) {
      this.x += nx * (deep + 1e-4) * 0.6; this.z += nz * (deep + 1e-4) * 0.6
      const hit = (this.vx - this.spin * rz) * nx + (this.vz + this.spin * rx) * nz
      if (hit >= 0) continue
      const arm = -rz * nx + rx * nz, j = -hit * 1.25 / (1 + arm * arm / 2.3)
      this.vx += j * nx; this.vz += j * nz; this.spin += arm * j / 2.3
      if (hit < -1.6) this.happen('crash', min(1.4, -hit / 9), [this.x + rx - nx, this.y + 0.7, this.z + rz - nz])
    }
  }
  // A friend drives it: what follows from where it is, for eyes and ears.
  ghost(dt) {
    const s = sin(this.yaw), c = cos(this.yaw), fore = this.speed
    this.rolled[0] += fore * dt / TYRE; this.rolled[1] += (fore + sign(this.gas) * this.slip * 9) * dt / TYRE
    this.drift = abs(this.vx * c + this.vz * s); this.on = 0
    WHEELS.forEach(([a, b], i) => {
      const x = this.x + a * c - b * s, z = this.z + a * s + b * c, high = this.y - b * sin(this.pitch) - a * sin(this.roll) - ground(x, z)
      this.floor[i] = terra(x, z)
      this.sag[i] = clamp(-high, -0.16, 0.12)
      if (high < 0.13) this.on++
    })
  }
  // For friends: everything that shows.
  pack() { return [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.wheel, this.whirl, this.mud, this.slip, this.gas, this.lit] }
  unpack(a) { [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.wheel, this.whirl, this.mud, this.slip, this.gas, this.lit] = a }
}

// ---- The plane ----------------------------------------------------------------------
// It flies where one looks: the nose follows the eyes, the wings lean by themselves.
const LIFTS = 10.5, STALL = 7.6
export const CEILING = 95, RIM = 200
// What of it can touch something: x, y, z, how round, and whether it may (wheels, belly, tail).
const PARTS = [
  [-0.62, 0.26, -0.95, 0.26, 1], [0.62, 0.26, -0.95, 0.26, 1], [0, 0.62, 2.74, 0.1, 1], [0, 0.95, 0.2, 0.45, 1], [0, 0.95, -2, 0.5, 0], [0, 1.5, 2.55, 0.15, 0],
  [-2.85, 0.76, -0.35, 0.12, 0], [2.85, 0.76, -0.35, 0.12, 0], [-3.35, 1.98, -0.55, 0.12, 0], [3.35, 1.98, -0.55, 0.12, 0], [0, 2, -0.55, 0.15, 0]
]
const SITS = 0.7                       // how deep it lies in water
const SCRAPE = 1, HARD = 5.5, BRUTAL = 14 // how fast it may hit something: nothing, a knock, a crash
export const DENTS = 3                 // so many crashes and it is a wreck
export class Plane extends Ride {
  constructor(walls, home) {
    super('plane', 'Red biplane', walls, home, [[0, 0.84, 0.62], [0, 0.84, -0.42]])
    this.word = 'Fly'; this.half = 0.62; this.long = 2.6; this.tall = 2.1; this.roof = 1.35
    this.entries = [[-1, 0.7], [1, 0.7], [-1.1, -0.4], [1.1, -0.4]]
    this.view = { far: 8.2, high: 1.9 }
  }
  reset() {
    Object.assign(this, { power: 0, blades: 0, flying: false, loose: false, path: 0, s: 0, dents: 0, sore: 0, mending: 0, afloat: 0, slips: 0, gone: false, flaps: [0, 0, 0], stall: 0, whirls: [0, 0, 0], shaken: 0, prop: 0, ache: 0 })
    super.reset()
    this.pitch = 0.15; this.y -= 0.95 * sin(0.15); this.pose()
  }
  get speed() { return this.s }
  get wreck() { return this.dents >= DENTS ? 1 : 0 }
  tick(h, { gas = 0, steer = 0, aim = null, brake = 0 } = {}) {
    if (this.wreck) aim = null
    if (!this.loose) this.ache = max(0, this.ache - h)
    this.sore = max(0, this.sore - (this.loose ? 0 : h)); this.shaken = max(0, this.shaken - h)
    if (this.loose) { this.tumble(h); return }
    this.power = aim ? clamp(this.power + gas * h * 0.6, 0, 1) : max(0, this.power - h * 0.5)
    this.blades += (max(this.power, aim ? 0.16 : 0) - this.blades) * min(1, h * 1.8)
    if (!this.flying && !this.power && abs(this.s) < 0.01 && !aim && !this.vy && !this.slips && this.calm > 1) { this.s = 0; this.mend(h); return }
    this.look(this.x, this.z)
    const off = aim ? near(aim.yaw - this.yaw) : 0
    if (this.flying) this.fly(h, off, aim, steer); else this.roam(h, off, gas, steer, brake, aim)
    this.vx = this.s * cos(this.path) * sin(this.yaw); this.vz = -this.s * cos(this.path) * cos(this.yaw)
    this.pose()
    if (this.flying) this.strike(); else this.nudge()
    if (!this.loose) this.bump()
    // A knock turns it and pushes it, perhaps into the hill beside it: out of that at once.
    if (this.loose || this.flying) { this.pose(); this.clear(SITS); return }
    // On rough ground it leans on a wing tip or its tail, rather than sinking in.
    const up = this.buried(SITS)
    if (up > 0.01) { this.y += up; this.prop += up } else if (!this.calm) this.prop = max(0, this.prop - h * 0.5)
  }
  // A dented engine pulls less.
  get pull() { return this.power * (1 - 0.13 * this.dents) }
  // On its wheels, or on the water like a duck.
  roam(h, off, gas, steer, brake, aim) {
    const { x, z } = this, what = terra(x, z), bed = this.rests(x, z), land = this.carries(x, z, this.y, 0.5), flat = bed > ground(x, z) + 0.1, [u, w] = flat ? [0, 0] : slope(x, z), s = sin(this.yaw), c = cos(this.yaw), up = u * s - w * c
    this.afloat = bed > land + 0.02 ? 1 : 0
    this.s += (this.pull * 4.4 - (0.012 + 0.3 * this.afloat) * this.s * abs(this.s) - G * up / hypot(1, up) * 0.8) * h
    const stop = (0.3 + (this.afloat ? 0.5 : (DRAG[what] ?? 1) * 0.5) + (gas < 0 || brake || !aim ? this.afloat ? 1 : 4 : 0) * (this.power < 0.05 ? 1 : 0)) * h
    this.s = abs(this.s) < stop ? 0 : this.s - sign(this.s) * stop
    this.spin += (clamp(off * 1.3 + steer * 0.6, -1, 1) * min(1, abs(this.s) / 2.5) * 1.1 - this.spin) * min(1, h * 6)
    this.yaw = near(this.yaw + this.spin * h)
    const level = smooth((this.s - 4) / 4), k = min(1, h * 6), tilt = this.wreck ? 0.26 : 0
    this.path = atan2(up, 1)
    // It stands on what is under its wheels, its tail and its lower wing.
    const high = (a, b) => ground(this.x + c * a + s * b, this.z + s * a - c * b), nose = flat || this.afloat ? 0 : atan2(high(0, 0.95) - high(0, -2.7), 3.65), bend = flat || this.afloat ? 0 : atan2(high(1.6, 0.4) - high(-1.6, 0.4), 3.2)
    this.pitch += (nose + (this.afloat || this.wreck ? 0.02 : 0.15) * (1 - level) - this.pitch) * k; this.roll += (tilt - bend - this.roll) * k
    // Too steep to stand on: it slides down.
    const steep = hypot(u, w)
    this.slips = steep > 0.75 && !this.afloat ? min(6, this.slips + (steep - 0.6) * 5 * h) : max(0, this.slips - 9 * h)
    if (this.slips && steep) { const k = this.slips / steep / hypot(1, steep) * h; this.x -= u * k; this.z -= w * k }
    const flatly = this.s * cos(this.path) * h
    this.x += s * flatly; this.z -= c * flatly
    // It rests on its wheels and its tail, falls when the ground falls away, and bobs up in water.
    const at = this.rests(this.x, this.z) - 0.95 * sin(this.pitch - this.path) + this.prop
    if (this.y > at + 0.004) { this.vy -= G * h; this.y += this.vy * h }
    if (this.y <= at) { if (this.vy < -3) this.happen('land', 0.6); this.vy = 0; this.y += (at - this.y) * (this.afloat ? min(1, h * 5) : 1) }
    this.calm = this.y - at < 0.005 && abs(at - this.y) < 0.005 && !this.s && !this.slips && abs(this.roll - tilt + bend) < 0.01 ? this.calm + h : 0
    if (this.y - at > 0.9) { this.flying = true; this.path = atan2(this.vy, max(1, this.s)); return }
    if (this.afloat || this.wreck) return
    if (this.s > LIFTS && (this.s > 15 || !aim || aim.pitch > -0.02)) { this.flying = true; this.path = max(0.06, this.path); this.happen('lift') }
  }
  fly(h, off, aim) {
    const floor = this.under(this.x, this.z), hold = clamp(this.s / 12, 0.3, 1), high = this.y - floor, edge = hypot(this.x, this.z)
    let turn = off, want = aim ? clamp(aim.pitch + 0.05, -1, 0.8) : -0.2
    // The mountains around are the end of the valley: it comes about by itself.
    this.edge = edge > RIM || abs(this.x) > 178 || abs(this.z) > 178
    if (this.edge) turn = clamp(near(atan2(-this.x, this.z) - this.yaw), -1, 1) * 1.6
    if (this.y > CEILING) want = min(want, (CEILING - this.y) * 0.06)
    // Close to the ground it levels out, so landing is a matter of less power.
    if (high < 6 && want < 0) want = max(want, -0.05 - high * 0.07)
    this.stall += ((this.s < STALL ? 1 : 0) - this.stall) * min(1, h * 5)
    want += (-0.6 - want) * this.stall * (high < 4 ? 0.3 : 1)
    const bank = clamp(turn * 1.7, -1.15, 1.15) * smooth(high / 2.5) * (this.shaken ? 0.4 : 1)
    this.rolling = (bank - this.roll) * 3.4 * hold
    this.roll += this.rolling * h
    this.spin = G * tan(clamp(this.roll, -1.2, 1.2)) / max(this.s, 9) * 1.15 + turn * 0.25 * (1 - smooth(high / 4))
    this.yaw = near(this.yaw + this.spin * h)
    const lift = clamp((want - this.path) * 2.6, -1.1, 0.95) * hold
    this.path += lift * h
    this.s = max(4, this.s + (this.pull * 7 - 0.0165 * this.s * this.s - 1.2 * this.roll * this.roll - G * 0.72 * sin(this.path)) * h)
    // Leaves and twigs hold it back.
    if (this.brushes()) { this.s = max(4, this.s - this.s * 1.1 * h); this.roll += sin(this.x * 5 + this.z * 7) * 1.6 * h; if ((this.rustle = (this.rustle ?? 0) - h) < 0) { this.rustle = 0.12; this.happen('leaves', min(1, this.s / 16), this.spot(0, 1, -1)) } }
    this.pitch = this.path + clamp(0.9 / max(this.s, 6) - 0.04, 0, 0.12) + 0.05 * lift + 0.02 * this.stall * sin(this.y * 9) + 0.02 * this.dents * sin(this.x + this.z)
    this.flaps = [clamp(this.rolling * 0.3, -0.5, 0.5), clamp(lift * 0.4, -0.5, 0.5), clamp(this.spin * 0.4, -0.5, 0.5)]
    const flat = this.s * cos(this.path)
    this.x += flat * sin(this.yaw) * h; this.z -= flat * cos(this.yaw) * h; this.y += this.s * sin(this.path) * h
  }
  brushes() { const { crowns } = this.walls; return !!crowns && (crowns.has(...this.spot(0, 1, -1.6)) || crowns.has(...this.spot(-2.6, 1.4, -0.5)) || crowns.has(...this.spot(2.6, 1.4, -0.5))) }
  under(x, z) { return max(this.carries(x, z, this.y, 0.5), shore(x, z) < 1 ? pool(x, z) : -99) }
  // Where its wheels come to rest: in the water it swims.
  rests(x, z) { return max(this.carries(x, z, this.y, 0.5), shore(x, z) < 1.25 ? pool(x, z) - SITS : -99) }
  // Which parts are in the ground now, or in the water: [how deep, normal, part, whether wet].
  // All of it out again, however it is twisted.
  clear(water) {
    for (let k = 0; k < 4; k++) {
      let worst = null
      for (const hit of this.touching(water)) if (hit[0] > (worst?.[0] ?? 0.01)) worst = hit
      if (!worst) return
      this.pushed = worst[1]; this.lifted(worst[0])
    }
    this.y += this.buried(water)
  }
  // How far up it would have to go to have no part under the ground.
  buried(water) { let up = 0; for (const [deep, n] of this.touching(water)) up = max(up, deep / n[1]); return up }
  *touching(water) {
    for (const part of PARTS) {
      const [x, y, z] = this.spot(part[0], part[1], part[2]), low = y - part[3], land = this.carries(x, z, low, 0.3), wet = shore(x, z) < 1 ? pool(x, z) - water : -99, floor = max(land, wet)
      if (low >= floor + part[3]) continue
      const [u, w] = wet > land || land > ground(x, z) + 0.05 ? [0, 0] : slope(x, z), l = hypot(u, w, 1)
      const deep = (floor - y) / l + part[3]
      if (deep > 0) yield [deep, [-u / l, 1 / l, -w / l], part, wet > land]
    }
  }
  // Whether something in the air came too near to the ground, and how it goes on.
  strike() {
    let worst = null, into = -99, push = 0
    const v = this.moves()
    for (const hit of this.touching(0)) {
      const n = hit[1], fast = -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2])
      if (hit[0] > push) { push = hit[0]; this.pushed = n }
      if (fast + (hit[2][4] ? 0 : 0.01) > into) { into = fast; worst = hit }
    }
    if (!worst) return
    // Rising already: only the last touch of the wheels.
    if (into < 0.05) { this.lifted(push); return }
    const [, n, part, wet] = worst, flat = hypot(n[0], n[2]) / n[1] < 0.6
    if (part[4] && flat && into < 4.6 && abs(this.roll) < 0.75) {
      // Down on its wheels. Too fast and it hops once more; on water it splashes and swims.
      if (wet) { this.flying = false; this.vy = 0; this.s *= 0.55; this.happen('splash', 0.7); return }
      if (into > 1.7) { this.lifted(push); this.path = min(0.12, into * 0.03); this.happen('touch', min(1, into / 4)); return }
      this.flying = false; this.vy = 0; this.happen('touch', 0.5)
      return
    }
    this.lifted(push)
    this.hit(n, into, part, wet)
  }
  lifted(deep) { const n = this.pushed; this.x += n[0] * deep; this.y += n[1] * deep; this.z += n[2] * deep }
  // How it moves, and moving another way from now on.
  moves() { const flat = this.s * cos(this.path); return [flat * sin(this.yaw), this.s * sin(this.path), -flat * cos(this.yaw)] }
  // It ran into something that looks `n`, so many metres a second: a scrape, a knock, or a crash.
  hit(n, into, part, wet = false) {
    if (into >= HARD) { this.crash(n, into, part, wet); return }
    const v = this.moves(), back = max(0, into) * (into > SCRAPE ? 1.35 : 1.02)
    v.forEach((k, i) => { v[i] = (k + n[i] * back) * (into > SCRAPE ? 0.88 : 0.999) })
    if (into > SCRAPE) { this.happen('crash', 0.25 + into / 9, this.spot(part[0], part[1], part[2])); this.roll += clamp(-part[0] * 0.12, -0.3, 0.3); this.shaken = 0.5 }
    const s = hypot(...v)
    if (s < 6.5) { this.thrown(v, into * 0.25, part); return }
    this.s = s; this.path = Math.asin(clamp(v[1] / s, -1, 1)); this.yaw = atan2(v[0], -v[2])
  }
  // A real crash bends it. It still flies after the first and after the second.
  crash(n = [0, 1, 0], into = 9, part = PARTS[4], wet = false) {
    const v = this.moves()
    if (!this.sore) {
      this.dents = min(DENTS, this.dents + (into > BRUTAL ? 2 : 1))
      if (this.wreck) this.happen('wreck')
    }
    this.sore = 1.5; this.ache = 5
    this.happen(wet ? 'splash' : 'crash', 1.4, this.spot(part[0], part[1], part[2]))
    v.forEach((k, i) => { v[i] = (k + n[i] * into * 1.3) * 0.5 })
    v[1] = clamp(v[1] + 1.6, 2.4, 5)
    this.thrown(v, into, part)
  }
  // Off balance: from here on it falls like any other thing.
  thrown(v, hard, part) {
    ;[this.vx, this.vy, this.vz] = v
    this.loose = true; this.flying = false; this.power = 0; this.s = 0; this.spin = 0; this.fallen = this.rested = 0
    const much = clamp(hard / 9, 0.1, 1.2), side = part[0] ? sign(part[0]) : random() < 0.5 ? -1 : 1
    this.whirls = [side * much * 2.4, -much * (1.5 + random()), -side * much * (2.5 + 2 * random())]
  }
  // A cartoon tumble that ends right side up: over the ground, down the hill, or on the water.
  tumble(h) {
    this.fallen += h; this.blades *= 1 - h * 1.5; this.stall = 0
    this.look(this.x, this.z)
    this.vy -= G * h
    this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h
    // It turns about its middle.
    this.pose()
    const mid = this.spot(0, 0.95, 0), [a, b, c] = this.whirls
    this.yaw = near(this.yaw + a * h); this.pitch = near(this.pitch + b * h); this.roll = near(this.roll + c * h)
    this.pose()
    const now = this.spot(0, 0.95, 0)
    this.x += mid[0] - now[0]; this.y += mid[1] - now[1]; this.z += mid[2] - now[2]
    let deep = 0, n = null, into = 0, wet = false
    for (const hit of this.touching(SITS)) { if (hit[0] > deep) { deep = hit[0]; n = hit[1]; wet = hit[3] } }
    if (n) {
      this.x += n[0] * deep; this.y += n[1] * deep; this.z += n[2] * deep
      into = -(this.vx * n[0] + this.vy * n[1] + this.vz * n[2])
      if (into > 0) { const j = into * (into > 1.5 ? 1.3 : 1); this.vx += n[0] * j; this.vy += n[1] * j; this.vz += n[2] * j }
      if (into > 2.5) { this.happen(wet ? 'splash' : 'land', min(1, into / 7)); this.whirls = this.whirls.map(k => k * 0.45) }
      this.rested = 0.25
    } else this.rested = max(0, this.rested - h)
    if (this.rested) {
      // Rubbing on the ground slows it down, and it comes to stand on its wheels.
      const s = sin(this.yaw), c = cos(this.yaw), [u, w] = wet ? [0, 0] : slope(this.x, this.z), fast = hypot(this.vx, this.vz), rub = min(fast, (wet ? 4 : 7.5) * h)
      if (fast) { this.vx -= this.vx / fast * rub; this.vz -= this.vz / fast * rub }
      const k = min(1, h * 5), nod = atan2(u * s - w * c, 1) + 0.1, lean = (this.wreck ? 0.26 : 0) - atan2(u * c + w * s, 1)
      this.whirls = this.whirls.map(k => k * (1 - 5 * h))
      this.pitch = near(this.pitch + near(nod - this.pitch) * k); this.roll = near(this.roll + near(lean - this.roll) * k)
      if (fast < 0.7 && abs(this.vy) < 1.2 && abs(near(lean - this.roll)) < 0.12 && abs(near(nod - this.pitch)) < 0.15 || this.fallen > 9) this.stands()
    }
    this.pose()
    if (this.loose) this.bump()
    this.clear(SITS)
  }
  stands() { this.loose = false; this.vx = this.vz = this.vy = this.s = this.spin = this.calm = 0; this.path = this.prop = 0; this.whirls = [0, 0, 0] }
  // Rolling along, its nose or a wing may meet a bank or a wall of rock.
  nudge() {
    for (const [deep, n, part, wet] of this.touching(SITS)) {
      const steep = hypot(n[0], n[2])
      if (part[4] || wet || steep < 0.3) continue
      const into = -(this.vx * n[0] + this.vz * n[2])
      if (into > HARD) { this.crash(n, into, part); return }
      this.x += n[0] / steep * deep; this.z += n[2] / steep * deep
      if (into > 0) this.stop(n, into, part)
    }
  }
  stop(n, into, part) {
    this.s = (this.vx + n[0] * into) * sin(this.yaw) - (this.vz + n[2] * into) * cos(this.yaw)
    this.power = min(this.power, 0.3)
    if (into > 1.2) this.happen('crash', 0.2 + into / 12, this.spot(part[0], part[1], part[2]))
  }
  // Trunks, houses, the truck.
  bump() {
    for (const part of [PARTS[4], PARTS[3], [0, 1, 2, 0.4], [-3.05, 1.35, -0.5, 0.33], [3.05, 1.35, -0.5, 0.33], [-1.6, 1.35, -0.5, 0.33], [1.6, 1.35, -0.5, 0.33]]) {
      const [px, py, pz] = this.spot(part[0], part[1], part[2])
      for (const [nx, nz, deep] of this.hits(px, pz, part[3], py - 0.35, py + 0.5)) {
        const n = [nx, 0, nz], v = this.loose ? [this.vx, this.vy, this.vz] : this.moves(), into = -(v[0] * nx + v[2] * nz)
        this.x += nx * (deep + 1e-4); this.z += nz * (deep + 1e-4)
        if (into <= 0) continue
        if (this.loose) { this.vx += nx * into * 1.3; this.vz += nz * into * 1.3; if (into > 2.5) this.happen('crash', 0.5) }
        else if (this.flying) this.hit(n, into, part)
        else if (into > HARD) this.crash(n, into, part)
        else { this.vx = v[0]; this.vz = v[2]; this.stop(n, into, part) }
        if (this.loose) return
      }
    }
    // On the ground the valley's edge holds it, unless it came down behind that.
    const [x, z] = keep(this.x, this.z, 2), far = hypot(x - this.x, z - this.z)
    if (!this.flying && far && far < 1.5) { this.x = x; this.z = z; this.s *= 0.9 }
  }
  // At home on the airfield somebody mends it.
  mend(h) {
    if (!this.dents || this.wreck || hypot(this.x - this.home[0], this.z - this.home[1]) > 30) { this.mending = 0; return }
    if ((this.mending += h) > 4) { this.dents = 0; this.mending = 0; this.happen('fresh') }
  }
  pack() { return [this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.s, this.power, this.blades, this.flying ? 1 : 0, this.loose ? 1 : 0, ...this.flaps, this.dents] }
  unpack(a) {
    const f = this.flaps
    ;[this.x, this.y, this.z, this.yaw, this.pitch, this.roll, this.vx, this.vz, this.s, this.power, this.blades, this.flying, this.loose, f[0], f[1], f[2], this.dents] = a
    this.flying = !!this.flying; this.loose = !!this.loose
    // Whoever takes it over from here starts with what can be seen.
    if (!this.flying && !this.loose) this.path = 0
  }
}

// ---- All of them, and who sits in them -----------------------------------------------
export const HOMES = { truck: [49, 107.2, -PI / 2], plane: [-50, 161, PI / 2] }
const AWAY = 150                       // seconds alone and out of sight before a ride goes home
const stand = (x, z) => max(ground(x, z), shore(x, z) < 1.25 ? pool(x, z) - AFLOAT : -99)
export class Rides {
  constructor(walls) {
    this.list = [new Truck(walls, HOMES.truck), new Plane(walls, HOMES.plane)]
    for (const r of this.list) r.others = this.list
    this.still = { yaw: 0, pitch: 0 }
    this.knocked = 0
    this.eyes = []                          // friends who may see what goes home
  }
  get(kind) { return this.list.find(r => r.kind === kind) }
  // Up to the door, over the sill, onto the seat: `way` is that path, see mount.js.
  board(walker, ride, seat) {
    if (ride.who[seat] !== null) return false
    ride.who[seat] = 'me'
    walker.ride = { seat, car: ride, yaw: walker.yaw, lean: new Quaternion(), grips: null, since: 0, still: 9, was: ride.yaw, sat: 0, way: null }
    walker.go[0] = walker.go[1] = walker.rise = 0
    walker.climb = null
    this.path(walker.ride, [walker.x, walker.foot, walker.z])
    this.place(walker)
    return true
  }
  // Out again, if it stands and there is room. Says why not, or nothing when one is on the way.
  leave(walker) {
    const { ride } = walker, { car, seat } = ride
    if (ride.way) return null
    if (car.loose) return 'Hold on!'
    if (car.flying) return 'Land first'
    if (abs(car.speed) > 5) return 'Slow down first'
    const at = car.exit(seat)
    this.path(ride, at, true)
    ride.goal = at; ride.grips = null
    return ''
  }
  path(ride, from, out = false) {
    const { car, seat } = ride
    // What there is to stand on beside it: ground, or water to swim in.
    const floor = (x, z) => { const [a, y, b] = car.spot(x, 0, z); return clamp(stand(a, b) - y, -1.6, 1.2) }
    ride.way = mounting(car, seat, car.local(...from), out, floor)
    ride.clock = 0; ride.gripped = null
  }
  // The feet are on the ground again.
  out(walker) {
    const { ride } = walker, { car, seat, goal, way } = ride, end = car.spot(...way.at(-1).at)
    // The ride may have drifted away with the door open.
    const at = hypot(end[0] - goal[0], end[2] - goal[2]) < 0.4 ? goal : car.exit(seat)
    if (car.who[seat] === 'me') car.who[seat] = null
    walker.ride = null
    Object.assign(walker, { x: at[0], foot: at[1], z: at[2], rise: 0, jerk: 0 })
    walker.pitch = max(-0.3, min(0.2, walker.pitch))
  }
  place(walker, dt = 0) {
    const { ride } = walker, { car, seat } = ride
    if (ride.way) { this.move(walker, dt); return }
    ride.sat = 1; ride.move = null
    ;[walker.x, walker.foot, walker.z] = car.spot(...car.seats[seat])
    ride.yaw = car.yaw
    car.leaning(ride.lean)
    // Where the paws hold the wheel or the stick.
    const [x, y, z] = car.seats[seat]
    ride.grips = seat ? null : [-1, 1].map(s => {
      const a = (car.wheel ?? 0) * 1.2, r = car.kind === 'truck' ? 0.125 : 0.05
      return new Vector3(...car.spot(x + s * r * cos(a), y + 0.44 - s * r * sin(a) * 0.85, z - 0.285))
    })
  }
  // On the way in or out: where the dog is now, which way it looks, and what its body does.
  move(walker, dt) {
    const { ride } = walker, { car, way } = ride, last = way.at(-1).t, was = ride.clock
    ride.clock = min(last, was + dt)
    const now = sample(way, ride.clock), at = car.spot(...now.at), out = way.out
    if (now.how === 'walk') at[1] = max(at[1], stand(at[0], at[2]))
    ;[walker.x, walker.foot, walker.z] = at
    ride.sat = smooth(out ? 1 - ride.clock / last : ride.clock / last)
    const face = now.face === null ? walker.yaw : car.yaw + now.face, turn = 1 - exp(-dt * 13)
    ride.yaw = near(ride.yaw + near(face - ride.yaw) * turn)
    car.leaning(ride.lean).slerp(level, 1 - ride.sat)
    ride.move = { sit: now.sits ? 1 : 0, pace: now.how === 'walk' ? now.pace : 0, climb: now.how === 'climb' ? 2 : 0, aloft: now.how === 'drop' || now.how === 'climb', rise: now.rise }
    if (way.open.some(k => was < k && ride.clock >= k)) car.happen('door', 0.8)
    if (now.grip && ride.gripped !== now.grip) { ride.gripped = now.grip; ride.reach = car.spot(...now.grip) }
    if (!out && ride.still) { const k = 1 - exp(-dt * 4.5); walker.yaw += near(car.yaw - walker.yaw) * k; walker.pitch += ((car.kind === 'plane' ? 0.02 : -0.12) - walker.pitch) * k }
  }
  // `ask` is what the player wants: gas, steer, brake, and whether the view was turned by hand.
  update(dt, walker, { gas = 0, steer = 0, brake = 0, turned = false } = {}) {
    const { ride } = walker, mine = ride?.car
    for (const r of this.list) {
      if (r.remote) { r.remote(dt); continue }
      let input = {}
      if (r.mine && mine === r && ride.seat === 0 && !ride.way) {
        if (r.kind === 'plane') { walker.yaw += steer * dt * 1.15; input = { gas, brake, steer: 0, aim: { yaw: walker.yaw, pitch: walker.pitch } } }
        else input = { gas, steer, brake }
      }
      r.update(dt, input)
      // Left behind somewhere, it is brought home when nobody looks.
      const alone = r.who.every(w => w === null), astray = hypot(r.x - r.home[0], r.z - r.home[1]) > 6
      r.left = alone && (astray || r.wreck) ? r.left + dt : 0
      if (r.left > (r.wreck ? AWAY / 3 : AWAY) && !r.theirs && !this.eyes.some(e => hypot(e.x - r.x, e.z - r.z) < 45) && hypot(walker.x - r.x, walker.z - r.z) > 45) { r.reset(); r.left = 0 }
    }
    if (ride?.car) {
      const turn = near(mine.yaw - ride.was)
      ride.was = mine.yaw; ride.since += dt
      ride.still = turned ? 0 : ride.still + dt
      const pilot = mine.kind === 'plane' && ride.seat === 0 && !mine.loose
      if (ride.way) walker.yaw += turn; else if (!pilot) {
        // The eyes turn along, and look ahead again after a while.
        walker.yaw += abs(turn) < 1 ? turn : near(mine.yaw - walker.yaw)
        if (ride.still > 1.4 && abs(mine.speed) > 1.5) { const k = 1 - exp(-dt * 2.2); walker.yaw += near(mine.yaw - walker.yaw) * k; walker.pitch += (-0.12 - walker.pitch) * k * 0.6 }
      } else if (abs(near(walker.yaw - mine.yaw)) > 2.4) walker.yaw = mine.yaw + 2.4 * sign(near(walker.yaw - mine.yaw))
      if (mine.loose) walker.pitch += (-0.2 - walker.pitch) * min(1, dt * 3)
      this.place(walker, dt)
      if (ride.way && ride.clock >= ride.way.at(-1).t) { if (ride.way.out) this.out(walker); else { ride.way = null; ride.since = 0; this.place(walker) } }
    }
    this.doors(walker.ride)
    this.walls(walker, dt)
  }
  // The truck's doors: open while somebody passes them.
  doors(ride) {
    for (const r of this.list) r.ajar = [0, 0]
    for (const f of this.eyes) if (f.mounts && f.car.kind === 'truck' && f.at < 2 && hypot(f.x - f.car.x, f.z - f.car.z) < 1.9) f.car.ajar[f.car.local(f.x, f.foot, f.z)[0] < 0 ? 0 : 1] = 1
    const { car, way, clock, seat } = ride ?? {}
    if (car?.kind === 'truck' && way && seat < 2 && clock > way.open[0] && clock < way.open[1]) car.ajar[way.side < 0 ? 0 : 1] = 1
  }
  // For whoever walks they are walls that move, and that push.
  walls(walker, dt) {
    const list = [], mine = walker.ride?.car
    this.knocked = 0
    for (const r of this.list) if (r !== mine && !r.gone && !r.flying && !r.loose) {
      const c = r.long - r.half, u = sin(r.yaw) * c, w = -cos(r.yaw) * c
      list.push(r.x, r.z, u, w, r.half, r.y + (r.kind === 'truck' ? 1.3 : 1.35), 0)
      if (walker.ride) continue
      const dx = walker.x - r.x, dz = walker.z - r.z, t = along(dx, dz, u, w), a = dx - u * t, b = dz - w * t, d = hypot(a, b) || 1, fast = hypot(r.vx, r.vz)
      if (fast > 3 && d < r.half + 0.34 && walker.foot < r.y + 1.2 && walker.foot > r.y - 0.6 && a * r.vx + b * r.vz > -0.2 && walker.grounded) {
        // Run over? No: up in the air, and nobody is hurt.
        walker.rise = min(5, 2.6 + fast * 0.18); walker.grounded = false
        walker.go[0] = r.vx * 0.9 / 60 + a / d * 0.03; walker.go[1] = r.vz * 0.9 / 60 + b / d * 0.03
        this.knocked = fast
      }
    }
    if (walker.movers.length !== list.length) walker.movers = new Float32Array(list); else walker.movers.set(list)
  }
}
