import { clamp, smooth } from '../world/terrain.js'
import { EDGE, find, place, turns } from '../world/race.js'
import { Ride, near } from './ride.js'

// A kart of the race shop. It knows one thing only, the line of its track: where the road is, how
// it leans and climbs, and where its rails are. Gas, steer, and drift through the bends: a press
// hops, and whoever steers while it is held drifts that way until it is let go. The drift charges a
// push in three steps. In the air the same press is a trick, a small push on landing. Off the edge it falls, and is put back.
const { sin, cos, abs, min, max, hypot, exp, sign, floor, round, PI, tanh } = Math
export const TOP = 24, PUSH = 1.32, SLIDES = [0.75, 1.55, 2.6], PUSHES = [0, 0.7, 1.2, 1.9]
export const WIDE = 0.62, REACH = 0.8                         // half its width, and how near two karts come
const HOP = 0.3, HIGH = 0.3, TRICK = [0.5, 0.7]            // seconds and metres of a hop; how soon after take-off, and the push it earns
const PULL = 15, BACK = 7, G = 15, TURN = [2.35, 1.5]
const LOOSE = 0.3, SOFT = 1.5, GRASS = 0.4                  // open country: this far over the ground it flies; how gently one is kept near the road; what the grass takes of the speed
const OTHER = {}
// All that decides its next tick, besides the road under it.
const KEPT = ['x', 'y', 'z', 'yaw', 'vx', 'vy', 'vz', 'spin', 'pitch', 'roll', 'wheel', 'wish', 'gas', 'whirl', 'drift', 'slip', 's', 'u', 'up', 'ground', 'slide', 'charge', 'push', 'dizzy', 'twirl', 'stun', 'hop', 'trick', 'asked', 'level', 'falls', 'warm', 'held', 'pace', 'sink', 'scrape']
const SEATS = [[0, 0.2, 0.3]], WHEEL = { steer: 0.7 }

