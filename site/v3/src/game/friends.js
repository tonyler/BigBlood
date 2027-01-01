import { Quaternion } from '../../vendor/three.core.js'
import { clamp, smooth } from '../world/terrain.js'
import { AWAY, HELD, LOOSE, REST, STOWED, WORN } from './items.js'
import { KINDS } from './kinds.js'
import { things } from './things.js'
import { near } from './rides.js'
import { image } from './round.js'
import { REACH, nearest } from '../world/lands.js'
import { aloft } from '../world/arenas.js'
import { limply } from './ragdoll.js'
import { airily } from './sky.js'
import { CORD, Lent } from './pair.js'

// What players tell each other, and how it is played back smoothly. Nothing here knows how the
// words travel (see net.js), and nothing that arrives is trusted: every number has its limits.
const { floor, hypot, min, max, abs } = Math
export const MOST = 10                  // players in one valley without the referee, from page to page
export const OFTEN = 1 / 12             // seconds between two pictures of a moving dog
const LATE = 0.16                       // friends are shown this long ago, so there is always a next picture
const WEAR = ['', 'pack', 'chute']       // on its back, as `worn` in kinds.js
const ACTS = ['', 'strap', 'swap', 'take', 'store', 'throw', 'drop', 'bite', 'stow', 'refuse']

// Everything that shows of a dog: [name, least, most, how it goes from one picture to the next].
const TURN = ['tx', 'ty', 'tz', 'tw'], LIMBS = Array.from({ length: 12 }, (_, i) => 'limb' + i)
const JUMP = 0, GLIDE = 1, ROUND = 2
const FIELDS = [
  ['t', 0, 1e7], ['x', -2100, 2100, GLIDE], ['foot', -60, 2000, GLIDE], ['z', -2100, 2100, GLIDE], ['yaw', -1e4, 1e4, ROUND], ['lift', 0, 2000, GLIDE],
  ['nod', -1.6, 1.6, GLIDE], ['look', -1.6, 1.6, GLIDE], ['pace', 0, 12, GLIDE], ['way', -4, 4, ROUND], ['low', 0, 1, GLIDE], ['wet', 0, 1, GLIDE], ['rise', -60, 20, GLIDE], ['high', 0, 2000, GLIDE],
  ['aloft', 0, 1], ['climb', 0, 3], ['ropeX', -3, 3, GLIDE], ['ropeZ', -3, 3, GLIDE], ['leanX', -3, 3, GLIDE], ['leanZ', -3, 3, GLIDE], ['span', 0, 12, GLIDE], ['top', -12, 12, GLIDE], ['up', 0, 12, GLIDE],
  ['held', -1, KINDS.length - 1], ['hue', 0, 0xffffff], ['on', 0, 1], ['bites', 0, 9], ['charge', 0, 1, GLIDE], ['act', 0, ACTS.length - 1], ['acts', 0, 1e6], ['goalX', -2, 2], ['goalY', -2, 2], ['goalZ', -2, 2],
  ['pack', 0, 2], ['talk', 0, 1, GLIDE], ['dance', 0, 1], ['swim', 0, 1], ['under', 0, 1, GLIDE], ['slide', 0, 1], ['tip', -1.6, 1.6, GLIDE], ['car', 0, 127], ['seat', 0, 9], ['chair', 0, 1], ['chairYaw', -10, 10], ['calm', 0, 1], ['support', -100, 2000], ['sit', 0, 1],
  // On the wind, see sky.js, or limp, see ragdoll.js: how it lies and where its paws and feet are.
  ['sky', 0, 2], ['down', 0, 1], ['limp', 0, 1, GLIDE], ['oofs', 0, 1e6], ['oof', 0, 3], ['head', -1, 1, GLIDE], ...TURN.map(n => [n, -1, 1]), ...LIMBS.map(n => [n, -2, 2, GLIDE]),
  // Which float it stands on, counted from 1, and how far that was from its middle.
  ['float', 0, 99], ['offX', -20, 20, GLIDE], ['offY', -20, 20, GLIDE], ['offZ', -20, 20, GLIDE],
  // Its rope, see CORD in pair.js, and where that ends, seen from the dog.
  ['cord', 0, 3], ['endX', -12, 12, GLIDE], ['endY', -12, 12, GLIDE], ['endZ', -12, 12, GLIDE],
  // Its paw on a plate in the heart of the mountain, see heart.js.
  ['touch', 0, 3]
]
const other = new Quaternion()
const WHOLE = new Set(['sky', 'down', 'oofs', 'oof', 'held', 'hue', 'bites', 'act', 'acts', 'car', 'seat', 'climb', 'pack', 'float', 'cord', 'touch'])

