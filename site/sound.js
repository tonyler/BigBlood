// Sunvale sound. Every sound is computed here from noise and tones, so there is
// nothing to download. It reads only Blood's walker state and planted records,
// never the renderer.
const RATE = 24000, KEY = 'bigblood-muted', TAU = Math.PI * 2

// ---- Recipes ---------------------------------------------------------------
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const between = (a, b) => a + rnd() * (b - a)
const empty = s => new Float32Array(Math.round(s * RATE))
// Band-limited noise burst with a soft attack and an exponential tail.
function noise(out, at, length, low, high, gain, attack = .004, decay = length / 4) {
  const start = Math.round(at * RATE), n = Math.round(length * RATE)
  const a = 1 - Math.exp(-TAU * high / RATE), b = 1 - Math.exp(-TAU * low / RATE)
  let p = 0, q = 0, r = 0
  for (let i = 0; i < n && start + i < out.length; i++) {
    const t = i / RATE
    p += a * (rnd() * 2 - 1 - p); r += a * (p - r); q += b * (r - q)
    out[start + i] += (r - q) * gain * Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (n - i) / 60)
  }
}
// Sine that glides from one pitch to another.
function tone(out, at, length, from, to, gain, attack = .003, decay = length / 3) {
  const start = Math.round(at * RATE), n = Math.round(length * RATE)
  let phase = 0
  for (let i = 0; i < n && start + i < out.length; i++) {
    const t = i / RATE
    phase += TAU * (from + (to - from) * i / n) / RATE
    out[start + i] += Math.sin(phase) * gain * Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (n - i) / 60)
  }
}
function finish(out, peak = .8) {
  let max = 0
  for (const s of out) max = Math.max(max, Math.abs(s))
  if (max) for (let i = 0; i < out.length; i++) out[i] *= peak / max
  return out
}
// Fold the tail over the head so a loop has no seam.
function seamless(out, fade = .5) {
  const f = Math.round(fade * RATE), n = out.length - f, loop = out.slice(0, n)
  for (let i = 0; i < f; i++) {
    const t = i / f * Math.PI / 2
    loop[i] = out[i] * Math.sin(t) + out[n + i] * Math.cos(t)
  }
  return loop
}
const many = (count, make) => Array.from({length: count}, (_, i) => finish(make(i)))

