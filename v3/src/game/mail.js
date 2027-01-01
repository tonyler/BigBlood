import { HIGH } from '../world/arenas.js'
import { DISC, MOST, ROOM, RUNS, lowest, rest, room, route, side, worth } from '../world/mailruns.js'
import { place } from '../world/race.js'
import { clamp, smooth } from '../world/terrain.js'
import { Kart } from './kart.js'
import { Race } from './race.js'
import { near } from './ride.js'
import { BEHIND } from './trail.js'

// Air Mail: one round in a small plane, low over the land, and a parcel for everybody who waits below. The round, the friends, the
// referee and the ticks are those of race.js; here is what is different: how the plane goes, how a parcel falls, and that points count, not seconds.
const { sin, cos, abs, min, max, hypot, exp, sign, atan, atan2, sqrt, floor } = Math
export const FAST = 15.5, FALLS = 12                           // metres in a second; how hard a parcel is pulled down
const PULL = 7, STOPS = 8, TURN = 0.62, UP = 9, FIRST = 5      // how fast it gets going and comes to a stand; how far it turns from the line; how fast it climbs; how high it goes by itself
export const SPARE = 2, AIRBORNE = 3, PAUSE = 0.35             // parcels more than there are places; how many at once on their way down; seconds between two
export const STAMP = 5, NEAR = [1.6, 2.9, 2.9]                 // points; how near one has to fly by: along, across, up
const CLEAR = 6                                                // metres above oneself that are out of the picture
const SPAN = 4.2, SITS = 0.15                                  // how near two planes come; how it leans back on its tail wheel
const MORE = ['h', 'high', 'off', 'q', 'turns', 'load', 'got', 'hits', 'served', 'took', 'pause', 'blades']

// Where a parcel is, so many seconds after it was let go: `from` is [x, y, z, vx, vy, vz].
export const falls = ([x, y, z, vx, vy, vz], [wx, wz], t) => [x + vx * t + wx * t * t / 2, y + vy * t - FALLS * t * t / 2, z + vz * t + wz * t * t / 2]
const BELLY = 0.35                                             // where it leaves the plane, over its wheels
// From where and how fast one goes that is let go now. Of the climbing and sinking of the plane it takes only a little along.
const leaves = k => [k.x, k.y + BELLY, k.z, k.vx, k.vy * 0.3, k.vz]