// Where in a picture each of these numbers is.
export const AT = Object.fromEntries(FIELDS.map(([name], i) => [name, i]))

// One picture of the walker's own dog, small enough to send twelve times a second.
export function picture(t, walker, doing, rides) {
  const { ride, tumble, dive } = walker, [ropeX, ropeZ] = doing.rope ?? [0, 0], [leanX, leanZ] = Array.isArray(doing.lean) ? doing.lean : [0, 0], [goalX, goalY, goalZ] = doing.goal
  const deck = walker.grounded && !ride && !tumble && !dive && walker.deck?.float ? walker.deck : null, [offX, offY, offZ] = deck?.off ?? [0, 0, 0]
  const all = {
    float: deck?.float ?? 0, offX, offY, offZ,
    ...doing, t, x: walker.x, foot: walker.foot, z: walker.z, lift: walker.lift, ropeX, ropeZ, leanX, leanZ, goalX, goalY, goalZ,
    act: max(0, ACTS.indexOf(doing.act)), pack: max(0, WEAR.indexOf(doing.pack)), acts: doing.acts % 1e6, car: ride?.car ? rides.list.indexOf(ride.car) + 1 : 0, seat: ride?.car ? ride.seat : 0, chair: ride?.chair ? 1 : 0, chairYaw: ride?.chair ? near(ride.yaw) : 0, support: walker.support, oofs: walker.oofs % 1e6, oof: walker.oof,
    // Half: sitting down, but still on its way to the seat.
    sit: ride?.way ? doing.sit / 2 : doing.sit
  }
  const { line } = doing
  if (line?.out && !ride && !tumble && !dive) {
    const { x, y, z } = line.hook ? line.anchor() : line.end.at
    Object.assign(all, { cord: line.hang ? CORD.down : line.hook ? CORD.hooked : CORD.out, endX: x - walker.x, endY: y - walker.foot, endZ: z - walker.z })
  }
  if (tumble) { const { turn, limbs } = tumble; Object.assign(all, { down: 1, limp: tumble.limp, head: tumble.head, foot: tumble.at[1], tx: turn.x, ty: turn.y, tz: turn.z, tw: turn.w }); limbs.forEach((v, i) => all[LIMBS[i]] = v); all.x = tumble.at[0]; all.z = tumble.at[2] }
  if (dive) { const { turn, at } = dive; Object.assign(all, { sky: dive.kind, x: at[0], foot: at[1], z: at[2], tx: turn.x, ty: turn.y, tz: turn.z, tw: turn.w }) }
  const out = new Float32Array(FIELDS.length)
  for (let i = 0; i < out.length; i++) { const f = FIELDS[i]; out[i] = clamp(+(all[f[0]] ?? 0) || 0, f[1], f[2]) }
  return out
}
// Bytes from a friend: a picture, or null when it is none.
export function read(data) {
  const list = numbers(data)
  if (!list || list.length !== FIELDS.length || !list.every(Number.isFinite)) return null
  return Object.fromEntries(FIELDS.map(([name, least, most], i) => [name, clamp(WHOLE.has(name) ? Math.round(list[i]) : list[i], least, most)]))
}
export function numbers(data) {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null
  return !bytes || bytes.length % 4 || bytes.length > 400 ? null : new Float32Array(bytes.slice().buffer)
}
// Most of a picture is nought: which numbers are not, eight in a byte, and then only those.
const EIGHTHS = Math.ceil(FIELDS.length / 8), few = new Float32Array(FIELDS.length)
export function thin(all, head = 0) {
  let n = 0
  for (let i = 0; i < all.length; i++) if (all[i] !== 0) few[n++] = all[i]
  const bytes = new Uint8Array(head + EIGHTHS + n * 4)
  for (let i = 0; i < all.length; i++) if (all[i] !== 0) bytes[head + (i >> 3)] |= 1 << (i & 7)
  bytes.set(new Uint8Array(few.buffer, 0, n * 4), head + EIGHTHS)
  return bytes
}
export function thick(bytes) {
  const all = new Float32Array(FIELDS.length), some = numbers(bytes.subarray(EIGHTHS))
  let n = 0
  for (let i = 0; i < all.length; i++) if (bytes[i >> 3] & 1 << (i & 7)) all[i] = some?.[n++] ?? NaN
  return all
}
// Names are shown, never read as anything else.
export const plain = name => [...(typeof name === 'string' ? name : '').normalize('NFC').replace(/[\p{C}\p{Z}]+/gu, ' ')].slice(0, 16).join('').trim() || 'Huahua'

