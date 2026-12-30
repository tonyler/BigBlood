import { DODGE } from '../world/courts.js'
import { tilt, topAt, wayOut } from '../world/blocks.js'
import { KINDS } from './kinds.js'
import { CUE, HELD, Hand, Item } from './items.js'
import { Bot, Fight, chest, eyes, meets, near } from './fight.js'
import { COATS, lob } from './paintball.js'
import { hit } from './ways.js'

// Dodgeball: a few red balls and everybody against everybody, two minutes. Hold to swing, let go
// to throw; one hit and one is out for a moment. A ball that has touched the floor is harmless
// and is in the paws of whoever walks over it; a flying one can be caught with empty paws, and then
// whoever threw it is out.
const { sin, cos, hypot, min, max, abs, atan2, exp, floor, random, PI } = Math
export const LONG = 120, SIZE = 0.13, SLOW = 11, FAST = 23, WIND = 0.7
export const FALL = 9.5                                       // how hard a ball is pulled down, metres a second squared
export const CATCH = 0.34                                     // seconds a pair of open paws waits for a ball
const TIRED = 0.55, REACH = 0.62, LOST = 14                   // between two tries; how near to pick one up; seconds until a forgotten ball goes home
const WIDE = 1.1                                              // how near for a player, who does not see its own feet
const BOUNCE = 0.62, STEP = 0.07
export const CREW = [
  { name: 'Dodge Vader', skill: 0.6, look: { coat: 'silver', hat: 'band', hatColour: 'ink', top: 'hoodie', topColour: 'ink', brows: 'cross', bottom: 'trousers', bottomColour: 'ink' } },
  { name: 'Coach Whistle', skill: 0.5, look: { coat: 'cream', hat: 'cap', hatColour: 'coral', top: 'tee', topColour: 'cream', beard: 'moustache', hairColour: 'bark', bottom: 'shorts', bottomColour: 'coral' } },
  { name: 'Duck Norris', skill: 0.4, look: { coat: 'ginger', hat: 'band', hatColour: 'sun', top: 'vest', topColour: 'navy', beard: 'goatee', hairColour: 'bark' } },
  { name: 'Ball Capone', skill: 0.3, look: { coat: 'choco', top: 'stripes', topColour: 'navy', neck: 'scarf', neckColour: 'coral', bottom: 'trousers', bottomColour: 'ink' } },
  { name: 'Butterpaws', skill: 0.12, look: { coat: 'pink', eyes: 'starry', glasses: 'round', hair: 'tuft', hairColour: 'sun', top: 'tee', topColour: 'leaf' } }
]
const KIND = KINDS.findIndex(k => k.name === 'Dodgeball')
const round = v => Math.round(v * 100) / 100
const inPaw = () => { const o = new Item(KIND); o.state = HELD; return o }

