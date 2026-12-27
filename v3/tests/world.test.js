import test from 'node:test'
import assert from 'node:assert/strict'
import { Block, SOURCE, floats, wasm } from './original.js'
import { SIZE, ground, heights, hill, pool } from '../src/world/terrain.js'
import { SHADE, barriers, plant } from '../src/world/plants.js'

const v = new Float32Array(SOURCE), shade = new Uint8Array(SHADE * SHADE)
const total = plant(v, shade), records = v.subarray(0, total * 8)

test('hills match the original at every corner', () => {
  const mesh = floats(174243), index = new Block(Uint16Array, 345600)
  assert.equal(wasm.scene(mesh.ptr, 174243, index.ptr, 345600), 345600)
  const old = mesh.view
  let worst = 0
  for (let i = 0; i < SIZE * SIZE; i++) worst = Math.max(worst, Math.abs(old[i * 3 + 1] - heights[i]))
  assert.ok(worst < 0.002, `worst height difference ${worst}`)
})
test('every tree, stone, log and blade stands where it did', () => {
  const source = floats(SOURCE), dark = new Block(Uint8Array, SHADE * SHADE)
  new Uint8Array(wasm.memory.buffer, dark.ptr, dark.length).fill(0)
  assert.equal(wasm.plant(source.ptr, SOURCE, dark.ptr, dark.length), total)
  const old = source.view
  let worst = 0, at = 0
  for (let i = 0; i < total * 8; i++) { const d = Math.abs(old[i] - records[i]); if (d > worst) { worst = d; at = i } }
  assert.ok(worst < 0.002, `record ${at >> 3} field ${at & 7}: ${old[at]} or ${records[at]}`)
  let off = 0
  const was = dark.view
  for (let i = 0; i < shade.length; i++) if (Math.abs(was[i] - shade[i]) > 2) off++
  assert.ok(off < 200, `${off} shade texels differ`)
  const walls = floats(4096 * 7), mine = barriers(records)
  assert.equal(wasm.barriers(source.ptr, total * 8, walls.ptr, 4096 * 7), mine.length)
  const theirs = walls.view
  mine.forEach((n, i) => assert.ok(Math.abs(n - theirs[i]) < 0.003))
})
test('mesh vertices meet ground', () => assert.ok(Math.abs(hill(3, -7) - ground(3, -7)) < 1e-5))
test('north summits stand above the pass', () => {
  assert.ok(hill(-18, -103) > hill(-7, -103))
  assert.ok(hill(3, -103) > 20)
})
test('pools stay shallow and banks rise above water', () => {
  for (const [x, z] of [[-12, -15], [28, 24]]) {
    assert.ok(ground(x, z) < pool(x))
    assert.ok(ground(x, z) + 0.82 > pool(x))
    assert.ok(ground(x + 7, z) > pool(x))
  }
})
