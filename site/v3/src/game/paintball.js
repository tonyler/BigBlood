import { PAINT } from '../world/fields.js'
import { KINDS } from './kinds.js'
import { HELD, Hand, Item } from './items.js'
import { Fight, chest, eyes, meets } from './fight.js'
import { hit } from './ways.js'

// Paintball: everybody against everybody, two and a half minutes. Three hits and one is out for
// a moment, and whoever painted it has one more. Alone against five dogs, or with friends.
const { sin, cos, hypot, min, max, abs, floor, random } = Math
export const LONG = 150, FULL = 30, PACE = 0.14, RELOAD = 1.2, HITS = 3
export const FAST = 36, PULL = 3, BOOST = 10
const AGE = 2.4, MARKS = 420
export const COATS = ['ff5d3a', '2f8fe0', 'ffc21e', '4db04a', '9b59c9', 'f27aa8', '22b8b0', 'f4efe2', '7a4a2c', 'a8d13a']
export const CREW = [
  { name: 'Splatricia', skill: 0.62, look: { coat: 'pink', hat: 'band', hatColour: 'sky', top: 'vest', topColour: 'navy', brows: 'cross', bottom: 'shorts', bottomColour: 'ink' } },
  { name: 'Major Drip', skill: 0.5, look: { coat: 'ginger', hat: 'beanie', hatColour: 'leaf', top: 'vest', topColour: 'leaf', beard: 'moustache', hairColour: 'bark', shoes: 'boots', shoesColour: 'ink' } },
  { name: 'Barkasso', skill: 0.38, look: { coat: 'cream', hat: 'beanie', hatColour: 'coral', top: 'stripes', topColour: 'ink', beard: 'goatee', hairColour: 'ink', neck: 'scarf', neckColour: 'coral' } },
  { name: 'Camo Carl', skill: 0.28, look: { coat: 'mint', top: 'hoodie', topColour: 'leaf', bottom: 'trousers', bottomColour: 'leaf', eyes: 'sleepy', weight: 0.6 } },
  { name: 'Whoopsie', skill: 0.12, look: { coat: 'blue', eyes: 'starry', glasses: 'round', hair: 'tuft', hairColour: 'sun', top: 'tee', topColour: 'sun' } }
]
export const GIFTS = ['sponge', 'rapid', 'three']
export const kindOf = g => GIFTS[(g.n + g.count) % GIFTS.length]
const MARKER = KINDS.findIndex(k => k.name === 'Paint marker')
const round = v => Math.round(v * 100) / 100

// Which way to aim, so that it falls onto the spot.
export function lob(from, to, fast = FAST, g = PULL) {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], t = hypot(...d) / fast
  d[1] += g * t * t / 2
  const l = hypot(...d) || 1
  return d.map(v => v / l * fast)
}

