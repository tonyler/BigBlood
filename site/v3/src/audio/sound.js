// Sunvale sound. Plays small real recordings and reads only Blood's walker state and planted records,
// never the renderer.
const KEY = 'bigblood-muted'

// ---- Recordings -----------------------------------------------------------
// Public-domain (CC0) field recordings; sources in audio/CREDITS.md.
const files = {shots: './audio/shots.mp3', piano: './audio/piano.mp3', leaves: './audio/leaves.mp3', water: './audio/water.mp3'}
// Every one-shot lives in shots.mp3: [start, length] in seconds.
const shots = {"grass":[[0.2,0.2],[0.55,0.2],[0.9,0.2],[1.25,0.2],[1.6,0.2],[1.95,0.2]],"dirt":[[2.3,0.1653],[2.6153,0.0961],[2.8615,0.073],[3.0845,0.1192],[3.3537,0.1577],[3.6613,0.1461]],"rock":[[3.9575,0.08],[4.1874,0.065],[4.4024,0.085],[4.6374,0.05],[4.8373,0.04]],"wood":[[5.0273,0.0889],[5.2663,0.0678],[5.484,0.1059],[5.7399,0.0805],[5.9703,0.0889]],"wade":[[6.2093,0.265],[6.6242,0.255],[7.0292,0.235],[7.4142,0.265],[7.8292,0.2]],"splash":[[8.1791,1.1],[9.4291,1.2]],"jump":[[10.7791,0.1739],[11.103,0.1538],[11.4068,0.1904]],"land":[[11.7472,0.3],[12.1973,0.3],[12.6472,0.3]],"corn":[[13.0973,0.18],[13.4272,0.26],[13.8372,0.5],[14.4872,0.255],[14.8922,0.5]],"pickup":[[15.5422,0.2458],[15.9379,0.1041]],"stow":[[16.1921,0.35],[16.6921,0.35]],"throw":[[17.1921,0.4073],[17.7494,0.343]],"thud":[[18.2424,0.22],[18.6124,0.1499],[18.9123,0.1571]],"bite":[[19.2194,0.15],[19.5194,0.145],[19.8144,0.2],[20.1643,0.185]],"bird":[[20.4993,0.43],[21.0793,1.39],[22.6193,0.35],[23.1192,0.365]]}
// Loops carry a little of their other end, so MP3 padding cannot make a seam.
const loopPoints = {"leaves":[0.5,10],"water":[0.5,10]}
const address = path => path.startsWith('data:') ? path : new URL(path, import.meta.url).href + new URL(import.meta.url).search
const downloads = Object.fromEntries(Object.entries(files).map(([name, path]) =>
  [name, fetch(address(path)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]))

// ---- Playback --------------------------------------------------------------
// Loudness of each voice before distance is applied.
export const level = {grass: .3, dirt: .3, rock: .22, wood: .3, wade: .3, splash: .5, jump: .2, land: .45,
  corn: .35, bird: .14, music: .16, leaves: .35, water: .28, pickup: .25, throw: .3, thud: .4, bite: .35, stow: .25,
  hiss: .1, beep: .1, strike: .3, click: .3, creak: .22,
  snow: .34, stroke: .3, bubble: .22, horn: .34, skid: .3, crash: .6, door: .35, tick: .2, cheer: .2, yap: .13, open: .5, flap: .3, bounce: .4, whoosh: .22, pop: .26, splat: .3, clack: .3, drip: .2, sneeze: .3, sniff: .2}
// Short sounds made from numbers: seconds, then the wave at a moment t with fresh noise n.
const {sin, exp, PI} = Math
const made = {
  hiss: [.95, (t, n) => n * (.55 + .25 * sin(t * 41) * sin(t * 17)) * Math.min(1, t * 40, (.95 - t) * 12)],
  beep: [.16, t => sin(2 * PI * (t < .07 ? 1240 : 930) * t) * Math.min(1, t * 200, (.16 - t) * 40)],
  strike: [.42, (t, n) => t < .1 ? n * (.35 + .65 * (sin(t * 900) > 0)) * Math.min(1, t * 90) : n * .3 * exp(-(t - .1) * 11)],
  click: [.06, (t, n) => (n * .5 + sin(2 * PI * 2300 * t)) * exp(-t * 110)],
  // Fibres slip one after another, each a tiny knock.
  creak: [.5, (t, n) => { const p = (t * (46 + 34 * t)) % 1; return (sin(p * 34) * exp(-p * 7) + n * .06) * sin(PI * t / .5) }],
  // Snow gives way in many small crunches.
  snow: [.2, (t, n) => n * (.35 + .65 * (sin(t * 310 + sin(t * 97) * 3) > .1)) * Math.min(1, t * 60) * exp(-t * 15)],
  stroke: [.55, (t, n) => n * .8 * sin(PI * t / .55) ** 2 * (.7 + .3 * sin(t * 44))],
  bubble: [.3, t => [0, .09, .17].reduce((sum, at, k) => t < at ? sum : sum + sin(2 * PI * (420 + k * 130 + 900 * (t - at)) * (t - at)) * exp(-(t - at) * 38), 0)],
  horn: [.55, t => (Math.sign(sin(2 * PI * 392 * t)) * .3 + Math.sign(sin(2 * PI * 494 * t)) * .3) * Math.min(1, t * 60, (.55 - t) * 18)],
  skid: [.35, (t, n) => (n * .5 + sin(2 * PI * (700 + 60 * sin(t * 90)) * t) * .25) * sin(PI * t / .35)],
  crash: [.8, (t, n) => (n * exp(-t * 7) + sin(2 * PI * 70 * t) * exp(-t * 9) + .4 * sin(2 * PI * 531 * t) * exp(-t * 12))],
  door: [.22, (t, n) => (n * .5 + sin(2 * PI * 95 * t)) * exp(-t * 26)],
  // Air drawn in, and out it comes; and two short sniffs.
  sneeze: [.52, (t, n) => { const u = t - .3; return u < 0 ? n * .16 * (t / .3) ** 2 + .12 * sin(2 * PI * (560 + 900 * t) * t) * (t / .3) ** 2 : (n * .8 * exp(-u * 22) + (sin(2 * PI * (900 * u - 1300 * u * u)) + .4 * sin(4 * PI * (900 * u - 1300 * u * u))) * .55 * exp(-u * 15)) * Math.min(1, u * 300) }],
  sniff: [.34, (t, n) => { const u = t % .17 / .13; return u < 1 ? n * .55 * sin(PI * u) ** 2 : 0 }],
  yap: [.12, t => { const u = t / .12, f = 520 + 360 * sin(PI * u); return (sin(2 * PI * f * t) + .5 * sin(4 * PI * f * t) + .25 * sin(6 * PI * f * t)) * .5 * sin(PI * u) }],
  // A canopy: the cloth rustles out of its bag and claps open.
  open: [.75, (t, n) => t < .3 ? n * .45 * (t / .3) * (.5 + .5 * sin(t * 190)) : n * exp(-(t - .3) * 9) + sin(2 * PI * 62 * (t - .3)) * exp(-(t - .3) * 11)],
  flap: [.3, (t, n) => n * .7 * sin(PI * t / .3) * (.4 + .6 * (sin(t * 120) > 0))],
  bounce: [.42, t => sin(2 * PI * (150 * t + 210 * t * t + 5 * sin(t * 60) / 60)) * Math.min(1, t * 90) * exp(-t * 8)],
  whoosh: [.28, (t, n) => n * .8 * sin(PI * t / .28) ** 2],
  // A paint marker: a puff of air behind a wooden knock; the ball bursts; a hopper clicks home.
  pop: [.13, (t, n) => (sin(2 * PI * (330 * t - 900 * t * t)) * exp(-t * 34) + n * .5 * exp(-t * 60)) * Math.min(1, t * 600)],
  splat: [.2, (t, n) => (n * .8 * exp(-t * 30) + sin(2 * PI * (190 * t - 300 * t * t)) * .7 * exp(-t * 22) + n * .3 * (sin(t * 260) > .2) * exp(-t * 14)) * Math.min(1, t * 300)],
  clack: [.3, (t, n) => [0, .17].reduce((sum, at, k) => t < at ? sum : sum + (n * .5 + sin(2 * PI * (900 - k * 260) * t)) * exp(-(t - at) * 70), 0)],
  // A drop falls into a pool.
  drip: [.26, t => sin(2 * PI * (900 * t + 2600 * t * t)) * exp(-t * 26) * Math.min(1, t * 400) + .4 * (t > .07 ? sin(2 * PI * 1750 * (t - .07)) * exp(-(t - .07) * 40) : 0)],
  tick: [.05, t => sin(2 * PI * 880 * t) * exp(-t * 90)],
  cheer: [1.1, (t, n) => n * sin(PI * t / 1.1) * (.6 + .4 * sin(t * 26 + 2 * sin(t * 9)))]
}
function make(name) {
  const [seconds, wave] = made[name], rate = ctx.sampleRate, buffer = ctx.createBuffer(1, seconds * rate | 0, rate), out = buffer.getChannelData(0)
  for (let i = 0, soft = 0; i < out.length; i++) out[i] = soft += (wave(i / rate, Math.random() * 2 - 1) - soft) * .55
  return buffers[name] = buffer
}
const loops = ['leaves', 'water']
let ctx, master, game, dull, stone, drop = 2, tune, meter, playing = 0, muted = false
const buffers = {}
const mix = {}, previous = {}, events = [], talkers = new Map()
// Where the walker is and faces, updated every frame.
const ear = {x: 0, z: 0, yaw: 0}
try { muted = localStorage.getItem(KEY) === '1' } catch {}
let hushed = false, mouth = false
// Somebody can be heard, or this player speaks to the hall.
const busy = () => talkers.size > 0 || mouth
const away = () => document.hidden || hushed
const live = () => ctx && !muted && !away() && ctx.state === 'running'

async function load(name) {
  const bytes = await downloads[name]
  if (!bytes) return
  try { buffers[name] = await ctx.decodeAudioData(bytes) } catch { return }
  if (!loops.includes(name)) return
  const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner()
  const [from, length] = loopPoints[name]
  source.buffer = buffers[name]; source.loop = true
  source.loopStart = from; source.loopEnd = from + length
  gain.gain.value = 0
  source.connect(gain).connect(pan).connect(game)
  source.start(0, from)
  mix[name] = {gain, pan}
}
function start() {
  // Muting or tabbing away silences the game, never the people talking.
  if ((muted || away()) && !busy()) return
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
    // Everything the game makes goes through `game`, so voices can stay clear.
    game = ctx.createGain(); dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 20000; dull.Q.value = .3
    game.connect(dull).connect(master)
    // What stone throws back: silent until somebody walks into a cave.
    stone = ctx.createGain(); stone.gain.value = 0
    const wait = ctx.createDelay(1), soft = ctx.createBiquadFilter(), again = ctx.createGain()
    wait.delayTime.value = .21; soft.type = 'lowpass'; soft.frequency.value = 1500; again.gain.value = .46
    dull.connect(stone).connect(wait).connect(soft).connect(again).connect(wait); soft.connect(master)
    tune = ctx.createGain(); tune.connect(game)
    game.gain.value = muted || away() ? 0 : 1
    for (const name in downloads) load(name)
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}

export function play(name, {gain = 1, pan = 0, rate = .94 + Math.random() * .12} = {}) {
  if (!live() || playing >= 14 || !(made[name] || buffers.shots && shots[name])) return false
  const list = shots[name] ?? [[0, made[name][0]]]
  let i = Math.random() * list.length | 0
  if (list.length > 1 && i === previous[name]) i = (i + 1) % list.length
  previous[name] = i
  const source = ctx.createBufferSource(), volume = ctx.createGain(), side = ctx.createStereoPanner()
  source.buffer = made[name] ? buffers[name] ?? make(name) : buffers.shots; source.playbackRate.value = rate
  volume.gain.value = level[name] * gain
  side.pan.value = Math.max(-1, Math.min(1, pan))
  source.connect(volume).connect(side).connect(game)
  playing++
  source.onended = () => { playing--; side.disconnect() }
  const [from, length] = list[i]
  source.start(0, from, length + .05)
  if (events.length >= 300) events.shift()
  events.push({name, gain: +gain.toFixed(2), pan: +pan.toFixed(2), at: +ctx.currentTime.toFixed(3)})
  return true
}

export function ambience(name, amount, pan = 0) {
  if (!live() || !mix[name]) return
  mix[name].gain.gain.setTargetAtTime(level[name] * amount, ctx.currentTime, .25)
  mix[name].pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, .15)
}

