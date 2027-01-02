// Sunvale sound. Plays small real recordings and reads only Blood's walker state and planted records,
// never the renderer.
const KEY = 'bigblood-muted'

// ---- Recordings -----------------------------------------------------------
// Public-domain (CC0) field recordings; sources in audio/CREDITS.md.
const files = {shots: './audio/shots.mp3', piano: './audio/piano.mp3', leaves: './audio/leaves.mp3', water: './audio/water.mp3'}
// Every one-shot lives in shots.mp3: [start, length] in seconds.
const shots = {"grass":[[0.1,0.21],[0.41,0.21],[0.72,0.21],[1.0299,0.21],[1.3399,0.21],[1.6499,0.21]],"dirt":[[1.9599,0.19],[2.2498,0.19],[2.5398,0.19],[2.8298,0.19],[3.1198,0.19],[3.4098,0.19]],"rock":[[3.6997,0.15],[3.9497,0.15],[4.1997,0.15],[4.4497,0.15],[4.6996,0.15]],"wood":[[4.9496,0.15],[5.1996,0.15],[5.4496,0.15],[5.6995,0.15],[5.9495,0.15]],"snow":[[6.1995,0.26],[6.5595,0.26],[6.9195,0.26],[7.2794,0.26],[7.6394,0.26],[7.9994,0.26]],"wade":[[8.3594,0.36],[8.8193,0.36],[9.2793,0.36],[9.7393,0.36],[10.1993,0.36]],"splash":[[10.6593,1.5],[12.2592,1.4]],"jump":[[13.7592,0.17],[14.0292,0.17],[14.2991,0.17]],"land":[[14.5691,0.36],[15.0291,0.36],[15.4891,0.36],[15.949,0.36]],"corn":[[16.409,0.34],[16.849,0.34],[17.289,0.34],[17.729,0.34],[18.1689,0.34]],"pickup":[[18.6089,0.18],[18.8889,0.18],[19.1689,0.18]],"stow":[[19.4488,0.3],[19.8488,0.3],[20.2488,0.3]],"throw":[[20.6488,0.34],[21.0888,0.27],[21.4587,0.28]],"thud":[[21.8387,0.28],[22.2187,0.28],[22.5987,0.28]],"bite":[[22.9786,0.24],[23.3186,0.24],[23.6586,0.24],[23.9986,0.24]],"bird":[[24.3385,0.85],[25.2885,0.85],[26.2385,1.2],[27.5385,1.05],[28.6885,0.36],[29.1484,0.95]],"hiss":[[30.1984,0.9]],"beep":[[31.1984,0.8]],"strike":[[32.0984,0.85],[33.0483,1.1]],"click":[[34.2483,0.1],[34.4483,0.1],[34.6483,0.1],[34.8483,0.1]],"creak":[[35.0482,0.78],[35.9282,0.8],[36.8282,0.52]],"stroke":[[37.4482,0.62],[38.1681,0.62],[38.8881,0.62],[39.6081,0.62]],"bubble":[[40.3281,0.28],[40.708,0.42],[41.228,0.42]],"horn":[[41.748,0.4]],"call":[[42.248,0.64]],"skid":[[42.988,0.42],[43.5079,0.42],[44.0279,0.42]],"crash":[[44.5479,0.85],[45.4979,0.85],[46.4478,0.85],[47.3978,0.85]],"door":[[48.3478,0.4],[48.8478,0.42],[49.3678,0.42],[49.8877,0.34]],"tick":[[50.3277,0.09],[50.5177,0.09],[50.7077,0.09],[50.8976,0.09],[51.0876,0.09]],"cheer":[[51.2776,2.0],[53.3776,2.1]],"yap":[[55.5776,0.2],[55.8775,0.2],[56.1775,0.2],[56.4775,0.22]],"open":[[56.7975,0.95]],"flap":[[57.8474,0.34],[58.2874,0.34],[58.7274,0.34],[59.1674,0.34]],"bounce":[[59.6073,0.3],[60.0073,0.3],[60.4073,0.3],[60.8073,0.3]],"whoosh":[[61.2073,0.42],[61.7272,0.42],[62.2472,0.42]],"pop":[[62.7672,0.1765],[63.0437,0.1765],[63.3201,0.1765]],"splat":[[63.5966,0.3],[63.9966,0.32]],"clack":[[64.4165,0.17],[64.6865,0.17],[64.9565,0.17],[65.2265,0.17]],"drip":[[65.4964,0.3],[65.8964,0.3],[66.2964,0.3],[66.6964,0.3],[67.0963,0.3]],"sneeze":[[67.4963,0.86]],"sniff":[[68.4563,0.35],[68.9063,0.35],[69.3562,0.35]]}
// Engines and wind in rides.mp3: looped pieces, fetched when the first ride or storm comes near.
const RIDES = './audio/rides.mp3'
const turns = {"truck":[0.3,1.9426],"buggy":[2.8426,4.6483],"kart":[8.0909,4.2953],"jet":[12.9862,4.6593],"boat":[18.2455,5.884],"plane":[24.7295,4.3939],"wind":[29.7234,5.8],"rush":[36.1234,5.0],"gale":[41.7234,4.6],"roar":[46.9234,6.0],"whistle":[53.5234,3.4]}
// Loops carry a little of their other end, so MP3 padding cannot make a seam.
const loopPoints = {"leaves":[0.5,10],"water":[0.5,10]}
const address = path => path.startsWith('data:') ? path : new URL(path, import.meta.url).href + new URL(import.meta.url).search
const fetched = path => fetch(address(path)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)
const downloads = Object.fromEntries(Object.entries(files).map(([name, path]) => [name, fetched(path)]))