export class Paintball extends Fight {
  constructor(walls, built) {
    super(walls, PAINT, { crew: CREW, long: LONG, coats: COATS }, built)
    this.name = 'Paintball'
    this.balls = []                                           // in the air
    this.marks = []; this.marked = 0                          // on the walls: a ring, the oldest go first
    this.drops = []                                           // on one's own glasses: [x, y, size, colour, when]
    this.marker = new Item(MARKER); this.marker.state = HELD; this.marker.on = true
    this.hand = new Hand([this.marker], walls); this.hand.held = this.marker; this.hand.clock = 9
    this.fire = false; this.flash = this.kick = 0
    this.kit(this.me)
  }
  kit(o) { Object.assign(o, { ammo: FULL, load: 0, next: 0, rapid: 0, three: 0 }) }
  enter(map, walker) { super.enter(map, walker); this.balls.length = 0; this.marks.length = 0; this.marked = 0 }
  leave(walker) { super.leave(walker); this.balls.length = this.marks.length = this.drops.length = 0; this.fire = false }
  ready(walker, i, of) {
    super.ready(walker, i, of)
    this.balls.length = 0; this.drops.length = 0; this.marks.length = 0; this.marked++
    this.marker.hue = parseInt(this.me.coat, 16)
  }
  go(t) { super.go(t); for (const o of this.fighters) this.kit(o) }
  place(o, at) { super.place(o, at); this.kit(o); if (o.mine) { this.drops.length = 0; this.fire = false } }
  arm(bot, n) {
    const item = new Item(MARKER); item.state = HELD; item.on = true; item.hue = parseInt(COATS[1 + n], 16)
    bot.hand.held = item
    // A dog aims ahead of whom it sees, and higher the further away that is.
    bot.aims = game => {
      const f = bot.sees && bot.foe?.body
      if (!f) return null
      const at = bot.skill > 0.45 && !(bot.foe.bot && bot.foe.id.charCodeAt(4) % 2) ? eyes(f) : chest(f), t = hypot(at[0] - bot.x, at[2] - bot.z) / FAST, by = f.go ? [f.go[0] * 60, f.go[1] * 60] : [0, 0], k = 0.4 + 0.6 * bot.skill
      return [at[0] + by[0] * t * k, at[1] + PULL * t * t / 2, at[2] + by[1] * t * k]
    }
  }
  reload(o = this.me) { if (o.ammo < FULL && !o.load && !o.down) { o.load = this.at(o) + RELOAD; if (o.mine) this.events.push(['reload', o.body.x, o.body.foot, o.body.z, 0]) } }
  // What the screen shows of it, see fighting.js.
  gear(t) {
    const { me } = this
    return { life: [HITS - me.hurt, HITS], shots: me.load ? 'Reload…' : `${me.ammo} / ${FULL}`, luck: [['Rapid', me.rapid - t], ['Triple', me.three - t]].filter(l => l[1] > 0) }
  }
  // What a dog's finger does.
  acts(o) {
    const { body: b } = o
    if (b.sees && this.t - b.since > 0.62 - 0.3 * b.skill && b.sharp < 0.07) {
      if (b.wait < this.t && !b.burst) b.burst = 2 + floor(random() * (3 + 4 * b.skill))
      if (b.burst && this.shoots(o)) { b.burst--; if (!b.burst) b.wait = this.t + (0.3 + random() * 0.8) * (1.5 - b.skill) }
    } else if (!b.sees && o.ammo < 12) this.reload(o)
  }
  // One ball, or three; false when it is not time for that yet.
  shoots(o) {
    const t = this.at(o), f = o.body
    if (o.down || t < o.next || o.load || f.tumble || f.vault) return false
    if (o.ammo <= 0) { this.reload(o); return false }
    o.ammo--; o.safe = 0; o.next = t + (o.rapid > t ? PACE / 2 : PACE)
    const s = sin(f.yaw), c = cos(f.yaw), p = sin(f.pitch), q = cos(f.pitch), eye = [f.x, f.eye, f.z], way = [s * q, p, -c * q]
    // From the muzzle to where the eye looks; from the eye itself when the muzzle is in a wall.
    let from = [eye[0] + way[0] * 0.42 + c * 0.13, eye[1] + way[1] * 0.42 - 0.1, eye[2] + way[2] * 0.42 + s * 0.13]
    if (hit(this.solids, eye, from)) from = eye
    let to = eye.map((v, i) => v + way[i] * 40)
    const wall = hit(this.solids, eye, to); let far = wall ? wall.t : 1
    for (const e of this.fighters) if (e !== o && e.body && !e.down) { const m = meets(eye, to, this.seen(e, o)); if (m && m.t < far) far = m.t }
    to = eye.map((v, i) => v + way[i] * 40 * max(0.04, far))
    const d = to.map((v, i) => v - from[i]), l = hypot(...d) || 1, v = d.map(k => k / l * FAST)
    // A little spread, so that nobody sits in a corner far away and never misses.
    for (const turn of o.three > t ? [-0.055, 0, 0.055] : [0]) {
      const a = turn + (this.luck(o) - 0.5) * 0.012, x = v[0] * cos(a) - v[2] * sin(a), z = v[0] * sin(a) + v[2] * cos(a), y = v[1] + (this.luck(o) - 0.5) * 0.3
      this.balls.push({ x: from[0], y: from[1], z: from[2], vx: x, vy: y, vz: z, by: o, t: 0, n: this.marked + this.balls.length })
      if (o.mine && this.together) this.said.push(['f', ...from.map(round), round(x), round(y), round(z)])
    }
    this.events.push([o.mine ? 'shot' : 'pop', ...from, o.coat])
    if (o.mine) this.kick = 1
    return true
  }
  update(t, walker, dt) {
    this.fades(t, dt)
    this.t = t
    for (const o of this.fighters) this.loads(o)
    if (this.stage && this.fire && this.phase !== 'count' && this.phase !== 'done') this.shoots(this.me)
    return super.update(t, walker, dt)
  }
  // What is on the screen only.
  fades(t, dt) { this.kick *= Math.exp(-dt * 14); this.flash = max(0, this.flash - dt * 5); this.drops = this.drops.filter(d => t - d[4] < 5) }
  loads(o) { if (o.load && this.at(o) >= o.load) { o.load = 0; o.ammo = FULL } }
  gives(o, g) {
    const kind = kindOf(g)
    if (kind === 'sponge') { if (!o.hurt) return false; o.hurt = 0; if (o.mine) this.drops.length = 0 } else o[kind] = this.at(o) + BOOST
    if (o.mine) this.events.push(['got', ...g.at, kind])
    return true
  }
  flies(dt) {
    for (const b of this.balls) {
      // At a referee it may be thrown between two of its steps.
      if (b.born > this.t) continue
      const from = [b.x, b.y, b.z]
      b.t += dt; b.vy -= PULL * dt
      const to = [b.x + b.vx * dt, b.y + b.vy * dt, b.z + b.vz * dt], wall = hit(this.solids, from, to)
      let who = null, first = wall ? wall.t : 1.001, head = false
      for (const o of this.fighters) {
        if (o === b.by || !o.body || o.down || o.body.tumble) continue
        const m = meets(from, to, this.seen(o, b.by))
        if (m && m.t < first) { first = m.t; who = o; head = m.head }
      }
      const at = from.map((v, i) => v + (to[i] - v) * min(1, first))
      ;[b.x, b.y, b.z] = at
      if (who) { b.over = true; this.strikes(b, who, head) } else if (wall) { b.over = true; this.mark(at, wall.n, wall.b, b) } else if (b.t > AGE) b.over = true
    }
    if (this.balls.some(b => b.over)) this.balls = this.balls.filter(b => !b.over)
  }
  mark(at, n, on, b) {
    // Not on what nobody sees: the invisible walls around the place.
    if (on.unseen) return
    // Smaller close to an edge, or it would hang in the air.
    const [x0, z0, x1, z1, , top] = on, [x, y, z] = at, edge = min(abs(n[0]) > 0.5 ? 9 : min(x - x0, x1 - x), abs(n[2]) > 0.5 ? 9 : min(z - z0, z1 - z), abs(n[1]) > 0.5 || on[6] || on[7] ? 9 : top - y)
    const m = { at, n, hue: b.by.coat, size: min(0.17 + (b.n * 7 % 10) * 0.013, max(0.07, edge * 1.3)), turn: b.n * 2.4, seed: b.n % 4 }
    if (this.marks.length < MARKS) this.marks.push(m); else this.marks[this.marked % MARKS] = m
    this.marked++
    this.events.push(['splat', ...at, b.by.coat])
  }
  strikes(b, o, head) {
    this.events.push(['splat', b.x, b.y, b.z, b.by.coat])
    if (this.phase === 'done' || o.safe > this.t) return
    if (o.mine) { if (!b.by.mine && b.by.bot) this.hurt(o, b.by, head, b) } else {
      // Only one's own hits count here: a friend says itself whom it hit.
      if (b.by.mine) { this.flash = head ? 1.4 : 1; this.events.push(['hit', b.x, b.y, b.z, head ? 1 : 0]); if (!o.bot) this.said.push(['h', o.id, head ? 1 : 0]) }
      if (o.bot) this.hurt(o, b.by, head, b)
    }
  }
  hurt(o, by, head, b) {
    if (o.down || o.safe > this.t || !this.running) return
    o.hurt += head ? 2 : 1; o.by = by; o.hitAt = this.t
    if (o.bot && !o.body.sees) o.body.alarm = by
    if (o.mine) {
      for (let i = 0; i < (head ? 4 : 2); i++) this.drops.push([random() * 1.5 - 0.75, random() * 1.3 - 0.6, 0.1 + random() * 0.13, by.coat, this.t, random()])
      this.events.push(['hurt', o.body.x, o.body.foot, o.body.z, by.coat])
    }
    if (o.hurt < HITS) return
    const [x, z] = b ? [b.vx, b.vz] : [o.body.x - by.body.x, o.body.z - by.body.z], l = hypot(x, z) || 1
    this.outs(o, by, [x / l * 2.6, 2.4, z / l * 2.6])
  }
  hears(o, a) {
    const [what, ...n] = a
    if (what === 'f') {
      const [x, y, z, vx, vy, vz] = n, [mx, my, mz] = this.map.at
      if (n.length !== 6 || !n.every(Number.isFinite) || abs(x - mx) > 80 || abs(z - mz) > 80 || abs(y - my) > 40 || hypot(vx, vy, vz) > FAST * 1.2 || this.balls.length > 200) return
      this.balls.push({ x, y, z, vx, vy, vz, by: o, t: 0, n: this.marked + this.balls.length })
      this.events.push(['pop', x, y, z, o.coat])
    } else if (what === 'h') { if (n[0] === this.id()) this.hurt(this.me, o, !!n[1], null) } else super.hears(o, a)
  }
}
export { PAINT as MAPS }
