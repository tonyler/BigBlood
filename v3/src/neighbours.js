import { Estate } from './game/estate.js'
import { plot } from './game/land.js'
import { mason } from './world/mason.js'

// Keeps the page's plots as the referee has them: whenever a plot in the neighbourhood looks different there, its
// pieces are fetched, laid and put up, one plot after the other, the nearest first. Nothing has to be loaded anew.
const PAUSE = 180           // milliseconds between two pictures of a plan
const LOOKS = 0.5           // seconds between two looks
const NEAR = 1300, MIST = 260           // metres to a plot that is put up; on phones as far as the mist lets one see, and a bit
export class Neighbours {
  // `asks(plot)`: gets what stands there from the referee. `works` draws it, once there is a picture.
  constructor({ blocks, spots, asks, works, haze = 0 }) {
    this.estate = new Estate(blocks); spots.more = this.estate.seats
    this.asks = asks; this.works = works; this.near = haze ? haze + MIST : NEAR
    this.of = {}; this.busy = false; this.next = 0; this.drafts = new Map(); this.stale = new Set(); this.told = () => {}
  }
  // Which work stands where in which state, as the referee says it.
  hears(of) { this.of = of; this.next = 0 }
  gap({ at: [a, b, c, d] }, x, z) { return Math.hypot(Math.max(a - x, x - c, 0), Math.max(b - z, z - d, 0)) }
  update(eye, now) {
    if (this.busy || now < this.next) return
    this.next = now + LOOKS
    let best = null, gap = this.near
    for (const id of new Set([...Object.keys(this.of), ...this.estate.plots.keys()])) {
      const p = plot(id), far = p ? this.gap(p, eye.x, eye.z) : Infinity, here = this.estate.of(id), as = this.stale.has(id) ? '' : here
      // What is far away or bare goes at once.
      if (here && (!this.of[id] || far > this.near + 60) && !this.drafts.has(id)) { this.clears(id); continue }
      if (this.of[id] && this.of[id] !== as && far < gap) { best = id; gap = far }
    }
    if (best) this.fetches(best)
  }
  clears(id) { this.estate.clears(id); if (!this.drafts.has(id)) this.works()?.clears(id); this.told(id) }
  async fetches(id) {
    const { of: { [id]: of } } = this
    this.busy = true
    try {
      const { standing } = await this.asks(id), made = await mason(id, standing)
      this.estate.puts(id, standing.map(w => w.work + '.' + w.v).join(' ') || of, made); this.stale.delete(id)
      if (!this.drafts.has(id)) this.draws(id, made)
      this.told(id)
    } catch { this.next = performance.now() / 1000 + 4 } finally { this.busy = false }
  }
  draws(id, made, brief) { if (made.lists.position.length) this.works()?.puts(id, plot(id).at, made, brief); else this.works()?.clears(id) }
  // For whoever plans something a plot looks as it would then, piece by piece, while the walls stay as they are for all.
  // `works` as `standing` in land.js has them, the new one with its pieces in `list`; null: as it is again.
  // `brief`: it soon looks different again.
  async plans(id, works, brief = true) {
    if (!works) { if (this.drafts.delete(id)) { this.stale.add(id); this.next = 0; if (!this.of[id]) this.works()?.clears(id) } return }
    const had = this.drafts.get(id)
    if (had) { Object.assign(had, { works, brief }); return }
    const it = { works, brief }; this.drafts.set(id, it)
    for (let last = null; this.drafts.get(id) === it;) {
      const now = it.works
      if (now !== last) try { last = now; const made = await mason(id, now); if (this.drafts.get(id) === it) this.draws(id, made, it.brief) } catch { /* the next one may do */ }
      await new Promise(r => setTimeout(r, PAUSE))
    }
  }
}
