import { randomBytes } from 'node:crypto'
import { TICK, Walker } from '../src/game/walker.js'
import { ASK, RIDING, does, put, state, unpack } from '../src/game/steps.js'
import { AWAY, HELD, LOOSE, REST, STOWED, fly, slot } from '../src/game/items.js'
import { KINDS } from '../src/game/kinds.js'
import { AT, numbers, plain, thin } from '../src/game/friends.js'
import { Ages } from '../src/game/ages.js'
import { DUCKED, HEAD } from '../src/game/pair.js'
import { Course } from '../src/game/course.js'
import { Cords } from './ropes.js'
import { Seats } from './seats.js'
import { Voices } from './voices.js'
import { QUIZ, Quiz } from './quiz.js'
import { STAGE, Stage } from './stage.js'
import { NIGHT, Night } from './night.js'
import { CUP } from './cup.js'
import { Hide } from './hide.js'
import { Pie } from './pie.js'
import { Fishing } from './fishing.js'
import { SOUND } from '../src/audio/packets.js'
import { Heart } from '../src/game/heart.js'
import { Rides } from '../src/game/rides.js'
import { Drivers } from './drivers.js'
import { Spots } from '../src/game/spots.js'
import { special, tidy, without } from '../src/character/looks.js'
import { BASINS } from '../src/world/ages.js'
import { DOOR, PLATES } from '../src/world/heart.js'
import { Thicket } from '../src/world/flora.js'
import { REACH, nearest } from '../src/world/lands.js'
import { over } from '../src/game/round.js'
import { ground } from '../src/world/terrain.js'
import { Games } from './games.js'
import { Races } from './races.js'
import { plot } from '../src/game/land.js'
import { stands } from '../src/game/works.js'
import { penned } from './pen.js'
import { footing, gateway } from './places.js'
import { KEEPERS, by } from '../src/game/keepers.js'

// The referee of one valley. A page sends what its player presses, sixty small wishes a second; the
// dog is moved here, by the game's own rules, and what comes out is the truth for everybody. A page that
// claims to stand elsewhere is put right. A page can only ask: for a step, for a thing, for a seat.
// All that players tell each other comes through here as well, so nobody hears what is not true.
const { abs, hypot, min, max } = Math
export const RULES = {
  most: 40,                            // players in one valley
  off: 0.05,                           // metres a page may differ before it is put right
  moving: 1.2,                         // the same close to what moves: it was a little elsewhere on that screen
  saved: 60,                           // ticks a player may catch up at once after a slow moment: a second
  waiting: 300,                        // ticks that may wait here; more is no player
  late: 6, long: 1,                    // more ticks than this for so many seconds never get done any more: the line stood still, and they are let go
  ahead: 20,                           // ticks its page may be ahead of here, for what it reaches and where it is shown
  clock: 1.5, early: 0.25,             // seconds a page's clock may be behind, and ahead
  arm: 2.6,                            // metres to a thing it takes, from its middle
  carries: 14,                         // things one dog can have with it
  throws: 9.5,                         // metres a second, the hardest throw
  lands: 0.5,                          // metres a thing may come down from where it does here; 60 honest throws: 0.17 at most
  strikes: 20,                         // nonsense until the door closes
  words: { thing: [120, 20], game: [15, 2], acts: [30, 6], land: [12, 1.5], ride: [3, 0.5], home: [2, 0.1], stage: STAGE.words, hide: [12, 4], pie: [12, 4], fish: [8, 3], quiz: QUIZ.words, write: QUIZ.writes, night: NIGHT.words, prize: CUP.words }, // how many at once, and how many more in a second; what is over that is not done
  dresses: 1,                          // seconds between two looks that others are told
  sees: 60,                            // metres; who is farther away than this is told less often
  owns: [120, 15],                     // seconds until it is asked again whether a special piece is still its own; and after no answer
  keeps: 30,                           // seconds between two looks at where somebody with a wallet is
  nap: 60, short: 10                   // seconds a place is kept for whoever lost the line; for one who had only just come it is as long as it was here
}
const STEPS = 1, PICTURE = 2, BASKET = 'put', CARRIED = 'away', FLIES = 'flies', LIES = 'lies'
const short = v => Math.round(v * 1000) / 1000
const finite = (...all) => all.every(Number.isFinite)
const apart = (a, b) => hypot(nearest(a.x, b.x) - b.x, nearest(a.z, b.z) - b.z)

