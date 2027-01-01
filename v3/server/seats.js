import { put, state } from '../src/game/steps.js'
import { AT } from '../src/game/friends.js'
import { open } from '../src/game/spots.js'

// Who sits where. A dog on a chair, a bench or a sofa is exactly there for all, and gets up on the spot it sat down from.
const { abs, hypot } = Math
export const SEATS = {
  far: 1.25, tall: 0.95,               // metres to a seat: a paw's breadth more than in spots.js, for its page counted between two ticks
  glide: 0.8                           // seconds on its way onto it
}
export class Seats {
  constructor(judge) { this.judge = judge }
  // False when the page should be put right.
  sits(p, i, now) {
    const { judge } = this, { w } = p, seat = Number.isInteger(i) ? p.spots.seats[i] : typeof i === 'string' ? judge.world.estate?.seats.get(i) : null
    if (p.seat?.i === i) return true
    const taken = () => [...judge.players.values()].some(o => o !== p && o.seat?.i === i) ? 'taken' : ''
    const no = !seat ? 'no seat' : w.tumble || w.dive || w.climb || w.vault || w.slip || w.swimming || p.ride || p.game || judge.hide.veils(p) ? 'busy'
      : seat.from ? judge.stage.bars(p, seat) || taken()
      : hypot(seat.at[0] - w.x, seat.at[2] - w.z) > SEATS.far || abs(seat.at[1] - w.foot) > SEATS.tall ? 'too far'
        : !open(judge.world.walls.blocks, w, seat.at) ? 'a wall'
          : taken()
    if (no) { judge.note(p, 'sit: ' + no); return false }
    const s = state(w); s.n[3] = 0; s.go = [0, 0]; put(w, { ...s, slip: null })
    p.seat = { i, yaw: seat.yaw, since: now }
    Object.assign(p.place, { x: seat.at[0], foot: seat.at[1], z: seat.at[2] })
    judge.stage.moved(p, now)
    return true
  }
  rises(p) { if (!p.seat) return; p.seat = null; Object.assign(p.place, { x: p.w.x, foot: p.w.foot, z: p.w.z }); this.judge.stage.moved(p, this.judge.clock()) }
  shows(p, a, now) {
    if (!p.seat) { a[AT.chair] = 0; return }
    const { place, seat } = p, gap = hypot(a[AT.x] - place.x, a[AT.foot] - place.foot, a[AT.z] - place.z)
    if (gap > (now - seat.since < SEATS.glide ? 1.7 : 0.05)) { a[AT.x] = place.x; a[AT.foot] = place.foot; a[AT.z] = place.z }
    a[AT.chair] = 1; a[AT.chairYaw] = Math.atan2(Math.sin(seat.yaw), Math.cos(seat.yaw))
  }
}
