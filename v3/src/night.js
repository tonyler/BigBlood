import { SORTS, mapOf } from './game/nights.js'

// A Cup Night from this player's side: what is played, who is ahead, and what comes next. The referee (server/night.js)
// counts the points and calls everybody in and out; a page only says that it wants to be in it, and its host what shall happen.
const OVER = { phase: '', title: '', by: null, host: '', games: [], points: 'all', double: false, soon: 0, n: 0, held: false, count: 0, top: [], me: null, all: [], left: 0, in: false, up: false, due: null }
const TICKET = 'sunvale-ticket'            // the mark of a browser that has played for prizes
const WAIT = 1500, FRESH = 25000        // milliseconds until a wish may be said again, and for which a key everywhere says yes to an invitation

export class Night {
  constructor(company) { Object.assign(this, { company, now: OVER, due: 0, whole: 1, until: 0, events: [], wished: '', again: 0 }) }
  begins() {
    this.now = OVER; this.events.length = 0; this.wished = ''
    let ticket = null; try { ticket = localStorage.getItem(TICKET) } catch { /* then it has none */ }
    if (ticket || this.prizes) this.purses().then(() => this.prizes?.begins())
  }
  // The page's side of the prizes comes when there are some (prizes.js), or when somebody plans a night.
  purses() { return this.coming ??= import('./prizes.js').then(({ Prizes }) => { this.prizes = new Prizes(this) }).catch(() => { this.coming = null }) }
  hears({ due = null, ...m }) {
    const was = this.now, now = this.now = { ...OVER, ...m }, t = Date.now()
    const left = due === null ? 0 : due * 1000
    if (now.phase !== was.phase || now.n !== was.n || left > this.whole) this.whole = left || 1
    this.due = left && t + left; this.wished = ''
    if (!was.phase || now.phase === 'end') this.until = now.phase === 'open' ? t + FRESH : 0
    if (now.phase !== was.phase || now.n !== was.n) this.events.push([now.phase, now, was])
    else if (!was.me && now.me) this.events.push(['joined', now, was])
    if (now.up && !was.up) this.events.push(['up', now, was])
    if (now.by === this.id && was.by && was.by !== now.by) this.events.push(['leads', now, was])
    if (now.pot || this.prizes) this.purses().then(() => this.prizes?.sees())
  }
  get id() { return this.company.net.id }
  get open() { return this.company.boss && this.company.net.up }
  get on() { return !!this.now.phase && this.open }
  get in() { return this.on && !!this.now.me }
  get leads() { return this.on && this.now.by === this.id }
  // Seconds to what comes next, or null where nothing comes by itself.
  get left() { return this.due ? Math.max(0, (this.due - Date.now()) / 1000) : null }
  get game() { return this.named(this.now.n - 1) }
  get next() { return this.named(this.now.n) }
  named(i) { const [kind, key] = this.now.games[i] ?? [], map = mapOf(kind, key); return map ? { kind, map, sort: SORTS[kind], name: map.name } : null }
  get last() { return this.now.n >= this.now.games.length }
  // Everybody who is not in it yet may come along, until the last game is over.
  get invites() { return this.on && !this.now.me && this.now.phase !== 'end' }
  // The same key takes one in, and its host on. An invitation does not stay on the screen all evening: later one joins in the hall or from the menu.
  get calls() { return this.invites && (Date.now() < this.until || this.company.hall.inside) || this.leads && !this.company.hall.panel && !!this.step }
  get step() {
    const { phase, count } = this.now
    if (!this.leads) return ''
    return phase === 'open' && count > 1 ? this.prizes?.holds ? '' : this.prizes?.starts || 'start the night' : phase === 'table' ? this.last ? 'call the winners' : 'start the next game' : ''
  }
  get does() { return [['paw', this.invites ? 'join the Cup Night' : this.step]] }
  get word() { return this.invites ? 'Join' : this.now.phase === 'open' ? 'Start' : this.last ? 'Winners' : 'Next' }
  key() { if (this.invites) this.wants('join'); else if (this.step) this.goes() }
  goes() { if (!this.prizes?.holds) this.wants('next', { n: this.now.n }) }
  line() {
    if (!this.in) return ''
    const { phase } = this.now, next = this.next
    if (phase === 'call') return `${this.game.name} in ${Math.ceil(this.left)}`
    if (phase === 'play') return this.now.left === 1 ? '1 still plays' : `${this.now.left} still play`
    if (phase === 'table' && next) return this.now.held ? 'The host has stopped the clock' : `Next: ${next.name} in ${Math.ceil(this.left)}`
    return phase === 'open' && this.left > 0 ? `${this.now.title} in ${clock(this.left)}` : ''
  }
  name(id, name) { return id === this.id ? 'You' : name || 'Somebody' }
  says(m) { this.company.net.raw(JSON.stringify({ t: 'night', ...m })) }
  opens(plan) { if (this.open) this.says({ do: 'open', ...plan }) }
  plans(plan) { if (this.leads) this.says({ do: 'plan', n: this.now.n, ...plan }) }
  wants(deed, more = {}) {
    const wish = deed + (more.id ?? '') + this.now.n + this.now.phase, t = Date.now()
    if (!this.open || wish === this.wished && t < this.again) return
    this.wished = wish; this.again = t + WAIT; this.says({ do: deed, ...more })
  }
}
export const clock = s => { const t = Math.ceil(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }
