// Quiz Night from this player's side: what is asked, which answer was chosen and how long there still is. The referee
// (server/quiz.js) knows what is right and tells it only when the time is up.
const OVER = { phase: '', n: 0, of: 0, by: null, a: [], mine: null, count: 0 }, WAIT = 1500

export class Quiz {
  constructor(hall) { Object.assign(this, { hall, now: OVER, until: 0, whole: 1, chosen: null, events: [], wished: '', again: 0 }) }
  // With a new line to the referee nothing is known until it says so.
  begins() { this.now = OVER; this.chosen = null; this.events.length = 0; this.wished = '' }
  hears({ left = 0, ...m }) {
    const was = this.now, now = this.now = { ...OVER, ...m }, t = Date.now(), fresh = now.phase !== was.phase || now.n !== was.n
    this.until = t + left * 1000; this.wished = ''
    if (fresh) { this.whole = Math.max(1, left); if (now.phase === 'ask') this.chosen = null }
    if (now.mine !== null) this.chosen = now.mine
    if (fresh && now.phase) this.events.push(now.phase === 'show' ? now.mine === null ? 'show' : now.mine === now.right ? 'right' : 'wrong' : now.phase)
  }
  // Only for who is in the hall.
  get on() { return !!this.now.phase && this.hall.inside }
  get left() { return Math.max(0, (this.until - Date.now()) / 1000) }
  // Whether this player may answer right now.
  get asks() { return this.on && this.now.phase === 'ask' && this.chosen === null && this.hall.below && this.left > 0 }
  // Whether this player could start one: the host of the talk, or with a free stage whoever sits below.
  get free() { const { hall, now } = this; return hall.open && hall.inside && (!now.phase || now.phase === 'end') && (hall.now.host ? hall.hosts : hall.below) }
  get leads() { const { hall, now } = this; return this.on && (hall.now.host ? hall.hosts : now.by === hall.id) }
  says(m) { this.hall.company.net.raw(JSON.stringify({ t: 'quiz', ...m })) }
  // True when that was an answer, so that the key does nothing else.
  picks(a) {
    if (!this.asks || !this.hall.open || !(a >= 0 && a < this.now.a.length)) return false
    this.chosen = a; this.events.push('picked'); this.says({ do: 'pick', n: this.now.n, a })
    return true
  }
  wants(deed) {
    const t = Date.now()
    if (!this.hall.open || deed === this.wished && t < this.again) return
    this.wished = deed; this.again = t + WAIT; this.says({ do: deed })
  }
}