export class Mailplane extends Kart {
  constructor(name = 'Mail plane', coat = 'e8483f') {
    super(name, coat)
    this.mail = true; this.word = 'Fly'; this.seats = [[0, 0.84, 0.62]]; this.long = 2.6; this.tall = 2.1; this.roof = 1.35; this.view = { far: 8.6, high: 2.7 }
  }
  reset() {
    Object.assign(this, { h: 0, high: FIRST, off: 0, q: 0, turns: 0, load: 0, got: 0, hits: 0, served: 0, took: 0, pause: 0, blades: 0, flaps: [0, 0, 0], air: [], laid: [] })
    super.reset()
  }
  // A stick, not a wheel.
  grip(s) { const [x, y, z] = this.seats[0]; return [x + s * 0.05, y + 0.44, z - 0.285] }
  sit(s, q = 0) {
    Object.assign(this, { s, q, h: 0, high: FIRST, off: 0, turns: 0, load: this.way.spots.length + SPARE, got: 0, hits: 0, served: 0, took: 0, pause: 0, blades: 0, air: [], laid: [], vx: 0, vy: 0, vz: 0, u: 0, spin: 0, wheel: 0, wish: 0, roll: 0, pitch: SITS, asked: false, ground: true, push: 0 })
    this.goes(0)
    this.pose()
  }
  keep() { const s = super.keep(); for (const k of MORE) s[k] = this[k]; s.air = this.air.map(p => ({ ...p, from: [...p.from] })); s.laid = this.laid.map(p => [...p]); return s }
  put(s) { for (const k of MORE) this[k] = s[k]; this.air = s.air.map(p => ({ ...p, from: [...p.from] })); this.laid = s.laid.map(p => [...p]); super.put(s) }
  get lap() { return 0 }
  get lifts() { return 0 }
  // To where it is along its round and beside the line, `h` metres above the lowest way through.
  goes(time) {
    const { way, s, q } = this, p = place(way, s, q), yaw = near(p.yaw + this.off), y = HIGH + lowest(way, s, q) + this.h
    if (time) { this.vx = (p.x - this.x) / time; this.vy = (y - this.y) / time; this.vz = (p.z - this.z) / time; this.spin = near(yaw - this.yaw) / time }
    this.x = p.x; this.y = y; this.z = p.z; this.yaw = yaw
    Object.assign(this.at, { s, q, fx: sin(p.yaw), fz: -cos(p.yaw), x: p.x, y, z: p.z, half: way.half, slope: 0, lean: 0, gap: false, rail: false, open: 0, ice: 0 })
    return p.bend ?? 0
  }
  tick(h, { gas = 0, steer = 0, brake = 0 } = {}) {
    const { way } = this
    if (!way) return
    if (this.pilot) ({ gas = 0, steer = 0, brake = 0 } = this.pilot(this, h))
    this.blades += ((this.held ? 0.45 : this.s < way.long ? 0.95 : 0.2) - this.blades) * (1 - exp(-h * 1.6))
    const press = !!brake && !this.asked
    this.asked = !!brake; this.gas = gas; this.pause = max(0, this.pause - h); this.push = max(0, this.push - h)
    this.wheel += (steer - this.wheel) * (1 - exp(-h * 9))
    if (this.held) { this.warm = 0; return }
    // ---- Along the line: it flies by itself, and after the round it rolls to a stand.
    const { s, q } = this, limit = min(side(way, s), side(way, s + 14)), top = FAST * this.pace
    this.u = s < way.long ? min(top, this.u + PULL * h) : max(0, this.u - STOPS * h)
    let want = clamp(steer, -1, 1) * TURN
    // Near the edge of where it may be it turns back by itself, a little at a time.
    if (abs(q) > limit) want = -sign(q) * min(TURN, (abs(q) - limit) * 0.3); else if (want * q > 0) want *= min(1, (limit - abs(q)) / 5)
    if (s < 6 || s > way.long) want = 0
    this.off += (want - this.off) * (1 - exp(-h * 3.4))
    const bend = this.turns
    this.q = clamp(q + this.u * sin(this.off) * h, -way.half, way.half)
    this.s = s + this.u * cos(this.off) * h / max(0.4, 1 - bend * q)
    // ---- Up and down, in what room there is.
    const most = room(way, this.s)
    this.high = clamp(this.high + clamp(gas, -1, 1) * UP * h, 0, max(FIRST, most))
    this.h = min(most, this.h + (this.high - this.h) * (1 - exp(-h * 2.6)))
    this.turns = this.goes(h)
    // ---- How it lies in the air.
    const fast = hypot(this.vx, this.vz), leans = clamp(atan(this.spin * fast / 11) * 0.95, -0.8, 0.8), sits = SITS * (1 - clamp((this.u - 3) / 6, 0, 1)) * (this.h < 0.3 ? 1 : 0), nose = this.h < 0.05 && this.ground ? sits : clamp(atan(this.vy / max(4, fast)) * 0.8, -0.5, 0.5), soft = 1 - exp(-h * 5)
    this.ground = most < 0.02 && (s < 60 || s > way.long - 30)
    this.roll += ((this.ground ? 0 : leans) - this.roll) * soft; this.pitch += (nose - this.pitch) * soft
    this.flaps[0] = clamp(leans - this.roll, -0.5, 0.5); this.flaps[1] = clamp((nose - this.pitch) * 2, -0.5, 0.5); this.flaps[2] = clamp(this.wheel * 0.4, -0.4, 0.4)
    // ---- The post.
    for (const st of way.stamps) if (!(this.took >> st.i & 1) && abs(st.s - this.s) < NEAR[0] && abs(st.q - this.q) < NEAR[1] && abs(st.h - this.h) < NEAR[2]) { this.took |= 1 << st.i; this.got += STAMP; this.happen('stamp', 1) }
    if (press && this.drops) this.lets()
    this.carries(h)
  }
  // May it let go of one now?
  get drops() { return this.load > 0 && this.air.length < AIRBORNE && !this.pause && this.h > 0.8 && this.s < this.way.long }
  lets() { this.air.push({ age: 0, from: leaves(this) }); this.load--; this.pause = PAUSE; this.push = 0.3; this.happen('drop', 1) }
  // All that is on its way down.
  carries(h) {
    const { air, way } = this
    for (let i = air.length - 1; i >= 0; i--) {
      const p = air[i]; p.age += h
      const [x, y, z] = falls(p.from, way.map.wind, p.age), down = rest(way, x, z)
      if (y > down) continue
      air.splice(i, 1); this.lands(x, down, z)
    }
  }
  // Whom it is for: the nearest that still waits. Only the first one there counts.
  lands(x, y, z) {
    let best = null, d = 1e9
    for (const p of this.way.spots) { const e = hypot(p.x - x, p.z - z); if (e < d && !(this.served >> p.i & 1)) { d = e; best = p } }
    const points = worth(d)
    if (points) { this.served |= 1 << best.i; this.got += points; this.hits++ }
    this.laid.push([x, y, z, points]); this.happen('parcel', points / 100, [x, y, z])
  }
  // The round is over: whatever still falls comes down at once.
  settles() { for (let n = 0; this.air.length && n < 2000; n++) this.carries(1 / 120) }
  // Where one would land without any wind, if it were let go now: [x, y, z, whether somebody waits there].
  get aims() {
    const from = leaves(this)
    let x, y, z, down
    for (let t = 0.1; t < 5; t += 0.05) { [x, y, z] = falls(from, CALM, t); down = rest(this.way, x, z); if (y <= down) break }
    return [x, down, z, this.way.spots.some(p => !(this.served >> p.i & 1) && hypot(p.x - x, p.z - z) < DISC)]
  }
  thrown() { return false }
  // Two that come too near give way to the side: in the air nothing is broken.
  bumps(other, only = false) {
    const dx = this.x - other.x, dz = this.z - other.z, d = hypot(dx, dz)
    if (d > SPAN || abs(this.y - other.y) > 1.6) return false
    const { fx, fz } = this.at, o = sign(dz * fx - dx * fz) || 1, deep = (SPAN - d) * 0.06 * (only ? 1 : 0.5)
    this.q = clamp(this.q + o * deep, -this.way.half, this.way.half)
    if (!only && other.way) other.q = clamp(other.q - o * deep, -this.way.half, this.way.half)
    return true
  }
}
const CALM = [0, 0]

