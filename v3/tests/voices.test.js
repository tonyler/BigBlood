import test, { mock } from 'node:test'
import assert from 'node:assert/strict'

// Who may hear whom: the referee's side and the page's, on slow lines. The browser's part is played here; that real
// browsers find each other this way is tried by check/voices.mjs.
class Track { constructor() { this.kind = 'audio'; this.enabled = true } }
class Peer {
  static all = []; static way = true
  constructor() { this.ways = []; this.connectionState = 'new'; this.got = []; Peer.all.push(this) }
  addTransceiver() { const p = this, w = { sender: { track: null, replaceTrack(t) { this.track = t; return Promise.resolve() } }, receiver: { track: new Track() }, setCodecPreferences() {}, peer: p }; this.ways.push(w); return w }
  getTransceivers() { return this.ways }
  createOffer() { return Promise.resolve({ type: 'offer', sdp: 'v=0 offer ' + Peer.all.indexOf(this) }) }
  createAnswer() { return Promise.resolve({ type: 'answer', sdp: 'v=0 answer ' + Peer.all.indexOf(this) }) }
  setLocalDescription(d) { this.local = d; for (let k = 0; k < 3; k++) this.onicecandidate?.({ candidate: { candidate: 'candidate:' + k, sdpMid: '0', sdpMLineIndex: 0 } }); this.onicecandidate?.({ candidate: null }); this.ready(); return Promise.resolve() }
  setRemoteDescription(d) { this.remote = d; if (d.type === 'offer') this.addTransceiver(); this.ontrack?.({ track: this.ways[0].receiver.track }); this.ready(); return Promise.resolve() }
  addIceCandidate(c) { if (!this.remote) return Promise.reject(new Error('too early')); this.got.push(c); return Promise.resolve() }
  ready() { if (this.local && this.remote) { this.connectionState = Peer.way ? 'connected' : 'failed'; this.onconnectionstatechange?.() } }
  close() { this.connectionState = 'closed' }
}
globalThis.RTCPeerConnection = Peer
globalThis.MediaStream = class { constructor(tracks) { this.tracks = tracks } getAudioTracks() { return this.tracks } }
const { DT, Lines, valley } = await import('./lines.js')
const { RADIO } = await import('../src/game/kinds.js')
const { VOICES } = await import('../server/voices.js')
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const setup = (names, ms = 80, less = []) => {
  const net = new Lines({ late: () => ms / 2000 }); let was = 0
  clock = 1.8e12; net.turn = t => { clock = t * 1000; const now = Math.round(clock - 1.8e12); mock.timers.tick(now - was); was = now }
  Peer.all = []; Peer.way = true
  const pages = names.map(n => { const { RTCPeerConnection } = globalThis; if (less.includes(n)) globalThis.RTCPeerConnection = undefined; const p = net.page(n); globalThis.RTCPeerConnection = RTCPeerConnection; p.heard = []; const { sound } = p.net.voices; p.net.voices.sound = (id, stream) => { p.heard.push([id, !!stream]); p.sounds = stream; if (!stream) sound(id, null) }; return p })
  return [net, ...pages]
}
// The harness turns its clock without a pause; what browsers promise needs one now and then.
const run = async (net, seconds, play) => { for (let t = 0; t < seconds - 1e-9; t += DT) { net.run(DT, play); await Promise.resolve(); await new Promise(setImmediate) } }
const talks = page => { page.company.mic.on = true; page.net.speak(new MediaStream([page.track = new Track()])) }
const live = page => [...page.net.voices.lines.values()].filter(l => l.peer.connectionState === 'connected')
const X = 40, Z = 85
const place = (net, ...all) => net.put(...all.map(([p, x]) => [p, X + x, Z]))

