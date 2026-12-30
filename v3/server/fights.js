import { Dodgeball, CATCH, MAPS as DODGE } from '../src/game/dodgeball.js'
import { HITS, Paintball, MAPS as PAINT } from '../src/game/paintball.js'
import { DOGS_LATE, check, open, packs, spread, start, works } from '../src/game/fights.js'
import { picture, thin } from '../src/game/friends.js'
import { ASK, DOGS } from '../src/game/steps.js'
import { TICK, Walker } from '../src/game/walker.js'

// Paintball and dodgeball at the referee. One round is there once for all who are in it: who stands where, every
// ball in the air, whom it meets, the dogs of the village, the clock and the points. A player's own paws go tick by
// tick with its wishes, see `works` in src/game/fights.js; a page only says what is pressed and where it looks.
const { hypot, max, min, random, round } = Math
const FRIENDS_LATE = 0.16, MOST = 0.36                        // how far back a shooter may be looking: its friends run that late on its screen, and its line
const KEEPS = 12                                              // places kept of each, twenty a second
const SPARE = 0.05                                            // seconds a catch may be off, since lines are uneven
const WAITS = 0.7                                             // seconds a page has to say that it has the ball it was given
const WHOLE = 4                                               // seconds until everybody hears again how it all stands
const WRONG = 30                                              // so many ticks a page may believe something else about its paws
const IDLE = 60                                               // seconds the dogs go on dancing after the end
const cm = v => round(v * 100) / 100
const ghost = { x: 0, foot: 0, z: 0, low: 0 }

