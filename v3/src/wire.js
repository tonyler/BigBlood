import { plain, thick } from './game/friends.js'
import { DOGS, SPEAKS } from './game/steps.js'
import { STAMP } from './game/stamp.js'
import { tidy } from './character/looks.js'
import { Voices } from './voices.js'
import { SOUND } from './audio/packets.js'
import { BALL } from './game/own.js'

// Playing with a referee (server/): one line to one server, and all that players tell each other goes
// over it. For the game it is used like the net in net.js. While the line is down one plays on alone,
// and it is tried again; the referee keeps the place for a minute.
const BYTES = { go: 2, ride: 3 }, KART = 4, AGAIN = [1, 2, 4, 8, 15], PING = 2000, MUTE = 6
export const JUDGE = 'referee'                   // what it calls itself where a player's id could stand
const day = () => Date.now() / 1000

export class Wire {
  // `on` as in net.js, and `begins(you)`, `fix(m)`, `truth(things)`, `door(seconds)`, `over(m)`: the result of a mini game, from the referee.
  constructor(on, { at, ask = '' }, Line = globalThis.WebSocket) {
    Object.assign(this, { on, at, ask, Line, boss: true, id: '', key: '', valley: 1, card: null, stream: null, line: null, state: 'alone', friends: new Set(), names: new Map(), tries: 0, open_: false })
    this.voices = new Voices(m => this.raw(JSON.stringify(m)), (id, stream) => on.sound(id, stream)); this.heard = 0
    this.lag = 0; this.ahead = 0; this.best = 1e9        // seconds to the referee and back; how far its clock is ahead of this one
  }
  get size() { return this.friends.size + 1 }
  get up() { return this.id !== '' && this.line?.readyState === 1 }
  now() { return day() + this.ahead }
  say(state) { this.state = state; this.on.status(state) }
  open(card) { this.card = card; this.open_ = true; this.say('looking'); this.dial(); return Promise.resolve() }
  dial() {
    const { Line } = this, more = new URLSearchParams(this.ask)
    clearTimeout(this.wait)
    more.set('v', SPEAKS); more.set('s', STAMP); more.set('name', this.card.name); if (this.key) more.set('key', this.key)
    let line
    try { line = new Line(this.at + '?' + more) } catch { this.lost(null, 0); return }
    this.line = line
    line.binaryType = 'arraybuffer'
    line.onmessage = ({ data }) => { if (this.line === line) typeof data === 'string' ? this.hears(JSON.parse(data)) : this.sees(new Uint8Array(data)) }
    line.onclose = ({ code }) => { if (this.line === line) this.lost(line, code) }
  }
  lost(line, code) {
    clearInterval(this.pings)
    this.line = null; this.id = ''
    this.empty(); this.on.lost?.()
    if (!this.open_) return
    // Of two that do not fit the referee may be the older one: then it is made new in a moment.
    if (code === 4001) { this.say('old'); this.wait = setTimeout(() => this.dial(), 45000); return }
    if (code === 1013) { this.say('full'); this.wait = setTimeout(() => this.dial(), 20000); return }
    // A new version of the referee goes on (server/gate.js): it is there already. Not all in the same moment.
    if (code === 1012) { this.say('looking'); this.wait = setTimeout(() => this.dial(), 100 + Math.random() * 300); return }
    this.say('offline')
    this.wait = setTimeout(() => this.dial(), AGAIN[Math.min(this.tries++, AGAIN.length - 1)] * 1000)
  }
  empty() { this.voices.shuts(); for (const id of [...this.friends]) this.drops(id) }
  drops(id) { if (!this.friends.delete(id)) return; for (const [no, who] of this.names) if (who === id) this.names.delete(no); this.on.gone(id) }
  // Goes away on purpose.
  leave() {
    this.open_ = false; clearTimeout(this.wait); clearInterval(this.pings)
    const { line } = this
    this.line = null; this.id = this.key = ''
    this.empty()
    try { if (line?.readyState === 1) line.send('{"t":"bye"}'); line?.close() } catch { /* it is gone already */ }
    return Promise.resolve()
  }
  hears(m) {
    const { on } = this
    this.heard = day()
    if (m.t === 'you') {
      this.id = m.id; this.key = m.key; this.valley = m.valley ?? 1; this.tries = this.unheard = 0; this.best = 1e9
      this.ahead = m.now - day()
      this.pings = setInterval(() => this.ping(), PING); this.ping()
      on.begins(m)
      this.send('card', this.card)
      for (const o of m.others) this.meets(o)
      this.voices.begins()
      this.say(this.friends.size ? 'together' : 'alone')
    } else if (m.t === 'voice') this.voices.hears(m)
    else if (m.t === 'come') { this.meets(m); this.say('together') }
    else if (m.t === 'gone') { this.drops(m.id); this.say(this.friends.size ? 'together' : 'alone') }
    else if (m.t === 'say') {
      if (m.k === 'card') { if (this.friends.has(m.id)) on.hello(m.id, { name: plain(m.d.name), look: tidy(m.d.look) }) } else on.heard(m.k, m.id, m.d)
    } else if (m.t === 'echo') this.raw(JSON.stringify({ t: 'echo', n: m.n }))
    else if (m.t === 'pong') {
      this.unheard = 0
      const now = day(), lag = now - m.at
      this.lag = this.lag ? this.lag + (lag - this.lag) * 0.3 : lag
      // The quickest answer tells the time best. A clock is only moved when it is worth it.
      if (lag < this.best - 0.005) { this.best = lag; const ahead = m.now - (m.at + now) / 2; if (Math.abs(ahead - this.ahead) > 0.004) this.ahead = ahead }
    } else on[{ fix: 'fix', truth: 'truth', rope: 'rope', door: 'door', over: 'over', fight: 'fight', tight: 'tight', land: 'land', built: 'built', ride: 'ride', stage: 'stage', quiz: 'quiz', hide: 'hide', props: 'props', sniffed: 'sniffed', sneeze: 'sneeze', pie: 'pie', crumb: 'crumb', fish: 'fish', night: 'night', prize: 'prize' }[m.t]]?.(m)
  }
  meets({ id, no, name, look }) {
    if (this.friends.has(id)) return
    this.friends.add(id); this.names.set(no, id)
    this.on.come(id); this.on.hello(id, { name: plain(name), look: tidy(look) })
  }
  sees(bytes) {
    if (bytes[0] === SOUND) { this.on.speaks(this.names.get(bytes[1]), bytes); return }
    // The ball of the Fetch Cup and all around it, see game/own.js.
    if (bytes[0] === BALL) { this.on.heard('ball', JUDGE, bytes); return }
    const id = this.names.get(bytes[1]) ?? (bytes[1] >= DOGS ? 'crew' + (bytes[1] - DOGS) : JUDGE), kind = bytes[0] === BYTES.go ? 'go' : bytes[0] === KART ? 'kart' : 'ride'
    this.on.heard(kind, id, kind === 'go' ? thick(bytes.subarray(4)) : kind === 'kart' ? bytes : bytes.subarray(4))
  }
  // Whoever gets no answer to so many has no line any more, whatever the browser still believes.
  ping() {
    this.voices.quiet((day() - this.heard) * 1000)
    if (!this.up) return
    if (++this.unheard > MUTE) { const { line } = this; this.lost(line, 0); line.close(); return }
    this.line.send(JSON.stringify({ t: 'ping', at: day() }))
  }
  // The page is looked at again: nobody waits then.
  wakes() { if (this.open_ && !this.line && this.state === 'offline') { this.tries = 0; this.dial() } }
  // What goes to the referee as it is: steps, and how something else begins and ends.
  raw(data) { if (this.up) this.line.send(data) }
  send(kind, data, to) {
    if (!this.up) return
    if (!BYTES[kind]) { this.line.send(JSON.stringify({ t: 'say', k: kind, d: data, to })); return }
    const frame = new Uint8Array(4 + data.byteLength)
    frame[0] = BYTES[kind]; frame.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), 4)
    this.line.send(frame)
  }
  tell(card) { this.card = card; this.send('card', card) }
  // The microphone, once the player allows it. To whom it goes the referee says, see voices.js.
  speak(stream) { this.stream = stream; this.voices.speak(stream) }
}
