import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { Lines, valley } from './lines.js'
import { NIGHT } from '../server/night.js'
import { NIGHTS, PLACES, SORTS, lacks, plan as believed } from '../src/game/nights.js'

// The plan of a Cup Night, as its host makes it, and the board over the stage. Nothing is drawn here: check/night.mjs does that.
const store = globalThis.localStorage = { all: {}, getItem(k) { return this.all[k] ?? null }, setItem(k, v) { this.all[k] = v } }
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} })
const { Evening, first, merged, read } = await import('../src/evening.js'), { Tally, paint, seen } = await import('../src/graphics/tally.js')
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
let clock = 1.8e12
Date.now = () => clock
Object.assign(NIGHT, { call: 3, table: 8, stand: 5, end: 9, away: 5 })
const classes = { toggle() {} }, sheet = hall => {
  const plan = { hall, at: 'pick', open: true, needs: [], line: {}, drawn: 0, root: { querySelector: () => null, contains: () => false }, draw() { this.drawn++ }, goes(at) { this.at = at; this.draw() }, hide() { if (this.open) { this.open = false; e.saves() } } }
  const e = Object.assign(new Evening(plan), { said: { classList: classes }, go: {} }); globalThis.document ??= { activeElement: null }
  return [plan, e, () => { plan.open = true; plan.goes(e.begins()) }]
}
const quiet = (now = { phase: '', games: [] }) => { const company = { night: { now, sent: [], get on() { return !!now.phase }, get leads() { return this.on && now.by === 'me' }, opens(p) { this.sent.push(['open', p]) }, plans(p) { this.sent.push(['plan', p]) } } }; return { open: true, inside: true, may: true, now: {}, quiz: { now: { phase: '' } }, company } }

test('a night that is ready waits for whoever has none: two presses, and it is open', () => {
  for (let day = 0; day < 7; day++) { const z = first(day); assert.ok(believed(z), z.title); assert.equal(lacks(z), ''); assert.equal(new Set(z.games.map(g => g[0])).size, 3) }
  store.all = {}; const hall = quiet(), { sent } = hall.company.night, [plan, e, shows] = sheet(hall); shows()
  assert.equal(plan.at, 'night'); assert.equal(e.up('night'), 'pick'); assert.deepEqual(read(), [], 'only looked at, it is not kept')
  e.says(); assert.equal(e.go.hidden, false); e.plays(e.z); assert.equal(sent.length, 1); assert.ok(believed(sent[0][1])); assert.ok(!plan.open); assert.equal(read().length, 1, 'opened, it is')
  shows(); assert.equal(plan.at, 'nights', 'the next time there is a list')
})
test('games are added, moved, played once more, put on another map and taken out', () => {
  store.all = {}; const [plan, e, shows] = sheet(quiet()); shows(); const keys = () => e.z.games.map(g => g[1]).join(), [a, b, c] = e.z.games.map(g => g[1])
  e.moves(-1); assert.equal(keys(), [a, b, c].join(), 'the first one cannot be earlier'); e.moves(1); assert.equal(keys(), [b, a, c].join()); assert.equal(e.n, 1)
  e.adds(e.z.games[1], 2); assert.equal(keys(), [b, a, a, c].join()); assert.equal(e.n, 2); assert.notEqual(e.z.games[1], e.z.games[2])
  e.n = 3; e.moves(1); assert.equal(keys(), [b, a, a, c].join()); e.drops(); assert.equal(keys(), [b, a, a].join()); assert.equal(e.n, 2)
  e.swaps = null; e.chooses('sled', PLACES.sled[0].key); assert.deepEqual(e.z.games.at(-1), ['sled', PLACES.sled[0].key]); assert.equal(e.n, 3); assert.equal(plan.at, 'night')
  e.swaps = 1; assert.equal(e.up('maps'), 'night'); e.chooses('mail', PLACES.mail[0].key); assert.equal(e.z.games.length, 4); assert.deepEqual(e.z.games[1], ['mail', PLACES.mail[0].key])
  e.swaps = null; assert.equal(e.up('maps'), 'sorts'); while (e.z.games.length < NIGHTS.many) e.adds(['race', PLACES.race[0].key]); e.adds(['race', PLACES.race[0].key]); e.chooses('race', PLACES.race[0].key); assert.equal(e.z.games.length, NIGHTS.many)
  assert.deepEqual(read()[0].games, e.z.games, 'all of it is kept')
  while (e.z.games.length) e.drops(); e.says(); assert.ok(e.go.hidden); assert.equal(e.said.textContent, 'Choose at least one game.'); e.plays(e.z); assert.ok(plan.open)
  e.z.title = ' '; e.changed(false); assert.match(e.said.textContent, /no name/); for (const kind of Object.keys(PLACES)) assert.ok(SORTS[kind])
})
test('what lies in the browser may be older, or nonsense', () => {
  for (const bad of ['{', 'null', '3', '[null,3,{}]']) { store.all = { 'sunvale.nights': bad }; assert.deepEqual(read(), []) }
  store.all = { 'sunvale.nights': JSON.stringify([{ title: 'Old', games: [['parkour', 'gone'], ['parkour', 'sugar']], points: 'many' }]) }; assert.deepEqual(read(), [{ title: 'Old', games: [['parkour', 'sugar']], points: 'all', double: false, soon: 0 }])
  const get = store.getItem; store.getItem = () => { throw Error('private') }; assert.deepEqual(read(), []); store.getItem = get
})
test('why it cannot be opened now is said in words', () => {
  const says = (more, now) => { const hall = Object.assign(quiet(now), more), e = sheet(hall)[1]; return e.bars() }
  assert.equal(says({}), ''); assert.match(says({ open: false }), /connection/); assert.match(says({ inside: false }), /Come into/); assert.match(says({ now: { host: 'x' } }), /stage/); assert.match(says({ quiz: { now: { phase: 'ask' } } }), /stage/)
  assert.match(says({}, { phase: 'play', by: 'you', host: 'Ana', games: [] }), /^Ana’s/); assert.match(says({}, { phase: 'end', by: 'you', host: 'Ana', games: [] }), /^Ana’s/); assert.equal(says({}, { phase: 'end', by: 'me', games: [] }), '', 'after one’s own there may be another')
})