// Plays pictures back a moment later, on a clock that follows the sender's.
export class Reel {
  constructor(late = LATE) { this.late = late; this.list = []; this.clock = 0; this.silent = 0 }
  add(picture) {
    const last = this.list.at(-1)
    if (last && picture.t <= last.t && last.t - picture.t < 5) return false
    if (last && picture.t < last.t || last && picture.t - last.t > 5) this.list = []
    if (!this.list.length) this.clock = picture.t - this.late
    this.list.push(picture)
    if (this.list.length > 40) this.list.shift()
    this.silent = 0
    return true
  }
  // The two pictures around now and how far it is between them.
  tick(dt) {
    const { list } = this
    if (!list.length) return null
    this.silent += dt; this.clock += dt
    const off = list.at(-1).t + min(this.silent, 0.3) - this.late - this.clock
    this.clock = abs(off) > 0.8 ? this.clock + off : this.clock + off * min(1, dt * 2)
    while (list.length > 2 && list[1].t <= this.clock) list.shift()
    const [a, b = a] = list
    return [a, b, b === a ? 1 : clamp((this.clock - a.t) / (b.t - a.t), 0, 1)]
  }
}

export class Friend {
  constructor(id) {
    this.id = id; this.name = ''; this.look = null
    this.reel = new Reel()
    this.ride = null; this.radio = this.hall = this.paw = this.veiled = false; this.here = false
    this.lean = new Quaternion(); this.fall = { turn: new Quaternion(), at: [0, 0, 0], limbs: [], limp: 0, head: 0, kind: 0 }; this.tumble = this.dive = null; this.oofs = 0; this.oof = 0
    this.seat = { lean: null, yaw: 0, car: null, seat: 0 }
    Object.assign(this, { x: 0, foot: 0, z: 0, yaw: 0, lift: 0, rise: 0, under: 0, immersion: 0, support: -100, grounded: true, swimming: false, sliding: false, crouching: false })
    this.doing = {}; this.line = new Lent()
    this.borne = [0, 0]; this.shift = [0, 0, 0]; this.from = [0, 0, 0]; this.own = [0, 0]; this.on = null; this.key = null
  }
  // Where it is now and what it does, in the words the dogs and their traces understand.
  // `me`: whoever looks; across the seam of the world a friend is seen on the nearer side, see round.js.
  update(dt, rides, me = null) {
    const now = this.reel.tick(dt)
    // Who plays hide and seek is nowhere to be seen, see hide.js.
    this.here = !!now && !this.veiled
    if (!this.here) return
    const [a, late, k] = now, n = {}, high = aloft(late.foot) || aloft(a.foot)
    // Whoever passed over it between two pictures went on by a few metres only.
    const b = high ? late : { ...late, x: nearest(late.x, a.x), z: nearest(late.z, a.z) }
    // Farther than one can run: it was put somewhere else, so there is nothing in between.
    const far = hypot(b.x - a.x, b.z - a.z) > 4 + 60 * (b.t - a.t)
    for (const [name, , , how] of FIELDS) n[name] = far || !how ? b[name] : how === GLIDE ? a[name] + (b[name] - a[name]) * k : a[name] + near(b[name] - a[name]) * k
    if (me && !high) { n.x = image(n.x, me.x); n.z = image(n.z, me.z) }
    this.on = a.float && a.float === b.float && !n.car && !n.down && !n.sky ? { i: n.float - 1, off: [n.offX, n.offY, n.offZ] } : null
    const quiet = this.reel.silent > 1.2
    if (quiet) { n.pace = n.talk = 0; this.wake = false } else this.wake = true
    const car = rides?.list[n.car - 1] ?? (n.sit > 0.75 && !n.chair ? rides?.guests?.get(this.id) : null) ?? null, sits = !!car && n.sit > 0.75 || !!n.chair, half = !!car && !sits && n.sit > 0.25
    // On its way in or out of a ride it is seen where it says it is.
    this.car = car; this.at = n.seat; this.mounts = !!car && !sits
    Object.assign(this, { x: n.x, foot: n.foot, z: n.z, yaw: n.yaw, lift: n.lift, rise: n.rise, under: n.under, immersion: n.wet, support: n.support, grounded: !n.aloft && !n.swim && !n.climb, swimming: !!n.swim, sliding: !!n.slide, crouching: n.low > 0.5, pack: WEAR[n.pack], radio: !!n.on && KINDS[n.held]?.name === 'Radio', talk: n.talk })
    this.ride = sits ? this.seat : null
    this.oof = n.oof; this.oofs = n.oofs; this.touch = quiet ? 0 : n.touch
    this.line.heard(this, n.cord, [n.endX, n.endY, n.endZ])
    this.tumble = n.down ? this.falls(a, b, k, n) : null
    this.dive = n.sky ? this.falls(a, b, k, n) : null
    if (sits) { this.seat.car = car; this.seat.seat = n.seat; this.seat.yaw = car ? car.yaw : n.chairYaw; this.seat.lean = car ? car.leaning(this.lean) : null }
    this.doing = {
      yaw: sits ? this.seat.yaw : n.yaw, nod: n.nod, look: n.look, gaze: [0, 0], pace: n.pace < 0.05 ? 0 : n.pace, way: n.way, low: n.low, wet: n.wet, aloft: !!n.aloft, high: n.high, rise: n.rise,
      climb: n.climb, rope: [n.ropeX, n.ropeZ], lean: [n.leanX, n.leanZ], span: n.span, top: n.top, up: n.up, held: n.held, hue: n.hue, on: !!n.on, bites: n.bites, charge: n.charge, out: n.cord > 0, hauled: 0, line: n.cord ? this.line : null,
      act: ACTS[n.act], acts: n.acts, goal: [n.goalX, n.goalY, n.goalZ], pack: WEAR[n.pack], talk: n.talk, listen: 0, hear: [0, 0], wave: this.paw ? 1 : 0, dance: n.dance, calm: !!n.calm, loop: '', hop: 0,
      swim: n.swim, under: n.under, slide: n.slide, tip: n.tip, sit: sits || half ? 1 : 0, wheel: car && sits && n.seat === 0 ? -(car.wheel ?? 0) : null, cab: car && (sits || half) && n.seat < car.cab ? 1 : 0, astride: car && sits && car.astride ? 1 : 0, bars: car && sits ? car.make?.bars : null, spot: sits, apart: true
    }
    if (this.tumble) Object.assign(this.doing, limply(this.tumble), { acts: n.acts, pace: 0, high: 0, swim: 0, slide: 0, climb: 0 })
    if (this.dive) Object.assign(this.doing, airily(this.dive), { acts: n.acts, pace: 0, swim: 0, slide: 0, climb: 0 })
  }
  // Lying about, on the wind or on the ground.
  falls(a, b, k, n) {
    const { fall } = this, was = other.set(...TURN.map(t => a[t]))
    fall.turn.set(...TURN.map(t => b[t]))
    if (fall.turn.lengthSq() < 0.5) fall.turn.identity()
    if ((a.down || a.sky) && was.lengthSq() > 0.5) fall.turn.normalize().slerp(was.normalize(), 1 - k); else fall.turn.normalize()
    LIMBS.forEach((name, i) => fall.limbs[i] = a.down ? n[name] : b[name])
    fall.limp = n.limp; fall.kind = n.sky; fall.head = n.head; fall.at[0] = n.x; fall.at[1] = n.foot; fall.at[2] = n.z
    return fall
  }
  // In a car it sits where the car is seen, not where it was when the picture was taken.
  // On a float it stands where the float is by now, and what the float does are no steps.
  settle(floats = [], dt = 0) {
    const { on, shift } = this, off = on && floats[on.i]?.off, key = off ? on.i : -1, at = off ? [this.x - on.off[0], this.z - on.off[2]] : [this.x, this.z]
    if (key !== this.key) { this.key = key; this.since = 0; this.from = [...shift]; this.at0 = at }
    this.since += dt
    const w = smooth(this.since / 0.15)
    for (let i = 0; i < 3; i++) shift[i] = this.from[i] + ((off ? off[i] - on.off[i] : 0) - this.from[i]) * w
    this.x += shift[0]; this.foot += shift[1]; this.z += shift[2]
    // Seen on the other side of the seam all at once: those were no steps either.
    for (let i = 0; i < 2; i++) if (abs(at[i] - this.at0[i]) > REACH) this.at0[i] = nearest(this.at0[i], at[i])
    for (const [i, v] of [this.x, this.z].entries()) { this.own[i] += at[i] - this.at0[i]; this.borne[i] = v - this.own[i] }
    this.at0 = at
    if (this.car?.seats[this.at] && !this.mounts) [this.x, this.foot, this.z] = this.car.spot(...this.car.seats[this.at])
  }
}

