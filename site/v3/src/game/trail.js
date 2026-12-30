import { near } from './ride.js'

// Where somebody else's kart was, moment by moment, by the clock that all share. The referee writes it down
// and tells the pages, and both look it up at the same moment, a little ago. So a page and its referee see
// the same kart in the same place, and agree about who touched whom, however long the line is.
const { fround, hypot, max, min, sign } = Math
export const BEHIND = 0.3                        // seconds others are shown behind the time: as long as their pictures may take
const MOST = 40, ON = 0.25, SILENT = 1, LEAP = 4 // rows; seconds it goes on by itself, and until it is gone; metres that are no driving
export const ROW = 12                            // x, y, z, yaw, pitch, roll, wheel, vx, vz, s, slide, push
const HEAD = 12

export class Trail {
  constructor() { this.rows = [] }               // [time, ...]
  add(t, a) {
    const { rows } = this, last = rows.at(-1)
    if (last && t <= last[0]) { if (last[0] - t < 5) return; rows.length = 0 }
    rows.push([t, ...a].map((v, i) => i ? fround(v) : v)); if (rows.length > MOST) rows.shift()
  }
  // How it was at a time, written into `k`. False when nothing is known of it.
  at(t, k) {
    const { rows } = this
    let j = rows.length - 1
    while (j >= 0 && rows[j][0] > t) j--
    if (j < 0 || t - rows[j][0] > SILENT) return false
    const a = rows[j], b = rows[j + 1], whole = b && hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) < LEAP, on = whole ? 0 : min(ON, t - a[0]), m = whole ? (t - a[0]) / (b[0] - a[0]) : 0
    const mix = i => whole ? a[i] + (b[i] - a[i]) * m : a[i], turn = i => whole ? a[i] + near(b[i] - a[i]) * m : a[i]
    k.x = mix(1) + a[8] * on; k.y = mix(2); k.z = mix(3) + a[9] * on
    k.yaw = turn(4); k.pitch = mix(5); k.roll = mix(6); k.wheel = max(-1, min(1, mix(7))); k.vx = mix(8); k.vz = mix(9); k.s = mix(10)
    k.slide = sign(a[11]); k.push = a[12] ? 0.3 : 0
    return true
  }
}
// How a kart is right now, for its trail, and as bytes for a page: four of what it is and whose, the time, the numbers.
export const mark = k => [k.x, k.y + k.lifts, k.z, near(k.yaw + k.twirl), k.pitch, k.roll, k.wheel, k.vx, k.vz, k.s, k.slide, k.push > 0 ? 1 : 0]
export function wrap(kind, no, t, a) {
  const v = new DataView(new ArrayBuffer(HEAD + ROW * 4))
  v.setUint8(0, kind); v.setUint8(1, no); v.setFloat64(4, t); a.forEach((n, i) => v.setFloat32(HEAD + i * 4, n))
  return new Uint8Array(v.buffer)
}
export function unwrap(bytes) {
  if (bytes.length !== HEAD + ROW * 4) return null
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return [v.getFloat64(4), Array.from({ length: ROW }, (_, i) => v.getFloat32(HEAD + i * 4))]
}
