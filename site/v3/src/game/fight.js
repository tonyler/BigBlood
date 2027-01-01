import { Walker } from './walker.js'
import { tidy } from '../character/looks.js'
import { Doing } from '../character/moves.js'
import { Ways, clear } from './ways.js'
import { layOut } from '../world/fields.js'

// What paintball and dodgeball share: a place full of boxes, seen through one's own eyes, dogs
// that find their way through it by themselves, who is out, and where one comes back.
const { sin, cos, hypot, min, max, abs, atan2, floor, random, PI } = Math
export const DOWN = 1.9, SAFE = 1.6                           // seconds on the ground, and seconds nothing sticks after that
const NONE = [0, 0]
const CREDIT = 5                                              // who pushed: so long ago at most
export const near = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a }
const clamp = (v, lo, hi) => min(hi, max(lo, v))
// How low a dog makes itself, player, friend or dog of the village.
export const lowness = f => f.low ?? f.doing?.low ?? 0
export const chest = f => [f.x, f.foot + 0.45 - 0.12 * lowness(f), f.z]
export const eyes = f => [f.x, f.foot + 0.8 - 0.27 * lowness(f), f.z]

// Where a thing flying from a to b meets a dog: { t from 0 to 1, head }, or null.
export function meets(a, b, f, extra = 0) {
  const low = 0.27 * lowness(f), dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1], ox = a[0] - f.x, oz = a[2] - f.z
  const flat = dx * dx + dz * dz, strike = (r, y0, y1) => {
    const t = flat < 1e-9 ? 0 : clamp(-(ox * dx + oz * dz) / flat, 0, 1), x = ox + dx * t, z = oz + dz * t, y = a[1] - f.foot + dy * t
    const up = max(0, y0 - y, y - y1)
    return x * x + z * z + up * up < r * r ? t : -1
  }
  const head = strike(0.21 + extra, 0.72 - low, 0.84 - low), body = strike(0.23 + extra, 0.18, 0.56 - low)
  return head >= 0 && (body < 0 || head <= body) ? { t: head, head: true } : body >= 0 ? { t: body, head: false } : null
}