// A dog that plays it: first a ball, then somebody to throw it at, and out of the way of the others.
export class Dodger extends Bot {
  anew() { super.anew(); this.seek = 0; this.goal = null; this.wind = 0; this.after = 0; this.minds = new Set(); this.shun = null }
  plan(game, me, dt, ways) {
    this.dodges(game, me, dt, ways)
    if (this.shun) { if (this.path && game.t < this.shun) return; this.shun = null }
    if (me.ball) { this.goal = null; super.plan(game, me, dt, ways); return }
    const { goal } = this
    if (goal && (goal.by || goal.hot)) { this.goal = null; this.seek = 0 }
    if ((this.seek -= dt) > 0 && (this.path || !this.goal)) { if (!this.path) super.plan(game, me, dt, ways); return }
    this.seek = 0.7 + random() * 0.5
    let best = null, least = Infinity
    for (const b of game.balls) {
      if (b.by || b.hot || !b.still && hypot(b.vx, b.vz) > 3) continue
      const far = hypot(b.x - this.x, b.z - this.z)
      // Not the one somebody else is much nearer to.
      let cost = far * (b === goal ? 0.7 : 1) + abs(b.y - this.foot) * 2
      for (const o of game.fighters) if (o !== me && o.body && !o.down && !o.ball && hypot(b.x - o.body.x, b.z - o.body.z) < far - 1) cost += 3
      if (cost < least) { least = cost; best = b }
    }
    this.goal = best
    if (best) this.head(ways, ways.near(best.x, best.y - SIZE, best.z)); else super.plan(game, me, dt, ways)
  }
  // The last step to a ball is not on the net of ways.
  think(game, me, dt) {
    super.think(game, me, dt)
    const { goal: b } = this
    if (!this.path && b && !me.ball && !b.by && hypot(b.x - this.x, b.z - this.z) < 1.2) { const s = sin(this.yaw), c = cos(this.yaw), dx = b.x - this.x, dz = b.z - this.z, l = hypot(dx, dz) || 1; this.update(dt * 0.6, (dx * c + dz * s) / l, (dx * s - dz * c) / l, 0, 0) }
  }
  // A ball is coming: catch it, jump aside, or stand there and wonder.
  dodges(game, me, dt, ways) {
    for (const b of game.balls) {
      if (!b.hot || b.from === me || this.minds.has(b.throw)) continue
      const dx = this.x - b.x, dz = this.z - b.z, v = b.vx * b.vx + b.vz * b.vz || 1, t = (dx * b.vx + dz * b.vz) / v
      if (t < 0 || t > 0.55 || hypot(b.x + b.vx * t - this.x, b.z + b.vz * t - this.z) > 0.7) continue
      const seen = cos(near(atan2(-dx, dz) - this.yaw)) > 0.1
      this.minds.add(b.throw); if (this.minds.size > 30) this.minds.clear()
      if (t > 0.1 && seen && !me.ball && random() < 0.05 + 0.3 * this.skill) { me.grab = game.t + max(0, t - CATCH * 0.5); me.tired = me.grab + TIRED; return }
      if (!seen || random() > 0.2 + 0.55 * this.skill) continue
      const side = atan2(b.vx, -b.vz) + (random() < 0.5 ? 1 : -1) * PI / 2, at = ways.near(this.x, this.foot, this.z), n = at && this.stroll(ways, at, sin(side), -cos(side), 1.5)
      if (n) { this.head(ways, n); this.shun = game.t + 0.5 } else if (this.grounded) this.jump = true
    }
  }
  // Ahead of whom it sees; how the ball falls on its way is seen to by the throw.
  aims() {
    const f = this.sees && this.foe?.body
    if (!f || !this.armed) return null
    const at = chest(f), t = hypot(at[0] - this.x, at[2] - this.z) / FAST, by = f.go ? [f.go[0] * 60, f.go[1] * 60] : [0, 0], k = 0.2 + 0.7 * this.skill
    return [at[0] + by[0] * t * k, at[1] + 0.05, at[2] + by[1] * t * k]
  }
}

export class Dodgeball extends Fight {
  constructor(walls, built) {
    super(walls, DODGE, { crew: CREW, long: LONG, coats: COATS }, built)
    this.name = 'Dodgeball'; this.verb = 'bonked'; this.quick = FAST; this.reach = 15; this.Bot = Dodger
    this.balls = []; this.throws = 0
    this.ball = inPaw(); this.hand = new Hand([this.ball], walls); this.hand.held = null; this.hand.clock = 9
    this.fire = this.me.held = false; this.flash = this.kick = 0
    this.free(this.me)
  }
  free(o) { Object.assign(o, { ball: null, wind: 0, grab: -9, tired: 0 }) }
  enter(map, walker) { super.enter(map, walker); this.spread() }
  leave(walker) { super.leave(walker); this.balls = []; this.free(this.me); this.hand.held = null; this.hand.charge = 0; this.fire = this.me.held = false }
  // All balls where they belong.
  spread() { this.balls = this.stage.field.gifts.map(([x, y, z], n) => ({ n, home: [x, y + SIZE, z], x, y: y + SIZE, z, vx: 0, vy: 0, vz: 0, by: null, from: null, hot: false, still: true, idle: 0, took: -9, throw: 0, turn: [0, 0] })) }
  ready(walker, i, of) { super.ready(walker, i, of); this.gifts = []; this.spread(); for (const o of this.fighters) { this.free(o); this.shows(o) } }
  arm(bot) { bot.item = inPaw() }
  // What everybody sees in the paw.
  shows(o) {
    if (o.mine) { this.hand.held = o.ball ? this.ball : null; this.hand.charge = o.wind } else if (o.bot) { o.body.hand.held = o.ball ? o.body.item : null; o.body.hand.charge = o.wind; o.body.armed = !!o.ball }
  }
  place(o, at) { super.place(o, at); o.wind = 0; o.grab = -9; o.held = false; if (o.mine) this.fire = false; this.shows(o) }
  waits() { const { me, t } = this; return me.ball ? round(me.wind) : 0 }
  gear() { const { me } = this; return { life: null, shots: me.ball ? me.wind > 0 ? 'Let go!' : 'Hold to throw' : 'Walk over a ball', luck: [] } }