// For what keeps sounding: engines, wind and the bands in the village, see bands.js.
export const desk = () => live() ? {ctx, out: game, piano: buffers.piano, at} : null
// Under water everything is dull.
export const sink = deep => { if (ctx) dull.frequency.setTargetAtTime(deep > .5 ? 520 : 20000, ctx.currentTime, .08) }

// In a cave everything comes back from the walls, and somewhere water drips.
export function vault(deep, dt) {
  if (!ctx) return
  stone.gain.setTargetAtTime(deep * .42, ctx.currentTime, .4)
  if (deep < .5 || (drop -= dt) > 0) return
  drop = 1.4 + Math.random() * 5
  play('drip', {gain: .25 + .75 * Math.random(), pan: Math.random() * 1.8 - .9, rate: .75 + .5 * Math.random()})
}

// ---- Music ----------------------------------------------------------------
// Original slow piano phrases with long quiet gaps, played from a few sampled
// notes. Each sample is [MIDI note, start, length] in piano.mp3.
export const keys = [[45,0.2,3.2],[53,3.55,3.2],[57,6.9,3.2],[65,10.25,3.2],[69,13.6,3.2],[77,16.95,3.2],[81,20.3,3.2]]
// [beat, MIDI note, loudness]; a beat is .85 s.
const phrases = [
  [[0,48,.7],[0,55,.5],[1,76,.8],[2,79,.6],[3.5,74,.7],[5,45,.7],[5,52,.5],[6,72,.8],[8,71,.5],[9,67,.6]],
  [[0,53,.7],[0,60,.4],[.5,69,.6],[1.5,72,.7],[2.5,76,.8],[5,48,.6],[5,55,.4],[6,74,.6],[7,72,.7]],
  [[0,45,.7],[1,57,.4],[2,64,.5],[3,71,.7],[4.5,72,.8],[7,41,.7],[8,53,.4],[9,69,.7],[11,67,.5]],
  [[0,79,.6],[1,76,.5],[2,72,.7],[2,48,.6],[4.5,74,.6],[5.5,69,.7],[5.5,53,.5],[8,67,.6],[8,43,.6]],
  [[0,52,.6],[0,59,.4],[2,67,.6],[2.5,71,.5],[3,74,.7],[6,53,.6],[6,57,.4],[7,72,.8],[10,76,.5]],
]
let echo, nextMusic = 0, lastPhrase = -1
// Schedule one phrase and return how many seconds it lasts.
export function phrase() {
  if (!live() || !buffers.piano) return 0
  if (!echo) {
    echo = ctx.createGain()
    const delay = ctx.createDelay(1), soft = ctx.createBiquadFilter(), feedback = ctx.createGain()
    delay.delayTime.value = .43; soft.type = 'lowpass'; soft.frequency.value = 1800; feedback.gain.value = .38
    echo.connect(tune)
    echo.connect(delay).connect(soft).connect(feedback).connect(delay)
    feedback.connect(tune)
  }
  let i = Math.random() * phrases.length | 0
  if (i === lastPhrase) i = (i + 1) % phrases.length
  lastPhrase = i
  const start = ctx.currentTime + .1
  for (const [beat, midi, loudness] of phrases[i]) {
    const [root, from, length] = keys.reduce((a, b) => Math.abs(b[0] - midi) < Math.abs(a[0] - midi) ? b : a)
    const source = ctx.createBufferSource(), volume = ctx.createGain()
    source.buffer = buffers.piano; source.playbackRate.value = 2 ** ((midi - root) / 12)
    volume.gain.value = level.music * loudness
    source.connect(volume).connect(echo)
    source.onended = () => volume.disconnect()
    source.start(start + beat * .85, from, length)
  }
  if (events.length >= 300) events.shift()
  events.push({name: 'music', gain: 1, pan: 0, at: +start.toFixed(3)})
  return Math.max(...phrases[i].map(n => n[0])) * .85 + 3
}

