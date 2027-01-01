import { Bot } from './fight.js'
import { Racer } from './race.js'
import { Buggy } from './buggy.js'
import { fresh, near, rolls, scored, soon, TICK } from './tennis.js'
import { near as turned } from './ride.js'

// A match of the Fetch Cup: two teams, one ball, two goals and a clock. The referee runs one for every match that is
// being played, see server/fetch.js; a page without a line runs its own, see fetch.js. The dogs of the village fill up
// the teams. A player in here is only a row of where it was in its own ticks; whoever owns the match hands them out.
const { sin, cos, abs, min, max, hypot, atan2, floor, random, PI } = Math
export const LONG = 180, EXTRA = 60, CHEER = 2.8, DROP = 7    // seconds; and from how high the ball comes
const EASY = 5                                                // seconds after a kick-off in which the dogs of the village only tap the ball, out to a wing
export const POWER = 0.65, AGAIN = 0.3                        // seconds until a kick is as hard as can be, and until the next one
const clamp = (v, lo, hi) => min(hi, max(lo, v))
// Where a team stands at the start, as parts of its own half: [how far back, to which side]. The first four are those of
// a full team; the others are for whoever comes on top, and after them a row starts again a little further in.
const SPOTS = [[0.24, 0.1], [0.42, -0.5], [0.5, 0.52], [0.84, 0], [0.64, -0.16], [0.3, 0.78], [0.28, -0.8], [0.66, 0.24]]
export const TEAMS = [{ name: 'Blue', coat: '3f8fe0' }, { name: 'Orange', coat: 'f5813a' }]
export const CREW = [
  { name: 'Nutmeg', look: { coat: 'ginger', marks: 'socks', hat: 'band', hatColour: 'sun' } },
  { name: 'Offside', look: { coat: 'silver', ears: 'half', brows: 'worried' } },
  { name: 'Sir Pass', look: { coat: 'cream', hat: 'crown', beard: 'moustache', hairColour: 'bark' } },
  { name: 'Hattrick', look: { coat: 'choco', hat: 'cap', hatColour: 'leaf', mouth: 'grin' } },
  { name: 'Goalden Retriever', look: { coat: 'gold', ears: 'floppy', eyes: 'happy' } },
  { name: 'Var', look: { coat: 'logo', glasses: 'round', mouth: 'grumpy' } },
  { name: 'Tackle', look: { coat: 'yellow', marks: 'spots', brows: 'cross' } },
  { name: 'Own Goal', look: { coat: 'mint', eyes: 'sleepy', hat: 'beanie', hatColour: 'berry' } }
]
const SHIRT = ['sky', 'coral']
// Which place on the pitch: world, and which way to look.
export function spot(map, team, n) {
  const { pitch, at } = map, [far, side] = SPOTS[n % SPOTS.length], back = far - 0.09 * (Math.floor(n / SPOTS.length) % 3), s = team ? 1 : -1
  return [at[0] + s * back * pitch.long, at[1], at[2] - s * side * pitch.wide, s > 0 ? -PI / 2 : PI / 2]
}

