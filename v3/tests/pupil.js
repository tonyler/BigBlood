// A dog that runs a map of the parkour shop as somebody does who sees it for the first time: on to the
// next platform, a jump where this one ends, and up again after a fall. It drives a whole page, see lines.js.
const { hypot, atan2, abs, max, min } = Math
export function pupil(page, { lead = 0.3 } = {}) {
  const { walker: w, arcade, parkour } = page
  let wait = 0, idle = 0, was = -1, luck = 1
  const dice = () => (luck = luck * 16807 % 2147483647) / 2147483647
  const box = d => { const f = parkour.stage.movers.find(f => f.deck === d); return f ? [f.b[0], f.b[1], f.b[2], f.b[3], f.b[5]] : [d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz, d.top - (d.slope ?? 0) / 2] }
  const over = (b, x, z, r = 0) => x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r
  return () => {
    page.ahead = page.side = 0; w.sprint = 0
    if (arcade.phase !== 'play' || w.tumble || arcade.game !== parkour) return
    const { decks } = parkour.stage.way, i = parkour.reached ? max(0, decks.findIndex(d => d.go === parkour.reached)) : 0
    // The last platform it stands on or came over, and the one after that.
    let k = i
    for (let n = i; n < min(decks.length, i + 6); n++) { const b = box(decks[n]); if (over(b, w.x, w.z, 0.05) && abs(w.foot - b[4]) < 0.5 + (decks[n].slope ?? 0)) k = n }
    if (w.grounded) wait = k
    const from = box(decks[wait]), to = decks[wait + 1] ? box(decks[wait + 1]) : from
    const x = (to[0] + to[2]) / 2, z = (to[1] + to[3]) / 2, dx = x - w.x, dz = z - w.z, d = hypot(dx, dz) || 1
    w.yaw = atan2(dx, -dz); w.sprint = 1; page.ahead = !w.grounded && d < 0.4 ? 0 : 1
    if (!w.grounded || w.vault) return
    // Whoever stands there too long dares it, one way or another.
    if (was === wait) idle++; else { was = wait; idle = 0; lead = 0.15 + dice() * 0.4 }
    if (idle > 150) { idle = 60; lead = 0.1 + dice() * 0.5; w.jump = true; return }
    const px = w.x + dx / d * lead, pz = w.z + dz / d * lead
    // Not before the next one is there and near enough.
    const gap = hypot(max(to[0] - w.x, 0, w.x - to[2]), max(to[1] - w.z, 0, w.z - to[3])), there = to[4] > 900
    if (!over(from, px, pz) && !over(to, px, pz)) { if (there && gap < 3.4 && to[4] - w.foot < 1.6) w.jump = true; else page.ahead = 0 }
    else if (to[4] > w.foot + 0.34 && gap < 0.75) w.jump = true
  }
}
