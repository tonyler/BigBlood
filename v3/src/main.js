import { barriers, plant, SHADE } from './world/plants.js'
import { ground } from './world/terrain.js'
import { Walker } from './game/walker.js'
import { CORN, CUE, Hand, socketWalls, stock } from './game/items.js'
import { Paws } from './character/paws.js'
import { QUALITY, View } from './graphics/view.js'
import { hear, hush, playAt } from './audio/sound.js'

const $ = id => document.querySelector(id), canvas = $('canvas')
const ask = new URLSearchParams(location.search)

// ---- The valley ------------------------------------------------------------
const planted = new Float32Array(1440000), shade = new Uint8Array(SHADE * SHADE)
const records = planted.slice(0, plant(planted, shade) * 8)
const items = stock(), walls = new Float32Array([...barriers(records), ...socketWalls()])
const walker = new Walker(walls), hand = new Hand(items, walls), paws = new Paws(items)
const fine = matchMedia('(pointer:fine)').matches
const grade = ask.get('quality') in QUALITY ? ask.get('quality') : fine ? 'high' : 'low'
const view = new View(canvas, records, shade, QUALITY[grade], ask.has('quality'))

// ---- What the player asks for ----------------------------------------------
const keys = new Set(), pointers = new Map()
let dx = 0, dy = 0, x = 0, y = 0, press = {}
const hud = $('#hud'), title = $('#title'), help = $('#help'), gauge = $('#gauge'), nav = $('nav')
const act = $('#act'), toss = $('#throw'), use = $('#use')
const calm = matchMedia('(prefers-reduced-motion:reduce)')
const lost = () => { press.lost = true }

onkeydown = a => {
  if (a.code === 'Space' && a.target === document.body) a.preventDefault()
  if (!a.repeat && !a.ctrlKey && !a.metaKey) {
    const wish = { KeyE: 'interact', KeyQ: 'drop', KeyF: 'use' }[a.code]
    if (wish) press[wish] = true
    if (a.code === 'Space') walker.jump = true
  }
  keys.add(a.code)
}
onkeyup = a => keys.delete(a.code)
const letGo = () => { keys.clear(); pointers.clear(); walker.jump = false; x = y = dx = dy = 0; lost() }
onblur = letGo
document.onvisibilitychange = () => { if (document.hidden) lost() }
document.onpointerlockchange = () => { if (!document.pointerLockElement) lost() }

const holds = (button, key) => {
  button.onpointerdown = a => { if (a.isTrusted) button.setPointerCapture(a.pointerId); keys.add(key) }
  button.onpointerup = button.onlostpointercapture = button.onpointercancel = () => keys.delete(key)
}
holds($('#sprint'), 'run')
holds($('#crouch'), 'low')
$('#jump').onpointerdown = () => { walker.jump = true }
act.onpointerdown = () => { press[hand.held && (hand.charging || !hand.fits) ? 'drop' : 'interact'] = true }
use.onpointerdown = () => { press.use = true }
toss.onpointerdown = a => { if (a.isTrusted) toss.setPointerCapture(a.pointerId); press.down = true }
toss.onpointerup = () => { press.up = true }
toss.onpointercancel = () => { press.drop = true }

// The first click only takes the pointer; after that left throws and right uses.
onmousedown = a => { if (document.pointerLockElement) { if (a.button === 0) press.down = true; if (a.button === 2) press.use = true } }
onmouseup = a => { if (a.button === 0 && document.pointerLockElement) press.up = true }
canvas.oncontextmenu = a => a.preventDefault()
canvas.onpointerdown = a => {
  if (a.isTrusted && !document.pointerLockElement) canvas.setPointerCapture(a.pointerId)
  if (a.pointerType === 'mouse' && !document.pointerLockElement) canvas.requestPointerLock?.()?.catch(() => {})
  pointers.set(a.pointerId, { x: a.clientX, y: a.clientY, move: a.pointerType !== 'mouse' && a.clientX < innerWidth * 0.45 })
}
canvas.onpointermove = a => {
  const p = pointers.get(a.pointerId)
  if (document.pointerLockElement) { dx += a.movementX * 0.0025; dy += a.movementY * 0.0025 }
  else if (p?.move) { x = (a.clientX - p.x) / 52; y = (p.y - a.clientY) / 52 }
  else if (p) { dx += (a.clientX - p.x) * 0.004; dy += (a.clientY - p.y) * 0.004; p.x = a.clientX; p.y = a.clientY }
}
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = a => {
  if (pointers.get(a.pointerId)?.move) x = y = 0
  pointers.delete(a.pointerId)
}
canvas.addEventListener('webglcontextlost', a => a.preventDefault())
canvas.addEventListener('webglcontextrestored', () => location.reload())

