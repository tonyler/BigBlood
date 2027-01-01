import { KINDS } from '../src/game/kinds.js'
import { CAST, ROD, Waters, enters, reaches, waters } from '../src/game/fishing.js'
import { nearest } from '../src/world/lands.js'

// Gone Fishing: all the lines in one valley. A page says where its float comes down and when it pulls; whether there is
// water, whether anything bites, what it is and how long, is known here alone.
const LATE = 0.6                       // seconds somebody far away may take longer to answer a bite
const DOES = { hook: (w, id, now) => w.hook(id, now, LATE), landed: (w, id, now) => w.landed(id, now), snap: (w, id) => w.in(id, 'snap'), away: (w, id) => w.in(id, 'away'), in: (w, id) => w.in(id) }

export class Fishing {
  constructor(judge) { this.judge = judge; this.waters = new Waters((id, m) => judge.tell(id, { t: 'fish', ...m }), m => judge.all({ t: 'fish', ...m })) }
  greets(p) { this.waters.greets(p.id) }
  leaves(p) { this.waters.in(p.id) }
  // May it fish where it stands? It needs a rod, its paws, and nothing else to do.
  may(p) { const { judge } = this; return !p.game && !p.ride && !p.w.tumble && !p.w.swimming && !p.w.climb && !judge.hide.of(p) && !judge.pie.of(p) && this.holds(p) }
  holds(p) { for (const o of this.judge.changed.values()) if (o.by === p.id && KINDS[o.kind]?.name === ROD && this.judge.has(o)) return true; return false }
  asks(p, m, now) {
    const { judge, waters: w } = this
    if (!judge.spares(p, 'fish', now)) return judge.strikes(p, 'too many words')
    if (m.do === 'cast') {
      const at = m.at
      if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isFinite)) return judge.strikes(p, 'nonsense')
      const here = this.may(p) && reaches(p.place, at, 1 + judge.ahead(p)) ? waters(at[0], at[2], p.place.foot) : null
      // Its page believes the line is out. Now it hears that it is not.
      if (!here || w.lines.has(p.id)) { w.in(p.id); judge.tell(p.id, { t: 'fish', k: 'in', id: p.id, why: '' }); judge.note(p, 'fish: no water'); return true }
      w.cast(p.id, [Math.round(at[0] * 100) / 100, Math.round(here.y * 100) / 100, Math.round(at[2] * 100) / 100], here.where, this.far(p, at), now)
      return true
    }
    if (typeof m.do !== 'string' || !Object.hasOwn(DOES, m.do)) return judge.strikes(p, 'nonsense')
    const got = DOES[m.do](w, p.id, now)
    if (got) enters(p.fish ??= {}, got)
    return true
  }
  far(p, [x, , z]) { const { place } = p; return Math.hypot(nearest(x, place.x) - place.x, nearest(z, place.z) - place.z) }
  step(now) {
    const { judge, waters: w } = this
    for (const [id, l] of w.lines) { const p = judge.players.get(id); if (!p || !this.may(p) || this.far(p, l.at) > CAST.walks + 3) w.in(id) }
    w.step(now, LATE)
  }
}
