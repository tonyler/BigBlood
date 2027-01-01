import test from 'node:test'
import assert from 'node:assert/strict'
import { Arcade, COUNT, SOON } from '../src/game/arcade.js'
import { MAPS, layOut } from '../src/world/parkour.js'
import { MEDALS, medal } from '../src/game/parkour.js'

// A game that only counts, so that what is checked is what all games share.
const maps = [{ key: 'one', par: 10 }, { key: 'two', par: 20 }]
const toy = () => ({ name: 'Toy', maps, low: true, far: 0, time: 0, over: null, went: null, stood: [], medal: (m, t) => t < m.par ? 3 : 0, least: m => m.par * 0.4, enter(m) { this.map = m }, leave() { this.map = null }, ready(w, ...p) { this.stood.push(p); this.time = 0; this.over = null }, go(t) { this.went = t }, update(t) { if (this.went) this.time = t - this.went; const v = this.over; this.over = null; return v } })
const dog = () => ({ x: 5, z: 6, foot: 1, yaw: 2, go: [0, 0], drift: [0, 0] })
let time = 1.8e9 / 1
const now = () => time
const shelf = (all = {}) => ({ all, read() { return this.all }, write(v) { this.all = structuredClone(v) } })
const one = (store = shelf()) => new Arcade({ walker: dog(), games: { toy: toy() }, store, now })
const step = (seconds, ...all) => { for (let i = 0; i < seconds * 20; i++) { time += 0.05; for (const a of all) a.update(0.05) } }
const said = a => a.events.splice(0).map(e => e[0])
// Players who hear each other.
function company(n) {
  const all = Array.from({ length: n }, (_, i) => {
    const friends = Array.from({ length: n }, (_, k) => k).filter(k => k !== i).map(k => ({ id: 'dog' + k, name: 'Dog ' + k }))
    const a = new Arcade({ walker: dog(), games: { toy: toy() }, store: shelf(), now, friends: () => friends, id: () => 'dog' + i, send: (m, to) => { for (let k = 0; k < n; k++) if (k !== i && (!to || to === 'dog' + k)) all[k].heard('dog' + i, structuredClone(m)) } })
    return a
  })
  return all
}

test('alone: three, two, one, a time, and back to where one stood', () => {
  const a = one()
  a.play('toy', maps[0])
  assert.equal(a.phase, 'count'); assert.ok(a.away && a.frozen)
  Object.assign(a.walker, { x: 900, foot: 1000 })
  step(COUNT + 0.2, a)
  assert.deepEqual(a.events.splice(0), [['enter'], ['count', 3], ['count', 2], ['count', 1], ['go']])
  assert.equal(a.phase, 'play'); assert.ok(!a.frozen)
  a.game.over = 7.123; step(0.1, a)
  assert.equal(a.phase, 'done')
  assert.equal(a.result.time, 7.12); assert.ok(a.result.record); assert.equal(a.result.was, undefined); assert.equal(a.result.medal, 3)
  a.again(); step(COUNT + 0.2, a); a.game.over = 9; step(0.1, a)
  assert.ok(!a.result.record); assert.equal(a.result.was, 7.12)
  a.leave()
  assert.ok(!a.away); assert.deepEqual([a.walker.x, a.walker.foot, a.walker.z, a.walker.yaw], [5, 1, 6, 2])
  assert.equal(a.result, null, 'the card with the result has nothing to show any more')
})

test('best times stay in the browser, and nonsense in there is not believed', () => {
  const store = shelf(), a = one(store)
  a.play('toy', maps[0]); step(COUNT + 0.2, a); a.game.over = 8; step(0.1, a)
  assert.equal(one(store).best['toy/one'], 8)
  for (const bad of [null, 'x', { 'toy/one': 'fast' }, { 'toy/one': 0.1 }, { 'toy/one': NaN }, { 'toy/three': 9 }]) assert.deepEqual(one(shelf(bad)).best, {})
})

test('every day another map is the cup, and all maps get their turn', () => {
  const a = one(), seen = new Set()
  a.games.toy.maps = MAPS
  for (let i = 0; i < MAPS.length; i++) { seen.add(a.cup('toy').key); time += 86400 }
  assert.equal(seen.size, MAPS.length)
})