const judged = Base => class extends Base {
  constructor(judge, map, together) {
    const walls = new Float32Array(0), body = new Walker(walls)
    walls.blocks = judge.world.walls.blocks
    super(walls, judge.world.fights ??= new Map())
    Object.assign(this, { judge, together, parts: new Set(), begins: 0, stepped: judge.clock(), flown: judge.clock(), born: judge.clock(), beat: 0, next: 0, over: null })
    this.me.mine = false
    this.enter(map, body); this.stage.kept = true
    this.turn('wait')
    if (together) { this.ready(body); this.fighters = [] }
    this.t = this.stepped
  }
  awake({ p }) { return this.judge.players.get(p.id) === p }

  // ---- Who is in it ----
  // Into the corner that is its own; alone with the dogs of the village.
  joins(part, i) {
    const { p } = part, o = part.o = this.fighter(p.id, { name: p.name, part, body: p.w, clock: 0, shot: 0, past: [], held: false })
    part.round = this; this.parts.add(part); this.empties(o)
    if (this.together) { this.fighters.push(o); this.place(o, this.starts[this.corners()[i % this.starts.length]]); return }
    this.me = o; this.seed = p.asked; this.ready(p.w)
  }
  quits(part) {
    const { o } = part
    this.loses?.(o)
    this.parts.delete(part); this.fighters = this.fighters.filter(q => q !== o); part.round = null
    if (!this.parts.size) this.judge.games.fights.delete(this)
  }
  draw() { return start(this.me.id, this.seed) }
  counts(until) { this.begins = until; this.turn('count') }
  opens() { const { begins } = this; this.begins = 0; this.go(begins); this.turn('play') }
  gather() {}
  // How a dog of the village looks is only worked out when there is a picture of it to send.
  arm(bot, n) {
    super.arm(bot, n)
    const { settle } = bot; let spent = 0
    bot.settle = (dt, extra) => { spent += dt; if (this.beat % 2 === 0) { settle.call(bot, spent, extra); spent = 0 } }
  }
  place(o, at) {
    super.place(o, at)
    if (o.past) o.past.length = 0
    if (o.part) Object.assign(o.part, { fell: null, face: at[3] })
  }

  // ---- Twenty times a second ----
  step(now) {
    let here = 0
    for (const part of this.parts) {
      const { o, p } = part
      if (this.awake(part)) { here++; o.body = p.w } else if (o.body) { this.loses?.(o); o.body = null; o.past.length = 0; part.news.length = 0 }
    }
    if (this.begins && now >= this.begins) this.opens()
    const dt = max(0, min(0.1, now - this.stepped)); this.stepped = now
    // Nobody looks: only the clock goes on.
    if (!here) { this.flown = now; if (this.running && now - this.since >= this.long) this.ends(now); return }
    if (this.phase === 'done' && !this.together && now - this.ended > IDLE) return
    if (this.update(now, this.me.body, dt) != null) this.ends(now)
    this.events.length = 0
    for (const o of this.fighters) if (o.body) {
      const past = o.past ??= [], h = past.length < KEEPS ? {} : past.shift(), { x, foot, z, low } = o.body
      Object.assign(h, { t: now, x, foot, z, low }); past.push(h)
    }
    if (!this.together && this.beat++ % 2 === 0) this.pictures(now)
    if (now >= this.next) { this.next = now + WHOLE; for (const part of this.parts) this.greets(part) }
    this.flush()
  }
  ends(now) {
    this.running = false; this.ended = now; this.turn('done')
    for (const part of this.parts) { part.over = part.o.outs; part.running = false; this.judge.games.ends(part.p, now) }
  }
  // Balls fly in ticks as on a page, however rarely somebody looks here.
  flies() {
    const now = this.t
    let t = this.flown
    if (this.balls.some(b => !b.by && !b.still)) while (t + TICK <= now + 1e-9) { t += TICK; this.t = t; super.flies(TICK) } else { super.flies(now - t); t = now }
    this.flown = t; this.t = now
  }

  // ---- By which rules ----
  rules() { return true }
  // What players walk over they take in their own ticks.
  picks(o) { return !!o.bot }
  at(o) { return o.part ? o.clock : this.t }
  luck(o) { return o.part ? spread(o, o.id) : random() }
  looks() { return false }
  // As it stood on the screen of whoever shoots: its line was measured from here, whatever its page says.
  seen(o, by) {
    const { past } = o
    if (!by?.part || !past?.length || !o.body) return o.body
    const at = this.t - min(MOST, (by.part.p.trip ?? 0.1) + (o.bot ? DOGS_LATE : FRIENDS_LATE))
    let i = past.length - 1
    if (at >= past[i].t) return o.body
    while (i > 0 && past[i].t > at) i--
    const a = past[i], b = past[i + 1] ?? a, k = b === a ? 0 : max(0, (at - a.t) / (b.t - a.t))
    for (const n in ghost) ghost[n] = a[n] + (b[n] - a[n]) * k
    return ghost
  }
  outs(o, by, v) {
    if (o.down) return
    const { part, body } = o
    // A player is thrown a moment later: its page is told first from where, and throws it the same way.
    if (part) { part.fell = { v, yaw: body.yaw }; o.body = { x: body.x, foot: body.foot, z: body.z } }
    super.outs(o, by, v); o.body = body
    this.say(['o', o.id, by && by !== o && this.fighters.includes(by) ? by.id : null, o.falls, by?.outs ?? 0])
    if (part) { this.judge.fix(part.p, '', 0, true); body.thrown(v) }
  }
  back(o) {
    super.back(o)
    this.say(['b', o.id])
    if (o.part) { this.judge.fix(o.part.p, '', 0, true); this.judge.games.stands(o.part.p) }
  }
  takes(g, o) { super.takes(g, o); this.say(['p', g.n, g.count, cm(g.gone), o.id]) }

  // ---- What the pages are told ----
  say(what, but = null, only = null) { for (const part of this.parts) if (part.o !== but && (!only || part.o === only) && part.news.length < 200) part.news.push(what) }
  flush() { for (const part of this.parts) if (part.news.length) { const l = part.news; part.news = []; if (this.awake(part)) this.judge.tell(part.p.id, { t: 'fight', q: part.p.asked, l }) } }
  greets({ p, o }) {
    if (!this.judge.players.has(p.id)) return
    const balls = this.verb && this.balls.map(b => [...[b.x, b.y, b.z, b.vx, b.vy, b.vz].map(cm), b.hot ? 1 : 0, b.still ? 1 : 0, b.by?.id ?? null, b.from?.id ?? null])
    this.judge.tell(p.id, { t: 'fight', q: p.asked, all: { f: this.fighters.map(f => [f.id, f.outs, f.falls, f === o ? f.hurt : 0, cm(f.down), cm(f.safe)]), g: this.gifts.map(g => [g.count, cm(g.gone)]), ...balls && { b: balls } } })
  }
  pictures(now) {
    this.fighters.filter(o => o.bot).forEach(({ body }, n) => {
      const frame = thin(picture(now - this.born, body, body.doing, null), 4)
      frame[0] = 2; frame[1] = DOGS + n
      for (const part of this.parts) if (this.awake(part)) this.judge.tell(part.p.id, frame)
    })
  }
}

