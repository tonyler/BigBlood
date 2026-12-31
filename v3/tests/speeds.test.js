// check/race.mjs rushes through the map five times as fast, only to try the game out. Players keep the
// speeds they have (owner decision, 29 Dec 2026): here is how fast everybody and everything is, for good.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { village } from '../src/world/village.js'
import { ground, pool } from '../src/world/terrain.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { Rides } from '../src/game/rides.js'

const walls = new Float32Array(0)
walls.blocks = new Blocks(village().solids)
const near = (is, was, what) => assert.ok(Math.abs(is - was) <= was * 0.02, `${what}: ${is.toFixed(2)} m/s, it is ${was}. Speeds only change when the owner asks for it.`)

const PACE = { walk: 2.71, run: 4.82, creep: 1.08 }, RIDES = {
  'Steel truck': 18.58, 'Dune buggy': 21.23, 'Beach buggy': 21.23, 'Jungle truck': 18.58, 'Red truck': 18.58, 'Klin': 18.58, 'Village buggy': 21.23, 'Airfield buggy': 21.23, 'Woods buggy': 21.23, 'Cape buggy': 21.23, 'Howlhorn buggy': 21.23, 'River buggy': 21.23, 'Motorboat': 15.47, 'Jet ski': 21.38,
  'Red biplane': 28.62, 'Blue biplane': 28.62, 'Yellow biplane': 28.62, 'Green biplane': 28.62, 'Purple biplane': 28.62, 'Orange biplane': 28.62
}
test('a dog walks, runs and creeps as fast as always, however many pictures a second there are', () => {
  for (const rate of [30, 60, 144]) for (const [how, was] of Object.entries(PACE)) {
    const w = new Walker(walls); Object.assign(w, { x: -20, z: 161, yaw: Math.PI / 2 }); w.foot = ground(-20, 161)
    w.sprint = how === 'run' ? 1 : 0; w.crouch = how === 'creep'
    const go = seconds => { for (let n = 0; n < seconds * rate; n++) w.update(1 / rate, 0, 1) }
    go(1); const { x, z } = w; go(2)
    near(Math.hypot(w.x - x, w.z - z) / 2, was, `${how} at ${rate} pictures`)
  }
})
test('every car, boat and plane is as fast as always', () => {
  const all = new Rides(walls).list, names = new Set(all.filter(r => !r.spare).map(r => r.name))
  for (const name of names) {
    const walker = new Walker(walls), rides = new Rides(walls), car = rides.list.find(r => r.name === name)
    rides.board(walker, car, 0); walker.ride.way = null
    // On the runway, so that new land where they are parked does not count.
    if (!['plane', 'boat'].includes(car.family)) { Object.assign(car, { x: -20, z: 158, y: ground(-20, 158), yaw: Math.PI / 2 }); car.pose?.() }
    if (car.family === 'plane') Object.assign(car, { flying: true, s: 15, y: car.y + 60, path: 0 })
    if (car.family === 'boat') { Object.assign(car, { x: 560, z: -120, y: pool(560, -120) - car.make.draft, yaw: Math.PI / 2 }); car.pose() }
    let top = 0
    for (let n = 0; n < 240; n++) { walker.yaw = car.yaw; walker.pitch = 0; rides.update(1 / 60, walker, { gas: 1, boost: 1 }); top = Math.max(top, Math.hypot(car.vx ?? 0, car.vz ?? 0), Math.abs(car.speed)) }
    near(top, RIDES[name], name)
  }
  assert.equal(names.size, Object.keys(RIDES).length, 'and nothing new without a speed here')
  // What the three dogs hand over is made like one that was always there.
  const made = r => r.family + JSON.stringify(r.make), own = new Set(all.filter(r => !r.spare).map(made))
  for (const r of all.filter(r => r.spare)) assert.ok(own.has(made(r)), `${r.name} is made in its own way`)
})
test('the race of the check stays out of the game', () => {
  const all = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? all(new URL(e.name + '/', dir)) : [new URL(e.name, dir)])
  for (const file of all(new URL('../src/', import.meta.url))) if (/\.m?js$/.test(file.pathname)) {
    const text = readFileSync(file, 'utf8')
    assert.doesNotMatch(text, /from ['"][^'"]*check\/|import\(['"][^'"]*check\//, file.pathname)
  }
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /walker\.update\(dt,|walker\.update\(dt /, 'the walker gets the time that went by and nothing more')
})
