import test from 'node:test'
import assert from 'node:assert/strict'
import { Frustum, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { village } from '../src/world/village.js'
import { Folk } from '../src/graphics/folk.js'
import { QUALITY } from '../src/graphics/quality.js'
import { dress } from '../src/character/wardrobe.js'
import { tidy } from '../src/character/looks.js'

const town = village(), any = () => ({ value: null })
const valley = { quality: QUALITY.low, uniforms: Object.fromEntries(['sunMap', 'sunMatrix', 'sunTexel', 'shade', 'plan', 'viewport', 'mirrored', 'waterY', 'eye'].map(k => [k, any()])) }
for (const p of town.folk) dress({ ...tidy(p.look), pack: '' })

const look = (camera, x, y, z, yaw) => {
  camera.position.set(x, y, z); camera.rotation.set(0, -yaw, 0); camera.updateMatrixWorld()
  return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
}

test('nobody of the village appears or goes within sight', t => {
  // Clothes are made for a few milliseconds a frame. Here a clock of its own counts, so that a busy computer changes nothing; what it costs is for check/browser.mjs.
  let clock = 0; t.mock.method(performance, 'now', () => clock += 0.02)
  const folk = new Folk(new Scene(), valley, town, QUALITY.low.folk), camera = new PerspectiveCamera(54, 16 / 9, 0.035, 1600)
  camera.rotation.order = 'YXZ'
  for (let k = 0; k < 400; k++) { look(camera, 0, 2, -40, Math.PI); folk.update(1 / 60, camera, { x: 0, z: -40, eye: 2 }, 1) }
  let most = 0, was = new Map()
  // Down the main street, looking around all the time, and out over the airfield.
  for (let k = 0; k < 900; k++) {
    const z = -40 + k * 0.25, yaw = Math.PI + 1.2 * Math.sin(k / 40), view = look(camera, 0, 2, z, yaw)
    folk.update(1 / 60, camera, { x: 0, z, eye: 2 }, 1)
    most = Math.max(most, folk.people.filter(p => p.on).length)
    for (const p of folk.people) {
      const at = new Vector3(p.at[0], p.at[1] + 0.5, p.at[2]), sight = view.containsPoint(at), last = was.get(p)
      if (sight && last?.sight && last.on !== p.on) assert.ok(p.d > folk.end(p, null) * 0.95 || p.house, `${p.name} ${p.on ? 'appears' : 'goes'} at ${p.d.toFixed(0)} m`)
      if (sight && !p.house && p.d < folk.end(p, null) * 0.95) assert.ok(p.on, `${p.name} is missing at ${p.d.toFixed(0)} m`)
      was.set(p, { sight, on: p.on })
    }
  }
  assert.ok(most > 12, 'more than a handful at once: ' + most)
})

test('dogs far away are made of much less', () => {
  const wish = { ...tidy(town.folk[0].look), pack: '' }, [fine, some, few] = [0, 0.018, 0.045].map(cell => dress(wish, cell))
  assert.ok(some.index.length < fine.index.length * 0.6 && few.index.length < fine.index.length * 0.2)
  for (const d of [some, few]) {
    assert.ok(d.position.every(Number.isFinite) && d.normal.every(Number.isFinite))
    assert.ok(d.index.every(i => i < d.info.length / 4))
    // As tall and as wide as the fine one, to a few centimetres.
    for (const a of [0, 1, 2]) for (const f of [Math.min, Math.max]) {
      const edge = v => { let m = v[a]; for (let i = a; i < v.length; i += 3) m = f(m, v[i]); return m }
      assert.ok(Math.abs(edge(d.position) - edge(fine.position)) < 0.04)
    }
  }
})
