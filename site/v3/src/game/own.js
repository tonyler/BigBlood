import { layOut } from '../world/fields.js'
import { AGAIN, POWER } from './match.js'
import { ASK } from './steps.js'
import { TICK } from './tennis.js'

// What a page and the referee both have to know about the Fetch Cup: what one player does in one of its own ticks, and
// how the ball and all who run after it travel from the one to the other. Who uses it: fetch.js and server/fetch.js.
const { min, round, hypot } = Math
const KEPT = ['held', 'charge', 'swing', 'power', 'age', 'rest', 'px', 'py', 'pz', 'known']

// A pitch, laid out once for all who play there. `walls`: what the dogs walk against.
export function lays(map, walls, built) {
  if (built.has(map)) return built.get(map)
  const field = layOut(map), stage = { kind: 'fight', map, way: field.way, movers: [], sweepers: [], swings: [], fists: [], field, ways: null, kept: true }
  for (const b of field.kit.solids) { b.unseen = b[4] < map.at[1] - 20 && b[5] > map.at[1] + 13; walls.blocks.add(b) }
  built.set(map, stage)
  return stage
}

// A player's own paws: the longer the button is held, the harder the kick when it is let go.
export class Own {
  constructor() { this.swing = 0; this.clear() }
  // Put down somewhere else: how fast it was there does not count here.
  clear() { Object.assign(this, { held: false, charge: 0, power: 0, age: 99, rest: 0, px: 0, py: 0, pz: 0, known: false }) }
  keep() { return KEPT.map(k => +this[k]) }
  put(list) { KEPT.forEach((k, i) => { this[k] = typeof this[k] === 'boolean' ? !!list[i] : list[i] }) }
  // True when it kicks now.
  paws(fire, dt) {
    const kicks = !fire && this.charge > 0
    this.rest = Math.max(0, this.rest - dt); this.held = fire
    if (kicks) { this.swing = this.swing + 1 & 255; this.power = this.charge / POWER; this.age = 0; this.rest = AGAIN }
    this.charge = !fire ? 0 : this.rest > 0 ? this.charge : min(POWER, this.charge + dt)
    return kicks
  }
  // Where it is at the beginning of this tick, counted from the middle of the pitch, as the ball wants it.
  row(x, y, z, yaw, pitch, fire, kart) {
    this.age = min(99, this.age + 1)
    if (!kart) this.paws(fire, TICK)
    const far = hypot(x - this.px, y - this.py, z - this.pz), k = this.known && far < 1 ? 1 / TICK : 0
    const r = { x, y, z, vx: (x - this.px) * k, vy: (y - this.py) * k, vz: (z - this.pz) * k, yaw, pitch, swing: this.swing, power: this.power, age: this.age }
    this.px = x; this.py = y; this.pz = z; this.known = true
    return r
  }
  // One whole tick. A buggy moves here, a dog on its paws right after it, see `does` in steps.js.
  // `others`: who else is in its way. True in `bumped` when it met one.
  tick(w, kart, at, does, wish, others) {
    const f = kart ?? w, r = this.row(f.x - at[0], (kart ? f.y : f.foot) - at[1], f.z - at[2], f.yaw, kart ? 0 : f.pitch, !!(does & ASK.fire), !!kart)
    this.bumped = false
    if (kart) {
      if (wish) kart.update(TICK, wish)
      for (const o of others) if (kart.shoved(at[0] + o.x, at[2] + o.z, o.vx, o.vz)) this.bumped = true
    }
    return r
  }
}

// How it all stands, twenty times a second, and a little different for everybody: `n` is the last of its own ticks that
// the ball has felt. From there its page goes on by itself.
export const BALL = 6                   // the first byte, beside STEPS, PICTURE, KART and SOUND
const HEAD = 32, EACH = 15, BALLS = ['x', 'y', 'z', 'vx', 'vy', 'vz'], cm = v => Math.max(-32768, min(32767, round(v * 100)))
export function wraps(match, me, n) {
  const others = match.fighters.filter(o => o !== me), v = new DataView(new ArrayBuffer(HEAD + others.length * EACH)), { ball } = match
  v.setUint8(0, BALL); v.setUint8(1, others.length); v.setUint8(2, me.used); v.setUint8(3, match.kicks); v.setUint32(4, n)
  BALLS.forEach((k, i) => v.setFloat32(8 + i * 4, ball[k]))
  others.forEach((o, i) => {
    const a = HEAD + i * EACH, r = o.now, kart = o.bot?.kart ?? o.kart
    v.setUint8(a, o.no); v.setUint8(a + 1, kart?.puffs ? 1 : 0)
    ;[r.x, r.y, r.z, r.vx, r.vz].forEach((c, j) => v.setInt16(a + 2 + j * 2, cm(c)))
    v.setInt16(a + 12, round(Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw)) * 10000)); v.setInt8(a + 14, Math.max(-127, min(127, round(r.vy * 10))))
  })
  return new Uint8Array(v.buffer)
}
export function unwraps(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), count = bytes.length < HEAD ? -1 : v.getUint8(1)
  if (bytes.length !== HEAD + count * EACH) return null
  const ball = {}
  BALLS.forEach((k, i) => { ball[k] = v.getFloat32(8 + i * 4) })
  if (!Object.values(ball).every(Number.isFinite)) return null
  const all = Array.from({ length: count }, (_, i) => { const a = HEAD + i * EACH, c = j => v.getInt16(a + 2 + j * 2) / 100; return { no: v.getUint8(a), puffs: v.getUint8(a + 1) === 1, x: c(0), y: c(1), z: c(2), vx: c(3), vy: v.getInt8(a + 14) / 10, vz: c(4), yaw: v.getInt16(a + 12) / 10000 } })
  return { used: v.getUint8(2), kicks: v.getUint8(3), n: v.getUint32(4), ball, all }
}
