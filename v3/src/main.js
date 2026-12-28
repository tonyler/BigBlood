import { plant, SHADE } from './world/plants.js'
import { dig, ground } from './world/terrain.js'
import { grow } from './world/beyond.js'
import { Walker } from './game/walker.js'
import { CUE, Hand, Item, STOWED, WORN, socketWalls, stock } from './game/items.js'
import { KINDS, nameOf } from './game/kinds.js'
import { Paws } from './character/paws.js'
import { QUALITY, View } from './graphics/view.js'
import { hear, hush, play, playAt, sink } from './audio/sound.js'
import { houseAt, terra } from './world/plan.js'
import { village } from './world/village.js'
import { Crowns } from './world/crowns.js'
import { Blocks } from './world/blocks.js'
import { Spots } from './game/spots.js'
import { bands } from './audio/bands.js'
import { engines } from './audio/engines.js'
import { Rides } from './game/rides.js'
import { Watch } from './game/watch.js'
import { Doing } from './character/moves.js'
import { sewn, warm } from './character/wardrobe.js'
import { tidy } from './character/looks.js'
import { Closet } from './closet.js'
import { Bag } from './bag.js'
import { Company } from './company.js'
import { Lobby } from './lobby.js'
import { page } from './sideways.js'
import { Stick } from './stick.js'
import { plain } from './game/friends.js'
import { KO } from './game/ragdoll.js'
import { FLAGS } from './world/course.js'
import { Course, clock } from './game/course.js'

const $ = id => document.querySelector(id), canvas = $('canvas')
const ask = new URLSearchParams(location.search)
const stick = new Stick($('#stick'))

// ---- The valley ------------------------------------------------------------
const planted = new Float32Array(1440000), shade = new Uint8Array(SHADE * SHADE)
const { records, walls: timber, shade: dusk } = grow(planted.subarray(0, plant(planted, shade) * 8))
dig()
const town = village()
const items = stock(), walls = new Float32Array([...timber, ...socketWalls()])
// Whoever stands about is in the way as well.
const posts = town.folk.filter(f => !f.doing?.sit).map(({ at: [x, y, z] }) => [x - 0.12, z - 0.12, x + 0.12, z + 0.12, y, y + 0.9, 0, 0])
walls.blocks = new Blocks([...town.solids, ...posts])
walls.crowns = new Crowns(records)
const spots = new Spots(town), rides = new Rides(walls)
spots.rides = rides.list
for (const [kind, x, y, z] of town.wares) { const o = new Item(kind); o.at.set(x, y + o.radius, z); items.push(o) }
const course = new Course(walls)
const walker = new Walker(walls), hand = new Hand(items, walls), paws = new Paws(items)
const fine = matchMedia('(pointer:fine)').matches
const grade = ask.get('quality') in QUALITY ? ask.get('quality') : fine ? 'high' : 'low'
// In town, beside the truck, with the street ahead.
Object.assign(walker, { x: 53.4, z: 105, yaw: -1.62, pitch: -0.1, foot: ground(53.4, 105) })
const view = new View(canvas, records, shade, QUALITY[grade], ask.has('quality'), dusk, town, rides, course)

// ---- The player's own Huahua ----------------------------------------------------
const watch = new Watch(walls), acting = new Doing()
let inside = false                 // whether the player gave a name and is in
const closet = new Closet($('#closet'), $('#moves'), { wear: look => { view.dress(look, hand.wears); if (inside) company.net.tell({ name: lobby.name, look }) }, close: () => dressing(false), behind: on => { watch.outside = on } })
// Seen from behind when the player likes that, and on the obstacle course always.
const outside = () => closet.behind || course.running
view.dress(closet.look)
warm()
watch.outside = closet.behind
function dressing(on) {
  if (!inside || on === watch.dressing || on && (walker.ride || walker.tumble || walker.dive)) return
  letGo(true)
  if (on) { watch.open(walker); document.exitPointerLock?.() } else watch.dressing = false
  closet.open(on)
  document.body.classList.toggle('dressing', on)
  if (!on && fine) canvas.requestPointerLock?.()?.catch(() => {})
}