// A dog of the village on its own paws: it runs, goes round the ball, and kicks it towards the other goal.
class Player extends Bot {
  anew() { super.anew(); this.rest = 0; this.aim = 0; this.err = random() * 2 - 1; this.tx = this.x; this.tz = this.z; this.fast = 1; this.stuck = 0 }
  think(m, o, dt) {
    const { pitch, at } = m.map, b = m.ball, s = o.team ? -1 : 1, x = this.x - at[0], z = this.z - at[2]
    this.rest -= dt
    let tx, tz, fast = 0.55 + 0.45 * this.skill, face = null
    if (o.role === 'chase') {
      const away = hypot(b.x - x, b.z - z), [bx, bz] = soon(b, pitch, min(0.9, away / 6))
      // From the ball towards the goal; from deep in its own half rather towards the side.
      const gx = s * (pitch.long + 0.6) - bx, wing = m.early ? (this.err < 0 ? -0.75 : 0.75) * pitch.wide : this.err * pitch.goal[0] * 0.8, gz = wing - bz, l = hypot(gx, gz) || 1, ax = gx / l, az = gz / l
      const along = (x - bx) * ax + (z - bz) * az, side = (x - bx) * az - (z - bz) * ax, r = pitch.r + 0.35
      if (along > -r * 0.5) {
        // On the wrong side of it: round it, on the nearer way.
        const w = (side < 0 ? -1 : 1) * (pitch.r + 0.75)
        tx = bx - ax * (r + 0.5) + az * (along > 0.6 ? w : w * 0.5); tz = bz - az * (r + 0.5) - ax * (along > 0.6 ? w : w * 0.5)
      } else { const k = clamp(-along - r, 0, 1.2); tx = bx - ax * k * 0.6; tz = bz - az * k * 0.6; if (abs(side) > 0.35) { tx = bx - ax * r * 1.3; tz = bz - az * r * 1.3 } }
      face = away < 2.2 ? atan2(ax, -az) : null
      this.aim = atan2(s * pitch.long - b.x, -(wing - b.z))
      if (this.rest < 0 && near(b, pitch.r, { x, y: this.foot - at[1], z, yaw: this.yaw }) && abs(turned(this.aim - this.yaw)) < 0.45) {
        const far = hypot(s * pitch.long - b.x, b.z)
        // Near enough it shoots, far from it it mostly runs along with the ball.
        if (far < pitch.long * 0.95 || random() < 0.25) {
          this.yaw += (random() - 0.5) * (0.5 - 0.42 * this.skill); this.pitch = 0.02 + random() * 0.22
          o.swing = o.swing + 1 & 255; o.power = clamp(far / 17 + random() * 0.25, 0.3, m.early ? 0.34 : 0.62 + 0.38 * this.skill); o.age = 0
          this.err = random() * 2 - 1
        }
        this.rest = 0.5 + (1 - this.skill) * 0.9 + random() * 0.4
      }
      // A ball over its head: up it goes.
      this.jump = this.grounded && away < 1 && b.y > 1.15 && b.y < 2 && random() < dt * 8
    } else if (o.role === 'keep') {
      const gx = -s * (pitch.long - 1), [bx, bz] = soon(b, pitch, 0.3)
      tx = gx + s * 0.6; tz = clamp(bz * clamp(2.6 / max(2.6, abs(bx - gx)), 0.25, 1) + bz * 0.1, -pitch.goal[0] * 0.8, pitch.goal[0] * 0.8)
      face = atan2(b.x - x, z - b.z)
    } else {
      const w = o.lane * pitch.wide * 0.5
      tx = clamp(b.x + s * 4.5, -pitch.long + 3, pitch.long - 3); tz = clamp(w - b.z * 0.25, -pitch.wide + 1.2, pitch.wide - 1.2); fast *= 0.7
    }
    let mx = tx - x, mz = tz - z
    const d = hypot(mx, mz)
    if (d < 0.25) mx = mz = 0; else { mx /= d; mz /= d }
    // Round what stands about.
    for (const [px, pz, pr, h] of m.round) {
      const ex = px - x, ez = pz - z, q = ex * mz - ez * mx
      if (h < 0.3 || ex * mx + ez * mz < 0 || hypot(ex, ez) > pr + 1.5 || abs(q) > pr + 0.55) continue
      const k = (pr + 0.8 - abs(q)) * (q < 0 ? -1.8 : 1.8), ox = mx; mx -= mz * k; mz += ox * k
      break
    }
    const l = hypot(mx, mz); if (l > 1) { mx /= l; mz /= l }
    const to = face ?? (l > 0.1 ? atan2(mx, -mz) : atan2(b.x - x, z - b.z)), by = clamp(turned(to - this.yaw) * min(1, dt * 12), -7 * dt, 7 * dt)
    this.sprint = d > 1.2 ? fast : 0.15
    const a = sin(this.yaw), c = cos(this.yaw)
    this.update(dt, mx * c + mz * a, mx * a - mz * c, by, this.pitch * min(1, dt * 4))
    this.hits.length = 0
  }
  rest0(dt) { this.sprint = 0; this.jump = false; this.update(dt, 0, 0) }
}
// And one in a buggy.
class Driver extends Racer {
  constructor(id, c, map, skill) { super(id, c.name, c.look, new Buggy(c.name, c.coat).enter(map.pitch, map.at)); this.skill = skill; this.anew() }
  anew() { this.back = 0; this.slow = 0; this.err = random() * 2 - 1; this.turns = 0; this.round = 0 }
  think(m, o, dt) {
    const { pitch, at } = m.map, b = m.ball, k = this.kart, s = o.team ? -1 : 1, x = k.x - at[0], z = k.z - at[2]
    let tx, tz, boost = false, gas = 1
    const away = hypot(b.x - x, b.z - z)
    if ((this.turns -= dt) < 0) { this.turns = 1 + random() * 2; this.err = (random() * 2 - 1) * (1.15 - this.skill * 0.7) }
    if (o.role === 'chase') {
      const [bx, bz] = soon(b, pitch, min(1.1, away / 13)), gx = s * (pitch.long + 1) - bx, gz = (m.early ? (this.err < 0 ? -0.6 : 0.6) * pitch.wide : this.err * pitch.goal[0]) - bz, l = hypot(gx, gz) || 1, ax = gx / l, az = gz / l
      const ex = bx - x, ez = bz - z, e = hypot(ex, ez) || 1, fits = (ex * ax + ez * az) / e
      // Going round for a better angle takes only so long: then it just goes for the ball.
      this.round = fits > 0.55 ? 0 : this.round + dt
      if (this.round > 2.2) { tx = bx; tz = bz - (bz < 0 ? -1 : 1) * pitch.r * 0.8; if (this.round > 5) this.round = 0 }
      else if (fits > 0.55) { tx = bx - ax * min(2, e * 0.3); tz = bz - az * min(2, e * 0.3); boost = fits > 0.85 && e > 4 && this.skill > 0.35 }
      else { const w = (ex * az - ez * ax > 0 ? -1 : 1) * 3.4; tx = bx - ax * 5 + az * w * -1; tz = bz - az * 5 + ax * w }
    } else if (o.role === 'keep') {
      tx = -s * (pitch.long - 4); tz = clamp(b.z * 0.5, -pitch.goal[0], pitch.goal[0]); if (hypot(tx - x, tz - z) < 3) gas = 0
    } else { tx = b.x - s * 9; tz = o.lane * pitch.wide * 0.5 - b.z * 0.2; if (hypot(tx - x, tz - z) < 3) gas = 0.2 }
    tx = clamp(tx, -pitch.long + 1.2, pitch.long - 1.2); tz = clamp(tz, -pitch.wide + 1.2, pitch.wide - 1.2)
    let mx = tx - x, mz = tz - z
    for (const [px, pz, pr] of m.round) { const d = hypot(mx, mz) || 1, ex = px - x, ez = pz - z, q = (ex * mz - ez * mx) / d; if (ex * mx + ez * mz > 0 && hypot(ex, ez) < min(d, 7) && abs(q) < pr + 1.3) { const w = (q < 0 ? -1 : 1) * (pr + 1.6), e = hypot(ex, ez) || 1; mx = ex - ez / e * w * 1; mz = ez + ex / e * w; break } }
    let offs = turned(atan2(mx, -mz) - k.yaw), steer = clamp(offs * 2.4, -1, 1), brake = abs(offs) > 1.5 && k.u > 7
    if (o.role === 'chase' && b.y > pitch.r + 1.4 && away < 5 && k.u > 4) { gas = 0; boost = false; brake = true }
    if (abs(offs) > 0.9 && k.u > 5) { gas = 0; brake = brake || k.u > 8 }
    if (abs(k.u) < 1.2 && gas) this.slow += dt; else this.slow = max(0, this.slow - dt)
    if (this.slow > 0.7) { this.slow = 0; this.back = 0.8 }
    if (this.back > 0) { this.back -= dt; gas = -1; steer = -steer; brake = false }
    k.pace = 1
    k.update(dt, { gas: gas * (0.72 + 0.28 * this.skill), steer, brake, boost: boost && !m.early && abs(offs) < 0.3 && k.tank > 0.25, aim: null })
  }
  rest0(dt) { this.kart.update(dt, { gas: 0 }) }
}

