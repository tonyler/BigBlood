import { Buggy } from '../src/game/buggy.js'
import { Match, TEAMS, set, spot } from '../src/game/match.js'
import { Own, lays, wraps } from '../src/game/own.js'
import { LONG } from '../src/game/match.js'
import { TICK } from '../src/game/tennis.js'
import { PITCHES } from '../src/world/pitches.js'

// The Fetch Cup at the referee. A match is there once for all who are in it: the ball, the dogs of the village, the
// clock and the goals. Every player's own ticks arrive here in their turn, and the ball meets each player exactly where
// that one was in them, one tick of the ball for one of the player. A page does the same with its own ticks as soon
// as they happen and the ball comes out the same, so nobody waits for the line to feel a kick. See src/game/own.js.
const { max, min } = Math
const WHOLE = 4                                               // seconds until everybody hears again how it all stands
const IDLE = 60                                               // seconds the dogs go on dancing after the end
const GUESS = 15                                              // ticks somebody whose line is silent goes on as before
const LOOKS = 30, SPARE = 2, MOST = 30                        // so often it is seen whether ticks pile up, how many may, and never more

class Cup {
  constructor(judge, map, together) {
    this.stage = lays(map, judge.world.walls, judge.world.pitches ??= new Map())
    Object.assign(this, { judge, map, together, parts: new Set(), match: new Match(map, judge.world.walls), begins: 0, since: 0, ended: 0, running: false, stepped: judge.clock(), next: 0, no: '' })
    this.match.again = () => { for (const part of this.parts) part.stands() }
  }
  awake({ p }) { return this.judge.players.get(p.id) === p }
  // Into the team with fewer players; a dog of the village makes room.
  joins(part, i) {
    const { match } = this, n = [0, 1].map(t => match.fighters.filter(o => o.team === t && !o.bot).length), shared = this.no || this.parts.size
    const team = shared ? n[0] <= n[1] ? 0 : 1 : i % 2, taken = o => o.team === team && !o.bot
    let place = shared ? 0 : i >> 1
    while (match.fighters.some(o => taken(o) && o.n === place)) place++
    match.fighters = match.fighters.filter(o => o.team !== team || o.n !== place)
    const o = part.o = match.fighter(part.p.id, team, place, { name: part.p.name, row: () => part.next() })
    match.fighters.push(o); part.round = this; this.parts.add(part); part.stands(false)
    if (match.phase !== 'off') this.fresh()
  }
  quits(part) {
    const { match } = this, { o } = part
    this.parts.delete(part); part.round = null
    if (!this.parts.size) { this.judge.games.fights.delete(this); return }
    if (match.phase !== 'off') match.without(o.id); else match.fighters = match.fighters.filter(q => q !== o)
    this.fresh()
  }
  counts(until) { this.begins = until }
  opens() { const { begins } = this; this.begins = 0; this.since = begins; this.running = true; this.match.full(); this.match.go(); this.fresh() }

  // ---- Twenty times a second ----
  step(now) {
    const { match } = this
    // All who begin together are in by now: dogs of the village on the places that are left.
    if ((this.begins || !this.together) && !this.filled) { this.filled = true; match.full(); this.fresh() }
    if (this.begins && now >= this.begins) this.opens()
    const dt = max(0, min(0.1, now - this.stepped)), here = [...this.parts].filter(part => this.awake(part)); this.stepped = now
    if (!here.length || match.over && now - this.ended > IDLE) return
    match.step(dt)
    const news = match.news.splice(0)
    if (news.length) { this.say(news); if (news.some(l => l[0] === 'over')) this.ends(now); this.fresh() }
    if (now >= this.next) { this.next = now + WHOLE; for (const part of here) this.greets(part) }
    for (const part of here) this.judge.tell(part.p.id, wraps(match, part.o, part.n))
  }
  ends(now) {
    this.running = false; this.ended = now
    for (const part of this.parts) { part.over = part.time; part.running = false; this.judge.games.ends(part.p, now) }
  }

  // ---- What the pages are told ----
  say(l) { for (const part of this.parts) if (this.awake(part)) this.judge.tell(part.p.id, { t: 'fight', q: part.p.asked, l }) }
  // Who is in it or how it stands has changed: everybody hears all of it.
  fresh() { this.next = 0 }
  greets({ p, o }) {
    const { match: m } = this
    if (!this.judge.players.has(p.id)) return
    this.judge.tell(p.id, { t: 'fight', q: p.asked, all: { s: m.score, ph: m.phase, left: Math.round(m.left * 100) / 100, gold: m.golden ? 1 : 0, glad: m.glad ?? -1, me: o.no, f: m.fighters.map(f => [f.id, f.no, f.team, f.n, f.goals, f.bot ? 1 : 0]) } })
  }
}

