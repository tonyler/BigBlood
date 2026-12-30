import { REACH, ROUND, nearest } from '../world/lands.js'
import { aloft } from '../world/arenas.js'

// The world is round, and nobody is told. Far out, where there is only sea and fog, whoever passes the
// middle of the open water is put a whole world back, together with all that is around: the boat, the
// spray, the marks, the view. The sea and the ground are the same there to the millimetre, so nothing
// shows. Everybody else is drawn wherever is nearest, on this side or beyond the seam.
const { abs, max, sign } = Math
const OVER = 5                          // metres past the seam before one is over, so nobody flickers to and fro

// How far to move somebody who stands at `v`: 0, or a whole world back.
export const over = v => abs(v) > REACH + OVER ? -sign(v) * ROUND : 0
// Where a friend or a ride is seen from `me`: across the seam only when it is close, for nothing else is repeated there.
export function image(v, me) { const n = nearest(v, me); return abs(n - me) < 700 ? n : nearest(v, 0) }

export class Round {
  // `traces`: gives the marks and the spray, once there are any. `roll`: by how much the waves were left behind.
  constructor({ walker, rides, watch, traces = () => null }) { Object.assign(this, { walker, rides, watch, traces }); this.roll = [0, 0] }
  // Once a frame, when everybody has moved and before anything is drawn. True when one just passed over.
  update(friends) {
    const { walker } = this, x = over(walker.x), z = over(walker.z), passes = !!(x || z) && !aloft(walker.foot) && !walker.tumble && !walker.climb && !walker.vault
    if (passes) this.carry(x, z)
    if (aloft(walker.foot)) return passes
    for (const r of this.rides.list) if (r !== walker.ride?.car) move(r, image(r.x, walker.x) - r.x, image(r.z, walker.z) - r.z)
    if (passes) for (const f of friends) if (!aloft(f.foot)) { const a = image(f.x, walker.x) - f.x, b = image(f.z, walker.z) - f.z; f.x += a; f.z += b; f.borne[0] += a; f.borne[1] += b }
    return passes
  }
  carry(x, z) {
    const { walker: w, watch } = this, traces = this.traces(), { ride } = w
    w.x += x; w.z += z
    // The feet did not run that far, see `borne`; and between two ticks it is shown on the way from one to the next.
    w.borne[0] += x; w.borne[1] += z
    for (const p of [w.was, w.true, w.shown, w.dive?.at, watch.mid, ride?.goal, ride?.reach]) if (p) { p[0] += x; p[2] += z }
    for (let j = 0; j < 6; j++) { w.tracks[j * 4] += x; w.tracks[j * 4 + 1] += z }
    if (watch.was) { watch.was.x += x; watch.was.z += z }
    if (ride?.car) move(ride.car, x, z)
    for (const g of ride?.grips ?? []) { g.x += x; g.z += z }
    for (const b of [...traces?.bits ?? [], ...traces?.marks ?? [], ...traces?.comics?.bits ?? []]) { b.x += x; b.z += z; if (b.at) { b.at[0] += x; b.at[2] += z } }
    // The waves run on where they were, see seaFrag.
    // After many rounds the numbers would grow too coarse: in the fog nobody sees the waves start afresh.
    this.roll[0] -= x; this.roll[1] -= z
    if (max(abs(this.roll[0]), abs(this.roll[1])) > 4 * ROUND) this.roll = [0, 0]
  }
}
function move(ride, x, z) {
  if (!x && !z) return
  ride.x += x; ride.z += z
  ride.asked[0] = 1e9
  ride.pose()
}