export class Judge {
  // `tell(id, message)` sends to one player, words or bytes; `clock` is the time of day in seconds.
  constructor(world, tell, clock = () => Date.now() / 1000, most = RULES.most) {
    Object.assign(this, { world, tell, clock, most, players: new Map(), naps: new Map(), last: null, beat: 0 })
    this.changed = new Map()            // number -> what became of that thing; of all others the village knows
    this.flying = new Set()
    this.fleet = new Rides(world.walls); this.road = new Drivers(this); this.rides = this.road.list
    this.heart = new Heart(null); this.ages = new Ages(null); this.ages.look = () => this.basins(); this.told = 0
    this.cords = new Cords(this); this.seats = new Seats(this); this.voices = new Voices(this); this.stage = new Stage(this); this.hide = new Hide(this); this.pie = new Pie(this); this.fishing = new Fishing(this); this.quiz = new Quiz(this); this.night = new Night(this)
    this.plates = [0, 0]                // until when each is held to be pressed
    this.movers = new Float32Array(0); this.stirs()
    this.games = new Games(this); this.races = new Races(this)
    this.tight = () => false           // is there too much to do already for one more round? The server knows
    this.office = null                 // (question, name, home, answers): the land office, at the door (land.js)
    this.notes = []                    // what was refused, for whoever looks after the place
  }
  note(p, what, ...more) { p.refused[what] = (p.refused[what] ?? 0) + 1; this.notes.push([+this.clock().toFixed(2), p.id, what, ...more]); if (this.notes.length > 5000) this.notes.splice(0, 1000) }
  // Somebody nobody has seen yet, in the market, where everybody begins.
  fresh() {
    const { world } = this
    const own = world.walls.slice()
    own.blocks = world.walls.blocks
    const w = new Walker(own), turn = randomBytes(2).readUInt16LE() / 65536 * 6.28
    Object.assign(w, world.start); w.x += Math.cos(turn); w.z += Math.sin(turn); w.foot = ground(w.x, w.z, w.foot)
    // Its own run over the village's parkour, on platforms that are there for all.
    const run = Object.assign(Object.create(world.course), { running: false, ready: false, fallen: false, flag: 0, time: 0, best: 1, last: 0, safe: 0, events: [] })
    return { id: randomBytes(6).toString('hex'), key: randomBytes(12).toString('hex'), w, run, spots: new Spots(world.town), trees: new Thicket(own), strikes: 0, refused: {}, fixed: 0, walked: 0, since: this.clock(), look: null, era: -1 }
  }
  // Another referee takes over (gate.js). What it needs to know of who is here, or may be back in a moment: the secret of its page, and where
  // it was. What it carried lies in the village again, and a round that was played is over.
  packs() {
    for (const id of [...this.players.keys()]) this.leave(id, true)
    return [...this.naps.values()].map(({ p }) => ({ key: p.key, at: (p.game?.home ?? p.firm ?? [p.place.x, p.place.foot, p.place.z, p.w.yaw]).map(short), came: !!p.came }))
  }
  // And these are still expected here. A place that is no place any more is the market.
  expects(list) {
    for (const { key, at, came } of list) {
      if (typeof key !== 'string' || !key || this.naps.has(key) || this.naps.size >= this.most) continue
      const p = this.fresh(), to = Array.isArray(at) && at.length === 4 && finite(...at) && footing(this.world.walls.blocks, at)
      p.key = key; p.came = came === true && !!to
      if (to) { Object.assign(p.w, { x: to.x, foot: to.foot, z: to.z, yaw: at[3] }); put(p.w, { ...state(p.w), slip: null, climb: null }) }
      p.place = { x: p.w.x, foot: p.w.foot, z: p.w.z }
      this.naps.set(key, { p, until: this.clock() + RULES.nap })
    }
  }
  // `key`: what this page was told when it was here a moment ago. Then it comes back to its place.
  join(name, key = '', home = null) {
    this.wake(this.clock())
    // It is back over a new line before anybody noticed that the old one is dead.
    const twin = key && [...this.players.values()].find(o => o.key === key)
    if (twin) this.leave(twin.id, true)
    const { world } = this, nap = this.naps.get(key)
    // Whoever only lost the line finds its place still free.
    if (this.players.size + (nap ? 0 : this.naps.size) >= this.most) return null
    const used = new Set([...this.players.values()].map(o => o.no))
    this.naps.delete(key)
    const p = nap?.p ?? this.fresh()
    const now = this.clock(); let no = 1
    while (used.has(no)) no++
    Object.assign(p, { no, name: plain(name), home, deed: null, next: 0, expect: 0, asked: 0, era: p.era + 1, hard: p.era + 1, lost: false, due: null, lag: 0.05, trip: undefined, echo: null, queue: [], credit: p.credit ?? RULES.saved, at: p.at ?? now, prompt: now, ride: null, cord: null, seat: null, picture: null, seen: now, moves: 0, looked: now + 5, place: { x: p.w.x, foot: p.w.foot, z: p.w.z } })
    put(p.w, { ...state(p.w), slip: null, climb: null }); this.races.seat(p)
    if (p.special) { p.owns = p.purse = null; this.outfit(p) }
    this.players.set(p.id, p)
    for (const other of this.players.values()) if (other !== p) this.tell(other.id, { t: 'come', id: p.id, no, name: p.name, look: p.look })
    this.tell(p.id, { t: 'you', id: p.id, no, key: p.key, era: p.era, state: state(p.w), g: this.games.kept(p), yaw: p.w.yaw, now, door: this.heart.until - this.heart.time, others: [...this.players.values()].filter(o => o !== p).map(o => ({ id: o.id, no: o.no, name: o.name, look: o.look })), things: this.truth([...this.changed.keys()]), ropes: this.cords.all() })
    this.road.greet(p)
    this.games.greets(p); this.stage.greets(p); this.hide.greets(p); this.pie.greets(p); this.fishing.greets(p)
    return p
  }
  // `back`: it may only have lost the line. What it carries stays with it for a while.
  leave(id, back = false) {
    const p = this.players.get(id)
    if (!p) return
    this.firm(p); this.keeps(p)
    this.out(p)
    if (p.cord) this.cords.drops(p, this.clock())
    this.voices.leaves(p)
    this.players.delete(id); this.stage.leaves(p); this.hide.leaves(p); this.pie.leaves(p); this.fishing.leaves(p); this.quiz.leaves(p); this.night.leaves(p)
    this.all({ t: 'gone', id })
    // Who comes and goes only to keep places for nobody does not keep them for long.
    const now = this.clock()
    if (back) this.naps.set(p.key, { p, until: now + max(RULES.short, min(RULES.nap, now - p.since)) }); else this.lets(p)
  }
  knows(key) { return key !== '' && (this.naps.has(key) || [...this.players.values()].some(o => o.key === key)) }
  wake(now) { for (const [key, nap] of this.naps) if (now > nap.until) { this.naps.delete(key); this.lets(nap.p) } }
  lets(p) { this.games.leaves(p); for (const [i, o] of this.changed) if (o.by === p.id) this.falls(i, p.w.x, p.w.foot + 0.5, p.w.z, true) }
  all(message, but = null) { for (const id of this.players.keys()) if (id !== but) this.tell(id, message) }