const recipes = {
  // Paws: a padded thump, then the surface answering.
  grass: () => many(6, () => { const o = empty(.14)
    tone(o, 0, .06, between(120, 150), 70, .16)
    noise(o, .004, .11, 900, between(2600, 3600), .9, .012, .028)
    noise(o, between(.025, .045), .06, 1800, 4200, .35, .008, .016); return o }),
  dirt: () => many(6, () => { const o = empty(.12)
    tone(o, 0, .07, between(130, 170), 65, .35)
    noise(o, 0, .08, 200, between(900, 1300), 1.2, .004, .018)
    for (let k = 0; k < 4; k++) noise(o, between(.008, .06), .008, 1500, 3800, between(.15, .4)); return o }),
  rock: () => many(5, () => { const o = empty(.09)
    tone(o, 0, .045, between(230, 300), 150, .35, .002, .012)
    noise(o, 0, .03, 1400, between(3800, 5000), .8, .001, .006)
    noise(o, between(.018, .032), .012, 2500, 5500, .35, .001, .003); return o }),
  wood: () => many(5, () => { const o = empty(.14), f = between(170, 215)
    tone(o, 0, .13, f, f * .97, .6, .002, .028)
    tone(o, 0, .08, f * 2.41, f * 2.38, .25, .002, .015)
    noise(o, 0, .025, 800, 3000, .5, .001, .006); return o }),
  wade: () => many(6, () => { const o = empty(.34)
    noise(o, 0, .3, 350, between(1700, 2600), 1, .035, .075)
    for (let k = 0; k < 3; k++) { const f = between(330, 700); tone(o, between(.03, .2), .05, f, f * 1.8, between(.08, .16), .006, .018) }
    return o }),
  splash: () => many(3, () => { const o = empty(.8)
    tone(o, 0, .16, 150, 55, .4)
    noise(o, 0, .55, 250, 3600, 1, .012, .12)
    noise(o, .09, .6, 900, 4500, .4, .08, .15)
    for (let k = 0; k < 14; k++) { const f = between(350, 1100); tone(o, between(.08, .62), .05, f, f * 1.7, between(.03, .12), .005, .017) }
    return o }),
  jump: () => many(3, () => { const o = empty(.22)
    tone(o, 0, .09, between(150, 180), between(250, 290), .22, .008, .035)
    noise(o, 0, .2, 500, 2200, .9, .05, .05); return o }),
  land: () => many(3, () => { const o = empty(.22)
    tone(o, 0, .18, between(105, 130), 48, .9, .003, .045)
    noise(o, 0, .14, 120, 900, .9, .004, .03)
    noise(o, between(.03, .05), .1, 200, 1400, .4, .004, .022); return o }),
  // Dry corn leaves: a handful of papery strokes.
  corn: () => many(5, () => { const o = empty(.42)
    for (let k = 0; k < 9; k++) noise(o, between(0, .3), between(.03, .1), 1700, between(4500, 7500), between(.2, .9), .008, .018)
    return o }),
  // Three little songbirds and one soft dove.
  bird: () => [
    () => { const o = empty(.55); for (let k = 0; k < 3; k++) tone(o, k * .15, .1, 2500, 3500 - k * 200, .7, .018, .06); return o },
    () => { const o = empty(.7); tone(o, 0, .2, 3300, 2900, .7, .03, .2); tone(o, .26, .32, 2550, 2350, .7, .04, .25); return o },
    () => { const o = empty(.7); for (let k = 0; k < 8; k++) tone(o, k * .065, .05, 3700 - k * 110, 2900 - k * 70, .6, .008, .03); return o },
    () => { const o = empty(1.2); for (const [at, length] of [[0, .22], [.3, .42], [.82, .25]]) tone(o, at, length, 540, 490, .7, .07, .4); return o },
  ].map(make => finish(make())),
  // Loops.
  wind: () => { const o = empty(9)
    let a = 0, b = 0, c = 0
    for (let i = 0; i < o.length; i++) {
      a += .07 * (rnd() * 2 - 1 - a); b += .07 * (a - b); c += .008 * (b - c)
      const t = i / RATE
      o[i] = (b - c) * (.72 + .2 * Math.sin(TAU * t / 4.25) + .08 * Math.sin(TAU * t / 1.7))
    }
    return [finish(seamless(o))] },
  leaves: () => { const o = empty(6.5)
    noise(o, 0, 6.5, 1800, 5000, .12, .01, 1e9)
    for (let k = 0; k < 260; k++) noise(o, between(0, 6.4), between(.03, .12), 1600, between(3500, 6500), between(.08, .4), .02, .03)
    return [finish(seamless(o))] },
  water: () => { const o = empty(7)
    noise(o, 0, 7, 250, 1100, .25, .01, 1e9)
    for (let k = 0; k < 75; k++) {
      const f = between(320, 850)
      tone(o, between(0, 6.8), between(.05, .11), f, f * between(1.3, 1.9), between(.05, .2), .012, .03)
      if (k % 3 === 0) noise(o, between(0, 6.6), .3, 400, 1800, between(.1, .3), .1, .08)
    }
    return [finish(seamless(o))] },
  // Ready for items: call play(name). Not wired to the game yet.
  pickup: () => many(2, () => { const o = empty(.2)
    tone(o, 0, .08, 330, 520, .6, .006, .035); tone(o, .06, .12, 520, 700, .4, .006, .04)
    noise(o, 0, .08, 900, 3000, .25, .01, .02); return o }),
  throw: () => many(3, () => { const o = empty(.3)
    noise(o, 0, .28, 300, 1300, 1, .11, .06); noise(o, .05, .2, 900, 3000, .45, .07, .045); return o }),
  thud: () => many(3, () => { const o = empty(.2)
    tone(o, 0, .15, between(140, 175), 60, .8, .002, .032)
    noise(o, 0, .04, 700, 3200, .9, .001, .008)
    noise(o, between(.07, .09), .03, 700, 2600, .2, .001, .007); return o }),
  bite: () => many(3, () => { const o = empty(.3)
    for (const at of [0, .14]) {
      tone(o, at, .05, 220, 130, .2)
      for (let k = 0; k < 14; k++) noise(o, at + between(0, .065), between(.004, .012), 1100, between(3500, 6000), between(.2, 1), .001, .004)
    }
    return o }),
  stow: () => many(2, () => { const o = empty(.3)
    noise(o, 0, .2, 350, 2000, .8, .04, .05); noise(o, .09, .14, 600, 2400, .5, .02, .03)
    tone(o, .2, .08, 250, 170, .35, .004, .025); return o }),
}
export function bank() {
  seed = 7
  return Object.fromEntries(Object.entries(recipes).map(([name, make]) => [name, make()]))
}

