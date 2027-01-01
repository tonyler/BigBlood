import { Vector3 } from '../../vendor/three.core.js'
import { LOOSE } from './items.js'
import { CORD, Lent, brink } from './pair.js'
import { LONGEST } from './rope.js'
import { long } from './bend.js'
import { real } from './steps.js'

// Ropes that dogs hold, when there is a referee (server/ropes.js). The player's own throw flies at once on its own
// screen. The page only says how it was thrown, that it was let down, that it is loose or back in the paws; what it
// caught the referee works out with the same code and tells all. A climb is ordinary walking: the tick in which a paw
// takes hold is marked, and both sides then ask `grip` which rope that was.
const { abs, hypot, max, min, sin, cos } = Math
// A friend may take the loose end between its teeth. Then both are at the ends of one rope: neither gets farther than it
// is long, and whoever holds it can pull the other one along.
export const TIE = { near: 1.6, high: 1.4, slips: 1.3 }   // metres from the nose to the end, and how much too far tears it away
// Where a dog has it between its teeth.
export const mouth = w => new Vector3(w.x + sin(w.yaw) * 0.34, w.foot + 0.6, w.z - cos(w.yaw) * 0.34)
export const bites = (w, end) => hypot(end.x - w.x, end.z - w.z) < TIE.near && abs(end.y - w.foot - 0.5) < TIE.high && !w.ride && !w.climb && !w.tumble && !w.dive && !w.swimming && !w.slip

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
    Object.assign(this, { walker, hand, send, me, friend, list: new Map(), count: 0, told: null, ties: new Map(), near: null })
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
  hears({ by, c, hook, hang, until, to }) {
    if (to !== undefined) { if (to) this.ties.set(by, { c, to }); else if (this.ties.get(by)?.c === c) this.ties.delete(by); return }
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
  // ---- The other end -----
  // Whose rope the player has between its teeth: { by, c }, or null.
  get bitten() { for (const [by, { c, to }] of this.ties) if (to === this.me()) return { by, c }; return null }
  // The player's own rope, while a friend has the other end.
  get mine() { const line = this.hand.held?.line, tie = this.ties.get(this.me()); return line?.out && tie && this.told?.line === line && this.told.c === tie.c ? line : null }
  // Once a frame, before anybody moves: the ends that friends have follow their mouths, and which loose end lies near.
  ends(friends) {
    const { walker: w, mine, bitten } = this, own = this.hand.held?.line
    const at = id => { const o = id === this.me() ? w : this.friend(id); return o && (o === w || o.here) ? mouth(o) : null }
    if (own) { const to = mine && this.ties.get(this.me()).to; own.to = to && at(to) ? () => at(to) ?? own.end.at : null }
    this.near = null
    let best = 9
    for (const f of friends) {
      const { line } = f, tie = this.ties.get(f.id)
      if (!f.here || line?.kind !== CORD.out) continue
      const end = tie && at(tie.to)
      if (end) line.end.at.copy(end)
      else if (!bitten && !own?.out && !f.ride && bites(w, line.end.at)) { const d = line.end.at.distanceTo(mouth(w)); if (d < best) { best = d; this.near = f } }
    }
    if (bitten || mine) w.held = true
  }
  takes() { const f = this.near; if (f) this.says({ does: 'take', by: f.id }); return !!f }
  frees() { const { bitten } = this; if (bitten) { this.says({ does: 'free', ...bitten }); this.ties.delete(bitten.by) } return !!bitten }
  // Where the player may still go at its end of a rope: [side, ahead] as it wants to, less what the rope does not give.
  leads(w, side, ahead) {
    const { bitten, mine } = this, f = bitten && this.friend(bitten.by), line = mine ?? (f?.here && f.line?.kind === CORD.out ? f.line : null)
    if (!line || w.ride || w.climb) return [side, ahead]
    const here = new Vector3(w.x, w.foot + 0.6, w.z), from = mine ? here : new Vector3(f.x, f.foot + 0.6, f.z), end = mine ? line.end.at : here
    const next = mine ? line.bends[0] ?? end : line.bends.at(-1) ?? from, far = long(from, line.bends, end), dx = next.x - w.x, dz = next.z - w.z, d = hypot(dx, dz)
    const drawn = bitten && f.doing.on && far > 1.7 ? 1 : far > LONGEST - 0.4 ? min(0.8, far - LONGEST + 0.4) : 0
    if (!drawn || d < 0.3) return [side, ahead]
    const s = sin(w.yaw), c = cos(w.yaw), ux = dx / d, uz = dz / d
    let x = c * side + s * ahead, z = s * side - c * ahead
    const along = x * ux + z * uz, more = max(along, drawn) - along
    x += ux * more; z += uz * more
    const most = max(1, hypot(x, z))
    return [(c * x + s * z) / most, (s * x - c * z) / most]
  }
  // Somebody left, or the line is gone: nobody holds that rope any more.
  gone(f, now) { const { climb } = this.walker; if (climb && climb.key === this.list.get(f.id)?.key) climb.until = now; this.list.delete(f.id); this.ties.delete(f.id); for (const [by, { to }] of this.ties) if (to === f.id) this.ties.delete(by) }
  // The referee knows no rope of this player yet.
  begins(ropes) {
    const { hand } = this
    if (hand.held?.line?.out) hand.rest(hand.held)
    this.told = null; this.list.clear(); this.ties.clear()
    for (const m of ropes) this.hears(m)
  }
}