class Paint extends judged(Paintball) {
  empties(o) { this.kit(o) }
  shoots(o) {
    const was = this.balls.length
    if (!super.shoots(o)) return false
    for (const b of this.balls.slice(was)) { b.born = this.t; this.say(['f', o.id, ...[b.x, b.y, b.z, b.vx, b.vy, b.vz].map(cm)], o) }
    return true
  }
  mark() {}
  strikes(b, o, head) {
    if (!this.running || o.safe > this.t) return
    const { by } = b
    if (by.part) this.say(['h', o.id, head ? 1 : 0, ...[b.x, b.y, b.z].map(cm)], null, by)
    if (o.part) this.say(['u', by.id, head ? 1 : 0, min(HITS, o.hurt + (head ? 2 : 1))], null, o)
    this.hurt(o, by, head, b)
  }
}

class Dodge extends judged(Dodgeball) {
  empties(o) { this.free(o) }
  tries(o) { o.tried = this.t }
  sends(o, b, v) { super.sends(o, b, v); b.born = this.t; b.due = null; this.say(['t', b.n, o.id, ...v.map(cm)]) }
  takesBall(o, b) { super.takesBall(o, b); b.due = null; this.say(['g', b.n, o.id, this.catching ? 1 : 0]) }
  // A ball that rolls is a little further here than on the screen of whoever walks over it. So its page says which one
  // it has, and here it is seen whether that one was in reach then.
  reaches(o, b) { return super.reaches(o, b) && (!o.part || b.still || this.claimed === b) }
  claims(o, n, fire) {
    const b = this.balls[n - 1]
    // Taken a few ticks later than there: what the paw was doing counts from when its page had it.
    if (n !== o.claim) { o.claim = n; o.firm = o.held }
    o.firm &&= fire
    if (!b || o.ball || b.by || b.hot || b.due || !o.body) return
    const { x, y, z } = b, since = this.t - min(MOST, o.part.p.trip ?? 0.1) - 0.1
    this.claimed = b
    let near = this.reaches(o, b)
    for (const at of b.past ?? []) { if (near) break; if (at.t < since || at.throw !== b.throw || at.hot) continue; b.x = at.x; b.y = at.y; b.z = at.z; near = this.reaches(o, b); b.x = x; b.y = y; b.z = z }
    this.claimed = null
    if (near) { this.takesBall(o, b); o.held = o.firm }
  }
  // It has the ball in its paws when its page knows so, or a swing would begin at two moments.
  paws(o, fire, dt) {
    const { ball: b } = o
    if (b && o.claim !== b.n + 1 && this.t - b.took < WAITS) { o.ball = null; super.paws(o, fire, dt); o.ball = b } else super.paws(o, fire, dt)
  }
  loses(o) { const { ball } = o; super.loses(o); if (ball) this.lies(ball) }
  lies(b) { this.say(['l', b.n, ...[b.x, b.y, b.z, b.vx, b.vy, b.vz].map(cm), b.hot ? 1 : 0, b.still ? 1 : 0, b.by?.id ?? null, b.from?.id ?? null]) }
  rests(b) { this.say(['r', b.n, cm(b.x), cm(b.y), cm(b.z)]) }
  stray(b, dt) { const gone = super.stray(b, dt); if (gone) this.say(['r', b.n, ...b.home.map(cm)]); return gone }
  step(now) {
    for (const b of this.balls) if (b.due && now >= b.due.at) this.decides(b, now)
    super.step(now)
    for (const b of this.balls) if (!b.by && !b.still) { const past = b.past ??= [], h = past.length < KEEPS ? {} : past.shift(), { x, y, z, hot } = b; past.push(Object.assign(h, { t: now, x, y, z, hot, throw: b.throw })) }
  }
  // A player sees the ball come later than it is here, and what it does about it comes later still: with empty
  // paws the ball waits as long as its line is slow before it counts.
  strikes(b, o) {
    if (!this.running || o.safe > this.t) return false
    if (o.bot) { if (this.catches(o, b)) this.caught(b, o); else this.hits(b, o); return true }
    if (o.ball) { this.hits(b, o); return true }
    const late = min(MOST, o.part.p.trip ?? 0.1)
    b.due = { o, saw: this.t + late, at: this.t + late + SPARE }; b.born = b.due.at + 1
    return true
  }
  decides(b, now) {
    const { o, saw } = b.due, since = saw - (o.tried ?? -9)
    b.due = null; b.born = 0; this.t = max(this.t, now)
    if (!this.running || o.down || !o.body || !this.parts.has(o.part)) { this.bounces(b); this.lies(b); return }
    if (!o.ball && since > -SPARE && since < CATCH + SPARE && this.faces(o, b)) this.caught(b, o); else this.hits(b, o)
  }
  caught(b, o) {
    const by = b.from, { vx, vz } = b
    this.catching = true; this.takesBall(o, b); this.catching = false
    if (by && this.fighters.includes(by) && by.body && !(by.safe > this.t)) this.outs(by, o, [-vx * 0.12, 2.4, -vz * 0.12])
  }
  hits(b, o) {
    const by = b.from, l = hypot(b.vx, b.vz) || 1, v = [b.vx / l * 2.8, 2.5, b.vz / l * 2.8]
    if (by?.part) this.say(['h', o.id, 1, ...[b.x, b.y, b.z].map(cm)], null, by)
    this.outs(o, by, v)
    this.bounces(b); this.lies(b)
  }
}
const KINDS = { paint: [Paint, PAINT], dodge: [Dodge, DODGE] }