// A dog of the village that plays along. It walks like the player does, on the same legs; what
// is here is what it sees, what it makes of it, and where it goes.
export class Bot extends Walker {
  constructor(walls, id, { name, look, skill = 0.5 }) {
    super(walls)
    Object.assign(this, { id, name, look: tidy(look), here: true, wake: true, talk: 0, pack: '', borne: [0, 0], skill, arena: true, helps: true })
    this.hand = { held: null, cues: 0, cue: null, pack: '', wears: '', charge: 0, start: { x: 0, y: 0, z: 0 } }
    this.acting = new Doing(); this.doing = {}
    this.anew()
  }
  anew() {
    this.path = null; this.at = 0; this.foe = null; this.sees = false; this.since = 0; this.last = null; this.lost = 9; this.alarm = null
    this.look1 = random() * 0.125; this.move = 0; this.press = false; this.wait = 0; this.burst = 0; this.off = [0, 0]; this.drifts = [0, 0]; this.idle = 0; this.spot = null; this.hide = 0; this.ducks = 0
  }
  // Where it wants to be: a node, by the shortest way.
  head(ways, to, worse) { const from = ways.near(this.x, this.foot, this.z); this.path = to && from ? ways.path(from, to, worse) : null; this.at = 1; this.stall = 0; this.gone = null }
  // What it sees at the moment: whoever is near enough, in front of it, with nothing between.
  watches(game, me) {
    const eye = eyes(this); let best = null, least = Infinity
    for (const o of game.fighters) {
      const f = o.body
      if (o === me || o.down || o.safe > game.t || !f) continue
      const dx = f.x - this.x, dz = f.z - this.z, far = hypot(dx, dz), off = abs(near(atan2(dx, -dz) - this.yaw))
      if (far > 45 || off > 1.05 && far > 2.6 && this.alarm !== o) continue
      if (!clear(game.solids, eye, chest(f)) && !clear(game.solids, eye, eyes(f))) continue
      const cost = far * (o === this.foe ? 0.6 : 1) * (o.bot ? 1 : 1.05)
      if (cost < least) { least = cost; best = o }
    }
    if (best && best !== this.foe) { this.foe = best; this.since = game.t }
    else if (best && !this.sees) this.since = max(this.since, game.t - 0.5)
    this.sees = !!best
    if (best) { this.last = [best.body.x, best.body.foot, best.body.z]; this.lost = 0; this.alarm = null }
  }
  // One frame of its own: returns nothing, but walks, turns and holds `press`.
  think(game, me, dt) {
    const { ways } = game
    this.lost += dt; this.hide -= dt
    if ((this.look1 -= dt) <= 0) { this.look1 = 0.125; this.watches(game, me) }
    if (this.foe && (this.foe.down || !this.foe.body)) { this.foe = null; this.sees = false; this.lost = 9 }
    this.plan(game, me, dt, ways)
    // Along the path.
    let mx = 0, mz = 0, ahead = null
    const { path } = this
    if (path) {
      let n = path[this.at]
      while (n && hypot(n.x - this.x, n.z - this.z) < 0.3 && abs(n.y - this.foot) < 0.7) n = path[++this.at]
      if (!n) this.path = null
      else {
        mx = n.x - this.x; mz = n.z - this.z
        const l = hypot(mx, mz) || 1; mx /= l; mz /= l
        ahead = path[min(path.length - 1, this.at + 5)]
        // Standing against something for too long: another way, please.
        if (!this.gone || hypot(this.gone[0] - this.x, this.gone[1] - this.z) > 0.4) { this.gone = [this.x, this.z]; this.stall = 0 } else if (!this.vault && (this.stall += dt) > 1.1) { this.path = null; this.jump = this.grounded; this.move = 0 }
      }
    }
    // Where it looks: at whom it fights, where that one was, or where it walks.
    const { yaw, pitch } = this, lead = this.aims(game, me)
    let to = yaw, tilt = -0.04, quick = 3.4
    if (lead) { const dx = lead[0] - this.x, dz = lead[2] - this.z; to = atan2(dx, -dz) + this.off[0]; tilt = atan2(lead[1] - this.eye, hypot(dx, dz)) + this.off[1]; quick = 4 + 5 * this.skill }
    else if (this.alarm?.body) { const f = this.alarm.body; to = atan2(f.x - this.x, this.z - f.z); quick = 5 }
    else if (ahead) { to = atan2(ahead.x - this.x, this.z - ahead.z); tilt = clamp((ahead.y - this.foot) * 0.2, -0.4, 0.4) }
    const by = clamp(near(to - yaw) * min(1, dt * 14), -quick * dt, quick * dt), up = clamp((tilt - pitch) * min(1, dt * 14), -quick * dt, quick * dt)
    this.sharp = lead ? hypot(near(to - yaw), tilt - pitch) : 9
    // The hand is never quite still: less so the better it is, and the longer it aims.
    const still = clamp((game.t - this.since) / 1.6, 0, 1), wild = (0.075 - 0.05 * this.skill) * (1.5 - 0.9 * still)
    for (let i = 0; i < 2; i++) { if (random() < dt * 2.5) this.drifts[i] = (random() + random() - 1) * wild * (i ? 0.6 : 1.4); this.off[i] += (this.drifts[i] - this.off[i]) * min(1, dt * 5) }
    this.sprint = !this.sees && this.path && this.path.length - this.at > 4 ? 1 : 0
    this.crouch = this.ducks > 0 && !path; this.ducks -= dt
    const s = sin(yaw), c = cos(yaw)
    this.update(dt, mx * c + mz * s, mx * s - mz * c, by, -up)
  }
  // Where to go next.
  plan(game, me, dt, ways) {
    const { path } = this
    if (this.sees && this.foe) {
      const f = this.foe.body, far = hypot(f.x - this.x, f.z - this.z)
      if ((this.move -= dt) > 0) return
      this.move = 0.6 + random() * 0.9
      if (me.hurt >= 2 && this.hide < 0 && random() < 0.5 + 0.3 * this.skill) { this.hide = 5; const n = this.shelter(game, ways); if (n) { this.head(ways, n); this.move = 2; return } }
      if (!path && random() < 0.2) { this.ducks = this.move; return }
      // A few steps to the side, nearer when far away, further when too close.
      const at = ways.near(this.x, this.foot, this.z), side = atan2(f.x - this.x, this.z - f.z) + (random() < 0.5 ? 1 : -1) * (far > 14 ? 0.7 : far < 5 ? 2.2 : 1.5), long = 1.2 + random() * 2
      const n = at && this.stroll(ways, at, sin(side), -cos(side), long)
      if (n) this.head(ways, n)
      return
    }
    if (path) { if (this.lost < 6 && this.chasing) return; if (!this.last || this.lost > 8 || this.chasing) { this.want(game); return } }
    if (this.last && this.lost < 8 && !this.chasing) { this.chasing = true; this.head(ways, ways.near(...this.last)); return }
    this.chasing = false; this.last = null
    if (path) return
    if ((this.idle -= dt) > 0) return
    this.idle = random() * 0.5
    this.wander(game, ways)
  }
  want() { }
  wander(game, ways) {
    const gift = game.gifts.filter(g => !g.gone && hypot(g.at[0] - this.x, g.at[2] - this.z) < 22)
    if (gift.length && random() < 0.55) { this.head(ways, ways.near(...gift[floor(random() * gift.length)].at)); return }
    const { starts } = game
    // Where somebody else is likely to be: not the nearest corner.
    const far = Array.from({ length: 5 }, () => game.open[floor(random() * game.open.length)]).sort((a, b) => hypot(b.x - this.x, b.z - this.z) - hypot(a.x - this.x, a.z - this.z))
    this.head(ways, random() < 0.3 ? ways.near(...starts[floor(random() * starts.length)]) : far[1])
  }
  stroll(ways, at, dx, dz, long) {
    let n = at
    for (let i = 0; i < long / 0.5; i++) {
      let best = null, most = 0.35
      for (const [id, , kind] of n.links) { if (kind) continue; const o = ways.nodes[id], x = o.x - n.x, z = o.z - n.z, d = (x * dx + z * dz) / hypot(x, z); if (d > most) { most = d; best = o } }
      if (!best) break
      n = best
    }
    return n === at ? null : n
  }
  // Somewhere near where the other one does not see it.
  shelter(game, ways) {
    const from = eyes(this.foe.body)
    let best = null, least = Infinity
    for (let i = 0; i < 24; i++) {
      const a = random() * 2 * PI, r = 1.5 + random() * 6, n = ways.near(this.x + sin(a) * r, this.foot, this.z + cos(a) * r)
      if (n && r < least && game.reached.has(n.id) && !clear(game.solids, from, [n.x, n.y + 0.5, n.z])) { least = r; best = n }
    }
    return best
  }
  aims() { return null }
  settle(dt, extra) { this.doing = { ...this.acting.read(this, this.hand, dt), ...extra } }
}