test('two that stand close are connected as soon as one has its microphone on, and both ways', async () => {
  const [net, a, b] = setup(['Rex', 'Ada']); await run(net, 0.5)
  place(net, [a, 0], [b, 5]); await run(net, 1)
  assert.equal(Peer.all.length, 0, 'not before somebody wants to talk')
  talks(a); await run(net, 1.5)
  assert.equal(live(a).length, 1); assert.equal(live(b).length, 1); assert.equal(Peer.all.length, 2)
  assert.equal(live(a)[0].way.sender.track, a.track); assert.equal(live(b)[0].way.sender.track, null, 'the other one is silent')
  assert.equal(live(a)[0].peer.got.length, 3); assert.deepEqual(b.heard, [[a.net.id, true]])
  // The second microphone needs no new line.
  talks(b); await run(net, 0.5); assert.equal(live(b)[0].way.sender.track, b.track); assert.equal(Peer.all.length, 2)
  // Off is silence at once, and after a while no line at all.
  a.company.mic.on = b.company.mic.on = false; await run(net, VOICES.rest - 2); assert.equal(live(a).length, 1)
  await run(net, 3); assert.equal(live(a).length, 0); assert.equal(live(b).length, 0); assert.deepEqual(b.heard.at(-1), [a.net.id, false])
  assert.deepEqual(net.at(a).refused, {}); assert.equal(net.at(a).strikes, 0)
})
test('far apart: no line, no addresses; and along the border it does not go in and out', async () => {
  const [net, a, b] = setup(['Rex', 'Ada']); await run(net, 0.5); talks(a); talks(b)
  place(net, [a, 0], [b, VOICES.far + 6]); Peer.all = []; await run(net, 1.5)
  assert.equal(a.net.voices.lines.size, 0); assert.equal(net.judge.voices.pairs.size, 0)
  place(net, [a, 0], [b, (VOICES.near + VOICES.far) / 2]); await run(net, 1); assert.equal(a.net.voices.lines.size, 0, 'coming')
  place(net, [a, 0], [b, VOICES.near - 1]); await run(net, 1); assert.equal(live(a).length, 1)
  place(net, [a, 0], [b, (VOICES.near + VOICES.far) / 2]); await run(net, 1); assert.equal(live(a).length, 1, 'going')
  const { peer } = live(a)[0], other = live(b)[0].peer
  place(net, [a, 0], [b, VOICES.far + 1]); await run(net, 0.6)
  assert.equal(peer.connectionState, 'closed'); assert.equal(other.connectionState, 'closed')
})
test('a page that does not listen: the honest one closes all the same', async () => {
  const [net, a, b] = setup(['Rex', 'Ada']); await run(net, 0.5); talks(a); place(net, [a, 0], [b, 5]); await run(net, 1.5)
  const mine = live(a)[0].peer; b.net.voices.shut = () => {}
  place(net, [a, 0], [b, 60]); await run(net, 0.6); assert.equal(mine.connectionState, 'closed'); assert.equal(live(b).length, 1, 'it keeps its end, and hears nothing')
})
test('a radio reaches everywhere, for whoever has one, while it is on', async () => {
  const [net, a, b, c] = setup(['Rex', 'Ada', 'Bo']); await run(net, 0.5)
  const radios = a.items.map((o, i) => [o, i]).filter(([o]) => o.kind === RADIO && o.state === 0)
  for (const [n, p] of [a, b].entries()) { const [o, i] = radios[n]; net.put([p, o.at.x + 0.5, o.at.z, o.at.y - 0.2]); assert.ok(p.hold(i)); await run(net, 0.6); assert.equal(net.judge.item(i).by, p.net.id) }
  place(net, [a, 0], [b, 120], [c, -120]); talks(a); talks(c); await run(net, 1); assert.equal(a.net.voices.lines.size, 0, 'it is off')
  await run(net, 1.5, p => { if (p === a) p.press.using = true })
  assert.deepEqual([live(a).length, live(b).length, live(c).length], [1, 1, 0])
  await run(net, VOICES.air - 1); assert.equal(live(a).length, 1, 'for the answer'); await run(net, 2); assert.equal(live(a).length, 0)
  // Who only says that it holds a radio has none.
  c.hand.held = { ...radios[2][0], on: true, line: null }; await run(net, 1.5); assert.equal(c.net.voices.lines.size, 0)
})
test('only pairs may talk, one offer and one answer, no more than so many words, and nothing big', async () => {
  const [net, a, b, c] = setup(['Rex', 'Ada', 'Cy']); await run(net, 0.5); talks(a); place(net, [a, 0], [b, 5], [c, 70]); await run(net, 1.5)
  const { n } = live(a)[0], p = net.at(a), says = (page, m) => page.net.raw(JSON.stringify({ t: 'voice', n, ...m })), got = []
  const { hears } = b.net.voices; for (const q of [b, c]) q.net.voices.hears = function (m) { got.push([q.name, m]); hears.call(this, m) }
  const cand = { c: 'candidate:9', m: '0', l: 0 }
  for (const m of [{ to: c.net.id, d: cand }, { to: a.net.id, d: cand }, { to: 'nobody', d: cand }, { to: b.net.id, n: n + 1, d: cand }]) says(a, m)
  await run(net, 0.3); assert.equal(got.length, 0); assert.equal(p.refused['voice refused'], 4); assert.equal(p.strikes, 0)
  says(c, { to: a.net.id, d: cand }); await run(net, 0.3); assert.equal(net.at(c).refused['voice refused'], 1)
  // The second offer, and the wrong one of the two.
  const first = net.judge.voices.pairs.values().next().value.a, [x, y] = first === a.net.id ? [a, b] : [b, a]
  says(x, { to: y.net.id, d: { type: 'offer', sdp: 'v=0' } }); await run(net, 0.3); assert.ok(net.at(x).refused['voice refused'] >= 1)
  const { strikes } = net.at(y); says(y, { to: x.net.id, d: { type: 'offer', sdp: 'v=0' } })
  for (const m of [{ to: 5 }, { to: x.net.id }, { to: x.net.id, d: { c: 'x'.repeat(500), m: '0', l: 0 } }, { to: x.net.id, d: { c: 'x', m: '0', l: 1e9 } }]) says(y, m)
  await run(net, 0.3); assert.equal(net.at(y).strikes, strikes + 5); assert.equal(got.length, 0)
  for (let k = 0; k < 60; k++) says(a, { to: b.net.id, d: { ...cand, more: 'x'.repeat(50) } })
  await run(net, 0.5); assert.ok(got.length <= VOICES.ways && got.length > 20); assert.equal(got[0][1].d.more, undefined); assert.ok(p.refused['voice too often'] >= 20)
  a.net.raw(JSON.stringify({ t: 'mic', on: 1 })); await run(net, 0.2); assert.ok(net.at(a).strikes >= 1)
})
test('who leaves, loads again or loses the line is out of it, and comes back as new', async () => {
  const [net, a, b] = setup(['Rex', 'Ada']); await run(net, 0.5); talks(a); talks(b); place(net, [a, 0], [b, 5]); await run(net, 1.5)
  const old = [live(a)[0].peer, live(b)[0].peer]
  a.net.line.breaks(); await run(net, 0.3); assert.deepEqual(old.map(p => p.connectionState), ['closed', 'closed'])
  await run(net, 4); assert.equal(live(a).length, 1); assert.equal(live(b).length, 1); assert.equal(live(a)[0].way.sender.track, a.track)
  // The line is not broken, only nothing comes any more.
  const { hear, step } = net.judge; net.judge.hear = () => true; net.judge.step = () => {}
  await run(net, 13); assert.equal(live(a).length, 0); assert.equal(live(b).length, 0)
  Object.assign(net.judge, { hear, step }); await run(net, 1)
  a.net.leave(); net.pages.splice(net.pages.indexOf(a), 1); await run(net, 0.5)
  assert.equal(net.judge.voices.pairs.size, 0); assert.equal(live(b).length, 0)
})
test('no way from one to the other: tried again, less and less often', async () => {
  const [net, a, b] = setup(['Rex', 'Ada']); await run(net, 0.5); talks(a); Peer.way = false; place(net, [a, 0], [b, 5])
  await run(net, 40); const { length } = Peer.all
  assert.ok(length >= 4 && length <= 10, `${length}`); assert.equal(b.net.voices.lines.size, 0)
  Peer.way = true; await run(net, 45); assert.equal(live(a).length, 1)
})
test('a browser that cannot do it is left alone', async () => {
  const [net, a, b, c] = setup(['Rex', 'Ada', 'Cy'], 80, ['Ada']); await run(net, 0.5); for (const p of [a, b, c]) talks(p)
  place(net, [a, 0], [b, 4], [c, 8]); await run(net, 1.5)
  assert.equal(live(a).length, 1); assert.equal(b.net.voices.lines.size, 0); assert.equal(live(c)[0].id, a.net.id); assert.ok(!net.at(b).voice)
})
test('who wants no voices from nearby gets no line and gives no address away, also in the middle of a talk', async () => {
  const [net, a, b, c] = setup(['Rex', 'Ada', 'Coco']); b.net.voices.allow(false); await run(net, 0.5)
  place(net, [a, 0], [b, 4], [c, 8]); talks(a); talks(b); await run(net, 1.5)
  assert.equal(net.at(b).voice ?? null, null, 'for the referee like a page that cannot do it'); assert.equal(b.net.voices.lines.size, 0); assert.equal(live(a).length, 1, 'only the third'); assert.equal(Peer.all.length, 2)
  // Wanted after all, with the microphone that is on already; and off again: closed at once, on both ends.
  b.net.voices.allow(true); await run(net, 1.5); assert.equal(live(b).length, 2); assert.equal(live(a).length, 2)
  const ends = live(b).map(l => l.peer); b.net.voices.allow(false); assert.ok(ends.every(p => p.connectionState === 'closed'))
  await run(net, 1); assert.equal(live(a).length, 1); assert.equal(net.judge.voices.pairs.size, 1)
  assert.ok(Peer.all.filter(p => p.connectionState === 'connected').length === 2, 'and it is not tried again')
  // Off and on is no way to more words than everybody has.
  net.at(b).voice.words = 0; b.net.voices.allow(true); await run(net, 0.1); assert.ok(net.at(b).voice.words < VOICES.most / 2); b.net.voices.allow(false); await run(net, 0.5)
  // Who comes back over a new line still does not want them.
  b.net.line.close?.(); await run(net, 3); assert.equal(b.net.voices.lines.size, 0); assert.deepEqual(net.at(a).refused, {})
})
test('in a mini game the arena counts, not where it stands in the village', async () => {
  const [net, a, b] = setup(['Rex', 'Ada']), shop = valley.town.uses.find(u => u.does === 'race'); await run(net, 0.5); talks(a)
  net.put([a, shop.at[0], shop.at[2], shop.at[1]], [b, shop.at[0] + 2, shop.at[2], shop.at[1]]); await run(net, 1.5); assert.equal(live(a).length, 1)
  a.arcade.play('race', a.race.maps[0]); await run(net, 2); assert.ok(net.at(a).game); assert.equal(live(a).length, 0)
})
test('twenty that all talk cost the referee little', () => {
  const net = setup([])[0], { judge } = net, all = Array.from({ length: 20 }, (_, i) => judge.join('P' + i)); judge.tell = () => {}
  for (const p of all) judge.hear(p.id, '{"t":"mic","on":true}')
  let ms = 1e9; for (let k = 0; k < 5; k++) { const t = performance.now(); for (let n = 0; n < 1000; n++) judge.voices.step(1.8e9 + n * 0.05); ms = Math.min(ms, performance.now() - t) }
  assert.equal(judge.voices.pairs.size, 190); console.log(`${(ms / 50).toFixed(2)} ms a second for all twenty`); assert.ok(ms / 50 < 20)
})
