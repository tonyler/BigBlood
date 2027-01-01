import { KINDS } from '../src/game/kinds.js'
import { LOOSE, flight, strand } from '../src/game/items.js'
import { Lent, brink } from '../src/game/pair.js'
import { AT } from '../src/game/friends.js'
import { LONGEST } from '../src/game/rope.js'
import { TIE, bites, catches, eyes, grip, mouth, paws } from '../src/game/ropes.js'

// The ropes of one valley that dogs hold. A page says how it throws and that it lets go; where the end flies, what
// it catches and where an edge is found here, with the game's own code, so everybody climbs the same rope. Whoever
// holds it may let go at any time. What only a page that cheats would do (hold on from afar) ends here.
const { abs, hypot, min } = Math
export const ROPES = {
  reach: 1.2,                          // metres from the eye to where a throw begins; the paws reach 0.72
  hard: 9.5,                           // metres a second; the hardest throw has 9.2
  long: 7.8, edge: 2.6, high: 1.4,     // a little more than in rope.js, for the holder's page says it first
  after: 0.25,                         // seconds a climber still holds on, so that it falls at the same tick on its page
  flies: 600,                          // ticks; then it is out for good
  often: 3, most: 6                    // throws a second, and how many at once
}
const nums = (l, n, most) => Array.isArray(l) && l.length === n && l.every(v => Number.isFinite(v) && abs(v) <= most)