// The game itself, as arcade.js wants it, without what is thrown or shot in it.
export class Fight {
  // `built`: the places that are drawn already, for those who share them: the rounds of a referee, see server/fights.js.
  constructor(walls, maps, { crew, long, coats }, built = new Map()) {
    Object.assign(this, { walls, maps, crew, long, coats, built })
    this.inside = true                                        // through one's own eyes
    this.low = false
    this.map = this.stage = null; this.phase = ''; this.t = 0; this.running = this.together = false
    this.me = this.fighter('me', { mine: true, name: 'You', coat: coats[0] })
    this.fighters = [this.me]; this.racers = []; this.gifts = []
    this.events = []; this.feed = []                          // [what, x, y, z, n] for eyes and ears; [who, whom, t] for the corner of the screen
    this.said = []; this.id = () => ''; this.mates = () => []
  }
  fighter(id, more) { return { id, name: '', body: null, outs: 0, falls: 0, hurt: 0, down: 0, safe: 0, by: null, hitAt: 0, coat: this.coats[1], ...more } }
  // Of whom is decided here what happens to it, and who takes up what it walks over. A friend says it itself.
  rules(o) { return !!(o.mine || o.bot) }
  picks(o) { return this.rules(o) }
  // The clock its paws go by, the body as whoever shot at it saw it, and the chance in a shot.
  at() { return this.t }
  seen(o) { return o.body }
  luck() { return random() }
  get time() { return this.me.outs }
  get far() { return min(1, this.me.outs / 60) }
  get falls() { return this.me.falls }
  get left() { return this.running ? max(0, this.long - (this.t - this.since)) : this.phase === 'done' ? 0 : this.long }
  least() { return 1 }
  medal(map, n) { return map.goals.reduce((m, g, i) => n >= g ? i + 1 : m, 0) }
  goal(map, n) { return map.goals[min(3, n) - 1] }
  show(n) { return `${n} out${n === 1 ? '' : 's'}` }
  line(time, place) { const s = Math.ceil(this.left); return `${floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${this.show(this.me.outs)}` + (place ? ` · ${['1st', '2nd', '3rd'][place - 1] ?? place + 'th'}` : '') }

