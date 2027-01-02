import './older.js'
import { MOST, plain } from './game/friends.js'
import { tidy, without } from './character/looks.js'

// Players find each other through public Nostr relays and then talk directly, browser to
// browser (WebRTC, by the library Trystero). There is no server of our own and no account.
// Everybody first tries valley 1; where ten play already, the next valley is tried.
// The number goes up when old and new pages would no longer understand each other.
const GAME = 'sunvale-huahua-valley-16', VALLEYS = 6, LOST = 5000, APART = 180000

export class Net {
  // `on` is called with what happens: status(text), come(id), hello(id, card), gone(id),
  // sound(id, stream) and heard(kind, id, data).
  constructor(on, room = '') {
    this.on = on; this.fixed = room; this.valley = 1
    this.id = ''; this.card = null; this.stream = null
    this.room = null; this.friends = new Set(); this.sends = {}; this.state = 'alone'
  }
  get size() { return this.friends.size + 1 }
  say(state) { this.state = state; this.on.status(state) }
  async open(card) {
    this.card = card
    this.say('looking')
    try {
      this.lib ??= await import('@trystero-p2p/nostr')
      await this.enter()
    } catch (error) { console.warn('Playing alone:', error); this.say('offline') }
  }
  async enter() {
    const full = () => { if (!this.fixed && this.valley < VALLEYS) { this.valley++; this.leave().then(() => this.enter()).catch(() => this.say('offline')) } else { this.leave(); this.say('full') } }
    const room = this.room = this.lib.joinRoom({ appId: GAME, identity: 'none', maxUsers: MOST }, this.fixed ? 'own-' + this.fixed : 'valley-' + this.valley), now = f => (...a) => { if (this.room === room) return f(...a) }
    const since = performance.now()
    room.onError(now(({ code, message }) => {
      if (code === 'room-full') { if (performance.now() - since < 60000) full() } else console.warn('Net:', code, message)
      // Somebody is there, but no way leads from one network to the other. That is not the same as being alone.
      if (code === 'peer-connect-failed' && !this.friends.size) {
        this.say('apart')
        clearTimeout(this.wait); this.wait = setTimeout(now(() => { if (this.state === 'apart') this.say('alone') }), APART)
      }
    }))
    for (const kind of ['card', 'go', 'ride', 'thing', 'bang', 'game']) {
      const action = room.makeAction(kind)
      this.sends[kind] = action.send
      action.onMessage(now((data, { peerId }) => {
        if (!this.friends.has(peerId)) return
        if (kind !== 'card') this.on.heard(kind, peerId, data)
        // Here is no referee who could ask whose a special piece is, so nobody is seen in one.
        else if (data && typeof data === 'object') this.on.hello(peerId, { name: plain(data.name), look: without(tidy(data.look)) })
      }))
    }
    room.onPeerJoin(now(({ peerId }) => {
      if (this.friends.has(peerId) || this.friends.size >= MOST - 1) return
      this.friends.add(peerId)
      this.send('card', this.card, peerId)
      if (this.stream) this.give(this.stream, peerId)
      this.on.come(peerId)
      this.say('together')
    }))
    room.onPeerLeave(now(({ peerId }) => {
      if (!this.friends.delete(peerId)) return
      this.on.gone(peerId)
      this.say(this.friends.size ? 'together' : 'alone')
    }))
    room.onPeerStream(now((stream, { peerId }) => { if (this.friends.has(peerId)) this.on.sound(peerId, stream) }))
    this.id = (await room.getSelf()).peerId
    setTimeout(now(() => { if (this.state === 'looking') this.say('alone') }), LOST)
  }
  leave() {
    const { room } = this
    this.room = null
    for (const id of this.friends) this.on.gone(id)
    this.friends.clear()
    return Promise.resolve(room?.leave()).catch(() => {})
  }
  // To one friend, or to all of them. What gets lost is sent again soon enough.
  send(kind, data, to) {
    if (!this.room || !this.friends.size || to && !this.friends.has(to)) return
    Promise.resolve(this.sends[kind](data, to ? { target: to } : undefined)).catch(() => {})
  }
  tell(card) { this.card = card; this.send('card', card) }
  give(stream, to) { try { Promise.all([this.room.addStream(stream, to ? { target: to } : undefined)].flat()).catch(() => {}) } catch { /* that friend just left */ } }
  // The microphone, once the player allows it.
  speak(stream) { this.stream = stream; if (this.room && this.friends.size) this.give(stream) }
}

// The player's own voice. Switched off, only silence leaves this computer.
export class Mic {
  constructor() { this.on = false; this.stream = null; this.loud = 0; this.asking = false }
  async start() {
    if (this.asking) return this.on
    if (this.stream) { this.toggle(true); return true }
    if (!navigator.mediaDevices?.getUserMedia) return false
    this.asking = true
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      this.on = true
      return true
    } catch { return false } finally { this.asking = false }
  }
  toggle(on = !this.on) {
    this.on = on && !!this.stream
    for (const track of this.stream?.getAudioTracks() ?? []) track.enabled = this.on
  }
  // How loud the player talks, 0..1, for the mouth of the dog.
  hear() {
    if (!this.on) return this.loud = 0
    if (!this.meter) {
      const ctx = new AudioContext()
      this.meter = ctx.createAnalyser(); this.meter.fftSize = 512; this.data = new Float32Array(512)
      ctx.createMediaStreamSource(this.stream).connect(this.meter)
      ctx.resume().catch(() => {})
    }
    this.meter.getFloatTimeDomainData(this.data)
    const now = Math.sqrt(this.data.reduce((sum, v) => sum + v * v, 0) / 512), aim = Math.min(1, Math.max(0, now - 0.012) * 11)
    this.loud += (aim - this.loud) * (aim > this.loud ? 0.5 : 0.18)
    return this.loud = this.loud < 0.02 ? 0 : this.loud
  }
}
