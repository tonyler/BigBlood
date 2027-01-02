import { NIGHTS, POINTS, mapOf, plan, room } from '../src/game/nights.js'
import { HOUSES } from '../src/world/plan.js'
import { footing } from './places.js'
import { Cup } from './cup.js'

// A Cup Night: several mini games one after the other for all who are in it, one table for all of them, and the best three on
// the stage of the Town Howl at the end. Its host plans and leads it and may play along. Who was how good in a game
// is what the referee itself saw there (server/games.js); no page says a score, and nobody can change one, the host neither.
const { ceil, max, min, round } = Math
export const NIGHT = {
  call: 10,                            // seconds to get ready, in which pages lay out the next map
  rest: 4, table: 30,                  // seconds after the last one is done; to look at the table before it goes on
  long: 480, slow: 40, slower: 0.6,    // seconds a game lasts at most; and how many there still are once somebody made it, at least or as a part of that time
  stand: 40, end: 150,                 // seconds on the stage, and until the table goes
  open: 3 * 3600, away: 25,            // seconds it waits for its beginning, and for a host who is gone
  best: 8,                             // of them everybody hears about
  moved: 2,                            // metres somebody has to have gone: who only stands there gets nothing
  words: [15, 3]
}
const DEEDS = ['open', 'plan', 'join', 'quit', 'off', 'host', 'next', 'wait', 'settle', 'end'], OVER = { t: 'night', phase: '' }
const HALL = HOUSES.find(h => h.key === 'townhall'), [S, C] = [[0, 1], [1, 0], [0, -1], [-1, 0]][HALL.turn], FLOOR = 1.05
const spot = (x, z, up = 0) => [HALL.x + x * C + z * S, FLOOR + up, HALL.z - x * S + z * C]
const STEPS = [[0, -12.95], [-1.5, -12.95], [1.5, -12.95]].map(([x, z]) => spot(x, z, 0.5)), TO_HALL = Math.atan2(-S, -C)

export class Night {
  constructor(judge, some = Math.random) { Object.assign(this, { judge, some, beat: 0, told: new Map(), rooms: null }); this.cup = new Cup(this); this.clear() }
  // `all`: id -> { p, id, name, all, gain, place, since }; `marks`: how good each of them was in the game that is on.
  clear() { Object.assign(this, { phase: '', until: 0, by: null, title: '', games: [], points: 'all', double: false, soon: 0, n: 0, held: false, all: new Map(), marks: new Map(), into: new Map(), first: 0, gone: 0, stands: 0, back: new Map() }) }
  get on() { return !!this.phase }
  here(p) { return this.judge.players.get(p.id) === p }
  napping(p) { return [...this.judge.naps.values()].some(k => k.p === p) }
  get present() { return [...this.all.values()].filter(({ p }) => this.here(p)) }
  turns(phase, now, long = NIGHT[phase]) { this.phase = phase; this.until = now + long; this.held = false }

  // ---- What a player wants ----
  asks(p, m, now) {
    const { judge } = this, { do: deed, id, n } = m, leads = p.id === this.by, no = why => { judge.note(p, 'night: ' + why); return true }
    if (!DEEDS.includes(deed) || !(id === undefined || typeof id === 'string' && id.length <= 40) || !(n === undefined || Number.isInteger(n))) return judge.strikes(p, 'nonsense')
    if (!judge.spares(p, 'night', now)) return no('too many words')
    if (deed === 'open') {
      const all = plan(m)
      if (!all || !all.games.length) return judge.strikes(p, 'nonsense')
      if (this.phase && !(this.phase === 'end' && (leads || now >= this.until)) || judge.quiz.phase || judge.stage.host && judge.stage.host !== p.id || !judge.stage.inside(p)) return no('not now')
      this.stops(); this.takes(all, now); this.by = p.id; this.joins(p, now); this.turns('open', now)
    } else if (!this.phase) return no('none is on')
    else if (deed === 'join') { if (this.phase !== 'end' && this.all.size < 2 * judge.most) this.joins(p, now) }
    else if (deed === 'quit') this.quits(p.id)
    else if (!leads) return no('not its host')
    else if (deed === 'plan') {
      // With prizes it stays as it was announced. What was played or is being played stays as it is, and so do the points once there are any.
      const all = plan(m)
      if (!all || all.games.length < max(1, this.n)) return judge.strikes(p, 'nonsense')
      if (this.cup.token && !this.cup.dropped) return no('there are prizes')
      if (this.phase !== 'end' && !(n !== undefined && n !== this.n)) this.takes({ ...all, games: [...this.games.slice(0, this.n), ...all.games.slice(this.n)], points: this.n ? this.points : all.points }, now)
    } else if (deed === 'off') { if (id !== p.id) this.quits(id) }
    else if (deed === 'host') { const o = this.all.get(id); if (o && this.here(o.p)) this.by = id }
    // `n`: after which game, so that a key pressed twice does not pass one over.
    else if (deed === 'next') { if (n === undefined || n === this.n) this.goes(now) }
    else if (deed === 'wait') { if (this.phase === 'table') { this.held = !this.held; this.until = now + NIGHT.table } }
    else if (deed === 'settle') { if (this.phase === 'play' && now > this.first + 5) this.settles(now) }
    else if (deed === 'end') { if (this.phase === 'end' || !this.n || this.n === 1 && this.phase !== 'table') this.stops(); else { if (this.phase === 'play') this.settles(now); else if (this.phase === 'call') { this.n--; this.into.clear() } this.crowns(now) } }
    this.tells(now)
    return true
  }
  takes({ title, games, points, double, soon }, now) { if (soon !== this.soon || !this.phase) this.start = soon ? now + soon * 60 : 0; Object.assign(this, { title, games, points, double, soon }) }
  joins(p, now) { const o = this.all.get(p.id); if (o) { o.p = p; o.name = p.name; return } this.all.set(p.id, { p, id: p.id, name: p.name, all: 0, gain: 0, place: 0, since: now }) }
  quits(id) {
    const o = this.all.get(id)
    if (!o) return
    if (this.playing(o)) this.returns(o)
    this.steps(id); this.into.delete(id); this.marks.delete(id); this.all.delete(id)
    if (id === this.by) this.passes()
  }
  // To whoever has been in it longest; with nobody left it is over.
  passes() { this.gone = 0; const next = this.present.filter(o => o.id !== this.by).sort((a, b) => a.since - b.since)[0]; if (next) this.by = next.id; else this.stops() }
  stops() { for (const o of this.all.values()) if (this.playing(o)) this.returns(o); for (const id of [...this.back.keys()]) this.steps(id); this.cup.stops(); this.clear() }