  // ---- In somebody's paws ----------------------------------------------------
  takesBall(o, b) {
    Object.assign(b, { by: o, hot: false, still: false, took: this.t, idle: 0 }); o.ball = b; o.wind = 0; this.shows(o)
    this.events.push([o.mine ? 'got' : 'take', b.x, b.y, b.z, 'ball'])
    if (o.mine) { this.ball.speed.set(0, 0, 0); this.hand.start.set(0.12, -0.5, 0.7); this.hand.clock = 0; this.hand.signal(CUE.take); if (this.together) this.said.push(['g', b.n]) } else if (o.bot) this.cues(o, CUE.take)
  }
  cues(o, cue) { if (!o.body.hand) return; o.body.hand.cue = cue; o.body.hand.cues++ }
  loses(o) {
    const { ball: b } = o
    if (!b) return
    const f = o.body
    Object.assign(b, { by: null, from: o, hot: false, still: false, idle: 0 }); if (f) Object.assign(b, { x: f.x, y: f.foot + 0.5, z: f.z, vx: sin(f.yaw) * 1.2, vy: 2, vz: -cos(f.yaw) * 1.2 })
    o.ball = null; o.wind = 0; this.shows(o)
  }
  outs(o, by, v) { if (o.down) return; this.loses(o); super.outs(o, by, v) }
  // Off it goes, to where the eye looks: the longer the swing, the harder.
  hurls(o) {
    const { ball: b } = o, f = o.body
    if (!b || o.down || f.tumble) return false
    const fast = SLOW + (FAST - SLOW) * min(1, o.wind), s = sin(f.yaw), c = cos(f.yaw), p = sin(f.pitch), q = cos(f.pitch), eye = [f.x, f.eye, f.z], way = [s * q, p, -c * q]
    let from = [eye[0] + way[0] * 0.4 + c * 0.16, eye[1] + way[1] * 0.4 + 0.02, eye[2] + way[2] * 0.4 + s * 0.16]
    if (hit(this.solids, eye, from.map((v, i) => v + (v - eye[i]) * 0.5))) from = eye
    // Where the eye looks, as far as one can throw: the ball goes a little higher, so it gets there.
    const range = 13, end = eye.map((v, i) => v + way[i] * range), wall = hit(this.solids, eye, end); let far = wall ? wall.t : 1
    for (const e of this.fighters) if (e !== o && e.body && !e.down) { const m = meets(eye, end, this.seen(e, o), 0.05); if (m && m.t < far) far = m.t }
    const [vx, vy, vz] = lob(from, eye.map((v, i) => v + way[i] * range * max(0.08, far)), fast, FALL)
    this.sends(o, b, [...from, vx, vy, vz])
    o.ball = null; o.wind = 0; o.safe = 0; o.tired = this.at(o) + 0.3; this.shows(o)
    if (o.mine) { this.kick = 1; this.ball.speed.set(vx, vy, vz); this.hand.signal(CUE.throw); if (this.together) this.said.push(['t', b.n, ...[...from, vx, vy, vz].map(round)]) } else this.cues(o, CUE.throw)
    return true
  }
  sends(o, b, [x, y, z, vx, vy, vz]) {
    Object.assign(b, { x, y, z, vx, vy, vz, by: null, from: o, hot: true, still: false, idle: 0, throw: ++this.throws })
    this.events.push([o.mine ? 'throw' : 'toss', x, y, z, 0])
  }

