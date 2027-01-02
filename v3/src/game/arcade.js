import { plain } from './friends.js'

// Mini games. Each has a shop in the village where one picks a map, alone or with whoever
// else wants to: then everybody stands on that map, 3, 2, 1, and at the end there is a result
// and a list of best times. What a game itself does is up to its own class (see parkour.js for
// the first of them); here is what all of them share, also between players.
//
// A game: { name, maps, enter(map, walker), leave(walker), ready(walker, place, of), go(t),
//   update(t, walker, dt), far, time, medal(map, time), least(map), low } with `low` true when less is better.
const { min, max, floor, round } = Math
export const COUNT = 3, SOON = 20, OFTEN = 0.5
const QUIET = 4                                               // after so many silent seconds a player is out
export const PHASES = ['', 'wait', 'count', 'play', 'done']
export const day = t => { const d = new Date(t * 1000); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() }
const KEY = 'sunvale.arcade'
const shop = { read() { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }, write(all) { try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* private windows may refuse */ } } }

// The map everybody is asked to try today: another one each day, the same for all.
export const cupOf = (maps, t) => { const d = new Date(t * 1000); return maps[floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) * 7 % maps.length] }
// Back to where one stood before the game.
export function home(walker, [x, foot, z, yaw]) {
  walker.tumble = walker.dive = walker.climb = walker.ride = null
  Object.assign(walker, { x, foot, z, yaw, pitch: -0.05, rise: 0, grounded: true, leap: 0, vault: null, jerk: 0, lift: 0 })
  walker.go[0] = walker.go[1] = walker.drift[0] = walker.drift[1] = 0
}

export class Arcade {
  // `send(message, to)` tells the others; `friends()` lists them.
  constructor({ walker, games, send = () => {}, friends = () => [], id = () => '', store = shop, now = () => Date.now() / 1000 }) {
    Object.assign(this, { walker, games, send, friends, id, store, now })
    this.game = this.map = null; this.kind = ''
    this.phase = ''; this.together = this.night = false; this.round = 0; this.until = 0
    this.events = []                                          // [what, ...] for eyes and ears
    this.others = new Map()                                   // friend's id -> what it plays
    this.tops = {}                                            // 'kind/map' or 'kind/map/day' -> { friend's id: [time, name] }
    this.best = this.believe(store.read()); this.next = 0; this.result = null
  }
  // What lies in the browser's store is checked before it is believed.
  believe(saved) {
    const out = {}
    for (const [kind, game] of Object.entries(this.games)) for (const m of game.maps) for (const k of [kind + '/' + m.key, `${kind}/${m.key}/${day(this.now())}`]) if (Number.isFinite(saved?.[k]) && saved[k] >= game.least(m)) out[k] = saved[k]
    return out
  }
  get away() { return !!this.game }
  // Nobody walks while it counts; the time after is for the first step.
  get frozen() { return this.phase === 'count' }
  cup(kind) { return cupOf(this.games[kind].maps, this.now()) }
  key(kind, map, today = false) { return kind + '/' + map.key + (today ? '/' + day(this.now()) : '') }
  // The best ones of a map, or of today: [[time, name, mine]], the best first.
  table(kind, map, today = false) {
    const k = this.key(kind, map, today), { low } = this.games[kind], mine = this.best[k]
    return [...mine ? [[mine, 'You', true]] : [], ...Object.values(this.tops[k] ?? {}).map(([v, name]) => [v, name, false])].sort((a, b) => low ? a[0] - b[0] : b[0] - a[0]).slice(0, 5)
  }

