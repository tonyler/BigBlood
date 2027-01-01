import { near } from '../src/game/ride.js'

// Somebody who plays the Fetch Cup at a page of ./lines.js: runs round the ball, and sends it towards the other goal.
const { atan2, abs, hypot } = Math
export const footballer = (p, often = 40) => {
  let n = 0
  return () => {
    const { match: m, map, team, kart } = p.fetch, { walker: w } = p
    if (!m) return
    const b = m.ball, s = team ? -1 : 1, f = kart ?? w, x = f.x - map.at[0], z = f.z - map.at[2], gx = s * (map.pitch.long + 1) - b.x, gz = -b.z, l = hypot(gx, gz) || 1, r = map.pitch.r + (kart ? 2 : 0.45)
    const ahead = (x - b.x) * gx / l + (z - b.z) * gz / l > -0.1, tx = b.x - gx / l * r + (ahead ? gz / l * 1.6 : gx / l * 0.5) , tz = b.z - gz / l * r + (ahead ? -gx / l * 1.6 : gz / l * 0.5)
    const to = atan2(tx - x, z - tz), off = near(to - f.yaw)
    if (kart) { p.pads = { gas: abs(off) > 1.2 && kart.u > 4 ? 0 : 1, steer: Math.max(-1, Math.min(1, off * 2)), boost: abs(off) < 0.2 ? 1 : 0, turned: false }; return }
    w.yaw += Math.max(-0.15, Math.min(0.15, off)); w.sprint = 1; p.ahead = 1; p.side = 0
    p.fire = n++ % often < often / 2
  }
}