const setup = (...names) => { const net = new Lines(); clock = 1.8e12; net.turn = t => { clock = t * 1000 }; const pages = names.map(n => Object.assign(net.page(n), { hz: 30 })); net.run(0.5); net.put(...pages.map((p, i) => [p, -36.9, 103.4 + (i - 1) * 1.2, 1.05])); for (const p of pages) p.company.hall.inside = true; net.run(0.3); return [net, ...pages] }
const until = (net, is, most = 60, each = () => {}) => { for (let t = 0; t < most && !is(); t += 0.1) { net.run(0.1); each() } assert.ok(is(), 'in time') }
test('while it is on, its host changes what is still to come, and the referee agrees', () => {
  store.all = {}; const [net, a, b] = setup('Ana', 'Bo'), { night } = net.judge, [plan, e, shows] = sheet(a.company.hall), run = s => { for (let t = 0; t < s; t += 0.1) { net.run(0.1); if (plan.open) e.update() } }
  shows(); e.z.soon = 5; e.plays(e.z); run(0.5); assert.equal(night.phase, 'open'); b.company.night.key(); run(0.5)
  shows(); assert.equal(plan.at, 'night', 'straight to the one that is on'); assert.ok(e.live); const kept = JSON.stringify(read())
  // Letter by letter, and the referee hears of it once.
  let sent = 0; const { raw } = a.company.net; a.company.net.raw = function (s) { if (typeof s === 'string' && s.includes('"plan"')) sent++; return raw.call(this, s) }
  for (const t of ['F', 'Fu', 'Fun']) { e.z.title = t; e.changed(false); run(0.1) }
  run(1.5); assert.equal(night.title, 'Fun'); assert.equal(sent, 1); assert.equal(JSON.stringify(read()), kept, 'the plan in the browser stays as it was')
  e.z.title = ''; e.changed(false); run(1.5); assert.equal(night.title, 'Fun', 'nothing without a name is sent'); e.z.title = 'Fun'; e.z.points = 'podium'; e.n = 2; e.drops(); plan.hide(); run(0.3); assert.equal(night.games.length, 2, 'closed at once, it is still sent'); assert.equal(night.points, 'podium')
  a.company.night.key(); until(net, () => night.phase === 'play'); run(0.5); shows(); assert.equal(e.done, 1); const was = JSON.stringify(night.games[0])
  e.n = 0; e.drops(); e.moves(1); e.swaps = 0; e.chooses('mail', PLACES.mail[0].key); e.n = 1; e.moves(-1); e.adds(['sled', PLACES.sled[0].key], 0); run(1.2)
  assert.equal(JSON.stringify(night.games[0]), was, 'what is being played stays'); assert.deepEqual(night.games[1], ['sled', PLACES.sled[0].key]); assert.equal(night.games.length, 3); assert.equal(net.at(a).strikes ?? 0, 0)
  // The next game begins while one is at it.
  const { games } = e.z; e.z.games = [games[0], games[2], games[1]]; assert.deepEqual(merged(e.z, { games, n: 2, points: 'podium' }).games.slice(0, 2), games.slice(0, 2)); assert.equal(merged({ ...e.z, points: 'all' }, { games, n: 1, points: 'winner' }).points, 'winner')
  // Led by somebody else from now on: nothing here to change any more.
  a.company.night.wants('host', { id: b.net.id }); run(0.6); assert.ok(!plan.open)
})

