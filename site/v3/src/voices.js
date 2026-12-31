// Voices when there is a referee: from browser to browser, but only to those it names (server/voices.js). It says
// when a line to somebody is opened and when it is over; this keeps to it, whatever the other page does.
// Every line is made for both directions at once, with nothing on it until the player switches the microphone on.
// So nothing has to be agreed on again later, and as only one of the two makes an offer they cannot get in each other's way.
const STUN = ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302', 'stun:stun.cloudflare.com:3478']
const SLOW = 20000, QUIET = 9000        // milliseconds to find a way to each other; without a word from the referee
const MOST = 3500                       // letters in an offer, see server/voices.js

export class Voices {
  // `send(words)` to the referee; `sound(id, stream)` when somebody may be heard; Peer: what a browser calls RTCPeerConnection.
  constructor(send, sound, Peer = globalThis.RTCPeerConnection) {
    Object.assign(this, { send, sound, Peer, lines: new Map(), track: null, on: false, may: true, begun: false, told: null })
  }
  // A new line to the referee: it knows nothing of this page yet.
  begins() { this.shuts(); this.told = null; this.begun = true; this.tells() }
  // Whoever wants no lines to other players at all is `null` for the referee, like a page that cannot do it.
  tells() { const on = this.may ? this.on : null; if (!this.Peer || this.told === on) return; this.told = on; this.send({ t: 'mic', on }) }
  allow(may) { if (may === this.may) return; this.may = may; if (!may) this.shuts(); if (this.begun) this.tells() }
  // The microphone, once the player allows it, and whether it is on.
  speak(stream) { this.track = stream?.getAudioTracks()[0] ?? null; for (const l of this.lines.values()) this.gives(l) }
  mic(on) { if (on !== this.on) { this.on = on; this.tells() } }
  gives({ way }) { if (this.track && way) way.sender.replaceTrack(this.track).catch(() => {}) }
  hears(m) {
    if (!this.Peer || !this.may) return
    if (m.on === true) { this.opens(m); return }
    const line = this.lines.get(m.id)
    if (!line || line.n !== m.n) return
    if (m.on === false) this.shut(m.id)
    // One word after the other: a way to a computer is worth nothing before the offer.
    else if (m.d) line.does = line.does.then(() => this.lines.get(m.id) === line && this.takes(line, m.d)).catch(() => { if (m.d.type) this.fails(line) })
  }
  opens({ id, n, first }) {
    this.shut(id)
    const peer = new this.Peer({ iceServers: [{ urls: STUN }], bundlePolicy: 'max-bundle' }), line = { id, n, peer, way: null, does: Promise.resolve() }
    this.lines.set(id, line)
    const says = d => { if (this.lines.get(id) === line) this.send({ t: 'voice', to: id, n, d }) }
    line.says = says
    peer.onicecandidate = ({ candidate: c }) => { if (c?.candidate) says({ c: c.candidate, m: c.sdpMid, l: c.sdpMLineIndex ?? 0 }) }
    peer.ontrack = ({ track }) => { if (track.kind === 'audio' && this.lines.get(id) === line && !line.stream) { line.stream = new MediaStream([track]); this.sound(id, line.stream) } }
    peer.onconnectionstatechange = () => { if (peer.connectionState === 'connected') clearTimeout(line.wait); else if (peer.connectionState === 'failed') this.fails(line) }
    line.wait = setTimeout(() => this.fails(line), SLOW)
    if (first) line.does = this.offers(line).catch(() => this.fails(line))
  }
  async offers(line) {
    const { peer } = line
    line.way = peer.addTransceiver('audio', { direction: 'sendrecv' })
    this.plain(line.way); this.gives(line)
    await this.states(line, await peer.createOffer())
  }
  async states(line, words) {
    if (words.sdp.length > MOST) throw new Error('too long')
    // First these words, for the ways to this computer follow as soon as it knows them itself.
    line.says({ type: words.type, sdp: words.sdp })
    await line.peer.setLocalDescription(words)
  }
  async takes(line, d) {
    const { peer } = line
    if (!d.type) { await peer.addIceCandidate({ candidate: d.c, sdpMid: d.m, sdpMLineIndex: d.l }); return }
    await peer.setRemoteDescription(d)
    if (d.type !== 'offer') return
    line.way = peer.getTransceivers().find(t => t.receiver.track.kind === 'audio')
    line.way.direction = 'sendrecv'
    this.plain(line.way); this.gives(line)
    await this.states(line, await peer.createAnswer())
  }
  // Voices need one way of packing sound, not the ten a browser knows. It keeps the offer short.
  plain(way) {
    const all = globalThis.RTCRtpReceiver?.getCapabilities?.('audio')?.codecs.filter(c => c.mimeType === 'audio/opus')
    if (all?.length) try { way.setCodecPreferences(all) } catch { /* then all of them */ }
  }
  // No way leads from here to there. The referee lets both try again later.
  fails(line) { if (this.lines.get(line.id) !== line) return; this.shut(line.id); this.send({ t: 'voice', to: line.id, n: line.n, poor: true }) }
  shut(id) {
    const line = this.lines.get(id)
    if (!line) return
    this.lines.delete(id); clearTimeout(line.wait)
    const { peer } = line
    peer.onicecandidate = peer.ontrack = peer.onconnectionstatechange = null; peer.close()
    if (line.stream) this.sound(id, null)
  }
  shuts() { for (const id of [...this.lines.keys()]) this.shut(id) }
  // Without a referee nobody says who is near: soon after its last word all lines are over.
  quiet(ms) { if (ms > QUIET) for (const line of [...this.lines.values()]) this.fails(line) }
}
