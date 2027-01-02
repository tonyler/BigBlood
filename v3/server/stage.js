import { RATE, SAMPLES, sounds } from '../src/audio/packets.js'
import { houseAt } from '../src/world/plan.js'

// The Town Howl: a talk in front of everybody. Who is in the hall hears whoever may speak, all of them equally well,
// and nobody else; how far away one sits is nothing there. Whoever goes up first while the stage is free is the host.
// Everybody who is up there may invite anybody in the hall. The others listen from their seats, raise a paw and wait until
// the host lets them speak. While a quiz is on (quiz.js) there is no talk, and only who hosts the quiz may go up.
// The sound comes through here, not from browser to browser: only so the right to speak is more than a wish,
// a speaker sends it once however many listen, and no page learns the address of another computer.
const { min, max } = Math
export const STAGE = {
  word: 3,                             // of those below may speak at the same time
  away: 25,                            // seconds the talk waits for a host who got up or lost the line
  still: 600,                          // seconds without a word from the stage, and somebody else may have it
  often: RATE / SAMPLES * 1.08, most: 14, // packets a second from one page, and how many at once after the line stood still
  words: [12, 4]                       // how many wishes at once, and how many more in a second
}
const DEEDS = ['hand', 'down', 'no', 'give', 'take', 'up', 'off', 'host', 'end']

export class Stage {
  constructor(judge) { this.judge = judge; this.beat = 0; this.told = ''; this.clear() }
  clear() { this.host = null; this.asked = new Set(); this.hands = []; this.word = []; this.up = new Map(); this.gone = this.heard = 0 }
  // Who hides is nowhere, for the hall as well.
  inside(p) { return !p.ride && !p.game && !this.judge.hide.veils(p) && houseAt(p.place.x, p.place.z, p.place.foot)?.key === 'townhall' }
  chair(p) { return p.seat && Number.isInteger(p.seat.i) ? p.spots.seats[p.seat.i].panel : undefined }
  below(p) { return !!p?.seat && this.inside(p) && this.chair(p) === undefined }
  speaks(p) { return this.inside(p) && (this.up.has(p.id) || this.word.includes(p.id)) }

  // Why this dog may not have that chair, or nothing. One goes up from anywhere in the hall.
  bars(p) {
    const { quiz, night } = this.judge
    if (!this.inside(p)) return 'too far'
    // On a Cup Night its host goes up first, and asks up whom it likes.
    return quiz.phase ? quiz.by === p.id ? '' : 'a quiz is on' : !this.host && night.on && night.by !== p.id ? 'a cup night is on' : !this.host || this.host === p.id || this.asked.has(p.id) ? '' : 'not asked up'
  }
  // Somebody took a chair or got up from one, wherever it stands.
  moved(p, now) {
    if (this.chair(p) === undefined) { if (this.up.delete(p.id)) { this.asked.delete(p.id); this.tells() } return }
    if (this.up.has(p.id)) return
    if (!this.judge.quiz.phase) this.host ??= p.id
    this.up.set(p.id, now); this.lowers(p.id); this.word = this.word.filter(id => id !== p.id); this.heard = now
    this.tells()
  }
  lowers(id) { this.hands = this.hands.filter(o => o !== id) }
  leaves(p) { this.up.delete(p.id); this.lowers(p.id); this.word = this.word.filter(id => id !== p.id); this.tells() }
  // Off the chair, back to where it came from. Its page is told as for any other seat.
  brings(id) { const p = this.judge.players.get(id); this.asked.delete(id); if (p && this.up.has(id)) this.judge.fix(p, '', 0, true) }
  ends() { const all = [...this.up.keys()]; this.clear(); for (const id of all) { this.up.set(id, 0); this.brings(id) } this.clear() }

