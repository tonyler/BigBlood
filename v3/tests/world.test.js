import test from 'node:test'
import assert from 'node:assert/strict'
import { Block, SOURCE, floats, wasm } from './original.js'
import { CLIMB, LAKE, ground, hill, pool, shore, slope, snow } from '../src/world/terrain.js'
import { SNOWLINE, SUMMIT, WHITE } from '../src/world/lands.js'
import { CONTEST } from '../src/world/souls.js'
import { SHADE, barriers, plant } from '../src/world/plants.js'

const v = new Float32Array(SOURCE), shade = new Uint8Array(SHADE * SHADE)
const total = plant(v, shade), records = v.subarray(0, total * 8)

test('hills match the original at every corner', () => {
  const mesh = floats(174243), index = new Block(Uint16Array, 345600)
  assert.equal(wasm.scene(mesh.ptr, 174243, index.ptr, 345600), 345600)
  const old = mesh.view
  let worst = 0
  // Beyond the meadow the land is v3's own: the climb up the mountain and the village's vale.
  for (let x = -57; x <= 57; x++) for (let z = -57; z <= 57; z++) worst = Math.max(worst, Math.abs(old[((x + 120) * 241 + z + 120) * 3 + 1] - ground(x, z)))
  assert.ok(worst < 0.002, `worst height difference ${worst}`)
})
test('every tree, stone, log and blade stands where it did', () => {
  const source = floats(SOURCE), dark = new Block(Uint8Array, SHADE * SHADE)
  new Uint8Array(wasm.memory.buffer, dark.ptr, dark.length).fill(0)
  assert.equal(wasm.plant(source.ptr, SOURCE, dark.ptr, dark.length), total)
  const old = source.view
  let worst = 0, at = 0
  for (let i = 0; i < total * 8; i++) { if (Math.max(Math.abs(old[i & ~7]), Math.abs(old[(i & ~7) + 2])) > 54) continue; const d = Math.abs(old[i] - records[i]); if (d > worst) { worst = d; at = i } }
  assert.ok(worst < 0.002, `record ${at >> 3} field ${at & 7}: ${old[at]} or ${records[at]}`)
  let off = 0
  const was = dark.view
  for (let i = 0; i < shade.length; i++) if (Math.abs(was[i] - shade[i]) > 2) off++
  assert.ok(off < 200, `${off} shade texels differ`)
  const walls = floats(4096 * 7), mine = barriers(records)
  assert.equal(wasm.barriers(source.ptr, total * 8, walls.ptr, 4096 * 7), mine.length)
  const theirs = walls.view
  mine.forEach((n, i) => { const a = i - i % 7; if (Math.max(Math.abs(mine[a]), Math.abs(mine[a + 1])) < 54) assert.ok(Math.abs(n - theirs[i]) < 0.003) })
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

test('the mountain can be climbed on foot to the top', () => {
  for (let k = 1; k < CLIMB.length; k++) for (let t = 0; t <= 1; t += 0.05) {
    const [ax, az] = CLIMB[k - 1], [bx, bz] = CLIMB[k], x = ax + (bx - ax) * t, z = az + (bz - az) * t
    assert.ok(Math.hypot(...slope(x, z)) < 0.95, `too steep at ${x}, ${z}`)
  }
  const [x, z] = CLIMB.at(-1)
  assert.ok(ground(x, z) > 33)
})
test('snow lies only very high up, and round the village that wants it', () => {
  let dry = 0, white = 0, low = []
  for (let x = -1590; x < 1600; x += 20) for (let z = -1590; z < 1600; z += 20) {
    const y = ground(x, z); if (y < 0.5) continue
    dry++; if (snow(x, z) < 0.1) continue
    white++; if (y < SNOWLINE - 7 && Math.hypot(x - WHITE[0], z - WHITE[1]) > WHITE[3]) low.push([x, z, y | 0])
    }
  assert.deepEqual(low, []); assert.ok(white / dry < 0.04, `${white} of ${dry}`)
  assert.ok(snow(SUMMIT[0] + 6, SUMMIT[1] + 5) > 0.9); assert.ok(snow(-318, -668) > 0.8 && snow(CONTEST[0], CONTEST[1]) > 0.8)
})
test('the lake is deep and has a beach', () => {
  assert.ok(pool(LAKE.x, LAKE.z) - ground(LAKE.x, LAKE.z) > 3)
  assert.ok(shore(LAKE.x, LAKE.z) < 0.1)
  let last = ground(LAKE.x, LAKE.z)
  for (let x = LAKE.x; x < -24; x += 1) { assert.ok(ground(x, LAKE.z) - last < 0.75); last = ground(x, LAKE.z) }
})