// ---- Playback --------------------------------------------------------------
// Loudness of each voice before distance is applied.
export const level = {grass: .2, dirt: .2, rock: .17, wood: .24, wade: .25, splash: .5, jump: .2, land: .5,
  corn: .26, bird: .11, wind: .13, leaves: .13, water: .3, pickup: .25, throw: .3, thud: .4, bite: .3, stow: .25}
const loops = ['wind', 'leaves', 'water']
let ctx, master, meter, sounds, voices = 0, muted = false
const mix = {}, previous = {}, events = []
try { muted = localStorage.getItem(KEY) === '1' } catch {}
const live = () => ctx && !muted && !document.hidden && ctx.state === 'running'

function start() {
  if (muted || document.hidden) return
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    ctx = new Audio()
    master = ctx.createGain()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -8; limit.knee.value = 6; limit.ratio.value = 12
    limit.attack.value = .003; limit.release.value = .2
    meter = ctx.createAnalyser(); meter.fftSize = 2048
    master.connect(limit).connect(meter).connect(ctx.destination)
    sounds = {}
    for (const [name, list] of Object.entries(bank())) sounds[name] = list.map(data => {
      const b = ctx.createBuffer(1, data.length, RATE)
      b.getChannelData(0).set(data)
      return b
    })
    for (const name of loops) {
      const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner()
      source.buffer = sounds[name][0]; source.loop = true
      gain.gain.value = 0
      source.connect(gain).connect(pan).connect(master)
      source.start()
      mix[name] = {gain, pan}
    }
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}

export function play(name, {gain = 1, pan = 0, rate = .94 + Math.random() * .12} = {}) {
  if (!live() || !sounds[name] || voices >= 14) return false
  const list = sounds[name]
  let i = Math.random() * list.length | 0
  if (list.length > 1 && i === previous[name]) i = (i + 1) % list.length
  previous[name] = i
  const source = ctx.createBufferSource(), volume = ctx.createGain(), side = ctx.createStereoPanner()
  source.buffer = list[i]; source.playbackRate.value = rate
  volume.gain.value = level[name] * gain
  side.pan.value = Math.max(-1, Math.min(1, pan))
  source.connect(volume).connect(side).connect(master)
  voices++
  source.onended = () => { voices--; side.disconnect() }
  source.start()
  if (events.length >= 300) events.shift()
  events.push({name, gain: +gain.toFixed(2), pan: +pan.toFixed(2), at: +ctx.currentTime.toFixed(3)})
  return true
}

export function ambience(name, amount, pan = 0) {
  if (!live() || !mix[name]) return
  mix[name].gain.gain.setTargetAtTime(level[name] * amount, ctx.currentTime, .25)
  mix[name].pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, .15)
}