// Who flies by himself: to one place after the other, lower over it, and lets go about in time. How well is settled by his skill and is the same each time on both sides.
const luck = (lane, i) => { const x = sin(lane * 91.7 + i * 47.3 + 1.1) * 43758.5; return (x - floor(x)) * 2 - 1 }
export function pilot({ way, lane = 0, skill = 1 }) {
  const wild = (1 - skill) * 95 + 1.2                         // metres he may be wrong
  const it = k => {
    const spot = way.spots.find(p => p.i >= it.slides && p.s > k.s + 2)
    if (!spot) return { steer: clamp(-k.q / 6 - k.off * 1.5, -1, 1) || 0.001 }
    const from = leaves(k), high = from[1] - spot.y, fall = (from[4] + sqrt(max(0, from[4] ** 2 + 2 * FALLS * high))) / FALLS, along = k.u * fall + luck(lane, spot.i) * wild, { wind: [wx, wz] } = way.map, { fx, fz } = k.at
    // A head wind and a side wind are made up for, more or less.
    const aside = (wx * -fz + wz * fx) * fall * fall / 2 * 0.8, ahead = spot.s - k.s, q = clamp(spot.q - aside + luck(lane + 5, spot.i) * wild * 0.35, 1 - way.half, way.half - 1), d = max(14, ahead - along * 0.6)
    const now = ahead < along + (wx * fx + wz * fz) * fall * fall / 2 && abs(k.q - spot.q) < 11
    if (now) it.slides = spot.i + 1
    return { steer: clamp((atan2(q - k.q, d) - k.off * 0.3) / TURN * 1.3, -1, 1) || 0.001, gas: clamp((3 + lane * 0.8 - k.high) * 0.5, -1, 1), brake: now ? 1 : 0 }
  }
  it.slides = 0
  return it
}

