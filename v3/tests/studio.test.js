import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { beds, lot } from '../src/game/works.js'
import { PLOTS } from '../src/world/plots.js'

globalThis.matchMedia = () => ({ matches: false })
globalThis.document = { body: { classList: { toggle() {} } } }; globalThis.addEventListener ??= () => {}
const { Studio } = await import('../src/studio.js')

// The studio's view without a page round it: a camera, a plan, and a finger in the middle of the picture.
const home = PLOTS.find(p => p.name === 'East Gate 3')
const sees = draft => {
  const camera = new PerspectiveCamera(50, 2, 0.1, 500); camera.rotation.order = 'YXZ'
  const s = Object.assign(Object.create(Studio.prototype), { plot: home, lot: lot(home), open: true, k: 0, mid: null, view: { turn: 0.45, tilt: 0.5, far: 33 }, draft, panel: { offsetWidth: 0 }, camera: () => camera, page: { wide: 1000, high: 500, at: a => [a.clientX, a.clientY] }, minds() {} })
  const goes = (times, dt = 0.05) => {
    const ks = []
    for (let i = 0; i < times; i++) {
      const w = { x: 340, eye: 3, z: 40, yaw: 1, pitch: 0, roll: 0 }; s.update(w, dt, false); ks.push(s.k)
      camera.position.set(w.x, w.eye, w.z); camera.rotation.set(w.pitch, -w.yaw, w.roll); camera.updateMatrixWorld(true)
    }
    return ks
  }
  return { s, camera, goes }
}
const plan = { at: [0, 0], size: [8, 6, 8], turn: 0 }

test('the view flies to the plot and rests there', () => {
  const { goes } = sees({ ...plan }), ks = goes(60)
  assert.ok(ks.every((k, i) => !i || k >= ks[i - 1]), 'never back on its way')
  assert.ok(ks.slice(30).every(k => k === 1), 'and still once it is there')
})
test('and flies back when the studio closes', () => {
  const { s, goes } = sees({ ...plan }); goes(60); s.open = false
  const ks = goes(40); assert.ok(ks.every((k, i) => !i || k <= ks[i - 1])); assert.equal(ks.at(-1), 0)
})
test('a house is held by its roof as well as by its foot, and not from beside it', () => {
  const { s, camera, goes } = sees({ ...plan }); goes(200)
  const at = (x, y, z) => { const p = camera.position.clone().set(x, y, z).project(camera); return { clientX: (p.x + 1) * 500, clientY: (1 - p.y) * 250 } }
  const { x, z } = s.lot, low = beds(home, plan)[0], roof = low + 5.9, held = s.holds(at(x, roof, z)), [u, v] = s.points(at(x, roof, z), roof)
  assert.ok(held > low && held < low + 6.01, 'the roof'); assert.ok(Number.isFinite(s.holds(at(x, low + 0.1, z))), 'the foot'); assert.equal(s.holds({ clientX: 5, clientY: 495 }), null, 'the grass')
  assert.ok(Math.abs(u) < 0.01 && Math.abs(v) < 0.01, 'and a finger is where it points')
})
