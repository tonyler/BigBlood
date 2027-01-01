import { BAKER, JOBS, MEET, PIE, STANDS, STRAY, TRAITS, asked, chores, marks, needs, seat } from '../src/game/bakery.js'

// Who Ate the Pie?, all over the village: everybody has small jobs to do, one of them only pretends and eats the
// pies. Whoever finds an empty plate barks all together, then they argue and vote. With fewer than three dogs the
// thief is a dog of the village, and every job tells something about it. No page is told more than its dog could
// know: who it was is told to nobody but that dog itself, that a pie is gone only to who stands before the plate,
// and who voted for whom when all votes are counted.
const { ceil, hypot, max, min, round, trunc } = Math
const DEEDS = ['join', 'leave', 'go', 'again', 'work', 'eat', 'call', 'vote', 'accuse']
const cut = (v, n = 10) => round(v * n) / n
const far = (p, [x, z]) => hypot(p.place.x - x, p.place.z - z)

export class Pie {
  constructor(judge, some = Math.random) { Object.assign(this, { judge, some, beat: 0 }); this.clear() }
  clear() { Object.assign(this, { phase: '', until: 0, kind: '', all: [], pies: [], need: 0, left: 0, ready: 0, called: null, told: null, over: null, file: null, heard: new Map() }) }
  of(p) { return this.all.find(m => m.p === p) }
  get thief() { return this.all.find(m => m.guilty) }
  get honest() { return this.all.filter(m => !m.guilty) }
  get eaten() { return this.pies.filter(o => o.at).length }
  get plays() { return this.phase === 'jobs' || this.phase === 'talk' || this.phase === 'told' }
  shuffled(list) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = trunc(this.some() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }

  // What a player wants.
  asks(p, m, now) {
    const { judge, phase } = this, { do: deed, n } = m
    if (!DEEDS.includes(deed) || !(n === undefined || Number.isInteger(n) || deed === 'vote' && typeof n === 'string')) return judge.strikes(p, 'nonsense')
    if (!judge.spares(p, 'pie', now)) { judge.note(p, 'too many words'); return true }
    const me = this.of(p), no = why => { judge.note(p, 'pie: ' + why) }
    if (deed === 'join') { if (!me) this.joins(p, now) } else if (!me) no('not in it')
    else if (deed === 'leave') this.leaves(p, now)
    else if (deed === 'go') { if (phase === 'wait') this.until = min(this.until, now + PIE.soon) }
    else if (deed === 'again') { if (phase === 'end') { me.again = true; if (this.all.every(o => o.again)) this.until = now } }
    else if (deed === 'vote') this.votes(me, n, now)
    else if (phase !== 'jobs' || me.busy) no('not now')
    else if (deed === 'work') this.works(me, n, now)
    else if (deed === 'eat') this.eats(me, n, now)
    else if (deed === 'call') this.calls(me, n, now)
    else this.accuses(me, n, now)
    this.tells(now)
    return true
  }
  joins(p, now) {
    const { judge } = this
    if (p.game || p.ride || judge.hide.of(p) || this.plays || this.all.length >= PIE.most) { judge.note(p, 'pie: not now'); return }
    this.all.push({ p, id: p.id, points: 0, jobs: [], seen: new Set(), vote: null, again: this.phase === 'end' })
    if (!this.phase) { this.phase = 'wait'; this.until = now + PIE.wait }
  }
  leaves(p, now = this.judge.clock()) {
    const m = this.of(p)
    if (!m) return
    this.all = this.all.filter(o => o !== m); this.judge.tell(p.id, { t: 'pie', phase: '' }); this.heard.delete(p.id)
    if (!this.all.length) return this.stops()
    if (!this.plays || this.kind === 'case') return
    for (const o of this.all) if (o.vote === p.id) o.vote = null
    if (this.phase === 'talk' && this.all.every(o => o.out || o.vote !== null)) this.until = min(this.until, now + 1.5)
    if (m.guilty) this.ends(now, 'town', 'ran', m.id)
    else if (this.all.length < PIE.least) this.ends(now, '', 'few')
    else this.counts(now)
  }
  stops() { const { heard } = this; this.clear(); for (const id of heard.keys()) if (this.judge.players.has(id)) this.judge.tell(id, { t: 'pie', phase: '' }) }

