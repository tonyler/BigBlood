import { desk } from './sound.js'
import { gale, gust, sheer } from '../world/mountain.js'

// What one hears of the wind round the Top of the Top: it moans the nearer one comes, whistles before a gust,
// higher and higher, and then it roars. Both are recordings: a howling storm, and wind that whistles in a gap.
const { max, min, sin } = Math
let set = null
// The pitch of that whistle as it was recorded.
const WHISTLE = 495
function build({ ctx, out, loop }) {
  const n = loop('gale'), pipe = n && loop('whistle')
  if (!n) return null
  const wind = ctx.createGain(), air = ctx.createBiquadFilter(), full = ctx.createGain(), pipes = ctx.createGain(), clear = ctx.createGain()
  wind.gain.value = pipes.gain.value = 0; full.gain.value = 1.35; clear.gain.value = 4.6
  air.type = 'bandpass'; air.Q.value = 0.8; air.frequency.value = 320
  n.connect(full).connect(air).connect(wind).connect(out)
  pipe.connect(clear).connect(pipes).connect(out)
  return { ctx, wind, air, pipe, pipes }
}
export function howl(w, now) {
  const near = w.slip || !now ? 0 : max(gale(w.x, w.foot, w.z) * 0.6, sheer(w.x, w.z, w.foot) ? 0.35 : 0)
  if (!near && !set) return
  const d = desk()
  if (!d) return
  if (set?.ctx !== d.ctx) set = build(d)
  if (!set) return
  const g = near && sheer(w.x, w.z, w.foot) ? gust(now) : -2, t = d.ctx.currentTime, warns = g > -1.5 && g < 0 ? 1 + g : 0, blows = max(0, g)
  set.wind.gain.setTargetAtTime(min(0.2, near * 0.07 + blows * 0.15), t, 0.12); set.air.frequency.setTargetAtTime(300 + 90 * sin(now * 1.3) + 520 * blows, t, 0.15)
  set.pipes.gain.setTargetAtTime(warns ? 0.012 + 0.03 * warns : 0.02 * blows, t, 0.1); set.pipe.playbackRate.setTargetAtTime((620 + 760 * (warns || blows) + 22 * sin(now * 31)) / WHISTLE, t, 0.05)
}