export const medal = (map, points) => points ? map.marks.filter(m => points >= m).length : 0
const ROWS = [6.4, 7.5]                                        // two beside one another: how far apart, and how far behind them the next two
export class Mail extends Race {
  constructor(rides) { super(rides); this.name = 'Mail'; this.maps = RUNS; this.medal = medal; this.low = false; this.live = true }
  makes(name, coat) { return new Mailplane(name, coat) }
  lays(map) { return route(map) }
  get(map) { const known = this.built.has(map), stage = super.get(map); return known ? stage : Object.assign(stage, { kind: 'mail' }) }
  stands(n) { const s = -6 - floor(n / 2) * ROWS[1], q = (n % 2 ? 1 : -1) * ROWS[0] / 2; return { ...place(this.stage.way, s, q), s, q } }
  get all() { return this.stage.way.long }
  get lap() { return 1 }
  goal(map, n) { return map.marks[min(3, n) - 1] }
  least() { return 1 }
  show(points) { return `${points} point${points === 1 ? '' : 's'}` }
  // What is told of a round when it is over: how many parcels somebody got.
  get falls() { return this.kart?.hits ?? 0 }
  // Points, not seconds. Whoever is back has at least one: for coming back.
  sum(took, kart) { if (kart.s < this.all) return kart.got; kart.settles(); return max(1, kart.got) }
  line(time, at) { const { kart } = this, n = this.stage.way.spots.length; return `${kart.got} points · ${kart.hits} of ${n} delivered · ${kart.load} left` }
  crew(many) { super.crew(many); this.racers.forEach((r, n) => { r.kart.pilot = pilot({ way: this.stage.way, lane: n - 2, skill: SKILLS[n] - 0.006 * (this.map.stars - 1) }) }) }
  rivals() { return super.rivals().map((r, i) => ({ ...r, time: r.done ? r.time : this.racers[i].kart.got })) }
  homewards() { const it = () => ({ steer: 0, gas: 0, brake: 0 }); it.slides = MOST; return it }
  // Whoever flies between one's own plane and the eye behind it would hide everything: in the picture, and only there, he makes way upwards. Not who stands.
  lowly(walker, friends, does) {
    return super.lowly(walker, friends, () => {
      const { kart: me } = this, fx = sin(walker.yaw), fz = -cos(walker.yaw), were = []
      const way = (k, who) => {
        const dx = k.x - me.x, dz = k.z - me.z, back = -dx * fx - dz * fz
        if (back < 0.5 || back > 15) return
        const by = max(0, me.y + CLEAR - k.y) * smooth(hypot(k.vx, k.vz) / 6) * smooth((back - 0.5) / 2.5) * (1 - smooth((back - 11) / 4)) * (1 - smooth((abs(dz * fx - dx * fz) - 4) / 3)) * (1 - smooth((me.y - k.y - 3) / 3))
        for (const [o, what] of [[k, 'y'], [who, 'foot']]) if (typeof o?.[what] === 'number') { were.push([o, what, o[what]]); o[what] += by }
      }
      for (const r of this.racers) way(r.kart, r)
      for (const [id, k] of this.guests) if (k.live) way(k, friends.find(f => f.id === id))
      try { return does() } finally { for (const [o, what, v] of were) o[what] = v }
    })
  }
  // ---- Friends' parcels: only for the eye, from the moment their plane was seen to let go of one.
  rolls(k) {
    const t = this.t - BEHIND
    k.u = hypot(k.vx, k.vz); k.blades = 0.95; k.gas = 1; k.h = 5
    const fresh = k.push > 0 && !k.pushed; k.pushed = k.push > 0
    if (fresh) k.air.push({ since: t, age: 0, from: [k.x, k.y + BELLY, k.z, k.vx, 0, k.vz] })
    k.air = k.air.filter(p => {
      p.age = t - p.since
      if (!(p.age >= 0 && p.age < 6)) return false
      const [x, y, z] = falls(p.from, this.map.wind, p.age), down = rest(this.stage.way, x, z)
      if (y > down) return true
      k.laid.push([x, down, z, 0]); if (k.laid.length > MOST + SPARE) k.laid.shift()
      return false
    })
    k.pose()
  }
}
const SKILLS = [0.975, 0.95, 0.965, 0.935, 0.9]
export { RUNS as MAPS, ROOM }
