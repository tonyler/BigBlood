import { tidy } from '../character/looks.js'
import { DOWN, SAFE } from './fight.js'
import { Friend, Reel } from './friends.js'
import { HITS, kindOf as gift } from './paintball.js'
import { dice } from './refereed.js'
import { ASK } from './steps.js'
import { TICK } from './walker.js'

// Paintball and dodgeball where a referee watches (server/fights.js). A player's own paws, what is in them and
// what it picks up are worked out tick by tick on both sides alike, so its own shot is there at once. Whom it
// hit, who is out, who has the point and what the dogs of the village do only the referee knows: the page is told.
const { hypot, min, max, abs, sin, cos } = Math
export const DOGS_LATE = 0.13                                 // seconds they are shown in the past; their pictures come evenly
const HANGS = 0.5                                             // a ball that somebody may catch waits so long for the referee's word
const NUMBERS = { paint: ['clock', 'ammo', 'load', 'next', 'rapid', 'three', 'shot'], dodge: ['clock', 'wind', 'grab', 'tired'] }
const TIMES = { paint: ['load', 'next', 'rapid', 'three'], dodge: ['grab', 'tired'] }

// The same small chance in the same shot, on both sides.
export const spread = (o, id) => dice(id, () => o)(o.shot = (o.shot ?? 0) + 1)
const kindOf = game => game.verb ? 'dodge' : 'paint'
// One tick of a player's own paws. `t`: the moment of that tick.
export function works(game, o, does, t, dt) {
  for (const g of game.gifts) {
    if (g.gone && t >= g.gone) { g.gone = 0; g.count++ }
    if (!g.gone && game.gets(o, g)) game.takes(g, o)
  }
  if (kindOf(game) === 'dodge') {
    game.paws(o, !!(does & ASK.fire), dt)
    for (const b of game.balls) if (!b.by && !b.hot && game.reaches(o, b)) game.takesBall(o, b)
    return
  }
  game.loads(o)
  if (does & ASK.load) game.reload(o)
  if (does & ASK.fire) game.shoots(o)
}
// Whether there is anything to shoot at all: in a round, and as a pastime while one waits for the others.
export const open = game => game.running || game.together && !game.begins && game.over == null
// Four bits of what it has in its paws, told with every tick. Where they stay different the page is put right.
export const check = (game, o) => (kindOf(game) === 'dodge' ? o.ball ? 1 + o.ball.n % 15 : 0 : o.ammo * 7 + (o.load ? 3 : 0) + (o.rapid > o.clock ? 5 : 0) + (o.three > o.clock ? 9 : 0)) & 15
export const packs = (game, o) => ({ k: NUMBERS[kindOf(game)].map(n => o[n] || 0), held: o.held ? 1 : 0, ball: o.ball ? o.ball.n : -1, hurt: o.hurt, outs: o.outs, falls: o.falls })
function unpacks(game, o, { k, held, ball, hurt, outs, falls, wrong }) {
  NUMBERS[kindOf(game)].forEach((n, i) => { o[n] = k[i] })
  Object.assign(o, { held: !!held, hurt, outs, falls })
  if (o.ball) o.ball.own = o.ball.n === ball ? o.ball.own : -9
  if (kindOf(game) === 'paint') return
  if (o.ball && o.ball.n !== ball) { if (o.ball.by === o) { o.ball.by = null; if (wrong) o.ball.doubt = { at: game.t + 1 } } o.ball = null }
  const b = game.balls[ball]
  if (b) { if (b.by && b.by !== o) b.by.ball = null; Object.assign(b, { by: o, hot: false, still: false }); o.ball = b }
  game.shows(o)
}