  get(map) {
    if (this.built.has(map)) return this.built.get(map)
    const field = layOut(map), all = { kind: 'fight', map, way: field.way, movers: [], sweepers: [], swings: [], fists: [], field, ways: null }
    for (const b of field.kit.solids) { b.unseen = b[4] < map.at[1] - 20 && b[5] > map.at[1] + 13; this.walls.blocks.add(b) }
    this.built.set(map, all)
    return all
  }
  enter(map, walker) {
    this.map = map; this.stage = this.get(map); this.walker = walker; this.running = false
    const { field } = this.stage
    this.solids = field.kit.solids; this.starts = field.starts; this.floor = map.at[1] - 8
    if (!this.together) this.finds()
    this.me.body = walker; walker.arena = true; walker.g = map.g ?? 12
    this.t = Date.now() / 1000
  }
  // The ways are only worked out for those who need them.
  finds() {
    const { stage, map } = this
    stage.ways ??= stage.drawn?.ways ? Ways.from(stage.drawn.ways, stage.field.kit.solids) : new Ways(stage.field.kit.solids, stage.field.box, map.at[1] - 2)
    this.ways = stage.ways; stage.reached ??= this.ways.reach(this.ways.near(...this.starts[0])); this.reached = stage.reached
    this.open = stage.open ??= this.ways.nodes.filter(n => this.reached.has(n.id))
  }
  leave(walker) {
    // The ways through a place are a heavy list. They go with it: whoever draws it for the next visit brings them along.
    if (this.stage && !this.stage.kept) this.stage.ways = this.stage.reached = this.stage.open = null
    this.ways = this.reached = this.open = null
    this.map = this.stage = null; this.running = false; this.racers = []; this.fighters = [this.me]; this.gifts = []; this.phase = ''; this.me.body = null; this.said.length = 0
    walker.arena = false; walker.g = 12
  }
  ready(walker, i = 0) {
    this.running = false; this.feed.length = 0; this.said.length = 0
    this.gifts = this.stage.field.gifts.map((at, n) => ({ at, n, count: 0, gone: 0 }))
    this.fighters = [this.me]
    this.racers = []
    if (!this.together) this.dogs(walker.g)
    const seen = this.corners()
    this.fighters.forEach((o, n) => { Object.assign(o, { outs: 0, falls: 0 }); this.place(o, this.starts[seen[(n + (this.together ? i : 0)) % seen.length]]) })
  }
  // In which order the places to start from are given away.
  corners() {
    const order = this.starts.map((_, n) => (n * 5 + (this.together ? 0 : this.draw())) % this.starts.length), seen = [...new Set(order)]
    for (let n = 0; seen.length < this.starts.length; n++) if (!seen.includes(n)) seen.push(n)
    return seen
  }
  draw() { return floor(random() * 97) }
  // The dogs of the village that play along when nobody else does.
  dogs(g) {
    this.crew.forEach((c, n) => {
      const bot = new (this.Bot ?? Bot)(this.walls, 'crew' + n, { ...c, skill: clamp(c.skill + (this.map.stars - 3) * 0.09, 0, 1) })
      bot.g = g; this.racers.push(bot); this.arm(bot, n)
      this.fighters.push(this.fighter(bot.id, { name: c.name, body: bot, bot: true, coat: this.coats[1 + n % (this.coats.length - 1)] }))
    })
  }
  arm() { }
  turn(phase) { this.phase = phase }
  go(t) { this.running = true; this.since = t; for (const o of this.fighters) o.outs = o.falls = o.hurt = 0 }
  place(o, [x, y, z, yaw]) {
    const f = o.body
    f.tumble = f.dive = f.climb = f.vault = null
    Object.assign(f, { x, foot: y + 0.01, z, yaw, pitch: 0, rise: 0, grounded: true, leap: 0, jerk: 0, lift: 0, low: 0, spare: 0, slide: 0, shown: null, support: y, deck: null })
    f.go[0] = f.go[1] = f.drift[0] = f.drift[1] = 0; f.eye = f.foot + 0.82
    f.anew?.(); f.acting && (f.acting.was = null)
    Object.assign(o, { hurt: 0, down: 0, by: null, safe: this.running ? this.t + SAFE : 0 })
  }
  // Back in the game where it is quietest: far from the others, and out of their sight.
  back(o) {
    let best = this.starts[0], most = -Infinity
    for (const s of this.starts) {
      let least = 60, seen = 0
      for (const p of this.fighters) if (p !== o && p.body && !p.down) { least = min(least, hypot(p.body.x - s[0], p.body.z - s[2])); if (clear(this.solids, eyes(p.body), [s[0], s[1] + 0.5, s[2]])) seen++ }
      const good = min(least, 24) - seen * 7 + random() * 3
      if (good > most) { most = good; best = s }
    }
    this.place(o, best)
  }
  // Somebody is out. `by`: thanks to whom; `v`: how it flies off.
  outs(o, by, v) {
    if (o.down) return
    o.down = this.t + DOWN; o.falls++
    if (by && by !== o) by.outs += this.running ? 1 : 0
    this.feed.push([by && by !== o ? by : null, o, this.t]); if (this.feed.length > 5) this.feed.shift()
    const { x, foot, z } = o.body
    if (o.body.thrown) o.body.thrown(v)
    this.events.push([o.mine ? 'lost' : by?.mine ? 'gotcha' : 'out', x, foot + 0.5, z, o.coat])
    if (o.mine && this.together) this.said.push(['o', by && by !== o ? by.id : null])
  }
  update(t, walker, dt) {
    if (!this.stage) return
    this.t = t; dt = min(dt, 0.1)
    if (this.together) this.gather()
    for (const o of this.fighters) {
      const f = o.body
      if (!f) continue
      if (o.down) { if (t >= o.down) { if (this.rules(o)) this.back(o); else o.down = 0 } }
      // Over the edge: whoever had just been hit was pushed, they will say.
      else if (this.rules(o) && f.foot < this.floor) this.outs(o, t - o.hitAt < CREDIT ? o.by : null, [0, -2, 0])
      if (f.tumble && !o.down && o.bot) f.tumble = null
    }
    if (this.phase !== 'count') for (const o of this.fighters) if (o.bot) {
      if (o.down) o.body.update(dt, 0, 0)
      else if (this.phase === 'done') { o.body.press = false; o.body.sprint = 0; o.body.crouch = false; o.body.update(dt, 0, 0) }
      else { o.body.think(this, o, dt); this.acts(o, dt) }
      o.body.hits.length = 0
    }
    for (const g of this.gifts) {
      if (g.gone) { if (t >= g.gone) { g.gone = 0; g.count++ } continue }
      for (const o of this.fighters) if (this.picks(o) && this.gets(o, g)) {
        this.takes(g, o)
        if (o.mine && this.together) this.said.push(['p', g.n])
        break
      }
    }
    this.flies(dt)
    this.aimed = this.looks()
    const best = max(...this.fighters.map(o => o.outs))
    for (const o of this.fighters) if (o.bot) o.body.settle(dt, this.phase === 'done' && !o.down ? { dance: o.outs === best ? 1 : 0, nod: 0 } : null)
    if (this.running && t - this.since >= this.long) { this.running = false; this.events.push(['over', walker.x, walker.foot, walker.z, 0]); return this.me.outs }
  }
  // Whether the player looks right at somebody it could hit.
  looks(far = 40) {
    const f = this.me.body
    if (!f || this.me.down) return false
    const eye = eyes(f), q = cos(f.pitch) * far, to = [eye[0] + sin(f.yaw) * q, eye[1] + sin(f.pitch) * far, eye[2] - cos(f.yaw) * q]
    let first = 1, some = false
    for (const o of this.fighters) if (!o.mine && o.body && !o.down) { const m = meets(eye, to, o.body); if (m && m.t < first) { first = m.t; some = true } }
    return some && clear(this.solids, eye, eye.map((v, i) => v + (to[i] - v) * first * 0.98))
  }
  // A thumb is slower than a mouse: who shoots, or is about to, is turned gently towards the dog it
  // nearly looks at. Never fast, never through a wall, and a thumb that wants away always wins.
  nudge(dt, dx = 0, dy = 0) {
    const f = this.me.body, wants = this.fire || hypot(dx, dy) > 0.002
    if (!f || this.me.down || !wants) return NONE
    const eye = eyes(f), speed = this.quick ?? 36; let best = null, least = this.fire ? 0.2 : 0.1
    for (const o of this.fighters) {
      if (o.mine || !o.body || o.down) continue
      const at = chest(o.body), far = hypot(at[0] - eye[0], at[2] - eye[2]), go = o.body.go, t = far / speed
      if (far > (this.reach ?? 40) || far < 0.6) continue
      const x = at[0] + (go?.[0] ?? 0) * 60 * t * 0.7 - eye[0], z = at[2] + (go?.[1] ?? 0) * 60 * t * 0.7 - eye[2], a = near(atan2(x, -z) - f.yaw), b = f.pitch - atan2(at[1] - eye[1], far), off = hypot(a, b * 0.7)
      if (off < least && clear(this.solids, eye, at)) { least = off; best = [a, b] }
    }
    if (!best) return NONE
    const most = (this.fire ? 1.3 : 0.5) * dt, pull = v => clamp(v * min(1, dt * 7), -most, most), [a, b] = best
    return [dx * a < 0 && abs(dx) > 0.01 ? 0 : pull(a), dy * b < 0 && abs(dy) > 0.01 ? 0 : pull(b)]
  }
  // It walks over a gift and has a use for it.
  gets(o, g) { return !!o.body && !o.down && hypot(o.body.x - g.at[0], o.body.z - g.at[2]) < 0.7 && abs(o.body.foot - g.at[1]) < 0.9 && this.gives(o, g) }
  acts() { }
  gives() { return false }
  takes(g) { g.gone = this.t + 15; this.events.push(['gift', ...g.at, g.n]) }
  flies() { }
  rivals() { return this.fighters.filter(o => o.bot).map(o => ({ name: o.name, far: min(1, o.outs / 60), time: o.outs, done: this.phase === 'done', mine: false, coat: o.coat })) }

