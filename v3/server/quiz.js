import { QUIZZES, tidy, whole } from '../src/game/quizzes.js'

// Quiz Night in the Town Howl. A player brings a quiz of their own and opens it: all in the
// hall see what it is and who plays. It starts when its host says so, never by itself. The questions are on the board
// over the stage beside the list of who is ahead, and whoever sits below answers from the seat. What is right and who
// chose what stays here until the time is up; only the hall hears of any of it. A talk and a quiz never go together.
const { ceil, max, min, round, trunc } = Math
export const QUIZ = {
  open: 900, ready: 5, show: 8, end: 45, // seconds: waiting for its host to start, to get ready, to look at what was right, to look at who won
  hurry: 1,                            // seconds that are left once all have answered
  least: 500, fast: 500,               // points for what is right, and how many more for doing it at once
  empty: 15, away: 25,                 // seconds it goes on with nobody in the seats, and without its host in the hall
  best: 5,                             // of them are on the board
  words: [8, 2], writes: [70, 2]       // how many wishes at once and how many more in a second; the same for questions brought along
}
const DEEDS = ['open', 'add', 'start', 'pick', 'next', 'end'], OVER = { t: 'quiz', phase: '' }

export class Quiz {
  constructor(judge, some = Math.random) { Object.assign(this, { judge, some, beat: 0, told: new Map() }); this.clear() }
  // `by`: who hosts it; `maker`: who wrote it and knows the answers.
  clear() { Object.assign(this, { phase: '', until: 0, by: null, maker: null, title: '', time: 20, of: 0, list: [], n: 0, now: null, picks: new Map(), score: new Map(), alone: 0, gone: 0 }) }
  // It is over, and its host comes down from the stage.
  shuts() { this.clear(); this.stage.ends() }
  get stage() { return this.judge.stage }
  shuffled(list) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = trunc(this.some() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }
  // Whoever wrote the right answer first every time gives nothing away.
  mixed({ q, a, right }) { const all = this.shuffled(a.map((t, i) => [t, i === right])); return { q, a: all.map(([t]) => t), right: all.findIndex(([, is]) => is) } }
  // From a seat below; whoever leads it in place of its maker also from the stage. Who wrote it does not play.
  plays(p) { const { stage } = this; return p.id !== this.maker && (stage.below(p) || p.id === this.by && stage.up.has(p.id)) }
  get playing() { return [...this.judge.players.values()].filter(p => this.plays(p)) }

