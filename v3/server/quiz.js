import { QUESTIONS } from './questions.js'

// Quiz Night in the Town Howl: questions on the board over the stage, and whoever sits below answers from the seat. Who
// hosts the talk starts it and may hurry it along; with nobody on the stage any dog in the rows starts one, and it
// runs by itself. What is right and who chose what stays here until the time is up; only the hall hears of any of it.
const { ceil, max, min, round, trunc } = Math
export const QUIZ = {
  many: 10,                            // questions in one quiz
  wait: 6, ask: 20, show: 8, end: 25,  // seconds: to sit down, to answer, to look at what was right, to look at who won
  hurry: 1,                            // seconds that are left once all have answered
  least: 500, fast: 500,               // points for what is right, and how many more for doing it at once
  empty: 15,                           // seconds it goes on with nobody in the seats
  best: 5,                             // of them are on the board
  words: [8, 2]                        // how many wishes at once, and how many more in a second
}
const DEEDS = ['start', 'pick', 'next', 'end'], OVER = { t: 'quiz', phase: '' }

export class Quiz {
  constructor(judge, some = Math.random) { Object.assign(this, { judge, some, beat: 0, deck: [], told: new Map() }); this.clear() }
  clear() { Object.assign(this, { phase: '', until: 0, by: null, n: 0, now: null, picks: new Map(), score: new Map(), alone: 0 }) }
  get stage() { return this.judge.stage }
  shuffled(list) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = trunc(this.some() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }
  // Nothing comes again before all of them have been asked.
  deals() {
    if (!this.deck.length) this.deck = this.shuffled(QUESTIONS)
    const [q, right, ...wrong] = this.deck.pop(), a = this.shuffled([right, ...wrong])
    return { q, a, right: a.indexOf(right) }
  }
  get seated() { return [...this.judge.players.values()].filter(p => this.stage.below(p)) }
  // The host of the talk; with a free stage whoever started it.
  leads(p) { return this.stage.host ? p.id === this.stage.host : p.id === this.by }

  // What a player wants.
  asks(p, m, now) {
    const { judge, stage } = this, { do: deed, n, a } = m
    if (!DEEDS.includes(deed) || deed === 'pick' && !(Number.isInteger(n) && Number.isInteger(a) && a >= 0 && a < 4)) return judge.strikes(p, 'nonsense')
    if (!judge.spares(p, 'quiz', now)) { judge.note(p, 'too many words'); return true }
    if (deed === 'pick') {
      // One answer for each question. One that comes too late, or from the aisle, does not count.
      if (this.phase !== 'ask' || n !== this.n || now >= this.until || !stage.below(p) || this.picks.has(p.id)) return true
      this.picks.set(p.id, { a, left: this.until - now })
    } else if (deed === 'start') {
      if (this.phase && this.phase !== 'end' || !(stage.host ? p.id === stage.host && stage.inside(p) : stage.below(p))) { judge.note(p, 'quiz: not now'); return true }
      this.clear(); this.by = p.id; this.turns('wait', now)
    } else if (!this.phase || !this.leads(p)) { judge.note(p, 'quiz: not the host'); return true }
    else if (deed === 'end') this.clear()
    else if (this.phase === 'wait' || this.phase === 'show') this.goes(now)
    this.tells(now)
    return true
  }
  turns(phase, now) { this.phase = phase; this.until = now + QUIZ[phase] }
  // On to what comes next.
  goes(now) {
    if (this.phase === 'ask') {
      for (const [id, k] of this.picks) {
        const s = this.score.get(id) ?? { all: 0 }
        s.gain = k.a === this.now.right ? round((QUIZ.least + QUIZ.fast * max(0, min(1, k.left / QUIZ.ask))) / 10) * 10 : 0; s.n = this.n; s.all += s.gain
        this.score.set(id, s)
      }
      this.turns('show', now)
    } else if (this.phase === 'end') this.clear()
    else if (this.n === QUIZ.many) this.turns('end', now)
    else {
      // Who is gone for good is gone from the list as well.
      const { players, naps } = this.judge, kept = new Set([...players.keys(), ...[...naps.values()].map(k => k.p.id)])
      for (const id of this.score.keys()) if (!kept.has(id)) this.score.delete(id)
      this.n++; this.now = this.deals(); this.picks = new Map(); this.turns('ask', now)
    }
  }
  // Four times a second.
  step(now) {
    if (this.beat++ % 5 || !this.phase && !this.told.size) return
    if (this.phase) {
      const { seated } = this
      if (seated.length || this.judge.players.has(this.stage.host) && this.stage.host === this.by) this.alone = 0; else this.alone ||= now
      if (this.phase === 'ask' && seated.length && this.picks.size && seated.every(p => this.picks.has(p.id))) this.until = min(this.until, now + QUIZ.hurry)
      if (this.alone && now - this.alone > QUIZ.empty) this.clear(); else if (now >= this.until) this.goes(now)
    }
    this.tells(now)
  }
  // The best of those who are still here, and where everybody stands. Equal points, equal place.
  ranks() {
    const all = [...this.score].filter(([id]) => this.judge.players.has(id)).map(([id, s]) => [id, s.all]).sort((a, b) => b[1] - a[1])
    return { top: all.slice(0, QUIZ.best), place: id => { const s = this.score.get(id); return s ? 1 + all.filter(([, k]) => k > s.all).length : 0 } }
  }
  state(p, ranks = this.ranks()) {
    if (!this.phase) return OVER
    const { phase, n, now } = this, m = { t: 'quiz', phase, n, of: QUIZ.many, by: this.by }, s = this.score.get(p.id)
    if (phase === 'ask' || phase === 'show') Object.assign(m, { q: now.q, a: now.a, mine: this.picks.get(p.id)?.a ?? null, count: this.picks.size })
    if (phase === 'show') { m.right = now.right; m.votes = [0, 1, 2, 3].map(a => [...this.picks.values()].filter(k => k.a === a).length) }
    if (phase === 'show' || phase === 'end') { m.top = ranks.top; if (s) m.me = { all: s.all, gain: s.n === n ? s.gain : 0, place: ranks.place(p.id) } }
    return m
  }
  // Who is in the hall hears how it stands whenever that changed, and who goes out hears that it is over there.
  tells(now) {
    const ranks = this.phase === 'show' || this.phase === 'end' ? this.ranks() : undefined, left = ceil(max(0, this.until - now) * 10) / 10
    for (const p of this.judge.players.values()) {
      const m = this.stage.inside(p) ? this.state(p, ranks) : OVER, was = this.told.get(p.id)
      // Once all have answered, the time that is left is another.
      const said = m.phase ? JSON.stringify(m) + round(this.until * 10) : ''
      if (said === (was ?? '')) continue
      if (said) this.told.set(p.id, said); else this.told.delete(p.id)
      this.judge.tell(p.id, m.phase ? { ...m, left } : m)
    }
  }
  leaves(p) { this.told.delete(p.id) }
}
