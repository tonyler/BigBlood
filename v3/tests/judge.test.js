import test from 'node:test'
import assert from 'node:assert/strict'
import { world } from '../server/world.js'
import { Judge, RULES } from '../server/judge.js'
import { serve } from '../server/serve.js'
import { Caller, pack, unpack, wish } from '../src/game/steps.js'
import { TICK, Walker } from '../src/game/walker.js'
import { Thicket } from '../src/world/flora.js'
import { ground } from '../src/world/terrain.js'

// The referee against honest players on bad lines and against cheats, all in one process and on a clock
// that the test turns.
const valley = world()
// A page: its own walker in its own copy of the walls, with a line that takes `there` and `back` seconds.
class Room {
  constructor() { this.now = 1000; this.pages = new Map(); this.post = []; this.judge = new Judge(valley, (id, m) => this.post.push([this.now + (this.pages.get(id)?.back() ?? 0), id, JSON.stringify(m)]), () => this.now) }
  page(there = () => 0.04, back = there) {
    const id = this.judge.join('Rex').id, own = valley.walls.slice(); own.blocks = valley.walls.blocks
    const page = { id, back, seen: [], line: [], w: new Walker(own), trees: new Thicket(own), send: d => page.line.push([Math.max(this.now + there(), page.line.at(-1)?.[0] ?? 0), d]) }
    page.caller = new Caller(page.w, page.send)
    this.pages.set(id, page)
    this.mail(true)
    return page
  }
  mail(all) {
    const later = []
    for (const [at, id, text] of this.post.splice(0)) {
      if (!all && at > this.now) { later.push([at, id, text]); continue }
      const page = this.pages.get(id), m = JSON.parse(text)
      if (!page) continue
      page.seen.push(m)
      if (m.t === 'you') { const s = this.judge.players.get(id).w; Object.assign(page.w, { x: s.x, foot: s.foot, z: s.z, yaw: s.yaw }) }
      if (m.t === 'fix') page.caller.fix(m)
    }
    this.post.unshift(...later)
  }
  // `play(page, n)` is what each page does in one picture.
  run(seconds, play) {
    for (let n = 0; n < seconds * 60; n++) {
      this.now += TICK
      for (const page of this.pages.values()) {
        play(page, n)
        while (page.line.length && page.line[0][0] <= this.now) this.judge.hear(page.id, page.line.shift()[1])
      }
      if (n % 3 === 2) this.judge.step()
      this.mail()
    }
  }
}
const true_ = (room, page) => room.judge.players.get(page.id)
const stroll = (page, n, turn = 0.013) => { const { w } = page; w.yaw += turn * Math.sin(n / 90 + 1); w.sprint = n % 400 > 150 ? 1 : 0; w.jump = n % 130 < 4; w.crouch = n % 700 > 640; page.trees.update(w.x, w.z); w.update(TICK, Math.sin(n / 200) * 0.4, 1) }