  // ---- Between players -----------------------------------------------------
  // Friends on the same map, each with a colour of its own.
  gather() {
    const here = this.mates()
    this.fighters = this.fighters.filter(o => o.mine || here.some(f => f.id === o.id))
    for (const f of here) {
      let o = this.fighters.find(p => p.id === f.id)
      if (!o) { o = this.fighter(f.id, { coat: this.coats[1 + [...f.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % (this.coats.length - 1)] }); this.fighters.push(o) }
      o.body = f; o.name = f.name || 'Somebody'
    }
  }
  says() { return this.said.length ? this.said.splice(0, 24) : null }
  gone(id) { this.fighters = this.fighters.filter(o => o.mine || o.id !== id) }
  heard(id, list) {
    if (!this.stage || !Array.isArray(list)) return
    const o = this.fighters.find(p => p.id === id)
    if (o && !o.mine) for (const a of list.slice(0, 24)) if (Array.isArray(a)) this.hears(o, a)
  }
  hears(o, [what, a]) {
    // It is out, and says itself thanks to whom.
    if (what === 'o') {
      if (o.down) return
      const by = a === null ? null : a === this.id() ? this.me : this.fighters.find(p => !p.mine && p.id === a)
      this.outs(o, by ?? null, [0, 2, 0])
    }
    if (what === 'p') { const g = this.gifts[a]; if (g && !g.gone) this.takes(g) }
  }
}
