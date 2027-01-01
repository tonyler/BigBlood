import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines } from './lines.js'
import { STAGE } from '../server/stage.js'
import { BYTES, RATE, SAMPLES, SOUND, pack } from '../src/audio/packets.js'
import { houseAt } from '../src/world/plan.js'

// The talks in the Town Howl: the referee's side and the page's. Whether real browsers carry the sound is tried by check/hall.mjs.
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
const word = () => pack(new Float32Array(SAMPLES), { at: 0, step: 0 })
const setup = (...names) => {
  const net = new Lines(); clock = 1.8e12; net.turn = t => { clock = t * 1000 }
  const pages = names.map(n => net.page(n))
  for (const p of pages) {
    const { hall } = p.company
    // The harness has no loudspeakers: what would be heard is written down.
    p.heard = []; hall.box = { hears: (id, bytes, volume) => p.heard.push([id, bytes.length, volume]), keeps() {}, wakes() {}, speak(_, open) { p.open = open }, speaking: () => false }
    const { frame } = p; p.frame = dt => { frame(dt); hall.update() }
  }
  net.run(0.5)
  return [net, ...pages]
}
const hall = p => p.company.hall, ask = (net, p, m) => net.judge.hear(p.net.id, m instanceof Uint8Array ? m : JSON.stringify({ t: 'stage', ...m }))
const chairs = p => p.company.spots.seats.filter(s => s.panel === undefined && houseAt(s.at[0], s.at[2], s.at[1])?.key === 'townhall')
// On a free seat below, or before the curtain.
const sits = (net, p, n) => { const c = chairs(p)[n], s = Math.sin(c.yaw), k = Math.cos(c.yaw); net.put([p, c.at[0] + s * 0.4, c.at[2] - k * 0.4, c.at[1]]); p.company.spots.sit(p.walker, c); net.run(1) }
const curtain = (net, p) => { const [x, y, z] = hall(p).chairs[0].from; net.put([p, x, z, y]) }
const goes = (net, p) => { const no = hall(p).bars(); if (!no) hall(p).goes(); net.run(1); return no }
const says = (net, p, n = 1) => { for (let i = 0; i < n; i++) ask(net, p, word()); net.run(0.2) }
const wants = (net, p, deed, o) => { hall(p).wants(deed, o?.net.id); net.run(0.3) }