test('an honest player is never put right, on a good line or an uneven one', () => {
  const room = new Room(), good = room.page(), bad = room.page(() => 0.03 + 0.12 * Math.abs(Math.sin(room.now * 7.3)))
  bad.w.yaw += 2
  room.run(40, (page, n) => stroll(page, n))
  for (const page of [good, bad]) {
    const p = true_(room, page)
    assert.equal(p.fixed ?? 0, 0, JSON.stringify([p.refused, p.off]))
    assert.ok(p.walked > 90, `it went ${p.walked.toFixed(0)} m`)
  }
})
test('a fall from high up ends in the same place on both sides', () => {
  const room = new Room(), pages = [room.page(), room.page(() => 0.09)]
  pages.forEach((page, k) => { const p = true_(room, page).w, x = 250 + k * 9, z = -260; for (const w of [p, page.w]) Object.assign(w, { x, z, foot: ground(x, z) + 16 + k * 6, grounded: false }) })
  let limp = 0
  room.run(14, (page, n) => { stroll(page, n); if (page.w.tumble) limp++ })
  assert.ok(limp > 60, 'they did fall')
  for (const page of pages) { const p = true_(room, page); assert.equal(p.fixed ?? 0, 0, JSON.stringify([p.refused, p.off])); assert.ok(Math.hypot(p.w.x - page.w.x, p.w.z - page.w.z) < 1) }
})
test('who says it stands elsewhere is put back, and nobody else sees it there', () => {
  const room = new Room(), cheat = room.page(), other = room.page()
  room.run(2, (page, n) => stroll(page, n))
  const was = { x: cheat.w.x, z: cheat.w.z }
  cheat.w.x += 300; cheat.w.z -= 200; cheat.w.foot += 40
  room.run(1, (page, n) => { page.w.sprint = 0; page.w.jump = false; page.w.crouch = false; page.w.update(TICK, 0, page === cheat ? 1 : 0) })
  const p = true_(room, cheat)
  assert.ok(p.refused.place >= 1)
  assert.ok(Math.hypot(p.w.x - was.x, p.w.z - was.z) < 8)
  assert.ok(Math.hypot(cheat.w.x - p.w.x, cheat.w.z - p.w.z) < 1, 'its own page is back as well: ' + JSON.stringify([cheat.w.x, cheat.w.z, p.w.x, p.w.z, was, p.refused, p.next, cheat.caller.next, p.era, cheat.caller.era, p.w.climb, p.w.ride]))
  for (const m of other.seen.filter(m => m.t === 'go')) for (const [id, x, , z] of m.list) if (id === cheat.id) assert.ok(Math.hypot(x - was.x, z - was.z) < 12)
})
test('nobody lives faster than time', () => {
  const room = new Room(), honest = room.page(), cheat = room.page()
  room.run(10, (page, n) => { for (let k = 0; k < (page === cheat ? 5 : 1); k++) { page.w.sprint = 1; page.w.update(TICK, 0, n % 240 < 120 ? 1 : -1) } })
  const a = true_(room, honest), b = true_(room, cheat)
  assert.equal(a.fixed ?? 0, 0)
  assert.ok(b.refused['too fast'] >= 1)
  assert.ok(b.walked < a.walked * 1.12, `${b.walked.toFixed(1)} m against ${a.walked.toFixed(1)} m`)
})
test('there is no wish for flying, for a longer jump or for a stronger push', () => {
  const room = new Room(), cheat = room.page()
  let top = 0
  room.run(4, page => {
    const { w } = page
    w.sprint = 9; w.jump = true; w.up = true; w.helps = true; w.rise = 9; w.air = 0; w.go[0] = 1
    w.update(TICK, 40, 40)
    const p = true_(room, page).w; top = Math.max(top, p.foot - ground(p.x, p.z, p.foot))
  })
  const p = true_(room, cheat)
  assert.ok(top < 2.2, `${top.toFixed(2)} m high`)
  assert.ok(p.walked < 4 * 6.5, `${p.walked.toFixed(1)} m in four seconds`)
  assert.ok(p.refused.place > 3, JSON.stringify([p.refused, p.fixed, p.off, p.next, p.era]))
})
test('a thing has one owner, within reach, and is only thrown by who holds it', () => {
  const room = new Room(), { judge } = room, a = room.page(), b = room.page(), pa = true_(room, a), pb = true_(room, b), i = judge.things.findIndex(o => o.state === 0), o = judge.things[i]
  const ask = (page, m) => judge.hear(page.id, JSON.stringify(m))
  ask(a, { t: 'take', i }); assert.equal(o.by, null, 'too far away')
  for (const p of [pa, pb]) Object.assign(p.w, { x: o.at.x + 0.5, z: o.at.z, foot: o.at.y - 0.4 })
  ask(a, { t: 'take', i }); ask(b, { t: 'take', i }); assert.equal(o.by, a.id, 'who was first has it')
  ask(b, { t: 'throw', i, v: [0, 5, 0] }); assert.equal(o.by, a.id)
  ask(a, { t: 'throw', i, v: [900, 0, 0] }); assert.ok(o.speed.length() <= RULES.throws + 1e-9); assert.equal(o.by, null)
  ask(a, { t: 'throw', i, v: [0, NaN, 0] }); ask(a, { t: 'take', i: 1e9 }); ask(a, { t: 'take', i: '__proto__' })
  room.run(3, () => {})
  room.mail(true)
  assert.ok(b.seen.some(m => m.t === 'thing' && m.i === i && m.by === a.id))
  assert.equal(judge.things.filter(t => t.by).length, 0)
})
test('a seat is for one, a door is within reach and nothing outruns its engine', () => {
  const room = new Room(), { judge } = room, a = room.page(), b = room.page(), pa = true_(room, a), pb = true_(room, b), i = judge.rides.findIndex(r => r.family === 'plane'), r = judge.rides[i]
  const ask = (page, m) => judge.hear(page.id, JSON.stringify(m))
  ask(a, { t: 'board', i, seat: 0 }); assert.equal(pa.ride, null, 'too far away')
  for (const p of [pa, pb]) Object.assign(p.w, { x: r.x + 1.5, z: r.z, foot: r.y })
  ask(a, { t: 'board', i, seat: 0 }); ask(b, { t: 'board', i, seat: 0 }); assert.equal(r.who[0], a.id); assert.equal(pb.ride, null)
  const x = r.x
  for (let n = 0; n < 40; n++) { room.now += 0.1; ask(a, { t: 'drive', at: [r.x, r.y + 0.5, r.z - 2.8], yaw: 0 }) }
  assert.equal(pa.refused['ride too fast'] ?? 0, 0, 'an honest flight')
  ask(a, { t: 'drive', at: [x + 500, 90, 0], yaw: 0 }); assert.ok(Math.abs(r.x - x) < 1 && pa.refused['ride too fast'] === 1)
  ask(b, { t: 'drive', at: [r.x, r.y, r.z], yaw: 0 }); assert.equal(pb.refused.drive, 1)
  ask(a, { t: 'out' }); assert.equal(r.who[0], null)
  assert.ok(Math.hypot(pa.w.x - r.x, pa.w.z - r.z) < 3)
})
test('nonsense is thrown away and its sender after a while', () => {
  const room = new Room(), page = room.page(), { judge } = room, good = new Uint8Array(pack(0, 0, [1, 2, 3], [wish(page.w, 0, 1)]))
  assert.ok(unpack(good)); assert.equal(unpack(good.slice(0, -1)), null); assert.equal(unpack(new Uint8Array(4000)), null)
  const nan = good.slice(); new DataView(nan.buffer).setFloat32(9, NaN); assert.equal(unpack(nan), null)
  let stays = true, n = 0
  while (stays && n < 100) { stays = judge.hear(page.id, n % 2 ? new Uint8Array(n) : '{"t":' + n); n++ }
  assert.equal(n, RULES.strikes)
  assert.ok(judge.hear(page.id, good) && Number.isFinite(true_(room, page).w.x))
})
test('twenty fit, the next one does not, and who leaves lets go of everything', () => {
  const room = new Room(), pages = Array.from({ length: RULES.most }, () => room.page()), { judge } = room
  assert.equal(judge.join('late'), null)
  const p = true_(room, pages[0]), i = judge.things.findIndex(o => o.state === 0), o = judge.things[i]
  Object.assign(p.w, { x: o.at.x, z: o.at.z, foot: o.at.y - 0.4 }); judge.hear(p.id, JSON.stringify({ t: 'take', i })); assert.equal(o.by, p.id)
  judge.leave(p.id); assert.equal(o.by, null)
  assert.ok(judge.join('late'))
})
test('it costs little: twenty dogs and one referee', () => {
  const room = new Room(), pages = Array.from({ length: 20 }, () => room.page()), { judge } = room
  // Only the referee's side is timed.
  let mine = 0
  const step = judge.step.bind(judge), clock = () => process.cpuUsage().user / 1000
  judge.step = () => { const t = clock(); step(); mine += clock() - t }
  pages.forEach((p, k) => { p.w.yaw += k * 0.3 })
  room.run(6, (page, n) => stroll(page, n))
  assert.equal(pages.reduce((n, p) => n + (true_(room, p).fixed ?? 0), 0), 0)
  console.log(`# ${(mine / 6).toFixed(0)} ms of processor time for a second with twenty players`)
  assert.ok(mine / 6 < 500, `${(mine / 6).toFixed(0)} ms a second`)
})
test('it works over a real wire, and strangers, floods and big messages stay out', async () => {
  const s = await serve({ port: 0, valley }), at = `ws://127.0.0.1:${s.port}/valley/`, WS = (await import('ws')).default
  const open = (path, options) => new Promise(yes => { const l = new WS(at + path, options); l.on('unexpected-response', (q, a) => { yes(a.statusCode); q.destroy() }); l.on('error', () => {}); l.once('message', d => yes(Object.assign(l, { first: JSON.parse(d) }))) })
  try {
    assert.equal(await open('9'), 404)
    assert.equal(await open('1', { origin: 'https://elsewhere.example' }), 403)
    const a = await open('1?name=Rex'), b = await open('1?name=Bo'), c = await open('2?name=Alone'), heard = []
    assert.deepEqual([a.first.t, a.first.others.length, b.first.others[0].name, c.first.others.length], ['you', 0, 'Rex', 0])
    b.on('message', d => heard.push(JSON.parse(d)))
    const own = valley.walls.slice(); own.blocks = valley.walls.blocks
    const w = new Walker(own), trees = new Thicket(own); Object.assign(w, { x: a.first.state.n[0], foot: a.first.state.n[1], z: a.first.state.n[2], yaw: a.first.yaw })
    const caller = new Caller(w, d => a.send(d)); a.on('message', d => { const m = JSON.parse(d); if (m.t === 'fix') caller.fix(m) })
    for (let n = 0; n < 90; n++) { trees.update(w.x, w.z); w.update(TICK, 0, 1); await new Promise(r => setTimeout(r, 15)) }
    await new Promise(r => setTimeout(r, 400))
    const p = s.judges[1].players.get(a.first.id), last = heard.filter(m => m.t === 'go').at(-1)?.list[0]
    assert.equal(p.fixed ?? 0, 0, JSON.stringify(p.refused))
    assert.ok(last && Math.hypot(last[1] - w.x, last[3] - w.z) < 0.5, JSON.stringify([last, w.x, w.z]))
    const shut = l => new Promise(r => l.once('close', r))
    for (let n = 0; n < 400; n++) c.send('{"t":"out"}')
    await shut(c); a.on('error', () => {}); a.send(new Uint8Array(5000)); await shut(a); await new Promise(r => setTimeout(r, 50))
    assert.deepEqual(s.judges.map(j => j.players.size), [0, 1, 0, 0, 0, 0])
  } finally { await s.close() }
})
