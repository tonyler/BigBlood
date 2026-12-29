// How far one sees. On computers with time to spare the haze ends where the world does. On phones a
// warm mist lies closer, and what is behind it is not drawn at all: the shaders (`air` in paint.js)
// turn everything into the sky's own colour right there, so nobody sees it come or go.
const { exp, max, min } = Math
export const END = 1440                 // from here on there is only haze, whatever the computer
const PEAK = 40, THIN = 0.02            // above this height the mist gets thinner: hilltops stand out of it
export class Haze {
  // `near`: metres to where the mist ends for whoever stands on the ground; 0: none.
  constructor(near = 0) { this.near = near; this.murk = 0; this.from(0) }
  // From above one sees further. `clear`: 1, less when the computer cannot keep up.
  from(high, clear = 1) {
    const end = this.near ? min(END, this.near * clear + 1.6 * max(0, high - 14)) : END
    this.murk = END / end - 1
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