  // What a player wants. Whoever is up may invite; most of the rest only the host may.
  asks(p, m, now) {
    const { judge } = this, { do: deed, id } = m, host = !!this.host && p.id === this.host, up = host || !!this.host && this.up.has(p.id)
    if (!DEEDS.includes(deed) || !(id === undefined || typeof id === 'string' && id.length <= 40)) return judge.strikes(p, 'nonsense')
    if (!judge.spares(p, 'stage', now)) { judge.note(p, 'too many words'); return true }
    const o = judge.players.get(id), here = !!o && o !== p && this.inside(o)
    if (deed === 'hand') { if (this.host && this.below(p) && !this.hands.includes(p.id) && !this.word.includes(p.id)) this.hands.push(p.id) }
    else if (deed === 'down') { this.lowers(p.id); this.word = this.word.filter(o => o !== p.id) }
    else if (deed === 'no') this.asked.delete(p.id)
    else if (deed === 'up' && up) { if (here && !this.up.has(id)) { this.lowers(id); this.asked.add(id) } }
    else if (deed === 'take' && up && !host) this.asked.delete(id)
    else if (!host) { judge.note(p, 'stage: not the host'); return true }
    else if (deed === 'end') this.ends()
    else if (deed === 'give') { if (here && this.below(o) && !this.word.includes(id) && this.word.length < STAGE.word) { this.lowers(id); this.word.push(id) } }
    else if (deed === 'take') { this.lowers(id); this.word = this.word.filter(o => o !== id); this.asked.delete(id) }
    else if (deed === 'off') { if (o !== p) this.brings(id) }
    else if (deed === 'host' && here && this.up.has(id)) { this.asked.add(p.id); this.host = id }
    this.tells()
    return true
  }
  // Sixty thousandths of a second of somebody's voice, for all others in the hall.
  sounds(p, bytes, now) {
    const { judge } = this
    if (!sounds(bytes)) return judge.strikes(p, 'nonsense')
    // The word may have been taken while this was under way: that is no fault.
    if (!this.speaks(p)) { judge.note(p, 'stage: not its turn'); return true }
    const s = p.sound ??= { left: STAGE.most, at: now }
    s.left = min(STAGE.most, s.left + max(0, now - s.at) * STAGE.often); s.at = now
    if (s.left < 1) { judge.note(p, 'stage: too much sound'); return true }
    s.left--
    const all = Uint8Array.from(bytes); all[1] = p.no; this.heard = now
    for (const o of judge.players.values()) if (o !== p && this.inside(o)) judge.tell(o.id, all)
    return true
  }
  // Four times a second.
  step(now) {
    if (this.beat++ % 5 || !this.host) return
    // Whoever hides is not there for anybody.
    const { players, naps, hide } = this.judge, here = id => players.has(id) && !hide.veils(players.get(id)) || [...naps.values()].some(n => n.p.id === id)
    this.hands = this.hands.filter(id => this.below(players.get(id))); this.word = this.word.filter(id => this.below(players.get(id)))
    for (const id of this.asked) if (!here(id)) this.asked.delete(id)
    // A host who is gone leaves the talk to whoever has been up there longest.
    if (this.up.has(this.host)) this.gone = 0; else this.gone ||= now
    if (now - this.heard > STAGE.still) this.ends()
    else if (this.gone && now - this.gone > STAGE.away) { this.gone = 0; const [next] = this.up.keys(); if (next) this.host = next; else this.ends() }
    this.tells()
  }
  // How it stands, in the order of the chairs.
  state() {
    const up = Array(6).fill(0)
    for (const id of this.up.keys()) { const p = this.judge.players.get(id), i = p && this.chair(p); if (i !== undefined) up[i] = id }
    return { t: 'stage', host: this.host, up, asked: [...this.asked], word: this.word, hands: this.hands }
  }
  tells() { const m = this.state(), said = JSON.stringify(m); if (said !== this.told) { this.told = said; this.judge.all(m) } }
  greets(p) { if (this.host || this.up.size) this.judge.tell(p.id, this.state()) }
}
