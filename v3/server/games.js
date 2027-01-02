import { COUNT, PHASES, SOON, cupOf, home } from '../src/game/arcade.js'
import { Parkour } from '../src/game/parkour.js'
import { dice } from '../src/game/refereed.js'
import { Slide } from '../src/game/sled.js'
import { Mail } from '../src/game/mail.js'
import { limps } from '../src/game/steps.js'
import { FetchPart } from './fetch.js'
import { Part } from './fights.js'
import { raced } from './races.js'

// The mini games at the referee. A page asks: into this game, on that map, once more, out again. Where it
// then stands, when it starts, whether a flag was reached and what time it took is worked out here, tick
// by tick with the game's own rules, see `does` in steps.js. Pages are told; they never tell.
const { abs, floor, hypot, max, min, random, round } = Math
const OFTEN = 0.5, NEAR = 8, KINDS = { parkour: (judge, p) => new Parkour(p.w.walls, p.spots, judge.world.stages ??= new Map()), paint: (judge, p) => new Part(judge, p, 'paint'), race: judge => raced(judge.world), sled: judge => raced(judge.world, Slide), mail: judge => raced(judge.world, Mail), dodge: (judge, p) => new Part(judge, p, 'dodge'), fetch: (judge, p) => new FetchPart(judge, p) }
const AHEAD = 0.1
const ASKS = ['play', 'again', 'start', 'leave', 'look'], none = new Float32Array(0)

export class Games {
  constructor(judge) { this.judge = judge; this.next = 0; this.rounds = 0; this.fights = new Set() }
  judges(kind) { return typeof kind === 'string' && Object.hasOwn(KINDS, kind) }
  // The game a player is in: its own running of it, on places that are there for all.
  of(p) { return p.game?.plays ?? null }
  // How it stands with one, for its page.
  kept(p) {
    const { game } = p
    if (!game) return null
    const { kind, map, together, night, phase, round, until, home, plays: g } = game
    return { kind, key: map.key, together, ...night && { night: 1, yaw: p.w.yaw }, phase, round, until, at: home, state: g.keep(), more: { begins: g.begins, over: g.over, now: g.now, lay: g.lay } }
  }
  fine(m) { return ASKS.includes(m.do) && Number.isInteger(m.q) && (m.at === undefined || Number.isFinite(m.at)) }

  // ---- What a page asks for ----
  asks(p, m, now) {
    const { judge } = this, { game } = p, late = m.at === undefined || abs(m.at - now) > 1.5, at = late ? now : m.at
    p.asked = m.q
    // In a Cup Night who plays what and when is not up to one of them, see night.js. Everybody may leave.
    const no = game?.night && !['leave', 'look'].includes(m.do) ? 'a night' : this[m.do](p, m, at, now)
    if (no) judge.note(p, m.do + ': ' + no)
    // Where the page could not know it itself, it is told.
    if (no || late && m.do !== 'leave' || m.e !== p.era || m.do === 'look' || p.game?.together && m.do !== 'leave') judge.fix(p, no ? 'game' : '', 0, true)
    if (no === 'no room') judge.tell(p.id, { t: 'tight' })
    if (game && !p.game) judge.all({ t: 'say', k: 'game', id: p.id, d: ['out'] }, p.id)
    if (p.game && m.do !== 'look') this.says(p)
    if (!no) this.stood(p)
  }
  play(p, { kind, key, together }, at, now) {
    const { judge } = this, { w } = p, was = p.game, map = this.judges(kind) && (p.games ??= {}, p.games[kind] ??= KINDS[kind](judge, p)).maps.find(m => m.key === key)
    if (!map) return 'no such place'
    if (!was) {
      if (p.ride || w.tumble || w.dive || w.climb) return 'busy'
      if (!judge.world.town.uses.some(u => u.does === kind && hypot(u.at[0] - w.x, u.at[2] - w.z) < NEAR && abs(u.at[1] - w.foot) < 3)) return 'not at its shop'
    }
    // A round of its own costs the most. Whoever joins others, or plays on where nobody else is, costs next to nothing.
    const on = was?.kind === kind && !(was.together && this.with(was).length > 1)
    if (!on && !(together && this.with({ kind, map }).some(o => o !== p)) && judge.tight(kind)) return 'no room'
    judge.seats.rises(p)
    const at0 = was?.home ?? [w.x, w.foot, w.z, w.yaw], g = p.games[kind]
    was?.plays.leave(w)
    p.game = { kind, map, together: !!together, night: 0, phase: 'wait', round: 0, until: 0, since: now, full: 0, home: at0, plays: g }
    g.chance = dice(p.id, () => g); g.together = !!together
    g.enter(map, w); this.anew(p, at)
  }
  again(p, m, at) { if (!p.game) return 'in no game'; this.anew(p, at) }
  look() {}
  start(p, m, at, now) { const { game } = p; if (!game) return 'in no game'; if (game.phase !== 'wait' || !game.together) return
    if (!this.opens(game)) return 'no room'
    this.starts(game, now)
  }
  leave(p) { if (!p.game) return 'in no game'; this.leaves(p) }
  leaves(p) {
    const { game, w } = p
    if (!game) return
    game.plays.leave(w); home(w, game.home); p.game = null
    this.stands(p)
  }
  stands({ place, w }) { place.x = w.x; place.foot = w.foot; place.z = w.z }
  // To the start; alone it counts at once.
  anew(p, at) {
    const { game } = p, { plays: g } = game
    game.phase = 'wait'; game.time = null; g.begins = 0; g.over = null; game.full = 0
    this.ready(p); if (!game.together) this.counts(p, at + COUNT, ++this.rounds)
  }
  ready(p) { const { game, w } = p, ids = game.together ? this.with(game).map(o => o.id).sort() : [p.id]; game.plays.ready(w, ids.indexOf(p.id), ids.length); this.stands(p) }
  counts({ game }, until, number) {
    until = game.plays.counts?.(until, number) ?? until
    Object.assign(game, { phase: 'count', until, round: number, time: null }); game.plays.begins = until; game.plays.over = null; game.plays.turn?.('count')
  }