// ---- Playback --------------------------------------------------------------
// Loudness of each voice before distance is applied.
export const level = {grass: .3, dirt: .3, rock: .22, wood: .3, snow: .34, wade: .3, splash: .5, jump: .2, land: .45,
  corn: .35, pickup: .25, stow: .25, throw: .3, thud: .4, bite: .35, bird: .14, hiss: .13, beep: .12,
  strike: .32, click: .3, creak: .22, stroke: .3, bubble: .22, horn: .48, call: .34, skid: .3, crash: .6,
  door: .4, tick: .2, cheer: .2, yap: .19, open: .51, flap: .33, bounce: .4, whoosh: .23, pop: .26,
  splat: .3, clack: .3, drip: .2, sneeze: .3, sniff: .21, music: .16, leaves: .35, water: .28}
// What has a pitch stays in tune: its rates go to the nearest note of one major five-note scale.
const tuned = ['beep', 'call'], scale = [0, 2, 4, 7, 9, 12]
function intune(rate) {
  const note = 12 * Math.log2(rate), octave = Math.floor(note / 12) * 12
  return 2 ** ((octave + scale.reduce((a, b) => Math.abs(octave + b - note) < Math.abs(octave + a - note) ? b : a)) / 12)
}
const loops = ['leaves', 'water']
let ctx, master, game, dull, stone, drop = 2, tune, meter, playing = 0, muted = false
const buffers = {}
const mix = {}, previous = {}, events = [], talkers = new Map()
// Where the walker is and faces, updated every frame.
const ear = {x: 0, z: 0, yaw: 0}
try { muted = localStorage.getItem(KEY) === '1' } catch {}
let mouth = false
// Somebody can be heard, or this player speaks to the hall.
const busy = () => talkers.size > 0 || mouth
const away = () => document.hidden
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

