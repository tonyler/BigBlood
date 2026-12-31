import { Plan } from '../world/kit.js'
import { plot } from './land.js'
import { raise, unfold } from './works.js'

// What stands on the plots of the valley at this moment, as far as one bumps into it or sits on it. The page and
// the referee each have one and fill it from the same lists of pieces, so the same walls stand in both.
export class Estate {
  constructor(blocks) { this.blocks = blocks; this.plots = new Map(); this.seats = new Map() }
  // `of`: the word of the land office for how the plot looks now (`built` in land.js).
  puts(id, of, { solids, seats }) {
    this.clears(id)
    for (const b of solids) this.blocks.add(b)
    for (const s of seats) this.seats.set(s.key, s)
    this.plots.set(id, { of, solids, seats })
  }
  clears(id) {
    const old = this.plots.get(id)
    if (!old) return
    for (const b of old.solids) this.blocks.drop(b)
    for (const s of old.seats) this.seats.delete(s.key)
    this.plots.delete(id)
  }
  // How the plot looks here, or nothing when it is bare.
  of(id) { return this.plots.get(id)?.of }
}
// A seat is called after its work and its number in there: with these names page and referee mean the same one.
export function names(seats, work, from = 0) { for (let i = from; i < seats.length; i++) seats[i].key = work + ':' + (i - from) }
// The walls and seats of everything on a plot. `works` as `standing` in land.js has them.
export async function plans(id, works) {
  const k = new Plan()
  for (const w of works) { const list = await unfold(w.data), from = k.seats.length; raise(k, plot(id), w, list); names(k.seats, w.work, from) }
  return k
}
