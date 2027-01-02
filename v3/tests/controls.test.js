import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Blocks } from '../src/world/blocks.js'
import { ground } from '../src/world/terrain.js'
import { Walker } from '../src/game/walker.js'
import { Rides } from '../src/game/rides.js'
import { near } from '../src/game/ride.js'
import { KINDS } from '../src/game/kinds.js'
import { village } from '../src/world/village.js'
import { DRAWS, GLYPHS } from '../src/glyphs.js'
import { Low, Pad, family, push } from '../src/pad.js'

// The menu asks the page a few things when it loads.
globalThis.matchMedia = () => ({ matches: false })
globalThis.document = { body: { classList: { toggle() {} } } }
const { chips, binds } = await import('../src/prompts.js'), { nearest, sane } = await import('../src/menu.js')

const fake = (more = {}) => ({ id: 'Xbox Wireless Controller', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), ...more })
const hold = (p, i, value = 1) => { p.buttons[i] = { pressed: value > 0.1, value } }

test('a stick at rest does nothing, near the edge it does all', () => {
  assert.deepEqual(push(0.1, -0.1), [0, 0, 0])
  assert.deepEqual(push(NaN, 0), [0, 0, 0])
  assert.equal(push(0, -0.95)[1], -1)
  assert.ok(push(0.3, 0)[0] > 0 && push(0.3, 0)[0] < 0.3)
})
test('a controller button is hit once, held, and freed once', () => {
  const p = fake(), pad = new Pad(() => [null, p])
  pad.read(1 / 60); assert.ok(!pad.busy && !pad.hit.size)
  hold(p, 0); pad.read(1 / 60); assert.ok(pad.hit.has('a') && pad.held.has('a') && pad.busy)
  pad.read(1 / 60); assert.ok(!pad.hit.has('a') && pad.held.has('a'))
  hold(p, 0, 0); pad.read(1 / 60); assert.ok(pad.freed.has('a') && !pad.held.has('a'))
  // A trigger that trembles is one pull.
  let hits = 0
  for (const v of [0.2, 0.5, 0.4, 0.5, 0.4, 0.2]) { hold(p, 7, v); pad.read(1 / 60); hits += pad.hit.has('rt') }
  assert.equal(hits, 1)
  p.axes = [0, -1, 1, 0]; pad.read(1 / 60)
  assert.ok(pad.ahead === 1 && pad.turn > 0 && pad.turn < 0.06)
  assert.deepEqual(pad.step, [0, -1])
  hold(p, 3); pad.read(1 / 60); pad.all = () => []; pad.read(1 / 60)
  assert.ok(!pad.held.size && !pad.one && !pad.ahead, 'pulled out, it lets go of everything')
})
test('a controller the browser does not know is left alone, and letters follow the maker', () => {
  const pad = new Pad(() => [fake({ mapping: '', axes: [1, 1, 1, 1] })]).read(1 / 60)
  assert.ok(pad.strange && !pad.one && !pad.side)
  assert.equal(new Pad(() => { throw new Error('not allowed') }).read(1 / 60).one, null)
  assert.deepEqual(['Xbox Wireless Controller', 'DualSense (Vendor: 054c)', 'Nintendo Switch Pro Controller', 'Something'].map(family), ['xbox', 'play', 'switch', 'xbox'])
})
test('crouch: a tap stays down until the next one, held it ends with the button', () => {
  const low = new Low(), go = (down, seconds, ends = false) => { let r; for (let i = 0; i < seconds * 60; i++) r = low.read(down, ends, 1 / 60); return r }
  assert.ok(go(true, 0.1) && go(false, 1)); assert.ok(!go(true, 0.1) && !go(false, 1))
  assert.ok(go(true, 1)); assert.ok(!go(false, 0.1))
  go(true, 0.1); assert.ok(go(false, 0.5)); assert.ok(!go(false, 0.1, true), 'a jump ends it'); assert.ok(!go(false, 0.5))
})
test('every deed has a drawing for the thumb and a name on keys and controllers', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), body = main.slice(main.indexOf('function action()'), main.indexOf('// Falling with a parachute'))
  const said = [...body.matchAll(/'([A-Z][A-Za-z ]+)'/g)].map(m => m[1]), rides = new Rides(new Float32Array(0))
  const words = [...said, ...village().uses.map(u => u.word), ...rides.list.flatMap(r => [r.word, 'Ride along']), 'Talk', 'Ask', 'Sit', 'Bite', 'Let go', ...KINDS.flatMap(k => k.use ? [k.use.word, k.use.stop ?? k.use.word] : [])]
  assert.ok(said.length > 8)
  // These show the thing itself.
  for (const w of words) if (!['Drop', 'Pick up', 'Put on'].includes(w)) assert.ok(GLYPHS[DRAWS[w]], `no drawing for "${w}"`)
  for (const [, name] of main.matchAll(/paint\(\w+, '[^']+', '(\w+)'\)/g)) assert.ok(GLYPHS[name], name)
  for (const deed of ['move', 'jump', 'interact', 'use', 'throw', 'menu']) for (const f of ['xbox', 'play', 'switch']) assert.ok(binds(deed)[1] && !/undefined/.test(chips(deed, 'keys') + chips(deed, 'pad', f)))
})
test('settings from the browser are checked, and the cross finds the next button', () => {
  assert.deepEqual(sane(null), sane({ keys: 'fast', flip: 1, evil: 2 }))
  assert.ok(sane({ keys: 1e9 }).keys <= 3 && sane({ size: -4 }).size >= 0.8 && sane({ flip: true }).flip === true)
  assert.equal(sane(null).near, true); assert.equal(sane({ near: false }).near, false)
  const box = (left, top) => ({ left, top, width: 50, height: 20 }), boxes = [['right', box(100, 4)], ['under', box(0, 60)], ['far', box(300, 0)]]
  assert.equal(nearest(box(0, 0), boxes, 1, 0), 'right'); assert.equal(nearest(box(0, 0), boxes, 0, 1), 'under'); assert.equal(nearest(box(0, 0), boxes, 0, -1), null)
})
test('pushed against a low block the dog climbs it by itself, if asked to', () => {
  const climbs = helps => {
    const walls = new Float32Array(0); walls.blocks = new Blocks([[39, 109, 43, 110.6, 1, 1.9]])
    const w = Object.assign(new Walker(walls), { x: 41, z: 112, foot: 1, yaw: 0, helps })
    for (let i = 0; i < 150; i++) w.update(1 / 60, 0, 1)
    return w.z < 110.6 && w.foot > 1.5 || w.z < 109
  }
  assert.ok(climbs(true)); assert.ok(!climbs(false))
})