// ---- Controls --------------------------------------------------------------
const button = document.createElement('button')
button.id = 'mute'
button.style.cssText = 'position:fixed;top:12px;right:12px;padding:8px 13px;font-size:12px;z-index:2'
function label() {
  button.textContent = muted ? '🔇 Sound off' : '🔊 Sound on'
  button.title = 'Sound (M)'
  button.setAttribute('aria-pressed', String(muted))
}
export function mute(value = !muted) {
  muted = value
  try { localStorage.setItem(KEY, muted ? '1' : '0') } catch {}
  label()
  if (master) master.gain.value = muted ? 0 : 1
  if (muted) ctx?.suspend().catch(() => {})
  else start()
}
label()
button.onmousedown = a => a.preventDefault() // Space must keep meaning jump.
button.onclick = () => { mute(); button.blur() }
document.body.append(button)
addEventListener('keydown', a => {
  if (a.code === 'KeyM' && !a.repeat && !a.ctrlKey && !a.metaKey && !a.altKey) mute()
  else if (a.code !== 'Escape') start()
})
// Touch screens only count the release as permission to start audio.
for (const type of ['pointerdown', 'pointerup', 'touchend']) addEventListener(type, a => {
  if (a.target !== button) start()
})
document.addEventListener('visibilitychange', () => {
  if (!ctx) return
  if (document.hidden) ctx.suspend().catch(() => {})
  else if (!muted) ctx.resume().catch(() => {})
})

// ---- The walker ------------------------------------------------------------
// Same formulas as `trail`, `shore` and `crops` in walk/walk.blood.
const trail = z => 4.8 * Math.sin(z * .145) + 1.5 * Math.sin(z * .31)
const ponds = [[-12, -15], [28, 24]]
const fields = [[8, -20], [-24, 14]]
const inCorn = (x, z) => fields.some(([cx, cz]) => Math.abs(x - cx) < 6 && Math.abs(z - cz) < 5.5)
let trees, supports
// Trunks for leaves and birds; rocks, logs and rails for what paws stand on.
// Mirrors the shapes made by `barriers` in walk/walk.blood.
function survey(v) {
  trees = []; supports = []
  for (let a = 0; a < v.length; a += 8) {
    const [x, y, z, w, h, d, k, t] = v.subarray(a, a + 8)
    if (k === -1) break
    if (k === 2) trees.push([x, z])
    else if (k === 4 && h >= .2) supports.push({x, z, u: 0, v: 0, r: w * 1.02, top: y + h * .78, rise: 0, kind: 'rock'})
    else if (k === 8) supports.push({x, z, u: d * Math.sin(h), v: d * Math.cos(h), r: w, top: y + w, rise: t, kind: 'wood'})
    else if (k === 10) supports.push({x, z, u: 0, v: d, r: w, top: y + h, rise: t, kind: 'wood'})
  }
}
function surface(x, z, foot, depth) {
  if (depth > .03) return 'wade'
  for (const s of supports) {
    const px = x - s.x, pz = z - s.z
    if (Math.abs(px) > 3 || Math.abs(pz) > 3) continue
    const along = Math.max(-1, Math.min(1, (px * s.u + pz * s.v) / Math.max(1e-5, s.u * s.u + s.v * s.v)))
    if (Math.hypot(px - s.u * along, pz - s.v * along) < s.r + .27 && Math.abs(foot - s.top - along * s.rise) < .08) return s.kind
  }
  return Math.abs(x - trail(z)) < 1.2 ? 'dirt' : 'grass'
}