// ---- Everybody else -------------------------------------------------------------------
// The valley waits behind a name: whoever gives one, any one, is in. ?valley=word is a
// valley of one's own, for whoever knows the word.
const company = new Company({ walker, hand, items, rides, spots, guests: view.guests, room: (ask.get('valley') ?? '').replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 24), status() {}, floorAt: f => surface(f) ?? (Math.abs(f.z) < 54 ? 'grass' : 'dirt') })
const lobby = new Lobby({ enter, mic: () => speak(!company.mic.on) })
async function speak(on) {
  const { mic, net } = company, fresh = on && !mic.stream
  if (on) { if (!await mic.start()) { lobby.microphone(false, true); return } } else mic.toggle(false)
  if (fresh) net.speak(mic.stream)
  lobby.microphone(mic.on)
}
function enter(name, talk = false) {
  if (inside) return
  inside = true
  watch.dressing = false
  document.body.classList.remove('naming')
  lobby.close(plain(name))
  // Not all on one spot.
  const turn = Math.random() * 6.28, far = 0.4 + Math.random() * 1.4; walker.x += Math.cos(turn) * far; walker.z += Math.sin(turn) * far; walker.foot = ground(walker.x, walker.z)
  company.net.open({ name: lobby.name, look: closet.look })
  lobby.microphone(false)
  if (talk) speak(true)
  if (fine) canvas.requestPointerLock?.()?.catch(() => {})
}
watch.open(walker); watch.front = 1
// Who closes the page says goodbye; who comes back to it is in again.
onpagehide = () => { if (inside) company.net.leave() }
onpageshow = a => { if (a.persisted && inside) company.net.open(company.net.card) }
// While the player thinks of a name, the clothes of the villagers are sewn, piece by piece.
const sewing = town.folk.map(f => tidy(f.look))

// ---- The backpack's bar ------------------------------------------------------------
// One square for each thing it carries; the chosen one is in the paw.
const bag = new Bag($('#bag'), { choose: n => { press.slot = n }, off: () => { press.unpack = true }, picture: item => view.icons.of(item), name: nameOf })
let worn = ''
function pack() {
  if (hand.wears !== worn) { worn = hand.wears; view.dress(closet.look, worn); document.body.classList.toggle('packed', !!worn) }
  bag.show(hand.slots, hand.chosen, worn)
}

// ---- What the player asks for ----------------------------------------------
const keys = new Set(), pointers = new Map()
let dx = 0, dy = 0, press = {}, gaze = [0, 0]
const hud = $('#hud'), help = $('#help'), gauge = $('#gauge'), nav = $('nav')
const act = $('#act'), toss = $('#throw'), useButton = $('#use')
const calm = matchMedia('(prefers-reduced-motion:reduce)')
// What is held falls, except when the player only stops to dress.
const lost = () => { if (!watch.dressing) press.lost = true }
const typing = a => !inside || a.target?.matches?.('input[type=text]')

