import { HIDE, NAMES, SHAPES, within } from './game/hideaway.js'
import { clamp } from './world/terrain.js'

// Hide & Sniff from this player's side: how the round stands, what stands around in the village that was not there
// before, and what this dog may do about it. The referee (server/hide.js) decides all of it and says no more than
// this dog could know; a hider among the things looks from here like every other thing.
const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math
const OVER = { phase: '', left: 0, round: 0, rounds: 0, all: [], me: null }
const AGAIN = 0.25                      // seconds between two wishes, for a key pressed twice
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const turn = (a, b) => atan2(sin(b - a), cos(b - a))

export class Sniff {
  constructor(company) { Object.assign(this, { company, now: OVER, things: new Map(), events: [], time: 0, until: 0, numb: 0, said: -1 }) }
  // With a new line to the referee nothing is known until it says so.
  begins() { this.now = OVER; this.things.clear(); this.numb = 0 }

  // ---- What the referee says ----
  hears(m) {
    const { now: { phase, round }, in: along } = this
    this.now = { ...OVER, ...m }; this.until = this.time + this.now.left
    if (this.now.phase !== phase || this.now.round !== round) { this.numb = 0; this.events.push(['phase', this.now.phase]) }
    if (!along && this.in) this.events.push(['joined'])
  }
  props({ at = [], gone = [], all }) {
    if (all) this.things.clear()
    for (const n of gone) this.things.delete(n)
    for (const [n, k, x, y, z, yaw] of at) {
      const t = this.things.get(n)
      if (!t) this.things.set(n, { n, kind: SHAPES[k], x, y, z, yaw, to: [x, y, z, yaw], pace: 0, step: 0, up: 0, tip: 0, since: this.time }); else { if (t.kind !== SHAPES[k]) { t.kind = SHAPES[k]; t.since = this.time } t.to = [x, y, z, yaw] }
    }
  }
  sniffed({ n, by, who, name, k, at }) {
    const t = this.things.get(n), [x, y, z] = at ?? (t ? [t.x, t.y, t.z] : [0, -99, 0]), mine = by === this.id
    if (mine && who === undefined) this.numb = this.time + HIDE.numb
    this.events.push([who === undefined ? 'wrong' : 'found', { x, y, z, mine, me: who === this.id, by: by ? this.name(by) : '', who: name || this.name(who), kind: NAMES[k] }])
  }
  sneezes({ n }) { const t = this.things.get(n); if (t) { t.shook = this.time; this.events.push(['sneeze', t]) } }

  // ---- What this dog is ----
  get id() { return this.company.net.id }
  get phase() { return this.now.phase }
  get row() { return this.now.all.find(([id]) => id === this.id) }
  get in() { return !!this.row }
  get left() { return max(0, this.until - this.time) }
  get plays() { return this.in && (this.phase === 'hide' || this.phase === 'seek') }
  get hides() { return this.plays && !!this.row[2] }
  get sniffs() { return this.phase === 'seek' && this.in && !this.row[2] }
  // It waits in the inn and may not look.
  get blind() { return this.phase === 'hide' && this.in && !this.row[2] }
  // What it is itself, once the referee has said where it stands.
  get own() { return this.hides && this.now.me ? this.things.get(this.now.me[0]) : null }
  get kind() { return this.hides && this.now.me ? SHAPES[this.now.me[1]] : '' }
  get named() { return NAMES[this.kind] ?? 'a thing' }
  get hidden() { return this.now.all.filter(([, , hides]) => hides).length }
  // Others look for someone to play with, and this dog could come at once.
  get invites() { const { walker, arcade, boss, net, pie } = this.company; return boss && net.up && this.phase === 'wait' && !this.in && !pie.in && !walker.ride && !arcade?.away && within(walker) }
  // There is something to say yes to.
  get calls() { return this.invites || this.phase === 'wait' && this.in }
  // Nobody is told where that friend is, so it must not stand around where it was seen last.
  veils(f) { return (this.phase === 'hide' || this.phase === 'seek') && this.now.all.some(([id, , hides]) => id === f.id && hides) }
  name(id) { return id === this.id ? 'You' : this.company.get(id)?.name || 'Somebody' }

  // What it could sniff at: in reach, and before its nose rather than behind it.
  near() {
    if (!this.sniffs || this.time < this.numb) return null
    const { walker: w } = this.company, s = sin(w.yaw), c = -cos(w.yaw)
    let best = HIDE.reach - 0.1, thing = null
    for (const t of this.things.values()) {
      const dx = t.x - w.x, dz = t.z - w.z, d = hypot(dx, t.y - w.foot, dz)
      if (d < best && abs(t.y - w.foot) < 1.2 && (d < 0.5 || dx * s + dz * c > 0.3 * d)) { best = d; thing = t }
    }
    return thing
  }

