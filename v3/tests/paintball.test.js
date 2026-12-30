import test from 'node:test'
import assert from 'node:assert/strict'
import { PAINT, layOut } from '../src/world/fields.js'
import { sheet } from '../src/world/kit.js'
import { Blocks } from '../src/world/blocks.js'
import { Ways } from '../src/game/ways.js'
import { Bot } from '../src/game/fight.js'
import { Paintball } from '../src/game/paintball.js'
import { Walker } from '../src/game/walker.js'

const { hypot, abs } = Math
const bare = () => { const walls = new Float32Array(0); walls.blocks = new Blocks([]); return walls }
const ground = { height: () => 0, slope: () => [0, 0] }

// A game on a map, its clock ours. `skill`: a dog plays for the player.
function game(map, skill) {
  const walls = bare(), g = new Paintball(walls), w = skill === undefined ? new Walker(ground) : new Bot(walls, 'me', { name: 'me', look: {}, skill })
  let now = 1000
  g.enter(map, w); g.ready(w)
  if (skill !== undefined) g.arm(w, 0)
  g.turn('count'); g.turn('play'); g.go(now); w.anew?.()
  return { g, w, run(seconds, act) { const seen = []; let over = null; for (let i = 0; i < seconds * 30 && over == null; i++) { now += 1 / 30; act?.(); over = g.update(now, w, 1 / 30); seen.push(...g.events.splice(0)) } return { over, seen } } }
}

test('eight fields: every start and every gift can be walked to, and nobody gets stuck', () => {
  assert.equal(PAINT.length, 8)
  assert.equal(new Set(PAINT.map(m => m.key)).size, 8)
  for (const m of PAINT) {
    const { kit, starts, gifts, box } = layOut(m), ways = new Ways(kit.solids, box, m.at[1] - 2)
    assert.ok(starts.length >= 8 && gifts.length >= 2, m.name)
    const from = starts.map(p => ways.near(...p)), reach = ways.reach(from[0])
    starts.forEach((p, i) => { const n = from[i]; assert.ok(n && hypot(n.x - p[0], n.z - p[2]) < 0.6 && abs(n.y - p[1]) < 0.4, `${m.name}: start ${i} is not free`); assert.ok(reach.has(n.id) && ways.reach(n).has(from[0].id), `${m.name}: start ${i} is cut off`) })
    for (const p of gifts) { const n = ways.near(...p); assert.ok(n && reach.has(n.id), m.name + ' has a gift out of reach') }
    const back = new Map(), home = new Set([from[0].id]), todo = [from[0].id]
    for (const n of ways.nodes) for (const [to] of n.links) back.set(to, [...back.get(to) ?? [], n.id])
    while (todo.length) for (const b of back.get(todo.pop()) ?? []) if (!home.has(b)) { home.add(b); todo.push(b) }
    assert.ok([...reach].every(id => home.has(id)), m.name + ' has a place without a way back')
    assert.ok(kit.index.length / 3 < 260000 && sheet(kit.signs) <= 2048, m.name)
    const [a, b, c] = m.goals; assert.ok(a < b && b < c, m.name)
  }
})

test('a whole match of dogs: everybody plays, the time ends it, and the outs are counted right', () => {
  const { g, w, run } = game(PAINT[0], 0.5), { over, seen } = run(200, () => { if (!g.me.down) { w.think(g, g.me, 1 / 30); g.acts(g.me, 1 / 30) } })
  assert.equal(over, g.me.outs)
  assert.ok(g.fighters.length === 6 && g.fighters.reduce((n, o) => n + o.outs, 0) >= 6)
  assert.ok(g.fighters.every(o => [o.body.x, o.body.foot, o.body.z].every(Number.isFinite) && o.body.foot > PAINT[0].at[1] - 3))
  assert.ok(g.fighters.reduce((n, o) => n + o.falls, 0) >= g.fighters.reduce((n, o) => n + o.outs, 0))
  for (const what of ['splat', 'shot', 'over']) assert.ok(seen.some(e => e[0] === what), 'nothing did ' + what)
  assert.ok(g.marks.length > 20 && g.marks.every(m => m.size > 0 && m.at.every(Number.isFinite)))
})