let walker, around = 0, bird = 3
// Call once per frame. `state` is Blood's array m, `records` returns the planted
// scenery (read once), `dt` is seconds since the last frame.
export function hear(state, records, dt) {
  if (!trees) survey(records())
  dt = Math.min(dt, .1)
  const x = state[16], z = state[17], yaw = state[18], sprint = state[52] > 0
  const foot = state[54], vy = state[55], grounded = state[56] > 0, depth = state[57]
  if (!walker) walker = {x, z, vy, depth, air: 0, fall: 0, gone: .3, still: 1, corn: .3}
  const w = walker
  let moved = Math.hypot(x - w.x, z - w.z)
  if (moved > 1) moved = 0
  // High refresh screens have frames with no physics tick, so wait before
  // deciding that the walker stopped.
  if (moved > dt * .4) w.still = 0
  else w.still += dt
  const walking = w.still < .1
  const wet = depth > .03

  if (vy > 2.5 && w.vy <= 2) play(wet ? 'wade' : 'jump')
  if (wet && w.depth <= .03 && w.vy < -1.5) {
    play('splash', {gain: Math.min(1, .35 - w.vy / 9)})
    w.air = w.fall = 0
  }
  if (grounded) {
    if (w.air > .12 && w.fall < -1.5 && !wet) {
      const force = Math.min(1, (-w.fall - 1.5) / 6)
      play('land', {gain: .3 + .7 * force})
      play(surface(x, z, foot, depth), {gain: 1 + force})
      w.gone = 0
    }
    w.air = w.fall = 0
  } else if (!wet) {
    w.air += dt
    w.fall = Math.min(w.fall, vy)
  }
  if (!walking) w.gone = .3
  else if (grounded || wet) {
    w.gone += moved
    const stride = wet ? .85 : sprint ? .72 : .55
    if (w.gone >= stride) {
      w.gone %= stride
      play(surface(x, z, foot, depth), {gain: (sprint ? 1 : .75) * (.85 + Math.random() * .3), pan: Math.random() * .16 - .08})
    }
  }
  if (walking && inCorn(x, z)) {
    w.corn += moved
    if (w.corn >= .5) { w.corn %= .5; play('corn', {gain: sprint ? 1 : .7, pan: Math.random() * .8 - .4}) }
  } else w.corn = .3
  w.x = x; w.z = z; w.vy = vy; w.depth = depth

  if (!live()) return
  // Where something is, as seen by the walker: distance and left/right.
  const at = (px, pz) => {
    const dx = px - x, dz = pz - z, distance = Math.hypot(dx, dz)
    return {distance, pan: (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(3, distance) * .85}
  }
  around -= dt
  if (around <= 0) {
    around = .12
    const t = ctx.currentTime
    ambience('wind', .7 + .2 * Math.sin(t * .23) + .1 * Math.sin(t * .071), .15 * Math.sin(t * .11))
    let near = 0, side = 0
    for (const [px, pz] of trees) {
      if (Math.abs(px - x) > 9 || Math.abs(pz - z) > 9) continue
      const {distance, pan} = at(px, pz), weight = Math.max(0, 1 - distance / 9) ** 2
      near += weight; side += weight * pan
    }
    ambience('leaves', Math.min(1, near * 1.4), near ? side / near : 0)
    const pond = ponds.map(p => at(...p)).sort((a, b) => a.distance - b.distance)[0]
    ambience('water', Math.max(0, 1 - Math.max(0, pond.distance - 5) / 15) ** 2, pond.pan)
  }
  bird -= dt
  if (bird <= 0) {
    bird = 3.5 + Math.random() * 8
    const close = trees.filter(([px, pz]) => Math.hypot(px - x, pz - z) < 32)
    const tree = close[Math.random() * close.length | 0]
    if (tree) {
      const {distance, pan} = at(...tree)
      play('bird', {gain: 1 - distance / 44, pan, rate: .92 + Math.random() * .16})
    }
  }
}

// For listening and testing from the console.
window.bigbloodSound = {play, ambience, mute, events,
  get state() { return {context: ctx?.state || 'none', muted, voices} },
  // Loudest sample leaving the game right now, 0 to 1.
  peak() {
    if (!meter) return 0
    const data = new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(data)
    return data.reduce((max, s) => Math.max(max, Math.abs(s)), 0)
  }}