onkeydown = a => {
  if (typing(a)) return
  if (!a.repeat && !a.ctrlKey && !a.metaKey) {
    if (a.code === 'KeyH' || a.code === 'Escape' && watch.dressing) { dressing(!watch.dressing); return }
    if (a.code === 'KeyV' && !watch.dressing) { if (walker.ride?.car) watch.outside = !watch.outside; else closet.view.click() }
    if (a.code === 'KeyN') speak(!company.mic.on)
  }
  if (watch.dressing) return
  if (a.code === 'Space' && a.target === document.body) a.preventDefault()
  if (!a.repeat && !a.ctrlKey && !a.metaKey) {
    const wish = { KeyE: 'interact', KeyQ: 'drop', KeyF: 'use', KeyB: 'unpack', KeyG: 'dance' }[a.code], slot = /^(?:Digit|Numpad)([1-9])$/.exec(a.code)
    if (wish) press[wish] = true
    if (slot) press.slot = slot[1] - 1
    if (a.code === 'Space') walker.jump = true
    // R keeps going forward by itself; W or S takes over again.
    if (a.code === 'KeyR') stick.lock(!stick.locked)
    if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(a.code)) stick.lock(false)
  }
  keys.add(a.code)
}
onkeyup = a => keys.delete(a.code)
// Using can last as long as the key, the right mouse button or the touch button is down.
const USE = ['KeyF', 'right', 'use']
function letGo(keep) { keys.clear(); pointers.clear(); walker.jump = false; dx = dy = 0; stick.free(); stick.lock(false); if (keep !== true) lost() }
onblur = letGo
document.onvisibilitychange = () => { if (document.hidden) lost() }
document.onpointerlockchange = () => { if (!document.pointerLockElement) lost() }

const holds = (button, key) => {
  button.onpointerdown = a => { if (a.isTrusted) button.setPointerCapture(a.pointerId); keys.add(key) }
  button.onpointerup = button.onlostpointercapture = button.onpointercancel = () => keys.delete(key)
}
holds($('#sprint'), 'run')
// A tap on it keeps running, or driving, until the next tap.
let tapped = 0
$('#sprint').addEventListener('pointerdown', () => { tapped = performance.now() })
$('#sprint').addEventListener('pointerup', () => { if (performance.now() - tapped < 350 && !walker.ride?.car?.flying) stick.lock(!stick.locked) })
holds($('#crouch'), 'low')
holds($('#jump'), 'up')
$('#jump').addEventListener('pointerdown', () => { walker.jump = true })
holds(useButton, 'use')
useButton.addEventListener('pointerdown', () => { press.use = true })
$('#dog').onclick = () => dressing(true)
act.onpointerdown = () => { press[action()[1]] = true }
toss.onpointerdown = a => { if (a.isTrusted) toss.setPointerCapture(a.pointerId); press.down = true }
toss.onpointerup = () => { press.up = true }
toss.onpointercancel = () => { press.drop = true }

// The first click only takes the pointer; after that left throws and right uses.
onmousedown = a => { if (document.pointerLockElement) { if (a.button === 0) press.down = true; if (a.button === 2) { press.use = true; keys.add('right') } } }
onmouseup = a => { if (a.button === 2) keys.delete('right'); if (a.button === 0 && document.pointerLockElement) press.up = true }
// The wheel steps through the backpack. A trackpad sends many small steps: count them together.
let rolled = 0
onwheel = a => {
  if (watch.dressing || !hand.slots) return
  if (rolled * a.deltaY < 0) rolled = 0
  rolled += a.deltaMode ? a.deltaY * 40 : a.deltaY
  if (Math.abs(rolled) >= 60) { press.turn = Math.sign(rolled); rolled = 0 }
}
canvas.oncontextmenu = a => a.preventDefault()
canvas.onpointerdown = a => {
  if (a.isTrusted && !document.pointerLockElement) canvas.setPointerCapture(a.pointerId)
  if (a.pointerType === 'mouse' && !document.pointerLockElement && !watch.dressing) canvas.requestPointerLock?.()?.catch(() => {})
  const [px, py] = page.at(a)
  const move = !watch.dressing && a.pointerType !== 'mouse' && px < page.wide * 0.45 && !stick.held
  if (move) stick.grab(px, py)
  pointers.set(a.pointerId, { x: px, y: py, move })
}
canvas.onpointermove = a => {
  const p = pointers.get(a.pointerId), [px, py] = page.at(a)
  if (watch.dressing) {
    // Drag turns the dog; its eyes follow the pointer.
    if (p) { watch.turn -= (px - p.x) * 0.009; p.x = px }
    gaze = [Math.max(-1, Math.min(1, px / page.wide * 3.2 - 1)), Math.max(-1, Math.min(1, 1 - py / page.high * 2.2))]
    return
  }
  if (document.pointerLockElement) { dx += a.movementX * 0.0025; dy += a.movementY * 0.0025 }
  else if (p?.move) stick.move(px, py)
  else if (p) { dx += (px - p.x) * 0.004; dy += (py - p.y) * 0.004; p.x = px; p.y = py }
}
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = a => {
  if (pointers.get(a.pointerId)?.move) stick.free(a.type === 'pointerup')
  pointers.delete(a.pointerId)
}
// A phone short of memory may take the picture away, and some never give it back.
canvas.addEventListener('webglcontextlost', a => {
  a.preventDefault()
  setTimeout(() => { if (!document.hidden && performance.now() > 15000 && view.renderer.getContext().isContextLost()) location.reload() }, 3000)
})
canvas.addEventListener('webglcontextrestored', () => location.reload())