  // What a player wants.
  asks(p, m, now) {
    const { judge, stage } = this, { do: deed, n, a } = m
    if (!DEEDS.includes(deed) || deed === 'pick' && !(Number.isInteger(n) && Number.isInteger(a) && a >= 0 && a < 4)) return judge.strikes(p, 'nonsense')
    if (!judge.spares(p, deed === 'add' ? 'write' : 'quiz', now)) { judge.note(p, 'too many words'); return true }
    const leads = p.id === this.by
    if (deed === 'pick') {
      // One answer for each question. One that comes too late, or from the aisle, does not count.
      if (this.phase !== 'ask' || n !== this.n || now >= this.until || a >= this.now.a.length || !this.plays(p) || this.picks.has(p.id)) return true
      this.picks.set(p.id, { a, left: this.until - now })
    } else if (deed === 'open') {
      const title = tidy(m.title, QUIZZES.title)
      if (!(title && Number.isInteger(m.of) && m.of > 0 && m.of <= QUIZZES.many && QUIZZES.times.includes(m.time))) return judge.strikes(p, 'nonsense')
      if (stage.host || judge.night.on || this.phase && !(this.phase === 'end' && leads) || !stage.inside(p)) { judge.note(p, 'quiz: not now'); return true }
      this.clear(); Object.assign(this, { title, time: m.time, of: m.of, by: p.id, maker: p.id })
      this.turns('open', now)
    } else if (!this.phase || !leads) { judge.note(p, 'quiz: not the host'); return true }
    else if (deed === 'add') {
      const one = whole(m)
      if (!one) return judge.strikes(p, 'nonsense')
      if (this.phase !== 'open' || n !== this.list.length || n >= this.of) { judge.note(p, 'quiz: not now'); return true }
      this.list.push(one)
    } else if (deed === 'end') this.shuts()
    else if (deed === 'start') { if (this.phase === 'open' && this.list.length === this.of) this.turns('ready', now) }
    // `n`: after which question, so that a key pressed twice does not pass one over.
    else if (['ready', 'ask', 'show'].includes(this.phase) && (n === undefined || n === this.n)) this.goes(now)
    this.tells(now)
    return true
  }
  turns(phase, now) { this.phase = phase; this.until = now + (phase === 'ask' ? this.time : QUIZ[phase]) }
  // On to what comes next.
  goes(now) {
    if (this.phase === 'ask') {
      for (const [id, k] of this.picks) {
        const s = this.score.get(id) ?? { all: 0 }
        s.gain = k.a === this.now.right ? round((QUIZ.least + QUIZ.fast * max(0, min(1, k.left / this.time))) / 10) * 10 : 0; s.n = this.n; s.all += s.gain
        this.score.set(id, s)
      }
      this.turns('show', now)
    } else if (this.phase === 'end' || this.phase === 'open') this.shuts()
    else if (this.n === this.of) this.turns('end', now)
    else {
      // Who is gone for good is gone from the list as well.
      const { players, naps } = this.judge, kept = new Set([...players.keys(), ...[...naps.values()].map(k => k.p.id)])
      for (const id of this.score.keys()) if (!kept.has(id)) this.score.delete(id)
      this.now = this.mixed(this.list[this.n++]); this.picks = new Map(); this.turns('ask', now)
    }
  }
  // Four times a second.
  step(now) {
    if (this.beat++ % 5 || !this.phase && !this.told.size) return
    if (this.phase) this.looks(now)
    this.tells(now)
  }
  looks(now) {
    const { playing, phase } = this, host = this.judge.players.get(this.by), here = !!host && this.stage.inside(host)
    if (here) this.gone = 0; else this.gone ||= now
    // Without its host it does not start; one that runs goes to the first of those who play.
    if (this.gone && now - this.gone > QUIZ.away) { if (phase === 'open') return this.shuts(); if (playing.length) { this.by = playing[0].id; this.gone = 0 } }
    if (here || playing.length) this.alone = 0; else this.alone ||= now
    if (phase === 'ask' && playing.length && playing.every(p => this.picks.has(p.id))) this.until = min(this.until, now + QUIZ.hurry)
    if (phase !== 'open' && this.alone && now - this.alone > QUIZ.empty) this.shuts(); else if (now >= this.until) this.goes(now)
  }
  // The best of those who are still here, and where everybody stands. Equal points, equal place. Who sits down is on the
  // list with nothing; points only change when the time is up, so the list gives nothing away before.
  ranks() {
    const all = new Map(this.playing.map(p => [p.id, 0]))
    for (const [id, s] of this.score) if (this.judge.players.has(id)) all.set(id, s.all)
    const list = [...all].sort((a, b) => b[1] - a[1])
    return { top: list.slice(0, QUIZ.best), many: this.playing.length, me: id => all.has(id) ? { all: all.get(id), place: 1 + list.filter(([, k]) => k > all.get(id)).length } : null }
  }
  state(p, ranks = this.ranks()) {
    if (!this.phase) return OVER
    const { phase, n, now } = this, m = { t: 'quiz', phase, n, of: this.of, by: this.by, maker: this.maker, title: this.title, time: this.time, top: ranks.top, count: ranks.many }, me = ranks.me(p.id)
    if (me) m.me = me
    if (phase === 'ask' || phase === 'show') Object.assign(m, { q: now.q, a: now.a, mine: this.picks.get(p.id)?.a ?? null, count: this.picks.size })
    if (phase === 'show') { m.right = now.right; m.votes = now.a.map((_, a) => [...this.picks.values()].filter(k => k.a === a).length); const s = this.score.get(p.id); if (me) me.gain = s?.n === n ? s.gain : 0 }
    return m
  }
  // Who is in the hall hears how it stands whenever that changed, and who goes out hears that it is over there.
  tells(now) {
    const ranks = this.phase ? this.ranks() : undefined, left = ceil(max(0, this.until - now) * 10) / 10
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
