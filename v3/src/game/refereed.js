import { Arcade, COUNT, home } from './arcade.js'
import { real } from './steps.js'

// The mini games of a page that is joined to a referee (server/games.js). It asks to begin, to begin
// again and to leave, and shows it at once; who starts when, who is where, who won and in what time is
// what the referee says. A game with `steps` goes tick by tick on both sides, see `does` in steps.js.
// While the line is down one plays on alone, as without a referee, and it does not count for anybody else.
export class Refereed extends Arcade {
  constructor(all) { super(all); this.company = all.company }
  get up() { return this.company.net.up }
  // The game it is in, when that is one the referee judges.
  get judged() { return this.game?.steps ? this.game : null }
  ask(what, more) { this.company.caller.ask({ do: what, ...more }) }
  // The countdown, up to a moment that both sides know.
  counted(until) { this.until = until; this.told = COUNT + 1; this.game.begins = until; this.game.over = null; this.turn('count') }

  play(kind, map, together = false) {
    const { caller, net } = this.company
    if (!this.games[kind].steps) { if (this.judged) { this.leave(); this.events.length = 0 } super.play(kind, map, together); return }
    this.games[kind].seed = caller.asked + 1; this.games[kind].begins = 0; this.games[kind].over = null; this.games[kind].chance = this.chance(net.id)
    caller.flush(); if (this.up) this.left = false
    const at = real(this.walker), first = !this.game
    this.asks = true; super.play(kind, map, together); this.asks = false
    if (first) at.forEach((v, i) => { this.home[i] = v })
    this.ask('play', { kind, key: map.key, together, at: this.at })
  }
  leave() { const { judged } = this; if (judged) { this.company.caller.flush(); this.left = true } super.leave(); this.night = false; if (judged) this.ask('leave') }
  // Back on the line. Whoever left while it was down has left, although the referee could not hear it.
  parts() { const { left } = this; this.left = false; if (left && this.judged) this.leave() }
  again() {
    if (!this.judged) { super.again(); return }
    this.company.caller.flush()
    this.game.seed = this.company.caller.asked + 1; this.game.begins = 0; this.game.over = null
    this.asks = true; super.again(); this.asks = false
    this.ask('again', { at: this.at })
  }
  // Alone it counts at once. With others the referee begins, for all of them.
  start(number) {
    if (!this.judged) { super.start(number); return }
    if (!this.asks && this.up) { this.ask('start'); return }
    super.start(number); this.at = this.until - COUNT; this.counted(this.until)
  }
  // Everybody comes back elsewhere on a wide platform, by the same chance on both sides.
  chance(id) { return dice(id, () => this.game) }
  heard(id, data) { if (id === this.id()) return; super.heard(id, data); if (data?.[0] === 'out') this.game?.gone?.(id) }
  greet() { this.next = 0 }

  // This is how it stands, says the referee: see `keeps` there. Null: it is in no game. Answers which way one looks then, when that is new.
  plays(kept) {
    const { walker } = this
    if (!kept) { if (this.judged) { this.game.leave(walker); home(walker, this.home); this.game = this.map = null; this.kind = ''; this.together = this.night = false; this.turn(''); this.events.push(['leave']); return this.home[3] } return }
    const { kind, key, together, night = 0, yaw, phase, round, until, at, state, more } = kept, game = this.games[kind], map = game.maps.find(m => m.key === key), { phase: was, until: then } = this; let faces
    if (this.game !== game || this.map !== map) {
      this.game?.leave(walker)
      Object.assign(this, { kind, game, map, result: null }); game.chance = this.chance(this.company.net.id)
      game.enter(map, walker); this.events.push(['enter'])
      // Into a game of a Cup Night one is taken, and did not turn towards it itself.
      if (night) faces = yaw
    }
    Object.assign(this, { home: at, together, night: !!night, round }); game.together = together
    game.put(state); Object.assign(game, more)
    if (phase === 'count') { if (was !== 'count' || until !== then) { this.result = null; const { over } = game; this.counted(until); game.over = over } }
    else if (phase !== was && phase !== 'done') { this.result = null; this.turn(phase) }
    return faces
  }
  // The result, as the referee has it.
  over({ q, time, place }) {
    if (q !== this.company.caller.asked || !this.judged) return
    // Somebody who came in later was faster: only the place is another one.
    if (this.phase !== 'done') { this.phase = 'play'; super.finish(time) }
    if (place !== undefined) this.result.place = place
  }
  // What happens in a fight, see `news` in fights.js.
  fight(m) { if (m.q === this.company.caller.asked) this.judged?.news?.(m) }
  finish(value) { if (!this.judged) super.finish(value) }

  update(dt) {
    const { judged: game, up } = this, t = this.now()
    if (!game) { super.update(dt); return }
    this.quiet(t)
    if (this.phase === 'wait') { const ready = this.mates().filter(f => this.others.get(f.id).phase === 'wait').length; if (!ready) this.full = 0; else this.full ||= t }
    if (this.phase === 'count' && this.counts(t)) { this.turn('play'); this.events.push(['go']) }
    if (this.phase !== 'play' || game.over == null) { this.late = 0; return }
    // At the end the referee's word is waited for. When it does not come it saw something else, and says what.
    if (!up) { super.finish(game.over); return }
    this.late += dt
    if (this.late > 1.5) { this.late = -1.5; this.ask('look') }
  }
}
// The same throws for the same player after the same number of falls.
export const dice = (id, game) => k => {
  let s = 2166136261
  for (const c of `${id}/${game().falls}/${k}`) s = Math.imul(s ^ c.charCodeAt(0), 16777619)
  s = Math.imul(s ^ s >>> 15, 2246822519); s = Math.imul(s ^ s >>> 13, 3266489917)
  return ((s ^ s >>> 16) >>> 0) / 4294967296
}