  // ---- Jobs, pies and plates ----
  starts(m, kind, n, now, takes) { const { x, z } = m.p.place; m.busy = { kind, n, until: now + takes, x, z } }
  works(m, n, now) {
    const job = m.jobs.find(j => j.n === n && !j.done)
    if (!job || far(m.p, JOBS[n][0]) > PIE.reach + this.judge.ahead(m.p)) { this.judge.note(m.p, 'pie: no job here'); return }
    this.starts(m, 'work', n, now, PIE.work)
  }
  // Only the thief eats, and not with a full belly.
  eats(m, n, now) {
    const pie = this.pies[n]
    if (!m.guilty || !pie || pie.at || now < m.hungry || far(m.p, STANDS[pie.s][0]) > PIE.reach + this.judge.ahead(m.p)) { this.judge.note(m.p, 'pie: nothing to eat'); return }
    this.starts(m, 'eat', n, now, PIE.eat)
  }
  done(m, now) {
    const { kind, n } = m.busy
    m.busy = null
    if (kind === 'eat') {
      const pie = this.pies[n]
      if (pie.at) return
      pie.at = now; m.seen.add(n); m.hungry = now + PIE.full; m.crumbs = now + PIE.crumbs; m.ate++
      if (this.eaten >= this.need) this.ends(now, 'thief', 'full')
      return
    }
    m.jobs.find(j => j.n === n).done = true
    if (this.kind === 'case') this.learns(); else this.counts(now)
  }
  // Whether the jobs are done, or too few are left who may still vote.
  counts(now) {
    if (!this.plays || this.kind !== 'town') return
    if (this.honest.every(m => m.jobs.every(j => j.done))) this.ends(now, 'town', 'jobs')
    else if (this.phase !== 'talk' && this.honest.filter(m => !m.out).length < 2) this.ends(now, 'thief', 'mute')
  }
  // An empty plate calls all together, and for each dog once the baker.
  calls(m, n, now) {
    const pie = this.pies[n], baker = this.judge.world.town.folk.find(f => f.name === BAKER)
    if (this.kind !== 'town') return
    if (n === undefined) {
      if (m.rang || now < this.calm || far(m.p, [baker.at[0], baker.at[2]]) > PIE.call + this.judge.ahead(m.p)) { this.judge.note(m.p, 'pie: no bell'); return }
      m.rang = true
    } else {
      if (!pie?.at || pie.found || far(m.p, STANDS[pie.s][0]) > PIE.reach + this.judge.ahead(m.p)) { this.judge.note(m.p, 'pie: nothing to bark at'); return }
      pie.found = true
    }
    this.meets(now, m.id, n === undefined ? null : pie)
  }
  meets(now, by, pie) {
    this.left = max(0, this.until - now); this.phase = 'talk'; this.until = now + PIE.talk
    const open = this.honest.flatMap(m => m.jobs)
    this.called = { by, ...pie && { s: pie.s, ago: round(now - pie.at) }, gone: this.eaten, done: open.filter(j => j.done).length, of: open.length, last: !by }
    this.shuffled(this.all).forEach((m, i, { length }) => { m.vote = null; m.busy = null; m.crumbs = 0; m.at = seat(i, length); this.judge.hide.puts(m.p, m.at) })
  }

  // ---- Arguing and voting ----
  // A vote may be changed as long as the meeting lasts.
  votes(m, n, now) {
    if (this.phase !== 'talk' || m.out || m.vote === n || n !== 0 && !this.all.some(o => o.id === n && o !== m)) { this.judge.note(m.p, 'pie: no vote'); return }
    m.vote = n
    if (this.all.every(o => o.out || o.vote !== null)) this.until = min(this.until, now + 1.5)
  }
  // Most votes name a dog; as many for somebody else, or for nobody, and nobody is named.
  named(now) {
    const count = new Map([[0, 0]])
    for (const { vote } of this.all) if (vote !== null) count.set(vote, (count.get(vote) ?? 0) + 1)
    const [[first, n], [, next] = [0, 0]] = [...count].sort((a, b) => b[1] - a[1]), who = n > next ? this.all.find(m => m.id === first) : null
    this.told = { votes: this.all.filter(m => !m.out).map(m => [m.id, m.vote]), who: who?.id ?? 0, right: !!who?.guilty }
    if (who?.guilty) { this.ends(now, 'town', 'named'); return }
    if (who) who.out = true
    if (this.called.last) { this.ends(now, 'thief', 'late'); return }
    this.phase = 'told'; this.until = now + PIE.told
  }
  goes(now) { this.phase = 'jobs'; this.told = null; this.until = now + this.left; for (const m of this.all) m.hungry = max(m.hungry, now + PIE.hungry); this.calm = now + PIE.calm; this.counts(now) }

