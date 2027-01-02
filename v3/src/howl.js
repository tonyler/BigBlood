import { houseAt } from './world/plan.js'
import { Voicebox } from './audio/hall.js'
import { Quiz } from './quiz.js'

// The Town Howl from this player's side. Whoever finds the stage free chooses what it shall be, a talk or a quiz, and from
// then on sees only what belongs to that: who hosts, who is on the stage, who has a paw up, or what is asked. The referee decides all of it (server/stage.js); this only asks, listens and shows.
const FREE = { host: null, up: [0, 0, 0, 0, 0, 0], asked: [], word: [], hands: [] }
const FIRST = [2, 3, 1, 4, 0, 5]        // the middle of the stage is taken first
const WAIT = 1500                       // milliseconds until a wish without an answer may be said again

export class Howl {
  constructor(company, box = new Voicebox(bytes => company.net.raw(bytes))) {
    Object.assign(this, { company, box, now: FREE, inside: false, wished: '', until: 0 }); this.quiz = new Quiz(this)
    this.chairs = company.spots.seats.filter(s => s.panel !== undefined).sort((a, b) => a.panel - b.panel)
  }
  // With a new line to the referee nothing is known until it says so.
  begins() { this.quiz.begins(); this.now = FREE; this.wished = ''; this.box.keeps([]); this.sounds() }
  hears(m) { this.now = m; this.wished = ''; this.sounds() }
  get id() { return this.company.net.id }
  get open() { return this.company.boss && this.company.net.up }
  get chair() { return this.company.walker.ride?.chair ?? null }
  get panel() { return this.chair?.panel !== undefined }
  get below() { return this.inside && !!this.chair && !this.panel }
  get hosts() { return !!this.now.host && this.now.host === this.id }
  get raised() { return this.now.hands.includes(this.id) }
  get worded() { return this.now.word.includes(this.id) }
  get asked() { return this.inside && !!this.now.host && this.now.asked.includes(this.id) && !this.panel }
  // Whoever is up may invite the others.
  get invites() { return !!this.now.host && (this.hosts || this.panel) }
  // Nothing is on, and this player may choose what it shall be.
  get free() { return this.open && this.inside && !this.now.host && !this.quiz.on && !this.barred }
  // During a Cup Night the stage belongs to its host, and at the end to the winners.
  get barred() { const { night } = this.company; return !!night?.on && !night.leads }
  // The right to be heard by the whole hall.
  get speaks() { return this.inside && (this.worded || this.panel && this.now.up.includes(this.id)) }
  // The same for another quiz, when one's own is over.
  get may() { return this.free || this.quiz.leads && this.quiz.now.phase === 'end' }
  name(id) { return id === this.id ? 'You' : this.company.get(id)?.name || 'Somebody' }
  loud(id) { return id === this.id ? this.speaks && this.company.mic.loud > 0.06 : this.box.speaking(id) }
  // Everybody in the hall but those on the stage.
  get listening() { return this.company.friends.filter(f => f.hall && !this.now.up.includes(f.id)).length + (this.inside && !this.panel ? 1 : 0) }

  wants(deed, id) {
    const wish = deed + (id ?? ''), t = Date.now()
    if (!this.open || wish === this.wished && t < this.until) return
    this.wished = wish; this.until = t + WAIT
    this.company.net.raw(JSON.stringify({ t: 'stage', do: deed, id }))
  }
  // Why the stage is closed to this player, or nothing.
  bars() {
    const { now, quiz } = this
    if (!this.open) return 'Without a connection nobody would hear you up there. Come back when the line is good again.'
    if (quiz.on && !quiz.leads) return `${this.name(quiz.now.by)} has a quiz on. Take a seat and play along.`
    if (now.host && !this.hosts && !now.asked.includes(this.id)) return `${this.name(now.host)} has the stage. Take a seat, and raise a paw if you want to say something. Everybody up there can invite you.`
    if (this.barred && !now.host) return 'A Cup Night is on. The stage is for its host, and for the winners at the end.'
    return this.empty() ? '' : 'All six armchairs are taken.'
  }
  empty() { const i = FIRST.find(i => !this.now.up[i] && !this.company.spots.taken(this.chairs[i])); return this.chairs[i] ?? null }
  // The referee hears of it before the dog is up there, or the way would look like a jump.
  goes() { const { spots, walker, caller } = this.company; spots.sit(walker, this.empty()); caller?.look(); spots.there(walker) }
  // One key for the paw: down below it goes up and down again, and the host lets whoever waited longest speak. In a quiz
  // it takes its host on, and while nothing is on it opens the choice, see main.js.
  key() {
    const { now, quiz } = this
    if (quiz.on) quiz.goes()
    else if (this.asked) this.wants('no')
    else if (this.hosts && this.panel) { if (now.word.length) this.wants('take', now.word[0]); else if (now.hands.length) this.wants('give', now.hands[0]) }
    else if (this.below && now.host) this.wants(this.raised || this.worded ? 'down' : 'hand')
    else if (this.below && this.free) this.chooses()
  }
  chooses() {}
  // What that key would do now, in words.
  get does() {
    const { now, quiz } = this
    if (quiz.on) return quiz.step
    if (this.asked) return 'no thanks'
    if (this.hosts && this.panel) return now.word.length ? `thank ${this.name(now.word[0])}` : now.hands.length ? `let ${this.name(now.hands[0])} speak` : ''
    return this.below && now.host ? this.worded ? 'I am done' : this.raised ? 'paw down' : 'raise a paw' : this.below && this.free ? 'hold a talk or a quiz' : ''
  }
  // A packet of somebody's voice.
  packet(id, bytes) { const f = this.company.get(id); if (this.inside && f) this.box.hears(id, bytes, f.muted ? 0 : 1) }
  sounds() {
    const { company: { mic }, now } = this
    this.box.keeps(this.inside ? [...now.up, ...now.word] : [])
    this.box.speak(mic.stream, this.speaks && mic.on && this.open)
  }
  // Every frame, before the voices outside are set: in here there are none.
  update() {
    const { walker: w, friends } = this.company, home = (x, z, foot) => houseAt(x, z, foot)?.key === 'townhall'
    const was = this.inside
    this.inside = !w.ride?.car && home(w.x, w.z, w.foot)
    if (this.inside && !was) this.box.wakes()
    for (const f of friends) { f.hall = f.here && !f.car && home(f.x, f.z, f.foot); f.paw = f.hall && this.now.hands.includes(f.id) }
    this.sounds()
  }
}