// One player's part in it, as server/games.js wants a game: its own ticks, and what its page has to know.
export class Part {
  constructor(judge, p, kind) {
    const [Round, maps] = KINDS[kind]
    Object.assign(this, { judge, p, Round, maps, low: false, round: null, o: null, news: [], events: [], begins: 0, over: null, running: false, together: false, does: 0, wrong: 0, lost: 0, fell: null, face: null, place: 0, no: '' })
  }
  get time() { return this.o?.outs ?? 0 }
  get far() { return min(1, this.time / 60) }
  get falls() { return this.o?.falls ?? 0 }
  // So far above the lands no trunk is in anybody's way: they are left out, or every tick would look at them all.
  enter(map, w) { this.map = map; w.arena = true; w.g = map.g ?? 12; if (w.walls.length) { this.walls = w.walls; w.walls = Object.assign(new Float32Array(0), { blocks: w.walls.blocks }) } }
  leave(w) { this.round?.quits(this); this.o = this.map = null; this.running = false; w.arena = false; w.g = 12; if (this.walls) w.walls = this.walls; this.walls = null }
  // Back to the start: alone in a round of its own, with others in a room of its own until they begin.
  ready(w, i) {
    this.round?.quits(this)
    this.running = false; this.wrong = 0; this.news.length = 0; this.place = i
    this.no = this.together ? 0 : 'a' + this.p.asked
    this.into(new this.Round(this.judge, this.map, this.together))
  }
  into(round) { this.judge.games.fights.add(round); round.joins(this, this.place) }
  // It counts. The same number: the same round, and one moment for all in it.
  counts(until, number) {
    if (this.together) {
      this.no = number
      let shared = null
      for (const r of this.judge.games.fights) if (r.no === number) shared = r
      this.round.quits(this)
      shared ??= Object.assign(new this.Round(this.judge, this.map, true), { no: number })
      this.into(shared)
      if (shared.running || shared.begins) return shared.begins || shared.since
    }
    this.round.counts(until)
    return until
  }
  go() { this.running = true; if (this.round.begins) this.round.opens() }
  update(now, w, dt) {
    const { round, o, does } = this, clock = this.judge.clock()
    this.fell = this.face = null
    o.body = w; o.clock += dt; round.t = max(round.t, clock)
    const live = open(round) && !o.down && !w.tumble && !(round.running && now - round.since >= round.long)
    if (live) round.claims?.(o, does >> 12 & 15, !!(does & ASK.fire))
    if (!w.tumble) this.wrong = (does >> 12 & 15) === check(round, o) ? 0 : this.wrong + 1
    if (live) works(round, o, does, min(now, clock), dt); else o.held = !!(does & ASK.fire)
    round.events.length = 0
    round.flush()
  }
  // True once when its page has believed the wrong thing for too long.
  astray() { if (this.wrong < WRONG) return false; this.wrong = 0; this.lost = 1; return true }
  keep() {
    const { round, o, fell, face, no, running, lost } = this
    this.fell = this.face = null; this.lost = 0
    return { no, running, since: round.since ?? 0, down: o.down, fell, face, wrong: lost, ...packs(round, o) }
  }
  greets() { this.round?.greets(this) }
}
// The ways through all these places are worked out before anybody needs them: one at a time, or the referee would stand still.
export function* prepares(judge) { for (const kind of Object.keys(KINDS)) for (const map of KINDS[kind][1]) { new KINDS[kind][0](judge, map, false); yield map.key } }
