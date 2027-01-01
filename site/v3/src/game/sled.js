import { GATE, SLOPES, descend } from '../world/slopes.js'
import { place } from '../world/race.js'
import { clamp } from '../world/terrain.js'
import { Kart, PUSH, TOP } from './kart.js'
import { Race, nth } from './race.js'
import { near } from './ride.js'

// Avalanche Run: the kart race once more, but on sleds, down a mountain, and with the snow behind. The road, the drivers, the
// friends, the referee and the ticks are those of race.js; here is only what is different: what drives a sled, and the avalanche.
const { min, max, abs, hypot, exp, floor, sign } = Math
const WEIGHT = 24, AIR = 0.0085, RUB = 0.4, PADDLE = [9, 9.5], BRAKE = 13, BACK = 2.5   // what the hill pulls, what the air and the snow take; pushing along with the paws: up to how fast, and how hard
const DEEP = 0.55, SLICK = [0.32, 0.5]                                                 // what deep snow takes of the speed in a second; how little the runners hold on snow, and how much less on ice
const ROWS = [4, 2.7, 3.4]                                                             // at the start: how many side by side, and how far apart

export class Sled extends Kart {
  constructor(name = 'Sled', coat = 'e8483f') { super(name, coat); this.word = 'Ride'; this.sled = true; this.pivot = 0.4; this.seats = [[0, 0.17, 0.2]]; this.tall = 0.6; this.view = { far: 5.4, high: 1.9 } }
  // `pivot`: a paw in the snow turns it on the spot, so nobody is left with his nose in a slope.
  // The paws hold the bar in front, which turns a little with the runners.
  grip(s) { const [x, y, z] = this.seats[0]; return [x + s * 0.17, y + 0.26 + s * this.wheel * 0.03, z - 0.42 + s * this.wheel * 0.05] }
  tick(h, wants) { this.ice = SLICK[0] + SLICK[1] * (this.at.ice ?? 0); super.tick(h, wants) }
  // Whoever sits on it lies into the bend, the runner outside hardly touches.
  leans(pull) { return clamp(pull * 0.0048, -0.2, 0.2) }
  // No engine: the hill pulls it, all the more the steeper it goes the way it points. `gas` is to make oneself small, and paws in the snow as long as it is slow.
  runs(h, u, gas, fx, fz, firm) {
    const { at, way } = this, climb = this.ground ? at.slope * (fx * at.fx + fz * at.fz) - at.lean * (fz * at.fx - fx * at.fz) : 0, deep = this.ground ? this.grassy : 0, ice = this.ground ? at.ice : 1
    u -= WEIGHT * clamp(climb, -0.6, 0.6) * h
    if (gas > 0 && u < PADDLE[0]) u = min(PADDLE[0], u + PADDLE[1] * gas * firm * h)
    if (this.push > 0) u = max(u, min(TOP * PUSH, u + 15 * h))
    if (gas < 0) return u > 0.4 ? u - BRAKE * firm * (1 - 0.5 * ice) * h : max(-BACK, u - 5 * h)
    const small = (gas > 0 ? 0.9 : 1.12) * (1 - 0.18 * ice) / this.pace ** 2
    u -= sign(u) * min(abs(u), (AIR * small * u * u + RUB * (1 - ice)) * h)
    u *= exp(-h * DEEP * deep)
    // Behind the goal the snow is soft and deep, so that everybody comes to a stand.
    return this.s > way.goal + 14 ? u * exp(-h * 1.7) : u
  }
  road(h, way, at) { super.road(h, way, at); for (const c of way.things) if (abs(c.s - this.s) < 4) this.meets(h, way, at, c); return true }
  // Trees and rocks stay where they are; over a low one it may fly. Whoever leans on one slips off around it, to the side where he is
  // already, or else to the middle of the run: nobody sticks to a rock.
  meets(h, way, at, { x, y, z, size, high, at: q }) {
    const dx = this.x - x, dz = this.z - z, d = hypot(dx, dz), room = size + 0.5
    if (d >= room || d < 1e-4 || this.y > y + high) return
    const nx = dx / d, nz = dz / d, into = -(this.vx * nx + this.vz * nz)
    this.x = x + nx * room; this.z = z + nz * room
    const aside = at.q - q, side = abs(aside) > 0.25 ? sign(aside) : -sign(q) || 1, ahead = nx * at.fx + nz * at.fz
    if (ahead < 0) { const off = near(Math.atan2(at.fx - at.fz * side * 1.5, -(at.fz + at.fx * side * 1.5)) - this.yaw); this.yaw = near(this.yaw + off * min(1, h * 7)) }
    if (into <= 0) return
    this.vx = (this.vx + nx * into * 1.35) * 0.72; this.vz = (this.vz + nz * into * 1.35) * 0.72
    this.slide = this.charge = 0
    if (into > 2) this.happen('crash', min(1, into / 14))
  }
}