// One player's part in it, as server/games.js wants a game.
export class FetchPart {
  constructor(judge, p) {
    Object.assign(this, { judge, p, maps: PITCHES, map: null, low: false, falls: 0, round: null, o: null, own: new Own(), buggy: null, wish: null, queue: [], last: null, n: 0, held: 0, beats: 0, least: 99, events: [], begins: 0, over: null, running: false, together: false, does: 0, touched: -9, face: null, racers: [] })
  }
  // By how many goals, for the best list; and how much of it is over.
  get time() { const s = this.round?.match.score, { team } = this.o ?? {}; return s ? max(0, s[team] - s[1 - team]) : 0 }
  // The same for both teams, less than nothing for who is behind.
  get margin() { const s = this.round?.match.score, { team } = this.o ?? {}; return s ? s[team] - s[1 - team] : 0 }
  get far() { const m = this.round?.match; return !m || m.phase === 'off' ? 0 : m.over ? 1 : min(0.99, m.golden ? 0.95 : 1 - m.left / LONG) }
  get kart() { return this.map?.buggies ? this.buggy : null }
  karts() { return this.kart ? [this.kart] : [] }
  enter(map, w) {
    this.map = map; w.arena = true; w.g = map.g ?? 12
    this.buggy = map.buggies ? new Buggy('', TEAMS[0].coat).enter(map.pitch, map.at) : null
    // So far above the lands no trunk is in anybody's way.
    if (w.walls.length) { this.walls = w.walls; w.walls = Object.assign(new Float32Array(0), { blocks: w.walls.blocks }) }
  }
  leave(w) {
    this.round?.quits(this); this.o = this.map = this.buggy = null; this.running = false; w.arena = false; w.g = 12; w.ride = null
    if (this.walls) w.walls = this.walls
    this.walls = null
  }
  // Back to the start: alone in a match of its own, with others in one of its own until they begin.
  ready(w, i) {
    this.round?.quits(this); this.running = false
    this.into(new Cup(this.judge, this.map, this.together), i)
  }
  into(round, i) { this.judge.games.fights.add(round); round.joins(this, i) }
  // It counts. The same number: the same match, and one moment for all in it.
  counts(until, number) {
    if (this.together) {
      let shared = null
      for (const r of this.judge.games.fights) if (r instanceof Cup && r.no === number) shared = r
      this.round.quits(this)
      shared ??= Object.assign(new Cup(this.judge, this.map, true), { no: number })
      this.into(shared, 0)
      if (shared.running || shared.begins) return shared.begins || shared.since
    }
    this.round.counts(until)
    return until
  }
  go() { this.running = true; if (this.round.begins) this.round.opens() }
  // To its place. `tell`: its page did not know.
  stands(tell = true) {
    const { p: { w }, map, o, kart } = this, [x, y, z, yaw] = spot(map, o.team, o.n)
    this.own.clear(); this.queue.length = 0; this.last = null; this.held = this.beats = 0; this.least = 99; this.face = yaw; this.n = this.p.next - 1
    if (kart) { kart.sit(x - map.at[0], z - map.at[2], yaw); this.seat(w) } else set(w, [x, y, z, yaw])
    Object.assign(o.now, { x: x - map.at[0], y: 0, z: z - map.at[2], vx: 0, vy: 0, vz: 0, yaw, pitch: 0, age: 99, swing: this.own.swing }); o.used = this.own.swing; o.kart = kart
    if (tell) { this.judge.fix(this.p, '', 0, true); this.judge.games.stands(this.p) }
  }
  seat(w) {
    const { kart } = this
    kart.who[0] = 'me'
    w.ride = { seat: 0, car: kart, yaw: kart.yaw, grips: null, since: 0, still: 9, hand: 0, was: kart.yaw, sat: 1, way: null }
    ;[w.x, w.foot, w.z] = kart.spot(...kart.seats[0])
  }
  // ---- One tick of its own ----
  update(now, w) {
    const { own, kart, map, round, o, queue } = this, { wish } = this
    this.wish = this.face = null
    if (kart) kart.held = this.begins > 0
    const row = own.tick(w, kart, map.at, this.does, wish, kart ? round.match.fighters.filter(q => q !== o).map(q => q.now) : [])
    if (own.bumped) this.touched = now
    row.n = this.p.next - 1
    queue.push(row)
    if (queue.length > MOST) queue.splice(0, queue.length - 4)
  }
  // And one of the ball: this player's next one. Ticks come in handfuls and not evenly, so a few are kept; when they
  // run out it goes on as it went, and from then on a few more are kept.
  next() {
    const { queue } = this
    this.least = min(this.least, queue.length)
    if (++this.beats >= LOOKS) { if (this.least > SPARE) queue.splice(0, Math.ceil((this.least - SPARE) / 2)); this.beats = 0; this.least = 99 }
    if (queue.length) { this.held = 0; this.last = queue.shift(); this.n = this.last.n; return this.last }
    const { last: r } = this
    if (!r) return null
    if (++this.held > GUESS) return this.last = { ...r, vx: 0, vy: 0, vz: 0, age: 99 }
    return this.last = { ...r, x: r.x + r.vx * TICK, z: r.z + r.vz * TICK, age: min(99, r.age + 1) }
  }
  keep() {
    const { o, own, kart, running, round, face } = this
    this.face = null
    return { no: round.no, running, since: round.since, team: o.team, n: o.n, face, own: own.keep(), kart: kart?.keep() ?? null }
  }
  greets() { this.round?.greets(this) }
}