  // ---- In and out ----------------------------------------------------------
  play(kind, map, together = false) {
    const { walker } = this
    if (!this.game) this.home = [walker.x, walker.foot, walker.z, walker.yaw]
    this.game?.leave(walker)
    this.kind = kind; this.game = this.games[kind]; this.map = map; this.together = together; this.round = 0; this.result = null
    this.game.together = together
    this.game.enter(map, walker)
    this.game.ready(walker, ...this.place())
    if (together) this.turn('wait'); else this.start()
    this.events.push(['enter'])
  }
  leave() {
    if (!this.game) return
    this.game.leave(this.walker); home(this.walker, this.home)
    this.game = this.map = this.result = null; this.kind = ''; this.together = false
    this.turn('')
    this.events.push(['leave'])
  }
  // Once more on the same map: alone at once, together when the others are ready too.
  again() { if (!this.game) return; this.result = null; this.game.ready(this.walker, ...this.place()); if (this.together) this.turn('wait'); else this.start() }
  start(number = 1 + floor(Math.random() * 1e6)) {
    this.round = number; this.result = null
    this.game.ready(this.walker, ...this.place())
    this.until = this.now() + COUNT; this.told = COUNT + 1
    this.turn('count')
  }
  turn(phase) { this.phase = phase; this.next = 0; this.game?.turn?.(phase); if (phase === 'wait') this.since = this.now() }

  // ---- Others --------------------------------------------------------------
  // Who is on the same map with this player; of its round only, once it has begun.
  mates(round = false) { return this.friends().filter(f => { const o = this.others.get(f.id); return o && this.game && o.kind === this.kind && o.map === this.map && o.night === this.night && (!(round || this.night) || this.round && o.round === this.round) }) }
  // Who waits for company, for the shop: [[friend, kind, map]].
  waiting() { return this.friends().flatMap(f => { const o = this.others.get(f.id); return o?.phase === 'wait' ? [[f, o.kind, o.map]] : [] }) }
  // Side by side, in the order of their ids, which is the same for all.
  place() { const all = [this.id(), ...this.together ? this.mates().filter(f => this.others.get(f.id).together).map(f => f.id) : []].sort(); return [all.indexOf(this.id()), all.length] }
  heard(id, data) {
    if (!Array.isArray(data)) return
    const [what, kind, ...rest] = data, game = Object.hasOwn(this.games, kind) ? this.games[kind] : null
    if (what === 'out') { this.others.delete(id); return }
    if (!game) return
    if (what === 'on') {
      const [key, phase, together, far, time, number] = rest, map = game.maps.find(m => m.key === key), was = this.others.get(id)
      if (!map || !PHASES[phase] || ![far, time, number].every(Number.isFinite)) return
      const now = { kind, map, phase: PHASES[phase], together: !!together, night: together === 2, far: min(1, max(0, far)), time: min(3600, max(0, time)), round: number, at: this.now() }
      this.others.set(id, now)
      if (now.phase === 'wait' && (was?.phase !== 'wait' || was.map !== map)) this.events.push(['calls', id, kind, map])
    }
    // What a game itself has to say, many times a second: only between those on the same map.
    if (what === 'say') { const o = this.others.get(id); if (this.game === game && o?.map === this.map && this.together && o.together) game.heard?.(id, rest[0]) }
    if (what === 'top') for (const [key, time, today] of Array.isArray(rest[0]) ? rest[0].slice(0, 60) : []) {
      const map = game.maps.find(m => m.key === key)
      if (!map || !Number.isFinite(time) || time < game.least(map) || time > 3600) continue
      const all = this.tops[this.key(kind, map, !!today)] ??= {}, name = plain(this.friends().find(f => f.id === id)?.name)
      if (!all[id] || (game.low ? time < all[id][0] : time > all[id][0])) all[id] = [time, name]
    }
  }
  // Somebody new hears what this player's best ones are.
  greet(id) {
    for (const [kind, game] of Object.entries(this.games)) {
      const list = game.maps.flatMap(m => [false, true].flatMap(today => { const v = this.best[this.key(kind, m, today)]; return v ? [[m.key, v, today ? 1 : 0]] : [] }))
      if (list.length) this.send(['top', kind, list], id)
    }
    this.next = 0
  }
  gone(id) { this.others.delete(id); this.game?.gone?.(id) }

