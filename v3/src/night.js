import { SORTS, mapOf } from './game/nights.js'

// A Cup Night from this player's side: what is played, who is ahead, and what comes next. The referee (server/night.js)
// counts the points and calls everybody in and out; a page only says that it wants to be in it, and its host what shall happen.
const OVER = { phase: '', title: '', by: null, host: '', games: [], points: 'all', double: false, soon: 0, n: 0, held: false, count: 0, top: [], me: null, all: [], left: 0, in: false, up: false, due: null }
const WAIT = 1500
const STEPS = { open: 'start the night', call: 'go in now', end: '' }

export class Night {
  constructor(company) { Object.assign(this, { company, now: OVER, due: 0, events: [], wished: '', again: 0 }) }
  begins() { this.now = OVER; this.events.length = 0; this.wished = '' }
  hears({ due = null, ...m }) {
    const was = this.now, now = this.now = { ...OVER, ...m }, t = Date.now()
    this.due = due === null ? 0 : t + due * 1000; this.wished = ''
    if (now.phase !== was.phase || now.n !== was.n) this.events.push([now.phase, now, was])
    else if (!was.me && now.me) this.events.push(['joined', now, was])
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
  // The same key takes one in, and its host on.
  get calls() { return this.invites && this.now.by !== this.id || this.leads && !this.company.hall.panel && !!this.step }
  get step() {
    const { phase, count } = this.now
    if (!this.leads) return ''
    if (phase === 'open' && count < 2) return ''
    return phase === 'table' ? this.last ? 'call the winners' : 'start the next game' : STEPS[phase] ?? ''
  }
  get does() { return this.invites ? 'join the cup night' : this.step }
  get word() { return this.invites ? 'Join' : 'Next' }
  key() { if (this.invites) this.wants('join'); else if (this.step) this.goes() }
  goes() { this.wants('next', { n: this.now.n }) }
  line() {
    if (!this.in) return ''
    const { phase } = this.now, next = this.next
    if (phase === 'call') return `${this.game.name} in ${Math.ceil(this.left)}`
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