  // ---- Frame by frame ----------------------------------------------------------
  update(t, walker, dt) {
    this.fades(t, dt); this.t = t
    const { me } = this, live = this.stage && this.phase !== 'count' && this.phase !== 'done' && !me.down
    if (me.mine) { if (live) this.paws(me, this.fire, dt); else me.held = this.fire }
    if (this.stage) this.shows(me)
    if (this.late) for (const l of this.late.splice(0)) if (t < l[0]) this.late.push(l); else if (!(me.caught > l[0] - 0.7) && this.running) this.outs(me, l[1], l[2])
    return super.update(t, walker, dt)
  }
  fades(t, dt) { this.kick *= exp(-dt * 10); this.flash = max(0, this.flash - dt * 5); this.hand.clock += dt }
  // A player's own paws: hold to swing, let go to throw, or try to catch with nothing in them.
  paws(o, fire, dt) {
    const t = this.at(o)
    if (o.ball) {
      if (fire && (o.wind > 0 || !o.held)) o.wind = min(1, max(0.02, o.wind + dt / WIND))
      else if (!fire && o.wind > 0) this.hurls(o)
    } else if (fire && !o.held && t > o.tired) { o.grab = t; o.tired = t + TIRED; this.tries(o) }
    o.held = fire
  }
  tries() { this.hand.signal(CUE.take) }
  // A dog swings when it sees somebody near enough, and lets go when it looks right at them.
  acts(o, dt) {
    const { body: b } = o, foe = b.sees && b.foe?.body
    if (o.ball && foe && this.t - b.since > 0.7 - 0.35 * b.skill && this.t > b.after) {
      const far = hypot(foe.x - b.x, foe.z - b.z), full = min(1, far / 11 + 0.1)
      if (far < 12 || o.wind > 0) o.wind = min(1, o.wind + dt / WIND)
      if (o.wind >= full && b.sharp < 0.09 && this.hurls(o)) b.after = this.t + 0.4 + (1 - b.skill) * random()
    } else if (o.wind > 0) o.wind = max(0, o.wind - dt)
    this.shows(o)
  }
  looks() { return super.looks(13) }
  flies(dt) {
    const { t } = this
    for (const b of this.balls) {
      if (b.by) { if (!b.by.body || b.by.ball !== b) b.by = null; else { const f = b.by.body; b.x = f.x; b.y = f.foot + 0.5; b.z = f.z } continue }
      if (b.born > t) continue
      if (!b.still) this.moves(b, dt)
      // Forgotten somewhere, or over the edge: back to where it lay.
      if (this.stray(b, dt)) { [b.x, b.y, b.z] = b.home; Object.assign(b, { vx: 0, vy: 0, vz: 0, hot: false, still: true, idle: 0, from: null }); this.events.push(['gift', b.x, b.y, b.z, 0]) }
      if (b.hot || this.phase === 'count' || this.phase === 'done') continue
      for (const o of this.fighters) if (this.picks(o) && this.reaches(o, b)) { this.takesBall(o, b); break }
    }
  }
  stray(b, dt) { return b.y < this.floor || (b.idle += dt) > LOST && hypot(b.x - b.home[0], b.z - b.home[2]) > 0.5 }
  // Walking over a ball is enough, no key for it, whatever the paws were just doing.
  reaches(o, b) {
    const f = o.body
    if (!f || o.down || o.ball || b.from === o && b.idle < 0.35 || b.y < f.foot - 0.4) return false
    const far = hypot(b.x - f.x, b.z - f.z)
    if (o.bot) return this.t > o.tired - TIRED + 0.1 && far < REACH && b.y < f.foot + 1.1
    return far < WIDE && b.y < f.foot + 1.5 && (far < REACH || !hit(this.solids, [f.x, f.foot + 0.6, f.z], [b.x, b.y, b.z]))
  }
  // Somebody swings at the player, or a ball is on its way: only then is there anything to catch.
  get danger() {
    const { me, t } = this, f = me.body
    if (!f || me.down || me.ball) return false
    if (this.fighters.some(o => o.bot && !o.down && o.wind > 0 && o.body.sees && o.body.foe === me)) this.alarm = t
    for (const b of this.balls) if (b.hot && b.from !== me && (f.x - b.x) * b.vx + (f.z - b.z) * b.vz > 0) { const v = hypot(b.vx, b.vz) || 1; if (abs((f.x - b.x) * b.vz - (f.z - b.z) * b.vx) / v < 1.2) this.alarm = t }
    return t - (this.alarm ?? -9) < 0.6
  }
  // One ball for one frame, in steps so short that it never gets through a wall.
  moves(b, dt) {
    const n = max(1, Math.ceil(hypot(b.vx, b.vy, b.vz) * dt / STEP)), h = dt / n, keep = this.map.bounce ?? BOUNCE, reach = hypot(b.vx, b.vz) * dt + SIZE + 0.1
    const by = this.solids.filter(s => s[0] - reach < b.x && s[2] + reach > b.x && s[1] - reach < b.z && s[3] + reach > b.z)
    let loud = 0
    for (let i = 0; i < n && !b.by && !b.still; i++) {
      const from = [b.x, b.y, b.z]
      b.vy -= FALL * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h
      if (b.hot) { const o = this.meetsBall(b, from); if (o && this.strikes(b, o)) return }
      for (const s of by) {
        if (b.y - SIZE > s[5] + 3 || b.y + SIZE < s[4]) continue
        const x = min(s[2], max(s[0], b.x)), z = min(s[3], max(s[1], b.z)), top = topAt(s, x, z)
        if (b.y - SIZE >= top) continue
        const out = wayOut(s, b.x, b.z, SIZE)
        if (!out) continue
        let nx = 0, ny = 0, nz = 0
        const down = top - (b.y - SIZE), inside = b.x === x && b.z === z
        if (down < 0.12 + abs(b.vy) * h || inside && down < out[2] && from[1] - SIZE > top - 0.2) {
          // On top of it. Slopes send a ball sideways.
          if (!inside && b.y > top + 0.01) { const l = hypot(b.x - x, b.y - top, b.z - z) || 1; if (l >= SIZE) continue; nx = (b.x - x) / l; ny = (b.y - top) / l; nz = (b.z - z) / l; b.x = x + nx * SIZE; b.y = top + ny * SIZE; b.z = z + nz * SIZE } else {
            if (s[6] || s[7] || s[8]) { const [a, c] = s[8] ? tilt(s, x, z) : [(s[6] ?? 0) / (s[2] - s[0]), (s[7] ?? 0) / (s[3] - s[1])], l = hypot(a, 1, c); nx = -a / l; ny = 1 / l; nz = -c / l } else ny = 1
            b.y = top + SIZE
          }
        } else if (inside && from[1] + SIZE <= s[4] + 0.05) { ny = -1; b.y = s[4] - SIZE } else { [nx, nz] = out; b.x += nx * out[2]; b.z += nz * out[2] }
        const v = b.vx * nx + b.vy * ny + b.vz * nz
        if (v >= 0) continue
        const back = v < -0.9 ? 1 + keep : 1; loud = max(loud, -v)
        b.vx -= nx * v * back; b.vy -= ny * v * back; b.vz -= nz * v * back
        if (ny > 0.5) {
          b.hot = false
          const rub = exp(-(v < -0.9 ? 0.12 : 0.9 * h)); b.vx *= rub; b.vz *= rub
          if (v > -0.9 && ny > 0.999 && hypot(b.vx, b.vz) < 0.16) { b.still = true; b.vx = b.vy = b.vz = 0; this.rests(b) }
        }
      }
    }
    b.turn[0] += b.vx * dt / SIZE; b.turn[1] += b.vz * dt / SIZE
    if (loud > 1.2) this.events.push(['thud', b.x, b.y, b.z, loud])
  }
  rests(b) { if (b.from?.mine && this.together) this.said.push(['r', b.n, round(b.x), round(b.y), round(b.z)]) }
  meetsBall(b, from) {
    let who = null, first = 1.001
    for (const o of this.fighters) { if (o === b.from || !o.body || o.down || o.body.tumble) continue; const m = meets(from, [b.x, b.y, b.z], this.seen(o, b.from), SIZE * 0.85); if (m && m.t < first) { first = m.t; who = o } }
    return who
  }
  faces({ body: f }, b) { return -(sin(f.yaw) * b.vx - cos(f.yaw) * b.vz) / (hypot(b.vx, b.vz) || 1) > 0.35 }
  // Whether this one has its paws open, and looks where the ball comes from.
  catches(o, b) {
    const since = this.at(o) - o.grab
    return !o.ball && since >= 0 && since < CATCH && this.faces(o, b)
  }
  // True when the ball ends here.
  strikes(b, o) {
    const by = b.from
    if (this.phase === 'done' || !this.running) return false
    if ((o.mine || o.bot) && this.catches(o, b)) {
      this.events.push(['caught', b.x, b.y, b.z, o.mine ? 1 : 0])
      if (o.mine) { o.caught = this.t; if (this.together) this.said.push(['c', b.n, by?.id ?? '']) }
      const v = [b.vx, b.vz]
      this.takesBall(o, b)
      if (by && (by.mine || by.bot)) { if (!(by.safe > this.t)) this.outs(by, o, [-v[0] * 0.12, 2.4, -v[1] * 0.12]) }
      return true
    }
    if (o.safe > this.t) return false
    const l = hypot(b.vx, b.vz) || 1, v = [b.vx / l * 2.8, 2.5, b.vz / l * 2.8]
    // A friend says itself that it was hit; only one's own throws count here.
    if (by?.mine) { this.flash = 1.4; this.events.push(['hit', b.x, b.y, b.z, 1]); if (!o.bot) this.said.push(['h', o.id, b.n]) }
    if (o.bot || o.mine && by?.bot) this.outs(o, by, v)
    this.events.push(['bonk', b.x, b.y, b.z, 0])
    this.bounces(b)
    return false
  }
  bounces(b) { Object.assign(b, { hot: false, vx: -b.vx * 0.3, vy: 2.6, vz: -b.vz * 0.3 }) }