test('two who wait on one map start together by themselves, side by side', () => {
  const [a, b] = company(2)
  a.play('toy', maps[0], true); step(1, a, b)
  assert.equal(a.phase, 'wait'); assert.equal(a.soon, null)
  assert.ok(said(b).includes('calls')); assert.deepEqual(b.waiting().map(([f, , m]) => [f.id, m.key]), [['dog0', 'one']])
  b.play('toy', maps[0], true); step(1, a, b)
  assert.ok(a.soon > 0 && a.soon <= SOON)
  step(SOON + 0.8, a, b)
  assert.deepEqual([a.phase, b.phase], ['count', 'count']); assert.equal(a.round, b.round)
  assert.deepEqual([a.game.stood.at(-1), b.game.stood.at(-1)], [[0, 2], [1, 2]])
  step(COUNT + 0.6, a, b)
  assert.deepEqual([a.phase, b.phase], ['play', 'play'])
  assert.ok(Math.abs(a.game.went - b.game.went) < 0.8)
  a.game.far = 0.9; b.game.far = 0.3; step(0.6, a, b)
  assert.deepEqual(b.ranks().map(r => r.mine), [false, true])
  b.game.over = 6; step(0.6, a, b)
  assert.deepEqual(a.ranks().map(r => [r.mine, r.done]), [[false, true], [true, false]])
  a.game.over = 5; step(0.6, a, b)
  assert.deepEqual(a.ranks().map(r => r.time), [5, 6]); assert.ok(a.ranks()[0].mine)
  // Both now know the other's best time.
  assert.deepEqual(b.table('toy', maps[0]).map(r => r.slice(0, 2)), [[5, 'Dog 0'], [6, 'You']])
})

test('anybody may begin at once and takes along who waits, but nobody else', () => {
  const [a, b, c, d] = company(4)
  a.play('toy', maps[0], true); b.play('toy', maps[0], true); c.play('toy', maps[1], true); d.play('toy', maps[0])
  step(1, a, b, c, d)
  a.start(); step(1, a, b, c, d)
  assert.deepEqual([a, b, c].map(x => x.phase), ['count', 'count', 'wait'])
  assert.notEqual(d.round, a.round)
  assert.equal(a.ranks().length, 2)
  a.leave(); step(1, a, b, c, d)
  assert.equal(b.ranks().length, 1)
})

test('whoever falls silent is not waited for', () => {
  const [a, b] = company(2)
  a.play('toy', maps[0], true); b.play('toy', maps[0], true); step(1, a, b)
  assert.equal(a.mates().length, 1)
  step(6, a)
  assert.equal(a.mates().length, 0); assert.equal(a.soon, null)
})

test('strange messages change nothing', () => {
  const [a] = company(2)
  a.play('toy', maps[0], true); step(0.5, a); said(a)
  for (const m of [null, 5, 'on', [], ['on'], ['on', 'toy'], ['on', 'toy', 'three', 1, 1, 0, 0, 0], ['on', '__proto__', 'one', 1, 1, 0, 0, 0], ['on', 'constructor'], ['on', 'toy', 'one', 99, 1, 0, 0, 0], ['on', 'toy', 'one', 1, 1, 'x', 0, 0], ['on', 'toy', 'one', 1, 1, NaN, 0, 0], ['top', 'toy'], ['top', 'toy', 5], ['top', 'toy', [['one', 0.001, 0], ['one', 'x', 0], ['nope', 9, 0], ['one', 1e9, 0]]]]) a.heard('dog1', m)
  assert.equal(a.others.size, 0); assert.deepEqual(a.table('toy', maps[0]), []); assert.deepEqual(a.events, [])
  a.heard('dog1', ['on', 'toy', 'one', 3, 1, 50, 1e9, 1])
  const o = a.others.get('dog1'); assert.equal(o.far, 1); assert.equal(o.time, 3600)
})

test('medals are worth less the longer it takes', () => {
  const m = { par: 10 }
  assert.deepEqual([12, 17, 27, 40, 0].map(t => medal(m, t)), [3, 2, 1, 0, 0])
  assert.ok(MEDALS[0] > MEDALS[1] && MEDALS[1] > MEDALS[2])
  for (const map of MAPS) assert.ok(map.stars >= 1 && map.stars <= 5 && map.par > 10 && layOut(map).flags.length > 1, map.key)
})