  // ---- One after the other ----
  begins(now) {
    for (const m of [...this.all]) if (m.p.ride || m.p.game) this.leaves(m.p, now)
    const { all } = this, n = all.length
    if (!n) return
    this.kind = n < PIE.least ? 'case' : 'town'; this.need = needs(n); this.called = this.told = this.over = this.file = null
    const guilty = this.kind === 'town' ? all[trunc(this.some() * n)] : null
    for (const m of all) Object.assign(m, { guilty: m === guilty, out: false, again: false, rang: false, vote: null, busy: null, ate: 0, crumbs: 0, hungry: now + PIE.hungry, seen: new Set(), jobs: this.shuffled(JOBS.map((_, i) => i)).slice(0, chores(n)).map(n => ({ n, done: false })) })
    this.pies = this.shuffled(STANDS.map((_, i) => i)).slice(0, this.need + 2).map(s => ({ s, at: 0, found: false }))
    this.phase = 'jobs'; this.until = now + (this.kind === 'town' ? PIE.jobs : PIE.case); this.calm = now + PIE.calm
    if (this.kind === 'case') this.opens(now)
  }
  ends(now, won, why, who = this.thief?.id ?? 0) {
    for (const m of this.all) {
      if (won === 'town' && !m.guilty) m.points += PIE.points.town + (this.told?.right && m.vote === this.told.who ? PIE.points.right : 0)
      if (won === 'thief' && m.guilty) m.points += PIE.points.thief
      m.busy = null
    }
    this.over = { won, why, who, ate: this.eaten, ...this.file && { f: this.file.thief } }
    this.phase = 'end'; this.until = now + PIE.end
  }
  // Who wants to goes on with the same dogs, the others are out.
  next(now) {
    for (const m of this.all) if (!m.again) this.leaves(m.p, now)
    if (!this.all.length) return
    for (const m of this.all) m.again = false
    this.phase = 'wait'; this.until = now + PIE.again; this.over = this.told = this.called = this.file = null; this.pies = []
  }

  // ---- A dog alone, or two: a dog of the village did it ----
  opens(now) {
    const { folk } = this.judge.world.town, all = this.shuffled(asked(folk)), dogs = [], looks = new Set()
    for (const i of all) { const key = marks(folk[i].look).join(''); if (dogs.length < PIE.suspects && !looks.has(key)) { looks.add(key); dogs.push(i) } }
    this.file = { dogs, thief: dogs[trunc(this.some() * dogs.length)], clues: [], tries: PIE.tries, wrong: [], every: PIE.case / (this.need + 1) }
    this.file.bite = now + this.file.every
  }
  fits() { const { folk } = this.judge.world.town, { dogs, clues } = this.file; return dogs.filter(i => { const l = marks(folk[i].look); return clues.every(([t, v]) => l[t] === v) }) }
  // Another thing somebody saw of it: one that rules out at least one of those it still could be.
  learns() {
    const { folk } = this.judge.world.town, { thief, clues } = this.file, l = marks(folk[thief].look), fits = this.fits()
    const tells = this.shuffled(TRAITS.map((_, t) => t)).filter(t => !clues.some(([u]) => u === t) && fits.some(i => marks(folk[i].look)[t] !== l[t]))
    if (tells.length) clues.push([tells[0], l[tells[0]]])
    if (this.fits().length < 2) for (const m of this.all) m.jobs = m.jobs.filter(j => j.done)
  }
  accuses(m, n, now) {
    const { file } = this, f = this.judge.world.town.folk[n]
    if (!file?.dogs.includes(n) || file.wrong.includes(n) || far(m.p, [f.at[0], f.at[2]]) > PIE.call + this.judge.ahead(m.p)) { this.judge.note(m.p, 'pie: nobody to ask'); return }
    if (n === file.thief) { this.ends(now, 'town', 'named', 0); return }
    file.wrong.push(n); file.tries--
    if (!file.tries) this.ends(now, 'thief', 'wrong', 0)
  }