test('three hits take a dog out, one on the head does, and a hopper runs empty', () => {
  const { g, w, run } = game(PAINT[0]), foe = g.fighters.find(o => o.bot)
  // The others stand still and hold their fire.
  for (const o of g.fighters) if (o.bot) { o.body.think = () => {}; o.body.aims = () => null; o.body.sees = false }
  const face = (high, count) => {
    foe.safe = g.me.safe = 0
    const out = foe.falls
    for (let i = 0; i < 200 && foe.falls === out && count > 0; i++) {
      const [x, y, z] = g.map.at, b = foe.body
      Object.assign(w, { x, z: z + 3, foot: y, rise: 0, yaw: 0, grounded: true }); Object.assign(b, { x, z, foot: y, rise: 0 })
      w.pitch = Math.atan2(y + high - w.eye, 3); g.fire = true
      const before = g.me.ammo; run(1 / 30); if (g.me.ammo < before) count--
    }
    g.fire = false; run(0.5); return foe.falls - out
  }
  assert.equal(face(0.35, 2), 0); foe.hurt = 0
  assert.equal(face(0.35, 4), 1)
  assert.equal(g.me.outs, 1); assert.equal(g.feed.at(-1)[1], foe)
  const full = g.me.ammo; g.reload(); assert.equal(g.gear(0).shots, 'Reload…'); run(1.4); assert.ok(g.me.ammo > full && g.me.ammo === 30)
})

test('results: more outs are better, and medals follow the goals of a map', () => {
  const g = new Paintball(bare()), m = PAINT[2]
  assert.equal(g.low, false)
  assert.deepEqual([0, ...m.goals].map(v => g.medal(m, v)), [g.medal(m, 0), ...m.goals.map(v => g.medal(m, v))])
  assert.ok(new Set(m.goals.map(v => g.medal(m, v))).size === 3 && !g.medal(m, m.goals[0] - 1))
  assert.equal(g.show(1), '1 out'); assert.equal(g.show(7), '7 outs')
})

test('a splat has its own size from the start, whatever the time of day', async () => {
  const { Splats } = await import('../src/graphics/splats.js'), { Group, Matrix4 } = await import('three')
  const s = new Splats(() => ({ matrix: new Matrix4() }), new Group(), {}, 5, []), age = s.marks.sets.look.array
  // The games count the seconds from 1970, a whole number of which does not fit into 32 bits.
  for (let k = 0; k < 200; k++) {
    const t = 1798500000 + k * 1.37, mark = { at: [1400, 1001, -1800], n: [0, 1, 0], size: 0.3, hue: '2f8fe0', seed: 1, turn: 0 }, game = { marks: [mark], balls: [], gifts: [] }
    s.update(game, t); assert.equal(age[1], 0, `${t}`)
    s.update(game, t + 0.5); assert.ok(abs(age[1] - 0.5) < 0.001, `${t}: ${age[1]}`)
  }
})

test('a thumb is helped towards the dog it nearly looks at, gently, and never held back', () => {
  const { g, w } = game(PAINT[0]), foe = g.fighters.find(o => o.bot), f = foe.body
  g.solids = []; for (const o of g.fighters) if (o.bot && o !== foe) o.down = 1e9
  foe.down = 0; Object.assign(f, { x: w.x, z: w.z - 12, foot: w.foot, go: [0, 0] }); w.yaw = 0.12; w.pitch = 0
  assert.deepEqual(g.nudge(1 / 60), [0, 0], 'nothing without a wish')
  g.fire = true; const [a] = g.nudge(1 / 60); assert.ok(a < 0 && a > -0.03)
  assert.equal(g.nudge(1 / 60, 0.05)[0], 0, 'who looks away is let go')
  for (let i = 0; i < 60; i++) { const [a, b] = g.nudge(1 / 60); w.yaw += a; w.pitch -= b }
  assert.ok(abs(w.yaw) < 0.02 && g.looks())
  w.yaw = 0.6; assert.deepEqual(g.nudge(1 / 60), [0, 0], 'too far off')
  g.solids = [[w.x - 2, w.z - 6, w.x + 2, w.z - 5, w.foot - 1, w.foot + 4]]; w.yaw = 0.1; assert.deepEqual(g.nudge(1 / 60), [0, 0], 'not through a wall')
})
