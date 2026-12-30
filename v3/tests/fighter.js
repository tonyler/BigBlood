import { Fight, chest, near } from '../src/game/fight.js'
import { clear } from '../src/game/ways.js'

// A pair of paws for the fights, as `pupil` is for the platforms: it looks at its own screen only, walks about by
// the ways of the place, shoots or throws at whom it sees there, and picks up balls. Like a player it is not perfect.
const { atan2, hypot, max, min, random, sign, sin, cos } = Math
export function fighter(page, { walks = true, shoots = true } = {}) {
  let path = null, at = 0, stuck = 0, last = [0, 0], swing = 0, wait = 0
  const { walker: w } = page
  return () => {
    const { game } = page.arcade, dt = 1 / 60
    page.ahead = page.side = 0; page.fire = false; w.jump = false
    if (!game?.inside || !game.stage || w.tumble) return
    if (!game.stage.ways) { const { ways } = game; Fight.prototype.finds.call(game); game.ways = ways }
    const { ways } = game.stage, { me } = game, t = game.t
    let foe = null, least = 1e9
    for (const o of game.fighters) {
      const f = o.body
      if (o.mine || o.down || !f || f.here === false) continue
      const far = hypot(f.x - w.x, f.z - w.z)
      if (far < least && far < 30 && clear(game.solids, [w.x, w.eye, w.z], chest(f))) { least = far; foe = o }
    }
    let to = w.yaw, tilt = 0
    if (foe) { const [x, y, z] = chest(foe.body), go = foe.body.go ?? [0, 0], fly = least / (game.verb ? 20 : 36); to = atan2(x + go[0] * 60 * fly - w.x, w.z - z - go[1] * 60 * fly); tilt = atan2(y + 1.5 * (game.verb ? 0 : fly * fly) - w.eye, least) }
    if (walks && ways) {
      const ball = game.verb && !me.ball ? game.balls.filter(b => !b.by && !b.hot).sort((a, b) => hypot(a.x - w.x, a.z - w.z) - hypot(b.x - w.x, b.z - w.z))[0] : null
      if (!path?.[at] || (wait -= dt) < 0) {
        const from = ways.near(w.x, w.foot, w.z), goal = ball ? ways.near(ball.x, ball.y - 0.1, ball.z) : ways.nodes[Math.floor(random() * ways.nodes.length)]
        path = from && goal && ways.path(from, goal); at = 1; wait = ball ? 1.5 : 6
      }
      while (path?.[at] && hypot(path[at].x - w.x, path[at].z - w.z) < 0.3) at++
      const n = path?.[at] ?? (ball && hypot(ball.x - w.x, ball.z - w.z) < 1.5 ? ball : null)
      if (n) {
        const dx = n.x - w.x, dz = n.z - w.z, l = hypot(dx, dz) || 1
        if (!foe) to = atan2(dx, -dz)
        const s = sin(w.yaw), c = cos(w.yaw)
        page.side = max(-1, min(1, (dx * c + dz * s) / l)); page.ahead = max(-1, min(1, (dx * s - dz * c) / l))
        if (hypot(w.x - last[0], w.z - last[1]) < 0.01) { if ((stuck += dt) > 0.4) { w.jump = true; stuck = 0 } } else stuck = 0
        last = [w.x, w.z]
      }
    }
    const turn = near(to - w.yaw), quick = 7 * dt
    w.yaw += sign(turn) * min(Math.abs(turn), quick); w.pitch += max(-quick, min(quick, tilt - w.pitch))
    if (!shoots) return
    if (!game.verb) { page.fire = !!foe && Math.abs(turn) < 0.05; if (!foe && me.ammo < 10) game.reload(); return }
    if (me.ball) { if (foe && least < 13) swing += dt; page.fire = swing > 0 && swing < 0.6; if (swing > 0.6) swing = 0 } else { swing = 0; page.fire = game.balls.some(b => b.hot && b.from !== me && hypot(b.x - w.x, b.z - w.z) < 4) }
  }
}
