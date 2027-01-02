import { Mail } from '../src/game/mail.js'
import { Race } from '../src/game/race.js'
import { Slide } from '../src/game/sled.js'
import { does, state } from '../src/game/steps.js'
import { Trail, mark, wrap } from '../src/game/trail.js'
import { RUNS } from '../src/world/mailruns.js'
import { MAPS } from '../src/world/race.js'
import { SLOPES } from '../src/world/slopes.js'

// The kart races at the referee. A page sends what its driver asks for, tick by tick, as in any other ride;
// here the same ticks are driven on the same track, with the same dogs of the village against it. So the
// start, the laps, the time and the place are what came out here, and no page can say them.
const { hypot } = Math
const KART = 4, TELL = 3                 // what a picture of a kart begins with; ticks between two of them
export const RACES = {
  off: 0.05,                             // metres a page may differ before it is put right
  bumped: 1.2, gap: 0.25, long: 1        // just after it touched somebody: metres, seconds between two corrections, and for how long
}

// A player's own running of a race, on tracks that are there for all. Nobody looks on, so nothing is posed. The sleds and the mail planes are a race too.
export function raced(world, Kind = Race) {
  const race = new Kind({ guest: null, guests: null, place(w) { [w.x, w.foot, w.z] = w.ride.car.spot(...w.ride.car.seats[0]) } })
  race.built = world.tracks ??= new Map(); race.blind = true
  return race
}
// To lay out a track takes a tenth of a second. So it is done one after the other, before anybody asks.
export function lays(world, pause = 200) {
  const race = raced(world), slide = raced(world, Slide), mail = raced(world, Mail), left = [...MAPS, ...SLOPES, ...RUNS], next = () => { const map = left.shift(); (map.downhill ? slide : map.mail ? mail : race).get(map); if (left.length) wait() }, wait = () => { const t = setTimeout(next, pause); t.unref?.() }
  wait()
}

export class Races {
  constructor(judge) { this.judge = judge }
  seat(p) { const game = this.judge.games.of(p); if (game?.kart) game.seat(p.w) }
  // One tick of one racer, whatever else it says it does.
  once(p, s, now) {
    const { judge } = this, { w, game } = p, { plays: g } = game, { kart } = g, x = w.x, z = w.z
    // In the Fetch Cup all who drive are on one pitch, see fetch.js.
    if (!g.round) this.sees(p)
    does(w, s, null, g)
    for (const k of g.karts()) k.events.length = 0
    judge.games.after(p, now)
    p.moves += Math.min(1, hypot(w.x - x, w.z - z))
    p.place.x = w.x; p.place.foot = w.foot; p.place.z = w.z
    if (game.together && !g.round) this.tells(p)
    if (!s.claim || s.era !== p.era) return
    const off = hypot(s.claim[0] - kart.x, s.claim[1] - kart.y, s.claim[2] - kart.z)
    p.off = Math.max(p.off ?? 0, off)
    if (off <= RACES.off) return
    // Two who push each other are each a little late for the other. That is put right as well, but not with every tick.
    if (off < RACES.bumped && g.now - g.touched < RACES.long) { if (now - (p.nudged ?? 0) < RACES.gap) return; p.nudged = now }
    // On a pitch the ball waits for the ticks that are on their way, so none of them is thrown away.
    if (g.round && off < 4) { judge.soft(p, p.next, { state: state(w), g: judge.games.kept(p) }); return }
    judge.fix(p, 'place', off)
  }
  // The karts it can touch: of all who are on this track with it.
  sees(p) {
    const { game } = p, { trails } = game.plays
    if (!game.together) { if (trails.size) trails.clear(); return }
    const { players } = this.judge
    let n = 0
    for (const o of players.values()) if (o !== p && o.trail && o.game?.together && o.game.map === game.map && o.game.night === game.night) { trails.set(o.id, o.trail); n++ } else if (trails.has(o.id)) trails.delete(o.id)
    if (trails.size > n) for (const id of trails.keys()) if (!players.has(id)) trails.delete(id)
  }
  tells(p) {
    const { game } = p, { now, kart } = game.plays
    if (p.rowed !== game) { p.rowed = game; p.trail = new Trail(); p.row = 0 }
    if (++p.row % TELL) return
    const row = mark(kart), bytes = wrap(KART, p.no, now, row)
    p.trail.add(now, row)
    for (const o of this.judge.games.with(game)) if (o !== p) this.judge.tell(o.id, bytes)
  }
  // Which one it is by its time; whoever came in before but was slower is told that its place is another one.
  places(p) {
    const { game } = p, { plays: g } = game
    if (g.live) return this.points(p)
    if (!game.together) return 1 + g.racers.filter(r => r.done && r.time < g.over).length
    const round = this.judge.games.with(game).filter(o => o.game.round === game.round), all = round.filter(o => o.game.phase === 'done').sort((a, b) => a.game.plays.over - b.game.plays.over)
    all.forEach((o, i) => { if (o !== p) this.judge.tell(o.id, { t: 'over', q: o.asked, time: o.game.plays.over, place: i + 1 }) })
    return round.length > 1 ? 1 + all.indexOf(p) : 0
  }
  // Where the most points win: also those still on their way count with what they have by now.
  points(p) {
    const { game } = p, { plays: g } = game, has = ({ game: { plays } }) => plays.over ?? plays.time
    if (!game.together) return 1 + g.rivals().filter(r => r.time > g.over).length
    const round = this.judge.games.with(game).filter(o => o.game.round === game.round), place = o => 1 + round.filter(q => has(q) > has(o)).length
    for (const o of round) if (o !== p && o.game.phase === 'done') this.judge.tell(o.id, { t: 'over', q: o.asked, time: o.game.plays.over, place: place(o) })
    return round.length > 1 ? place(p) : 0
  }
}