  quiet(t) { for (const [id, o] of this.others) if (t - o.at > QUIET) this.others.delete(id) }

  // ---- One frame -----------------------------------------------------------
  update(dt) {
    const t = this.now(), { game, walker } = this
    this.quiet(t)
    if (!game) { if (this.next === 0) { this.next = -1; this.send(['out']) } return }
    const value = game.update(t, walker, dt)
    if (value != null) this.finish(value)
    if (this.phase === 'wait') {
      const others = this.mates().map(f => this.others.get(f.id)), off = others.find(o => o.phase === 'count' && o.together), ready = others.filter(o => o.phase === 'wait').length
      // Whoever begins takes all who wait along.
      if (off) this.start(off.round)
      else { if (!ready) this.full = 0; else this.full ||= t; if (ready && t - this.full > SOON) this.start() }
    }
    if (this.phase === 'count') {
      // Those far apart may begin in the same moment, each by itself: the smallest number is the round of all.
      if (this.together) for (const f of this.mates()) { const o = this.others.get(f.id); if (o.phase === 'count' && o.together && o.round < this.round) { this.round = o.round; this.next = 0 } }
      if (this.counts(t)) { game.go(t); this.turn('play'); this.events.push(['go']) }
    }
    const said = this.together && game.says?.(t)
    if (said) this.send(['say', this.kind, said])
    if (t >= this.next) {
      this.next = t + OFTEN
      this.send(['on', this.kind, this.map.key, PHASES.indexOf(this.phase), this.together ? 1 : 0, round(game.far * 1000) / 1000, round((this.result?.time ?? game.time) * 100) / 100, this.round])
    }
  }
  // Three, two, one. True when it is time to go.
  counts(t) { const left = Math.ceil(this.until - t); if (left < this.told) { this.told = left; if (left > 0) this.events.push(['count', left]) } return left <= 0 }
  // Seconds until a game with company starts by itself, or null.
  get soon() { return this.phase === 'wait' && this.full ? max(0, Math.ceil(SOON - this.now() + this.full)) : null }
  // The game is over for this player, with that time or score.
  finish(value) {
    if (this.phase !== 'play') return
    const { kind, map, game } = this, time = round(value * 100) / 100, k = this.key(kind, map), better = old => (game.low || time > 0) && (!old || (game.low ? time < old : time > old)), was = this.best[k], cup = this.cup(kind) === map
    const news = [[false, was], ...cup ? [[true, this.best[this.key(kind, map, true)]]] : []].filter(([, old]) => better(old))
    for (const [today] of news) this.best[this.key(kind, map, today)] = time
    if (news.length) { this.store.write(this.best); this.send(['top', kind, news.map(([today]) => [map.key, time, today ? 1 : 0])]) }
    this.result = { time, was, record: better(was), medal: game.medal(map, time), cup, falls: game.falls ?? 0 }
    this.turn('done')
    const ranks = this.ranks(); this.result.place = ranks.length > 1 ? 1 + ranks.findIndex(r => r.mine) : 0
    this.events.push(['done', this.result])
  }
  // Everybody in this round, the first one first: { name, far, time, done, mine }.
  ranks() {
    const list = this.mates(true).map(f => { const o = this.others.get(f.id); return { name: f.name || 'Somebody', far: o.far, time: o.time, done: o.phase === 'done', mine: false } })
    if (!this.together) list.push(...this.game?.rivals?.() ?? [])
    if (this.game) list.push({ name: 'You', far: this.game.far, time: this.result?.time ?? this.game.time, done: this.phase === 'done', mine: true })
    // Where points count that one sees all along, they say who is ahead.
    if (this.game?.live) return list.sort((a, b) => b.time - a.time || b.done - a.done)
    return list.sort((a, b) => b.done - a.done || (a.done ? (this.game.low ? a.time - b.time : b.time - a.time) : b.far - a.far))
  }
}