  // Bytes are steps and pictures; words ask for something. False when this page should be sent away.
  hear(id, data) {
    const p = this.players.get(id), now = this.clock()
    if (!p) return false
    if (typeof data !== 'string') {
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : data
      if (bytes[0] === PICTURE) return this.picture(p, bytes, now)
      if (bytes[0] === SOUND) return this.stage.sounds(p, bytes, now)
      const m = bytes[0] === STEPS ? unpack(bytes) : null
      if (!m) return this.strikes(p, 'nonsense')
      if (m.era < p.hard || m.era > p.era) return true // from before it was put right: it will do these again
      if (m.first !== p.expect) { this.fix(p, 'order'); return true }
      const fair = m.now > now - RULES.clock && m.now < now + RULES.early
      if (m.now && !fair) this.note(p, 'clock', +(m.now - now).toFixed(1))
      m.steps.forEach((s, k) => { s.now = fair ? m.now + k * TICK : now })
      // How long its words take, without the ups and downs.
      if (fair) p.lag += (max(0, min(0.4, now - m.steps.at(-1).now)) - p.lag) * 0.1
      Object.assign(m.steps[m.steps.length - 1], { claim: m.at, era: m.era })
      p.queue.push(...m.steps); p.expect += m.steps.length
      if (p.queue.length > RULES.waiting) this.fix(p, 'too fast'); else this.catches(p, now)
      return true
    }
    let m = null
    try { m = JSON.parse(data) } catch { /* nonsense */ }
    if (!m || typeof m !== 'object') return this.strikes(p, 'nonsense')
    if (m.t === 'game' || m.t === 'rope' || m.t === 'sit' || m.t === 'up') {
      if (m.t === 'game' && !this.games.fine(m)) return this.strikes(p, 'nonsense')
      if (m.t === 'sit' && !(m.e >= p.hard && m.e <= p.era)) return true
      if (p.queue.length > RULES.waiting || !this.spares(p, m.t === 'game' ? 'game' : 'acts', now)) {
        // What it asked for is not done, and its page hears how it stands instead.
        if (m.t === 'game') p.asked = m.q
        this.fix(p, '', 0, true); return this.strikes(p, 'too many words')
      }
      p.queue.push({ m }); this.catches(p, now)
    } else if (m.t === 'mic') return this.voices.mic(p, m.on, now)
    else if (m.t === 'voice') return this.voices.says(p, m, now)
    else if (m.t === 'stage') return this.stage.asks(p, m, now)
    else if (m.t === 'hide') return this.hide.asks(p, m, now)
    else if (m.t === 'pie') return this.pie.asks(p, m, now)
    else if (m.t === 'fish') return this.fishing.asks(p, m, now)
    else if (m.t === 'quiz') return this.quiz.asks(p, m, now)
    else if (m.t === 'night') return this.night.asks(p, m, now)
    else if (m.t === 'prize') return this.night.cup.asks(p, m, now)
    else if (m.t === 'say') return this.says(p, m, now)
    else if (m.t === 'home') return this.rescues(p, now)
    else if (m.t === 'land') {
      // The office may sit in another process, so its answer comes when it comes.
      // One page has one key; another one over the same line is somebody trying keys out.
      if ((p.deed ??= m.key) !== m.key) return this.strikes(p, 'nonsense')
      // What is kept with a wallet only the referee says.
      if (m.do === 'keep') return this.strikes(p, 'nonsense')
      if (m.do === 'sign' || m.do === 'leave') this.keeps(p)
      if (this.spares(p, 'land', now)) this.office?.(m, p.name, p.home, answer => this.tell(id, { t: 'land', n: m.n, ...this.players.get(id) === p ? this.lands(p, m, answer) : answer })); else { this.note(p, 'too many words'); this.tell(id, { t: 'land', n: m.n, no: 'busy' }) }
    } else if (m.t === 'ride') { if (typeof m.k !== 'string' || !Object.hasOwn(KEEPERS, m.k)) return this.strikes(p, 'nonsense'); this.tell(id, { t: 'ride', k: m.k, ...this.brings(p, m.k, now) })
    } else if (m.t === 'echo') this.games.echoes(p, m.n, now)
    else if (m.t === 'ping' && Number.isFinite(m.at)) this.tell(id, { t: 'pong', at: m.at, now })
    else return this.strikes(p, 'nonsense')
    return true
  }
  // One of the dogs who look after the rides is asked for one, see keepers.js.
  brings(p, k, now) {
    if (!this.spares(p, 'ride', now)) return { no: 'soon' }
    if (p.game || p.ride || !this.world.town.folk.some(f => f.keeper === k && by(f.at, p.w))) return { no: 'far' }
    return this.road.brings(p, k, now)
  }
  eyes() { return [...this.players.values()].map(p => p.place) }
  strikes(p, why) { this.note(p, why); return ++p.strikes < RULES.strikes }
  // What players tell each other in words.
  says(p, { k, d }, now) {
    if (k === 'thing' && !this.spares(p, k, now)) {
      this.note(p, 'too many words')
      if (this.item(d?.i)) this.tell(p.id, { t: 'truth', things: this.truth([d.i]) })
      return true
    }
    if (k === 'card') {
      p.name = plain(d?.name); p.wish = tidy(d?.look); this.outfit(p); p.dressed = true
      this.dresses(p, now)
    } else if (k === 'thing') return this.thing(p, d, now)
    // How a mini game stands the referee tells the others itself.
    else if (k !== 'game') return this.strikes(p, 'nonsense')
    return true
  }

