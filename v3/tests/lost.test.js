import test from 'node:test'
import assert from 'node:assert/strict'
import { guard, tally } from '../src/graphics/lost.js'
import { fell, learn, recall } from '../src/graphics/quality.js'

function page({ seen = true, kept = {} } = {}) {
  const canvas = new EventTarget(), p = { seen, plainer: 0, gaveUp: 0, reloads: 0, time: 1e6, waits: [], kept }
  guard(canvas, { plainer: () => p.plainer++, giveUp: () => p.gaveUp++, reload: () => p.reloads++, now: () => p.time, seen: () => p.seen, wait: f => p.waits.push(f), store: { getItem: k => p.kept[k] ?? null, setItem: (k, v) => { p.kept[k] = v } } })
  p.lose = () => { const e = new Event('webglcontextlost', { cancelable: true }); canvas.dispatchEvent(e); return e.defaultPrevented }
  p.back = () => canvas.dispatchEvent(new Event('webglcontextrestored'))
  p.later = () => { for (const f of p.waits.splice(0)) f() }
  return p
}
test('a lost picture: the page starts again once, plainer, whether the picture comes back or not', () => {
  const a = page()
  assert.ok(a.lose(), 'only then it may be given back'); assert.equal(a.plainer, 1)
  a.back(); a.later(); a.back(); assert.equal(a.reloads, 1)
  const b = page(); b.lose(); b.later(); assert.equal(b.reloads, 1)
})
test('behind other pages it is no sign of weakness, and waits until somebody looks', () => {
  const p = page({ seen: false })
  p.lose(); p.back(); p.later(); p.later(); assert.deepEqual([p.plainer, p.reloads], [0, 0])
  p.seen = true; p.later(); assert.equal(p.reloads, 1)
})
test('it does not start again for ever', () => {
  const kept = {}
  for (let n = 1; n <= 3; n++) { const p = page({ kept }); p.lose(); p.later(); assert.deepEqual([p.reloads, p.gaveUp], n < 3 ? [1, 0] : [0, 1]) }
  assert.deepEqual(tally([1, 2], 1e7), [[1e7], true], 'what was long ago does not count')
  assert.deepEqual(tally('nonsense', 5), [[5], true])
})
test('what the chip could not hold is not tried again soon', () => {
  const now = 1e12, note = fell('high', 'mid', now)
  assert.equal(recall(note, 'high', now + 1000), 'low')
  assert.equal(recall(fell('phone', 'phone', now), 'phone', now), 'pocket'); assert.equal(recall(fell('pocket', 'pocket', now), 'pocket', now), 'pocket')
  assert.equal(learn(note, { could: 'high', grade: 'low', pace: { step: 0, beaten: false, easy: 90 }, t: 90000, now }), null)
  assert.equal(recall({ ...note, grade: 'nonsense' }, 'high', now), 'high')
})