// ---- Sideways only on phones and tablets --------------------------------------
// Held upright, the page shows how to turn and the valley waits, unseen and silent.
const turned = () => { letGo(); hush(page.waits) }
page.turned(turned)
turned()
// Where a page may, it fills the screen and keeps it sideways. iPhones do not allow that, nor
// do browsers inside other apps: there a tap lays the page itself on its side.
const canTurn = !!(document.fullscreenEnabled && screen.orientation?.lock)
let asked = false
const lay = () => { page.lay(); turned() }
const sideways = () => {
  asked = true
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => { if (page.waits) lay() })
}
$('#turn').onclick = canTurn ? sideways : lay
if (canTurn) {
  canvas.addEventListener('pointerup', a => { if (a.pointerType === 'touch' && !asked) sideways() })
}

// ---- Seats, dogs to talk to, mirrors ------------------------------------------------
// They share the key with things to pick up; a thing in reach comes first.
const chat = $('#chat')
let dancing = false, spoken = 0
const met = () => hand.near || hand.charging || hand.fits === 1 || hand.held?.line?.out ? null : spots.near
const stage = () => ['club', 'cabaret'].includes(houseAt(walker.x, walker.z, walker.foot)?.key) && walker.grounded && !walker.ride
function meet(t) {
  spots.look(walker)
  if (press.interact && course.fallen && !hand.near && !hand.charging) { course.back(walker); press.interact = false; return }
  if (press.dance) dancing = !dancing && walker.grounded && !walker.ride
  if (!press.interact) return
  const spot = met()
  if (walker.ride?.car) { rides.leave(walker); stick.lock(false) } else if (walker.ride?.chair) spots.rise(walker)
  else if (spot?.ride) { if (rides.board(walker, spot.ride, spot.seat)) { watch.outside = true; stick.lock(false) } }
  else if (spot?.chair) { spots.sit(walker, spot.chair); play('stow', { gain: 0.5 }) }
  else if (spot?.use) { press.interact = false; dressing(true); return }
  else if (spot?.folk) {
    const line = spots.line(spot.folk), time = 1.4 + line.length * 0.055
    chat.firstChild.textContent = spot.folk.name; chat.lastChild.textContent = line
    spoken = t + time * 1000
    view.folk.speak(spot.folk, Math.min(time - 0.8, line.length * 0.05))
    yap(spot.folk, line)
  } else return
  press.interact = false
}
// Dogs talk in little yaps, each in a pitch of its own.
function yap({ name, at }, line) {
  const pitch = 0.8 + (name.length * 7 + name.charCodeAt(0)) % 10 * 0.06
  for (let i = 0; i < Math.min(9, line.length / 6); i++) setTimeout(() => playAt('yap', at[0], at[2], 0.8, pitch * (0.9 + Math.random() * 0.25)), i * 130 + Math.random() * 50)
}
// What happens on the obstacle course.
const PARTY = [[0.95, 0.41, 0.56], [1, 0.79, 0.23], [0.18, 0.69, 0.66], [0.54, 0.39, 0.82], [0.31, 0.62, 0.88]]
let result = 0
const party = (x, y, z, n) => { for (const c of PARTY) view.traces.spray(c, x, y + 0.4, z, n, 4.5, { size: 0.035, wide: 0.5, floor: y }) }
function race(t) {
  for (const [what, x, y, z, n] of course.events.splice(0)) {
    if (what === 'start') { play('horn', { gain: 0.6, rate: 1.5 }); result = 0; watch.outside = true }
    if (what === 'flag') { play('beep', { gain: 2 }); setTimeout(() => play('beep', { gain: 2, rate: 1.35 }), 130); party(...at(n), 5) }
    if (what === 'back') { play('whoosh'); view.traces.cloud('pale', x, y + 0.3, z, 8, { wide: 0.25, size: 0.2, rise: 0.7, life: 0.6 }) }
    if (what === 'finish') { play('cheer', { gain: 2 }); play('horn', { gain: 0.6, rate: 1.5 }); party(x, y, z, 22); result = t + 9000 }
  }
  if (raced !== course.running) { raced = course.running; if (!walker.tumble && !walker.dive && !walker.ride) watch.outside = outside() }
}
let raced = false
const at = n => { const { at: [x, y, z] } = FLAGS[n]; return [x, y + 1, z] }
const lap = $('#lap')
// What happened to the rides, for eyes and ears.
const LOUD = { horn: ['horn', 1], crash: ['crash', 0.8], land: ['land', 1], splash: ['splash', 1.2], wreck: ['crash', 1.3], touch: ['land', 0.7], fresh: ['stow', 1], leaves: ['grass', 1], door: ['door', 1] }
const NOISES = { open: 'open', fold: 'flap', bounce: 'bounce', leap: 'whoosh', flop: 'land', grab: 'stow', hit: 'bounce' }
function happenings() {
  for (const r of rides.list) for (const e of r.events.splice(0)) {
    company.bang(r, e)
    view.machines.event(view.traces, r, e)
    const [name, gain] = LOUD[e[0]] ?? []
    if (name) playAt(name, e[1], e[3], gain * Math.min(1, 0.4 + e[4] * 0.6))
  }
  if (rides.knocked) play('thud')
  for (const [what, hard] of walker.hits.splice(0)) {
    if (what === 'splash') play('splash', { gain: 0.5 + hard })
    else if (NOISES[what]) play(NOISES[what], { gain: 0.5 + hard * 0.5 })
    else play('thud', { gain: Math.min(1.6, 0.3 + hard * 0.12) })
  }
  for (const who of [walker, ...company.friends]) {
    const was = ouch.get(who) ?? who.oofs
    ouch.set(who, who.oofs)
    if (who.oofs !== was) cry(who)
  }
}
// It landed hard, or it has something to say about that driver.
const ouch = new WeakMap()
function cry({ x, z, oof }) {
  if (oof === KO.stars) playAt('crash', x, z, 0.8, 1.25)
  else if (oof === KO.splat) { playAt('land', x, z, 1.3, 0.7); playAt('wade', x, z, 1, 0.6) }
  for (let i = 0; i < (oof === KO.swear ? 7 : 1); i++) setTimeout(() => playAt('yap', x, z, 1.3, oof === KO.swear ? 0.75 + Math.random() * 0.5 : 0.55), 90 + i * 105)
}
let puff = 0
function smoke(dt) {
  if ((puff += dt) < 0.4) return
  puff = 0
  for (const [x, y, z] of town.smokes) if (Math.hypot(x - walker.x, z - walker.z) < 60) view.traces.cloud('smoke', x, y, z, 1, { wide: 0.1, size: 0.22, rise: 0.9, life: 3 })
}