// ---- Sideways only on phones and tablets --------------------------------------
// Held upright, the page shows how to turn and the valley waits, unseen and silent.
const upright = matchMedia('(pointer:coarse) and (orientation:portrait)')
const turned = () => { letGo(); hush(upright.matches) }
upright.onchange = turned
turned()
// Where a page may, it fills the screen and keeps it sideways. iPhones do not allow that.
const canTurn = !!(document.fullscreenEnabled && screen.orientation?.lock)
$('#turn').classList.toggle('able', canTurn)
let asked = false
const sideways = () => {
  asked = true
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {})
}
if (canTurn) {
  $('#turn').onclick = sideways
  canvas.addEventListener('pointerup', a => { if (a.pointerType === 'touch' && !asked) sideways() })
}

// ---- What the player hears and reads ---------------------------------------
let cues = 0, note = 0, flung = null, gripped = null
const say = (el, text) => { if (el.textContent !== text) el.textContent = text }
const name = i => i.kind === CORN ? (i.bites > 2 ? 'Corn cob' : 'Corn') : 'Rock'
// Item sounds come from where the item is. An ear of corn lands softly.
function noise(cue) {
  const sound = { [CUE.take]: 'pickup', [CUE.throw]: 'throw', [CUE.store]: 'stow', [CUE.bite]: 'bite', [CUE.thud]: flung?.kind === CORN ? 'grass' : 'thud' }[cue]
  if (sound && flung) playAt(sound, flung.at.x, flung.at.z)
}
function words(t) {
  const { held, near, cue, charging, charge, fits } = hand
  if (held) flung = held
  if (hand.cues !== cues) {
    // A throw at the feet lands within one frame and hides its own cue.
    if (gripped && !held && cue === CUE.thud) noise(CUE.throw)
    cues = hand.cues
    noise(cue)
    if (cue === CUE.refuse || cue === CUE.dull) note = t + 1000
  }
  gripped = held
  say(title, t < note ? (cue === CUE.refuse ? "Doesn't fit" : cue === CUE.dull && held && name(held) === 'Corn cob' ? 'All eaten' : "Can't use that")
    : held ? name(held) : near ? name(near) : '')
  const spot = hand.socket ? 'on stone pile' : 'in basket'
  say(help, charging ? 'Release to throw · Q cancel'
    : held ? (fits === 1 ? 'E put ' + spot + ' · ' : '') + 'Hold click to throw · ' + (name(held) === 'Corn' ? 'F eat · ' : '') + 'Q drop'
    : near ? 'E pick up' : '')
  hud.hidden = !title.textContent
  gauge.style.transform = 'scaleX(' + charge + ')'
  gauge.parentNode.hidden = !charging
  gauge.className = charge >= 1 ? 'full' : ''
  act.hidden = !held && !near
  toss.hidden = use.hidden = !held
  say(act, !held ? 'Pick up' : fits && !charging ? 'Put in' : 'Drop')
  say(use, held?.kind === CORN ? 'Eat' : 'Use')
}
// The sound code reads the walker from numbered places, as the first Sunvale laid them out.
const state = new Float32Array(68)
function listen(dt) {
  state[16] = walker.x; state[17] = walker.z; state[18] = walker.yaw; state[52] = walker.sprint
  state[54] = walker.foot; state[55] = walker.rise; state[56] = walker.grounded ? 1 : 0
  state[57] = walker.immersion; state[59] = walker.crouching ? 1 : 0
  hear(state, () => records, dt)
}

// ---- One frame ---------------------------------------------------------------
const times = [], down = (...any) => any.some(k => keys.has(k)) ? 1 : 0
let last = 0
function frame(t) {
  if (upright.matches) { last = 0; requestAnimationFrame(frame); return }
  const dt = last ? (t - last) / 1000 : 0
  last = t
  const aspect = innerWidth / innerHeight
  walker.sprint = down('ShiftLeft', 'ShiftRight', 'run')
  walker.crouch = down('KeyC', 'low') > 0
  walker.update(dt, x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), y + down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'), dx, dy)
  dx = dy = 0
  hand.update(walker, aspect, dt, press)
  press = {}
  const box = nav.getBoundingClientRect(), shown = box.width > 0
  paws.update(walker, hand, aspect, dt, { calm: calm.matches, edge: shown ? box.left / innerWidth * 2 - 1 : 1, shelf: shown ? 1 - box.top / innerHeight * 2 : -1 })
  listen(dt)
  view.draw(walker, paws, t / 1000, dt)
  words(t)
  if (times.length >= 600) times.shift()
  times.push(dt * 1000)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// For checks from the browser console: look at numbers, or stand somewhere else.
window.sunvale = {
  walker, hand, items, paws, view, times, grade,
  stand(x, z, yaw = 0, pitch = 0) { Object.assign(walker, { x, z, yaw, pitch, foot: ground(x, z), rise: 0 }) },
  report() {
    const { render, memory, programs } = view.renderer.info, s = [...times].slice(5).sort((a, b) => a - b)
    return { calls: render.calls, triangles: render.triangles, programs: programs.length, geometries: memory.geometries, textures: memory.textures, size: [view.width, view.height], median: s[s.length >> 1], slow: s[Math.floor(s.length * 0.95)] }
  }
}