  // ---- Between players ---------------------------------------------------------
  gone(id) { const o = this.fighters.find(p => !p.mine && p.id === id); if (o) this.loses(o); super.gone(id) }
  hears(o, a) {
    const [what, n, ...v] = a, b = Number.isInteger(n) ? this.balls[n] : null, [mx, my, mz] = this.map.at
    const good = v.every(Number.isFinite) && abs(v[0] - mx) < 40 && abs(v[2] - mz) < 40 && abs(v[1] - my) < 30
    if (what === 't') { if (!b || v.length !== 6 || !good || hypot(v[3], v[4], v[5]) > FAST * 1.3) return; if (b.by && b.by !== o) { b.by.ball = null; this.shows(b.by) } o.ball = null; this.sends(o, b, v) }
    else if (what === 'g') {
      if (!b || b.by === o) return
      // Two at once: the one whose name comes first has it.
      if (b.by?.mine) { if (this.t - b.took < 0.6 && this.id() < o.id) return; this.me.ball = null; this.me.wind = 0; this.shows(this.me) } else if (b.by) b.by.ball = null
      if (o.ball) this.loses(o)
      Object.assign(b, { by: o, hot: false, still: false, took: this.t, idle: 0 }); o.ball = b
    } else if (what === 'r') { if (b && !b.by && v.length === 3 && good && b.from === o) Object.assign(b, { x: v[0], y: v[1], z: v[2], vx: 0, vy: 0, vz: 0, hot: false, still: true }) }
    else if (what === 'h') { if (n === this.id()) (this.late ??= []).push([this.t + 0.15, o, [0, 2.5, 0]]) }
    else if (what === 'c') {
      const by = v[0] === this.id() ? this.me : null
      if (b && !b.by) { Object.assign(b, { by: o, hot: false, still: false, took: this.t, idle: 0 }); o.ball = b }
      if (by && this.running && !(by.safe > this.t)) this.outs(by, o, [0, 2.4, 0])
    } else super.hears(o, a)
  }
}
export { DODGE as MAPS }