  // ---- What it wants ----
  wants(deed, n) {
    const { boss, net } = this.company
    if (!boss || !net.up || this.time - this.said < AGAIN && this.said >= 0) return false
    this.said = this.time
    net.raw(JSON.stringify({ t: 'hide', do: deed, n }))
    return true
  }
  // One key to come along, and to begin without waiting any longer.
  key() { if (this.invites) this.wants('join'); else if (this.phase === 'wait' && this.in) this.wants('go') }
  // The key that uses things, while one is a thing or looks for one. False: it means something else.
  uses() {
    if (this.hides) return this.wants('turn') || true
    const t = this.near()
    return !!t && (this.wants('sniff', t.n) || true)
  }
  // The innkeeper keeps the list.
  asks() { if (this.phase === 'wait' || !this.phase || !this.in) this.wants(this.in ? 'go' : 'join') }

  // In words: what the keys do, and how it stands.
  get does() {
    if (this.hides) return [['interact', this.phase === 'hide' ? 'turn into something else' : 'turn round']]
    if (this.near()) return [['interact', 'sniff']]
    if (this.invites) return [['paw', 'play Hide & Sniff']]
    return this.phase === 'wait' && this.in ? [['paw', 'start now']] : []
  }
  line() {
    const { phase, left, now, hidden, in: along } = this
    if (phase === 'wait') return along || this.invites ? `Hide & Sniff in ${Math.ceil(left)} · ${now.all.length === 1 ? '1 dog' : now.all.length + ' dogs'}` : ''
    if (!along) return ''
    if (phase === 'hide') return !this.hides ? '' : `Hide! ${clock(left)} · You are ${this.named}`
    if (phase === 'seek') return this.hides ? `${clock(left)} · You are ${this.named} · ${hidden} still hidden` : this.time < this.numb ? `${clock(left)} · Your nose tickles` : `${clock(left)} · ${hidden} still hidden`
    return now.round < now.rounds ? `Next round in ${Math.ceil(left)}` : 'The nose rests'
  }

  // Everybody by what they earned, the best eight and this dog: as rows for the list of a game.
  ranks() {
    const all = this.now.all.map(([id, name, , , points]) => ({ name: name || this.name(id), time: points, mine: id === this.id, done: false })).sort((a, b) => b.time - a.time), most = max(1, all[0]?.time)
    return all.filter((r, i) => i < 8 || r.mine).map(r => ({ ...r, far: r.time / most }))
  }

  // ---- Every frame ----
  update(dt) {
    this.time += dt
    const { friends, walker: w } = this.company, { own } = this, k = 1 - exp(-dt * 11)
    for (const f of friends) f.veiled = this.veils(f)
    for (const t of this.things.values()) {
      // This dog's own thing is exactly where it is; the others follow what is told of them ten times a second.
      const [x, y, z, yaw] = t === own ? [w.x, w.foot, w.z, t.to[3]] : t.to, was = [t.x, t.z], j = t === own ? 1 : k
      if (hypot(x - t.x, z - t.z) > 6) Object.assign(t, { x, y, z }); else { t.x += (x - t.x) * j; t.y += (y - t.y) * j; t.z += (z - t.z) * j }
      t.yaw += turn(t.yaw, yaw) * k
      // What walks without legs hops, and rocks from side to side.
      const pace = dt > 0 ? min(6, hypot(t.x - was[0], t.z - was[1]) / dt) : t.pace
      t.pace += (pace - t.pace) * min(1, dt * 8); t.step += dt * (6 + 1.6 * t.pace)
      const lively = clamp(t.pace / 1.6, 0, 1)
      t.up = abs(sin(t.step)) * 0.075 * lively; t.tip = sin(t.step) * 0.13 * lively
      // A sneeze shakes the whole chair.
      const shake = (this.time - (t.shook ?? -9)) / 0.4; if (shake < 1) { t.up += 0.06 * sin(shake * PI); t.tip += 0.16 * sin(shake * PI * 3) * (1 - shake) }
      // A new shape springs up out of the floor.
      const age = min(1, (this.time - t.since) / 0.3); t.size = age < 1 ? 0.35 + 0.65 * age + 0.18 * sin(age * PI) : 1
    }
  }
}