// ---- What the player hears and reads ---------------------------------------
let cues = 0, flung = null, gripped = null, again = 0
const say = (el, text) => { if (el.textContent !== text) el.textContent = text }
// Item sounds come from where the item is; what each one sounds like is in kinds.js.
function noise(cue) {
  const thing = cue === CUE.equip || cue === CUE.swap ? hand.pack : flung
  if (!thing) return
  const { use, lands = 'thud' } = KINDS[thing.kind], { x, z } = thing.state === STOWED || thing.state === WORN ? walker : thing.at
  const sound = {
    [CUE.take]: 'pickup', [CUE.throw]: 'throw', [CUE.cast]: 'throw', [CUE.store]: 'stow', [CUE.thud]: lands,
    [CUE.bite]: use?.sound, [CUE.start]: use?.sound, [CUE.stop]: use?.ends, [CUE.caught]: 'wood', [CUE.loose]: 'grass', [CUE.climb]: 'creak',
    [CUE.equip]: 'stow', [CUE.swap]: 'pickup'
  }[cue]
  if (sound) playAt(sound, x, z)
}
// What the first touch button does now: its word and the wish behind it.
function action() {
  const { held, near, charging, fits } = hand, line = held?.line?.out && held.line, spot = met()
  if (walker.ride) return [walker.ride.car ? 'Get out' : 'Get up', 'interact']
  if (course.fallen && !near && !charging) return ['To flag', 'interact']
  if (spot) return [spot.word, 'interact']
  if (near && !charging) return [near.worn ? 'Put on' : 'Pick up', 'interact']
  if (!held) return near ? ['Pick up', 'interact'] : [dancing ? 'Stop' : 'Dance', 'dance']
  if (line) return walker.climb ? ['Let go', 'interact'] : line.climbable(walker) ? ['Climb', 'interact'] : ['Drop', 'drop']
  return fits && !charging ? ['Put in', 'interact'] : ['Drop', 'drop']
}
// Falling with a parachute still folded.
const opens = () => walker.chute && (walker.dive ? walker.dive.kind === 1 : !walker.grounded && !walker.ride && !walker.climb && !walker.tumble && !walker.swimming && walker.lift > 2)
// Without touch buttons a key has to be named: only for what is in reach, and once in each kind of ride.
const KEYS = { truck: 'W S drive · Mouse steers · Space brake · R keep going · F horn · E jump out', plane: 'W S power · Mouse steers · Shift boost · Space roll · R keep going · E jump out' }
KEYS.sky = 'Mouse turns · W dives ahead · S slows · A D drift'
KEYS.pull = 'Space opens the parachute'
KEYS.chute = 'Mouse turns · W faster · S brakes · A D drift'
const shown = {}
function guide(t) {
  if (!fine) return ''
  const { near, charging, fits } = hand, { ride } = walker, spot = met()
  if (ride?.car && !ride.seat && !ride.way) { const kind = ride.car.kind; return t < (shown[kind] ??= t + 6000) ? KEYS[kind] : '' }
  if (walker.dive) { const what = walker.dive.kind === 2 ? 'chute' : walker.chute ? 'pull' : 'sky'; return what === 'pull' || t < (shown[what] ??= t + 5000) ? KEYS[what] : '' }
  if (ride || walker.tumble || walker.climb || charging) return ''
  return course.fallen && !near ? 'E back to the flag' : spot ? spot.help : near ? near.worn ? 'E put on' : 'E pick up' : fits === 1 ? 'E put in' : hand.held?.line?.climbable(walker) ? 'E climb' : ''
}
function words(t) {
  const { held, near, cue, charging, charge } = hand
  if (held) flung = held
  const use = held && KINDS[held.kind].use, line = held?.line
  if (hand.cues !== cues) {
    // A throw at the feet lands within one frame and hides its own cue.
    if (gripped && !held && cue === CUE.thud) noise(CUE.throw)
    cues = hand.cues
    noise(cue)
    again = t + 850
  }
  gripped = held
  // What works while the key is down keeps sounding.
  if (held?.on && use.does === 'hold' && t > again) { noise(CUE.start); again = t + 850 }
  const car = walker.ride?.car
  say(help, guide(t))
  // How much breath is left, shown while it matters.
  const gasping = walker.under > 0.5 || walker.air < 0.98
  say(lap, course.running ? clock(course.time) : t < result ? `${clock(course.last)} · ${course.record ? 'New best!' : 'Best ' + clock(course.best)}` : '')
  hud.hidden = !help.textContent && !charging && !gasping && !lap.textContent || watch.dressing
  chat.hidden = t > spoken || watch.dressing
  gauge.style.transform = 'scaleX(' + (charging ? charge : walker.air) + ')'
  gauge.parentNode.hidden = !charging && !gasping
  gauge.className = charging ? charge >= 1 ? 'full' : '' : walker.air < 0.25 ? 'full' : 'air'
  pack()
  act.hidden = !!walker.tumble || !!walker.dive || !held && !near && !met() && !walker.ride && !stage() && !course.fallen
  toss.hidden = !held || !!line?.out
  const horn = walker.ride?.seat === 0 && car?.kind === 'truck'
  document.body.classList.toggle('riding', !!car)
  document.body.classList.toggle('steering', walker.ride?.seat === 0)
  say($('#jump'), car ? car.flying ? 'Roll' : 'Brake' : opens() ? 'Open' : 'Jump')
  $('#sprint').ariaPressed = String(stick.locked && car?.kind !== 'plane')
  say($('#sprint'), car ? car.kind === 'plane' ? 'Boost' : 'Cruise' : 'Sprint')
  useButton.hidden = horn ? false : !use || !!car || !!walker.climb || !!line && !line.out
  say(act, action()[0])
  if (horn) say(useButton, 'Horn')
  else if (use) say(useButton, held.on && use.stop || use.word)
}
// The sound code reads the walker from numbered places, as the first Sunvale laid them out.
const FLOORS = { road: 'rock', paving: 'rock', snow: 'snow', sand: 'dirt', earth: 'dirt' }
function surface(who) {
  if (who.immersion > 0.06) return who.swimming ? who.under > 0.5 ? 'bubble' : 'stroke' : who === walker ? null : 'wade'
  // Tiles and tar outside, boards indoors.
  if (who.support > -50) return walls.blocks.near(who.x, who.z).length ? who.foot > 3.6 ? 'rock' : 'wood' : null
  return Math.abs(who.z) < 54 ? null : FLOORS[terra(who.x, who.z)] ?? null
}
const state = new Float32Array(68)
function listen(dt) {
  state[16] = walker.x; state[17] = walker.z; state[18] = walker.yaw; state[52] = walker.sprint
  state[54] = walker.foot; state[55] = walker.rise; state[56] = walker.grounded ? 1 : 0
  state[57] = walker.immersion; state[59] = walker.crouching ? 1 : 0
  // Whoever is seen walking is heard: the paws' own steps, or those of the dog from outside.
  const { body } = view.me
  state[60] = watch.shown ? 2 * (body.steps + body.phase) + 0.5 : paws.stride
  sink(walker.under)
  hear(state, () => records, dt, surface(walker))
}