// A pen that only remembers what it wrote.
const pen = () => { const said = [], g = new Proxy({ measureText: t => ({ width: t.length * 12 }), createRadialGradient: () => ({ addColorStop() {} }), fillText: t => said.push(t) }, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { if (k !== 'fillText') o[k] = v; return true } }); return [g, said] }
const board = (now, left = null) => ({ id: 'me', now: { n: 1, title: 'Friday Cup', by: 'ana', host: 'Ana', games: [['parkour', 'sugar'], ['race', 'harvest']], double: true, held: false, count: 9, me: ['me', 'Me', 1, 0, 9], top: Array.from({ length: 8 }, (_, i) => ['p' + i, 'Dog' + i, 20 - 2 * i, 8 - i, i + 1]), left: 0, ...now }, left, get leads() { return this.now.by === this.id }, name(id, name) { return id === this.id ? 'You' : name }, named(i) { const g = this.now.games[i]; return g ? { map: PLACES[g[0]].find(m => m.key === g[1]), sort: SORTS[g[0]], name: PLACES[g[0]].find(m => m.key === g[1]).name } : null }, get game() { return this.named(this.now.n - 1) }, get next() { return this.named(this.now.n) } })
const words = night => { const [g, said] = pen(); paint(g, seen(night)); return said.join(' ') }
test('the board says at every step what matters', () => {
  const { name } = PLACES.race.find(m => m.key === 'harvest')
  const open = words(board({ phase: 'open', n: 0 }, 65)); for (const w of ['Friday Cup', 'Ana', '9 are in', 'Starts in 1:05', name]) assert.ok(open.includes(w), w)
  assert.match(words(board({ phase: 'open', n: 0 })), /when Ana says so/); assert.match(words(board({ phase: 'call' }, 7)), /Game 1 of 2.* 7/)
  assert.match(words(board({ phase: 'play', left: 3 })), /on right now.*3 still play/); assert.match(words(board({ phase: 'play', left: 0 })), /All are through/)
  const table = words(board({ phase: 'table' }, 12)); for (const w of ['After game 1 of 2', 'Dog7', '+8', '20', 'You', '9.', name, 'counts double', 'in 12 seconds']) assert.ok(table.includes(w), w)
  assert.match(words(board({ phase: 'table', held: true }, 12)), /Ana has stopped the clock/); assert.match(words(board({ phase: 'table', n: 2 }, 12)), /The winners/)
  const end = words(board({ phase: 'end', n: 2 }, 90)); for (const w of ['Dog0 wins!', '20 points', 'Dog2', 'You']) assert.ok(end.includes(w), w)
  assert.match(words(board({ phase: 'end', n: 2, me: null, top: [['a', 'Ana', 5, 0, 1], ['b', 'Bo', 5, 0, 1], ['c', 'Cy', 1, 0, 3]] })), /They win together/); assert.match(words(board({ phase: 'end', top: [['a', 'Ana', 0, 0, 1]], me: null })), /What a night!/)
})
test('it is painted only when something else is to be seen', () => {
  const t = new Tally(() => ({})), [g, said] = pen(); let n = 0; const turns = night => { if (t.update(g, night)) n++ }
  turns(board({ phase: 'table' }, 20)); for (let i = 0; i < 60; i++) turns(board({ phase: 'table' }, 20 - i / 61)); assert.equal(n, 1, 'sixty pictures within a second'); turns(board({ phase: 'table' }, 18.9)); assert.equal(n, 2); assert.ok(said.length)
  assert.ok(Math.abs(t.left(board({ phase: 'table' }, 10)) - 0.5) < 1e-9); assert.equal(t.left(board({ phase: 'table', held: true }, 10)), -1); assert.equal(t.left(board({ phase: 'play' }, 400)), -1)
  turns(board({ phase: 'play', left: 4 }, 400)); n = 0; for (let i = 0; i < 99; i++) turns(board({ phase: 'play', left: 4 }, 400 - i)); turns(board({ phase: 'end' }, 90)); turns(board({ phase: 'end' }, 50)); assert.equal(n, 1, 'no clock to be seen, nothing to paint')
})
