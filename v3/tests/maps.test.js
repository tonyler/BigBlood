import test from 'node:test'
import assert from 'node:assert/strict'
import { MAPS, layOut } from '../src/world/parkour.js'
import { THEMES, aloft } from '../src/world/arenas.js'
import { PAINT } from '../src/world/fields.js'
import { DODGE } from '../src/world/courts.js'
import { MAPS as TRACKS } from '../src/world/race.js'
import { GONE } from '../src/game/parkour.js'
import { stage } from './runner.js'
const DT = 1 / 60
const tick = (me, ahead = 0) => { me.t += DT; me.game.update(me.t, me.w, DT); me.w.update(DT, 0, ahead) }
const stand = (me, d, x = d.x, z = d.z) => Object.assign(me.w, { x, z, foot: d.top, rise: 0, grounded: true, tumble: null })

test('there are two dozen maps and eight big ones, each with a name, a theme and a place of its own', () => {
  assert.equal(MAPS.length, 32); assert.equal(MAPS.filter(m => m.crowd).length, 8)
  for (const k of ['key', 'name', 'about']) assert.equal(new Set(MAPS.map(m => m[k])).size, 32)
  const all = [...MAPS, ...TRACKS, ...PAINT, ...DODGE]
  assert.equal(new Set(all.map(m => (m.place ?? m.at) + '')).size, all.length)
  assert.ok(new Set(MAPS.map(m => m.theme)).size >= 12)
  for (const m of [...MAPS, ...TRACKS, ...PAINT]) assert.ok(m.wild || THEMES[m.theme], m.key)
})

// What may touch: a platform and the one after it, also where the way parts and comes together again.
const next = (a, b) => b.from === a.i || (a.lane === undefined || b.lane === undefined || a.lane === b.lane) && b.i === a.i + 1 || a.of && b.lane === undefined && b.go - a.go < 2
test('no way crosses itself, and none reaches as far as the next one', () => {
  for (const m of MAPS) {
    const { decks, middle } = layOut(m)
    for (const d of decks) assert.ok(aloft(d.top) && Math.abs(d.x - middle[0]) + d.hx < 92 && Math.abs(d.z - middle[2]) + d.hz < 92, m.key)
    for (const [i, a] of decks.entries()) for (const b of decks.slice(i + 1)) if (!next(a, b)) assert.ok(Math.abs(a.x - b.x) > a.hx + b.hx - 0.02 || Math.abs(a.z - b.z) > a.hz + b.hz - 0.02 || Math.abs(a.top - b.top) > 1.6, `${m.key} ${a.i} ${b.i}`)
  }
})

test('a fall costs time, not the way since the last flag', () => {
  const me = stage(MAPS[0]), { game, w } = me, [, second] = game.stage.way.flags
  me.t = 100; game.go(100)
  Object.assign(w, { x: (second.on[0] + second.on[2]) / 2, z: (second.on[1] + second.on[3]) / 2, foot: second.at[1], grounded: true }); tick(me)
  assert.equal(game.flag, 1); assert.deepEqual(game.events.splice(0).map(e => e[0]), ['flag'])
  w.foot = second.fall - 1; tick(me)
  assert.equal(game.falls, 1); assert.ok(Math.hypot(w.x - second.at[0], w.z - second.at[2]) < 0.6 && Math.abs(w.foot - second.at[1]) < 0.1)
  assert.ok(game.running && game.time > 0)
})

test('whatever turns, swings or punches throws a dog over', () => {
  const met = { sweepers: 0, swings: 0, fists: 0 }
  for (const m of MAPS) for (const kind in met) {
    const me = stage(m), { game, w } = me, one = game.stage[kind][0]
    if (!one) continue
    game.go(0); game.flag = game.stage.way.flags.findLastIndex(f => f.deck <= one.deck.i)
    for (let i = 0; i < 60 * 14 && !w.tumble; i++) { stand(me, one.deck, one.at[0] + (kind === 'sweepers' ? 0.9 : 0), one.at[2]); tick(me) }
    assert.ok(w.tumble, `${m.key} ${kind}`); met[kind]++
  }
  for (const kind in met) assert.ok(met[kind] > 1, kind)
})

test('tiles that blink are there, tremble, and are gone for a while', () => {
  let seen = 0
  for (const m of MAPS) {
    const me = stage(m), f = me.game.stage.movers.find(f => f.deck.kind === 'blink')
    if (!f) continue
    seen++
    let here = 0, gone = 0, weak = 0
    for (let t = 0; t < f.deck.every * 2; t += DT) { me.game.move(t, DT); f.there ? here++ : gone++; if (f.there && f.there < 1) weak++; assert.equal(f.b[5], f.there ? f.deck.top : GONE) }
    assert.ok(here > gone * 0.8 && gone > 20 && weak > 20, m.key)
  }
  assert.ok(seen > 2)
})

test('on the moon one falls slowly, and back in the village as always', () => {
  const me = stage(MAPS.find(m => m.theme === 'moon'))
  assert.ok(me.w.g < 7 && me.w.arena)
  me.game.leave(me.w)
  assert.ok(me.w.g === 12 && !me.w.arena)
})

test('all players see the same thing at the same time', () => {
  for (const m of MAPS) {
    const a = stage(m), b = stage(m)
    for (let t = 0; t < 9; t += 0.31) b.game.move(t, 0.31)
    a.game.move(777.7, 0, true); b.game.move(777.7, 0, true)
    assert.deepEqual(a.game.stage.movers.map(f => [...f.b]), b.game.stage.movers.map(f => [...f.b]))
  }
})

test('twenty dogs have room on a big map, at the start and after a fall', () => {
  for (const m of MAPS.filter(m => m.crowd)) {
    const me = stage(m), { game, w } = me, { flags, decks } = game.stage.way, at = []
    const over = f => w.x > f.on[0] + 0.2 && w.x < f.on[2] - 0.2 && w.z > f.on[1] + 0.2 && w.z < f.on[3] - 0.2
    for (let i = 0; i < m.crowd; i++) { game.ready(w, i, m.crowd); assert.ok(over(flags[0]), `${m.key} ${i}`); at.push([w.x, w.z]) }
    for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.8, m.key)
    game.go(0)
    for (const [i, f] of flags.entries()) {
      const spots = new Set()
      for (let n = 0; n < m.crowd; n++) { game.flag = i; game.back(w); assert.ok(over(f), `${m.key} flag ${i}`); spots.add(w.x.toFixed(1) + w.z.toFixed(1)) }
      assert.ok(spots.size > m.crowd / 2, `${m.key} flag ${i}`)
      for (let n = 0; n < 30; n++) tick(me)
      assert.ok(w.grounded && !w.tumble && Math.abs(w.foot - f.at[1]) < 0.1, `${m.key} stands at flag ${i}`)
    }
    // Between two flags there is always more than one way.
    for (let leg = 0; leg + 1 < flags.length; leg++) if (decks.some(d => d.leg === leg && d.lane !== undefined)) assert.ok(new Set(decks.filter(d => d.leg === leg && d.lane !== undefined).map(d => d.lane)).size > 1, m.key)
  }
})
