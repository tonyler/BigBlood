// npm run race [quality] [pictures] [seed]: the owner's bar. Dogs, cars, planes and boats rush through the
// whole map FIVE TIMES as fast as anybody can play, with jumps, throws, caves and mini games in between,
// and at every picture it is asked: did it stop, was something not there yet, was a paint only now made?
//
// The game itself knows nothing of it: it runs at its own speed, only five of its steps go into one picture.
// No dots are drawn (see `blind` in chrome.mjs), for they say nothing without a real graphics chip; all
// that the page itself does, and hands to the chip, is the same. SAY=1 only tells and never fails.
import { end, page, within } from './chrome.mjs'

const [quality = 'pocket', many = 6000, seed = 1] = process.argv.slice(2), TIMES = +(process.env.TIMES ?? 5)
const begun = Date.now(), say = (...a) => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}s`, ...a), wrong = []
const must = (fine, what) => { if (!fine) { wrong.push(what); say('BROKEN:', what) } }
within(40)

// ---- What runs in the page.
const inside = async (TIMES, seed) => {
  const s = window.s = sunvale, w = s.walker, V = s.view, { valley } = V, R = window.race = { rows: [], stuck: 0, metres: 0, hops: 0, how: '' }
  const [{ WAYS, HILLWAYS }, { ground, land, TILE }, { flora }, { shore }] = await Promise.all(['world/under.js', 'world/terrain.js', 'world/flora.js', 'world/terrain.js'].map(f => import('/v3/src/' + f)))
  let state = seed * 7919 + 1, luck = state
  Math.random = () => (luck = luck * 48271 % 2147483647) / 2147483647      // the same race every time
  const roll = () => (state = state * 48271 % 2147483647) / 2147483647, among = l => l[Math.floor(roll() * l.length)], span = (a, b) => a + (b - a) * roll()
  // Which part of a picture takes long.
  const parts = {}, wrap = (o, name, as) => { const real = o?.[name]; if (real) o[name] = function (...a) { const t = performance.now(), r = real.apply(this, a); parts[as] = (parts[as] ?? 0) + performance.now() - t; return r } }
  for (const [o, name, as] of [[valley, 'update', 'valley'], [valley, 'outside', '-plants'], [valley.lands, 'update', '-land'], [valley.lands, 'make', '-new land'], [valley.woods, 'update', '-woods'], [V.under, 'update', 'caves'], [V.built, 'update', 'houses'], [V.folk, 'update', 'folk'], [V.guests, 'update', 'guests'], [V.machines, 'update', 'machines'],
    [V.hiding, 'look', 'hiding'], [V, 'print', 'three.js'], [V.small, 'update', 'small'], [V.traces, 'update', 'traces'], [V.plainer ?? valley.plainer, 'suit', '-plainer'], [V.arena, 'update', 'arena'], [V.arena, 'enter', 'arena opens']]) wrap(o, name, as)
  // What is handed to the chip.
  const gl = V.renderer.getContext(); let sent = 0
  for (const name of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D']) { const real = gl[name].bind(gl); gl[name] = (...a) => { const l = a.findLast(x => x?.byteLength), at = a.indexOf(l); sent += l ? typeof a.at(-1) === 'number' && name === 'bufferSubData' && a.length > 4 ? a.at(-1) * l.BYTES_PER_ELEMENT : l.byteLength : 0; return real(...a) } }
  // Which question to the chip had to wait for an answer.
  let wait = ['', 0]
  for (const name of ['linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getShaderPrecisionFormat', 'getParameter', 'getError', 'readPixels', 'finish', 'checkFramebufferStatus', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'bufferData', 'drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'clear', 'invalidateFramebuffer', 'blitFramebuffer', 'clientWaitSync', 'getQueryParameter']) { const real = gl[name]?.bind(gl); if (real) gl[name] = (...a) => { const t = performance.now(), r = real(...a), ms = performance.now() - t; if (ms > wait[1]) wait = [name, ms]; return r } }
  // Five steps, one picture.
  const draw = V.draw.bind(V); let step = 0, row = null
  V.draw = (...a) => {
    if (++step % TIMES) return
    for (const k in parts) parts[k] = 0
    sent = 0; wait = ['', 0]
    const t = performance.now(); draw(...a); const ms = performance.now() - t, { render } = V.renderer.info
    let bare = 0          // squares around one's feet where nothing is planted yet
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = Math.floor(w.x / TILE) + i, b = Math.floor(w.z / TILE) + j; if (Math.abs(a * TILE + TILE / 2) > 200 || Math.abs(b * TILE + TILE / 2) > 200) if (land((a + 0.5) * TILE, (b + 0.5) * TILE) > 0 && !flora.has(a, b)) bare++ }
    row = { ms, wait: wait[1] > 3 ? `${wait[0]} ${wait[1].toFixed(0)}` : '', how: R.how, at: [w.x, w.foot, w.z].map(Math.round), ...!V.arena.stage && { house: V.built.late, rock: V.under.late, land: valley.lands.late, bare: V.under.deep ? 0 : bare }, paints: __paints, calls: render.calls, k: Math.round(render.triangles / 1000), sent, parts: Object.entries(parts).filter(p => p[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') }
  }
  // In real time: what other threads get ready has no more time for it than it would have in play.
  R.picture = async () => {
    const t = performance.now(), was = [w.x, w.z]
    await __step(TIMES, 1000 / 60)
    const d = Math.hypot(w.x - was[0], w.z - was[1]), all = performance.now() - t
    if (d < 60) R.metres += d
    if (row) { row.step = (all - row.ms) / TIMES; row.fast = d * 60; R.rows.push(row); row = null }
    const rest = 1000 / 60 - (performance.now() - t); await new Promise(r => setTimeout(r, Math.max(0, rest)))
  }
  const key = (code, on = true) => window[on ? 'onkeydown' : 'onkeyup']({ code, repeat: false, target: document.body, preventDefault() {} })
  const still = () => { for (const k of ['KeyW', 'ShiftLeft', 'Space', 'KeyF', 'KeyC']) key(k, false) }
  const tap = code => { key(code); key(code, false) }
  const mischief = () => { const n = roll(); if (n < 0.05) tap('Space'); else if (n < 0.08) tap('KeyE'); else if (n < 0.1) { document.querySelector('#throw').onpointerdown(); document.querySelector('#throw').onpointerup() } else if (n < 0.11) tap('KeyF'); else if (n < 0.115) tap('KeyG'); else if (n < 0.12) s.watch.outside = !s.watch.outside }
  const spots = [[53, 105], [3, 105], [-330, 90], [-760, -120], [-640, -25], [-900, 260], [-805, 300], [-330, -690], [-458, -870], [-243, -900], [330, -690], [440, -985], [905, -110], [1060, -80], [400, 105], [330, -160], [60, 690], [-120, 640], [330, 560], [118, 556], [20, 372], [260, 405], [150, 590], [-60, 90], [-24, 154], [460, -780], [-460, 560]]
  // Runs, drives, flies or sails to one place after the other. `way`: [x, z, height or nothing].
  async function go(car, way, long) {
    let last = 1e9, slow = 0
    for (let i = 0, n = 0; i < way.length && n < long; n++) {
      const [x, z, up] = way[i], me = car ?? w, y = car ? car.y : w.foot, d = Math.hypot(x - me.x, z - me.z)
      if (d < (car?.family === 'plane' ? 24 : up === undefined ? 9 : 5)) { i++; last = 1e9; slow = 0; continue }
      if (car && w.ride?.car !== car) return                    // thrown out, or it broke
      w.yaw = Math.atan2(x - me.x, me.z - z) + (slow > 25 ? span(-1.5, 1.5) : 0)
      if (car?.family === 'plane') w.pitch = Math.max(-0.5, Math.min(0.5, Math.atan2((up ?? Math.max(land(me.x, me.z), land(x, z), 0) + 45) - y, Math.min(d, 90))))
      else w.pitch = span(-0.3, 0.2)
      key('KeyW'); key('ShiftLeft')
      if (!car) mischief(); else if (roll() < 0.01) tap('Space')
      await R.picture()
      slow = d > last - 0.3 ? slow + 1 : Math.max(0, slow - 1); last = Math.min(last, d)
      // Whoever hangs somewhere hops on: getting stuck is not what is tried here.
      if (slow > 60) { const k = Math.min(1, 25 / d), a = me.x + (x - me.x) * k, b = me.z + (z - me.z) * k; if (car) { Object.assign(car, { x: a, z: b, y: ground(a, b, up === undefined ? undefined : up + 1), yaw: w.yaw, vx: 0, vy: 0, vz: 0 }); if (car.w) car.w.fill(0); car.pose() } else s.stand(a, b, w.yaw, 0, up === undefined ? undefined : up + 1); slow = 0; last = 1e9; R.hops++ }
    }
  }
  const walkable = () => { for (;;) { const [x, z] = among(spots), a = x + span(-60, 60), b = z + span(-60, 60); if (land(a, b) > 0) return [a, b] } }
  const free = () => { if (w.ride) { const { car, seat } = w.ride; car.who[seat] = null; w.ride = null; car.reset() } Object.assign(w, { climb: null, tumble: null, dive: null }) }
  const board = (car, x, z, yaw, y) => {
    free(); s.stand(x, z, yaw)
    car.reset(); Object.assign(car, { x, z, yaw, y: y ?? ground(x, z), vx: 0, vz: 0 })
    if (car.family === 'plane') Object.assign(car, { flying: true, power: 1, s: 20, path: 0, pitch: 0 })
    car.pose(); s.rides.board(w, car, 0); w.ride.way = null
  }
  const kinds = {
    dog: async n => { free(); await go(null, [walkable(), walkable(), walkable()], n) },
    car: async n => { const [x, z] = walkable(), car = among(s.rides.list.filter(r => ['truck', 'buggy'].includes(r.kind) || r.family === 'car')); board(car, x, z, 0); await go(car, [walkable(), walkable(), walkable()], n) },
    plane: async n => { const [x, z] = among(spots), car = among(s.rides.list.filter(r => r.family === 'plane')); board(car, x, z, 0, Math.max(land(x, z), 0) + 60); await go(car, [among(spots), [-40, 345, 125], among(spots), [...among(spots), 160], among(spots)], n) },
    caves: async n => { free(); const way = among([...WAYS, ...HILLWAYS]).map(([x, z, f]) => [x, z, f]); if (roll() < 0.5) way.reverse(); const [x, z, f] = way[0]; s.stand(x, z, 0, 0, f + 1); await go(null, way.slice(1), n) },
    'car in the caves': async n => { const way = WAYS[1].map(([x, z, f]) => [x, z, f]), car = s.rides.list[0]; board(car, 146, 590, 0); await go(car, way, n) },
    boat: async n => { const car = among(s.rides.list.filter(r => r.family === 'boat')); board(car, 470, 110, 1.57, 0); await go(car, [[600, 150], [560, 300], [725, 335], [640, 420]], n) },
    'mini game': async n => { free(); const [kind, g] = among(Object.entries(s.arcade.games)); const map = among(g.maps); await s.stages.want(kind, map); s.arcade.play(kind, map); R.how = kind; for (let i = 0; i < Math.min(n, 90); i++) { key('KeyW'); w.yaw += span(-0.1, 0.1); mischief(); await R.picture() } s.arcade.leave() }
  }
  const order = ['dog', 'car', 'caves', 'plane', 'mini game', 'boat', 'car in the caves', 'dog', 'plane']
  let turn = 0
  R.run = async (pictures, only) => {
    const stop = R.rows.length + pictures
    while (R.rows.length < stop) { const how = R.how = only ?? order[turn++ % order.length]; await kinds[how](Math.min(260, stop - R.rows.length)); still() }
  }
}
try {
  const p = await page(quality), t = Date.now()
  await p.until('return !!window.sunvale', 400, 'Loading')
  say(`${quality}: loaded in ${((Date.now() - t) / 1000).toFixed(0)} s`)
  await p.run(`await __step(3);const f=document.querySelector('#name');f.querySelector('input').value='Check';f.requestSubmit();await __step(3);blind(true)`)
  await p.run(`await (${inside})(${TIMES},${seed})`)
  await p.run('while(s.view.rest?.length)await __step(1);await race.run(60);race.rows.length=0;race.metres=0')
  // Without a real chip all paints are still being made at this point: that is over first, or it would be blamed on the race.
  const paints = await p.run('while(s.view.rest?.length)await __step(1);const g=s.view.renderer.getContext();g.finish();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));race.rows.length=0;return __paints'), held = [await p.held()]
  let rows = []
  for (let n = 0; n < many; n += many / 8) {
    await p.run(`await race.run(${many / 8})`)
    rows = rows.concat(await p.run('return race.rows.splice(0)')); held.push(await p.held())
    say(`${rows.length} pictures, ${held.at(-1).map(m => m.toFixed(0)).join(' + ')} MB`)
  }
  const [metres, hops] = await p.run('return [race.metres,race.hops]'), sum = f => rows.reduce((a, r) => a + f(r), 0)
  const spread = f => { const l = rows.map(f).sort((a, b) => a - b), at = q => l[Math.min(l.length - 1, Math.floor(q * l.length))]; return [0.5, 0.95, 0.99, 1].map(q => at(q).toFixed(1)).join(' / ') }
  say(`${(metres / 1000).toFixed(1)} km in ${(rows.length / 60).toFixed(0)} s of play at ${TIMES} times the speed, up to ${Math.max(...rows.map(r => r.fast < 3600 ? r.fast : 0)).toFixed(0)} m/s; ${hops} times lifted out of a corner`)
  say('                                     half / 95% / 99% / worst')
  say(`milliseconds for a picture:          ${spread(r => r.ms)}`)
  say(`and for one step of the game:        ${spread(r => r.step)}`)
  say(`calls:                               ${spread(r => r.calls)}`)
  say(`thousand triangles:                  ${spread(r => r.k)}`)
  say(`thousand bytes to the chip:          ${spread(r => r.sent / 1000)}`)
  for (const [name, off] of [['a house or ruin', r => r.house ?? 1e9], ['land', r => r.land ?? 1e9]]) for (const near of [60, 150, 400]) say(`${name} not there yet within ${near} m: ${rows.filter(r => off(r) < near).length} pictures`)
  say(`rock of the caves not there yet: ${rows.filter(r => r.rock).length} pictures, trees around one's feet: ${rows.filter(r => r.bare).length}`)
  say('Slowest:'); for (const r of [...rows].sort((a, b) => b.ms - a.ms).slice(0, 12)) say(`  ${r.ms.toFixed(0)} ms, ${r.how}, ${r.at}: ${r.parts}; ${r.wait}; ${(r.sent / 1000).toFixed(0)} KB`)
  const by = {}; for (const r of rows) (by[r.how] ??= []).push(r)
  for (const [how, l] of Object.entries(by)) { const o = l.map(r => r.ms).sort((a, b) => a - b); say(`  ${how}: ${l.length} pictures, ${o[o.length >> 1].toFixed(1)} ms, 99%: ${o[Math.floor(o.length * 0.99)].toFixed(1)}; late: ${l.filter(r => (r.house ?? 1e9) < 150 || r.rock || (r.land ?? 1e9) < 400).length}`) }
  const made = rows.at(-1).paints - paints
  must(made === 0, `${made} paints were only made while playing`)
  must(!p.errors.length, `${p.errors.length} errors: ${[...new Set(p.errors)].slice(0, 3).join(' | ')}`)
  if (process.env.HEAP) await p.snapshot(process.env.HEAP)
  if (process.env.ROWS) (await import('node:fs')).writeFileSync(process.env.ROWS, JSON.stringify(rows))
} catch (e) { wrong.push(String(e.message ?? e)); say('FAILED:', e.stack) }
await end(wrong.length && !process.env.SAY ? 1 : 0)