export class Kart extends Ride {
  constructor(name = 'Kart', coat = 'e8483f') {
    super('kart', name, [], [0, 0, 0], SEATS)
    this.family = 'kart'; this.word = 'Drive'; this.make = WHEEL; this.coat = coat
    this.half = 0.62; this.long = 0.95; this.tall = 0.9; this.roof = 0.9; this.entries = []; this.cab = 0; this.pivot = 0
    this.view = { far: 5.2, high: 1.75 }
  }
  reset() {
    Object.assign(this, {
      vx: 0, vy: 0, vz: 0, spin: 0, pitch: 0, roll: 0, calm: 0, wheel: 0, wish: 0, gas: 0, whirl: 0, drift: 0, slip: 0,
      s: 0, u: 0, up: 0, ground: true, slide: 0, charge: 0, push: 0, dizzy: 0, twirl: 0, stun: 0, hop: 0, trick: 0, asked: false, level: 0, falls: 0, fork: null, rub: 0, warm: 0, held: false, pace: 1, sink: 0, scrape: 0
    })
    this.at = {}
    if (this.way) this.sit(0, 0)
  }
  // Onto a track, at rest: so far along, so far to the right.
  enter(way, ice = 0, g = 12) { this.way = way; this.ice = ice; this.g = G * (0.45 + 0.55 * g / 12); this.reset() }
  sit(s, q = 0) {
    const p = place(this.way, s, q)
    Object.assign(this, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, s, vx: 0, vz: 0, vy: 0, u: 0, up: 0, spin: 0, slide: 0, charge: 0, push: 0, dizzy: 0, twirl: 0, drift: 0, slip: 0, wish: 0, wheel: 0, ground: true, sink: 0 })
    this.fork = null; find(this.way, this.x, this.z, s, this.at)
    if (this.way.under) this.y = this.at.y
    this.rests(1)
    this.pose()
  }
  // For a page and its referee to agree on, see `keep` in race.js. `slides`: what its driver has in mind, when that is not the player.
  keep() { const s = { at: { ...this.at }, fork: this.way.forks.indexOf(this.fork), slides: this.pilot ? this.pilot.slides : null }; for (const k of KEPT) s[k] = this[k]; return s }
  put(s) { for (const k of KEPT) this[k] = s[k]; this.at = { ...s.at }; this.fork = this.way.forks[s.fork] ?? null; if (this.pilot) this.pilot.slides = s.slides; this.pose() }
  get speed() { return this.u }
  get lap() { return floor(max(0, this.s) / this.way.long) }
  pose() { const { yaw } = this; this.yaw = yaw + (this.twirl ?? 0); super.pose(); this.yaw = yaw }
  // How much of it is beside the road, 0 to 1: only in open country can one be there.
  get grassy() { const { at, way } = this; return way.under ? smooth((abs(at.q) - at.half + 0.2) / 1.4) : 0 }
  // How high a hop has it over the road: for the eye only, the wheels hold as before.
  get lifts() { const t = 1 - this.hop / HOP; return this.hop > 0 ? HIGH * 4 * t * (1 - t) : 0 }
  spot(x, y, z) { const at = super.spot(x, y, z); at[1] += this.lifts; return at }
  leaning(q) { const { yaw } = this; this.yaw = yaw + this.twirl; super.leaning(q); this.yaw = yaw; return q }
  // The place of the driver's paws, as the dogs hold a wheel.
  grip(s) { const [x, y, z] = SEATS[0], a = this.wheel * 1.2; return [x + s * 0.125 * cos(a), y + 0.44 - s * 0.125 * sin(a) * 0.85, z - 0.285] }
  // How far it gives way in a bend.
  leans(pull) { return clamp(pull * 0.0022, -0.07, 0.07) }
  // Leans the way the road does, all of it at once or little by little.
  rests(k) {
    const { at, yaw } = this, fx = sin(yaw), fz = -cos(yaw), c = fx * at.fx + fz * at.fz, s = at.fx * fz - at.fz * fx
    const pitch = this.ground ? clamp(at.slope * c - at.lean * s, -0.9, 0.9) : clamp(this.vy * 0.035, -0.35, 0.3), roll = this.ground ? at.lean * c + at.slope * s : 0
    this.pitch += (pitch - this.pitch) * k
    this.roll += (roll + this.leans(this.spin * this.u) - this.roll) * k
  }
  thrown(x, z) { if (this.dizzy > 0 || this.stun > 0) return false; this.dizzy = 1; this.vx = this.vx * 0.35 + x; this.vz = this.vz * 0.35 + z; this.slide = this.charge = this.push = 0; this.happen('hit', 1); return true }
  boost(time, name = 'push') { if (this.push < 0.2) this.happen(name, 0.6); this.push = max(this.push, time) }
  // Where it goes on after a fall: on the road, and past the gap it did not make.
  again() {
    const { way } = this
    let s = max(this.lowest ?? -1e9, this.s), n = 0
    while (n++ < 60 && [-2, 0, 2, 4].some(d => place(way, s + d).gap)) s += way.step
    if (n < 2) s -= 2
    this.sit(s, clamp(this.at.q, -1.5, 1.5)); this.trick = this.hop = 0; this.falls++; this.stun = 0.7
    this.happen('back', 0.5)
  }
  tick(h, { gas = 0, steer = 0, brake = 0, aim = null } = {}) {
    const { way, at } = this
    if (!way) return
    if (this.pilot) ({ gas = 0, steer = 0, brake = 0, aim = null } = this.pilot(this, h))
    // While it counts down one may warm up the engine: neither too early nor too late.
    if (this.held) { this.warm = gas > 0 ? this.warm + h : 0; this.gas = gas; this.whirl += (gas > 0 ? 9 : 0) * h * 3 - this.whirl * h * 3; this.steers(h, 0, steer, null, 0); this.asked = !!brake; return }
    this.stun = max(0, this.stun - h); this.push = max(0, this.push - h); this.hop = max(0, this.hop - h); this.scrape = max(0, this.scrape - h)
    if (this.stun > 0) gas = 0
    let fx = sin(this.yaw), fz = -cos(this.yaw), u = this.vx * fx + this.vz * fz, w = -this.vx * fz + this.vz * fx
    const firm = this.ground ? 1 : 0.25, ice = 1 - (this.ice ?? 0), dizzy = this.dizzy > 0
    if (dizzy) { this.dizzy = max(0, this.dizzy - h / 0.95); gas = 0; steer = 0; aim = null; this.twirl = 2 * PI * 2 * (1 - this.dizzy) ** 0.8 * (this.vx * fz - this.vz * fx > 0 ? -1 : 1); if (!this.dizzy) this.twirl = 0 }
    // ---- Steering, and sliding.
    this.steers(h, gas, steer, aim, u)
    const wish = clamp(this.wish, -1, 1)
    const press = brake && !this.asked && !dizzy && !this.stun; this.asked = !!brake
    if (press && this.ground && u > 3) { this.hop = HOP; this.happen('hop', 0.4) }
    if (press && !this.ground && !this.trick && this.up < TRICK[0] && this.vy > -5) { this.trick = 1e-4; this.happen('trick', 0.6) }
    if (this.trick) { this.trick = min(1, this.trick + h / 0.45); if (!dizzy) this.twirl = this.trick < 1 ? 2 * PI * this.trick * (wish < 0 ? -1 : 1) : 0 }
    if (!this.slide && brake && this.ground && !dizzy && u > 8 && abs(wish) > 0.22) { this.slide = sign(wish); this.charge = this.level = 0; this.happen('slide', 0.4) }
    if (this.slide && (!brake || u < 7 || dizzy)) {
      const level = SLIDES.filter(t => this.charge > t).length
      if (level && !brake) this.boost(PUSHES[level], 'push')
      this.slide = 0; this.charge = 0
    }
    if (this.slide && this.ground) {
      this.charge += h * (0.75 + 0.45 * max(0, wish * this.slide))
      const level = SLIDES.filter(t => this.charge > t).length
      if (level > this.level) this.happen('spark', level / 3)
      this.level = level
    }
    const quick = min(1, abs(u) / TOP), slow = clamp(max(abs(u) / 4, this.pivot), 0, 1) * (u < -0.3 ? -1 : 1), base = TURN[0] + (TURN[1] - TURN[0]) * quick
    // Left alone, a drift goes round about as the road does: the thumb only makes it tighter or wider.
    let mild = base * 0.9
    if (this.slide) { const p = place(way, this.s, 0, this.fork, 1.5 + u * 0.22), road = p.gap ? 0 : max(0, p.bend * this.slide) * abs(u); mild += (clamp(road, base * 0.45, base * 1.15) - mild) * 0.65 }
    const want = dizzy ? 0 : this.slide ? this.slide * (mild + (wish * this.slide > 0 ? 0.64 : 0.68) * base * wish * this.slide) : wish * base * slow * (1 - 0.12 * (1 - ice))
    this.spin += (want - this.spin) * (1 - exp(-h * (this.ground ? 13 : 3)))
    this.yaw = near(this.yaw + this.spin * h * (this.ground ? 1 : 0.6))
    // Its nose points into the bend, the more the tighter it is steered.
    if (!dizzy && !this.trick) this.twirl += (this.slide * (0.36 + 0.16 * wish * this.slide) - this.twirl) * (1 - exp(-h * 9))
    fx = sin(this.yaw); fz = -cos(this.yaw); u = this.vx * fx + this.vz * fz; w = -this.vx * fz + this.vz * fx
    // ---- Tyres: sideways they hold, and what they hold goes on ahead.
    const was = hypot(u, w), hold = (this.slide ? 4.6 : dizzy ? 1.4 : 9.5) * firm * ice
    w *= exp(-h * hold)
    u += sign(u) * (was - hypot(u, w)) * (dizzy ? 0 : this.slide ? 0.93 : 0.82)
    // ---- The engine.
    u = this.runs(h, u, gas, fx, fz, firm, ice)
    this.vx = u * fx - w * fz; this.vz = u * fz + w * fx
    this.x += this.vx * h; this.z += this.vz * h
    this.u = u; this.gas = gas; this.slip = abs(w) / 8; this.drift = abs(w); this.whirl += (max(abs(u) / TOP * 9, gas > 0 ? 3 : 0) - this.whirl) * (1 - exp(-h * 6))
    // ---- The road.
    if (!this.road(h, way, at)) return
    this.rests(1 - exp(-h * (this.ground ? 15 : 4)))
    // ---- What lies on the road.
    if (this.ground) { const along = ((this.s % way.long) + way.long) % way.long; for (const b of way.boosts) if (b.fork !== this.fork) continue; else if (b.fork ? abs((this.s % way.long - b.fork.s0) / (b.fork.s1 - b.fork.s0) * b.fork.long - b.s * way.step) < b.long / 2 && abs(at.q - b.q) < b.half + 0.3 && u > 0 : abs(near((along - b.s * way.step) / way.long * 2 * PI)) < b.long / 2 / way.long * 2 * PI && abs(at.q - b.q) < b.half + 0.3 && u > 0) this.boost(1.05, 'pad') }
  }
  // How fast it is after this moment, `u` before it: what drives it, what holds it back.
  runs(h, u, gas, fx, fz, firm, ice) {
    const { at } = this, top = TOP * this.pace * (this.push > 0 ? PUSH : 1) * (1 - GRASS * this.grassy), grade = this.ground ? clamp(at.slope * (fx * at.fx + fz * at.fz), -1, 1) : 0
    if (gas > 0 || this.push > 0) { if (u < top) u = min(top, u + (this.push > 0 ? 34 : PULL * gas * (1 - 0.62 * max(0, u / top))) * firm * h * (0.6 + 0.4 * ice)); else u = max(top, u - 7 * h) }
    else if (gas < 0) u = u > 0.4 ? u - 24 * firm * h * (0.5 + 0.5 * ice) : max(-BACK, u - 9 * h)
    else u -= sign(u) * min(abs(u), 4.5 * h * firm)
    return u - grade * G * 0.5 * h
  }
  // What it drives on. False when it was put back and all else of this tick is over.
  road(h, way, at) { if (!way.under) return this.track(h, way, at); this.country(h, way, at); return true }
  // Between its rails, or over the edge. False when it fell too deep and was put back.
  track(h, way, at) {
    const slope = at.gap ? this.sink : at.slope * (this.vx * at.fx + this.vz * at.fz)
    this.follows(way, at)
    this.s = at.s
    const wall = at.half - WIDE + 0.06
    if (at.rail || at.gap && !this.ground) {
      // Rails on both sides; over a gap nobody drifts away either.
      const over = abs(at.q) - wall, side = sign(at.q)
      // Where a fork begins or ends there is no rail between the two.
      if (over > 0 && !(at.open === side && abs(at.q) <= at.half)) {
        const rx = -at.fz * side, rz = at.fx * side, out = this.vx * rx + this.vz * rz
        this.x -= rx * over; this.z -= rz * over; at.q = wall * side
        if (out > 0) {
          const back = out * (this.ground ? 1.25 : 1), rub = max(0.75, 1 - out * 0.022)
          this.vx -= rx * back; this.vz -= rz * back
          if (at.rail) { this.vx *= rub; this.vz *= rub; if (out > 3.5) { this.happen('crash', min(1, out / 14)); this.slide = 0; this.charge = 0 } else if (!this.scrape) { this.scrape = 0.25; this.happen('scrape', 0.3) } }
          // It is turned back along the road, so nobody sticks to a rail.
          const along = Math.atan2(at.fx, -at.fz), off = near(along - this.yaw)
          if (abs(off) < 1.7) this.yaw = near(this.yaw + off * min(1, h * 9))
        }
      }
    }
    const there = !at.gap && abs(at.q) < at.half + (at.rail ? EDGE : 0.1)
    if (this.ground) {
      if (there) { this.y = at.y; this.vy = this.sink = at.slope * (this.vx * at.fx + this.vz * at.fz) }
      else { this.ground = false; this.vy = max(0, slope); this.up = 0; if (at.gap) this.happen('leap', 0.5) }
    } else {
      const from = this.y
      this.vy -= this.g * h; this.y += this.vy * h; this.up += h
      if (there && this.y <= at.y && from > at.y - 1.3) {
        const hard = max(0, at.slope * this.u - this.vy)
        this.ground = true; this.y = at.y; this.vy = 0
        if (this.up > 0.25) { this.happen('land', clamp(hard / 14, 0.15, 1)); this.dip = min(1, hard / 12) }
        if (this.trick) { this.trick = 0; this.twirl = near(this.twirl); this.boost(TRICK[1], 'push') }
      } else if (this.y < at.y - 5.5) { this.again(); return false }
    }
    return true
  }
  // Over open land: it holds to the ground as long as its own weight keeps it there, and flies where that falls away faster.
  // Beside the road it goes on through the grass, up to where nothing is kept clear for it.
  country(h, way, at) {
    const x = this.x - this.vx * h, z = this.z - this.vz * h, moved = hypot(this.vx, this.vz) * h
    this.follows(way, at)
    // Nobody drives up a wall.
    if (at.y - this.y > (this.ground ? 0.35 : 1.5) + moved * 1.3) {
      if (abs(this.u) > 4) this.happen('crash', min(1, abs(this.u) / 14))
      this.x = x; this.z = z; this.vx *= -0.2; this.vz *= -0.2; this.slide = this.charge = 0
      find(way, x, z, this.s, at, 5, this.fork)
    }
    const side = sign(at.q), rx = -at.fz * side, rz = at.fx * side, over = abs(at.q) - at.half - way.verge + WIDE, out = this.vx * rx + this.vz * rz
    // Where a fork begins or ends one may get across.
    if (at.open !== side) {
      if (over > -SOFT && out > 0) { const less = out * (1 - exp(-h * 9 * (1 + over / SOFT))); this.vx -= rx * less; this.vz -= rz * less }
      if (over > 0) { this.x -= rx * over; this.z -= rz * over; find(way, this.x, this.z, this.s, at, 5, this.fork) }
    }
    this.s = at.s
    const climbs = at.slope * (this.vx * at.fx + this.vz * at.fz) - at.lean * (this.vz * at.fx - this.vx * at.fz)
    this.vy -= this.g * h
    this.y += this.vy * h
    if (!this.ground) this.up += h
    if (this.y > at.y) { if (this.ground && this.y > at.y + LOOSE) { this.ground = false; this.up = 0; this.happen('leap', 0.5) } return }
    if (!this.ground) {
      const hard = max(0, climbs - this.vy), left = 1 - min(0.25, max(0, hard - 8) * 0.012)
      this.ground = true; this.vx *= left; this.vz *= left
      if (this.up > 0.25) { this.happen('land', clamp(hard / 14, 0.15, 1)); this.dip = min(1, hard / 12) }
      if (this.trick) { this.trick = 0; this.twirl = near(this.twirl); this.boost(TRICK[1], 'push') }
    }
    this.y = at.y; this.vy = climbs
  }
  // On the road or on one of its forks: over the edge between them it changes from one to the other.
  follows(way, at) {
    const { fork, x, z, s } = this
    find(way, x, z, s, at, 5, fork)
    if (!at.open) return
    if (fork) { find(way, x, z, s, OTHER, 14); if (abs(OTHER.q) <= OTHER.half && OTHER.off < OTHER.half + 1.6) { this.fork = null; Object.assign(at, OTHER) } }
    else if (abs(at.q) > at.half) for (const f of way.forks) { find(way, x, z, s, OTHER, 14, f); if (abs(OTHER.q) <= OTHER.half + 0.2 && OTHER.off < OTHER.half + 1.6) { this.fork = f; Object.assign(at, OTHER); return } }
  }
  // Two karts that touch: `only` the first one gives way when the other belongs to somebody else.
  bumps(other, only = false) {
    const dx = this.x - other.x, dz = this.z - other.z, d = hypot(dx, dz)
    if (d > REACH * 2 || d < 1e-4 || abs(this.y - other.y) > 1) return false
    const nx = dx / d, nz = dz / d, deep = (REACH * 2 - d) * (only ? 1 : 0.5), v = (this.vx - other.vx) * nx + (this.vz - other.vz) * nz
    this.x += nx * deep; this.z += nz * deep
    if (!only) { other.x -= nx * deep; other.z -= nz * deep }
    if (v < 0) {
      const j = -v * (only ? 1 : 0.6) + 0.6
      this.vx += nx * j; this.vz += nz * j
      if (!only) { other.vx -= nx * j; other.vz -= nz * j }
      if (v < -1.5) this.happen('bump', min(1, -v / 8))
    }
    return true
  }
}