test('the hall: forty seats in rows and the bench by the door, six chairs above, and a chair on the stage is not offered to whoever walks by', () => {
  const [net, a] = setup('Rex')
  assert.equal(chairs(a).length, 42); assert.equal(hall(a).chairs.length, 6)
  const c = hall(a).chairs[2]
  Object.assign(a.walker, { x: c.at[0], z: c.at[2] - 0.5, foot: c.at[1], yaw: Math.PI })
  assert.equal(a.company.spots.look(a.walker)?.chair, undefined)
  assert.ok(net.judge.stage.host === null)
})
test('whoever goes up while walking is up there at once, and the referee does not take it for a jump', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  // In the game the key is looked at in the middle of a picture, when its ticks are made but not yet sent.
  const presses = p => { const { company } = p, { after } = company; company.after = (...all) => { delete company.after; hall(p).goes(); return after.apply(company, all) }; net.run(1) }
  for (const from of ['curtain', 'seat']) {
    if (from === 'seat') { curtain(net, a); goes(net, a); sits(net, b, 0); wants(net, a, 'up', b) } else { curtain(net, b); b.ahead = 1; net.run(0.1) }
    const { fixes } = b.company.caller
    assert.equal(hall(b).bars(), ''); presses(b); b.ahead = 0
    assert.ok(hall(b).panel && net.judge.stage.up.has(b.net.id), from); assert.equal(b.company.caller.fixes, fixes, `${from}: not put right`)
    b.company.spots.rise(b.walker); net.run(30)
  }
})
test('whoever goes up first is the host, and all in the hall hear the stage equally well, nobody outside', () => {
  const [net, a, b, c, d] = setup('Rex', 'Ada', 'Bo', 'Cy')
  sits(net, b, 0); sits(net, c, 39); net.put([d, 0, 120]); curtain(net, a)
  assert.equal(goes(net, a), '')
  for (const p of [a, b, c]) { assert.equal(hall(p).now.host, a.net.id); assert.equal(hall(p).now.up[2], a.net.id) }
  assert.ok(hall(a).speaks && hall(a).hosts); assert.ok(!hall(b).speaks); assert.equal(hall(b).listening, 2)
  says(net, a, 3)
  assert.deepEqual(b.heard, Array(3).fill([a.net.id, BYTES, 1])); assert.deepEqual(c.heard, b.heard); assert.equal(d.heard.length, 0); assert.equal(a.heard.length, 0, 'not oneself')
  b.company.friends.find(f => f.id === a.net.id).muted = true; says(net, a); assert.equal(b.heard.at(-1)[2], 0)
  assert.deepEqual(net.at(a).refused, {}); assert.equal(net.at(a).fixed, 0)
})
test('a paw goes up, the host lets it speak and thanks it, all with one key', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bo')
  curtain(net, a); goes(net, a); sits(net, b, 3); sits(net, c, 20)
  assert.equal(hall(b).does, 'raise a paw'); hall(b).key(); net.run(0.3); hall(c).key(); net.run(0.3)
  assert.deepEqual(hall(a).now.hands, [b.net.id, c.net.id]); assert.ok(hall(b).raised)
  assert.ok(c.company.friends.find(f => f.id === b.net.id).paw, 'everybody sees the paw'); assert.equal(c.company.friends.find(f => f.id === b.net.id).doing.wave, 1)
  assert.equal(hall(a).does, 'let Ada speak'); hall(a).key(); net.run(0.3)
  assert.ok(hall(b).worded && hall(b).speaks && !hall(b).raised); says(net, b); assert.equal(a.heard.length, 1); assert.equal(c.heard.length, 1)
  assert.equal(hall(a).does, 'thank Ada'); hall(a).key(); net.run(0.3); assert.ok(!hall(b).speaks)
  assert.equal(hall(a).does, 'let Bo speak'); hall(c).key(); net.run(0.3); assert.deepEqual(hall(a).now.hands, [], 'one may think better of it')
  // Who gets up takes the paw down.
  hall(c).key(); net.run(0.3); c.company.spots.rise(c.walker); net.run(0.6); assert.deepEqual(hall(a).now.hands, [])
})
test('asked up from a seat, onto a chair at once, and back to where one stood', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  curtain(net, a); goes(net, a); sits(net, b, 12); const { back } = b.walker.ride
  assert.match(goes(net, b), /has the stage/); assert.ok(!hall(b).panel); assert.ok(hall(a).invites && !hall(b).invites)
  wants(net, a, 'up', b); assert.ok(hall(b).asked); assert.equal(goes(net, b), ''); assert.ok(hall(b).panel && hall(b).speaks); assert.equal(hall(a).now.up.filter(Boolean).length, 2)
  assert.equal(net.at(b).fixed, 0)
  wants(net, a, 'off', b); assert.equal(b.walker.ride, null); assert.ok(Math.hypot(b.walker.x - back[0], b.walker.z - back[2]) < 0.3); assert.ok(!hall(b).speaks && !hall(b).asked)
  assert.equal(net.at(b).strikes, 0)
})
test('everybody on the stage may invite anybody in the hall, seated or not, and whoever is invited may say no', () => {
  const [net, a, b, c, d] = setup('Rex', 'Ada', 'Bo', 'Cy')
  curtain(net, a); goes(net, a); sits(net, b, 2); wants(net, a, 'up', b); goes(net, b); assert.ok(hall(b).invites && !hall(b).hosts)
  // Somebody who stands at the door, and somebody who is not in the hall at all.
  const at = chairs(c)[41].at; net.put([c, at[0], at[2], at[1]], [d, 0, 120]); net.run(0.5); assert.ok(hall(c).inside && !hall(c).chair)
  wants(net, b, 'up', c); wants(net, b, 'up', d); assert.ok(hall(c).asked && !hall(d).asked); assert.equal(hall(c).does, 'no thanks')
  hall(c).key(); net.run(0.3); assert.ok(!hall(c).asked); net.run(2)
  wants(net, b, 'up', c); assert.equal(goes(net, c), ''); assert.ok(hall(c).panel && hall(c).speaks); assert.equal(net.at(c).fixed, 0)
  // One may take an invitation back, but the rest stays with the host.
  sits(net, d, 7); wants(net, c, 'up', d); wants(net, b, 'take', d); assert.ok(!hall(d).asked)
  hall(d).key(); net.run(0.3); for (const deed of ['give', 'take', 'off', 'host', 'end']) ask(net, b, { do: deed, id: deed === 'off' ? c.net.id : d.net.id }); net.run(0.3)
  assert.deepEqual(hall(a).now.hands, [d.net.id]); assert.ok(hall(a).hosts && hall(c).panel && !hall(d).speaks)
  // Who goes down again is asked no more.
  c.company.spots.rise(c.walker); net.run(0.5); assert.ok(!hall(c).asked); assert.match(hall(c).bars(), /has the stage/)
})
test('the host hands the talk on, and it ends when the last one leaves or the host says so', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bo')
  curtain(net, a); goes(net, a); sits(net, b, 1); sits(net, c, 2); wants(net, a, 'up', b); goes(net, b)
  wants(net, a, 'host', b); assert.ok(hall(b).hosts && !hall(a).hosts); assert.ok(hall(a).speaks)
  wants(net, b, 'host', a); a.company.spots.rise(a.walker); net.run(STAGE.away - 5); assert.ok(hall(a).hosts, 'a host may stretch the legs')
  net.run(8); assert.ok(hall(b).hosts, 'then somebody else has it')
  wants(net, b, 'end'); for (const p of [a, b, c]) assert.equal(hall(p).now.host, null); assert.equal(b.walker.ride, null)
  curtain(net, c); assert.equal(goes(net, c), ''); assert.ok(hall(c).hosts, 'and the stage is free'); c.company.spots.rise(c.walker); net.run(STAGE.away + 2); assert.equal(hall(b).now.host, null)
})
test('a host whose line breaks finds the talk again, and a new player hears how it stands', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  curtain(net, a); goes(net, a); sits(net, b, 1); const { id } = a.net; wants(net, a, 'up', b); goes(net, b)
  a.net.line.breaks(); net.run(0.5); mock.timers.tick(1100); net.run(1)
  assert.equal(a.net.id, id); assert.ok(hall(a).hosts); assert.ok(!hall(a).panel)
  curtain(net, a); assert.equal(goes(net, a), ''); assert.ok(hall(a).panel && hall(a).speaks)
  const d = net.page('Di'); net.run(0.5); assert.equal(d.company.hall.now.host, id)
  // Gone for good.
  net.judge.leave(id, false); net.lines.delete(id); net.run(STAGE.away + 1); assert.ok(hall(b).hosts)
})
test('a talk without a word gives the stage free after a while', () => {
  const [net, a] = setup('Rex'); curtain(net, a); goes(net, a)
  // Ten minutes are long for a test: the last word is said to be older than it is.
  const { stage } = net.judge; stage.heard -= STAGE.still - 5; net.run(2); assert.ok(hall(a).hosts); says(net, a); net.run(6); assert.ok(hall(a).hosts, 'one word is enough')
  stage.heard -= STAGE.still - 5; net.run(6); assert.equal(hall(a).now.host, null); assert.equal(a.walker.ride, null)
})
test('voices nearby fall silent in the hall', () => {
  const [net, a, b] = setup('Rex', 'Ada')
  for (const p of [a, b]) net.at(p).mic = true
  sits(net, a, 0); sits(net, b, 1); assert.equal(net.judge.voices.pairs.size, 0)
})
test('cheats: no word without the right to it, no way onto the stage past the host, no flood', () => {
  const [net, a, b, c] = setup('Rex', 'Ada', 'Bo')
  curtain(net, a); goes(net, a); sits(net, b, 5); sits(net, c, 6)
  says(net, b, 5); assert.equal(a.heard.length + c.heard.length, 0); assert.equal(net.at(b).refused['stage: not its turn'], 5)
  for (const deed of ['give', 'up', 'host', 'end', 'take', 'off']) ask(net, b, { do: deed, id: b.net.id }); net.run(0.3)
  assert.equal(net.at(b).refused['stage: not the host'], 6, 'from a seat nobody invites anybody either'); assert.ok(hall(b).now.host === a.net.id && !hall(b).asked)
  // Onto a chair up there without being asked.
  hall(b).goes(); net.run(1); assert.ok(!hall(b).panel); assert.equal(hall(a).now.up.filter(Boolean).length, 1)
  // From far away the stage is out of reach even when it is free.
  wants(net, a, 'end'); net.put([b, 0, 120]); hall(b).goes(); net.run(1); assert.equal(hall(b).now.host, null)
  curtain(net, a); goes(net, a); c.heard.length = 0; says(net, a, 200); assert.ok(c.heard.length <= STAGE.most + 6, String(c.heard.length))
  // A voice as fast as voices are is never cut.
  net.run(3); c.heard.length = 0; let owed = 0; net.run(12, p => { if (p === a) for (owed += RATE / SAMPLES / 60; owed >= 1; owed--) a.net.raw(word()) }); assert.ok(c.heard.length >= 197, String(c.heard.length))
})
test('rubbish is refused and nothing breaks', () => {
  for (const m of [{ do: 'fly' }, { do: 5 }, {}, { do: 'give', id: 7 }, { do: 'give', id: 'x'.repeat(99) }, { do: 'constructor' }, Uint8Array.of(SOUND), new Uint8Array(BYTES + 1).fill(SOUND), word().fill(200, 3, 4)]) {
    const [net, a] = setup('Rex'); curtain(net, a); goes(net, a)
    assert.doesNotThrow(() => ask(net, a, m)); net.run(0.1); assert.ok(net.at(a).strikes > 0, JSON.stringify(m))
  }
  const [net, a] = setup('Rex'); curtain(net, a); goes(net, a)
  for (const id of ['nobody', a.net.id, undefined, null, '__proto__']) for (const deed of ['give', 'up', 'off', 'host', 'take', 'hand']) assert.doesNotThrow(() => ask(net, a, { do: deed, id }))
  net.run(1); assert.ok(net.judge.stage.host === a.net.id)
})
test('whoever hides in the hall is not there for the stage', () => {
  const [net, a, b] = setup('Rex', 'Ada'); curtain(net, a); goes(net, a); curtain(net, b); net.run(0.5)
  const { stage, hide } = net.judge, asks = () => { ask(net, a, { do: 'up', id: b.net.id }); return stage.asked.has(b.net.id) }
  assert.ok(asks()); hide.veils = p => p === net.at(b); net.run(1); assert.ok(!stage.asked.size); assert.ok(!asks())
  delete hide.veils; assert.ok(asks())
})
