import { AHEAD, MAPS, build, layOut } from '../world/parkour.js'
import { Plan } from '../world/kit.js'
import { THEMES } from '../world/arenas.js'

// One dog on one map of the parkour shop: what moves there moves by the clock on the wall, so
// that all players see the same; bars, balls and gloves knock dogs over; a fall brings them
// back to the last flag while the time runs on.
const { sin, cos, hypot, min, max, abs, sign, floor } = Math
const on = ([a, b, c, d], w, r = 0.12) => w.x > a - r && w.x < c + r && w.z > b - r && w.z < d + r
const KEPT = ['flag', 'reached', 'falls', 'running', 'since', 'safe', 't', 'time']
export const GONE = -500                                      // where a tile is while it is not there

// How much of a tile is there: 1 it is, less than 1 it trembles and will soon be gone, 0 gone.
export function there(d, t) {
  const p = ((t / d.every + d.late) % 1 + 1) % 1
  return p >= d.stay ? 0 : p > d.stay - 0.9 / d.every ? (d.stay - p) * d.every / 0.9 : 1
}

export class Parkour {
  // `built`: the maps that are there already, when several play on the same ones, see server/games.js.
  constructor(walls, spots, built = new Map()) {
    this.walls = walls; this.spots = spots
    this.built = built; this.chance = Math.random
    this.map = null; this.t = 0; this.safe = 0; this.flag = 0; this.time = 0; this.reached = 0
    this.running = false; this.falls = 0
    // What the arcade asks of every game, see arcade.js.
    // `steps`: with a referee it goes tick by tick on both sides, see steps.js.
    this.name = 'Parkour'; this.steps = true; this.maps = MAPS; this.low = true; this.medal = medal
    this.events = []                                          // [what, x, y, z, number] for eyes and ears
  }
  // Everything of a map, made when it is first asked for.
  get(map) {
    if (this.built.has(map)) return this.built.get(map)
    const way = layOut(map), kit = build(way, map.theme, map.key, new Plan()), { walls } = this
    for (const b of kit.solids) walls.blocks.add(b)
    const movers = way.decks.filter(d => d.kind === 'float' || d.kind === 'blink').map((d, i) => {
      const b = [d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz, d.top - d.thick, d.top, 0, 0], f = { deck: d, b, off: [0, 0, 0], there: 1 }
      if (d.path) { b.went = [0, 0, 0]; b.speed = [0, 0, 0]; b.off = f.off; f.float = way.floats.push(f); b.float = f.float }
      walls.blocks.add(b, d.reach)
      return f
    })
    for (const { b, speed } of way.belts) { b.speed = speed; b.went = [0, 0, 0] }
    // Where the things that hit are, in the world.
    const spot = (o, up) => { const { deck: d, along = 0 } = o, [fx, fz] = AHEAD[d.h]; return { ...o, f: [fx, fz], r: [-fz, fx], at: [d.x + fx * along, d.top + up, d.z + fz * along] } }
    const all = { kind: 'parkour', map, way, kit, movers, sweepers: way.sweepers.map(s => spot(s, s.high)), swings: way.swings.map(s => spot(s, s.up)), fists: way.fists.map(s => spot(s, 0)) }
    this.built.set(map, all)
    return all
  }
  enter(map, walker) {
    this.map = map; this.stage = this.get(map)
    this.spots.vines.push(...this.stage.kit.vines.filter(v => !this.spots.vines.includes(v)))
    walker.arena = true; walker.g = THEMES[map.theme].g ?? 12
    this.running = false; this.flag = this.reached = this.falls = 0; this.time = 0
    this.move(this.t, 0, true)
  }
  leave(walker) {
    this.map = this.stage = null; this.running = false
    walker.arena = false; walker.g = 12
  }
  // To the start; several players stand side by side.
  ready(walker, place = 0, of = 1) {
    this.flag = this.reached = this.falls = 0; this.time = 0; this.running = false
    const { room } = this.stage.way.flags[0]
    if (!room) { this.to(walker, (place - (of - 1) / 2) * min(0.85, 3.4 / of)); return }
    // Many of them, in rows.
    const row = min(of, floor(room[0] * 2) + 1)
    this.to(walker, place % row - (row - 1) / 2, floor(place / row) * 1.1 - 0.5)
  }
  go(t) { this.running = true; this.since = t; this.time = 0; this.safe = 0.5 }
  to(walker, aside = 0, behind = 0) {
    const { at: [x, y, z], yaw } = this.stage.way.flags[this.flag]
    walker.tumble = walker.dive = walker.climb = walker.ride = null
    Object.assign(walker, { x: x + cos(yaw) * aside - sin(yaw) * behind, z: z + sin(yaw) * aside + cos(yaw) * behind, foot: y, yaw, pitch: -0.16, rise: 0, grounded: true, leap: 0, vault: null, jerk: 0, lift: 0, low: 0 })
    walker.go[0] = walker.go[1] = walker.drift[0] = walker.drift[1] = 0
    this.safe = 0.7
  }
  // Where many play, they come back all over the platform and not all on one spot.
  back(walker) { const { room } = this.stage.way.flags[this.flag]; this.to(walker, ...room ? [(this.chance(0) * 2 - 1) * room[0], (this.chance(1) * 2 - 1) * room[1] - 0.6] : []); this.falls++; this.tell('back', walker) }
  tell(what, { x, foot, z }, n = 0) { this.events.push([what, x, foot, z, n]) }