  // Twenty times a second.
  step(now) {
    if (!this.phase) return
    const { phase } = this
    if (now >= this.until) {
      if (phase === 'wait') this.begins(now)
      else if (phase === 'jobs') { if (this.kind === 'town') this.meets(now, 0, null); else this.ends(now, 'thief', 'late', 0) }
      else if (phase === 'talk') this.named(now)
      else if (phase === 'told') this.goes(now)
      else this.next(now)
      if (!this.phase) return
    }
    if (this.plays) for (const m of [...this.all]) {
      if (m.p.ride || m.p.game) { this.leaves(m.p, now); if (!this.plays) break; continue }
      if (this.phase === 'talk' && far(m.p, MEET) > STRAY) this.judge.hide.puts(m.p, m.at)
      // Who walks off has not done it.
      if (m.busy && far(m.p, [m.busy.x, m.busy.z]) > PIE.still) m.busy = null
      if (m.busy && now >= m.busy.until) { this.done(m, now); this.tells(now); if (!this.plays) break }
    }
    if (this.phase === 'jobs' && this.kind === 'case' && now > this.file.bite) { this.file.bite += this.file.every; const pie = this.pies.find(o => !o.at); if (pie) pie.at = now }
    if (phase !== this.phase) this.tells(now)
    if (++this.beat % 10) return
    if (this.phase === 'jobs') this.looks(now)
    this.tells(now)
  }
  // Twice a second: who stands before an empty plate sees it, and dust and crumbs show who is busy and who has just eaten.
  looks(now) {
    for (const m of this.all) this.pies.forEach((o, n) => { if (o.at && far(m.p, STANDS[o.s][0]) < PIE.sees) m.seen.add(n) })
    for (const m of this.all) {
      const { x, foot, z } = m.p.place, eats = now < m.crumbs
      if (!m.busy && !eats) continue
      for (const o of this.all) {
        const d = far(o.p, [x, z]), k = (m.busy && d < PIE.dust ? 1 : 0) + (eats && d < PIE.smell ? 2 : 0)
        if (k) this.judge.tell(o.id, { t: 'crumb', k, at: [x, foot, z].map(v => cut(v, 100)) })
      }
    }
  }

  // How it stands, for one of them or for whoever could still come along.
  state(m, now) {
    const { phase, kind, file } = this, left = v => max(0, cut(v - now)), all = this.all.map(o => [o.id, o.points])
    if (!m) return phase === 'wait' ? { t: 'pie', phase, left: left(this.until), all } : { t: 'pie', phase: '' }
    const plays = this.plays || phase === 'end'
    return {
      t: 'pie', phase, left: left(this.until), all,
      ...plays && { kind, need: this.need, pies: this.pies.map((o, n) => [o.s, m.seen.has(n) || phase === 'end' && o.at ? o.found ? 2 : 1 : 0]), out: this.all.filter(o => o.out).map(o => o.id),
        me: { jobs: m.jobs.map(j => [j.n, j.done ? 1 : 0]), ...m.guilty && { guilty: 1, ate: m.ate, hungry: ceil(left(m.hungry)) }, ...m.busy && { busy: [m.busy.kind, m.busy.n, left(m.busy.until)] }, ...kind === 'town' && !m.rang && { bell: ceil(left(this.calm)) } } },
      ...phase === 'talk' && { called: this.called, mine: m.vote, voted: this.all.filter(o => o.vote !== null).map(o => o.id) },
      ...this.told && phase !== 'talk' && phase !== 'jobs' && { told: this.told },
      ...file && plays && { file: { dogs: file.dogs, clues: file.clues, tries: file.tries, wrong: file.wrong } },
      ...phase === 'end' && { over: this.over, again: this.all.filter(o => o.again).map(o => o.id) }
    }
  }
  tells(now) { for (const p of this.judge.players.values()) this.greets(p, now) }
  // The time runs by itself on the page; it is told again only when something else changed.
  greets(p, now = this.judge.clock()) {
    if (!this.phase && !this.heard.size) return
    const me = this.of(p), m = this.state(me, now), had = this.heard.get(p.id)
    if (!m.phase && !had) return
    const key = m.phase && JSON.stringify({ ...m, left: round(this.until * 2), me: m.me && { ...m.me, hungry: me.guilty && round(me.hungry * 2), bell: m.me.bell !== undefined && round(this.calm), busy: me.busy && [me.busy.kind, me.busy.n, round(me.busy.until * 2)] } })
    if (had === key) return
    if (key) this.heard.set(p.id, key); else this.heard.delete(p.id)
    this.judge.tell(p.id, m)
  }
}