// ---- The truck ------------------------------------------------------------------------
function road(speed) {
  const none = new Float32Array(0), w = new Walker(none), rides = new Rides(none), t = rides.get('truck')
  w.x = t.x + 1.6; w.z = t.z
  assert.ok(rides.board(w, t, 0))
  for (let i = 0; i < 240; i++) rides.update(1 / 60, w, {})
  Object.assign(t, { x: -2, z: 76, yaw: Math.PI, y: ground(-2, 76) + 0.1, vx: 0, vz: speed, vy: 0, spin: 0, wheel: 0 }); t.pose()
  w.yaw = t.yaw; w.ride.was = t.yaw
  return { w, rides, t }
}
test('let go of the steering key and the truck keeps its new way', () => {
  for (const keys of [0.12, 0.6]) {
    const { w, rides, t } = road(11), from = t.yaw; let most = 0
    for (let i = 0; i < 150; i++) { rides.update(1 / 60, w, { gas: 0.6, steer: i < keys * 60 ? 1 : 0 }); most = Math.max(most, Math.abs(near(t.yaw - from))) }
    const end = Math.abs(near(t.yaw - from))
    assert.ok(most > 0.05 && end > most * 0.85, `turned ${most.toFixed(2)}, kept ${end.toFixed(2)}`)
  }
})
test('with thumbs a look round does not turn the wheel, and the view comes back behind the truck', () => {
  const { w, rides, t } = road(11), from = t.yaw
  for (let i = 0; i < 40; i++) { w.yaw += 0.02; rides.update(1 / 60, w, { gas: 0.6, turned: true, free: true }) }
  assert.ok(Math.abs(near(t.yaw - from)) < 0.03 && near(w.yaw - t.yaw) > 0.6, `car ${near(t.yaw - from).toFixed(3)}, view ${near(w.yaw - t.yaw).toFixed(2)}`)
  for (let i = 0; i < 200; i++) rides.update(1 / 60, w, { gas: 0.6, free: true })
  assert.ok(Math.abs(near(w.yaw - t.yaw)) < 0.1)
})
test('getting out is far from the thumbs, and takes one touch', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(page, /\.by-touch\.leaving #act\{position:fixed;[^}]*top:max/)
  assert.match(main, /toggle\('leaving', !!car && !arcade\.away \|\| guarded\(\)\)/)
  assert.match(main, /act\.onpointerdown = \(\) => \{ press\[action\(\)\[1\]\] = true \}/)
})
test('driving and walking are even on fast screens too', () => {
  for (const hz of [75, 144]) {
    let seed = 7; const uneven = () => 1 / hz + ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 0.0005, { w, rides, t } = road(13)
    for (let i = 0; i < 100; i++) {
      const dt = uneven(), z = t.z
      rides.update(dt, w, { gas: 0.7 })
      if (i > 10) assert.ok(Math.abs((t.z - z) / dt / t.speed - 1) < 0.05, `truck at ${hz}: ${(t.z - z) / dt} for ${t.speed}`)
    }
    const dog = Object.assign(new Walker(new Float32Array(0)), { x: -2, z: 76, yaw: Math.PI }), paces = []
    for (let i = 0; i < hz * 2; i++) { const dt = uneven(), { x, z } = dog; dog.update(dt, 0, 1); if (i > hz) paces.push(Math.hypot(dog.x - x, dog.z - z) / dt) }
    const mean = paces.reduce((a, b) => a + b) / paces.length
    assert.ok(mean > 2 && paces.every(p => Math.abs(p / mean - 1) < 0.1), `walking at ${hz}`)
  }
})
test('looks change before the mirror only, and the menu leads to the questions and answers', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), main = read('src/main.js')
  assert.deepEqual([...main.matchAll(/.{32}dressing\(true\)/g)].map(m => m[0].trim()), ["if (spot.use.does === 'closet') dressing(true)"])
  assert.equal(binds('dress'), undefined)
  assert.ok(village().uses.some(u => u.does === 'closet'))
  const page = read('../site/faq.html')
  assert.ok(read('src/menu.js').includes("'./faq.html'") && page.includes('"./v3/fonts/') && !page.includes('"./fonts/') && !/<script/.test(page) && page.match(/https?:[^"]*/g).join() === 'https://faucet.solana.com')
})

test('a phone shows the controls and the menu button, and the menu has the players and the voice', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), page = read('index.html'), main = read('src/main.js')
  // Gone from a touch screen, unless the connection fails or the microphone is on.
  for (const by of ['.by-touch :is(', '(pointer:coarse){']) assert.match(page.split('\n').filter(l => l.includes(by + '#crowd')).join(), /#crowd:not\(\.odd\),#mic:not\(\[aria-pressed=true\]\)\)?\{display:none\}/)
  assert.match(read('src/menu.js'), /people: 'Players and voice'/)
  assert.match(main, /people: lobby\.roll, voice: \{/)
})
