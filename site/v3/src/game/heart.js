// The door in the heart of the highest mountain, and the snow in its way out. No dog opens the door alone: a
// paw has to be on both plates in the same moment, and one is too far from the other. Every player's own
// computer watches the plates and knows what its friends press, for they say so with everything else they do.
import { DOOR, DRIFT, PLATES } from '../world/heart.js'

const { abs, hypot, max, min } = Math
export const LIT = 1.3, OPEN = 45         // seconds: a plate stays lit after the paw, the door stays open
const HOLD = 1.5, NEAR = 2.2, REACH = 2.6 // a friend's word that it is open counts that long; nobody closer is shut in; how close to a plate one stands
const MELT = 8, INNER = 24, CLEAR = 4.5   // the snow: seconds it stays away, from how far inside it gives way, and how close nobody may be when it comes back
const inside = ({ x, foot, z }) => abs(x - DRIFT.x) < 13 && z > DRIFT.z - INNER && z < DRIFT.z + 0.2 && foot > DRIFT.y - 4 && foot < DRIFT.y + 7

export class Heart {
  constructor(walls) {
    const { x, y, z, half, high, thick } = DOOR, d = DRIFT
    this.leaf = [x - half - 0.3, z - thick / 2, x + half + 0.3, z + thick / 2, y - 0.5, y + high + 0.1, 0, 0]
    this.snow = [d.x - d.half, d.z - d.thick / 2, d.x + d.half, d.z + d.thick / 2, d.y - 6, d.y + d.high, 0, 0]
    walls?.blocks.add(this.leaf); walls?.blocks.add(this.snow)
    this.lit = [0, 0]              // until when each plate is, by whomever
    this.mine = [0, 0]             // and by one's own paw
    this.time = 0; this.until = 0; this.told = 0; this.up = 0; this.gone = 0; this.away = 0
    this.events = []
  }
  // What the others are told: which plate one has a paw on, or that one saw both go on.
  get touch() { return this.time < this.told ? 3 : this.time < this.mine[0] ? 1 : this.time < this.mine[1] ? 2 : 0 }
  get open() { return this.up > 0.6 }
  // A paw on plate 0, 1, or 2, the one behind the door.
  press(n) {
    const p = PLATES[n]
    this.events.push(['press', p.x, p.z])
    if (n === 2) this.opens(); else { this.mine = [0, 0]; this.mine[n] = this.time + LIT }
  }
  opens() { this.until = this.told = this.time + OPEN; this.mine = [0, 0] }
  update(dt, me, friends = [], rides = []) {
    const t = this.time += dt, all = [me, ...friends], was = this.lit.map(v => v > t - dt), shut = t - dt >= this.until
    // Two plates, two dogs: each lights one.
    this.lit = [...this.mine]
    let word = false
    for (const f of friends) {
      const n = f.touch
      if ((n === 1 || n === 2) && this.by(f, PLATES[n - 1])) this.lit[n - 1] = max(this.lit[n - 1], t + 0.05)
      if (n === 3) word = true
    }
    if (this.lit[0] > t && this.lit[1] > t) this.opens()
    if (word) this.until = max(this.until, t + HOLD)
    // It stays up while anybody is under it, and a friend who stands in the middle of it must have found it open.
    const { x, y, z } = DOOR
    let close = false
    for (const o of all) if (abs(o.x - x) < 2.2 && abs(o.foot - y) < 3) {
      if (abs(o.z - z) < NEAR) close = true
      if (o !== me && abs(o.z - z) < 0.35 && abs(o.x - x) < DOOR.half) this.until = max(this.until, t + HOLD)
    }
    if (close && this.up > 0) this.until = max(this.until, t + 0.4)
    const open = t < this.until
    if (open && shut) this.events.push(['open', x, z])
    if (!open && !shut) this.events.push(['close', x, z])
    for (const n of [0, 1]) if (was[n] && !(this.lit[n] > t) && !open) this.events.push(['miss', PLATES[n].x, PLATES[n].z])
    this.up = open ? min(1, this.up + dt / 1.4) : max(0, this.up - dt / 1.4)
    this.leaf[4] = y - 0.5 + this.up * (DOOR.high + 0.4)
    this.drifts(dt, all, rides)
  }
  // Snow fills the way out. From inside it falls away before whoever comes, on foot or on wheels; from outside it is a wall.
  drifts(dt, all, rides) {
    let push = false, close = false
    const d = DRIFT, see = o => { if (inside(o)) push = true; if (abs(o.x - d.x) < d.half + 2 && abs(o.z - d.z) < CLEAR && abs(o.foot - d.y) < 9) close = true }
    for (const o of all) see(o)
    for (const r of rides) see({ x: r.x, foot: r.y ?? r.foot ?? 0, z: r.z })
    if (push && this.gone <= 0) this.events.push(['snow', d.x, d.z])
    if (push) this.gone = MELT; else if (!(close && this.away > 0)) this.gone = max(0, this.gone - dt)
    this.away = this.gone > 0 ? min(1, this.away + dt / 0.5) : max(0, this.away - dt / 2.5)
    this.snow[5] = this.away > 0.5 ? d.y - 6 : d.y + d.high
  }
  by(o, p) { return hypot(o.x - p.x, o.z - p.z) < REACH && abs(o.foot - p.y) < 1.6 }
}