export function play(name, {gain = 1, pan = 0, rate = tuned.includes(name) ? 1 : .94 + Math.random() * .12} = {}) {
  if (!live() || playing >= 14 || !buffers.shots || !shots[name]) return false
  const list = shots[name]
  let i = Math.random() * list.length | 0
  if (list.length > 1 && i === previous[name]) i = (i + 1) % list.length
  previous[name] = i
  const source = ctx.createBufferSource(), volume = ctx.createGain(), side = ctx.createStereoPanner()
  source.buffer = buffers.shots; source.playbackRate.value = tuned.includes(name) ? intune(rate) : rate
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

// Engines and wind. `warm` fetches them; a loop that is not there yet is null, and one asks again.
let asked = false
function warm() {
  if (asked || buffers.rides) return
  asked = true
  downloads.rides = fetched(RIDES)
  load('rides').then(() => { if (!buffers.rides) setTimeout(() => { asked = false }, 10000) })
}
function loop(name) {
  if (!buffers.rides) { warm(); return null }
  const source = ctx.createBufferSource(), [from, length] = turns[name]
  source.buffer = buffers.rides; source.loop = true
  source.loopStart = from; source.loopEnd = from + length
  source.start(0, from + Math.random() * length)
  return source
}
// For what keeps sounding: engines, wind and the bands in the village, see bands.js.
export const desk = () => live() ? {ctx, out: game, piano: buffers.piano, at, warm, loop} : null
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
// Original piano phrases in G major with quiet gaps, played from a few sampled
// notes. Each sample is [MIDI note, start, length] in piano.mp3.
export const keys = [[45,0.2,3.2],[53,3.55,3.2],[57,6.9,3.2],[65,10.25,3.2],[69,13.6,3.2],[77,16.95,3.2],[81,20.3,3.2]]
// The left hand breaks one chord a bar, the right hand sings: [beat, MIDI note, loudness].
const BEAT = .66
const chords = {G: [43, 50, 59], C: [48, 55, 64], D: [50, 57, 66], Em: [52, 59, 67], Am: [45, 52, 60], B: [47, 55, 62]}
const phrases = [
  ['G C D G', [[0,74,.7],[1.5,76,.55],[2,79,.8],[4,76,.7],[5.5,74,.5],[6,71,.65],[8,69,.65],[9.5,71,.5],[10,74,.75],[12,71,.65],[14,67,.6]]],
  ['C G D G', [[0,79,.75],[1,76,.55],[2,74,.6],[3,76,.55],[4,74,.7],[6,71,.6],[8,69,.6],[9,71,.55],[10,72,.6],[11,69,.55],[12,71,.7],[14,74,.5]]],
  ['G B C D G', [[0,71,.65],[1,74,.6],[2,79,.75],[4,78,.65],[5,74,.55],[6,79,.7],[8,76,.7],[9.5,79,.55],[10,81,.75],[12,78,.65],[13,76,.5],[14,74,.6],[16,79,.7]]],
  ['C D B Em C D G', [[0,76,.65],[2,79,.7],[4,78,.65],[6,74,.6],[8,79,.7],[9.5,78,.5],[10,74,.6],[12,71,.6],[14,74,.55],[16,76,.65],[17,74,.5],[18,72,.6],[20,74,.65],[22,69,.55],[24,71,.6],[25,74,.5],[26,79,.6]]],
  ['G Am D G', [[0,67,.6],[1,71,.6],[2,74,.7],[3,71,.5],[4,72,.7],[5,76,.6],[6,79,.75],[8,78,.65],[9,76,.5],[10,74,.65],[11,69,.5],[12,71,.65],[13,74,.5],[14,79,.6]]],
]
let echo, nextMusic = 0, lastPhrase = -1
// Schedule one phrase and return how many seconds it lasts.
export function phrase() {
  if (!live() || !buffers.piano) return 0
  if (!echo) {
    echo = ctx.createGain()
    const delay = ctx.createDelay(1), soft = ctx.createBiquadFilter(), feedback = ctx.createGain()
    delay.delayTime.value = BEAT * .75; soft.type = 'lowpass'; soft.frequency.value = 1800; feedback.gain.value = .28
    echo.connect(tune)
    echo.connect(delay).connect(soft).connect(feedback).connect(delay)
    feedback.connect(tune)
  }
  let i = Math.random() * phrases.length | 0
  if (i === lastPhrase) i = (i + 1) % phrases.length
  lastPhrase = i
  const start = ctx.currentTime + .1
  const [bars, song] = phrases[i], names = bars.split(' ')
  const hand = names.flatMap((name, bar) => chords[name].map((midi, k) => [bar * 4 + k, midi, [.5, .3, .34][k]]))
  for (const [beat, midi, loudness] of [...hand, ...song]) {
    const [root, from, length] = keys.reduce((a, b) => Math.abs(b[0] - midi) < Math.abs(a[0] - midi) ? b : a)
    const source = ctx.createBufferSource(), volume = ctx.createGain()
    source.buffer = buffers.piano; source.playbackRate.value = 2 ** ((midi - root) / 12)
    volume.gain.value = level.music * loudness
    source.connect(volume).connect(echo)
    source.onended = () => volume.disconnect()
    source.start(start + beat * BEAT + Math.random() * .018, from, length)
  }
  if (events.length >= 300) events.shift()
  events.push({name: 'music', gain: 1, pan: 0, at: +start.toFixed(3)})
  return names.length * 4 * BEAT + 2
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
      play('land', {gain: .2 + .5 * force})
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
      play(surface(x, z, foot, depth), {
        gain: (sprint ? .9 : low ? .35 : .7) * (.75 + Math.random() * .5), pan: Math.random() * .16 - .08, rate: .9 + Math.random() * .2
      })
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
    nextMusic = ctx.currentTime + (length ? length + 6 + Math.random() * 12 : 1)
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