  // ---- Together ----
  // A round of a Cup Night and others on the same map have nothing to do with each other.
  with({ kind, map, night = 0 }) { return [...this.judge.players.values()].filter(({ game: o }) => o?.together && o.kind === kind && o.map === map && o.night === night) }
  // One round more beside the one that others play there already needs room too.
  opens(game) { return !(this.with(game).some(o => o.game.phase === 'count' || o.game.phase === 'play') && this.judge.tight(game.kind)) }
  // All who wait there begin in the same moment, side by side.
  starts(game, now, number = ++this.rounds) {
    for (const p of this.with(game)) if (p.game.phase === 'wait') { this.ready(p); this.counts(p, now + COUNT, number); this.judge.fix(p, '', 0, true); this.says(p); this.stood(p) }
  }
  // A Cup Night takes them in from wherever they are, all in the same moment. `home(p)`: where one is afterwards. Answers the number of their round.
  calls(list, kind, map, now, home) {
    const { judge } = this, number = ++this.rounds, until = now + COUNT + 2
    for (const p of list) {
      const { w } = p
      if (p.game) this.leaves(p)
      judge.hide.leaves(p); judge.pie.leaves(p); judge.fishing.leaves(p); if (p.cord) judge.cords.drops(p, now)
      judge.seats.rises(p); judge.out(p); p.run.ends(); p.run.fallen = false; w.tumble = w.dive = w.climb = w.vault = w.slip = null
      const g = (p.games ??= {})[kind] ??= KINDS[kind](judge, p)
      p.game = { kind, map, together: true, night: number, phase: 'wait', round: 0, until: 0, since: now, full: 0, home: home(p), walked: p.walked, plays: g }
      g.chance = dice(p.id, () => g); g.together = true; g.begins = 0; g.over = null
      g.enter(map, w)
    }
    for (const p of list) { this.ready(p); this.counts(p, until, number) }
    for (const p of list) { judge.fix(p, '', 0, true); this.says(p); this.stood(p) }
    return number
  }
  // Out of its game, and it did not ask for that.
  out(p) { this.judge.fix(p, '', 0, true); this.judge.all({ t: 'say', k: 'game', id: p.id, d: ['out'] }, p.id) }
  // Twenty times a second.
  step(now) {
    for (const p of this.judge.players.values()) {
      const { game } = p
      if (!game) continue
      if (game.together && game.phase === 'wait') {
        const others = this.with(game).filter(o => o !== p), on = others.find(o => o.game.phase === 'count')
        if (on) this.starts(game, now, on.game.round)
        else if (!others.some(o => o.game.phase === 'wait')) game.full = 0
        else { game.full ||= now; if (now - game.full > SOON && this.opens(game)) this.starts(game, now) }
      }
    }
    for (const round of this.fights) round.step(now)
    if (now < this.next) return
    this.next = now + OFTEN
    for (const p of this.judge.players.values()) if (p.game) { this.says(p); if (p.game.plays.round) this.echo(p, now) }
  }
  // How far one is, for the others.
  says(p, to) {
    const { kind, map, phase, together, night, round: number, time, plays: g } = p.game
    const m = { t: 'say', k: 'game', id: p.id, d: ['on', kind, map.key, PHASES.indexOf(phase), night ? 2 : together ? 1 : 0, round(g.far * 1000) / 1000, round((time ?? g.time) * 100) / 100, number] }
    if (to) this.judge.tell(to, m); else this.judge.all(m, p.id)
  }