export class Cords {
  constructor(judge) { this.judge = judge; this.list = new Map() }
  // Words from the holder, in the order of its steps. They never put anybody right: a rope that cannot be is just none.
  asks(p, m, now) {
    const { judge } = this, { does, c, i } = m, r = p.cord
    if (does === 'take' || does === 'free') {
      const o = typeof m.by === 'string' && judge.players.get(m.by)
      if (does === 'free') { if (o?.cord?.to === p.id && o.cord.c === c) this.unties(o.cord); return true }
      p.throws = min(ROPES.most, (p.throws ?? ROPES.most) + (now - (p.threw ?? now)) * ROPES.often); p.threw = now
      if (p.throws < 1) { judge.note(p, 'rope too often'); return true }
      p.throws--
      if (o && o !== p && this.loose(o) && !p.cord && !this.busy(p) && !this.tied(p) && this.reaches(p, o)) { o.cord.to = p.id; o.cord.loose = true; judge.all(this.tie(o.cord)) }
      return true
    }
    if (does === 'coil' || does === 'loose') {
      if (!r || r.c !== c) return true
      this.ends(r, now); r.loose = true; if (does === 'coil') { this.unties(r); p.cord = null }
      return true
    }
    if (does !== 'cast' && does !== 'lower' || !Number.isInteger(c) || c < 1 || c > 1e9 || does === 'cast' && !(nums(m.at, 3, 2100) && nums(m.v, 3, 60)) || does === 'lower' && !nums([m.yaw], 1, 1e5)) return judge.strikes(p, 'nonsense')
    p.throws = min(ROPES.most, (p.throws ?? ROPES.most) + (now - (p.threw ?? now)) * ROPES.often); p.threw = now
    if (p.cord) this.drops(p, now)
    const o = judge.item(i), { w } = p, busy = p.game || w.tumble || w.dive || does === 'lower' && this.idle(p)
    let no = p.throws < 1 ? 'too often' : !o || !KINDS[o.kind].line || judge.has(o) !== p.id ? 'not its own' : busy ? 'busy' : '', hang = null
    if (!no && does === 'cast') {
      const eye = eyes(this.stands(p))
      if (hypot(m.at[0] - eye.x, m.at[1] - eye.y, m.at[2] - eye.z) > ROPES.reach + this.rolls(p)) no = 'from elsewhere'
      if (hypot(...m.v) > ROPES.hard) no = 'too hard'
    } else if (!no && !(hang = this.edge(p, m.yaw))) no = 'no edge'
    p.throws = Math.max(0, p.throws - 1)
    if (no) { judge.note(p, 'rope ' + no); judge.tell(p.id, { t: 'rope', by: p.id, c, until: now }); return true }
    const line = new Lent(); line.end = strand(o.kind)
    const mine = p.cord = { by: p.id, c, key: p.id + ':' + c, i, line, known: false, loose: false, until: 0, flown: 0 }
    if (hang) { line.end.at.set(hang.x, hang.floor, hang.z); this.found(mine, { hang }); return true }
    line.cast(line.end.at.clone().fromArray(m.at), line.end.speed.clone().fromArray(m.v), LOOSE)
    return true
  }
  // ---- The other end, between a friend's teeth -----
  tie({ by, c, to }) { return { t: 'rope', by, c, to: to ?? null } }
  unties(r) { if (!r.to) return; r.to = null; this.judge.all(this.tie(r)) }
  busy(p) { return !!(p.game || p.w.tumble || p.w.dive || this.idle(p)) }
  loose(o) { const r = o.cord; return !!r && !r.known && !r.to && !this.busy(o) }
  // At one end of a rope, whichever it is.
  tied(p) { if (p.cord?.to) return true; for (const o of this.judge.players.values()) if (o.cord?.to === p.id) return true; return false }
  // Its holder shows where the end lies, which cannot be farther than the rope is long.
  reaches(p, o) {
    const a = o.picture, at = a && { x: o.place.x + a[AT.endX], y: o.place.foot + a[AT.endY], z: o.place.z + a[AT.endZ] }
    return !!at && a[AT.cord] === 1 && hypot(at.x - p.w.x, at.y - p.w.foot - 0.5, at.z - p.w.z) < TIE.near + 1.2 && hypot(o.w.x - p.w.x, o.w.foot - p.w.foot, o.w.z - p.w.z) < LONGEST + TIE.slips
  }
  // Too far apart it slips from the teeth; and whoever rides, plays or is thrown about lets go.
  ties() {
    for (const o of this.judge.players.values()) {
      const r = o.cord, p = r?.to && this.judge.players.get(r.to)
      if (r?.to && (!p || p.cord || this.busy(p) || this.busy(o) || mouth(p.w).distanceTo(paws(o.w)) > LONGEST + TIE.slips)) this.unties(r)
    }
  }
  edge(p, yaw) {
    const { w } = p, was = w.yaw
    this.judge.around(p); w.yaw = yaw
    const h = brink(w)
    w.yaw = was
    return h
  }
  // Now it can be climbed, and all hear where it is; the holder, too, in case it saw something else.
  found(r, what) {
    catches(r.line, what); r.known = true; this.list.set(r.by, r)
    this.judge.all(this.about(r))
  }
  about({ by, c, line: { hook, hang } }) { if (hang) return { t: 'rope', by, c, hang }; const { x, z, y, tree, wide, foot, dx, dz } = hook; return { t: 'rope', by, c, hook: { x, z, y, tree, wide, foot, dx, dz } } }
  all() { return [...this.list.values()].filter(r => !r.until).map(r => this.about(r)).concat([...this.judge.players.values()].filter(p => p.cord?.to).map(p => this.tie(p.cord))) }
  // Whoever sits or is thrown about makes no ticks of its own; it is where it was seen last.
  idle(p) { return !!(p.seat || p.ride) }
  stands(p) { const { w, place } = p; return this.idle(p) ? { x: place.x, foot: place.foot, z: place.z, yaw: w.yaw, pitch: w.pitch, low: 0, swim: 0, slide: 0, jerk: 0 } : w }
  // How far the paws of somebody in a ride may be from there: its size, and where it got to meanwhile.
  rolls({ ride }) { return ride ? ride.r.long + 1 + hypot(ride.r.vx, ride.r.vz) * 0.3 : 0 }
  // One tick of its holder: the end flies on.
  flies(p) {
    const r = p.cord
    if (r.known || r.loose) return
    const { line } = r, w = this.stands(p), { walls } = p.w
    flight(line, walls, w.foot)
    if (line.hook) { this.found(r, { hook: line.hook }); return }
    const from = paws(w)
    line.tick(from, null, walls, from.clone().setX(w.x).setZ(w.z))
    if (line.end.state !== LOOSE || r.flown++ > ROPES.flies) { r.loose = true; this.judge.tell(p.id, { t: 'rope', by: r.by, c: r.c }) }
  }
  // From now on nobody takes hold of it, and in a moment whoever hangs on it falls.
  ends(r, now) {
    if (!r.known || r.until) return
    r.until = now + ROPES.after
    for (const { w } of this.judge.players.values()) if (w.climb?.key === r.key) w.climb.until = r.until
    this.judge.all({ t: 'rope', by: r.by, c: r.c, until: r.until })
  }
  drops(p, now) { this.unties(p.cord); this.ends(p.cord, now); p.cord = null }
  // Twenty times a second: does the holder still hold it?
  step(now, dt) {
    for (const p of this.judge.players.values()) if (p.cord && !p.cord.known && this.idle(p)) for (let k = Math.round(dt * 60); k-- > 0;) this.flies(p)
    for (const p of this.judge.players.values()) if (p.cord && !this.holds(p, p.cord)) {
      const { by, c, known } = p.cord
      this.drops(p, now)
      if (!known) this.judge.tell(by, { t: 'rope', by, c, until: now })
    }
    this.ties()
    for (const [id, r] of this.list) if (r.until && now > r.until + 2) this.list.delete(id)
  }
  holds(p, r) {
    const { w } = p, { hang, hook } = r.line
    if (p.game || this.judge.has(this.judge.item(r.i)) !== p.id) return false
    if (!r.known || r.loose) return true
    if (hang) { if (w.tumble || w.dive || w.climb || this.idle(p)) return false; const at = paws(w); return hypot(at.x - hang.x, at.z - hang.z) < ROPES.edge && abs(at.y - 0.4 - hang.top) < ROPES.high }
    if (w.climb?.key === r.key) return true
    const at = paws(this.stands(p))
    return hypot(at.x - hook.x, at.y - hook.y, at.z - hook.z) < ROPES.long + hook.wide + this.rolls(p)
  }
  // The tick in which a paw takes hold.
  grips(p, now) {
    const r = p.cord, own = r && { line: r.line, key: r.key }
    if (!grip(p.w, own, this.others(p), now)) this.judge.note(p, 'no rope')
  }
  *others(p) { for (const r of this.list.values()) if (r.by !== p.id) yield r }
  // In pictures a rope is where it is here, and nobody hangs on one that is not there.
  shows(p, a) {
    const r = p.cord, x = a[AT.x], foot = a[AT.foot], z = a[AT.z]
    if (!p.w.climb && !p.queue.length && (a[AT.climb] === 1 || a[AT.climb] === 2)) a[AT.climb] = 0
    if (!a[AT.cord]) return
    if (!r) { a[AT.cord] = 0; return }
    const ends = (kind, ex, ey, ez, off) => { a[AT.cord] = kind; if (hypot(x + a[AT.endX] - ex, foot + a[AT.endY] - ey, z + a[AT.endZ] - ez) > off) { a[AT.endX] = ex - x; a[AT.endY] = ey - foot; a[AT.endZ] = ez - z } }
    const { hang, hook } = r.line
    if (!r.known || r.loose) { a[AT.cord] = 1; if (hypot(a[AT.endX], a[AT.endY], a[AT.endZ]) > 9) a[AT.endX] = a[AT.endY] = a[AT.endZ] = 0 }
    else if (hang) ends(3, hang.x, hang.floor, hang.z, 0.05)
    else { const at = r.line.anchor(); ends(2, at.x, at.y, at.z, hook.wide * 2 + 0.3) }
  }
}