  spares(p, k, now) {
    const [most, more] = RULES.words[k], s = (p.words ??= {})[k] ??= { left: most, at: now }
    s.left = min(most, s.left + max(0, now - s.at) * more); s.at = now
    return s.left >= 1 && (s.left--, true)
  }
  // `p.wish` is what its page says it wears, and `p.look` what all others see: a special piece only with the wallet that has it.
  // No page is believed in that. What its wallet has the land office says, and it asks Solana (tailor.js).
  outfit(p) {
    p.special = special(p.wish).length > 0
    const was = p.look, look = p.special ? without(p.wish, word => !!p.owns && Object.hasOwn(p.owns, word)) : p.wish
    if (was && Object.keys(look).every(k => look[k] === was[k])) return
    p.look = look; p.dressed = true
  }
  // Pieces can be given away, and a wallet can be taken out. So from time to time it is asked anew, by the referee itself.
  owner(p, now) {
    if (!p.special || now < (p.looked ?? -1e9)) return
    p.looked = now + RULES.owns[0]
    if (p.deed && p.purse) this.office?.({ key: p.deed, do: 'style', what: 'owns' }, p.name, p.home, a => { if (this.players.get(p.id) === p) this.lands(p, { do: 'style' }, a) }); else { p.purse = p.owns = null; this.outfit(p) }
  }
  // A new look costs every other page some work, so nobody changes it for them ten times a second.
  dresses(p, now) {
    if (!p.dressed || now - (p.toldLook ?? -1e9) < RULES.dresses) return
    p.dressed = false; p.toldLook = now
    this.all({ t: 'say', k: 'card', id: p.id, d: { name: p.name, look: p.look } }, p.id)
  }

