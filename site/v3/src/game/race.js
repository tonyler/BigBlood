import { MAPS, grid, layOut, place } from '../world/race.js'
import { HIGH, THEMES } from '../world/arenas.js'
import { tidy } from '../character/looks.js'
import { Quaternion } from '../../vendor/three.core.js'
import { Reel } from './friends.js'
import { Kart, TOP, driver } from './kart.js'
import { near } from './ride.js'
import { BEHIND, Trail } from './trail.js'
import { TICK } from './walker.js'

// The race: everybody in a kart on the same road, two or three laps. Alone one drives against five
// dogs of the village; together, against each other. What arcade.js asks of a game is here.
// With a referee it goes tick by tick on both sides, see `does` in steps.js and server/races.js.
const { sin, cos, hypot, min, max, abs, sign, floor } = Math
// Who drives, and in what; the best one stands in front.
export const CREW = [
  { name: 'Nana Nitro', coat: '8a4fc0', lane: 0.6, look: { coat: 'silver', glasses: 'round', hair: 'bun', hairColour: 'ash', neck: 'scarf', neckColour: 'plum', brows: 'cross' } },
  { name: 'Sir Skids', coat: '2f6fd0', lane: -1.6, look: { coat: 'gold', glasses: 'shades', neck: 'scarf', neckColour: 'cream', top: 'hoodie', topColour: 'bark', hat: 'cap', hatColour: 'bark' } },
  { name: 'Turbo Tina', coat: 'f0a81e', lane: 1.8, look: { coat: 'pink', hair: 'mohawk', hairColour: 'sun', top: 'tee', topColour: 'ink', eyes: 'starry' } },
  { name: 'Gravy', coat: '3f9a5a', lane: -0.4, look: { coat: 'choco', weight: 1, hat: 'band', hatColour: 'leaf', top: 'tee', topColour: 'leaf', beard: 'moustache', hairColour: 'ink' } },
  { name: 'Wrong Way Ray', coat: '2fb0b8', lane: 2.4, look: { coat: 'cream', eyes: 'sleepy', hat: 'straw', neck: 'bandana', neckColour: 'sky', bottom: 'shorts', bottomColour: 'sky' } }
]
export const MINE = 'e8483f', COATS = [MINE, '2f6fd0', 'f0a81e', '3f9a5a', '8a4fc0', '2fb0b8', 'f27aa8', 'e8e2d4', '5a4a42', 'a3c93a']
const MEDALS = [1.28, 1.13, 1.05]
export const medal = (map, time) => time ? MEDALS.reduce((n, f, i) => time <= map.par * f ? i + 1 : n, 0) : 0
const PACE = [0.985, 0.965, 0.945, 0.92, 0.89], EASE = [0, -0.07, -0.035, -0.005, 0.015, 0.03]
export const nth = n => ['1st', '2nd', '3rd'][n - 1] ?? n + 'th'
const TALK = 1 / 12
// What a referee and its page keep of a race besides the karts, and how a kart stands.
const KEPT = ['flag', 'running', 'racing', 'since', 'time', 'ran'], POSE = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'twirl'], GHOST = {}

// A dog in its kart that is not the player: enough of one to be drawn, see graphics/guests.js.
export class Racer {
  constructor(id, name, look, kart) {
    Object.assign(this, { id, name, look: look && tidy(look), here: true, wake: true, talk: 0, pack: '', lift: 0, rise: 0, under: 0, immersion: 0, support: -100, grounded: true, borne: [0, 0], tumble: null, dive: null, oofs: 0, oof: 0, done: false, time: 0 })
    this.kart = this.car = kart; this.at = 0
    this.lean = new Quaternion(); this.ride = { yaw: 0, lean: this.lean, car: this.kart, seat: 0 }
    this.was = [0, 0, 0, 0, 0, 0, 0]; this.is = [...this.was]; this.drawn = false
    this.doing = { sit: 1, wheel: 0, spot: true, held: -1, apart: true, look: 0, nod: 0 }
  }
  settle() {
    const { kart: k, doing } = this
    ;[this.x, this.foot, this.z] = k.spot(...k.seats[0])
    this.ride.yaw = this.yaw = k.yaw + k.twirl; k.leaning(this.lean)
    doing.yaw = this.yaw; doing.wheel = -k.wheel; doing.look = max(-0.6, min(0.6, -k.spin * 0.25)); doing.wave = this.done ? 1 : 0
  }
}

