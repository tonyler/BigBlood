import { KINDS } from './game/kinds.js'
import { blocked } from './game/items.js'
import { FISH } from './game/fishes.js'
import { BITES, CAST, Fight, ROD, Waters, book, enters, long, waters } from './game/fishing.js'

// Gone Fishing from this player's side: drawing back and throwing, the line in the water, a bite and the pulling in,
// and the book of what was ever caught. The referee (server/fishing.js) says what bites; without one the page does.
const { cos, hypot, max, min, PI, sin } = Math
const KEY = 'sunvale.fish', ME = 'me'
const FLIES = 0.55, SHOWS = 5           // seconds a float is in the air, and a fish hangs on the line for all to see
const QUIET = 1.5                       // seconds to wait for an answer
const reads = () => { try { return book(JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { return {} } }

export class Fishing {
  constructor(company) { Object.assign(this, { company, events: [], lines: new Map(), caught: new Map(), best: null, time: 0, charge: -1, aside: 0, fight: null, asked: 0, winds: false, book: reads() }); this.begins() }
  // With a new line to the referee, or without one, nothing is in the water.
  begins() {
    this.lines.clear(); this.caught.clear(); this.best = this.fight = null; this.charge = -1; this.asked = 0
    this.own = new Waters((id, m) => this.hears(m), m => this.hears(m))
  }
  get alone() { const { boss, net } = this.company; return !boss || !net.up }
  get id() { return this.alone ? ME : this.company.net.id }
  get mine() { return this.lines.get(this.id) }
  get holds() { const { held } = this.company.hand; return !!held && KINDS[held.kind].name === ROD }
  // It stands still enough, and has nothing else to do.
  get may() { const { walker: w, arcade, sniff, pie } = this.company; return this.holds && !arcade?.away && !w.ride && !w.tumble && !w.dive && !w.slip && !w.swimming && !w.climb && !sniff.in && !pie.in }
  get busy() { return !!this.mine }
  get draws() { return this.charge >= 0 }
  get bites() { return this.mine?.k === 'bite' }

  // ---- What the keys do while the rod is in the paw ----
  // `press` is what was pressed this moment, `on` whether the key is down. What it takes, nobody else gets: a click
  // with the rod never throws the rod.
  takes(press, on, dt) {
    if (!this.may) { this.charge = -1; this.winds = false; if (this.holds && !this.company.arcade?.away) press.down = press.use = false; return }
    const pressed = press.down || press.use, { mine } = this
    press.down = press.up = press.use = false
    this.winds = !!mine && on
    if (mine) {
      if (press.interact) { press.interact = false; this.asks('in') } else if (pressed && mine.k !== 'fight') this.asks('hook')
    } else if (pressed && !this.draws) this.charge = 0
    else if (this.draws && on) this.charge = min(1, this.charge + dt / CAST.draws)
    else if (this.draws) { const c = this.charge; this.charge = -1; this.casts(c) }
    press.using = on || this.bites || !!this.fight && this.fight.pulls
  }
  // `aside`: a little to the side, where neither the head nor the rod is in the way of whoever looks.
  // Where the float comes down: as far as was drawn back, or a little nearer or further if only there is water.
  aims(charge) {
    const { walker: w } = this.company, { walls } = this.company.hand, s = sin(w.yaw + this.aside), c = -cos(w.yaw + this.aside), want = CAST.near + (CAST.far - CAST.near) * charge
    for (const more of [0, -0.5, 0.5, -1, 1, -1.5, 1.5, -2, 2, -2.5]) {
      const far = want + more, x = w.x + s * far, z = w.z + c * far
      if (far < 1.5 || far > CAST.far) continue
      const here = waters(x, z, w.foot)
      if (!here || here.y > w.foot + CAST.up || here.y < w.foot - CAST.down) continue
      // Nothing may be in the way of the line.
      let free = true
      for (let t = 0.12; free && t < 0.97; t += 0.05) free = !blocked({ x: w.x + s * far * t, y: w.foot + 0.7 + (here.y - w.foot - 0.7) * t + 3.2 * t * (1 - t), z: w.z + c * far * t }, 0.04, walls)
      if (free) return { at: [x, here.y, z], where: here.where, far }
    }
    return null
  }
  casts(charge) {
    const to = this.aims(charge)
    if (!to) { this.events.push(['dry']); return }
    this.caught.delete(this.id)
    this.lines.set(this.id, { at: to.at, k: 'wait', since: this.time })
    this.events.push(['cast', to.at, true])
    if (this.alone) this.own.cast(ME, to.at, to.where, to.far, this.now); else this.sends({ do: 'cast', at: to.at })
  }
  get now() { return Date.now() / 1000 }
  sends(m) { this.company.net.raw(JSON.stringify({ t: 'fish', ...m })) }
  // One wish at a time: the answer says how it went.
  asks(what) {
    if (this.time < this.asked) return
    this.asked = this.time + QUIET
    if (!this.alone) { this.sends({ do: what }); return }
    if (what === 'hook') this.own.hook(ME, this.now); else if (what === 'landed') this.own.landed(ME, this.now); else this.own.in(ME, what === 'in' ? '' : what)
  }

  // ---- What the water says ----
  hears(m) {
    const { id } = m, mine = id === this.id, line = this.lines.get(id)
    if (m.k === 'best') { this.best = m.best; return }
    if (m.k === 'out') { if (!line) { this.lines.set(id, { at: m.at, k: 'wait', since: this.time }); this.events.push(['cast', m.at, false]) } else line.at = m.at; return }
    if (m.k === 'nibble' && line) { line.shook = this.time; this.events.push(['nibble', line.at, mine]) }
    if (m.k === 'bite' && line) { line.k = 'bite'; line.since = this.time; this.events.push(['bite', line.at, mine]) }
    if (m.k === 'fight') {
      if (!line && !m.at) return
      const l = line ?? { at: m.at }
      Object.assign(l, { k: 'fight', since: this.time, s: m.s }); this.lines.set(id, l)
      if (mine) { this.fight = new Fight(m.s, m.far); this.asked = 0 }
      this.events.push(['fight', l.at, mine])
    }
    if (m.k === 'catch' || m.k === 'in') {
      this.lines.delete(id)
      if (mine) { this.fight = null; this.asked = 0 }
      if (m.k === 'in') { if (line) this.events.push(['in', line.at, mine, m.why]); return }
      if (!FISH[m.n]) return
      if (m.best) this.best = { n: m.n, cm: m.cm, id }
      this.caught.set(id, { n: m.n, cm: m.cm, since: this.time })
      const was = mine && this.book[m.n]
      if (mine) { enters(this.book, m); this.keeps() }
      this.events.push(['catch', line?.at, mine, { id, n: m.n, cm: m.cm, best: !!m.best, fresh: mine && !was, record: !!was && m.cm > was[1] }])
    }
  }
  gone(id) { this.lines.delete(id); this.caught.delete(id) }
  keeps() { try { localStorage.setItem(KEY, JSON.stringify(this.book)) } catch { /* then it lasts as long as the page */ } }
  // What the referee kept for this player's wallet: both books tell of the same fish, so the larger number holds.
  joins(raw) { for (const [n, [times, cm]] of Object.entries(book(raw))) { const was = this.book[n]; this.book[n] = [max(times, was?.[0] ?? 0), max(cm, was?.[1] ?? 0)] } this.keeps() }
  get known() { return Object.keys(this.book).length }

  // ---- Every frame ----
  update(dt) {
    this.time += dt
    const { mine, fight, company: { walker } } = this
    if (this.alone) this.own.step(this.now)
    for (const [id, c] of this.caught) if (this.time - c.since > SHOWS) this.caught.delete(id)
    if (!mine) { this.fight = null; return }
    // No answer: then there is no line either.
    if (this.asked && this.time > this.asked + QUIET) { this.asked = 0; this.lines.delete(this.id); this.fight = null; return }
    if (!this.may || hypot(mine.at[0] - walker.x, mine.at[2] - walker.z) > CAST.walks) { this.asks('in'); return }
    if (!fight) return
    const { pulls } = fight
    fight.update(dt, this.winds)
    if (fight.pulls !== pulls) this.events.push([fight.pulls ? 'pulls' : 'rests', mine.at, true])
    if (fight.done) this.asks(fight.done === 'here' ? 'landed' : fight.done)
  }
  // Where a float is now, for who draws it: [x, y, z], and how far it lies under water. `from`: the tip of the rod.
  floats(id, from) {
    const l = this.lines.get(id), [x, y, z] = l.at, t = (this.time - l.since) / FLIES, { time } = this
    if (l.k === 'wait' && t < 1) return [from.x + (x - from.x) * t, from.y + (y - from.y) * t + 3 * t * (1 - t), from.z + (z - from.z) * t]
    const wave = 0.012 * sin(time * 2.1 + x), shook = time - (l.shook ?? -9)
    if (l.k === 'wait') return [x, y + wave - (shook < 0.6 ? 0.05 * sin(shook / 0.6 * PI) : 0), z]
    if (l.k === 'bite') return [x + 0.03 * sin(time * 23), y - 0.1 + 0.03 * sin(time * 17), z]
    // While it is pulled in it comes nearer, and swerves to both sides.
    const f = id === this.id && this.fight, dx = x - from.x, dz = z - from.z, far = hypot(dx, dz) || 1, near = f ? min(far, f.far + 0.4) : far - min(far * 0.6, (time - l.since) * 0.4), side = (f && !f.pulls ? 0.15 : 0.5) * sin(time * (1.5 + (l.s ?? 0)))
    return [from.x + dx / far * near - dz / far * side, y - 0.06, from.z + dz / far * near + dx / far * side]
  }

  // ---- In words ----
  get word() { return this.fight ? 'Reel in' : this.busy ? 'Hook' : 'Cast' }
  get share() { return this.draws ? this.charge : this.fight?.tight ?? 0 }
  get shares() { return this.draws || !!this.fight }
  get tense() { return !!this.fight && this.fight.tight > 0.72 }
  line() { return this.bites ? 'Now!' : this.fight ? this.fight.pulls ? 'Let go!' : 'Reel in!' : '' }
  get does() { return this.fight ? [['use', 'hold to reel in, let go when it pulls']] : this.busy ? [['use', 'pull when the float goes under'], ['interact', 'take the line in']] : this.draws ? [['use', 'let go to cast']] : [['use', 'hold, let go to cast']] }
}
export { BITES, FISH, long }