  // From time to time, twenty times a second or so. What a page asks for is mostly done at once, see `hear`.
  step() {
    const now = this.clock(), dt = this.last === null ? 0 : max(0, min(1, now - this.last))
    this.last = now; this.beat++
    this.doors(dt)
    for (const p of this.players.values()) { this.catches(p, now); this.shows(p, now); this.owner(p, now); this.dresses(p, now); if (p.wallet) { this.firm(p); if (now - (p.kept ?? -1e9) > RULES.keeps) this.keeps(p) } }
    this.road.step(dt, now)
    this.games.step(now)
    this.cords.step(now, dt); this.stage.step(now); this.hide.step(now); this.pie.step(now); this.fishing.step(now); this.quiz.step(now); this.night.step(now); this.voices.step(now)
    this.fall(dt)
    if (this.naps.size) this.wake(now)
  }
  // Does what waits, as far as there was time for it: sixty ticks a second and not one more.
  catches(p, now) {
    p.credit = min(RULES.saved, p.credit + max(0, now - p.at) / TICK); p.at = now
    while (p.queue.length || p.w.tumble) {
      const m = p.queue[0]?.m
      if (m?.t === 'game') { p.queue.shift(); this.games.asks(p, m, now); continue }
      if (m?.t === 'rope') { p.queue.shift(); this.cords.asks(p, m, now); continue }
      if (m?.t === 'up') { p.queue.shift(); this.seats.rises(p); continue }
      if (m?.t === 'sit') { p.queue.shift(); if (!this.seats.sits(p, m.i, now)) this.fix(p, 'sit', 0, true); continue }
      if (p.credit < 1) break
      p.credit--
      if (p.w.tumble) this.limp(p); else this.once(p, p.queue.shift(), now)
    }
    // Ticks come as fast as time goes by, so what is too late once stays too late: it would be behind for ever.
    if (p.queue.length <= RULES.late || p.w.tumble) p.prompt = now; else if (now - p.prompt > RULES.long) { this.fix(p, 'too late'); p.prompt = now }
  }
  // How far its page may be ahead of here.
  ahead(p) { return min(p.queue.length, RULES.ahead) * 0.12 }
  once(p, s, now) {
    const { w, run } = p
    p.next++
    // Whoever walks, or gets in somewhere, has got up.
    if (p.seat) this.seats.rises(p)
    const game = this.games.of(p)
    if (game?.kart) { this.races.once(p, s, now); return }
    if (!game && s.does & RIDING) { this.road.once(p, s); return }
    if (p.ride) { this.fix(p, 'order'); return }
    if (s.does & ASK.use) this.uses(p)
    const x = w.x, z = w.z, near = !game && this.near(w)
    if (game) this.games.before(p, s); else { p.trees.update(x, z); this.around(p, s.now); if (near) this.floats(s.now) }
    run.t = s.now; run.plays(w, TICK)
    if (!game) w.carried()
    // A parachute opens for whoever has one, and only a friend who is there can be held on to.
    if (s.does & ASK.chute && !this.wears(p, 'chute')) s.does &= ~ASK.chute
    if (s.does & ASK.held && !this.others(p, 3.4) && !this.cords.tied(p)) s.does &= ~ASK.held
    if (!w.tumble) does(w, s, !game && s.does & ASK.rope ? () => this.cords.grips(p, s.now) : null, game)
    if (game) this.games.after(p, now); else { this.round(w); this.road.walked(p, s, now) }
    if (p.cord) this.cords.flies(p)
    const went = min(1, hypot(w.x - x, w.z - z))
    p.walked += went; p.moves += went
    p.place.x = w.x; p.place.foot = w.foot; p.place.z = w.z
    w.hits.length = 0
    for (const e of run.events.splice(0)) if (e[0] === 'finish') this.all({ t: 'time', id: p.id, seconds: Math.round(run.last * 100) / 100 })
    if (!s.claim || s.era !== p.era) return
    const off = hypot(nearest(s.claim[0], w.x) - w.x, s.claim[1] - w.foot, nearest(s.claim[2], w.z) - w.z)
    p.off = max(p.off ?? 0, off)
    if (off > RULES.off && !w.tumble && off > (near || !game && this.stirred(p) ? RULES.moving : RULES.off)) this.fix(p, 'place', off)
  }
  // The ground is one for all valleys: before anybody moves, what moves in this one is put where it is here.
  here() { const { heart, ages } = this.world; heart.leaf[4] = this.heart.leaf[4]; heart.snow[5] = this.heart.snow[5]; ages.leaf[4] = this.ages.leaf[4] }
  // Whoever hides as a thing is nowhere on another page, so nobody can stand on it or hold on to it here either.
  around(p, t = this.clock()) {
    const { w } = p
    this.here()
    w.movers = this.road.walls(p, t) ?? this.movers
    w.mates.length = 0
    for (const o of this.players.values()) if (o !== p && !o.ride && !o.seat && abs(o.w.x - w.x) < 3 && abs(o.w.z - w.z) < 3 && !this.hide.veils(o) && o.w.grounded && !o.w.tumble && !o.w.dive && !o.w.swimming && hypot(...o.w.go) * 60 < 0.5) w.mates.push({ x: o.w.x, z: o.w.z, top: o.w.foot + HEAD + (DUCKED - HEAD) * o.w.low })
  }
  // A friend on its own feet that is near enough to hold on to.
  others(p, far) { for (const o of this.players.values()) if (o !== p && !o.seat && !o.w.tumble && !o.w.dive && abs(o.place.foot - p.w.foot) < 3 && hypot(o.place.x - p.w.x, o.place.z - p.w.z) < far && !this.hide.veils(o)) return true; return false }
  // Is something close that was not quite there on the player's own screen: a ride, a friend to stand on, a door on its way?
  stirred({ w }) {
    for (const o of w.mates) if (hypot(o.x - w.x, o.z - w.z) < 1.2) return true
    for (const { r } of this.road.awake) if (abs(r.x - w.x) < 14 && abs(r.z - w.z) < 14) return true
    const { heart, ages } = this, turns = v => v > 0 && v < 1
    if ((turns(heart.up) || turns(heart.away) || turns(ages.up)) && abs(w.x - DOOR.x) < 90 && abs(w.z - DOOR.z) < 160) return true
    return false
  }
  // A limp dog wants nothing: it falls here as it does on its own page, by the same chance, and what the
  // player wants after getting up waits until it is up here too.
  limp(p) {
    const { w } = p, { x, z } = w, game = this.games.of(p)
    if (game) { this.games.limp(p); if (!w.tumble) { this.games.stands(p); return } } else p.trees.update(x, z)
    w.tumble.update(TICK, w); w.low *= 0.9; w.slide *= 0.9; w.jerk *= 0.9; w.jump = false; w.lift = 0
    const went = min(1, hypot(w.x - x, w.z - z))
    if (!game) this.round(w)
    p.walked += went; p.moves += went; p.place.x = w.x; p.place.foot = w.foot; p.place.z = w.z
  }
  round(w) { if (abs(w.x) > REACH || abs(w.z) > REACH) { w.x += over(w.x); w.z += over(w.z) } }
  // What the interact key does to the dog itself: off a rope, back to the flag, onto a hanging rope.
  uses(p) {
    const { w, run, spots } = p
    if (run.fallen && !p.game) { run.back(w); return }
    if (w.climb) { w.climb = null; return }
    spots.look(w)
    if (spots.near?.vine) spots.grab(w, spots.near.vine)
  }
  // Where something new stands on a plot everybody steps out to the gate, so nobody is ever walled in.
  // Who sat on what is gone now stands there.
  site(id, works) {
    const p = plot(id), spots = works.map(w => { const { x, z, quarter } = stands(p, w), [wide, , deep] = w.size; return [x, z, (quarter % 2 ? deep : wide) / 2 + 0.4, (quarter % 2 ? wide : deep) / 2 + 0.4] })
    let n = 0
    const [x0, z0, x1, z1] = p.at, { blocks } = this.world.walls, over = p.floor + 3 + Math.max(0, ...works.map(w => w.size[1]))
    // In the middle of it, or with no way out any more.
    const shut = at => at.foot < over && at.x > x0 - 1 && at.x < x1 + 1 && at.z > z0 - 1 && at.z < z1 + 1 && spots.length > 0 && (spots.some(([x, z, a, b]) => abs(at.x - x) < a && abs(at.z - z) < b) || penned(blocks, at, p.at))
    const gate = () => gateway(p, n++)
    // Who is in a mini game comes back to where it was, and who only lost the line too: there has to be room.
    const naps = [...this.naps.values()].map(nap => nap.p)
    for (const { game } of [...this.players.values(), ...naps]) if (game) { const [x, foot, z, yaw] = game.home; if (shut({ x, foot, z })) { const at = gate(); game.home = [at.x, at.foot, at.z, yaw] } }
    for (const o of naps) if (!o.game && shut(o.w)) { Object.assign(o.place, gate()); this.stays(o) }
    for (const o of this.players.values()) {
      if (o.game) continue
      const lost = typeof o.seat?.i === 'string' && !this.world.estate?.seats.has(o.seat.i), inside = shut(o.place)
      if (!inside && !lost) continue
      // Whoever drives gets out first, that puts it beside the car.
      this.out(o)
      const { place } = o
      if (inside) Object.assign(place, gate())
      this.stays(o); this.fix(o, '', 0, true)
      Object.assign(place, { x: o.w.x, foot: o.w.foot, z: o.w.z })
    }
  }
  // Out of wherever it got stuck: to the market, where everybody begins. Not out of a round that others play too.
  rescues(p, now) {
    if (!this.free(p, now)) { this.note(p, 'home: not now'); return true }
    const { start } = this.world, turn = randomBytes(2).readUInt16LE() / 65536 * 6.28, x = start.x + Math.cos(turn), z = start.z + Math.sin(turn)
    this.puts(p, { x, z, foot: ground(x, z, start.foot) })
    return true
  }
  // May it be somewhere else the next moment?
  free(p, now) { return !p.game && !this.hide.of(p) && !this.pie.of(p) && this.spares(p, 'home', now) }
  puts(p, { x, z, foot }) {
    if (p.cord) this.cords.drops(p, this.clock())
    this.out(p); Object.assign(p.place, { x, z, foot }); p.w.tumble = p.w.dive = null
    this.stays(p); p.run.fallen = false; this.fix(p, '', 0, true)
  }

