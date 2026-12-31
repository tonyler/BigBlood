import { RADIO } from '../src/game/kinds.js'
import { AT } from '../src/game/friends.js'

// Who may hear whom. Sound goes from browser to browser and never through here; the referee only says which two pages
// may have a line for it, and carries the few words they need to find each other. So nobody far away can listen, and
// a page learns the address of another computer only when the two dogs are close.
const { abs, min } = Math
export const VOICES = {
  // A voice is silent from 18 metres on (sound.js). Two dogs that run at each other close 8 metres in about a second,
  // which is what two browsers need to find each other; and nobody who walks along a border goes in and out.
  near: 26, far: 32,
  air: 4,                              // seconds a radio keeps the line after the last word, for the answer
  rest: 10,                            // seconds a microphone still counts after it was switched off
  sdp: 3600, way: 400, ways: 40,       // letters in an offer, letters in a way to a computer, and how many of those
  often: 20, most: 150,                // words a second from one page, and how many at once
  again: 5, long: 120                  // seconds until two that found no way try again, doubled every time, and the longest
}
const text = (v, most) => typeof v === 'string' && v.length <= most

export class Voices {
  constructor(judge) { this.judge = judge; this.pairs = new Map(); this.count = 0; this.beat = 0; this.poor = new Map() }
  key(a, b) { return a.id < b.id ? a.id + b.id : b.id + a.id }
  // A page that can do it says whether its player's microphone is on. All others are left alone, and so is whoever wants no
  // voices from nearby (`null`).
  mic(p, on, now) {
    if (on === null) { if (p.voice) { this.parts(p); p.voice.on = false; p.voice.shut = true } return true }
    if (typeof on !== 'boolean') return this.judge.strikes(p, 'nonsense')
    if (p.voice?.on && !on) p.voice.off = now
    p.voice = { off: -1e9, words: VOICES.most, at: now, ...p.voice, on, shut: false }
    return true
  }
  // Four times a second.
  step(now) {
    if (this.beat++ % 5) return
    const all = [...this.judge.players.values()].filter(p => p.voice && !p.voice.shut), live = p => p.voice.on || now - p.voice.off < VOICES.rest
    if (!this.pairs.size && !all.some(p => p.voice.on)) return
    // In the Town Howl everybody hears the stage and nobody the neighbour, see stage.js.
    const radios = new Set(), hall = new Set(all.filter(p => this.judge.stage.inside(p)))
    // A voice would give away who hides, and already that there is somebody to talk to.
    const veiled = new Set(all.filter(p => this.judge.hide.veils(p)))
    for (const o of this.judge.changed.values()) if (o.kind === RADIO) radios.add(this.judge.has(o))
    // As in company.js: who has a radio hears whoever speaks into one.
    const speaks = p => p.voice.on && radios.has(p.id) && p.picture?.[AT.held] === RADIO && p.picture[AT.on] > 0
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], key = this.key(a, b), pair = this.pairs.get(key), p = a.place, q = b.place
      const air = radios.has(a.id) && radios.has(b.id) && (speaks(a) || speaks(b)), on = (live(a) || live(b)) && !hall.has(a) && !hall.has(b) && !veiled.has(a) && !veiled.has(b)
      const close = this.judge.gap(p, q) < (pair ? VOICES.far : VOICES.near)
      if (pair && air) pair.air = now
      if (pair ? !on || !close && now - pair.air > VOICES.air : on && (close || air) && !(this.poor.get(key)?.until > now)) if (pair) this.cuts(key); else this.joins(key, a, b, air ? now : -1e9)
    }
    for (const [key, { until }] of this.poor) if (now > until + VOICES.long) this.poor.delete(key)
  }
  joins(key, a, b, air) {
    const n = ++this.count
    this.pairs.set(key, { a: a.id, b: b.id, n, air, said: new Set(), ways: { [a.id]: 0, [b.id]: 0 } })
    // Only one of the two makes an offer, so they never talk at the same time.
    this.judge.tell(a.id, { t: 'voice', id: b.id, n, on: true, first: true }); this.judge.tell(b.id, { t: 'voice', id: a.id, n, on: true, first: false })
  }
  // Both are told. One of them may be a page that does not listen; the other one stops all the same.
  cuts(key) {
    const { a, b, n } = this.pairs.get(key)
    this.pairs.delete(key)
    this.judge.tell(a, { t: 'voice', id: b, n, on: false }); this.judge.tell(b, { t: 'voice', id: a, n, on: false })
  }
  parts(p) { for (const [key, { a, b }] of this.pairs) if (a === p.id || b === p.id) this.cuts(key) }
  leaves(p) { this.parts(p); p.voice = null; for (const key of this.poor.keys()) if (key.includes(p.id)) this.poor.delete(key) }
  // An offer, an answer or a way to a computer, for the other one of a pair and for nobody else.
  says(p, { to, n, d, poor }, now) {
    const { judge } = this
    if (!text(to, 40) || !Number.isInteger(n) || !(poor === true || d && typeof d === 'object')) return judge.strikes(p, 'nonsense')
    const { voice } = p, other = judge.players.get(to), key = other && this.key(p, other), pair = this.pairs.get(key)
    if (!voice || !pair || pair.n !== n || other === p) { judge.note(p, 'voice refused'); return true }
    voice.words = min(VOICES.most, voice.words + (now - voice.at) * VOICES.often); voice.at = now
    if (voice.words < 1) { judge.note(p, 'voice too often'); return true }
    voice.words--
    if (poor) {
      const wait = min(VOICES.long, (this.poor.get(key)?.wait ?? VOICES.again / 2) * 2)
      this.poor.set(key, { wait, until: now + wait }); this.cuts(key); return true
    }
    let word = null
    if (d.type !== undefined) {
      if (d.type !== (p.id === pair.a ? 'offer' : 'answer') || !text(d.sdp, VOICES.sdp)) return judge.strikes(p, 'nonsense')
      if (pair.said.has(d.type)) { judge.note(p, 'voice refused'); return true }
      pair.said.add(d.type); word = { type: d.type, sdp: d.sdp }
    } else {
      if (!text(d.c, VOICES.way) || !(d.m === null || text(d.m, 16)) || !(Number.isInteger(d.l) && abs(d.l) < 8)) return judge.strikes(p, 'nonsense')
      if (++pair.ways[p.id] > VOICES.ways) { judge.note(p, 'voice too often'); return true }
      word = { c: d.c, m: d.m, l: d.l }
    }
    judge.tell(to, { t: 'voice', id: p.id, n, d: word })
    return true
  }
}
