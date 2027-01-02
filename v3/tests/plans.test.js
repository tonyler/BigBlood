import test from 'node:test'
import assert from 'node:assert/strict'
import { PLOTS } from '../src/world/plots.js'

const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
const { Plans, drafts } = await import('../src/plans.js')
const home = PLOTS.find(p => p.name === 'East Gate 3'), [a, b, c, d] = home.at, eye = { x: (a + c) / 2, z: (b + d) / 2 }, rest = () => new Promise(setImmediate)
const draft = { title: 'Palace', wish: '', at: [0, 0], turn: 0, size: [8, 5, 8], list: [{ do: 'box' }] }
const land = ({ mine = true, of = {} } = {}) => {
  const shown = new Map(), frames = [], said = []
  const neighbours = { near: 1300, of, gap: ({ at: [p, q, r, s] }, x, z) => Math.hypot(Math.max(p - x, x - r, 0), Math.max(q - z, z - s, 0)), asks: async () => ({ standing: [{ work: 'w1' }, { work: 'w2' }] }), plans: (id, works, brief) => { works ? shown.set(id, { works, brief }) : shown.delete(id) } }
  const plans = new Plans({ land: { book: {}, state: p => p.id === home.id && mine ? { mine: 1 } : {} }, neighbours, works: () => ({ frame: f => frames.push(f) }), tells: t => said.push(t) })
  return { plans, shown, frames, said, neighbours }
}
test('a plan stays on the land outside of the studio, framed, and says once what it is', async () => {
  drafts.write({ [home.id]: draft }); const { plans, shown, frames, said } = land()
  for (let t = 1; t < 8; t++) { plans.update(eye, t, false); await rest() }
  assert.equal(shown.get(home.id).works.at(-1).work, 'plan'); assert.equal(shown.get(home.id).brief, false); assert.equal(frames.length, 1); assert.equal(said.length, 1); assert.match(said[0], /only a plan/)
})
test('in the studio it makes room, and is back afterwards', async () => {
  const { plans, shown } = land(); plans.update(eye, 1, false); await rest(); plans.update(eye, 2, true); assert.equal(shown.size, 0)
  plans.update(eye, 2.1, false); await rest(); assert.equal(shown.size, 1)
})
test('a studio that opens in that moment is not disturbed', async () => {
  const { plans, shown } = land({ of: { [home.id]: 'w1.1' } }); plans.update(eye, 1, false); plans.update(eye, 1.1, true); await rest(); assert.equal(shown.size, 0)
})
test('what the plan changes is not shown twice, the rest stays', async () => {
  drafts.write({ [home.id]: { ...draft, work: 'w1' } }); const { plans, shown } = land({ of: { [home.id]: 'w1.1 w2.1' } }); plans.update(eye, 1, false); await rest()
  assert.deepEqual(shown.get(home.id).works.map(w => w.work), ['w2', 'plan'])
})
test('it goes with the land, with the plan, and out of sight', async () => {
  drafts.write({ [home.id]: draft }); assert.equal(await (async () => { const { plans, shown } = land({ mine: false }); plans.update(eye, 1, false); await rest(); return shown.size })(), 0)
  const { plans, shown, frames } = land(); plans.update(eye, 1, false); await rest(); plans.update(eye, 3, false); assert.equal(shown.size, 1)
  plans.update({ x: eye.x + 5000, z: eye.z }, 5, false); assert.equal(shown.size, 0); assert.equal(frames.at(-1), null)
  plans.update(eye, 7, false); await rest(); assert.equal(shown.size, 1); drafts.write({}); plans.update(eye, 9, false); assert.equal(shown.size, 0)
})