// Heads turn to whoever talks nearby.
export function attend(who, doing, talkers) {
  let best = 7, to = null
  for (const t of talkers) { const d = hypot(t.x - who.x, t.z - who.z); if (t !== who && t.talk > 0.06 && d < best && d > 0.2) { best = d; to = t } }
  if (!to || doing.pace > 0.5 || doing.talk > 0.06 || doing.climb || doing.swim) return doing
  const s = Math.sin(doing.yaw), c = Math.cos(doing.yaw), dx = to.x - who.x, dz = to.z - who.z
  const side = Math.atan2(-(dx * c + dz * s), dx * s - dz * c)
  if (abs(side) > 2) return doing
  return { ...doing, listen: 0.7, hear: [clamp(side, -1, 1) * 1.2, clamp((who.foot - to.foot) / max(1, best), -0.4, 0.4)] }
}

// ---- Things everybody shares --------------------------------------------------------------
// Whoever touched a thing last tells the others about it. A higher count is newer; of two
// equal ones the smaller id wins, so every player comes to the same end.
const MINE = 'me', APART = 'away', FLIES = 'flies', LIES = 'lies', PUT = 'put'
const round = v => Math.round(v * 1000) / 1000
export class Shared {
  constructor(items, hand) {
    this.items = items; this.hand = hand; this.id = ''
    this.facts = items.map(o => ({ count: 0, by: null, was: this.sign(o), now: o.state, bites: o.bites }))
  }
  // Nothing here goes through all items: what nobody ever touched has nothing to tell, see things.js.
  get store() { return things(this.items) }
  number(o) { return o ? this.store.indexOf(o) : -1 }
  kind(o) { return o.state === HELD || o.state === WORN ? MINE : o.state === STOWED ? this.hand.slots?.includes(o) ? MINE : APART : o.state === LOOSE ? FLIES : o.state === REST ? LIES : PUT }
  sign(o) { return this.kind(o) + ':' + o.bites + (o.slots ? ':' + o.slots.map(s => this.number(s)) : '') }
  tell(i) {
    const o = this.items[i], kind = this.kind(o)
    // `h`: this player has it with it, and does not only answer for it.
    return { i, n: this.facts[i].count, k: kind === MINE ? APART : kind, h: kind === MINE ? 1 : 0, b: o.bites, u: o.up ? 1 : 0, p: o.at.toArray().map(round), v: o.speed.toArray().map(round), s: [o.socket, o.slot], ...o.slots && { c: o.slots.map(s => this.number(s)) } }
  }
  // What this player changed since last time.
  changes() {
    const list = []
    for (const o of this.store.roused) {
      const i = this.number(o), fact = this.facts[i]
      // What lies in a backpack may have changed hands without changing itself.
      if (o.state === fact.now && o.bites === fact.bites && !o.slots && o.state !== STOWED) continue
      const now = this.sign(o)
      fact.now = o.state; fact.bites = o.bites
      if (now === fact.was) continue
      const kind = now.split(':')[0], was = fact.was.split(':')[0]
      fact.was = now
      if (kind === MINE || was === MINE && kind !== APART || was === FLIES && kind === LIES && fact.by === MINE) { fact.count++; fact.by = MINE; list.push(i) }
    }
    // A backpack comes after the things in it.
    return list.sort((a, b) => !!this.items[a].slots - !!this.items[b].slots || a - b).map(i => this.tell(i))
  }
  mine(i) { return this.kind(this.items[i]) === MINE }
  // Everything this player answers for, for someone new.
  all() { return this.store.roused.map(o => this.number(o)).filter(i => this.facts[i].by === MINE).sort((a, b) => !!this.items[a].slots - !!this.items[b].slots || a - b).map(i => this.tell(i)) }
  // `sure`: a referee said so (server/judge.js), and then there is nothing to weigh.
  told(id, m, sure = false) {
    const o = this.items[m?.i], fact = this.facts[m?.i], nums = (l, n) => Array.isArray(l) && l.length === n && l.every(Number.isFinite)
    if (!o || !Number.isInteger(m.n) || m.n < 1 || m.n > 1e9 || ![APART, FLIES, LIES, PUT].includes(m.k) || !nums(m.p, 3) || !nums(m.v, 3) || !nums(m.s, 2)) return false
    const own = fact.by === MINE ? this.id : fact.by
    if (!sure && (m.n < fact.count || m.n === fact.count && own !== null && id > own)) return false
    // Friends whose wire broke took it for dropped. Who still has it keeps it, and says so again,
    // unless somebody else has it by now.
    if (!sure && !m.h && this.kind(o) === MINE) { fact.count = m.n; fact.was = ''; fact.now = -1; return false }
    this.hand.yield(o)
    // What still lay where the village put it leaves that place first, and what stands on it comes down.
    if (o.quiet) o.state = REST
    for (const pack of this.store.roused) if (pack.slots && pack !== o) pack.slots = pack.slots.map(s => s === o ? null : s)
    fact.count = m.n; fact.by = id
    o.line?.coil(); o.on = false; o.pose = null; o.stand(!!m.u)
    o.bites = clamp(floor(+m.b || 0), 0, 9)
    o.at.set(clamp(m.p[0], -2100, 2100), clamp(m.p[1], -60, 900), clamp(m.p[2], -2100, 2100))
    o.speed.set(...m.v.map(v => clamp(v, -20, 20)))
    o.clock = 0
    if (o.slots && nums(m.c, o.slots.length)) {
      const inside = m.c.map(i => this.items[i] ?? null).map((s, i, all) => s && !s.slots && all.indexOf(s) === i ? s : null)
      for (const s of inside) if (s) { this.hand.yield(s); s.state = STOWED; this.facts[this.number(s)].was = this.sign(s) }
      o.slots = inside
    }
    if (m.k === PUT) { o.state = AWAY; o.socket = clamp(floor(m.s[0]), 0, 1); o.slot = clamp(floor(m.s[1]), 0, 2); o.from.copy(o.at) }
    else o.state = { [APART]: STOWED, [FLIES]: LOOSE, [LIES]: REST }[m.k]
    fact.was = this.sign(o)
    return true
  }
  // Somebody left: what they carried falls where they stood, and their heir answers for it.
  // What the heir now has to say to all, for the last words may not have reached everybody.
  left(id, at, heir) {
    const list = []
    const packed = new Set(this.store.roused.flatMap(o => o.slots ?? []).filter(Boolean))
    for (const o of this.store.roused) {
      const fact = this.facts[this.number(o)]
      if (fact.by !== id) continue
      if (this.kind(o) === APART && !packed.has(o)) { o.at.set(at.x, at.foot + 0.5, at.z); o.speed.set(0, 0, 0); o.clock = 0; o.state = LOOSE }
      fact.count++; fact.by = heir === this.id ? MINE : heir; fact.was = this.sign(o)
      if (fact.by === MINE) list.push(o)
    }
    return list.sort((a, b) => !!a.slots - !!b.slots).map(o => this.tell(this.number(o)))
  }
}

