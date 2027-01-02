import { plot } from './game/land.js'
import { beds, fits, stands } from './game/works.js'

// What a player has planned in the studio (studio.js) and not paid for yet. It is kept on this device, and for whoever planned
// it, it also stands on the land outside of the studio, in a yellow frame: one walks through it, and nobody else sees it.
const DRAFTS = 'sunvale-drafts', LOOKS = 1, MORE = 60, FRAME = 120, CLOSE = 8          // seconds; metres
let turn = 0                // goes up whenever something else is kept
export const drafts = {
  read() { try { return JSON.parse(localStorage.getItem(DRAFTS)) ?? {} } catch { return {} } },
  write(all) { turn++; try { localStorage.setItem(DRAFTS, JSON.stringify(all)) } catch { /* private windows may refuse */ } }
}
// Is it this player's to build on? And is there anything for them to do: somebody else may have let them change a building there.
export const holds = s => s.mine ? s.guest === undefined : !!s.here
export const may = s => holds(s) || !!s.lent
export class Plans {
  // `tells(text)`: says it to whoever comes close, once.
  constructor({ land, neighbours, works, tells }) {
    Object.assign(this, { land, neighbours, works, tells })
    this.up = new Map(); this.said = new Set(); this.all = {}; this.turn = -1; this.next = 0; this.busy = false; this.framed = ''
  }
  // `studio`: whether it is open. Then it shows by itself what is planned.
  update(eye, now, studio) {
    this.shut = studio
    if (studio) { if (this.up.size) for (const id of [...this.up.keys()]) this.drops(id); this.framed = ''; this.next = 0; return }
    if (this.busy || now < this.next || !this.works() || !this.land.book) return
    this.next = now + LOOKS
    if (this.turn !== turn) { this.turn = turn; this.all = drafts.read() }
    let best = null, gap = FRAME
    for (const id of new Set([...Object.keys(this.all), ...this.up.keys()])) {
      const p = plot(id), d = this.all[id], far = p ? this.neighbours.gap(p, eye.x, eye.z) : Infinity, here = this.up.get(id)
      if (!d?.list?.length || far > this.neighbours.near + (here ? MORE : 0) || !may(this.land.state(p))) { if (here) this.drops(id); continue }
      if (!here || here.of !== this.neighbours.of[id] || here.draft !== d) { this.puts(p, d); return }
      if (far < gap) { best = [p, d]; gap = far }
    }
    this.frames(best)
    if (best && gap < CLOSE && !this.said.has(best[0].id)) {
      this.said.add(best[0].id)
      this.tells(`${best[1].title ? `“${best[1].title}”` : 'This'} is only a plan so far, and nobody else sees it. Open the studio at ${best[0].name} to put it up.`)
    }
  }
  async puts(p, d) {
    const { neighbours } = this, { id } = p, of = neighbours.of[id]
    this.busy = true
    try {
      const standing = of ? (await neighbours.asks(id)).standing : []
      if (this.shut) return
      neighbours.plans(id, [...standing.filter(w => w.work !== d.work), { work: 'plan', at: d.at, turn: d.turn, y: beds(p, d)[0], size: d.size, list: d.list }], false)
      this.up.set(id, { of, draft: d }); this.next = 0
    } catch { this.next = performance.now() / 1000 + 4 } finally { this.busy = false }
  }
  drops(id) { this.up.delete(id); this.neighbours.plans(id, null) }
  frames(best) {
    const word = best ? best[0].id + this.turn : ''
    if (word === this.framed) return
    this.framed = word
    if (!best) { this.works().frame(null); return }
    const [p, d] = best, { x, z, quarter } = stands(p, d)
    this.works().frame({ x, z, quarter, y: beds(p, d)[0], size: d.size, good: fits(p, d), whole: false })
  }
}
