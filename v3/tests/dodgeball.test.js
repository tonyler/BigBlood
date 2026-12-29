import test from 'node:test'
import assert from 'node:assert/strict'
import { DODGE } from '../src/world/courts.js'
import { layOut } from '../src/world/fields.js'
import { sheet } from '../src/world/kit.js'
import { Blocks } from '../src/world/blocks.js'
import { Ways } from '../src/game/ways.js'
import { CREW, Dodgeball, Dodger } from '../src/game/dodgeball.js'
import { Walker } from '../src/game/walker.js'
import { tidy } from '../src/character/looks.js'

const { hypot, abs } = Math
const bare = () => { const walls = new Float32Array(0); walls.blocks = new Blocks([]); return walls }
const ground = { height: () => 0, slope: () => [0, 0] }

// A game on a court, its clock ours. `skill`: a dog plays for the player.
function game(map, skill) {
  const walls = bare(), g = new Dodgeball(walls), w = skill === undefined ? new Walker(ground) : new Dodger(walls, 'me', { name: 'me', look: {}, skill })
  let now = 1000
  g.enter(map, w); g.ready(w)
  if (skill !== undefined) g.arm(w, 0)
  g.turn('count'); g.turn('play'); g.go(now); w.anew?.()
  return { g, w, run(seconds, act) { const seen = []; let over = null; for (let i = 0; i < seconds * 30 && over == null; i++) { now += 1 / 30; act?.(); over = g.update(now, w, 1 / 30); seen.push(...g.events.splice(0)) } return { over, seen } } }
}
// Free floor, with nothing between the two.
const spot = ({ at: [x, y, z] }) => [x - 5, y, z - 3]
// The others stand still, and only the ball and two dogs matter.
function duel(map = DODGE[0]) {
  const t = game(map), { g, w } = t, foe = g.fighters.find(o => o.bot), b = g.balls[0], [x, y, z] = spot(map)
  for (const o of g.fighters) if (o.bot) { o.body.think = () => {}; g.acts = () => {}; Object.assign(o.body, { sees: false, foe: null }); if (o !== foe) o.body.x += 500 }
  g.balls.length = 1
  t.stand = far => { foe.safe = g.me.safe = 0; Object.assign(w, { x, z: z + far, foot: y, rise: 0, yaw: 0, pitch: 0, grounded: true }); Object.assign(foe.body, { x, z, foot: y, rise: 0, yaw: Math.PI, pitch: 0 }) }
  return { ...t, foe, b, give: o => { if (b.by) b.by.ball = null; g.takesBall(o, b) } }
}

test('six courts: every start and every ball can be walked to, and nobody gets stuck', () => {
  assert.equal(DODGE.length, 6)
  assert.equal(new Set(DODGE.map(m => m.key)).size, 6)
  for (const m of DODGE) {
    const { kit, starts, gifts, box } = layOut(m), ways = new Ways(kit.solids, box, m.at[1] - 2)
    assert.ok(starts.length >= 8 && gifts.length >= 4, m.name)
    const from = starts.map(p => ways.near(...p)), reach = ways.reach(from[0])
    starts.forEach((p, i) => { const n = from[i]; assert.ok(n && hypot(n.x - p[0], n.z - p[2]) < 0.6 && abs(n.y - p[1]) < 0.4, `${m.name}: start ${i} is not free`); assert.ok(reach.has(n.id) && ways.reach(n).has(from[0].id), `${m.name}: start ${i} is cut off`) })
    for (const p of gifts) { const n = ways.near(...p); assert.ok(n && reach.has(n.id), m.name + ' has a ball out of reach') }
    assert.ok(kit.index.length / 3 < 260000 && sheet(kit.signs) <= 2048, m.name)
    const [a, b, c] = m.goals; assert.ok(a < b && b < c, m.name)
  }
})

test('the crew wears what there is to wear', () => {
  for (const { name, look } of CREW) for (const [k, v] of Object.entries(look)) assert.equal(tidy(look)[k], v, `${name}: ${k}`)
})