// ---- One frame ---------------------------------------------------------------
const times = [], down = (...any) => any.some(k => keys.has(k)) ? 1 : 0
let last = 0, drawn = 0, tumbled = false
function frame(t) {
  // The next one first: trouble in one frame must not stop the valley.
  requestAnimationFrame(frame)
  // Two pictures are drawn behind the page that says to turn, so the valley is ready after it.
  if (page.waits && drawn > 1 || !(page.wide > 0 && page.high > 0)) { last = 0; return }
  drawn++
  const dt = last ? (t - last) / 1000 : 0
  last = t
  const aspect = page.wide / page.high
  watch.aspect = aspect
  watch.near += ((['Face', 'Hair'].includes(closet.tab) && watch.dressing ? 1 : 0) - watch.near) * Math.min(1, dt * 6)
  const own = walker.ride?.car
  // Braking, crouching and falling over end what was locked.
  if (stick.locked && (walker.tumble || walker.climb || walker.ride && !own || down('KeyC', 'low') || own && !own.flying && walker.up)) stick.lock(false)
  walker.sprint = down('ShiftLeft', 'ShiftRight', 'run') || !own && stick.runs ? 1 : 0
  walker.crouch = down('KeyC', 'low') > 0
  walker.up = down('Space', 'up') > 0
  // Through binoculars the same turn of the hand moves the view less.
  dx /= paws.zoom; dy /= paws.zoom
  const rode = !!walker.ride?.car
  const { x, y } = stick.read(!!own), side = x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), ahead = y + down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')
  if (walker.ride?.chair && walker.ride.since > 0.5 && (walker.jump || Math.hypot(side, ahead) > 0.5)) spots.rise(walker)
  if (Math.hypot(side, ahead) > 0.3 || walker.jump || walker.ride) dancing = false
  company.before(dt)
  spots.update(walker, dt)
  rides.update(dt, walker, { gas: Math.max(-1, Math.min(1, ahead)), steer: Math.max(-1, Math.min(1, side)), brake: walker.up && !own?.flying ? 1 : 0, boost: walker.sprint, roll: own?.flying && walker.jump ? side < 0 ? -1 : 1 : 0, turned: Math.abs(dx) + Math.abs(dy) > 0 })
  if (own) walker.jump = false
  if (rode && !walker.ride) watch.outside = outside()
  course.update(Date.now() / 1000, walker, dt)
  walker.update(dt, side, ahead, dx, dy)
  // Falling, down or over, is seen from outside.
  if (walker.tumble || walker.dive) watch.outside = tumbled = true
  else if (tumbled) { tumbled = false; watch.outside = outside() }
  company.settle()
  dx = dy = 0
  if (walker.ride?.seat === 0 && walker.ride.car?.kind === 'truck') { if (press.use) walker.ride.car.happen('horn'); press.use = false } else press.using = down(...USE) > 0
  if (walker.tumble || walker.dive) press = { up: press.up, lost: press.lost }
  else if (!watch.dressing) meet(t)
  hand.update(walker, aspect, dt, press)
  press = {}
  const box = nav.getBoundingClientRect(), shown = box.width > 0
  paws.update(walker, hand, aspect, dt, { calm: calm.matches, edge: shown ? page.left(box) / page.wide * 2 - 1 : 1 })
  listen(dt)
  watch.update(walker, dt, paws.zoom > 1.01)
  watch.jolt(walker, paws, dt, calm.matches)
  company.mic.hear()
  acting.talk = company.mic.loud
  const doing = company.after(dt, { ...acting.read(walker, hand, dt), dance: dancing ? 1 : 0, calm: calm.matches })
  bands(town.songs, walker); engines(rides, walker, dt)
  happenings(); race(t)
  smoke(dt)
  view.draw(walker, paws, t / 1000, dt, watch, { ...doing, ...watch.dressing && { nod: 0, ...closet.doing, ...!inside && { wave: 1 }, gaze } })
  if (inside) { lobby.people(company.friends, company.net); lobby.above(company.friends, view.camera, walls, dt, watch.dressing) } else if (sewing.length && sewn(sewing[0])) sewing.shift()
  words(t)
  if (times.length >= 600) times.shift()
  times.push(dt * 1000)
}
requestAnimationFrame(frame)

// For checks from the browser console: look at numbers, or stand somewhere else.
window.sunvale = {
  walker, course, hand, items, stick, paws, view, rides, times, grade, watch, closet, company, lobby, enter,
  stand(x, z, yaw = 0, pitch = 0) { Object.assign(walker, { x, z, yaw, pitch, foot: ground(x, z), rise: 0 }) },
  report() {
    const { render, memory, programs } = view.renderer.info, s = [...times].slice(5).sort((a, b) => a - b)
    return { calls: render.calls, triangles: render.triangles, programs: programs.length, geometries: memory.geometries, textures: memory.textures, size: [view.width, view.height], median: s[s.length >> 1], slow: s[Math.floor(s.length * 0.95)] }
  }
}
document.body.classList.remove('failed')