export class Race {
  constructor(rides) {
    this.rides = rides; this.built = new Map()
    this.name = 'Race'; this.maps = MAPS; this.low = true; this.medal = medal
    this.kart = this.makes('Red kart', MINE)
    this.map = this.stage = null; this.phase = ''; this.t = 0; this.time = 0; this.running = this.racing = this.together = false; this.flag = 0
    this.racers = []                                         // the dogs of the village
    this.guests = rides.guests = new Map()                   // a friend's id -> its kart
    this.events = []                                          // [what, x, y, z, number]
    // With a referee: what its driver asks for in this tick, where the friends' karts were, and nobody looking on.
    this.steps = true; this.wish = null; this.trails = new Map(); this.blind = false; this.ran = 0; this.touched = 0
  }
  // What another race on the same roads may do its own way, see sled.js: what one sits in, where the road comes from, where
  // everybody stands at the start, how far it is, and how much of that somebody has.
  makes(name, coat) { return new Kart(name, coat) }
  lays(map) { return layOut(map) }
  stands(n) { return grid(this.stage.way, n) }
  get all() { return this.map.laps * this.stage.way.long }
  part(kart) { return min(1, max(0, kart.s) / this.all) }
  get falls() { return this.kart.falls }
  get far() { return this.stage ? this.part(this.kart) : 0 }
  line(time, place) { return `Lap ${this.lap}/${this.map.laps} · ${time}` + (place ? ` · ${nth(place)}` : '') }
  get lap() { return min(this.map.laps, 1 + this.kart.lap) }
  goal(map, n) { return map.par * MEDALS[min(3, n) - 1] }
  least(map) { return map.par * 0.6 }
  get(map) {
    if (this.built.has(map)) return this.built.get(map)
    const way = this.lays(map), all = { kind: 'race', map, way, movers: [], sweepers: [], swings: way.swings, cross: way.cross, stands: way.stands, fists: [] }
    this.built.set(map, all)
    return all
  }
  // Its picture is gone, see stages.js: whoever wants that road again has it drawn anew.
  forgets(map) { this.built.delete(map) }
  enter(map, walker) {
    this.map = map; this.stage = this.get(map); this.running = false; this.time = 0
    walker.arena = true; walker.g = 12
    this.fresh(this.kart); this.rides.guest = this.kart; this.rides.guests = this.guests; this.guests.clear(); this.trails.clear()
    this.t = Date.now() / 1000
  }
  leave(walker) {
    this.map = this.stage = null; this.running = false; this.racers = []; this.guests.clear(); this.trails.clear(); this.rides.guest = null; this.phase = ''; this.kart.way = this.kart.fork = null
    walker.arena = false; walker.g = 12; walker.ride = null
  }
  fresh(kart) { kart.enter(this.stage.way, this.map.ice, THEMES[this.map.theme]?.g ?? 12); return kart }
  // A race through open country counts HIGH metres above the land it goes over, see world/wild.js. While somebody looks at it
  // or listens to it, all who take part are down where that land lies; afterwards each is exactly where it was.
  lowly(walker, friends, does) {
    if (!this.stage?.way.wild) return does()
    const were = [], down = (o, ...what) => { for (const k of what) if (typeof o[k] === 'number') { were.push([o, k, o[k]]); o[k] -= HIGH } }
    down(walker, 'foot', 'eye'); for (const f of [...friends, ...this.racers]) down(f, 'foot')
    for (const k of this.karts()) down(k, 'y')
    try { return does() } finally { for (const [o, k, v] of were) o[k] = v }
  }
  // On the grid: friends in the order the arcade gives, the dogs of the village in front of a single player.
  ready(walker, i = 0) {
    const { kart } = this
    this.time = 0; this.running = this.racing = false; this.flag = 0; this.wrong = 0
    this.fresh(kart); kart.pilot = null; kart.who = ['me']; kart.events.length = 0
    const alone = !this.together, at = this.stands(alone ? CREW.length : i)
    kart.sit(at.s, at.q); kart.held = false
    this.crew(alone ? CREW.length : 0)
    walker.tumble = walker.dive = walker.climb = null
    Object.assign(walker, { yaw: kart.yaw, pitch: -0.12, rise: 0, grounded: true, leap: 0, vault: null, jerk: 0, lift: 0, low: 0 })
    walker.go[0] = walker.go[1] = walker.drift[0] = walker.drift[1] = 0
    this.seat(walker)
  }
  // The dogs of the village on their places.
  crew(many) {
    const { way } = this.stage
    this.racers = CREW.slice(0, many).map((c, n) => {
      const r = new Racer('crew' + n, c.name, c.look, this.makes(c.name, c.coat)), g = this.stands(n)
      this.fresh(r.kart); r.kart.who = ['crew']; r.kart.sit(g.s, g.q); r.kart.held = true
      r.pace = PACE[n] + EASE[this.map.stars]
      r.kart.pilot = driver({ way, lane: c.lane, skill: r.pace })
      r.settle()
      return r
    })
  }
  // Behind the wheel of its kart. `ride`: how it sat there.
  seat(walker, ride = null) {
    const { kart } = this
    kart.who[0] = 'me'; walker.drive?.seats?.(kart)
    walker.ride = ride?.car === kart ? ride : { seat: 0, car: kart, yaw: kart.yaw, lean: new Quaternion(), grips: null, since: 0, still: 9, hand: 0, was: kart.yaw, sat: 1, way: null }
    this.rides.place(walker)
  }
  // `phase` is set by the arcade: karts wait at the line only while it counts.
  // With a referee they are let go by the tick, not by the picture.
  turn(phase) { this.phase = phase; for (const k of [this.kart, ...this.racers.map(r => r.kart)]) k.held = phase === 'count' || !!this.begins }
  go(t) {
    this.running = this.racing = true; this.since = t; this.time = 0; this.ran = -TICK
    for (const k of [this.kart, ...this.racers.map(r => r.kart)]) k.held = false
    for (const r of this.racers) r.kart.warm = 0.3 + 0.5 * sin(t + r.id.charCodeAt(4)) ** 2 * (0.5 + this.map.stars * 0.1)
    // Gas in the last second before the start gives a push; on it for longer, the wheels only smoke.
    const { warm } = this.kart
    if (warm > 0.12 && warm < 1.05) { this.kart.boost(1.0, 'start') } else if (warm >= 1.05) { this.kart.stun = 0.35; this.kart.happen('smoke', 0.8) }
    for (const r of this.racers) if (r.kart.warm < 0.55) r.kart.push = 0.6
  }
  // After the rides have moved: the others, who touches whom, and what the player reached.
  update(t, walker, dt) {
    const { kart, stage, wish } = this
    if (!stage) return
    this.t = t
    // Its own kart goes with the rides, but here when there is a referee: then all of it is one tick.
    // The track is shared, so it hears the time of this race first.
    if (wish) { this.wish = null; stage.way.t = t - dt; if (!this.blind) this.truly(); kart.update(dt, wish); this.ran += dt } else this.others(dt)
    // Nobody saves time by a clock that runs slowly: so many ticks are so much time.
    const took = wish ? max(t - this.since, this.ran) : t - this.since
    const { laps } = this.map, { all } = this, karts = [kart]
    for (const r of this.racers) {
      const k = r.kart, gap = kart.s - k.s
      // Whoever is far ahead takes it easier, whoever is behind hurries, so the race stays a race.
      k.pace = r.done ? 0.6 : r.pace * (1 + (this.racing ? max(-0.05, min(0.05, gap / 1100)) : 0))
      k.update(dt)
      if (this.racing && !r.done && k.s >= all) { r.done = true; r.time = this.sum(took, k) }
      karts.push(k)
    }
    this.swing(t, karts)
    const touch = wish ? !kart.held : this.phase !== 'count'
    if (touch) for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) karts[i].bumps(karts[j])
    if (!wish) { for (const [, k] of this.guests) if (touch && k.live) kart.bumps(k, true) }
    else if (touch) for (const trail of this.trails.values()) if (trail.at(t - BEHIND, GHOST) && kart.bumps(GHOST, true)) this.touched = t
    if (this.blind) kart.pose(); else { for (const k of karts) k.pose(); for (const r of this.racers) r.settle() }
    this.rides.place(walker)
    if (kart.pilot) walker.ride.hand = 0.7
    // Facing the wrong way for a while: somebody should say so.
    this.wrong = this.running && kart.u > 3 && cos(kart.yaw) * -kart.at.fz + sin(kart.yaw) * kart.at.fx < -0.4 ? this.wrong + dt : 0
    if (!this.running) return
    this.time = this.sum(took, kart)
    const lap = kart.lap
    if (lap > this.flag && lap < laps) { this.flag = lap; this.events.push([lap === laps - 1 ? 'last' : 'lap', kart.x, kart.y, kart.z, lap + 1]) }
    if (kart.s >= all) {
      this.running = false; this.events.push(['finish', kart.x, kart.y, kart.z, 0])
      kart.pilot = this.homewards(); kart.pace = 0.6
      return this.time
    }
  }
  // What counts in the end: the seconds on the clock, and those that come on top of them.
  sum(took, kart) { return took + this.lost(kart) }
  lost(kart) { return 0 }
  homewards() { return driver({ way: this.stage.way, lane: 0, skill: 0.4 }) }

  // ---- With a referee ----------------------------------------------------------
  // How the race stands, for the referee and its page to agree on.
  keep() { const s = { kart: this.kart.keep(), crew: this.racers.map(({ kart, done, time }) => ({ ...kart.keep(), done, time })) }; for (const k of KEPT) s[k] = this[k]; return s }
  put(s) {
    const { kart } = this
    for (const k of KEPT) this[k] = s[k]
    if (this.racers.length !== s.crew.length) this.crew(s.crew.length)
    kart.pilot = s.kart.slides === null ? null : this.homewards(); kart.put(s.kart)
    this.racers.forEach((r, i) => { const { done, time, ...k } = s.crew[i]; r.done = done; r.time = time; r.kart.put(k); r.drawn = false; POSE.forEach((p, i) => { r.was[i] = k[p] }) })
  }
  // Between two ticks all others are drawn on their way too, `late` seconds before the last one.
  shown(late) {
    if (!this.stage) return
    const t = this.t = (this.now ?? this.t) - late, m = 1 - late / TICK
    for (const r of this.racers) {
      const { kart: k, was, is } = r
      if (!r.drawn) { POSE.forEach((p, i) => { is[i] = k[p] }); r.drawn = true }
      if (hypot(is[0] - was[0], is[1] - was[1], is[2] - was[2]) < 3) POSE.forEach((p, i) => { k[p] = was[i] + (i < 3 ? is[i] - was[i] : near(is[i] - was[i])) * m })
      k.pose(); r.settle()
    }
    for (const [id, trail] of this.trails) {
      const k = this.guest(id)
      k.live = trail.at(t - BEHIND, k)
      if (k.live) this.rolls(k); else if (t - trail.rows.at(-1)[0] > 3) this.gone(id)
    }
  }
  // Back to where they really are, before the next tick.
  truly() { for (const r of this.racers) { const { kart: k, was, is } = r; if (r.drawn) POSE.forEach((p, i) => { k[p] = is[i] }); r.drawn = false; POSE.forEach((p, i) => { was[i] = k[p] }) } }
  // A friend's kart, as the referee has it.
  marked(id, t, a) { if (!this.stage || !this.together) return; if (!this.trails.has(id)) this.trails.set(id, new Trail()); this.trails.get(id).add(t, a) }
  swing(t, karts) {
    this.stage.way.t = t                                     // for drivers, who look where they are going
    for (const c of this.stage.cross) {
      const q = c.q(t), x = c.at[0] + c.r[0] * q, z = c.at[2] + c.r[1] * q, y = c.y(q) + c.up(t)
      for (const k of karts) if (y - k.y < 0.75 && k.y - y < 1.4 && hypot(k.x - x, k.z - z) < c.size + 0.45) { const side = sign((k.x - x) * c.r[0] + (k.z - z) * c.r[1]) || 1; k.thrown(c.r[0] * side * 4.5, c.r[1] * side * 4.5) }
    }
    for (const s of this.stage.swings) {
      const a = s.angle(t), q = s.long * sin(a), x = s.at[0] + s.r[0] * q, z = s.at[2] + s.r[1] * q, y = s.at[1] - s.long * cos(a)
      for (const k of karts) if (abs(k.y + 0.5 - y) < s.ball + 0.6 && hypot(k.x - x, k.z - z) < s.ball + 0.6) { const v = s.speed(t), push = (sign(v) || 1) * (4 + abs(v) * 1.2); k.thrown(s.r[0] * push, s.r[1] * push) }
    }
  }
  // Who is how far, for the list on the screen: the dogs of the village only.
  rivals() { return this.racers.map(r => ({ name: r.name, far: this.part(r.kart), time: r.time, done: r.done, mine: false, coat: r.kart.coat })) }
  // Every kart there is to draw.
  *karts() { yield this.kart; for (const r of this.racers) yield r.kart; for (const k of this.guests.values()) if (k.live) yield k }

  // ---- Between players -----------------------------------------------------
  // What this kart does, for the others, about twelve times a second.
  says(t) {
    if (t < this.next && this.next - t < 1) return null
    this.next = t + TALK
    const k = this.kart, r = v => Math.round(v * 1000) / 1000
    return [r(t % 1e5), r(k.x), r(k.y + k.lifts), r(k.z), r(k.yaw + k.twirl), r(k.pitch), r(k.roll), r(k.wheel), r(k.vx), r(k.vz), r(k.s), k.slide, k.push > 0 ? 1 : 0]
  }
  gone(id) { this.guests.delete(id); this.trails.delete(id) }
  guest(id) {
    let k = this.guests.get(id)
    if (!k) { k = this.fresh(this.makes('Kart', COATS[1 + [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % (COATS.length - 1)])); k.reel = new Reel(); k.who = [id]; this.guests.set(id, k) }
    return k
  }
  rolls(k) { k.u = hypot(k.vx, k.vz); k.whirl = k.u / TOP * 9; k.gas = 1; k.drift = k.slide ? 5 : 0; k.pose() }
  heard(id, a) {
    if (!this.stage || !Array.isArray(a) || a.length !== 13 || !a.every(Number.isFinite)) return
    const { middle: [mx, , mz], size: [w, d], wild, heights: [low, high] = wild ? [800, 1200] : [940, 1060] } = this.stage.way
    if (abs(a[1] - mx) > w / 2 + 40 || abs(a[3] - mz) > d / 2 + 40 || a[2] < low || a[2] > high || a.slice(8, 10).some(v => abs(v) > 60)) return
    this.guest(id).reel.add({ t: a[0], a: a.slice(1) })
  }
  // Friends' karts, between the last two things heard of them.
  others(dt) {
    for (const [id, k] of this.guests) {
      const now = k.reel.tick(dt)
      if (k.reel.silent > 3) { this.guests.delete(id); continue }
      if (!now) continue
      const [{ a }, { a: b }, m] = now, on = i => a[i] + (b[i] - a[i]) * m, turn = i => a[i] + near(b[i] - a[i]) * m
      Object.assign(k, { x: on(0), y: on(1), z: on(2), yaw: turn(3), twirl: 0, pitch: on(4), roll: on(5), wheel: max(-1, min(1, on(6))), vx: b[7], vz: b[8], s: on(9), slide: sign(b[10]), push: b[11] ? 0.3 : 0, live: true })
      this.rolls(k)
    }
  }
}
export { MAPS }