  // Where this dog stands in the game, for the referee and its page to agree on.
  keep() { const { flag, reached, falls, running, since, safe, t, time } = this; return { flag, reached, falls, running, since, safe, t, time } }
  put(kept) { for (const k of KEPT) this[k] = kept[k] }
  // Between two ticks a dog is drawn on its way, and so is what it stands on. The next tick puts it right.
  shown(late) {
    const t = this.t - late
    for (const f of this.stage.movers) if (f.deck.path) f.off = f.b.off = f.deck.path(t)
    this.stage.t = NaN
  }

  move(t, dt, anew = false) {
    // Somebody else on this map had it at another moment: back to where it was for this dog.
    if (!anew && this.stage.t !== this.t) this.move(this.t, 0, true)
    this.t = this.stage.t = t
    for (const f of this.stage.movers) {
      const { deck: d, b } = f
      if (d.path) {
        const now = d.path(t), { off } = f, jump = anew || abs(now[0] - off[0]) + abs(now[1] - off[1]) + abs(now[2] - off[2]) > 1.2, soon = d.path(t + 0.01)
        for (let i = 0; i < 3; i++) { b.went[i] = jump ? 0 : now[i] - off[i]; b.speed[i] = (soon[i] - now[i]) / 0.01 }
        b[0] = d.x - d.hx + now[0]; b[2] = d.x + d.hx + now[0]; b[1] = d.z - d.hz + now[2]; b[3] = d.z + d.hz + now[2]; b[5] = d.top + now[1]; b[4] = b[5] - d.thick
        f.off = b.off = now
      } else { f.there = there(d, t); b[5] = f.there ? d.top : GONE; b[4] = b[5] - (f.there ? d.thick : 0) }
    }
    for (const { b, speed } of this.stage.way.belts) for (let i = 0; i < 3; i++) b.went[i] = speed[i] * dt
  }
  // The time for a medal: 3 gold, 2 silver, 1 bronze.
  goal(map, n) { return map.par * MEDALS[min(3, n) - 1] }
  // No dog is that fast: a time below it is not believed.
  least(map) { return map.par * 0.4 }
  // Before the walker's own update; `t` is the time of day in seconds. Gives the time at the end.
  update(t, walker, dt) {
    if (!this.map) return
    this.safe = max(0, this.safe - dt)
    this.move(t, dt)
    if (this.running) this.time = t - this.since
    const { way } = this.stage, { flags, goal, decks } = way
    if (walker.foot < flags[this.flag].fall || abs(walker.x - way.middle[0]) > 96 || abs(walker.z - way.middle[2]) > 96) { this.back(walker); return }
    if (this.running && walker.grounded && !walker.tumble && !walker.climb) {
      for (const d of decks) { if (d.go > this.reached && !d.path && !d.slope && abs(walker.foot - d.top) < 0.4 && abs(walker.x - d.x) < d.hx + 0.1 && abs(walker.z - d.z) < d.hz + 0.1) this.reached = d.go }
      for (let i = flags.length - 1; i > this.flag; i--) if (abs(walker.foot - flags[i].at[1]) < 0.2 && on(flags[i].on, walker)) { this.flag = i; this.tell('flag', walker, i) }
      if (on(goal.on, walker) && abs(walker.foot - goal.high) < 0.2) { this.running = false; this.reached = decks.at(-1).go; this.tell('finish', walker); return this.time }
    }
    if (!walker.tumble && !walker.dive && !this.safe) this.hits(walker)
  }
  // What stands on the screen while it goes on.
  line(time) { return `${time} · ${this.flag}/${this.stage.way.flags.length - 1} flags` }
  get far() { return this.stage ? this.reached / this.stage.way.decks.at(-1).go : 0 }
  throws(walker, v, hard) { walker.thrown(v); walker.hits.push(['hit', hard]); this.safe = 1.2; this.tell('hit', walker) }
  hits(walker) {
    const { t, stage } = this, { x, z, foot: y } = walker, tall = 0.88 - 0.3 * walker.low
    for (const s of stage.sweepers) {
      const dx = x - s.at[0], dz = z - s.at[2], low = s.at[1]
      if (abs(dx) > s.long + 2 || abs(dz) > s.long + 2 || y > low + 0.1 || y + tall < low - 0.12) continue
      const a = s.turn(t), u = cos(a), w = -sin(a), far = max(-s.long, min(s.long, dx * u + dz * w))
      if (hypot(dx - far * u, dz - far * w) < 0.33) { const way = (sign(far) || 1) * sign(s.speed); this.throws(walker, [w * way * 3.6 + dx * 0.5, 2.6, -u * way * 3.6 + dz * 0.5], 0.8); return }
    }
    for (const s of stage.swings) {
      const a = s.angle(t), q = s.long * sin(a), by = s.at[1] - s.long * cos(a), [rx, rz] = s.r
      if (hypot(x - s.at[0] - rx * q, y + 0.45 - by, z - s.at[2] - rz * q) < s.ball + 0.3) { const v = s.speed(t), push = (sign(v) || 1) * (2.5 + abs(v) * 1.3); this.throws(walker, [rx * push, 2.2, rz * push], 1); return }
    }
    for (const f of stage.fists) {
      const p = f.phase(t), dx = x - f.at[0], dz = z - f.at[2], q = dx * f.r[0] + dz * f.r[1], along = dx * f.f[0] + dz * f.f[1], front = f.side * (f.from - f.far * f.out(t))
      if (p < 0.24 && abs(along) < f.wide + 0.2 && (q - front) * f.side > -0.24 && (q - front) * f.side < 1.5 && y > f.at[1] - 0.3 && y < f.at[1] + 0.9) { this.throws(walker, [-f.side * f.r[0] * 5.4 + f.f[0] * along * 1.5, 2.6, -f.side * f.r[1] * 5.4 + f.f[1] * along * 1.5], 1); return }
    }
  }
}
// What a time is worth: 3 gold, 2 silver, 1 bronze, 0 a warm handshake.
export const MEDALS = [2.8, 1.75, 1.25]
export const medal = (map, time) => time ? MEDALS.reduce((n, f, i) => time <= map.par * f ? i + 1 : n, 0) : 0
export { MAPS }