test('a whole match of dogs: everybody plays, balls stay on the court, and the outs are counted right', () => {
  const { g, w, run } = game(DODGE[0], 0.5), { over, seen } = run(200, () => { if (g.me.down) return; w.think(g, g.me, 1 / 30); g.fire = !!g.me.ball && g.me.wind < 0.9 && w.sees })
  assert.equal(over, g.me.outs)
  assert.ok(g.fighters.length === 6 && g.fighters.reduce((n, o) => n + o.outs, 0) >= 6)
  assert.ok(g.fighters.every(o => [o.body.x, o.body.foot, o.body.z].every(Number.isFinite) && o.body.foot > DODGE[0].at[1] - 3))
  assert.ok(g.fighters.reduce((n, o) => n + o.falls, 0) >= g.fighters.reduce((n, o) => n + o.outs, 0))
  for (const what of ['take', 'toss', 'thud', 'bonk', 'over']) assert.ok(seen.some(e => e[0] === what), 'nothing did ' + what)
  assert.ok(g.balls.every(b => [b.x, b.y, b.z].every(Number.isFinite) && b.y > DODGE[0].at[1] - 3))
})

test('one hit is enough, but only before the ball has touched the floor', () => {
  const { g, run, stand, foe, b, give } = duel()
  stand(4); give(g.me); assert.equal(g.gear(0).shots, 'Hold to throw')
  g.fire = true; run(0.8); stand(4); assert.equal(g.gear(0).shots, 'Let go!'); assert.equal(g.waits(), 1)
  g.fire = false; const { seen } = run(0.6)
  assert.equal(foe.falls, 1); assert.equal(g.me.outs, 1); assert.ok(seen.some(e => e[0] === 'throw') && seen.some(e => e[0] === 'bonk'))
  // The same one, rolling.
  const [x, y, z] = spot(g.map); run(4); stand(4); if (g.me.ball) g.loses(g.me); foe.tired = 1e9; const falls = foe.falls
  g.sends(g.me, b, [x, y + 0.14, z + 2, 0, -2, -6]); run(0.6)
  assert.equal(foe.falls, falls)
})

test('caught with empty paws: the one who threw it is out', () => {
  const { g, w, run, stand, foe, b, give } = duel(), [x, y, z] = spot(g.map)
  give(foe); stand(5); g.sends(foe, b, [x, y + 0.6, z + 0.6, 0, 1.2, 15]); foe.ball = null
  g.fire = true; const { seen } = run(0.4); g.fire = false
  assert.ok(seen.some(e => e[0] === 'caught' && e[4] === 1)); assert.equal(g.me.ball, b); assert.equal(foe.falls, 1); assert.equal(g.me.falls, 0); assert.equal(g.me.outs, 1)
  // Too early does not count.
  g.loses(g.me); run(4); stand(5); if (g.me.ball) g.loses(g.me); if (foe.ball) g.loses(foe); g.me.tired = 0
  g.fire = true; run(1 / 30); g.fire = false; run(0.45); stand(5); g.me.tired = 1e9; if (g.me.ball) g.loses(g.me)
  g.sends(foe, b, [x, y + 0.6, z + 0.6, 0, 1.2, 15]); run(0.5)
  assert.equal(g.me.falls, 1)
})

test('walking over a ball is enough: no key, whatever the paws just did, and it is not thrown at once', () => {
  const { g, w, run, stand, foe, b } = duel(), [x, y, z] = spot(g.map)
  foe.tired = 1e9; stand(5)
  Object.assign(b, { x: x + 0.9, y: y + 0.13, z: z + 3, vx: 0, vy: 0, vz: 0, by: null, from: null, hot: false, still: true, idle: 0 })
  run(0.2); assert.equal(g.me.ball, null)
  // Past it at arm's length, with the button pressed all the while.
  g.fire = true; const { seen } = run(0.6, () => { w.z -= 0.12 })
  assert.equal(g.me.ball, b); assert.ok(seen.some(e => e[0] === 'got')); assert.equal(g.me.wind, 0); assert.equal(g.gear(0).shots, 'Hold to throw')
  g.fire = false; run(0.1); assert.equal(g.me.ball, b)
})

test('there is a catch button only while there is something to catch', () => {
  const { g, run, stand, foe, b, give } = duel(), [x, y, z] = spot(g.map)
  stand(5); if (g.me.ball) g.loses(g.me); run(1); if (g.me.ball) g.loses(g.me); assert.equal(g.danger, false)
  give(foe); stand(9); g.sends(foe, b, [x, y + 0.6, z + 0.6, 0, 1.2, 15]); foe.ball = null; run(1 / 30)
  assert.equal(g.danger, true)
})

test('results: more outs are better, and medals follow the goals of a court', () => {
  const g = new Dodgeball(bare()), m = DODGE[2]
  assert.equal(g.low, false)
  assert.ok(new Set(m.goals.map(v => g.medal(m, v))).size === 3 && !g.medal(m, m.goals[0] - 1))
  assert.equal(g.show(1), '1 out'); assert.equal(g.show(7), '7 outs')
})