// ---- Shared rides ---------------------------------------------------------------------------
// The driver works out how a ride moves, and the last one goes on doing so until it stands.
const TELL = 3
export class Fleet {
  constructor(rides) {
    this.rides = rides; this.id = ''
    this.facts = rides.list.map(r => ({ count: 0, by: null, reel: new Reel(), sent: null, next: 0, size: r.pack().length }))
  }
  owns(r) { return this.facts[this.rides.list.indexOf(r)].by === MINE }
  // Pictures of the rides this player answers for, when it is time: [Float32Array].
  tell(t, all = false) {
    const list = []
    if (this.sure) return list              // the referee does
    this.rides.list.forEach((r, i) => {
      const fact = this.facts[i]
      if (r.mine && fact.by !== MINE) { fact.by = MINE; fact.count++; r.remote = null; r.theirs = false }
      if (fact.by !== MINE || !all && t < fact.next) return
      const now = r.pack(), moved = !fact.sent || now.some((v, k) => abs(v - fact.sent[k]) > 0.004)
      if (!all && !moved && fact.calm > 8) return            // it stands, and everybody has heard so
      fact.calm = moved ? 0 : (fact.calm ?? 0) + 1
      fact.sent = now; fact.next = t + OFTEN
      list.push(Float32Array.from([i, fact.count, t, ...now]))
    })
    return list
  }
  told(id, data, sure = false) {
    const list = numbers(data), i = list?.[0], r = this.rides.list[i], fact = this.facts[i]
    if (!r || list.length !== TELL + fact.size || !list.every(Number.isFinite)) return false
    const [, count, t] = list, own = fact.by === MINE ? this.id : fact.by
    if (!sure && (count < fact.count || count === fact.count && own !== null && id > own)) return false
    // The own one goes here first, see drive.js.
    if (sure && r.mine) return true
    if (fact.by !== id) { fact.reel = new Reel(); fact.by = id; r.theirs = true }
    fact.count = count
    const a = [...list.subarray(TELL)].map(v => clamp(v, -2100, 2100))
    fact.reel.add({ t, a })
    if (sure && !r.remote) { fact.glide ??= this.rides.drive?.glide(); fact.starts = true; r.coasts = false }
    r.remote ??= dt => this.play(r, fact, dt)
    return true
  }
  play(r, fact, dt) {
    const now = fact.reel.tick(dt)
    if (!now) return
    const [a, late, k] = now, b = { a: late.a.map((v, i) => i === 0 || i === 2 ? nearest(v, a.a[i]) : v) }, jump = hypot(b.a[0] - a.a[0], b.a[2] - a.a[2]) > 12 || abs(b.a[1] - a.a[1]) > 100
    const seen = fact.starts && fact.glide?.sees(r)
    r.unpack(b.a.map((v, i) => jump || i > 10 ? v : i > 2 && i < 6 ? a.a[i] + near(v - a.a[i]) * k : a.a[i] + (v - a.a[i]) * k))
    r.ghost?.(dt)
    r.pose()
    if (seen) fact.glide.from(seen, r)
    fact.starts = false; fact.glide?.adds(r, dt)
    // Long nothing: it stands where it is, and anybody may take it from here.
    if (fact.reel.silent > 4) r.remote = null
  }
  // This player answers for it from now on, for it was just brought out here: everybody hears where it is.
  takes(r) {
    if (this.sure) return
    const fact = this.facts[this.rides.list.indexOf(r)]
    Object.assign(fact, { by: MINE, count: fact.count + 1, sent: null, next: 0, calm: 0 }); r.remote = null; r.theirs = false
  }
  // Friends take seats. Two in one seat: the smaller id stays.
  seats(friends, walker, moved) {
    for (const r of this.rides.list) r.who = r.who.map((who, seat) => {
      const guests = friends.filter(f => f.here && f.car === r && f.at === seat).map(f => f.id).sort()
      if (who === 'me' && (this.sure || !(guests.length && guests[0] < this.id))) return 'me'
      if (who === 'me') moved(r, seat)
      return guests[0] ?? null
    })
  }
  left(id, heir) {
    this.facts.forEach((fact, i) => {
      if (fact.by !== id) return
      const mine = heir === this.id, r = this.rides.list[i]
      Object.assign(fact, { by: mine ? MINE : heir, count: fact.count + 1, sent: null, calm: 0 })
      if (mine) { r.remote = null; r.theirs = false }
    })
  }
}