  // ---- Who has a wallet goes on where it was ----
  // What the land office has said, and what it means for the dog itself: it goes to its own land, or back to where it was last.
  lands(p, m, a) {
    if (a.book) p.wallet = !!a.book.wallet
    // Another wallet, or none: what the last one had is not worn any more.
    if (a.book && (a.book.wallet ?? null) !== (p.purse ?? null)) { p.purse = a.book.wallet ?? null; p.owns = null; p.looked = undefined; if (p.wish) this.outfit(p) }
    // An answer can come late, and be about the wallet before. And while Solana is silent nobody loses anything.
    if (a.owns && a.wallet && a.wallet === p.purse) {
      if (a.known || !p.owns) { p.owns = a.owns; if (p.wish) this.outfit(p) }
      if (!a.known) p.looked = Math.min(p.looked ?? Infinity, this.clock() + RULES.owns[1])
    }
    if (a.no) return a
    if (m.do === 'sign' || m.do === 'leave') p.came = false
    if (m.do === 'go') {
      if (!this.free(p, this.clock())) return { no: 'not now' }
      p.run.ends(); this.puts(p, gateway(plot(m.plot), p.no)); return a
    }
    if (m.do !== 'back') return a
    // Once for each visit. Who only lost the line stands where it stood anyway.
    const saved = p.came ? null : a.saved, to = saved && footing(this.world.walls.blocks, saved.at), goes = to && this.free(p, this.clock())
    p.came = true
    if (!saved) return { ...a, saved: null, fish: a.saved?.fish }
    p.wish = tidy(saved.look); this.outfit(p); p.dressed = true
    if (goes) { p.run.ends(); this.puts(p, to); p.w.yaw = saved.at[3]; this.firm(p, true) }
    return { ...a, fish: saved.fish, saved: { name: saved.name, look: p.wish, yaw: goes ? saved.at[3] : null } }
  }
  // Where it last stood on firm ground. Of who flies, swims or is in a game that is the place before.
  firm(p, sure = false) {
    const { w, place } = p
    if (p.game || this.hide.of(p) || this.pie.of(p)) return
    if (sure || (p.ride ? abs(ground(place.x, place.z, place.foot) - place.foot) < 1.5 : w.grounded && !w.swimming && !w.climb)) p.firm = [place.x, place.foot, place.z, w.yaw]
  }
  keeps(p) {
    const at = p.game?.home ?? p.firm
    if (!p.wallet || !p.came || !p.wish || !at) return
    p.kept = this.clock(); this.office?.({ key: p.deed, do: 'keep', look: p.wish, at, fish: p.fish }, p.name, p.home, () => {}); p.fish = undefined
  }
  // `force`: also what it does besides walking is over, its seat for instance.
  // `drop`: nor what it did after that. `why` nothing: not wrong, but put somewhere, as at the start of a mini game.
  fix(p, why, off, force = false, drop = false) {
    if (why && (off > 0.5 || why !== 'place')) this.note(p, why, off && +off.toFixed(2))
    // Who sent more than there was time for loses it; all others do the waiting ticks again.
    p.hard = ++p.era; if (why === 'too fast' || why === 'too late') p.next = p.expect
    p.queue = p.queue.filter(({ m }) => m?.t === 'game' || m?.t === 'rope'); if (why) p.fixed++; p.expect = p.next
    if (force) { this.out(p); this.seats.rises(p) }
    const s = force ? { ...state(p.w), slip: null, climb: null } : state(p.w)
    if (!p.ride) { put(p.w, s); this.races.seat(p) }
    this.tell(p.id, { t: 'fix', upto: p.next, era: p.era, state: s, force, drop, q: p.asked, g: this.games.kept(p), ...!why && { quiet: 1 }, ...p.ride && this.road.now(p) })
  }
  // It did nothing wrong, but cannot know this as exactly: how it was after tick `upto`. Its ticks go on.
  soft(p, upto, more) { p.era++; this.tell(p.id, { t: 'fix', soft: true, upto, era: p.era, ...more }) }

  gap(a, b) { return hypot(nearest(a.x, b.x) - b.x, a.foot - b.foot, nearest(a.z, b.z) - b.z) }
  // On its feet where it was last seen.
  stays(p) { Object.assign(p.w, { x: p.place.x, foot: p.place.foot, z: p.place.z, rise: 0, grounded: false }); p.w.go.fill(0); p.w.drift.fill(0) }
  wears(p, worn) { for (const o of this.changed.values()) if (o.by === p.id && KINDS[o.kind].worn === worn) return true; return false }

  // The platforms are where the clock says. They are only asked where somebody is close to where one ever gets.
  near(w) { return this.world.floats.some(b => w.x > b[0] && w.x < b[3] && w.foot > b[1] && w.foot < b[4] && w.z > b[2] && w.z < b[5]) }
  floats(t) { for (const f of this.world.course.floats) Course.puts(f, t) }

