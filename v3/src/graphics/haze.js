// How far one sees. On computers with time to spare the haze ends where the world does. On phones a
// warm mist lies closer, and what is behind it is not drawn at all: the shaders (`air` in paint.js)
// turn everything into the sky's own colour right there, so nobody sees it come or go.
import { REACH, smooth } from '../world/lands.js'
import { aloft } from '../world/arenas.js'
const { abs, exp, hypot, max, min } = Math
export const END = 1440                 // from here on there is only haze, whatever the computer
// Out on the open water, where one side of the world becomes the other (see game/round.js), a bank of fog
// lies on the sea, on every computer: whoever goes through it cannot tell that anything happens there.
export const BANK = [330, 150], INSIDE = 340      // from so near the middle on it closes in, there it is thickest; how far one sees in it
const LID = [480, 690]                  // it ends up there
const PEAK = 40, THIN = 0.02            // above this height the mist gets thinner: hilltops stand out of it
export class Haze {
  // `near`: metres to where the mist ends for whoever stands on the ground; 0: none.
  constructor(near = 0) { this.near = near; this.murk = 0; this.from(0) }
  // From above one sees further. `clear`: 1, less when the computer cannot keep up.
  from(high, clear = 1, x = 0, z = 0) {
    const end = this.near ? min(END, this.near * clear + 1.6 * max(0, high - 14)) : END
    const gap = REACH - max(abs(x), abs(z)), shut = aloft(high) ? 0 : smooth((BANK[0] - gap) / (BANK[0] - BANK[1])) * (1 - smooth((high - LID[0]) / (LID[1] - LID[0])))
    this.murk = max(END / end - 1, shut && shut * (END / hypot(INSIDE, max(0, high)) - 1))
  }
  // Up to how many metres away something shows whose top is this high.
  reach(top) { return this.murk ? END / (1 + this.murk * exp(-THIN * max(0, top - PEAK))) : Infinity }
  // Whether a ball can still be made out.
  shows({ center, radius }, eye) { return !this.murk || Math.hypot(center.x - eye.x, center.z - eye.z) - radius < this.reach(center.y + radius) }
}
export const murky = /* glsl */`
uniform float murk;
float murkAt(float high){return murk*exp(-${THIN}*max(0.,high-${PEAK}.));}
`