  // ---- One game after the other ----
  goes(now) {
    if (this.phase === 'open' || this.phase === 'table') {
      if (this.n >= this.games.length) return this.crowns(now)
      if (this.present.length < NIGHTS.least) { this.held = this.phase === 'table'; return }
      if (this.phase === 'open' && !this.cup.ready()) return
      this.n++; for (const o of this.all.values()) o.gain = 0
      this.turns('call', now)
    } else if (this.phase === 'call') this.calls(now)
  }
  get game() { const [kind, key] = this.games[this.n - 1] ?? []; return { kind, map: mapOf(kind, key) } }
  playing(o) { const k = this.into.get(o.id); return k !== undefined && o.p.game?.night === k }
  // All who are here go in at the same moment; where a round is too small for all there are more of them, with as many in each.
  calls(now) {
    const { kind, map } = this.game, { games, stage } = this.judge, all = this.present.map(o => [this.some(), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o)
    if (all.length < NIGHTS.least) { this.n--; this.turns(this.n ? 'table' : 'open', now, this.n ? NIGHT.table : NIGHT.open); this.held = !!this.n; return }
    const many = ceil(all.length / room(kind, map)), groups = Array.from({ length: many }, () => []); all.forEach((o, i) => groups[i % many].push(o))
    this.turns('play', now, NIGHT.long); this.first = now; this.made = 0; this.marks.clear(); this.into.clear()
    const spots = this.spots(all.length)
    let at = 0
    for (const list of groups) {
      // Afterwards everybody is in the hall, in front of the board. Who is there already comes back to where it was.
      const number = games.calls(list.map(o => o.p), kind, map, now, p => { if (!stage.inside(p)) return spots[at++ % spots.length]; const { w } = p; return [w.x, w.foot, w.z, w.yaw] })
      for (const o of list) this.into.set(o.id, number)
    }
  }
  // Free floor behind the seats.
  spots() { return this.rooms ??= [-2.2, -3.4, -4.4, -1.4].flatMap(z => [0, 1.2, -1.2, 2.4, -2.4, 3.6, -3.6, 4.6, -4.6].map(x => spot(x, z))).filter(at => { const f = footing(this.judge.world.walls.blocks, at); return f && f.x === at[0] && f.z === at[2] }).map(at => [...at, TO_HALL]) }
  // One of them is through, says server/games.js.
  ended(p, now) {
    const o = this.all.get(p.id)
    if (this.phase !== 'play' || !o || !this.playing(o)) return
    this.marks.set(o.id, this.mark(o, true)); const { low } = p.game.plays
    if (low && !this.made) { this.made = now; this.until = min(this.until, now + max(NIGHT.slow, (now - this.first) * NIGHT.slower)) }
  }
  mark({ p }, done = false) {
    const { time, plays: g } = p.game
    return { done, low: g.low, far: g.far, time: done ? time : g.time, points: g.margin ?? (done ? time : g.time), still: g.margin !== undefined, moved: p.walked - p.game.walked > NIGHT.moved }
  }
  // The best first, and what everybody gets for it. Equal is equal: two who are first are both first, and the next one is third.
  settles(now) {
    for (const o of this.all.values()) if (!this.marks.has(o.id) && this.playing(o)) this.marks.set(o.id, this.mark(o))
    const twice = this.double && this.n === this.games.length ? 2 : 1, worth = POINTS[this.points]
    const all = [...this.marks].map(([id, m]) => ({ id, ...m })).filter(m => m.low ? m.done || m.moved && m.far > 0.005 : m.still ? m.moved : m.points > 0)
    const better = (a, b) => a.low ? a.done !== b.done ? a.done : a.done ? a.time < b.time : a.far > b.far + 1e-6 : a.points > b.points
    for (const a of all) { const o = this.all.get(a.id), place = all.filter(b => better(b, a)).length; if (!o) continue; o.gain = (worth[place] ?? 0) * twice; o.all += o.gain }
    this.cup.settles()
    for (const o of this.all.values()) if (this.playing(o)) this.returns(o)
    this.into.clear(); this.marks.clear(); this.turns('table', now)
  }
  // Out of the game and into the hall.
  returns({ p }) { const { games } = this.judge; games.leaves(p); if (this.here(p)) games.out(p) }

  // ---- At the end ----
  crowns(now) {
    this.turns('end', now); this.stands = now + NIGHT.stand; this.cup.ends()
    const { judge } = this, best = this.ranks().filter(o => o.all > 0 && o.place <= 3 && this.here(o.p) && judge.stage.inside(o.p)).slice(0, 3)
    for (const [i, { id, p }] of best.entries()) {
      const { w } = p, [x, foot, z] = STEPS[i]
      judge.seats.rises(p); this.back.set(id, [w.x, w.foot, w.z]); judge.puts(p, { x, foot, z })
    }
  }
  // Down from the stage again: over its edge there is no way.
  steps(id) {
    const at = this.back.get(id), p = this.judge.players.get(id)
    this.back.delete(id)
    if (at && p && this.judge.stage.inside(p) && !p.seat && !p.game) this.judge.puts(p, { x: at[0], foot: at[1], z: at[2] })
  }

  // Four times a second.
  step(now) {
    if (this.beat++ % 5 || !this.phase && !this.told.size) return
    if (this.phase) this.looks(now)
    this.tells(now)
  }
  looks(now) {
    this.cup.step(now)
    const { phase } = this, host = this.all.get(this.by)
    if (host && this.here(host.p)) this.gone = 0
    else { this.gone ||= now; if (now - this.gone > NIGHT.away) { this.passes(); if (!this.phase) return } }
    if (phase === 'play') {
      // Nobody is waited for who left the game or lost the line.
      const left = this.present.some(o => this.playing(o) && o.p.game.phase !== 'done')
      if (!left) this.until = min(this.until, now + NIGHT.rest)
      if (now >= this.until) this.settles(now)
    } else if (phase === 'end') {
      if (this.back.size && now >= this.stands) for (const id of [...this.back.keys()]) this.steps(id)
      if (now >= this.until && !this.cup.holds(now, this.until)) this.stops()
    } else if (phase === 'open' ? now >= this.until : false) this.stops()
    else if (phase === 'call' ? now >= this.until : phase === 'table' && !this.held && now >= this.until) this.goes(now)
  }

  // ---- What everybody hears ----
  ranks() {
    const list = [...this.all.values()].sort((a, b) => b.all - a.all || a.since - b.since)
    for (const o of list) o.place = 1 + list.filter(q => q.all > o.all).length
    return list
  }
  state(p, list) {
    if (!this.phase) return OVER
    const me = this.all.get(p.id), { phase, title, by, games, points, double, soon, n, held } = this, row = o => [o.id, o.name, o.all, o.gain, o.place]
    const m = { t: 'night', phase, title, by, host: this.all.get(by)?.name ?? '', games, points, double, soon, n, held, count: list.length, top: list.slice(0, NIGHT.best).map(row), me: me ? row(me) : null, pot: this.cup.state(p) }
    if (phase === 'play') { m.left = this.present.filter(o => this.playing(o) && o.p.game.phase !== 'done').length; m.in = !!me && this.playing(me) }
    if (this.back.has(p.id)) m.up = true
    // Who leads it sees everybody, to pass it on or to send somebody off.
    if (p.id === by) m.all = list.map(o => [o.id, o.name, this.here(o.p) ? 1 : 0])
    return m
  }
  tells(now) {
    const list = this.phase ? this.ranks() : []
    for (const p of this.judge.players.values()) {
      const m = this.state(p, list), said = m.phase ? JSON.stringify(m) + round(this.until * 2) + this.start : ''
      if (said === (this.told.get(p.id) ?? '')) continue
      if (said) this.told.set(p.id, said); else this.told.delete(p.id)
      const until = m.phase === 'open' ? this.start : this.until
      this.judge.tell(p.id, m.phase ? { ...m, due: until ? round(max(0, until - now) * 10) / 10 : null } : m)
    }
  }
  leaves(p) { this.told.delete(p.id); this.back.delete(p.id) }
}