  // ---- Things: one owner at a time, and only within reach. Who has them, where they fly and lie ----
  item(i) {
    let o = this.changed.get(i)
    if (o || !Number.isInteger(i) || !this.world.items[i]) return o ?? null
    const { kind, at, radius, spin, turn, now, socket, slot, slots, bites } = this.world.items[i]
    o = { kind, radius, spin, turn, clock: 0, worn: KINDS[kind].worn, state: REST, at: at.clone(), speed: at.clone().set(0, 0, 0), by: null, inn: null, last: null, k: now === AWAY ? BASKET : LIES, n: 0, b: bites, u: 0, up: false, s: [socket, slot], c: slots && slots.map(() => -1), rests: 0 }
    return o
  }
  about(i) { const o = this.item(i); return { i, n: max(1, o.n), k: o.k, h: o.by ? 1 : 0, b: o.b, u: o.u, p: o.at.toArray().map(short), v: o.speed.toArray().map(short), s: o.s, by: o.by, ...o.c && { c: o.c } } }
  // A backpack comes after the things in it.
  truth(list) { return list.sort((a, b) => !!this.item(a).c - !!this.item(b).c || a - b).map(i => this.about(i)) }
  has(o) { return o.by ?? (o.inn !== null ? this.item(o.inn).by : null) }
  thing(p, m, now) {
    const nums = (l, n, most) => Array.isArray(l) && l.length === n && l.every(v => Number.isFinite(v) && abs(v) <= most), o = this.item(m?.i)
    if (!o || ![CARRIED, FLIES, LIES, BASKET].includes(m.k) || !nums(m.p, 3, 2100) || !nums(m.v, 3, 60) || !nums(m.s, 2, 9) || o.c && !(nums(m.c, o.c.length, 1e6) && m.c.every(Number.isInteger))) return this.strikes(p, 'nonsense')
    const { i } = m, arm = RULES.arm + this.ahead(p) + (p.ride ? 9 : 0), from = { x: p.place.x, y: p.place.foot + 0.5, z: p.place.z }
    const far = ({ x, y, z }) => hypot(nearest(x, from.x) - from.x, y - from.y, nearest(z, from.z) - from.z), mine = this.has(o) === p.id, at = { x: m.p[0], y: m.p[1], z: m.p[2] }
    // Its own page saw it come down. Here it may still be on its way: it is looked at when it lies.
    if (m.k === LIES && o.k === FLIES && o.last === p.id && o.state === LOOSE && this.flying.has(i)) { o.said = m; return true }
    o.said = null
    let no = ''
    if (m.k === CARRIED) {
      if (!mine) no = this.hide.veils(p) ? 'a thing has no paws' : this.has(o) || o.inn !== null ? 'taken' : far(o.at) > arm ? 'too far' : [...this.changed.values()].filter(q => q.by === p.id).length >= RULES.carries ? 'full' : ''
    } else if (mine) {
      const ride = p.ride?.r
      no = far(at) > arm + 1 ? 'elsewhere' : hypot(...m.v) > RULES.throws + (ride ? hypot(ride.vx, ride.vz) : 0) + 4 ? 'too hard' : ''
      if (m.k === BASKET && (KINDS[o.kind].stores !== m.s[0] || ![0, 1, 2].includes(m.s[1]) || far(slot(...m.s)) > arm + 1 || [...this.changed.values()].some(q => q !== o && q.k === BASKET && q.s[0] === m.s[0] && q.s[1] === m.s[1]))) no = 'full'
    } else no = o.last === p.id && !this.has(o) && o.inn === null && m.k === LIES && (o.k === FLIES || o.k === LIES) ? hypot(at.x - o.at.x, at.y - o.at.y, at.z - o.at.z) > RULES.lands ? 'lands elsewhere' : '' : 'not its own'
    // What is said to be in a backpack has to be this player's, or have been in it.
    const inside = (m.c ?? []).filter(j => j >= 0)
    if (!no && o.c) for (const j of inside) { const q = this.item(j); if (!q || q.c || inside.indexOf(j) !== inside.lastIndexOf(j) || q.by !== p.id && q.inn !== i) { no = 'not its own'; break } }
    if (no) {
      this.note(p, 'thing ' + no, i)
      this.tell(p.id, { t: 'truth', things: this.truth([...new Set([i, ...inside.filter(j => this.item(j)), ...(o.c ?? []).filter(j => j >= 0)])]) })
      return true
    }
    this.changed.set(i, o)
    if (o.c) {
      for (const j of o.c) if (j >= 0 && !inside.includes(j)) { const q = this.item(j); if (q.inn === i) { q.inn = null; q.by = p.id; q.last = p.id } }
      for (const j of inside) { const q = this.item(j); this.changed.set(j, q); this.outOf(j, i); Object.assign(q, { by: null, inn: i, k: CARRIED, state: STOWED, last: p.id }); this.flying.delete(j) }
      o.c = [...m.c]
    }
    this.outOf(i); o.inn = null
    Object.assign(o, { n: o.n + 1, k: m.k, last: p.id, by: m.k === CARRIED ? p.id : null, b: max(o.b, min(9, m.b | 0)), u: m.u ? 1 : 0, s: m.s.map(v => v | 0), state: { [CARRIED]: HELD, [FLIES]: LOOSE, [LIES]: REST, [BASKET]: AWAY }[m.k], clock: 0, rests: 0 })
    o.up = !!o.u && !!KINDS[o.kind].stands; o.radius = o.up ? KINDS[o.kind].half[1] : KINDS[o.kind].radius
    if (m.k !== CARRIED) o.at.set(at.x, at.y, at.z); o.speed.set(...(m.k === FLIES ? m.v : [0, 0, 0]))
    if (m.k === FLIES) this.flying.add(i); else this.flying.delete(i)
    this.all({ t: 'say', k: 'thing', id: p.id, d: this.about(i) }, p.id)
    return true
  }
  // Out of every other backpack.
  outOf(i, but = -1) { const { inn } = this.item(i); if (inn !== null && inn !== but) { const { c } = this.item(inn); c.forEach((j, k) => { if (j === i) c[k] = -1 }) } }
  falls(i, x, y, z, tell) {
    const o = this.item(i)
    Object.assign(o, { by: null, inn: null, k: FLIES, state: LOOSE, clock: 0, rests: 0, n: o.n + 1, last: null, said: null }); o.at.set(x, y, z); o.speed.set(0, 0, 0)
    this.flying.add(i)
    if (tell) this.all({ t: 'say', k: 'thing', id: 'referee', d: this.about(i) })
  }
  fall(dt) {
    for (const i of this.flying) {
      const o = this.item(i)
      o.clock ||= 0
      for (let k = 0; k < min(48, Math.round(dt * 240)) && o.state === LOOSE; k++) fly(o, this.world.walls)
      o.rests += dt
      if (o.state === LOOSE && o.rests < 40) continue
      if (o.state === LOOSE) o.state = REST
      const said = o.said, by = this.players.get(o.last); o.said = null
      if (said && by) { this.thing(by, said, this.clock()); if (!this.flying.has(i)) continue }
      // Whoever threw it says first where it lies; when nothing comes, it lies where it lies here.
      o.after = (o.after ?? 0) + dt
      if (o.after < 1.5 && this.players.has(o.last)) continue
      o.after = 0; o.k = LIES; o.n++; this.flying.delete(i)
      this.all({ t: 'say', k: 'thing', id: 'referee', d: this.about(i) })
    }
  }