// ---- The avalanche ----------------------------------------------------------------
// It is the same for all who are on the mountain, and it asks for nobody: when it gets where is settled beforehand, so that a page and
// its referee need no word about it. It comes along `map.snow` seconds behind somebody who is as good as `par`: how many when it has
// woken up, how many past the middle, and how many at the end, where it gets tired.
const FROM = 14, WAKES = 60, STOPS = 34, SOON = 18, AHEAD = 34
export const LOST = 2                                          // seconds it costs whoever it buries: the ride in it is quick, but nobody is to win by it
export const CAUGHT = 1.6                                      // so far before its front one is in it
function rolls(way, { par, snow: [soon, later, late] }) {
  const { list, step, goal } = way, when = new Float64Array(floor((goal - STOPS) / step)), full = goal - GATE
  // Somebody good, on the middle of the run all the way: when he is where.
  let u = 0, t = 0; const by = []
  for (let i = 0; i < list.length - 1; i++) {
    if (i * step >= GATE) { const fall = (list[i].y - list[i + 1].y) / step, a = WEIGHT * fall - RUB - AIR * 0.9 * u * u + (u < PADDLE[0] ? PADDLE[1] : 0), next = Math.sqrt(max(4, u * u + 2 * a * step)); t += 2 * step / (u + next); u = next }
    by.push(t)
  }
  const pace = par / by[floor(goal / step)], first = floor((GATE + WAKES) / step), at = i => { const p = (i * step - GATE) / full; return by[i] * pace + (p < 0.6 ? soon + (later - soon) * p / 0.6 : later + (late - later) * (p - 0.6) / 0.4) }
  for (let i = 0; i < when.length; i++) when[i] = i < first ? at(first) - (first - i) * step / SOON : at(i)
  return when
}
// Where its front is, in metres along the run, so many seconds after the start.
export function front(way, map, t) {
  const when = way.rolls ??= rolls(way, map), { step } = way
  let a = floor(FROM / step), b = when.length - 1
  if (!(t > when[a])) return a * step
  if (t >= when[b]) return b * step
  while (b - a > 1) { const m = a + b >> 1; if (when[m] > t) b = m; else a = m }
  return (a + (t - when[a]) / (when[b] - when[a])) * step
}

const MEDALS = [1.3, 1.12, 1.03]
export const medal = (map, time) => time ? MEDALS.reduce((n, f, i) => time <= map.par * f ? i + 1 : n, 0) : 0
export class Slide extends Race {
  constructor(rides) { super(rides); this.name = 'Slide'; this.maps = SLOPES; this.medal = medal }
  makes(name, coat) { return new Sled(name, coat) }
  lays(map) { return descend(map) }
  // Nobody walks across. A mountain is a long list of numbers: a page keeps only the one it was asked for last, and that one until
  // somebody has come down; a referee keeps all three.
  get(map) {
    if (this.built.has(map)) return this.built.get(map)
    if (!this.blind) this.built.clear()
    return Object.assign(super.get(map), { kind: 'sled', cross: [] })
  }
  leave(walker) { super.leave(walker); if (!this.blind) for (const [map, stage] of this.built) if (!stage.drawn) this.built.delete(map) }
  stands(n) { const [wide, apart, deep] = ROWS, s = GATE - 2.4 - floor(n / wide) * deep, q = (n % wide - (wide - 1) / 2) * apart + (floor(n / wide) % 2 ? 0.6 : -0.6); return { ...place(this.stage.way, s, q), s, q } }
  // On a hill nobody can wait for his friends unless he is held.
  ready(walker, i) { super.ready(walker, i); this.kart.held = true }
  turn(phase) { super.turn(phase); if (phase === 'wait') this.kart.held = true }
  get all() { return this.stage.way.goal }
  part(kart) { return min(1, max(0, kart.s - GATE) / (this.all - GATE)) }
  get lap() { return 1 }
  goal(map, n) { return map.par * MEDALS[min(3, n) - 1] }
  // Metres along the run where the snow is by now.
  get snow() { return front(this.stage.way, this.map, this.racing ? this.t - this.since : -1) }
  line(time, place) {
    const { kart, all } = this, behind = Math.round(kart.s - this.snow)
    return `${Math.max(0, Math.round(all - kart.s))} m to go · ${time}` + (place ? ` · ${nth(place)}` : '') + (this.racing && this.snow < all - STOPS - 3 ? ` · snow ${max(0, behind)} m behind` : '')
  }
  lost(kart) { return kart.falls * LOST }
  // What else moves on the mountain, in every tick: whoever the snow reaches is carried along in it, and spat out a little further down.
  swing(t, karts) {
    super.swing(t, karts)
    if (!this.racing) return
    const { way } = this.stage, s = front(way, this.map, t - this.since)
    for (const k of karts) if (k.s < s + CAUGHT) this.sweeps(way, k, s + AHEAD)
  }
  sweeps(way, k, s) {
    let q = clamp(k.at.q, -3, 3)
    for (const c of way.things) if (c.s > s - 3 && c.s < s + 14 && abs(c.at - q) < c.size + 1.4) q = c.at > 0 ? c.at - c.size - 1.8 : c.at + c.size + 1.8
    k.sit(s, q); k.trick = k.hop = 0; k.falls++
    k.dizzy = 1; k.vx = k.at.fx * 13; k.vz = k.at.fz * 13; k.u = 13
    k.happen('swept', 1)
  }
}