export class Match {
  // `walls`: what a dog walks against. `t`: its own clock, which only runs while it is stepped.
  constructor(map, walls) {
    Object.assign(this, { map, walls, fighters: [], ball: fresh(map.pitch.drop ?? DROP), score: [0, 0], phase: 'off', left: LONG, golden: false, wait: 0, t: 0, spare: 0, kicks: 0, last: null, news: [], events: [], sorts: 0, nos: 0 })
    this.round = [...map.pitch.posts, ...map.pitch.boxes.map(([x, z, a, b, h]) => [x, z, hypot(a, b) * 0.85, h])]
    this.again = null; this.told = (what, hard, a) => this.hears(what, hard, a)
  }
  // Who plays: the players one after the other into the two teams, and the dogs of the village where somebody is missing.
  lineup(players) {
    const n = [0, 0]
    this.fighters = players.map((p, i) => this.fighter(p.id, i % 2, n[i % 2]++, { name: p.name, mine: !!p.mine, body: p.body ?? null, row: p.row ?? null }))
    this.full(); this.starts()
  }
  // The dogs of the village on every place that is free.
  full() {
    const most = [0, 1].map(t => this.fighters.filter(o => o.team === t && !o.bot).length), size = max(this.map.team, ...most)
    for (const team of [0, 1]) for (let n = 0; n < size; n++) if (!this.fighters.some(o => o.team === team && o.n === n)) this.fills(team, n)
  }
  fighter(id, team, n, more) { return { id, team, n, no: this.nos++ & 255, name: '', coat: TEAMS[team].coat, body: null, bot: null, row: null, goals: 0, used: 0, swing: 0, power: 0, age: 99, role: '', lane: n % 2 ? 1 : -1, was: null, now: rest(), ...more } }
  fills(team, n) {
    const taken = new Set(this.fighters.map(o => o.id)), i = CREW.findIndex((_, i) => !taken.has('crew' + i)), o = this.dog(max(0, i), team, n)
    this.fighters.push(o); this.place(o)
    return o
  }
  dog(i, team, n) {
    const c = CREW[i], skill = clamp(0.28 + this.map.stars * 0.11 + 0.06 * (i % 3), 0, 1), look = { ...c.look, top: 'tee', topColour: SHIRT[team] }
    const bot = this.map.buggies ? new Driver('crew' + i, { name: c.name, look, coat: TEAMS[team].coat }, this.map, skill) : new Player(this.walls, 'crew' + i, { name: c.name, look, skill })
    bot.g = this.map.g ?? 12
    return this.fighter('crew' + i, team, n, { name: c.name, bot, body: bot })
  }
  // Somebody went home: a dog of the village takes over, right where it was.
  without(id) {
    const o = this.fighters.find(o => o.id === id)
    if (!o || o.bot) return
    this.fighters = this.fighters.filter(p => p !== o)
    const p = this.fills(o.team, o.n), { x, z, yaw } = o.now, { at } = this.map
    p.goals = o.goals
    if (this.map.buggies) p.bot.kart.sit(x, z, yaw); else set(p.bot, [at[0] + x, at[1], at[2] + z, yaw])
    p.was = null
  }
  place(o) {
    const at = spot(this.map, o.team, o.n)
    if (o.bot) {
      if (this.map.buggies) { const m = this.map.at; o.bot.kart.sit(at[0] - m[0], at[2] - m[2], at[3]); o.bot.anew(); o.bot.settle() } else set(o.bot, at)
    }
    o.was = null; o.used = o.swing; o.age = 99
  }
  starts() { this.began = this.t; this.ball = fresh(this.map.pitch.drop ?? DROP); this.last = null; for (const o of this.fighters) this.place(o) }
  go() { this.began = this.t; this.phase = 'play'; this.left = LONG; this.golden = false; this.score = [0, 0]; for (const o of this.fighters) o.goals = 0 }
  get early() { return this.t - this.began < EASY }
  get over() { return this.phase === 'over' }
  hears(what, hard, a) {
    if (what === 'kick') this.kicks = this.kicks + 1 & 255
    if (a) { if (this.last?.o !== a.o) this.before = this.last; this.last = { o: a.o, t: this.t } }
    this.events.push([what, hard, a?.o ?? null])
  }
  // Who goes for the ball, who stays at home, who waits for it further up.
  sorting() {
    const b = this.ball, { pitch } = this.map, [bx, bz] = soon(b, pitch, 0.5)
    for (const team of [0, 1]) {
      const all = this.fighters.filter(o => o.team === team), s = team ? -1 : 1
      const far = o => { const d = hypot(o.now.x - bx, o.now.z - bz); return d + ((o.now.x - bx) * s > 0 ? 1.6 : 0) - (o.role === 'chase' ? 0.8 : 0) }
      const bots = all.filter(o => o.bot).sort((a, c) => far(a) - far(c)), human = min(1e9, ...all.filter(o => !o.bot).map(o => hypot(o.now.x - bx, o.now.z - bz)))
      const own = human < 2.4 && bots.length && human < far(bots[0]), rest = own ? bots : bots.slice(1)
      if (!own && bots[0]) bots[0].role = 'chase'
      const home = all.length > 2 || b.x * s < 0 ? [...rest].sort((a, c) => (a.now.x - c.now.x) * s)[0] : null
      for (const o of rest) o.role = o === home ? 'keep' : 'help'
    }
  }
  // So much time: first the dogs of the village, then the ball in its even ticks.
  step(dt) {
    dt = min(dt, 0.1)
    this.events.length = 0
    this.spare += dt
    const n = floor(this.spare / TICK + 1e-6); this.spare = max(0, this.spare - n * TICK)
    if ((this.sorts -= dt) < 0) { this.sorts = 0.2; this.sorting() }
    const bots = this.fighters.filter(o => o.bot), { at } = this.map, play = this.phase === 'play'
    for (const o of bots) { if (play) o.bot.think(this, o, dt); else o.bot.rest0(dt) }
    if (this.map.buggies && this.phase !== 'off') for (const o of bots) for (const p of this.fighters) if (p !== o) { const k = o.bot.kart, q = p.bot?.kart; if (q) k.shoved(q.x, q.z, q.vx, q.vz); else k.shoved(at[0] + p.now.x, at[2] + p.now.z, p.now.vx, p.now.vz) }
    for (const o of bots) { if (this.map.buggies) { o.bot.kart.pose(); o.bot.settle() } else o.bot.settle(dt, this.phase === 'cheer' || this.over ? { dance: this.glad === o.team ? 1 : 0, nod: 0 } : null) }
    const ends = this.fighters.map(o => o.row ? null : stand(o, at, dt))
    for (let i = 1; i <= n; i++) {
      this.fighters.forEach((o, j) => { if (o.row) { const r = o.row(); if (r) Object.assign(o.now, r) } else between(o, ends[j], i / n); o.now.o = o; o.now.kart = !!this.map.buggies })
      this.tick()
    }
  }
  tick() {
    this.t += TICK
    if (this.phase === 'off' || this.over) { if (this.over) rolls(this.ball, this.map.pitch, [], this.told); return }
    rolls(this.ball, this.map.pitch, this.fighters.map(o => o.now), this.told)
    if (this.phase === 'cheer') { if ((this.wait -= TICK) <= 0) { this.phase = 'play'; this.starts(); this.again?.(); this.news.push(['kickoff']) } return }
    const team = scored(this.ball, this.map.pitch)
    if (team >= 0) {
      this.score[team]++; this.glad = team
      const by = this.last?.o.team === team ? this.last.o : this.before?.o.team === team && this.t - this.before.t < 4 ? this.before.o : null, own = by ? null : this.last?.o ?? null
      if (by) by.goals++
      this.news.push(['goal', team, (by ?? own)?.id ?? null, !!own])
      if (this.golden) return this.ends()
      this.phase = 'cheer'; this.wait = CHEER
      return
    }
    this.left -= TICK
    if (this.left > 0) return
    if (!this.golden && this.score[0] === this.score[1]) { this.golden = true; this.left = EXTRA; this.news.push(['golden']) } else this.ends()
  }
  ends() { this.phase = 'over'; this.left = max(0, this.left); const d = this.score[0] - this.score[1]; this.glad = d > 0 ? 0 : d < 0 ? 1 : -1; this.news.push(['over']) }
}
export const rest = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, swing: 0, power: 0, age: 99, kart: false, o: null })
// Where a body is now, counted from the middle of the pitch; how fast, that is from where it was a moment ago.
function stand(o, at, dt) {
  const f = o.body?.kart ?? o.body, e = rest()
  if (!f) return null
  e.x = f.x - at[0]; e.y = (o.body.kart ? f.y : f.foot) - at[1]; e.z = f.z - at[2]; e.yaw = f.yaw; e.pitch = f.pitch
  const w = o.was
  if (w && dt > 0 && hypot(e.x - w.x, e.z - w.z) < 2) { e.vx = (e.x - w.x) / dt; e.vy = (e.y - w.y) / dt; e.vz = (e.z - w.z) / dt }
  o.from = w ?? e; o.was = e
  return e
}
function between(o, e, k) {
  if (!e) return
  const a = o.from, n = o.now
  n.x = a.x + (e.x - a.x) * k; n.y = a.y + (e.y - a.y) * k; n.z = a.z + (e.z - a.z) * k
  n.vx = e.vx; n.vy = e.vy; n.vz = e.vz; n.yaw = e.yaw; n.pitch = e.pitch
  n.swing = o.swing; n.power = o.power; n.age = o.age; o.age = min(99, o.age + 1)
}
// A walker, all at once somewhere else.
export function set(f, [x, y, z, yaw]) {
  f.tumble = f.dive = f.climb = f.vault = null
  Object.assign(f, { x, foot: y + 0.01, z, yaw, pitch: 0, rise: 0, grounded: true, leap: 0, jerk: 0, lift: 0, low: 0, spare: 0, slide: 0, shown: null, support: y, deck: null })
  f.go[0] = f.go[1] = f.drift[0] = f.drift[1] = 0; f.eye = f.foot + 0.82
  f.anew?.(); if (f.acting) f.acting.was = null
}
// How a clock reads.
export const clock = s => `${floor(max(0, Math.ceil(s)) / 60)}:${String(max(0, Math.ceil(s)) % 60).padStart(2, '0')}`
