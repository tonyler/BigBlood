import { Vector3 } from '../../vendor/three.core.js'
import { LOOSE } from './items.js'
import { CORD, Lent, brink } from './pair.js'
import { real } from './steps.js'

// Ropes that dogs hold, when there is a referee (server/ropes.js). The player's own throw flies at once on its own
// screen. The page only says how it was thrown, that it was let down, that it is loose or back in the paws; what it
// caught the referee works out with the same code and tells all. A climb is ordinary walking: the tick in which a paw
// takes hold is marked, and both sides then ask `grip` which rope that was.
const { min, sin, cos } = Math

// Takes hold of a rope: its own when one is out, else the nearest a friend holds. `own` is { line, key } or null,
// `ropes` a list of { line, key, until }. False when there is none in reach.
export function grip(w, own, ropes, now) {
  if (w.ride || w.tumble || w.dive || w.slip) return false
  let best = 9, rope = null
  if (own) {
    rope = own.line.hang ? null : own.line.climbable(w)
    if (rope) rope.key = own.key
  } else for (const r of ropes) {
    const some = !(r.until && r.until <= now) && r.line.offers(w), d = some && Math.hypot(some.rope.x - w.x, some.rope.z - w.z)
    if (some && d < best) { best = d; rope = Object.assign(some, { key: r.key }, r.until && { until: r.until }) }
  }
  if (!rope) return false
  if (!own) w.foot = min(w.foot, rope.ceiling - 0.3)
  w.climb = rope; w.go[0] = w.go[1] = w.rise = 0
  return true
}
// Where both paws hold a rope that is out, see Hand in items.js.
export function paws(w) {
  const s = sin(w.yaw), c = cos(w.yaw), sp = sin(w.pitch), cp = cos(w.pitch)
  return eyes(w).add(new Vector3(c * 0.045 + s * sp * 0.15 + s * cp * 0.64, -0.15 * cp + sp * 0.64, s * 0.045 - c * sp * 0.15 - c * cp * 0.64))
}
export const eyes = w => new Vector3(w.x, w.foot + 0.82 - 0.27 * Math.max(w.low * (1 - w.swim), w.slide) - w.jerk, w.z)
// What the referee found, put on a line.
export function catches(line, { hook, hang }) {
  line.out = true; line.wave = 0; line.hook = hook ? { ...hook, t: 1, from: line.end.at.clone() } : null; line.hang = hang ? { ...hang } : null
  line.kind = hook ? CORD.hooked : hang ? CORD.down : CORD.out
  return line
}

// The page's side.
export class Ropes {
  constructor(walker, hand, send, me, friend) {
    Object.assign(this, { walker, hand, send, me, friend, list: new Map(), count: 0, told: null })
    // An edge is looked for from where the dog really is, as the referee does.
    hand.brink = w => {
      const { x, foot, z } = w;
      [w.x, w.foot, w.z] = real(w)
      const edge = brink(w)
      Object.assign(w, { x, foot, z })
      return edge
    }
  }
  // At the end of a frame, after the ticks: what became of the player's own rope.
  tells() {
    const { hand, told } = this, { held } = hand, line = held?.line?.out ? held.line : null
    if (told && line === told.line && line.casts === told.casts) {
      if (told.over || line.hang) return
      if (line.hook) told.caught = true
      else if (told.caught || line.hauled > 0) { told.over = true; this.says({ does: 'loose', c: told.c }) }
      return
    }
    if (told && !line) this.says({ does: 'coil', c: told.c })
    this.told = null
    if (!line) return
    const { casts, sent, hang } = line, c = ++this.count, i = held.index
    this.told = { line, casts, c, caught: false, over: false }
    this.says(hang ? { does: 'lower', i, c, yaw: this.walker.yaw } : { does: 'cast', i, c, ...sent })
  }
  says(m) { this.send(JSON.stringify({ t: 'rope', ...m })) }
  // From the referee: what a rope caught or where it hangs, or until when it does.
  hears({ by, c, hook, hang, until }) {
    const key = by + ':' + c, { climb } = this.walker
    if (until && climb?.key === key) climb.until = until
    if (by === this.me()) { this.own(c, hook, hang, until); return }
    if (!until) this.list.set(by, { line: Object.assign(catches(new Lent(), { hook, hang }), { key }), key })
    else if (this.list.get(by)?.key === key) this.list.delete(by)
    // Who holds it may only be told of a moment later.
    const f = this.friend(by)
    if (f) f.rope = this.list.get(by)?.line ?? null
  }
  // It nearly always says what this page saw already.
  own(c, hook, hang, until) {
    const { told, hand } = this, line = told?.line
    if (!line?.out || told.c !== c || line.casts !== told.casts) return
    if (until) { this.told = null; hand.rest(hand.held); return }
    if (hang) { if (line.hang) Object.assign(line.hang, hang); return }
    if (told.over || line.hauled) return
    const was = line.hook
    if (hook && !(was && Math.hypot(was.x - hook.x, was.y - hook.y, was.z - hook.z) < 0.01)) line.hook = { ...hook, t: was?.t ?? 0, from: line.end.at.clone() }
    else if (!hook && was) { line.loosen(hand.held.at); line.end.state = LOOSE; line.hauled = 0.01; told.over = true }
  }
  // Before the walker's own ticks: the rope it climbs is drawn from the paws of whoever holds it.
  grips(w, now) {
    const line = this.hand.held?.line, own = line?.out ? { line, key: this.me() + ':' + (this.told?.line === line ? this.told.c : 0) } : null
    if (grip(w, own, this.list.values(), now) && !own) w.climb.by = this.friend(w.climb.key.split(':')[0])
  }
  // Somebody left, or the line is gone: nobody holds that rope any more.
  gone(f, now) { const { climb } = this.walker; if (climb && climb.key === this.list.get(f.id)?.key) climb.until = now; this.list.delete(f.id) }
  // The referee knows no rope of this player yet.
  begins(ropes) {
    const { hand } = this
    if (hand.held?.line?.out) hand.rest(hand.held)
    this.told = null; this.list.clear()
    for (const m of ropes) this.hears(m)
  }
}