// ---- Drivers who find their own way ---------------------------------------------------------
// They look ahead along the line, take bends from the inside, lift their paw off the gas in time,
// and slide where a bend goes on for long. `lane` keeps them apart.
// Around whoever crosses the road just then, or whatever stands on it (`still`: on the road only, not on its forks): on the side that is nearer, if there is room.
function past(way, here, u, q, limit, f) {
  if (way.t === undefined) return q
  for (const c of way.cross) {
    const d = c.i * way.step - here
    if (d < -1 || d > (c.still ? 42 : 24) || c.still && f && here + d > f.s0) continue
    const it = c.q(way.t + max(0, d) / max(8, u)), wide = c.size + (c.still ? 2.4 : 1.15)
    if (abs(it - q) >= wide) continue
    const l = it - wide, r = it + wide
    return r > limit || l > -limit && q < it ? max(l, -limit) : min(r, limit)
  }
  return q
}
const takes = (skill, lane, lap, i) => { const x = sin((lane * 7.3 + 3.1) * (lap * 1.7 + 1) + i * 2.4) * 43758.5; return x - floor(x) < (skill - 0.6) * 1.3 }
export function driver({ lane = 0, skill = 1, way, forks = null }) {
  const it = (kart, h) => {
    const { s, u, at } = kart, ahead = 5.5 + 0.40 * max(0, u)
    // Some rounds one of them takes the fork; the better the driver, the more often.
    const lap = floor(s / way.long), here = s - lap * way.long, f = kart.fork ?? way.forks.find((f, i) => here > f.s0 - 30 && here < f.s0 + f.from * way.step && (forks ?? takes(skill, lane, lap, i))), look = (d, q) => kart.fork ? place(way, s, q, f, d) : f ? place(way, f.s0, q, f, here - f.s0 + d) : place(way, s + d, q), curve = d => kart.fork ? turns(way, s, f, d) : f ? turns(way, f.s0, f, here - f.s0 + d) : turns(way, s + d)
    const p = look(ahead), limit = p.half - 1.25
    // How the road turns, over the next metres.
    let bend = 0, sharp = 0
    for (let d = 0; d <= 26; d += 2) { const b = curve(d + 2); if (d < 16) bend += b / 8; const may = (0.93 + 0.07 * skill) * (TURN[0] + 0.0319) / (abs(b) + 0.0354), slow = Math.sqrt(may * may + 2 * 11 * d); if (!d || slow < sharp) sharp = slow }
    const inside = clamp(bend * 34, -1, 1) * limit * 0.62, spread = (f ? min(1, 0.35 * p.half / 4) : 1) * lane * (1 - 0.55 * min(1, abs(bend) * 14)), q = past(way, here, u, clamp(inside + spread, -limit, limit), limit, f), to = look(ahead, q)
    const yaw = Math.atan2(to.x - kart.x, -(to.z - kart.z)), off = near(yaw - kart.yaw), fast = sharp * (kart.ice ? 0.93 : 1)
    it.slides = abs(bend) > 0.052 && u > 15 && skill > 0.5 && sign(off) === sign(bend) ? min(1, it.slides + h * 4) : max(0, it.slides - h * 5)
    return { gas: u > fast + 2.5 ? -1 : u > fast + 0.6 ? 0 : 1, steer: clamp(off * 2.6 - kart.spin * 0.2, -1, 1) || 0.001, brake: it.slides > 0.6 && (at.rail || way.under && kart.ground) ? 1 : 0 }
  }
  it.slides = 0
  return it
}
