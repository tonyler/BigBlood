// A quiz in the Town Howl from this player's side: what is asked, which answer was chosen, who is ahead and how long there
// still is. The referee (server/quiz.js) knows what is right and tells it only when the time is up.
const OVER = { phase: '', n: 0, of: 0, by: null, maker: null, title: '', time: 0, a: [], top: [], mine: null, count: 0 }, WAIT = 1500
// What its host does next, in words.
const STEPS = { open: 'start the quiz', ready: 'begin now', ask: 'show the answer', show: 'next question' }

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
  get leads() { return this.on && this.now.by === this.hall.id }
  // Who wrote it asks and does not play. Whoever leads it in place of its maker plays along, from the stage as well.
  get plays() { const { hall, now } = this; return this.on && now.maker !== hall.id && (hall.below || hall.panel && this.leads) }
  // Whether this player may answer right now.
  get asks() { return this.plays && this.now.phase === 'ask' && this.chosen === null && this.left > 0 }
  get step() { const { phase, n, of } = this.now; return !this.leads ? '' : phase === 'show' && n === of ? 'see who won' : STEPS[phase] ?? '' }
  says(m) { this.hall.company.net.raw(JSON.stringify({ t: 'quiz', ...m })) }
  // Opens one of this player's own, `{ title, time, list }`. It does not start yet.
  opens(own) {
    if (!this.hall.open) return
    this.says({ do: 'open', title: own.title, time: own.time, of: own.list.length })
    own.list.forEach((one, n) => this.says({ do: 'add', n, ...one }))
  }
  // True when that was an answer, so that the key does nothing else.
  picks(a) {
    if (!this.asks || !this.hall.open || !(a >= 0 && a < this.now.a.length)) return false
    this.chosen = a; this.events.push('picked'); this.says({ do: 'pick', n: this.now.n, a })
    return true
  }
  goes() { if (this.step) this.wants(this.now.phase === 'open' ? 'start' : 'next') }
  wants(deed) {
    const t = Date.now(), { n } = this.now, wish = deed + n
    if (!this.hall.open || wish === this.wished && t < this.again) return
    this.wished = wish; this.again = t + WAIT; this.says({ do: deed, n })
  }
}