// The page's side of it. Without a line it is the game as it always was, with dogs of its own.
export const told = Base => class extends Base {
  constructor(walls, built) { super(walls, built); this.steps = true; this.heeds = false; this.company = null; this.does = 0; this.me.clock = 0; this.me.shot = 0; this.begins = 0; this.over = null; this.framed = 0 }
  get up() { return !!this.company?.net.up }
  get my() { return this.company.net.id }

  // ---- Into it, and to the start ----
  enter(map, walker) { this.ways = null; this.fresh = true; super.enter(map, walker) }
  finds() { if (!this.up) super.finds() }
  ready(walker, i, of) {
    this.heeds = this.up; this.fresh = false; super.ready(walker, i, of); this.said.length = 0
    this.no = this.together ? 0 : 'a' + this.seed; this.me.clock = this.me.shot = 0; this.me.held = false; this.framed = 0
  }
  // Alone in the same corner as at the referee, without waiting for its word.
  draw() { return this.heeds ? start(this.my, this.seed) : super.draw() }
  dogs(g) {
    if (!this.heeds) { if (!this.ways) super.finds(); super.dogs(g); return }
    this.crew.forEach((c, n) => {
      const f = Object.assign(new Friend('crew' + n), { name: c.name, look: tidy(c.look), go: [0, 0] })
      f.reel = new Reel(DOGS_LATE); this.racers.push(f)
      this.fighters.push(this.fighter(f.id, { name: c.name, body: f, bot: true, coat: this.coats[1 + n % (this.coats.length - 1)] }))
    })
  }
  place(o, at) { if (o.body.reel) Object.assign(o, { hurt: 0, down: 0, by: null, safe: 0 }); else super.place(o, at) }
  shows(o) { if (!o.body?.reel) super.shows?.(o) }
  go(t) { const { clock } = this.me; super.go(t); this.me.clock = clock }

  // ---- What it asks for with the next tick ----
  reload(o) { if (!o && this.heeds) { this.loading = true; return } super.reload(o ?? this.me) }
  wants() { const { loading } = this; this.loading = false; return this.heeds ? (this.fire ? ASK.fire : 0) | (loading ? ASK.load : 0) | check(this, this.me) * ASK.kit : 0 }

  // ---- As the referee has it ----
  put(s) {
    const { me } = this
    if (this.fresh || !this.heeds || this.no !== s.no) this.ready(this.walker, 0)
    this.heeds = true; this.no = s.no
    // A ball it threw just now goes on flying while its last ticks are done again.
    this.flew = this.balls.map(b => ({ ...b }))
    unpacks(this, me, s)
    Object.assign(this, { fell: s.fell, face: s.face, running: s.running, since: s.since })
    me.down = s.fell ? s.down : 0
  }
  // After it was put somewhere: limp, as the referee has thrown it, or turned the way it starts.
  lands(w) {
    const { fell, face } = this
    if (fell) { const { yaw } = w; w.yaw = fell.yaw; w.thrown(fell.v); w.yaw = yaw; if (this.verb) this.fire = false; return }
    if (face == null) return
    if (this.drops) this.drops.length = 0
    this.fire = false; w.yaw = face
    return face
  }
  settles() {
    const { me } = this
    this.balls.forEach((b, i) => { const was = this.flew?.[i]; if (was && b.from === me && was.from === me && !b.by && !was.by) Object.assign(b, was) })
    if (this.verb) this.shows(me)
    this.flew = null
  }

  // ---- Tick by tick ----
  rules(o) { return !this.heeds && super.rules(o) }
  picks(o) { return !this.heeds && super.picks(o) }
  at(o) { return this.heeds && o.mine ? o.clock : this.t }
  luck(o) { return this.heeds && o.mine ? spread(o, this.my) : super.luck(o) }
  shoots(o) {
    const { length } = this.balls, { kick } = this, done = super.shoots(o)
    if (this.replays) { this.balls.length = length; this.kick = kick }
    return done
  }
  sends(o, b, v) { super.sends(o, b, v); if (this.heeds) { b.own = this.t; b.start = v; b.waits = true } }
  takesBall(o, b) { super.takesBall(o, b); if (this.heeds && o.mine) { b.own = this.t; b.waits = true } }
  // Where a ball goes that met somebody depends on whether it did, so there the referee's word is waited for.
  reaches(o, b) { return !(this.heeds && b.doubt) && super.reaches(o, b) }
  update(t, w, dt) {
    if (this.heeds && !this.up && !this.replays) this.alone()
    if (!this.heeds) return super.update(t, w, dt)
    if (!this.stage) return
    const { me } = this, live = open(this) && !me.down && !w.tumble && !(this.running && t - this.since >= this.long)
    this.t = t; me.clock += dt; me.body = w
    if (live) works(this, me, this.does, t, dt); else me.held = !!(this.does & ASK.fire)
    if (this.replays) return
    this.said.length = 0
    this.fades(t, dt)
    if (this.together) this.gather()
    for (const o of this.fighters) if (!o.mine && o.down && t >= o.down) o.down = 0
    for (const g of this.gifts) if (g.gone && t >= g.gone) { g.gone = 0; g.count++ }
    if (this.verb) this.shows(me)
    this.flies(dt)
    this.aimed = this.looks()
    // The end: how many it were the referee says.
    if (this.running && t - this.since >= this.long) { this.running = false; this.events.push(['over', w.x, w.foot, w.z, 0]); return me.outs }
  }
  // A picture of one of the dogs, and once a frame where they are by now.
  sees(id, p) { if (this.heeds) this.racers.find(f => f.id === id)?.reel.add(p) }
  shown() {
    const now = this.walker?.now || this.company?.now() || 0, dt = min(0.1, max(0, now - this.framed))
    this.framed = now
    if (this.heeds && dt) for (const f of this.racers) { const { x, z } = f; f.update(dt, null, null); f.settle(); const k = min(1, dt * 12), far = hypot(f.x - x, f.z - z) > 2; f.go[0] += (far ? 0 : (f.x - x) / dt / 60 - f.go[0]) * k; f.go[1] += (far ? 0 : (f.z - z) / dt / 60 - f.go[1]) * k }
  }
  get left() { return this.heeds && this.over != null ? 0 : super.left }
  gear(t) { return super.gear(this.heeds ? this.me.clock : t) }

  // ---- In the air, on this screen. What it does to somebody the referee says ----
  stray(b, dt) { if (!this.heeds) return super.stray(b, dt); b.idle += dt; return false }
  strikes(b, o, head) {
    if (!this.heeds) return super.strikes(b, o, head)
    if (!this.verb) { this.events.push(['splat', b.x, b.y, b.z, b.by.coat]); return }
    if (o.safe > this.t) return false
    // Caught, as it looks: it stays between the paws until the word comes.
    if (o.mine && this.catches(o, b)) { b.born = this.t + HANGS; return true }
    const { x, y, z, vx, vy, vz } = b
    this.events.push(['bonk', x, y, z, 0]); this.bounces(b)
    b.doubt = { was: [x, y, z, vx, vy, vz], since: this.t, at: this.t + (this.company.net.lag || 0.1) + 0.45 }
    return false
  }
  // The word has not come, so it met nobody: from there on it flew as it did before.
  flies(dt) {
    if (this.heeds && this.verb) for (const b of this.balls) if (b.doubt && (b.by || this.t > b.doubt.at)) {
      const { was, since } = b.doubt, { t } = this
      b.doubt = null
      if (b.by || !was) continue
      const [x, y, z, vx, vy, vz] = was
      Object.assign(b, { x, y, z, vx, vy, vz, hot: true, still: false }); this.quiet = true
      for (let at = since; at < t && !b.still; at += TICK) this.moves(b, TICK)
      this.quiet = false
    }
    super.flies(dt)
  }
  meetsBall(b, from) { return this.quiet ? null : super.meetsBall(b, from) }
  get danger() {
    if (!this.heeds) return super.danger
    const { me, t } = this, f = me.body
    if (f && !me.down && !me.ball && this.fighters.some(({ bot, down, body: b }) => bot && !down && b.here && b.doing.charge > 0.05 && hypot(b.x - f.x, b.z - f.z) < 13 && -((b.x - f.x) * sin(b.yaw) - (b.z - f.z) * cos(b.yaw)) > 0)) this.alarm = t
    return super.danger
  }

  // ---- What the referee says ----
  who(id) { return id == null ? null : id === this.my ? this.me : this.fighters.find(o => !o.mine && o.id === id) ?? null }
  // It is told something about a ball that it had in its own paws since: that is older than what it did.
  stale(b) { return b.waits && this.t - (b.own ?? -9) < (this.company.net.lag || 0.1) + 0.06 }
  news({ all, l }) {
    if (!this.heeds || !this.stage) return
    if (this.together) this.gather()
    if (all) this.whole(all)
    for (const [what, ...a] of l ?? []) this['on_' + what]?.(...a)
  }
  whole({ f, g, b }) {
    for (const [id, outs, falls, hurt, down, safe] of f) { const o = this.who(id); if (o) Object.assign(o, { outs, falls, hurt, ...o.mine ? {} : { down }, safe }) }
    g.forEach(([count, gone], i) => { if (this.gifts[i]) Object.assign(this.gifts[i], { count, gone }) })
    b?.forEach((v, n) => {
      const ball = this.balls[n]
      if (!ball || this.stale(ball)) return
      // One that was taken out of these paws lies where the referee has it, or they would only take it again.
      const lost = ball.doubt && !ball.doubt.was
      // On its way it is a little further there than here.
      ball.doubt = null
      if (!lost && !ball.by && v[8] == null && !v[7] && !ball.still && hypot(ball.x - v[0], ball.y - v[1], ball.z - v[2]) < 1.5) return
      if (ball.by && v[8] === ball.by.id || ball.by?.mine && v[8] === this.my) return
      this.lies(ball, v)
    })
  }
  lies(b, [x, y, z, vx, vy, vz, hot, still, by, from]) {
    const o = this.who(by)
    if (b.by && b.by !== o) { b.by.ball = null; this.shows(b.by) }
    Object.assign(b, { x, y, z, vx, vy, vz, hot: !!hot, still: !!still, by: o, from: this.who(from), idle: 0, born: 0, doubt: null })
    if (o) { if (o.ball && o.ball !== b) o.ball.by = null; o.ball = b; this.shows(o) }
  }
  // Somebody shoots.
  on_f(id, x, y, z, vx, vy, vz) { const o = this.who(id); if (!o) return; this.balls.push({ x, y, z, vx, vy, vz, by: o, t: 0, n: this.marked + this.balls.length }); this.events.push(['pop', x, y, z, o.coat]) }
  // One's own hit, and being hit.
  on_h(id, head, x, y, z) { this.flash = head ? 1.4 : 1; this.events.push(['hit', x, y, z, head]) }
  on_u(id, head, hurt) {
    const { me } = this, by = this.who(id), { coat } = by ?? me, f = me.body
    me.hurt = min(HITS, hurt)
    for (let i = 0; i < (head ? 4 : 2); i++) this.drops.push([Math.random() * 1.5 - 0.75, Math.random() * 1.3 - 0.6, 0.1 + Math.random() * 0.13, coat, this.t, Math.random()])
    this.events.push(['hurt', f.x, f.foot, f.z, coat])
  }
  on_o(id, thanks, falls, outs) {
    const o = this.who(id), by = this.who(thanks), f = o?.body
    if (by) by.outs = outs
    if (!o) return
    o.falls = falls; o.down = max(o.down, this.t + (o.mine ? DOWN + 1 : DOWN))
    this.feed.push([by, o, this.t]); if (this.feed.length > 5) this.feed.shift()
    this.events.push([o.mine ? 'lost' : by?.mine ? 'gotcha' : 'out', f.x, f.foot + 0.5, f.z, o.coat])
  }
  on_b(id) { const o = this.who(id); if (o) Object.assign(o, { down: 0, hurt: 0, safe: this.t + SAFE }) }
  on_p(n, count, gone, id) {
    const g = this.gifts[n], new_ = g && !(g.gone && g.count === count)
    if (g) Object.assign(g, { count, gone })
    if (g && id === this.my && gift({ n, count }) === 'sponge') this.me.hurt = 0
    if (new_ && id !== this.my) this.events.push(['gift', ...g.at, n])
  }
  // The red balls: thrown, taken, somewhere else, at rest.
  on_t(n, id, ...v) {
    const b = this.balls[n], o = this.who(id)
    if (!b) return
    if (o?.mine) { const late = this.stale(b); if (!b.by) b.waits = false; if (late || b.start && !b.by && v.every((k, i) => abs(k - b.start[i]) < (i < 3 ? 0.3 : 1.2))) return }
    if (b.by) { b.by.ball = null; this.shows(b.by) }
    if (o) { if (o.ball === b) o.ball = null; this.shows(o); super.sends(o, b, v) } else this.lies(b, [...v, 1, 0, null, null])
    b.born = 0; b.doubt = null
  }
  on_g(n, id, caught) {
    const b = this.balls[n], o = this.who(id)
    if (!b) return
    b.doubt = null
    if (b.by === o && o) { b.waits = false; return }
    if (o?.mine && this.stale(b)) return
    if (b.by) { b.by.ball = null; b.by.wind = 0; this.shows(b.by) }
    if (!o) return
    if (o.ball && o.ball !== b) o.ball.by = null
    if (caught) { this.events.push(['caught', b.x, b.y, b.z, o.mine ? 1 : 0]); if (o.mine) o.caught = this.t }
    b.born = 0; super.takesBall(o, b)
  }
  on_l(n, ...v) { const b = this.balls[n]; if (b && !this.stale(b)) this.lies(b, v) }
  on_r(n, x, y, z) { const b = this.balls[n]; if (b && !this.stale(b)) this.lies(b, [x, y, z, 0, 0, 0, 0, 1, null, null]) }

  // ---- The line is down: it goes on alone, with dogs of its own where they were seen last ----
  alone() {
    const { me } = this, was = new Map(this.fighters.map(o => [o, o])), d = this.t - me.clock
    this.heeds = false
    for (const n of TIMES[kindOf(this)]) if (me[n] > 0) me[n] += d
    if (this.together) return
    const old = this.fighters.filter(o => o.bot), { running } = this
    this.fighters = [me]; this.racers = []; this.dogs(me.body.g)
    this.fighters.slice(1).forEach((o, i) => {
      const { outs, falls, safe, body: f, ball } = old[i] ?? {}, at = this.starts[(i + 1) % this.starts.length]
      super.place(o, f?.here ? [f.x, f.foot, f.z, f.yaw] : at)
      Object.assign(o, { outs: outs ?? 0, falls: falls ?? 0, safe: safe ?? 0 }); was.set(old[i], o)
      if (this.verb) { this.free(o); if (ball) o.ball = ball; this.shows(o) }
    })
    this.running = running
    for (const b of this.balls) { if (b.by) b.by = was.get(b.by) ?? null; if (b.from) b.from = was.get(b.from) ?? null; b.born = 0 }
    if (me.down && me.down > this.t + DOWN) me.down = this.t + DOWN
  }
}
// Which corner one starts in when alone: by the number of what was asked for, so both sides know it.
export const start = (id, seed) => Math.floor(dice(id, () => ({ falls: seed }))('start') * 97)