// ---- Controls -------------------------------------------------------------
// M, or the menu, silences the game; voices stay on.
export const silent = () => muted
// A controller's buttons are no event a page is told of: the game tells it here.
export const wake = () => start()
// Game volume now; sleep the audio engine when there is nothing to hear.
function settle() {
  if (game) game.gain.value = muted || away() ? 0 : 1
  if ((muted || away()) && !busy()) ctx?.suspend().catch(() => {})
  else start()
}
// The game waits, for instance while a phone is held upright.
export function hush(value) {
  if (hushed === value) return
  hushed = value
  settle()
}
export function mute(value = !muted) {
  muted = value
  try { localStorage.setItem(KEY, muted ? '1' : '0') } catch {}
  settle()
}
addEventListener('keydown', a => {
  if (a.target?.matches?.('input[type=text]')) return
  if (a.code === 'KeyM' && !a.repeat && !a.ctrlKey && !a.metaKey && !a.altKey) mute()
  else if (a.code !== 'Escape') start()
})
// Touch screens only count the release as permission to start audio.
for (const type of ['pointerdown', 'pointerup', 'touchend']) addEventListener(type, start)
document.addEventListener('visibilitychange', () => { if (ctx) settle() })

// Where something is, as seen by the walker: distance and left/right.
function at(px, pz) {
  const dx = px - ear.x, dz = pz - ear.z, distance = Math.hypot(dx, dz)
  return {distance, pan: (dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / Math.max(3, distance) * .85}
}

// ---- Proximity voice chat --------------------------------------------------
// The game's network code hands over each player's audio stream and position;
// nothing here opens a microphone or a connection.
const NEAR = 2, FAR = 18 // metres: full volume up to NEAR, silent from FAR
export const voiceGain = distance => Math.max(0, Math.min(1, 1 - (distance - NEAR) / (FAR - NEAR))) ** 2
let ticker, heardAt = -1
function follow() {
  if (!ctx) return
  const now = ctx.currentTime
  let talking = false
  for (const t of talkers.values()) {
    const where = t.position && at(...t.position)
    // Over the radio somebody is close wherever they are.
    const near = t.clear ? 1 : Math.max(where ? voiceGain(where.distance) : 0, t.radio ? .75 : 0)
    t.gain.gain.setTargetAtTime(near * t.volume, now, .08)
    t.pan.pan.setTargetAtTime(where ? Math.max(-1, Math.min(1, where.pan)) : 0, now, .08)
    t.meter.getFloatTimeDomainData(t.data)
    const rms = Math.sqrt(t.data.reduce((sum, v) => sum + v * v, 0) / t.data.length)
    t.speaking = rms > .02
    if (t.speaking && near * t.volume > .05) talking = true
  }
  // While someone nearby talks, the game steps back, the music further.
  if (talking) heardAt = now
  const duck = heardAt >= 0 && now - heardAt < .6
  game.gain.setTargetAtTime(muted || away() ? 0 : duck ? .5 : 1, now, duck ? .08 : .4)
  tune.gain.setTargetAtTime(duck ? .4 : 1, now, duck ? .08 : .8)
}

// `make(ctx)` gives where the sound comes from, and what is to be done when it is over.
function talker(id, make, more) {
  talkers.get(id)?.stop()
  const entry = {volume: 1, position: null, speaking: false, radio: false, ...more}
  talkers.set(id, entry)
  start()
  if (!ctx) { talkers.delete(id); return null }
  const [source, ends] = make(ctx)
  entry.meter = ctx.createAnalyser(); entry.meter.fftSize = 1024
  entry.data = new Float32Array(1024)
  entry.gain = ctx.createGain(); entry.gain.gain.value = 0
  entry.pan = ctx.createStereoPanner()
  source.connect(entry.meter)
  source.connect(entry.gain).connect(entry.pan).connect(master)
  ticker ??= setInterval(follow, 80) // keeps working in a background tab
  entry.at = (x, z) => { entry.position = [x, z] }
  entry.stop = () => {
    if (talkers.get(id) !== entry) return
    talkers.delete(id)
    source.disconnect(); entry.pan.disconnect(); ends()
    if (!talkers.size) {
      clearInterval(ticker); ticker = undefined; heardAt = -1
      tune.gain.value = 1
      settle()
    }
  }
  return entry
}
// Add one remote player. Call .at(x, z) as they move and .stop() when they leave.
export const voice = (id, stream) => talker(id, ctx => {
  // Chrome only feeds a remote stream to Web Audio while an element plays it.
  const keep = new window.Audio()
  keep.muted = true; keep.srcObject = stream
  keep.play()?.catch(() => {})
  return [ctx.createMediaStreamSource(stream), () => { keep.srcObject = null }]
})
// Somebody on the stage of the Town Howl, see hall.js: as near as can be, wherever one sits.
export const herald = (id, make) => talker('stage ' + id, make, {clear: true})
// This player speaks there: the engine runs for that too, however silent the game is.
export function speaks(on) {
  mouth = on
  if (on) start(); else settle()
  return ctx
}

// Another player's paw step, jump, landing or item sound, from where they are.
export function playAt(name, x, z, gain = 1, rate) {
  const {distance, pan} = at(x, z), near = voiceGain(distance)
  return near > 0 && play(name, {gain: gain * near, pan, rate})
}

// ---- The walker ------------------------------------------------------------
// Same formulas as `trail`, `shore` and `crops` in walk/walk.blood.
const trail = z => 4.8 * Math.sin(z * .145) + 1.5 * Math.sin(z * .31)
const ponds = [[-12, -15], [28, 24], [-47, 88]]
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
function ground(x, z, foot, depth) {
  if (depth > .03) return 'wade'
  for (const s of supports) {
    const px = x - s.x, pz = z - s.z
    if (Math.abs(px) > 3 || Math.abs(pz) > 3) continue
    const along = Math.max(-1, Math.min(1, (px * s.u + pz * s.v) / Math.max(1e-5, s.u * s.u + s.v * s.v)))
    if (Math.hypot(px - s.u * along, pz - s.v * along) < s.r + .27 && Math.abs(foot - s.top - along * s.rise) < .08) return s.kind
  }
  return Math.abs(x - trail(z)) < 1.2 ? 'dirt' : 'grass'
}

let walker, around = 0, bird = 3, quiet = false
// Where a band plays, the piano waits.
export const rest = on => { quiet = on }
// Call once per frame. `state` is Blood's array m, `records` returns the planted
// scenery (read once), `dt` is seconds since the last frame.
// `floor` names what is underfoot where the meadow's own rules do not know it, `crop` that one goes through a field.
export function hear(state, records, dt, floor = null, crop = false) {
  const surface = (...a) => floor ?? ground(...a)
  if (!trees) survey(records())
  dt = Math.min(dt, .1)
  const x = state[16], z = state[17], yaw = state[18], low = state[59] > 0, sprint = state[52] > 0 && !low
  const foot = state[54], vy = state[55], grounded = state[56] > 0, depth = state[57]
  // Where its own steps alone would have taken it.
  const ox = x - state[61], oz = z - state[62]
  ear.x = x; ear.z = z; ear.yaw = yaw
  if (!walker) walker = {x: ox, z: oz, vy, depth, air: 0, fall: 0, gone: .3, still: 1, corn: .3}
  const w = walker
  let moved = Math.hypot(ox - w.x, oz - w.z)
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
    // A foot comes down as the paws swing and the view dips; wading has a pace of its own.
    if (wet ? w.gone >= .85 : Math.floor(state[60] + .5) !== w.swing) {
      w.gone = wet ? w.gone % .85 : 0
      play(surface(x, z, foot, depth), {gain: (sprint ? 1 : low ? .35 : .75) * (.85 + Math.random() * .3), pan: Math.random() * .16 - .08})
    }
  }
  if (walking && (crop || inCorn(x, z))) {
    w.corn += moved
    if (w.corn >= .5) { w.corn %= .5; play('corn', {gain: sprint ? 1 : .7, pan: Math.random() * .8 - .4}) }
  } else w.corn = .3
  w.swing = Math.floor(state[60] + .5)
  w.x = ox; w.z = oz; w.vy = vy; w.depth = depth

  if (!live()) return
  // A phrase shortly after starting, then silence for a while.
  if (ctx.currentTime >= nextMusic && !quiet) {
    const length = phrase()
    nextMusic = ctx.currentTime + (length ? length + 8 + Math.random() * 14 : 1)
  }
  around -= dt
  if (around <= 0) {
    around = .12
    let near = 0, side = 0
    for (const [px, pz] of trees) {
      if (Math.abs(px - x) > 9 || Math.abs(pz - z) > 9) continue
      const {distance, pan} = at(px, pz), weight = Math.max(0, 1 - distance / 9) ** 2
      near += weight; side += weight * pan
    }
    ambience('leaves', Math.min(1, near * 1.4), near ? side / near : 0)
    const pond = ponds.map(p => at(...p)).sort((a, b) => a.distance - b.distance)[0]
    ambience('water', Math.max(0, 1 - Math.max(0, pond.distance - (z > 50 ? 26 : 5)) / 15) ** 2, pond.pan)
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
window.bigbloodSound = {play, playAt, ambience, mute, voice, talkers, events,
  get state() { return {context: ctx?.state || 'none', muted, playing, talkers: talkers.size,
    game: game?.gain.value, music: tune?.gain.value} },
  // Loudest sample leaving the game right now, 0 to 1.
  peak() {
    if (!meter) return 0
    const data = new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(data)
    return data.reduce((max, s) => Math.max(max, Math.abs(s)), 0)
  }}