  // ---- One tick, around the dog's own ----
  before(p, s) {
    const { w } = p
    // In a fight all go by one clock, and nobody is ahead of it.
    if (p.game.plays.round) s.now = min(s.now, this.judge.clock() + AHEAD)
    w.movers = none; w.mates.length = 0
  }
  after(p, now) {
    const { game } = p, { plays: g } = game
    g.events.length = 0
    if (game.phase === 'count' && g.running) game.phase = 'play'
    if (g.astray?.()) { this.judge.fix(p, 'kit'); g.greets() }
    if (game.phase === 'play' && g.over != null) this.ends(p, now)
  }
  // It is over for one, with that time or so many points.
  ends(p, now) {
    const { game } = p, { plays: g } = game
    if (game.phase === 'done') return
    game.phase = 'done'; game.time = round(g.over * 100) / 100
    if (this.judge.players.get(p.id) === p) this.says(p)
    this.best(p, now); this.judge.night.ended(p, now)
    this.judge.tell(p.id, { t: 'over', q: p.asked, time: g.over, ...g.kart && !g.round && { place: this.judge.races.places(p) } })
  }
  // How a fight stands, for one who has just come or asks; and the result, when it is over.
  stood(p) {
    if (!p.game?.plays.round) return
    p.game.plays.greets()
    if (p.game.phase === 'done') this.judge.tell(p.id, { t: 'over', q: p.asked, time: p.game.plays.over })
  }
  // How long its line takes there and back, measured from here: `trip`. Not `lag`, that is one way and from its own words.
  echo(p, now) { if (p.echo && now - p.echo.at < 5) return; p.echo = { n: floor(random() * 1e9), at: now }; this.judge.tell(p.id, { t: 'echo', n: p.echo.n }) }
  echoes(p, n, now) { if (!p.echo || p.echo.n !== n) return; const trip = now - p.echo.at; p.echo = null; p.trip = p.trip === undefined ? trip : p.trip + (trip - p.trip) * 0.3 }
  limp(p) { limps(p.game.plays, p.w); p.game.plays.events.length = 0 }

  // ---- The best times of those who are here ----
  best(p, now) {
    const { kind, map, time, plays: g } = p.game, all = p.best ??= new Map(), cup = cupOf(g.maps, now) === map, day = floor(now / 86400), news = []
    if (!g.low && time <= 0) return
    for (const today of cup ? [0, 1] : [0]) { const k = `${kind}/${map.key}/${today ? day : ''}`, was = all.get(k)?.time; if (was === undefined || (g.low ? time < was : time > was)) { all.set(k, { kind, key: map.key, time, today, day }); news.push([map.key, time, today]) } }
    if (news.length) this.judge.all({ t: 'say', k: 'game', id: p.id, d: ['top', kind, news] }, p.id)
  }
  greets(p) {
    const day = floor(this.judge.clock() / 86400)
    for (const o of this.judge.players.values()) if (o !== p && o.best) for (const kind of Object.keys(KINDS)) {
      const list = [...o.best.values()].filter(b => b.kind === kind && (!b.today || b.day === day)).map(b => [b.key, b.time, b.today])
      if (list.length) this.judge.tell(p.id, { t: 'say', k: 'game', id: o.id, d: ['top', kind, list] })
      if (o.best.size > 200) o.best.clear()
    }
    // Who comes back into a round knows at once who else is in it.
    if (p.game) { for (const o of this.judge.players.values()) if (o !== p && o.game) this.says(o, p.id); this.stood(p) }
  }
}