  // ---- Rides: see drivers.js ----
  // Where they stand they are walls for whoever walks.
  stirs() { this.movers = this.road.stands() }
  // Beside its seat, on its feet.
  out(p) { if (p.ride) this.road.out(p) }

  // ---- The doors in the mountain ----
  doors(dt) {
    const { heart, ages } = this, nobody = { x: 1e6, z: 1e6, foot: 0 }, all = []
    for (const p of this.players.values()) if (!p.game) all.push({ ...p.place, touch: 0 })
    heart.update(dt, nobody, all, this.fleet.list); ages.update(dt, null, all)
    heart.events.length = ages.events.length = 0
  }
  // Which paw is on a plate. That it is open only the referee knows.
  touches(p, n) {
    const { heart } = this, on = PLATES.findIndex(q => heart.by(p.place, q))
    if (!n || on < 0) return n === 3 && heart.time < heart.until ? 3 : 0
    if (on === 2) { if (n === 3) this.opens(); return n }
    // Pages see each other a little late, so a plate counts a little longer here.
    this.plates[on] = heart.time + 1
    if (this.plates[0] > heart.time && this.plates[1] > heart.time) this.opens()
    return heart.time < heart.until ? 3 : on + 1
  }
  opens() {
    const { heart } = this
    if (heart.until - heart.time > 40) return
    heart.opens(); this.plates = [0, 0]
    this.all({ t: 'door', left: heart.until - heart.time })
  }
  basins() {
    const held = BASINS.map(() => null)
    for (const o of this.changed.values()) {
      if (o.k !== LIES) continue
      const n = BASINS.findIndex(b => abs(o.at.x - b.x) < b.half + 0.05 && abs(o.at.z - b.z) < b.half + 0.05 && o.at.y > b.y - 0.1 && o.at.y < b.y + 0.7)
      if (n >= 0) held[n] = held[n] ? 'too much' : KINDS[o.kind].name.toLowerCase()
    }
    return held
  }

  // ---- What the others see of it ----
  picture(p, bytes, now) {
    const a = numbers(bytes.subarray(4))
    if (!a || a.length !== Object.keys(AT).length || !finite(...a)) return this.strikes(p, 'nonsense')
    if (now - p.seen < 0.03) return true
    p.seen = now; p.moves = 0
    this.places(p, a, now)
    p.picture = a
    this.shown(p)
    return true
  }
  // Where it says it is only stands when that is so, and it sits only where it has a seat.
  places(p, a, now) {
    // Once around the world is the same place, but the others want it on this side.
    a[AT.x] = nearest(a[AT.x], p.place.x); a[AT.z] = nearest(a[AT.z], p.place.z)
    // Measured as the others will see it: numbers too large for that are no place on any side.
    const { w } = p, off = hypot(a[AT.x] - p.place.x, a[AT.foot] - p.place.foot, a[AT.z] - p.place.z), limp = w.tumble || w.dive || a[AT.down] || a[AT.sky]
    if (p.seat && !p.queue.length) this.seats.shows(p, a, now)
    else if (p.ride) { if (off > 9) this.stands(a, p.place) } else if (off > (limp ? 3 : 0.35 + this.ahead(p))) this.stands(a, p.place)
    a[AT.car] = p.ride ? p.ride.i + 1 : 0; a[AT.seat] = p.ride ? p.ride.seat : 0
    if (!p.seat) a[AT.chair] = 0
    this.cords.shows(p, a)
    a[AT.touch] = this.touches(p, a[AT.touch])
    p.view = { x: a[AT.x], foot: a[AT.foot], z: a[AT.z] }
  }
  stands(a, { x, foot, z }) { a[AT.x] = x; a[AT.foot] = foot; a[AT.z] = z }
  shown(p) {
    // Whoever hides is a thing for all others, see hide.js.
    if (this.hide.veils(p)) return
    const frame = thin(p.picture, 4); frame[0] = PICTURE; frame[1] = p.no
    p.count = (p.count ?? 0) + 1
    // Of those far away one hears a little less.
    for (const o of this.players.values()) if (o !== p && (apart(o.view ?? o.place, p.view) < RULES.sees || (p.count + o.no) % 3 === 0)) this.tell(o.id, frame)
  }
  // Who walks but shows nothing is shown all the same, where it is.
  shows(p, now) {
    if (p.moves < 1 || now - p.seen < 1.5) return
    p.picture ??= new Float32Array(Object.keys(AT).length)
    this.stands(p.picture, p.place); p.picture[AT.t] += now - p.seen; p.picture[AT.car] = p.ride ? p.ride.i + 1 : 0; p.picture[AT.seat] = p.ride ? p.ride.seat : 0
    p.seen = now; p.moves = 0; p.view = { ...p.place }
    this.note(p, 'hides'); this.shown(p)
  }
}
